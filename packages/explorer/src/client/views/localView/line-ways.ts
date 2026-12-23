/**
 * Finds a line's way between two cards of the 2D map without crossing any other. Where nothing stands between them it is
 * one curve; else it runs through the clear lanes between cards, turning as seldom as it can.
 *
 * A way is kept as the cards whose edges it runs beside, not as points, so that a moving picture can draw the same way
 * on every frame from where the cards are. Pure: no DOM.
 */

import type { PosedItem } from "./branch-motion";
import { THING_GAP } from "./things";

/** A side of a card. */
export type Edge = "left" | "right" | "top" | "bottom";
/** Where a line meets a card, and the side it meets. */
export interface Port { x: number; y: number; edge: Edge }
type Point = { x: number; y: number };
type Curve = [Point, Point, Point, Point];
type Items = ReadonlyMap<string, PosedItem>;

/** A lane beside the edge of the card `by`, or level with one of the line's own ends: "from" or "to". */
interface Lane { by: string; edge: Edge | null; shift?: number }
/** The corners of a line, each where an upright lane crosses a level one. */
export type Way = Array<{ x: Lane; y: Lane }>;

/** How far a lane lies from the edge it runs beside: the middle of the least gap between two cards. */
const LANE = THING_GAP / 2;
/** How near a line may come to a card that is not its own. */
const CLEAR = LANE - 3;
/** What a turn costs, in the map's own units of length. */
const TURN = 60;
/** The rounding of a corner, where there is room for it. */
const ROUND = 26;

/** Whether a line meets this side going across, not up or down. */
export const across = (edge: Edge): boolean => edge === "left" || edge === "right";
const outward = (edge: Edge): number => edge === "right" || edge === "bottom" ? 1 : -1;

/** Where a curve heads as it leaves a card's side, square to it. */
function reach(port: Port, other: Point): Point {
  const far = across(port.edge) ? Math.max(40, Math.min(190, Math.abs(other.x - port.x) * 0.5)) : Math.max(20, Math.min(190, Math.abs(other.y - port.y) * 0.5));
  return across(port.edge) ? { x: port.x + far * outward(port.edge), y: port.y } : { x: port.x, y: port.y + far * outward(port.edge) };
}

const straight = (from: Port, to: Port): Curve => [from, reach(from, to), reach(to, from), to];

/** The top of a card with what stands on it. */
const topOf = (card: PosedItem): number => card.top - (card.above ?? 0);

const laneAt = (lane: Lane, upright: boolean, from: Port, to: Port, items: Items): number => {
  if (lane.by === "from") return upright ? from.x : from.y;
  if (lane.by === "to") return upright ? to.x : to.y;
  const card = items.get(lane.by), shift = lane.shift ?? 0;
  if (!card) return upright ? to.x : to.y;
  return shift + (lane.edge === "left" ? card.left - LANE : lane.edge === "right" ? card.left + card.width + LANE : lane.edge === "top" ? topOf(card) - LANE : card.top + card.height + LANE);
};

/** The path of a line along its way, with its corners rounded. */
export function drawWay(from: Port, to: Port, way: Way | null, items: Items): string {
  if (!way) {
    const [a, b, c, d] = straight(from, to);
    return `M ${a.x} ${a.y} C ${b.x} ${b.y} ${c.x} ${c.y} ${d.x} ${d.y}`;
  }
  const points: Point[] = [from, ...way.map(({ x, y }) => ({ x: laneAt(x, true, from, to, items), y: laneAt(y, false, from, to, items) })), to];
  let path = `M ${from.x} ${from.y}`;
  for (let index = 1; index < points.length - 1; index++) {
    const before = points[index - 1], at = points[index], after = points[index + 1];
    const back = Math.hypot(at.x - before.x, at.y - before.y), on = Math.hypot(after.x - at.x, after.y - at.y), round = Math.min(ROUND, back / 2, on / 2);
    if (back < 0.5 || on < 0.5) continue;
    const start = { x: at.x + (before.x - at.x) / back * round, y: at.y + (before.y - at.y) / back * round }, end = { x: at.x + (after.x - at.x) / on * round, y: at.y + (after.y - at.y) / on * round };
    path += ` L ${start.x} ${start.y} Q ${at.x} ${at.y} ${end.x} ${end.y}`;
  }
  return `${path} L ${to.x} ${to.y}`;
}

/** Whether one plain curve between two ports keeps clear of every card, its own two included. */
export function isClear(from: Port, to: Port, own: readonly string[], items: Items): boolean {
  const [a, b, c, d] = straight(from, to);
  for (let step = 1; step < 24; step++) {
    const t = step / 24, u = 1 - t;
    const x = u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x, y = u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * d.y;
    for (const card of items.values()) {
      const room = own.includes(card.id) ? -3 : 3;
      if (x > card.left - room && x < card.left + card.width + room && y > (own.includes(card.id) ? card.top : topOf(card)) - room && y < card.top + card.height + room) return false;
    }
  }
  return true;
}

interface Grid { xs: Array<{ at: number; lane: Lane }>; ys: Array<{ at: number; lane: Lane }> }
const firstNotBelow = (lanes: ReadonlyArray<{ at: number }>, at: number): number => {
  let low = 0, high = lanes.length;
  while (low < high) { const middle = (low + high) >> 1; if (lanes[middle].at < at) low = middle + 1; else high = middle; }
  return low;
};

/** The way with the fewest turns and the least length through the clear lanes, and what it costs; null where there is none. */
export function findWay(from: Port, to: Port, items: Items): { way: Way; cost: number } | null {
  const cards = [...items.values()];
  const exit = (port: Port): Point => across(port.edge) ? { x: port.x + outward(port.edge) * LANE, y: port.y } : { x: port.x, y: port.y + outward(port.edge) * LANE };
  const first = exit(from), last = exit(to);
  const owner = (port: Port, end: "from" | "to"): Lane => {
    // The lane beside the port's own card, so that it follows the card as it moves.
    const card = cards.find(each => port.x >= each.left - 1 && port.x <= each.left + each.width + 1 && port.y >= each.top - 1 && port.y <= each.top + each.height + 1);
    return card ? { by: card.id, edge: port.edge } : { by: end, edge: null };
  };
  const grid: Grid = {
    xs: [...cards.flatMap(card => [{ at: card.left - LANE, lane: { by: card.id, edge: "left" as const } }, { at: card.left + card.width + LANE, lane: { by: card.id, edge: "right" as const } }]),
      { at: first.x, lane: across(from.edge) ? owner(from, "from") : { by: "from", edge: null } }, { at: last.x, lane: across(to.edge) ? owner(to, "to") : { by: "to", edge: null } }],
    ys: [...cards.flatMap(card => [{ at: topOf(card) - LANE, lane: { by: card.id, edge: "top" as const } }, { at: card.top + card.height + LANE, lane: { by: card.id, edge: "bottom" as const } }]),
      { at: first.y, lane: across(from.edge) ? { by: "from", edge: null } : owner(from, "from") }, { at: last.y, lane: across(to.edge) ? { by: "to", edge: null } : owner(to, "to") }]
  };
  for (const lanes of [grid.xs, grid.ys]) {
    // An end's own lane wins over a card's at the same place, so that its last leg stays level with it.
    lanes.sort((a, b) => a.at - b.at || Number(b.lane.by === "from" || b.lane.by === "to") - Number(a.lane.by === "from" || a.lane.by === "to"));
    let kept = 0;
    for (const lane of lanes) if (!kept || lane.at - lanes[kept - 1].at > 0.01) lanes[kept++] = lane;
    lanes.length = kept;
  }
  const { xs, ys } = grid, wide = xs.length, high = ys.length;
  // Which steps between neighbouring lanes are blocked by a card.
  const level = new Uint8Array(wide * high), upright = new Uint8Array(wide * high);
  for (const card of cards) {
    const left = card.left - CLEAR, right = card.left + card.width + CLEAR, top = topOf(card) - CLEAR, bottom = card.top + card.height + CLEAR;
    const x0 = firstNotBelow(xs, left), x1 = firstNotBelow(xs, right), y0 = firstNotBelow(ys, top), y1 = firstNotBelow(ys, bottom);
    for (let y = y0; y < y1; y++) for (let x = Math.max(0, x0 - 1); x < x1; x++) level[y * wide + x] = 1;
    for (let x = x0; x < x1; x++) for (let y = Math.max(0, y0 - 1); y < y1; y++) upright[y * wide + x] = 1;
  }
  const node = (point: Point): number => firstNotBelow(ys, point.y - 0.02) * wide + firstNotBelow(xs, point.x - 0.02);
  const begin = node(first) * 2 + (across(from.edge) ? 0 : 1), finish = node(last), finishTurn = across(to.edge) ? 0 : 1;
  const costs = new Float64Array(wide * high * 2).fill(Infinity), came = new Int32Array(wide * high * 2).fill(-1);
  const heap: Array<[number, number]> = [];
  const push = (cost: number, state: number): void => {
    let at = heap.push([cost, state]) - 1;
    while (at > 0) { const up = (at - 1) >> 1; if (heap[up][0] <= heap[at][0]) break; [heap[up], heap[at]] = [heap[at], heap[up]]; at = up; }
  };
  const pop = (): [number, number] => {
    const top = heap[0], end = heap.pop()!;
    if (heap.length) {
      heap[0] = end;
      for (let at = 0; ;) {
        let least = at;
        for (const down of [2 * at + 1, 2 * at + 2]) if (down < heap.length && heap[down][0] < heap[least][0]) least = down;
        if (least === at) break;
        [heap[least], heap[at]] = [heap[at], heap[least]];
        at = least;
      }
    }
    return top;
  };
  costs[begin] = 0;
  push(0, begin);
  let end = -1, total = Infinity;
  while (heap.length) {
    const [cost, state] = pop();
    if (cost > costs[state]) continue;
    const at = state >> 1, turned = state & 1;
    if (at === finish) {
      const whole = cost + (turned === finishTurn ? 0 : TURN);
      if (whole < total) { total = whole; end = state; }
      if (cost >= total) break;
    }
    const x = at % wide, y = (at - x) / wide;
    const step = (next: number, dir: number, length: number): void => {
      const price = cost + length + (dir === turned ? 0 : TURN), key = next * 2 + dir;
      if (price < costs[key]) { costs[key] = price; came[key] = state; push(price, key); }
    };
    if (x + 1 < wide && !level[at]) step(at + 1, 0, xs[x + 1].at - xs[x].at);
    if (x > 0 && !level[at - 1]) step(at - 1, 0, xs[x].at - xs[x - 1].at);
    if (y + 1 < high && !upright[at]) step(at + wide, 1, ys[y + 1].at - ys[y].at);
    if (y > 0 && !upright[at - wide]) step(at - wide, 1, ys[y].at - ys[y - 1].at);
  }
  if (end < 0) return null;
  const nodes: number[] = [];
  for (let state = end; state >= 0; state = came[state]) if (nodes.at(-1) !== state >> 1) nodes.push(state >> 1);
  nodes.reverse();
  const corner = (at: number): Way[number] => ({ x: xs[at % wide].lane, y: ys[Math.floor(at / wide)].lane });
  const isLevel = (a: number, b: number): boolean => Math.floor(a / wide) === Math.floor(b / wide);
  const way = nodes.filter((at, index) => {
    const before = index ? isLevel(nodes[index - 1], at) : across(from.edge), after = index < nodes.length - 1 ? isLevel(at, nodes[index + 1]) : across(to.edge);
    return before !== after;
  }).map(corner);
  return { way, cost: total };
}
