/** Compare two one-hop questions with a common camera and a fixed pair of measured cards. */
import { comparisonPanel, unionOf } from "./camera-intent";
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
    const cards = unionOf([local(source), local(target)]);
    if (!cards?.width || !cards.height) return false;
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
    if (clear) fit(cards, room, controls.getBoundingClientRect());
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
  button("Follow", () => pair.onFollow(pair.answers[state.active]));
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
  return handle;
}
