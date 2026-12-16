/** Compare two resolved one-hop questions against the same measured cards, without changing the pin set or camera. */
import type { FramePlace } from "./edge-signs";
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
  if (obstacles.some(r => r.left <= Math.max(start.x, end.x) && r.right >= Math.min(start.x, end.x)
    && r.top <= Math.max(start.y, end.y) && r.bottom >= Math.min(start.y, end.y))) return;
  const mid = (start.x + end.x) / 2;
  return ["M", start.x, start.y, "C", mid, start.y, mid, end.y, end.x, end.y].join(" ");
}

/** Measure both drawings together. Selection only changes which path and row are lit. */
export function compareRows(view: HTMLElement, layer: HTMLElement, pair: RowComparison, room: FramePlace): ComparisonHandle | null {
  const card = (id: string) => layer.querySelector<HTMLElement>('.node-card[data-id="' + CSS.escape(id) + '"]');
  const source = card(pair.sourceId), target = card(pair.targetId);
  if (!source || !target || source === target || pair.answers[0].symbol === pair.answers[1].symbol) return null;
  const row = (file: HTMLElement, symbol: string) => {
    const rows = file.querySelectorAll<HTMLElement>('.symbol-row[data-symbol="' + CSS.escape(symbol) + '"]');
    return rows.length === 1 ? rows[0] : null;
  };
  const rows = pair.answers.map(a => row(source, a.symbol));
  if (rows.some(r => !r?.querySelector(".symbol-label")?.getClientRects().length)) return null;

  const origin = layer.getBoundingClientRect();
  const scale = origin.width / layer.offsetWidth;
  if (!(scale > 0 && Number.isFinite(scale))) return null;
  const point = (file: HTMLElement, name: string | undefined, kind: string) => {
    const anchor = name ? row(file, name)?.querySelector<HTMLElement>(".dot." + kind)
      : file.querySelector<HTMLElement>(".hub." + kind);
    const rect = anchor?.getBoundingClientRect();
    if (!anchor || !rect?.width || !rect.height) return;
    return { anchor, x: (rect.left + rect.width / 2 - origin.left) / scale, y: (rect.top + rect.height / 2 - origin.top) / scale };
  };

  const obstacles = [];
  for (const element of layer.querySelectorAll(".node-card, .local-directory-closed")) {
    if (element === source || element === target) continue;
    const rect = element.getBoundingClientRect();
    obstacles.push({ left: (rect.left - origin.left) / scale - 2, right: (rect.right - origin.left) / scale + 2,
      top: (rect.top - origin.top) / scale - 2, bottom: (rect.bottom - origin.top) / scale + 2 });
  }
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
      const from = point(target, ends.offers, "outbound"), to = point(source, ends.uses, "inbound");
      if (!from || !to) return null;
      const d = comparisonCurve(from, to, layer.hasAttribute(READS_ATTRIBUTE), obstacles);
      if (!d) return null;
      const wire = document.createElementNS(NS, "path");
      wire.setAttribute("d", d);
      diagram.append(wire);
      reading.path = wire;
      ports.push(from.anchor, to.anchor);
    }
    anchors.push(ports);
    readings.push(reading);
  }

  const state = { readings, active: pair.active };
  mounted.set(layer, state);
  const controls = document.createElement("div");
  controls.className = "row-comparison";
  controls.style.top = room.top + 8 + "px";
  controls.style.left = room.left + room.width / 2 + "px";
  controls.style.maxWidth = Math.max(0, room.width - 16) + "px";
  controls.style.maxHeight = Math.max(0, room.height - 16) + "px";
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
  controls.append(status);
  const paint = (index: 0 | 1) => {
    state.active = index;
    for (const anchor of anchors.flat()) anchor.removeAttribute("data-comparison-port");
    for (const anchor of anchors[index]) anchor.setAttribute("data-comparison-port", "");
    for (const [i, reading] of readings.entries()) {
      buttons[i].setAttribute("aria-pressed", String(i === index));
      rows[i]?.toggleAttribute("data-comparison-active", i === index);
      reading.path?.classList.toggle("active", i === index);
    }
    const answer = pair.answers[index];
    status.textContent = "FROM " + answer.symbol + " · " + comparisonVerdict(answer);
  };
  const handle: ComparisonHandle = {
    select(index) {
      if (mounted.get(layer) !== state || state.active === index) return;
      paint(index);
      pair.onSelect(pair.answers[index]);
    },
    close() {
      if (mounted.get(layer) !== state) return;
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
  layer.append(diagram);
  view.append(controls);
  paint(pair.active);
  return handle;
}
