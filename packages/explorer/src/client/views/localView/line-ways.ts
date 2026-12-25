/**
 * Finds a line's way between two cards of the 2D map without crossing any other. Where nothing stands between them it is
 * one curve; else it runs through the clear lanes between cards, turning as seldom as it can, inside the folder that
 * holds both its ends and round every folder that holds neither. Only where such a folder reaches across the way from
 * column to column may a line cross it between two of them, where it holds nothing.
 *
 * A way is kept as the cards whose edges it runs beside, not as points, so that a moving picture can draw the same way
 * on every frame from where the cards are. Pure: no DOM.
 */

import type { PosedItem } from "./branch-motion";
import { HEAD, type HeldFolder } from "./held-layout";

/** A side of a card. */
export type Edge = "left" | "right" | "top" | "bottom";
/** Where a line meets a card, and the side it meets. */
export interface Port { x: number; y: number; edge: Edge }
type Point = { x: number; y: number };
type Curve = [Point, Point, Point, Point];
type Items = ReadonlyMap<string, PosedItem>;

/** A lane `off` from the edge of the card `by`, or level with one of the line's own ends: "from" or "to". */
export interface Lane { by: string; edge: Edge | null; off?: number; shift?: number }
/** The corners of a line, each where an upright lane crosses a level one. */
export type Way = Array<{ x: Lane; y: Lane; /** How wide this corner is drawn, for a line on a road. */ bend?: number }>;

/** A place on the map by its four edges. */
export interface Rect { left: number; right: number; top: number; bottom: number }
/** Where a line may run. */
export interface Room {
  /** The folder that holds both its ends, as rectangles from left to right that touch; null where it may go anywhere. */
  inside: readonly Rect[] | null;
  /** How far beside a card it goes up and down. */
  beside: number;
  /** What it goes round, each with the cards nearest its upper and its lower edge. */
  round: ReadonlyArray<Rect & { first: string; last: string }>;
  /** Where one of these reaches from one column to the next: a line may cross it there, for a price, and not run along it. */
  between: readonly Rect[];
  /** What it does not run along, though it may cross it: where names of folders stand. */
  names: readonly Rect[];
  /** Whether it may pass between two cards that stand closer than lines usually come to a card, behind the buttons a card shows while it is pointed at. */
  narrow?: boolean;
}

/** How far over or under a card a lane lies, and over or under a folder: the middle of a row kept for lines between two of them. */
const LANE = 12, PAST = 9;
/** How near a line may come to something that it goes round: at its side, and above and below. */
const NEAR = 4, CLEAR = 8;
/** Room without folders. */
const ANYWHERE: Room = { inside: null, beside: LANE, round: [], between: [], names: [] };
/** What a turn costs, in the map's own units of length. */
const TURN = 60;
/** What it costs to cross a folder that holds neither end, between two of its columns: a way round that is no longer is better. */
const ACROSS = 240;
/** The rounding of a corner, where there is room for it. */
const ROUND = 26;

/** How far inside a folder's lower edge a line keeps. */
const FLOOR = 4;

/** Where a line between two things may run: in the innermost folder that holds both, round those that hold neither, and not along a name. `thingOf` tells whose part an item is. */
export function roomBetween(from: string, to: string, folders: readonly HeldFolder[], origin: { left: number; top: number }, items: Items, thingOf: (id: string) => string = id => id): Room | undefined {
  const home = folders.filter(({ holds }) => holds.includes(from) && holds.includes(to)).at(-1);
  if (!home) return undefined;
  // Between two columns a folder reaches from the lower of their tops to the higher of their feet.
  const columnsOf = ({ segments }: HeldFolder): Rect[] => segments.map(({ left, right, top, bottom }) => ({ left: left - origin.left, right: right - origin.left, top: top - origin.top, bottom: bottom - origin.top }));
  const betweenOf = (columns: readonly Rect[]): Rect[] => columns.slice(1).map((next, index) => { const part = columns[index]; return { left: part.right, right: next.left, top: Math.max(part.top, next.top), bottom: Math.min(part.bottom, next.bottom) }; });
  const others = folders.filter(({ depth, holds }) => depth > home.depth && !holds.includes(from) && !holds.includes(to));
  const strangers = others.filter(({ directory }) => !others.some(outer => outer.directory !== directory && directory.startsWith(`${outer.directory}/`)));
  const round = strangers.flatMap(folder => {
    const own = [...items.values()].filter(({ id }) => folder.holds.includes(thingOf(id))).sort((a, b) => a.top - b.top);
    return columnsOf(folder).map(part => {
      // A folder may reach over a column in which it has no card.
      const here = own.filter(({ left, width }) => left < part.right && left + width > part.left), some = here.length ? here : own;
      return { ...part, first: some[0].id, last: some.at(-1)!.id };
    });
  });
  const names = folders.filter(({ depth, holds }) => depth > home.depth && holds.includes(from) !== holds.includes(to)).flatMap(folder => columnsOf(folder).map(part => ({ ...part, bottom: part.top + HEAD })));
  const own = columnsOf(home), inside = [...own, ...betweenOf(own)].sort((a, b) => a.left - b.left);
  return { inside: inside.map(part => ({ ...part, top: part.top + HEAD, bottom: part.bottom - FLOOR })), beside: home.beside, round, between: strangers.flatMap(folder => betweenOf(columnsOf(folder))), names };
}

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

/** Where a lane lies: across the page for an upright one, down it for a level one. */
export const laneAt = (lane: Lane, upright: boolean, from: Port, to: Port, items: Items): number => {
  if (lane.by === "from") return upright ? from.x : from.y;
  if (lane.by === "to") return upright ? to.x : to.y;
  const card = items.get(lane.by), shift = lane.shift ?? 0, off = lane.off ?? LANE;
  if (!card) return upright ? to.x : to.y;
  return shift + (lane.edge === "left" ? card.left - off : lane.edge === "right" ? card.left + card.width + off : lane.edge === "top" ? topOf(card) - off : card.top + card.height + off);
};

/** The path of a line along its way, with its corners rounded. */
export function drawWay(from: Port, to: Port, way: Way | null, items: Items): string {
  if (!way) {
    const [a, b, c, d] = straight(from, to);
    return `M ${a.x} ${a.y} C ${b.x} ${b.y} ${c.x} ${c.y} ${d.x} ${d.y}`;
  }
  const points: Point[] = [from, ...way.map(({ x, y }) => ({ x: laneAt(x, true, from, to, items), y: laneAt(y, false, from, to, items) })), to];
  let path = `M ${from.x} ${from.y}`;
  const soft = way.length === 2 ? way[0].bend : undefined, down = to.y - from.y;
  if (soft !== undefined && Math.abs(down) < 2 * soft) {
    // A line that goes up or down only a little has no room for two corners: it is one curve, whose middle lies on its strip.
    const steep = Math.abs(down) / (2 * soft), x = points[1].x - (way[0].x.shift ?? 0) * 0.6 * (1 - steep), y = (from.y + to.y) / 2, lean = Math.min(x - from.x, to.x - x) / 4 * (1 - steep), far = 0.5 + 0.2 * steep;
    return `${path} C ${from.x + (x - from.x) * far} ${from.y} ${x - lean} ${y - down / 4} ${x} ${y} C ${x + lean} ${y + down / 4} ${to.x - (to.x - x) * far} ${to.y} ${to.x} ${to.y}`;
  }
  for (let index = 1; index < points.length - 1; index++) {
    const before = points[index - 1], at = points[index], after = points[index + 1];
    const back = Math.hypot(at.x - before.x, at.y - before.y), on = Math.hypot(after.x - at.x, after.y - at.y), round = Math.min(ROUND, back / 2, on / 2);
    if (back < 0.5 || on < 0.5) continue;
    const bend = way[index - 1].bend;
    if (bend !== undefined) {
      const came = Math.min(bend, index === 1 ? back - 2 : back / 2), goes = Math.min(bend, index === points.length - 2 ? on - 2 : on / 2);
      const start = { x: at.x + (before.x - at.x) / back * came, y: at.y + (before.y - at.y) / back * came }, end = { x: at.x + (after.x - at.x) / on * goes, y: at.y + (after.y - at.y) / on * goes }, k = 0.56;
      path += ` L ${start.x} ${start.y} C ${start.x + (at.x - start.x) * k} ${start.y + (at.y - start.y) * k} ${end.x + (at.x - end.x) * k} ${end.y + (at.y - end.y) * k} ${end.x} ${end.y}`;
      continue;
    }
    const start = { x: at.x + (before.x - at.x) / back * round, y: at.y + (before.y - at.y) / back * round }, end = { x: at.x + (after.x - at.x) / on * round, y: at.y + (after.y - at.y) / on * round };
    path += ` L ${start.x} ${start.y} Q ${at.x} ${at.y} ${end.x} ${end.y}`;
  }
  return `${path} L ${to.x} ${to.y}`;
}

/** Whether one plain curve between two ports keeps clear of every card, its own two included, and of what it is to go round. */
export function isClear(from: Port, to: Port, own: readonly string[], items: Items, { round, inside }: Pick<Room, "round" | "inside"> = ANYWHERE): boolean {
  const [a, b, c, d] = straight(from, to);
  for (let step = 1; step < 24; step++) {
    const t = step / 24, u = 1 - t;
    const x = u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x, y = u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * d.y;
    if (round.some(({ left, right, top, bottom }) => x > left && x < right && y > top && y < bottom)) return false;
    // Where the folder that holds both ends has a step in its edge, a curve could cut the corner.
    if (inside?.some(({ left, right, top, bottom }) => x > left && x < right && (y < top - HEAD || y > bottom + FLOOR))) return false;
    for (const card of items.values()) {
      const room = own.includes(card.id) ? -3 : 3;
      if (x > card.left - room && x < card.left + card.width + room && y > (own.includes(card.id) ? card.top : topOf(card)) - room && y < card.top + card.height + room) return false;
    }
  }
  return true;
}

interface Grid { xs: Array<{ at: number; lane: Lane }>; ys: Array<{ at: number; lane: Lane }> }
/** How far each card stands under the next one over it in its column, where that is too near for a line to pass at its usual distance. */
function gapsAbove(cards: readonly PosedItem[]): Map<string, { gap: number; over: string }> {
  const gaps = new Map<string, { gap: number; over: string }>();
  for (const card of cards) {
    const over = cards.filter(each => each !== card && each.left < card.left + card.width && each.left + each.width > card.left && each.top < card.top).reduce<PosedItem | null>((last, each) => !last || each.top + each.height > last.top + last.height ? each : last, null);
    const gap = over ? card.top - over.top - over.height : Infinity;
    if (gap > 4 && gap <= 2 * CLEAR + (card.above ?? 0)) gaps.set(card.id, { gap, over: over!.id });
  }
  return gaps;
}
const firstNotBelow = (lanes: ReadonlyArray<{ at: number }>, at: number): number => {
  let low = 0, high = lanes.length;
  while (low < high) { const middle = (low + high) >> 1; if (lanes[middle].at < at) low = middle + 1; else high = middle; }
  return low;
};

/** What lines have in common: the middles of the rooms between columns, and how much of a stretch another line of the same road runs along already. */
export interface Shared {
  /** Where lines go up and down between two columns. */
  middles: ReadonlyArray<{ at: number; lane: Lane }>;
  /** Whether lines also go up and down beside the first column and the last, as one that leads back does. */
  outer: boolean;
  /** The part of a stretch, from 0 to 1, that is on the road already. */
  onRoad(axis: "x" | "y", at: number, from: number, to: number): number;
  /** The heights this road already has somewhere, where another of its lines may join it. */
  levels: ReadonlyArray<{ at: number; lane: Lane }>;
  /** What a pixel of new road costs, where a pixel of a line costs 1. */
  price: number;
  /** Half as wide as the road is where it is widest: it keeps that much further from what it passes. */
  half: number;
}

/** The way with the fewest turns and the least length through the clear lanes, and what it costs; null where there is none. */
export function findWay(from: Port, to: Port, items: Items, room: Room = ANYWHERE, shared: Shared | null = null): { way: Way; cost: number } | null {
  const cards = [...items.values()], { beside, inside, round, between, names } = room, gaps = room.narrow ? gapsAbove(cards) : null, half = shared?.half ?? 0;
  const lefts = cards.map(({ left }) => left), rights = cards.map(({ left, width }) => left + width), firstLeft = Math.min(...lefts), lastRight = Math.max(...rights);
  const middleBeside = (port: Port): number | undefined => { const all = shared?.middles.filter(({ at }) => (at - port.x) * outward(port.edge) > 0 && Math.abs(at - port.x) < 400) ?? []; return all.length ? all.reduce((best, each) => Math.abs(each.at - port.x) < Math.abs(best.at - port.x) ? each : best).at : undefined; };
  const exit = (port: Port): Point => across(port.edge) ? { x: middleBeside(port) ?? port.x + outward(port.edge) * beside, y: port.y } : { x: port.x, y: port.y + outward(port.edge) * LANE };
  const first = exit(from), last = exit(to);
  const owner = (port: Port, end: "from" | "to"): Lane => {
    // The lane beside the port's own card, so that it follows the card as it moves.
    const card = cards.find(each => port.x >= each.left - 1 && port.x <= each.left + each.width + 1 && port.y >= each.top - 1 && port.y <= each.top + each.height + 1);
    return card ? { by: card.id, edge: port.edge, off: across(port.edge) ? beside : LANE } : { by: end, edge: null };
  };
  // Beside a folder a lane is told by the card nearest that edge, which it moves with.
  const past = (id: string, edge: "top" | "bottom", at: number): Grid["ys"] => {
    const card = items.get(id);
    return card ? [{ at, lane: { by: id, edge, off: edge === "top" ? topOf(card) - at : at - card.top - card.height } }] : [];
  };
  const grid: Grid = {
    xs: shared?.middles.length ? [...shared.middles, ...shared.outer ? cards.flatMap(card => [...card.left === firstLeft ? [{ at: card.left - beside, lane: { by: card.id, edge: "left" as const, off: beside } }] : [], ...card.left + card.width === lastRight ? [{ at: card.left + card.width + beside, lane: { by: card.id, edge: "right" as const, off: beside } }] : []]) : []] : [...cards.flatMap(card => [{ at: card.left - beside, lane: { by: card.id, edge: "left" as const, off: beside } }, { at: card.left + card.width + beside, lane: { by: card.id, edge: "right" as const, off: beside } }]),
      { at: first.x, lane: across(from.edge) ? owner(from, "from") : { by: "from", edge: null } }, { at: last.x, lane: across(to.edge) ? owner(to, "to") : { by: "to", edge: null } }],
    ys: [...shared?.levels ?? [], ...cards.flatMap(card => [{ at: topOf(card) - LANE - half, lane: { by: card.id, edge: "top" as const, off: LANE + half } }, { at: card.top + card.height + LANE + half, lane: { by: card.id, edge: "bottom" as const, off: LANE + half } }]),
      ...[...gaps ?? []].map(([id, { gap }]) => { const card = items.get(id)!; return { at: card.top - gap / 2, lane: { by: id, edge: "top" as const, off: gap / 2 - (card.above ?? 0) } }; }), ...round.flatMap(each => [...past(each.first, "top", each.top - PAST - half), ...past(each.last, "bottom", each.bottom + PAST + half)]),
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
  const block = ({ left, right, top, bottom }: Rect, both = true): void => {
    const x0 = firstNotBelow(xs, left), x1 = firstNotBelow(xs, right), y0 = firstNotBelow(ys, top), y1 = firstNotBelow(ys, bottom);
    for (let y = y0; y < y1; y++) for (let x = Math.max(0, x0 - 1); x < x1; x++) level[y * wide + x] = 1;
    if (both) for (let x = x0; x < x1; x++) for (let y = Math.max(0, y0 - 1); y < y1; y++) upright[y * wide + x] = 1;
  };
  const under = new Map([...gaps ?? []].map(([, { gap, over }]) => [over, gap]));
  for (const card of cards) {
    const above = gaps?.get(card.id)?.gap, below = under.get(card.id);
    block({ left: card.left - NEAR, right: card.left + card.width + NEAR, top: above === undefined ? topOf(card) - CLEAR - half : card.top - above / 2 + 1, bottom: card.top + card.height + (below === undefined ? CLEAR + half : below / 2 - 1) });
  }
  for (const { left, right, top, bottom } of round) block({ left: left - NEAR, right: right + NEAR, top: top - NEAR - half, bottom: bottom + NEAR + half });
  for (const each of [...names, ...between]) block(each, false);
  // What an upright step costs beside its length: a step over a stranger's upper edge crosses the whole of it.
  const over = new Float64Array(wide * high);
  for (const { left, right, top } of between) {
    const y = firstNotBelow(ys, top) - 1;
    if (y >= 0) for (let x = firstNotBelow(xs, left); x < wide && xs[x].at < right; x++) over[y * wide + x] += ACROSS;
  }
  if (inside) {
    const within = (left: number, right: number, top: number, bottom: number): boolean => left >= inside[0].left && right <= inside.at(-1)!.right
      && inside.every(each => each.right <= left || each.left >= right || each.top <= top && each.bottom >= bottom);
    for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) {
      if (x + 1 < wide && !within(xs[x].at, xs[x + 1].at, ys[y].at, ys[y].at)) level[y * wide + x] = 1;
      if (y + 1 < high && !within(xs[x].at, xs[x].at, ys[y].at, ys[y + 1].at)) upright[y * wide + x] = 1;
    }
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
      const fresh = !shared ? 0 : length * shared.price * (1 - (dir ? shared.onRoad("x", xs[x].at, ys[y].at, ys[Math.floor(next / wide)].at) : shared.onRoad("y", ys[y].at, xs[x].at, xs[next % wide].at)));
      const price = cost + length + fresh + (dir === turned ? 0 : TURN), key = next * 2 + dir;
      if (price < costs[key]) { costs[key] = price; came[key] = state; push(price, key); }
    };
    if (x + 1 < wide && !level[at]) step(at + 1, 0, xs[x + 1].at - xs[x].at);
    if (x > 0 && !level[at - 1]) step(at - 1, 0, xs[x].at - xs[x - 1].at);
    if (y + 1 < high && !upright[at]) step(at + wide, 1, ys[y + 1].at - ys[y].at + over[at]);
    if (y > 0 && !upright[at - wide]) step(at - wide, 1, ys[y].at - ys[y - 1].at + over[at - wide]);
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
