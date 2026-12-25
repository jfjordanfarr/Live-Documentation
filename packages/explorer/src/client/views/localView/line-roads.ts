/**
 * Lays the lines of a held picture out as roads, and draws each road as one wire. What a held card has on one side runs
 * together for as long as it goes the same way: from every pin a branch, between two columns one trunk in the middle of
 * the room there, and to every pin a branch again. A road is as wide as the lines in it are many, everywhere along it.
 *
 * A line keeps its own way along the middle of its road, so that it can be lit alone, pointed at and ridden.
 * Pure: no DOM.
 */

import type { PosedItem } from "./branch-motion";
import { findWay, laneAt, type Lane, type Port, type Rect, type Room, type Shared, type Way } from "./line-ways";

/** One line to lay: the road it belongs to, its two ends, and where it may run. */
export interface RoadLine { id: string; road: string; from: Port; to: Port; room?: Room; ownItems: readonly string[] }
/** What a road looks like, and what one costs. */
export interface RoadLook {
  /** What a pixel of new road costs beside a pixel of line. */
  price: number;
  /** How wide one line is; so many lines are so many times as wide. */
  width: number;
  /** Between two roads in one room. */
  apart: number;
}
/** A line laid: the road it is on, and its corners along the middle of that road. */
export interface Laid { road: string; way: Way }
/** A line where it stands on one frame: its corners from pin to pin. */
export type Track = Array<{ x: number; y: number }>;
type Items = ReadonlyMap<string, PosedItem>;
interface Gutter { at: number; left: number; right: number; lane: Lane }

/** The rooms between neighbouring columns, from left to right. */
export function guttersOf(items: Items): Gutter[] {
  const cards = [...items.values()], lefts = [...new Set(cards.map(card => Math.round(card.left)))].sort((a, b) => a - b), gutters: Gutter[] = [];
  for (const left of lefts.slice(1)) {
    const before = cards.filter(card => card.left + card.width <= left + 1);
    if (!before.length) continue;
    const card = before.reduce((best, each) => each.left + each.width > best.left + best.width ? each : best), right = card.left + card.width, at = (right + left) / 2;
    gutters.push({ at, left: right, right: left, lane: { by: card.id, edge: "right", off: at - right } });
  }
  return gutters;
}

/** The free room between two places across the page, from top to bottom. */
function roomsOver(from: number, to: number, items: Items, folders: readonly Rect[], straight: readonly Rect[], lines: ReadonlySet<Room>): Array<{ low: number; high: number }> {
  const over = (left: number, right: number): boolean => left < to - 1 && right > from + 1, taken: Array<[number, number]> = [];
  for (const card of items.values()) if (over(card.left, card.left + card.width)) taken.push([card.top - (card.above ?? 0), card.top + card.height]);
  for (const { left, right, top, bottom } of folders) if (over(left, right)) taken.push([top - 1, top + 1], [bottom - 1, bottom + 1]);
  for (const { left, right, top, bottom } of straight) if (over(left, right)) taken.push([top, bottom]);
  // Not through a folder that holds neither end of one of its lines, nor out of the one that holds both.
  for (const { round, inside } of lines) {
    for (const { left, right, top, bottom } of round) if (over(left, right)) taken.push([top - 1, bottom + 1]);
    for (const { left, right, top, bottom } of inside ?? []) if (over(left, right)) taken.push([-Infinity, top], [bottom, Infinity]);
  }
  taken.sort((a, b) => a[0] - b[0]);
  const rooms: Array<{ low: number; high: number }> = [];
  let low = -Infinity;
  for (const [a, b] of taken) { if (a > low + 1) rooms.push({ low, high: a }); low = Math.max(low, b); }
  if (low < Infinity) rooms.push({ low, high: Infinity });
  return rooms;
}
/** How far from its own height a road looks for room. */
const FAR = 60;
/** Gives every level road the nearest room that has place for it beside those that came before it; where there is none, the one with the most; and with no room near it stays where it is. */
function shareRooms(roads: ReadonlyArray<{ at: number; wide: number; from: number; to: number; rooms: ReadonlyArray<{ low: number; high: number }> }>, apart: number): Array<{ low: number; high: number }> {
  const given: Array<{ low: number; high: number }> = [];
  roads.forEach(({ at, wide, from, to, rooms }, index) => {
    const away = (room: { low: number; high: number }): number => Math.max(0, room.low - at, at - room.high);
    const left = (room: { low: number; high: number }): number => given.reduce((free, other, each) => roads[each].from < to - EPS && from < roads[each].to - EPS && other.low < room.high && room.low < other.high ? free - roads[each].wide - apart : free, room.high - room.low - 4);
    const near = rooms.filter(each => away(each) < FAR).sort((a, b) => away(a) - away(b));
    given[index] = near.find(each => left(each) >= wide) ?? near.sort((a, b) => left(b) - left(a) || away(a) - away(b))[0] ?? { low: at, high: at };
  });
  return given;
}

/** One of several things that stand over one another: where it would like to be, how far it reaches to both sides, and the room it has. */
interface Level { at: number; half: number; low: number; high: number; /** Its reach across the page: only what overlaps there stands apart. */ from: number; to: number }
/** Sets level roads apart that would lie on one another, each as near to its own place as the others leave it. In the order given, from top to bottom. */
export function setApart(levels: readonly Level[], apart: number): number[] {
  const meet = (p: Level, q: Level): boolean => p.from < q.to - EPS && q.from < p.to - EPS;
  const lay = (gap: number): { places: number[]; fits: boolean } => {
    // From the top each as high as it can be, from the foot each as low; between the two answers all of them stand apart as well.
    const down = levels.map(({ at }) => at), up = [...down], least = (index: number, all: readonly number[]): number => levels.slice(0, index).reduce((most, other, each) => meet(other, levels[index]) ? Math.max(most, all[each] + other.half + levels[index].half + gap) : most, levels[index].low + levels[index].half + 2);
    const most = (index: number, all: readonly number[]): number => levels.reduce((low, other, each) => each > index && meet(other, levels[index]) ? Math.min(low, all[each] - other.half - levels[index].half - gap) : low, levels[index].high - levels[index].half - 2);
    levels.forEach((_, index) => { down[index] = Math.max(down[index], least(index, down)); });
    for (let index = levels.length - 1; index >= 0; index--) { down[index] = Math.min(down[index], most(index, down)); up[index] = Math.min(up[index], most(index, up)); }
    levels.forEach((_, index) => { up[index] = Math.max(up[index], least(index, up)); });
    const places = down.map((place, index) => (place + up[index]) / 2);
    return { places, fits: places.every((place, index) => place > least(index, places) - 0.5 && place < most(index, places) + 0.5) };
  };
  const gaps = [apart, apart * 0.6, apart * 0.3, 1];
  for (const gap of gaps) { const made = lay(gap); if (made.fits) return made.places; }
  return lay(0).places;
}

const EPS = 0.75;

/** How each line runs: its corners, along the middle of its road. */
export function layRoads(lines: readonly RoadLine[], items: Items, look: RoadLook, folders: readonly Rect[] = []): Map<string, Laid> {
  const gutters = guttersOf(items), taken = new Map<string, Array<[number, number]>>(), ways: Array<{ line: RoadLine; way: Way; points: Array<{ x: number; y: number }> } | null> = [], known = new Map<string, Way>();
  const keyOf = (road: string, axis: "x" | "y", at: number): string => `${road}\0${axis}${Math.round(at)}`;
  const covered = (key: string, from: number, to: number): number => {
    const low = Math.min(from, to), high = Math.max(from, to), parts = taken.get(key);
    if (!parts || high - low < EPS) return 0;
    let sum = 0, end = low;
    for (const [a, b] of [...parts].sort((p, q) => p[0] - q[0])) { const start = Math.max(a, end), stop = Math.min(b, high); if (stop > start) { sum += stop - start; end = stop; } }
    return sum / (high - low);
  };
  // How many lines a road has, and how many of them join the same two things, at most: so wide is it where it passes others.
  const pairs = new Map<string, number>(), most = new Map<string, number>(), whole = new Map<string, number>(), pairOf = ({ road, ownItems }: RoadLine): string => `${road}\0${ownItems.join()}`;
  for (const line of lines) { whole.set(line.road, (whole.get(line.road) ?? 0) + 1); const count = (pairs.get(pairOf(line)) ?? 0) + 1; pairs.set(pairOf(line), count); most.set(line.road, Math.max(most.get(line.road) ?? 0, count)); }
  // The longest lines first: a short one then finds a road where it needs one.
  // Of what joins two things the line that climbs least comes first, and the others go its way.
  const wide = ({ from, to }: RoadLine): number => Math.abs(to.x - from.x), climb = ({ from, to }: RoadLine): number => Math.abs(to.y - from.y), highest = new Map<string, number>();
  for (const line of lines) highest.set(pairOf(line), Math.max(highest.get(pairOf(line)) ?? 0, climb(line)));
  const order = lines.map((_, index) => index).sort((a, b) => { const [p, q] = [pairOf(lines[a]), pairOf(lines[b])]; return wide(lines[b]) - wide(lines[a]) || highest.get(q)! - highest.get(p)! || (p < q ? -1 : p > q ? 1 : climb(lines[a]) - climb(lines[b])) || a - b; });
  const levels = new Map<string, Array<{ at: number; lane: Lane }>>();
  for (const index of order) {
    const line = lines[index], { from, to } = line, forward = from.edge === "right" && to.edge === "left" && to.x > from.x, inside = line.room?.inside, between = forward ? gutters.filter(({ at }) => at > from.x && at < to.x) : gutters.filter(({ at }) => !inside || at > inside[0].left && at < inside.at(-1)!.right);
    const pair = pairOf(line);
    let way: Way | null;
    // A list may reach over several columns, and stand across the room between two of them.
    const open = ({ at }: Gutter): boolean => ![...items.values()].some(({ left, width, top, height, above = 0 }) => left < at && left + width > at && top - above < Math.max(from.y, to.y) && top + height > Math.min(from.y, to.y));
    if (forward && between.length === 1 && open(between[0])) {
      const card = line.ownItems.find(id => { const item = items.get(id); return item && Math.abs(item.left + item.width - from.x) < 1; }), lane: Lane = card === undefined ? between[0].lane : { by: card, edge: "right", off: between[0].at - from.x };
      way = Math.abs(to.y - from.y) < 1 ? [] : [{ x: lane, y: { by: "from", edge: null } }, { x: lane, y: { by: "to", edge: null } }];
    } else if (known.has(pair)) way = known.get(pair)!.map(corner => ({ ...corner }));
    else {
      const half = most.get(line.road)! * look.width / 2, shared: Shared = { half, middles: between.map(({ at, lane }) => ({ at, lane })), outer: !forward, price: look.price, levels: levels.get(line.road) ?? [], onRoad: (axis, at, a, b) => covered(keyOf(line.road, axis, at), a, b) };
      // Clear of what it passes by its whole width where that can be, else by what joins two things; else as near as one line may come; else also round the far side of the two cards, where a list stands across the room between them; else beside a card, off the middle of the room; else behind a card's buttons; else anywhere.
      const slim: Shared = { ...shared, half: 0 }, round: Shared = { ...slim, middles: gutters.map(({ at, lane }) => ({ at, lane })), outer: true }, beside: Shared = { ...slim, middles: [] };
      const tries: Array<[Room | undefined, Shared]> = [...whole.get(line.road)! > most.get(line.road)! ? [[line.room, { ...shared, half: whole.get(line.road)! * look.width / 2 }]] as Array<[Room | undefined, Shared]> : [], [line.room, shared], [line.room, slim], [line.room, round], [line.room, beside], ...line.room ? [[{ ...line.room, narrow: true }, beside], [undefined, beside]] as Array<[Room | undefined, Shared]> : []];
      way = null;
      for (const [room, by] of tries) if ((way = findWay(from, to, items, room, by)?.way ?? null)) break;
      const [first, last] = [between[0], between.at(-1)], isAt = (corner: Way[number] | undefined, gutter: Gutter | undefined): boolean => !!corner && !!gutter && Math.abs(laneAt(corner.x, true, from, to, items) - gutter.at) < 1;
      // A line that would go straight on past another column has a corner beside each of its two cards as well: there the others come to it, and leave it.
      if (way && forward && between.length > 1) {
        const xOf = (corner: Way[number]): number => laneAt(corner.x, true, from, to, items);
        const own = (by: "from" | "to"): Lane => ({ by, edge: null });
        if (!way.length) way.push({ x: first.lane, y: own("from") }, { x: first.lane, y: own("to") });
        else if (xOf(way[0]) > first.at + 1) { way[0].y = own("from"); way.unshift({ x: first.lane, y: own("from") }, { x: first.lane, y: own("from") }); }
        if (xOf(way.at(-1)!) < last!.at - 1) { way.at(-1)!.y = own("to"); way.push({ x: last!.lane, y: own("to") }, { x: last!.lane, y: own("to") }); }
      }
      // Between its two climbs a road keeps the height of a card, not of one line's end: the others on it have other ends.
      for (let at = 0; way && at + 1 < way.length; at++) {
        const corner = way[at], next = way[at + 1];
        if (corner.y.by !== next.y.by || corner.y.by !== "from" && corner.y.by !== "to") continue;
        if (Math.abs(laneAt(corner.x, true, from, to, items) - laneAt(next.x, true, from, to, items)) < 1) continue;
        const y = corner.y.by === "from" ? from.y : to.y, card = line.ownItems.map(id => items.get(id)).find(item => item && y >= item.top - 1 && y <= item.top + item.height + 1);
        if (card) corner.y = next.y = { by: card.id, edge: "top", off: card.top - (card.above ?? 0) - y };
      }
      // What joins two cards goes one way, wherever on them it begins: only the climb beside each of the two is a line's own.
      if (way && way.length > 2 && isAt(way[0], first) && isAt(way[1], first) && isAt(way.at(-1), last) && isAt(way.at(-2), last)) known.set(pair, way);
    }
    if (!way) { ways[index] = null; continue; }
    const points = [from, ...way.map(({ x, y }) => ({ x: laneAt(x, true, from, to, items), y: laneAt(y, false, from, to, items) })), to];
    ways[index] = { line, way, points };
    for (let at = 0; at + 1 < way.length; at++) {
      const { lane, place } = { lane: way[at].y, place: points[at + 1].y }, all = levels.get(line.road) ?? levels.set(line.road, []).get(line.road)!;
      if (lane.by !== "from" && lane.by !== "to" && Math.abs(points[at + 1].x - points[at + 2].x) > EPS && !all.some(each => Math.abs(each.at - place) < 1)) all.push({ at: place, lane });
    }
    for (let at = 1; at < points.length; at++) {
      const a = points[at - 1], b = points[at], upright = Math.abs(a.x - b.x) < EPS, key = keyOf(line.road, upright ? "x" : "y", upright ? a.x : a.y);
      (taken.get(key) ?? taken.set(key, []).get(key)!).push(upright ? [Math.min(a.y, b.y), Math.max(a.y, b.y)] : [Math.min(a.x, b.x), Math.max(a.x, b.x)]);
    }
  }

  // Where one road goes up and down, or across, it has one middle, whichever card each line was measured from.
  interface Stretch { road: string; axis: "x" | "y"; at: number; lane: Lane; spans: Array<[number, number]>; shift: number; rooms: Set<Room> }
  const stretches = new Map<string, Stretch>();
  ways.forEach(each => {
    if (!each) return;
    const { line, way, points } = each;
    for (let at = 0; at + 1 < way.length; at++) {
      const a = points[at + 1], b = points[at + 2], axis = Math.abs(a.x - b.x) < EPS ? "x" : "y", place = axis === "x" ? a.x : a.y, key = keyOf(line.road, axis, place);
      const known = stretches.get(key) ?? stretches.set(key, { road: line.road, axis, at: place, lane: way[at][axis], spans: [], shift: 0, rooms: new Set() }).get(key)!;
      if (line.room) known.rooms.add(line.room);
      known.spans.push(axis === "x" ? [Math.min(a.y, b.y), Math.max(a.y, b.y)] : [Math.min(a.x, b.x), Math.max(a.x, b.x)]);
    }
  });
  const wideOf = ({ spans }: Stretch): number => { let most = 0; for (const [a] of spans) most = Math.max(most, spans.filter(([from, to]) => from <= a + EPS && to > a + EPS).length); return most * look.width; };
  const endsOf = ({ spans }: Stretch): [number, number] => [Math.min(...spans.map(([a]) => a)), Math.max(...spans.map(([, b]) => b))];
  // A line that goes straight on from its pin past another column takes room there too.
  const straight = ways.flatMap(each => !each ? [] : [[each.points[0], each.points[1]], [each.points.at(-2)!, each.points.at(-1)!]].filter(([a, b]) => Math.abs(a.y - b.y) < EPS && Math.abs(a.x - b.x) > 300).map(([a, b]): Rect => ({ left: Math.min(a.x, b.x), right: Math.max(a.x, b.x), top: a.y - look.width - 2, bottom: a.y + look.width + 2 })));
  // Roads that pass one another in one room stand beside one another there; the others keep to the middle.
  const rooms = new Map<string, Stretch[]>(), level: Stretch[] = [];
  for (const each of stretches.values()) {
    if (each.axis === "y") { level.push(each); continue; } const key = `${each.axis}${Math.round(each.at)}`; (rooms.get(key) ?? rooms.set(key, []).get(key)!).push(each); }
  for (const all of rooms.values()) {
    const seen = new Set<Stretch>();
    for (const first of all) {
      if (seen.has(first)) continue;
      const cluster = [first]; seen.add(first);
      const meet = (p: Stretch, q: Stretch): boolean => { const [a, b] = endsOf(p), [c, d] = endsOf(q); return a < d - EPS && c < b - EPS; };
      for (let at = 0; at < cluster.length; at++) for (const other of all) if (!seen.has(other) && meet(cluster[at], other)) { seen.add(other); cluster.push(other); }
      const { at } = first, wide = new Map(cluster.map(each => [each, wideOf(each)])), filled = [...wide.values()].reduce((sum, each) => sum + each, 0);
      // The room that is free there, between the cards and the folders that hold neither end. Where it is too narrow they stand nearer to one another.
      const top = Math.min(...cluster.map(each => endsOf(each)[0])), bottom = Math.max(...cluster.map(each => endsOf(each)[1])), beside: Array<Omit<Rect, "top" | "bottom">> = [...items.values()].filter(card => card.top < bottom && card.top + card.height > top).map(card => ({ left: card.left, right: card.left + card.width }));
      for (const { rooms: own } of cluster) for (const { round, inside } of own) { beside.push(...round.filter(each => each.top < bottom && each.bottom > top)); if (inside) beside.push({ left: -Infinity, right: inside[0].left }, { left: inside.at(-1)!.right, right: Infinity }); }
      const low = Math.max(-Infinity, ...beside.filter(({ right }) => right <= at).map(({ right }) => right)) + 2, high = Math.min(Infinity, ...beside.filter(({ left }) => left >= at).map(({ left }) => left)) - 2;
      // Where all of them together are wider than the room, they lie on one another by as much, and none leaves the room.
      const part = Math.min(1, (high - low) / Math.max(1, filled));
      const gap = cluster.length > 1 ? Math.max(part < 1 ? 0 : 1, Math.min(look.apart, (high - low - filled) / (cluster.length - 1))) : 0, need = filled * part + (cluster.length - 1) * gap;
      // The shortest first: what it joins lies nearer.
      cluster.sort((p, q) => { const [a, b] = endsOf(p), [c, d] = endsOf(q); return (b - a) - (d - c) || a - c; });
      let place = Math.max(low - at, Math.min(high - at - need, -need / 2));
      for (const each of cluster) { each.shift = place + wide.get(each)! * part / 2; place += wide.get(each)! * part + gap; }
    }
  }
  // How far a level road reaches is known now that its climbs stand where they stay.
  for (const each of level) each.spans = [];
  ways.forEach(each => {
    if (!each) return;
    const { line: { road }, way, points } = each, moved = (point: { x: number }): number => point.x + (stretches.get(keyOf(road, "x", point.x))?.shift ?? 0);
    for (let at = 0; at + 1 < way.length; at++) { const a = points[at + 1], b = points[at + 2]; if (Math.abs(a.x - b.x) >= EPS) stretches.get(keyOf(road, "y", a.y))!.spans.push([Math.min(moved(a), moved(b)), Math.max(moved(a), moved(b))]); }
  });
  // Level roads: what is shorter lies nearer to the card that both go round.
  const long = (each: Stretch): number => { const [a, b] = endsOf(each); return b - a; };
  level.sort((p, q) => Math.round(p.at / FAR * 2) - Math.round(q.at / FAR * 2) || long(p) - long(q));
  const asked = level.map(each => { const [from, to] = endsOf(each); return { at: each.at, wide: wideOf(each), from, to, rooms: roomsOver(from, to, items, folders, straight, each.rooms) }; }), given = shareRooms(asked, look.apart / 2);
  const inOrder = level.map((_, index) => index).sort((p, q) => (given[p].low === given[q].low ? 0 : given[p].low - given[q].low) || p - q), left = new Set(inOrder);
  const touch = (p: number, q: number): boolean => asked[p].from < asked[q].to - EPS && asked[q].from < asked[p].to - EPS && given[p].low < given[q].high && given[q].low < given[p].high;
  while (left.size) {
    // Those that share room settle it between themselves.
    const [first] = left, group = [first]; left.delete(first);
    for (let at = 0; at < group.length; at++) for (const other of left) if (touch(group[at], other)) { left.delete(other); group.push(other); }
    const together = inOrder.filter(index => group.includes(index));
    setApart(together.map(index => ({ at: asked[index].at, half: asked[index].wide / 2, from: asked[index].from, to: asked[index].to, ...given[index] })), look.apart).forEach((place, each) => { const road = level[together[each]]; road.shift = place - road.at; });
  }
  const made = new Map<string, Laid>();
  ways.forEach(each => {
    if (!each) return;
    const { line, points } = each, way = each.way.map(corner => ({ ...corner }));
    for (let at = 0; at + 1 < way.length; at++) {
      const a = points[at + 1], b = points[at + 2], axis = Math.abs(a.x - b.x) < EPS ? "x" : "y", { lane, shift } = stretches.get(keyOf(line.road, axis, axis === "x" ? a.x : a.y))!;
      for (const corner of [way[at], way[at + 1]]) corner[axis] = { ...lane, shift };
    }
    made.set(line.id, { road: line.road, way });
  });
  return made;
}

/** Where a laid line stands on this frame. */
export const trackOf = (from: Port, to: Port, way: Way, items: Items): Track => [{ x: from.x, y: from.y }, ...way.map(({ x, y }) => ({ x: laneAt(x, true, from, to, items), y: laneAt(y, false, from, to, items) })), { x: to.x, y: to.y }];

/** How far a branch reaches beside the trunk before it is one with it; how much of a row a branch may fill; and how far from its pin it has its whole width. */
const REACH = 26, ROW = 20, FUNNEL = 16, PIN = 9;
/** So far from a pin its neighbours' branches lie beside this one; farther on a road that runs straight has its whole width. */
const BESIDE = 72;
/** Over how much of its way a trunk grows or narrows where a branch meets it. */
const SWELL = 30, soft = (part: number): number => { const t = Math.max(0, Math.min(1, part)); return t * t * (3 - 2 * t); }, STEPS = [0, 0.15, 0.3, 0.5, 0.7, 0.85, 1];

/** A band along points, so wide at each of them, always drawn the same way round. */
function band(points: Track, half: readonly number[]): string {
  const left: Track = [], right: Track = [];
  points.forEach((point, index) => {
    const a = points[Math.max(0, index - 1)], b = points[Math.min(points.length - 1, index + 1)], long = Math.hypot(b.x - a.x, b.y - a.y) || 1, x = -(b.y - a.y) / long * half[index], y = (b.x - a.x) / long * half[index];
    left.push({ x: point.x + x, y: point.y + y }); right.push({ x: point.x - x, y: point.y - y });
  });
  const round = [...left, ...right.reverse()];
  if (round.reduce((sum, { x, y }, index) => { const next = round[(index + 1) % round.length]; return sum + x * next.y - next.x * y; }, 0) < 0) round.reverse();
  return `M${round.map(({ x, y }) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`;
}
const curve = ([p, q, r, s]: Track, steps = 14): Track => Array.from({ length: steps + 1 }, (_, index) => { const t = index / steps, u = 1 - t, of = (axis: "x" | "y"): number => u * u * u * p[axis] + 3 * u * u * t * q[axis] + 3 * u * t * t * r[axis] + t * t * t * s[axis]; return { x: of("x"), y: of("y") }; });

/** The shape of one road, or of some of its lines: branches and trunks, each as wide as its lines are many. */
export function roadShape(tracks: readonly Track[], width: number): string {
  const parts: string[] = [], turns = new Map<string, { at: Track[number]; from: Track[number]; to: Track[number]; back: number; on: number; count: number; came: string; goes: string }>();
  interface Lane { axis: "x" | "y"; at: number; runs: Array<{ low: number; high: number; lowBend: number; highBend: number; lowPin: boolean; highPin: boolean }> }
  const lanes = new Map<string, Lane>();
  const round = (value: number): number => Math.round(value * 2) / 2, laneKey = (axis: "x" | "y", at: number): string => `${axis}${round(at)}`;
  // How many lines go along each stretch, so that a branch reaches out from beside the whole of its trunk.
  const spans = new Map<string, Array<[number, number]>>();
  const legsOf = (track: Track): Array<{ axis: "x" | "y"; at: number; a: number; b: number }> => track.slice(1).map((b, index) => { const a = track[index], axis = Math.abs(a.x - b.x) < 0.75 && index > 0 ? "x" as const : "y" as const; return axis === "x" ? { axis, at: b.x, a: a.y, b: b.y } : { axis, at: b.y, a: a.x, b: b.x }; });
  for (const track of tracks) for (const { axis, at, a, b } of legsOf(track)) { const key = laneKey(axis, at); (spans.get(key) ?? spans.set(key, []).get(key)!).push([Math.min(a, b), Math.max(a, b)]); }
  const countAt = (key: string, place: number): number => (spans.get(key) ?? []).filter(([a, b]) => a <= place + 0.75 && b >= place - 0.75).length;
  // Every line that turns at one place turns as wide as the narrowest of them there.
  const corner = ({ x, y }: Track[number]): string => `${round(x)},${round(y)}`, bendAt = new Map<string, number>();
  for (const track of tracks) {
    const legs = legsOf(track);
    legs.slice(1).forEach((leg, index) => {
      const before = legs[index], long = Math.abs(before.b - before.a) / (index ? 2 : 1) - (index ? 0 : 6), next = Math.abs(leg.b - leg.a) / (index + 2 < legs.length ? 2 : 1) - (index + 2 < legs.length ? 0 : 6);
      const trunk = Math.max(countAt(laneKey(before.axis, before.at), before.b), countAt(laneKey(leg.axis, leg.at), leg.a)) * width / 2, key = corner(track[index + 1]);
      bendAt.set(key, Math.min(bendAt.get(key) ?? Infinity, Math.max(1, Math.min(REACH + trunk, long, next))));
    });
  }
  for (const track of tracks) {
    const legs = legsOf(track), bends = track.slice(1, -1).map(point => bendAt.get(corner(point))!);
    legs.forEach((leg, index) => {
      const key = laneKey(leg.axis, leg.at), lane = lanes.get(key) ?? lanes.set(key, { axis: leg.axis, at: leg.at, runs: [] }).get(key)!, first = index ? bends[index - 1] : 0, last = index < legs.length - 1 ? bends[index] : 0, up = leg.a <= leg.b;
      lane.runs.push({ low: Math.min(leg.a, leg.b), high: Math.max(leg.a, leg.b), lowBend: up ? first : last, highBend: up ? last : first, lowPin: up ? index === 0 : index === legs.length - 1, highPin: up ? index === legs.length - 1 : index === 0 });
      if (index === legs.length - 1) return;
      const at = track[index + 1], next = legs[index + 1], bend = bends[index], from = track[index], to = track[index + 2], out = (point: Track[number]): Track[number] => { const long = Math.hypot(point.x - at.x, point.y - at.y) || 1; return { x: at.x + (point.x - at.x) / long * bend, y: at.y + (point.y - at.y) / long * bend }; };
      const start = out(from), end = out(to), turn = [start, at, end].map(({ x, y }) => `${round(x)},${round(y)}`).join(" "), known = turns.get(turn);
      if (known) known.count += 1; else turns.set(turn, { at, from: start, to: end, back: bend, on: bend, count: 1, came: laneKey(leg.axis, leg.at), goes: laneKey(next.axis, next.at) });
    });
  }
  /** How wide a road is at a place of one of its stretches: as its lines are many, and no more than its row beside a pin. */
  const widths = new Map([...lanes].map(([key, { axis, runs }]) => {
    const cut = runs.map(run => ({ ...run,
      lowJoins: runs.some(other => other.low < run.low - 0.75 && other.high > run.low + 0.75), highJoins: runs.some(other => other.high > run.high + 0.75 && other.low < run.high - 0.75) }));
    const has = (run: typeof cut[number], place: number): number => {
      if (place < run.low - 0.01 || place > run.high + 0.01) return 0;
      const low = !run.lowBend ? 1 : run.lowJoins ? soft((place - run.low - run.lowBend) / Math.min(SWELL, run.lowBend) + 1) : place >= run.low + run.lowBend - 0.1 ? 1 : 0, high = !run.highBend ? 1 : run.highJoins ? soft((run.high - run.highBend - place) / Math.min(SWELL, run.highBend) + 1) : place <= run.high - run.highBend + 0.1 ? 1 : 0;
      return Math.min(low, high);
    };
    const pins = axis === "y" ? cut.flatMap(run => [...run.lowPin ? [run.low] : [], ...run.highPin ? [run.high] : []]) : [];
    const at = (place: number): number => {
      const lines = cut.reduce((all, run) => all + has(run, place), 0) * width;
      return Math.min(lines, ...pins.map(pin => { const away = Math.abs(place - pin); return Math.min(ROW, PIN + away * 1.5) + Math.max(0, away - BESIDE) * 0.5; }));
    };
    return [key, { cut, at }] as const;
  }));
  for (const { at, from, to, count, came, goes } of turns.values()) {
    const along = (a: Track[number], b: Track[number]): Track[number] => { const long = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.x - a.x) / long, y: (b.y - a.y) / long }; }, u = along(from, at), v = along(at, to);
    const place = (key: string, point: Track[number]): number => key.startsWith("y") ? point.x : point.y, before = widths.get(came)!, after = widths.get(goes)!;
    const whole = (key: string, point: Track[number], back: Track[number]): number => (key === came ? before : after).at(place(key, { x: point.x + back.x * 0.05, y: point.y + back.y * 0.05 }));
    const wideIn = whole(came, from, { x: -u.x, y: -u.y }), wideOut = whole(goes, to, v), own = count * width, a = Math.min(own, wideIn * Math.min(1, count / Math.max(1, countAt(came, place(came, from))))), b = Math.min(own, wideOut * Math.min(1, count / Math.max(1, countAt(goes, place(goes, to)))));
    // A branch leaves a trunk from the side it turns to, and joins one on the side it comes from.
    const start = { x: from.x + v.x * (wideIn - a) / 2, y: from.y + v.y * (wideIn - a) / 2 }, end = { x: to.x - u.x * (wideOut - b) / 2, y: to.y - u.y * (wideOut - b) / 2 }, corner = { x: Math.abs(u.x) > 0.5 ? end.x : start.x, y: Math.abs(u.x) > 0.5 ? start.y : end.y }, k = 0.56;
    const points = curve([start, { x: start.x + (corner.x - start.x) * k, y: start.y + (corner.y - start.y) * k }, { x: end.x + (corner.x - end.x) * k, y: end.y + (corner.y - end.y) * k }, end]);
    parts.push(band(points, points.map((_, index) => (a + (b - a) * index / (points.length - 1)) / 2)));
  }
  for (const [key, { axis, at }] of lanes) {
    const { cut, at: wideAt } = widths.get(key)!, places = [...new Set(cut.flatMap(run => [run.low, ...STEPS.map(part => run.low + run.lowBend - Math.min(SWELL, run.lowBend) * part), ...STEPS.map(part => run.high - run.highBend + Math.min(SWELL, run.highBend) * part), run.high, ...run.lowPin ? [run.low + 8, run.low + FUNNEL, run.low + BESIDE, run.low + BESIDE * 2, run.low + BESIDE * 3] : [], ...run.highPin ? [run.high - 8, run.high - FUNNEL, run.high - BESIDE, run.high - BESIDE * 2, run.high - BESIDE * 3] : []]).flatMap(place => [place - 0.02, place + 0.02]))].sort((a, b) => a - b);
    let points: Track = [], half: number[] = [];
    const flush = (): void => { if (points.length > 1) parts.push(band(points, half)); points = []; half = []; };
    for (const place of places) {
      const wide = wideAt(place);
      if (wide < 0.01 * width) { flush(); continue; }
      points.push(axis === "x" ? { x: at, y: place } : { x: place, y: at }); half.push(wide / 2);
    }
    flush();
    // Where rows stand too near one another for a branch to curve, it runs up to the trunk itself.
    for (const { low, high, lowBend, highBend } of cut) for (const [end, bend, out] of [[low, lowBend, 1], [high, highBend, -1]] as const) {
      const trunk = bend ? widths.get(laneKey(axis === "x" ? "y" : "x", end))?.at(at) ?? 0 : 0;
      if (!trunk || bend - trunk / 2 > 6 || bend <= trunk / 2 - 2) continue;
      const wide = wideAt(end + out * (bend + 0.05)) / 2, ends = [end + out * Math.max(0, trunk / 2 - 2), end + out * (bend + 0.5)];
      parts.push(band(ends.map(place => axis === "x" ? { x: at, y: place } : { x: place, y: at }), [wide, wide]));
    }
  }
  return parts.join("");
}
