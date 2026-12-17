/** Compare two one-hop questions with a common camera and a fixed pair of measured cards. */
import { comparisonPanel, rowComparisonFrame, unionOf } from "./camera-intent";
import type { FramePlace } from "./edge-signs";
import type { Bounds, Frame } from "./layout-measure";
import { READS_ATTRIBUTE } from "./reading-direction";

/** Only the scan can resolve a row, an entire file, or neither for a given question. */
export type RowAnswer =
  | { symbol: string; verdict: "found-rows"; offered: string }
  | { symbol: string; verdict: "found-files"; offered?: string; recordedOn?: string }
  | { symbol: string; verdict: "no-path" };

/** Two resolved answers about one controller. The caller owns history and all held items. */
export interface RowComparison {
  /** Resolved file IDs for the using controller and offering file in this scan. */
  sourceId: string;
  targetId: string;
  answers: readonly [RowAnswer, RowAnswer];
  active: 0 | 1;
  /** Update From without issuing a fresh layout request. */
  onSelect: (answer: RowAnswer) => void;
  onFollow: (answer: RowAnswer) => void;
  onClose: () => void;
}

/** Switch or release a stationary pair without rerunning the layout. */
export interface ComparisonHandle {
  select(index: 0 | 1): void;
  close(): void;
}

/** A request can fail if either row or a required anchor is absent from the current map. */
export type ShowComparison = (pair: RowComparison) => ComparisonHandle | null;

/** A file-only answer ends at the controller header, away from the unproved method. */
export function comparisonEnds(answer: RowAnswer) {
  if (answer.verdict === "no-path") return null;
  return { uses: answer.verdict === "found-rows" ? answer.symbol : undefined, offers: answer.offered };
}

/** Use identical words on the active board and its printed partner. */
export function comparisonVerdict(answer: RowAnswer): string {
  if (answer.verdict === "no-path") return "No path found";
  if (answer.verdict === "found-rows") return answer.symbol + " uses " + answer.offered;
  return answer.recordedOn ? "File path only · Recorded on " + answer.recordedOn : "File path only";
}

interface Reading {
  sourceId: string;
  targetId: string;
  answer: RowAnswer;
  path?: SVGPathElement;
}

const mounted = new WeakMap<HTMLElement, { readings: Reading[]; active: number }>();

/** Print the two poses from their common measurement, without clicking or swapping the visible row. */
export function comparedRows(layer: HTMLElement, facing: boolean): readonly Reading[] {
  const current = mounted.get(layer);
  return current ? facing ? current.readings : [current.readings[current.active]] : [];
}

const NS = "http://www.w3.org/2000/svg";
type Point = { x: number; y: number };

/** The stationary comparison is for adjacent cards. Never cut back across a card to force a connection. */
export function comparisonCurve(start: Point, end: Point, mirrored: boolean,
  obstacles: readonly Pick<DOMRect, "left" | "right" | "top" | "bottom">[] = []): string | undefined {
  if ((end.x - start.x) * (mirrored ? -1 : 1) < 12) return;
  // Both coordinates of this cubic are monotone. Invert x at the two clipped sides of
  // each card and test only the y interval the line really occupies between those sides.
  const left = mirrored ? end : start, right = mirrored ? start : end;
  const yAt = (x: number) => {
    if (x <= left.x) return left.y;
    if (x >= right.x) return right.y;
    const fraction = (x - left.x) / (right.x - left.x);
    let lo = 0, hi = 1;
    for (let i = 0; i < 32; ++i) {
      const t = (hi + lo) / 2;
      if (t * (1.5 + t * (t - 1.5)) < fraction) lo = t;
      else hi = t;
    }
    const t = (hi + lo) / 2;
    return left.y + (right.y - left.y) * t * t * (3 - 2 * t);
  };
  for (const r of obstacles) {
    if (r.right < left.x || r.left > right.x || r.bottom < Math.min(left.y, right.y) || r.top > Math.max(left.y, right.y)) continue;
    const a = yAt(r.left), b = yAt(r.right);
    if (r.top <= Math.max(a, b) + 1e-6 && r.bottom >= Math.min(a, b) - 1e-6) return;
  }
  const mid = (start.x + end.x) / 2;
  return ["M", start.x, start.y, "C", mid, start.y, mid, end.y, end.x, end.y].join(" ");
}

/**
 * Union the two compared cards with their direct enclosing folder labels, horizontally nearby
 * ancestor labels, visible card controls, and wire ends so `.row-comparison` never clips them.
 */
export function comparisonSubjectBounds(
  cards: readonly Bounds[],
  directLabels: readonly Bounds[] = [],
  ancestorLabels: readonly Bounds[] = [],
  extras: readonly Bounds[] = []
): Bounds | null {
  const base = unionOf(cards.filter(b => b.width > 0 && b.height > 0));
  if (!base) return null;
  const subjects: Bounds[] = [base];
  for (const label of directLabels) {
    if (label.width > 0 && label.height > 0) subjects.push(label);
  }
  const padX = 24;
  for (const label of ancestorLabels) {
    if (label.width > 0 && label.height > 0 && label.right >= base.left - padX && label.left <= base.right + padX) {
      subjects.push(label);
    }
  }
  for (const extra of extras) {
    if (extra.width > 0 && extra.height > 0) subjects.push(extra);
  }
  return unionOf(subjects);
}

/**
 * Expand framed comparison bounds to clear any visible adjacent `.local-directory-label`
 * (such as a sibling expanded folder's `+N files` header) whose projected screen hit rect
 * would come within `clearancePx` of `.row-comparison`. Runs once for both compared rows so
 * switching between rows keeps the shared camera completely stationary.
 */
export function comparisonClearanceBounds(
  subjects: Bounds,
  otherLabels: readonly Bounds[],
  room: Frame,
  panel: Frame,
  clearancePx = 12
): Bounds {
  if (!otherLabels.length) return subjects;
  const layout = comparisonPanel(room);
  const safeBand = layout.beside
    ? { left: 0, right: 8 + panel.width + clearancePx, top: 0, bottom: room.height }
    : { left: 0, right: room.width, top: 0, bottom: 8 + panel.height + clearancePx };
  const encroaches = (label: Bounds, pose: { x: number; y: number; k: number }): boolean => {
    const l = pose.x + label.left * pose.k;
    const r = pose.x + label.right * pose.k;
    const t = pose.y + label.top * pose.k;
    const b = pose.y + label.bottom * pose.k;
    if (b < -clearancePx || t > room.height || r < 0 || l > room.width) return false;
    return r > safeBand.left && l < safeBand.right && b > safeBand.top && t < safeBand.bottom;
  };
  let framed = subjects;
  for (let pass = 0; pass < 2; pass++) {
    const poses = [
      rowComparisonFrame(framed, room, panel, 1),
      rowComparisonFrame(framed, room, panel, 1.45)
    ];
    const additions: Bounds[] = [];
    for (const label of otherLabels) {
      if (!(label.width > 0 && label.height > 0)) continue;
      if (framed.bottom - label.top > Math.max(800, framed.height * 2.5)) continue;
      if (poses.some(pose => encroaches(label, pose))) additions.push(label);
    }
    if (!additions.length) break;
    const next = unionOf([framed, ...additions]);
    if (!next || (next.left === framed.left && next.right === framed.right && next.top === framed.top && next.bottom === framed.bottom)) {
      break;
    }
    framed = next;
  }
  return framed;
}

/** Measure both drawings together. Selection only changes which path and row are lit. */
export function compareRows(view: HTMLElement, layer: HTMLElement, pair: RowComparison,
  roomForMap: () => FramePlace, fit: (cards: Bounds, room: FramePlace, panel: Frame) => void
): (ComparisonHandle & { reframe(): boolean; centerX(): number | undefined }) | null {
  const card = (id: string) => layer.querySelector<HTMLElement>('.node-card[data-id="' + CSS.escape(id) + '"]');
  const source = card(pair.sourceId), target = card(pair.targetId);
  if (!source || !target || source === target || pair.answers[0].symbol === pair.answers[1].symbol) return null;
  const row = (file: HTMLElement, symbol: string) => {
    const rows = file.querySelectorAll<HTMLElement>('.symbol-row[data-symbol="' + CSS.escape(symbol) + '"]');
    return rows.length === 1 ? rows[0] : null;
  };
  const rows = pair.answers.map(a => row(source, a.symbol));
  if (rows.some(r => !r?.querySelector(".symbol-label")?.getClientRects().length)) return null;

  const port = (file: HTMLElement, name: string | undefined, kind: string) =>
    name ? row(file, name)?.querySelector<HTMLElement>(".dot." + kind)
      : file.querySelector<HTMLElement>(".hub." + kind);
  const diagram = document.createElementNS(NS, "svg");
  diagram.classList.add("row-comparison-lines");
  diagram.setAttribute("aria-hidden", "true");
  const readings: Reading[] = [];
  const anchors: HTMLElement[][] = [];
  for (const answer of pair.answers) {
    const reading: Reading = { sourceId: pair.sourceId, targetId: pair.targetId, answer };
    const ends = comparisonEnds(answer);
    const ports: HTMLElement[] = [];
    if (ends) {
      const from = port(target, ends.offers, "outbound"), to = port(source, ends.uses, "inbound");
      if (!from || !to) return null;
      const wire = document.createElementNS(NS, "path");
      diagram.append(wire);
      reading.path = wire;
      ports.push(from, to);
    }
    anchors.push(ports);
    readings.push(reading);
  }

  const state = { readings, active: pair.active };
  mounted.set(layer, state);
  const controls = document.createElement("div");
  controls.className = "row-comparison";
  const reframe = () => {
    if (mounted.get(layer) !== state || !controls.isConnected) return false;
    const room = roomForMap();
    const panel = comparisonPanel(room);
    controls.style.top = room.top + 8 + "px";
    controls.style.left = room.left + (panel.beside ? 8 + panel.width / 2 : room.width / 2) + "px";
    controls.style.maxWidth = panel.width + "px";
    controls.style.maxHeight = panel.maxHeight + "px";
    // Reflow can move individual ports as well as the card edges. Measure all of them
    // in the same map coordinates before the camera changes, including after a turn.
    const base = layer.getBoundingClientRect(), k = base.width / layer.offsetWidth;
    if (!(k > 0 && Number.isFinite(k))) return false;
    const local = (element: Element, pad = 0): Bounds => {
      const r = element.getBoundingClientRect();
      return {
        left: (r.left - base.left) / k - pad, right: (r.right - base.left) / k + pad,
        top: (r.top - base.top) / k - pad, bottom: (r.bottom - base.top) / k + pad,
        width: r.width / k + 2 * pad, height: r.height / k + 2 * pad
      };
    };
    const isVisible = (element: Element | null): element is Element => {
      if (!element || !element.getClientRects().length) return false;
      const r = element.getBoundingClientRect();
      if (!(r.width > 0 && r.height > 0)) return false;
      const style = getComputedStyle(element);
      return style.visibility !== "hidden" && Number(style.opacity) > 0;
    };
    const labelHitBounds = (labelEl: Element): Bounds | null => {
      const parts: Bounds[] = [local(labelEl, 2)];
      for (const child of labelEl.querySelectorAll("button, .local-directory-handle, .local-directory-caption, .local-disclosure")) {
        if (isVisible(child)) parts.push(local(child, 2));
      }
      return unionOf(parts);
    };
    const seenLabels = new Set<Element>();
    const directLabels: Bounds[] = [];
    const ancestorLabels: Bounds[] = [];
    for (const cardEl of [source, target]) {
      let band = cardEl.closest<HTMLElement>(".local-directory-band:not(.local-directory-root)");
      let direct = true;
      while (band) {
        const labelEl = band.querySelector(":scope > .local-directory-label");
        if (labelEl && !seenLabels.has(labelEl) && isVisible(labelEl)) {
          seenLabels.add(labelEl);
          const hit = labelHitBounds(labelEl);
          if (hit) (direct ? directLabels : ancestorLabels).push(hit);
        }
        direct = false;
        band = band.parentElement?.closest<HTMLElement>(".local-directory-band:not(.local-directory-root)") ?? null;
      }
    }
    const otherLabels: Bounds[] = [];
    for (const labelEl of layer.querySelectorAll(".local-directory-label")) {
      if (seenLabels.has(labelEl) || !isVisible(labelEl)) continue;
      const hit = labelHitBounds(labelEl);
      if (hit) otherLabels.push(hit);
    }
    const extras: Bounds[] = [];
    for (const anchor of anchors.flat()) {
      if (isVisible(anchor)) extras.push(local(anchor));
    }
    for (const cardEl of [source, target]) {
      for (const control of cardEl.querySelectorAll(":scope > .card-actions, :scope > .card-doorway-badge")) {
        if (isVisible(control)) extras.push(local(control));
      }
    }
    const cards = comparisonSubjectBounds([local(source), local(target)], directLabels, ancestorLabels, extras);
    if (!cards?.width || !cards.height) return false;
    const panelRect = controls.getBoundingClientRect();
    const framed = comparisonClearanceBounds(cards, otherLabels, room, panelRect, 12);
    const obstacles = Array.from(layer.querySelectorAll(".node-card, .local-directory-closed"))
      .filter(element => element !== source && element !== target).map(element => local(element, 2));
    const center = (r: Bounds) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
    let clear = true;
    for (const [i, reading] of readings.entries()) {
      if (!reading.path) continue;
      const [from, to] = anchors[i].map(element => local(element));
      const d = from.width && from.height && to.width && to.height
        && comparisonCurve(center(from), center(to), layer.hasAttribute(READS_ATTRIBUTE), obstacles);
      if (d) reading.path.setAttribute("d", d);
      else {
        // Never leave an obsolete path visible or printable after a resize.
        reading.path.removeAttribute("d");
        clear = false;
      }
    }
    if (clear) fit(framed, room, panelRect);
    return clear;
  };
  const observer = new ResizeObserver(reframe);
  controls.setAttribute("role", "group");
  controls.setAttribute("aria-label", "Compare rows");
  const button = (name: string, run: () => void) => {
    const element = document.createElement("button");
    element.type = "button";
    element.textContent = name;
    element.title = name;
    element.addEventListener("click", run);
    controls.append(element);
    return element;
  };
  const buttons = pair.answers.map((answer, i) => button(answer.symbol, () => handle.select(i === 0 ? 0 : 1)));
  button("Open path", () => pair.onFollow(pair.answers[state.active]));
  button("Close", () => { handle.close(); pair.onClose(); });
  const status = document.createElement("span");
  status.setAttribute("role", "status");
  // Stack both verdicts for a stable measurement even when only one wraps.
  const verdicts = pair.answers.map(answer => {
    const line = document.createElement("span");
    line.textContent = "FROM " + answer.symbol + " · " + comparisonVerdict(answer);
    status.append(line);
    return line;
  });
  controls.append(status);
  const paint = (index: 0 | 1) => {
    state.active = index;
    for (const anchor of anchors.flat()) anchor.removeAttribute("data-comparison-port");
    for (const anchor of anchors[index]) anchor.setAttribute("data-comparison-port", "");
    for (const [i, reading] of readings.entries()) {
      buttons[i].setAttribute("aria-pressed", String(i === index));
      rows[i]?.toggleAttribute("data-comparison-active", i === index);
      reading.path?.classList.toggle("active", i === index);
      verdicts[i].classList.toggle("active", i === index);
    }
  };
  const handle = {
    reframe,
    centerX() {
      if (mounted.get(layer) !== state) return;
      const a = source.getBoundingClientRect(), b = target.getBoundingClientRect();
      return (Math.min(a.left, b.left) + Math.max(a.right, b.right)) / 2;
    },
    select(index: 0 | 1) {
      if (mounted.get(layer) !== state || state.active === index) return;
      paint(index);
      pair.onSelect(pair.answers[index]);
    },
    close() {
      if (mounted.get(layer) !== state) return;
      observer.disconnect();
      mounted.delete(layer);
      layer.removeAttribute("data-comparing");
      for (const anchor of anchors.flat()) anchor.removeAttribute("data-comparison-port");
      for (const r of rows) r?.removeAttribute("data-comparison-active");
      controls.remove();
      diagram.remove();
    }
  };
  controls.addEventListener("pointerdown", event => event.stopPropagation());
  controls.addEventListener("wheel", event => event.stopPropagation(), { passive: true });
  controls.addEventListener("keydown", event => {
    event.stopPropagation();
    if (event.key === "Escape") {
      event.preventDefault();
      handle.close();
      pair.onClose();
    }
  });
  layer.setAttribute("data-comparing", "");
  paint(pair.active);
  layer.append(diagram);
  view.append(controls);
  if (!reframe()) {
    handle.close();
    return null;
  }
  observer.observe(source);
  observer.observe(target);
  observer.observe(controls);
  observer.observe(layer);
  observer.observe(view);
  return handle;
}
