/**
 * @file bowl.ts
 * @description Stands what a folder holds round a clearing that is open to where one comes from, so that whoever goes in has it all before them and
 * nothing of the neighbours in between. What is used most in it is drawn to the middle of the wall, straight ahead, what uses one another stands side by side, and folders
 * in it stand in the same wall with their own openings turned to the clearing. Every part of it says something: the wall is what the folder holds, how wide the clearing is says how
 * much that is, and the opening leads to its holder.
 *
 * The owner chose it on January 1, 2027, from twelve pairs without names: it was never the one they would rather not go into, and the heap
 * that stood there before was never the one they would (AI-Agent-Workspace/AgentSessionHistory/2027/01/2027-01-01/Research/cave/README.md). A folder with few things in it is a small heap as before, since
 * there one sees everything anyway.
 */
import { GROW, skinAt, type Tie } from "./grow";
import type { Door, Folder } from "./nest";

type Spot = [x: number, y: number, z: number];
/** From how many things on a folder is a wall round a clearing; and how many fewer or more it takes for one that stands to become the other, so that it does not change to and fro. */
export const CLEARS = 7; const LATER = 2;
/** How far the opening of a folder may be off from where it should look, before the folder turns: a wall that turns moves every file in it. */
const SLACK = 20 * Math.PI / 180;
/** How far round the wall goes to either side of straight ahead, in degrees; the rest is its opening. */
const ROUND = 150 * Math.PI / 180, /** How much of the wall can be covered, since round things leave gaps. */ FILLED = 0.62, /** The air round a file and round a folder. */ ROOM = 7, WIDE = 12;
/** How strongly things are drawn to what they are tied to, to the middle of the wall by how much they are used, and to the window they lead to. */
const TIED = 0.05, AHEAD = 0.1, OUT = 0.35, /** How strongly all of them are, whether used or not, so that none stands at the far end of the wall by itself: the skin had to reach there, and the owner saw "stray hollow tubes … going nowhere" in one of the shapes of January 1, 2027. */ CLOSE = 0.05;
/** How many steps it takes from nothing, and from where things stood the day before; for how many of them a list of neighbours is good; and how many pairs are looked at in all at most. */
const STEPS = 220, AGAIN = 60, AHEAD_BY = 8, WORK = 4e8;
/** Where whoever goes into the building comes from: the corner from which the board is seen when it opens. */
const COMES: Spot = [0.6, 0.35, 0.72];

const len = (a: Spot): number => Math.hypot(a[0], a[1], a[2]), sub = (a: Spot, b: Spot): Spot => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], unit = (a: Spot): Spot => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a: Spot, b: Spot): Spot => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** One thing in a folder: a file or a folder, by its path; how large it is with its skin, and how much air it wants. */
interface Thing { key: string; r: number; room: number }
/** How a folder's things stand, seen from its own middle with its opening toward +z; how large all of it is, and where its clearing is, if it has one. */
interface Stand { said: string; spots: Map<string, Spot>; r: number; clear: Spot | null }

/** Stands the files of one building, day after day: what stood the day before is where the next day begins. */
export class Bowls {
  private readonly had = new Map<string, Stand>(); /** Where the opening of each folder looks. */ private readonly looks = new Map<string, Spot>();
  /** Where each file stands, about the middle of the building. */
  lay(root: Folder, ties: readonly Tie[], sizes: ReadonlyMap<string, number>, doors: readonly Door[] = [], heights?: ReadonlyMap<string, number>): Map<string, Spot> {
    const at = new Map<string, Spot>(), chainOf = new Map<string, string[]>(), walk = (folder: Folder, chain: string[]): void => { const own = [...chain, folder.path]; for (const one of folder.units) if (one.folder) walk(one.folder, own); else chainOf.set(one.file!, own); }; walk(root, []);
    // A tie between two files is one between the two things that hold them in the innermost folder both are in.
    const within = new Map<string, Map<string, number>>(), much = new Map<string, number>(); for (const { a, b, count, up } of ties) {
      const p = chainOf.get(a), q = chainOf.get(b); if (!p || !q) continue; let k = 0; while (k < p.length && k < q.length && p[k] === q[k]) k++; const one = p[k] ?? a, other = q[k] ?? b, folder = p[k - 1], key = one < other ? `${one}\0${other}` : `${other}\0${one}`, own = within.get(folder) ?? within.set(folder, new Map()).get(folder)!; own.set(key, (own.get(key) ?? 0) + count);
      const used = up >= 0 ? other : one; much.set(`${folder}\0${used}`, (much.get(`${folder}\0${used}`) ?? 0) + 1);
    }
    const toward = new Map<string, Spot>(); for (const { file, toward: way, pull = 1 } of doors) { const key = chainOf.get(file)?.[1] ?? file, sum = toward.get(key) ?? [0, 0, 0]; if (pull > 0) toward.set(key, [sum[0] + way[0] * pull, sum[1] + way[1] * pull, sum[2] + way[2] * pull]); }
    const stands = new Map<string, Stand>(), heightOf = (folder: Folder): number => { let height = 1; for (const one of folder.units) if (one.folder) height = Math.max(height, heightOf(one.folder) + 1); return heights?.get(folder.path) ?? height; };
    const stand = (folder: Folder, first: boolean): Stand => {
      const things = folder.units.map(({ file, folder: inner }): Thing => inner ? { key: inner.path, r: stand(inner, false).r, room: ROOM + GROW.air / 2 } : { key: file!, r: sizes.get(file!)!, room: ROOM }), own = within.get(folder.path) ?? new Map<string, number>(), index = new Map(things.map(({ key }, i) => [key, i])), pairs = [...own].map(([key, count]): [number, number, number] => { const [one, other] = key.split("\0"); return [index.get(one)!, index.get(other)!, Math.log2(1 + count)]; });
      const before = this.had.get(folder.path), said = `${things.map(({ key, r }) => `${key} ${Math.round(r)}`).join()}|${pairs.map(pair => pair.map(v => Math.round(4 * v)).join(" ")).join()}`; if (before?.said === said) { stands.set(folder.path, before); return before; }
      const weight = things.map(({ key }) => much.get(`${folder.path}\0${key}`) ?? 0), made = things.length < 2 ? { spots: things.map((): Spot => [0, 0, 0]), clear: null } : things.length < (before ? before.clear ? CLEARS - LATER : CLEARS + LATER : CLEARS) || filled(things, narrowest(things)) < (before ? before.clear ? STAYS : COMES_TO : ROUNDS) ? { spots: heap(things, pairs, before?.spots), clear: null } : wall(things, pairs, weight, before, first ? turnedIn(things.map(({ key }) => toward.get(key))) : undefined);
      // About the middle of the ball round all of it.
      let c: Spot = made.clear ? [0, 0, -0.5 * Math.max(...made.spots.map(len))] : [0, 0, 0], reach = 0; for (let round = 0; round < 80; round++) { let far = 0; reach = 0; made.spots.forEach((p, k) => { const d = len(sub(p, c)) + things[k].r; if (d > reach) { reach = d; far = k; } }); const by = 0.5 / (round + 2), to = sub(made.spots[far], c); c = [c[0] + to[0] * by, c[1] + to[1] * by, c[2] + to[2] * by]; }
      const all: Stand = { said, spots: new Map(things.map(({ key }, k) => [key, sub(made.spots[k], c)])), r: reach + skinAt(heightOf(folder)), clear: made.clear && sub(made.clear, c) }; this.had.set(folder.path, all); stands.set(folder.path, all); return all;
    }; stand(root, true);
    // From the outermost in: each folder's opening is turned to the clearing it stands round, and it stays upright.
    const put = (folder: Folder, middle: Spot, open: Spot): void => {
      const { spots, clear } = stands.get(folder.path)!, z = this.turned(folder.path, unit([open[0], Math.max(-0.5, Math.min(0.5, open[1])), open[2]])), x = unit(cross([0, 1, 0], z)), y = cross(z, x), out = (p: Spot): Spot => [middle[0] + x[0] * p[0] + y[0] * p[1] + z[0] * p[2], middle[1] + x[1] * p[0] + y[1] * p[1] + z[1] * p[2], middle[2] + x[2] * p[0] + y[2] * p[1] + z[2] * p[2]], to = clear ? out(clear) : middle;
      for (const { file, folder: inner } of folder.units) { const p = out(spots.get(inner?.path ?? file!)!); if (inner) { const way = sub(to, p); /* Where its holder is a heap there is no clearing to look at, and it looks where its holder does: out. */ put(inner, p, clear && len(way) > 1e-3 ? unit(way) : open); } else at.set(file!, p); }
    }; put(root, [0, 0, 0], unit(COMES)); return at;
  }
  /** Where a folder looks that should look there: where it looked before, or as little away from that as will do. */
  private turned(path: string, to: Spot): Spot {
    const from = this.looks.get(path); let look = to; if (from) { const off = Math.acos(Math.max(-1, Math.min(1, from[0] * to[0] + from[1] * to[1] + from[2] * to[2]))); if (off <= SLACK) look = from; else if (off < 3.1) { const a = Math.sin(off - SLACK) / Math.sin(off), b = Math.sin(SLACK) / Math.sin(off); look = unit([to[0] * a + from[0] * b, to[1] * a + from[1] * b, to[2] * a + from[2] * b]); } }
    this.looks.set(path, look); return look;
  }
}
/** A direction of the board as the outermost folder sees it, whose opening is toward whoever comes. */
function turnedIn(ways: readonly (Spot | undefined)[]): (Spot | undefined)[] { const z = unit(COMES), x = unit(cross([0, 1, 0], z)), y = cross(z, x); return ways.map(way => way && unit([way[0] * x[0] + way[1] * x[1] + way[2] * x[2], way[0] * y[0] + way[1] * y[1] + way[2] * y[2], way[0] * z[0] + way[1] * z[1] + way[2] * z[2]])); }

/** Spread over a ball from straight ahead outward, each as far from the others as the last: where things begin that nobody has seen before. */
const spiral = (k: number, many: number): Spot => { const depth = -1 + 1.72 * (k + 0.5) / many, wide = Math.sqrt(1 - depth * depth), turn = k * 2.399963; return [wide * Math.cos(turn), wide * Math.sin(turn), depth]; };
/** Keeps a direction on the wall and out of its opening. */
function onWall([x, y, z]: Spot): Spot { const round = Math.atan2(x, -z); if (Math.abs(round) <= ROUND) return [x, y, z]; const wide = Math.hypot(x, z), to = Math.sign(round || 1) * ROUND; return [wide * Math.sin(to), y, -wide * Math.cos(to)]; }

/** How much of a wall round a clearing so wide these things would cover. */
const filled = (things: readonly Thing[], R: number): number => things.reduce((sum, { r, room }) => sum + ((r + room) / (R + r)) ** 2, 0) * Math.PI / FILLED / (4 * ROUND);
/** How narrow a clearing may be at least: no narrower than what stands at it asks for. */
const narrowest = (things: readonly Thing[]): number => Math.max(0.55 * Math.max(...things.map(({ r, room }) => r + room)), WIDE);
/** How much of the narrowest wall has to be covered for there to be one: otherwise one thing is nearly all there is, and round it the few others are a small heap. What stood round a clearing, or did not, the day before changes that less readily. */
const ROUNDS = 0.6, STAYS = 0.45, COMES_TO = 0.8;

/** The wall: everything at one distance from the clearing, as near as there is room for. */
function wall(things: readonly Thing[], ties: readonly (readonly [number, number, number])[], weight: readonly number[], before: Stand | undefined, out: readonly (Spot | undefined)[] = []): { spots: Spot[]; clear: Spot } {
  const n = things.length, most = Math.max(1, ...weight); let R = narrowest(things); while (filled(things, R) > 1) R *= 1.04;
  // Who was there stays where they were, seen from the clearing or, where there was none, from before the heap; who is new comes beside what they are tied to, or, where nobody was there, by how much they are used.
  const known = things.map(({ key }) => before?.spots.get(key)), old = known.map((p): Spot | undefined => p && onWall(unit(sub(p, before!.clear ?? [0, 0, before!.r])))), fresh = old.filter(one => !one).length, order = things.map((_, k) => k).sort((a, b) => weight[b] - weight[a] || (things[a].key < things[b].key ? -1 : 1)), dir: Spot[] = new Array<Spot>(n); order.forEach((k, rank) => { dir[k] = old[k] ?? onWall(spiral(rank, n)); });
  if (before && fresh < n) for (const k of order) if (!old[k]) { const beside = ties.flatMap(([a, b]) => a === k && old[b] ? [old[b]] : b === k && old[a] ? [old[a]] : []); if (beside.length) dir[k] = onWall(unit([beside.reduce((s, p) => s + p[0], 0.02 * (k % 7)), beside.reduce((s, p) => s + p[1], 0.02 * (k % 5)), beside.reduce((s, p) => s + p[2], 0)])); }
  if (before?.clear) { const was = Math.min(...things.flatMap(({ key, r }) => { const p = before.spots.get(key); return p ? [len(sub(p, before.clear!)) - r] : []; })); /* A clearing that is a little too wide stays as wide as it is. */ if (was > R && was < 1.18 * R) R = was; }
  const warm = Boolean(before?.clear) && fresh < 0.3 * n, heat0 = !warm ? 1 : fresh ? 0.2 : 0.05, far = things.map(({ r }) => R + r), steps = Math.min(warm ? AGAIN : STEPS, Math.max(6, Math.floor(WORK / (n * n)))), mx = new Float64Array(n), my = new Float64Array(n), mz = new Float64Array(n), hits = new Int32Array(n), close: number[] = [];
  let worst = 1; for (let attempt = 0; attempt < 14 && worst > 0.05; attempt++) {
    if (attempt) { R *= 1.05; things.forEach(({ r }, k) => { far[k] = R + r; }); } const rounds = attempt ? Math.min(60, steps) : steps;
    for (let s = 0; s < rounds; s++) {
      const heat = attempt ? 0 : heat0 * (1 - s / rounds); mx.fill(0); my.fill(0); mz.fill(0); hits.fill(0); worst = 0;
      if (heat > 0.02) {
        for (const [a, b, much] of ties) { const k = TIED * heat * much / (1 + Math.sqrt(Math.min(weight[a], weight[b]) + 1)), dx = (dir[b][0] - dir[a][0]) * k, dy = (dir[b][1] - dir[a][1]) * k, dz = (dir[b][2] - dir[a][2]) * k; mx[a] += dx; my[a] += dy; mz[a] += dz; mx[b] -= dx; my[b] -= dy; mz[b] -= dz; }
        for (let k = 0; k < n; k++) { const pull = heat * (CLOSE + AHEAD * Math.sqrt(weight[k] / most)), way = out[k]; mx[k] -= dir[k][0] * pull; my[k] += (0.06 - dir[k][1]) * pull; mz[k] += (-1 - dir[k][2]) * pull; if (way) { const to = OUT * heat; mx[k] += (way[0] - dir[k][0]) * to; my[k] += (way[1] - dir[k][1]) * to; mz[k] += (way[2] - dir[k][2]) * to; } }
      }
      // Who could come to touch whom is written down for some steps ahead: in a folder of hundreds that is most of the work.
      if (s % AHEAD_BY === 0) { close.length = 0; for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) { const reach = 1.25 * (things[a].r + things[b].r + things[a].room + things[b].room) + 8, dx = dir[a][0] * far[a] - dir[b][0] * far[b], dy = dir[a][1] * far[a] - dir[b][1] * far[b], dz = dir[a][2] * far[a] - dir[b][2] * far[b]; if (dx * dx + dy * dy + dz * dz < reach * reach) close.push(a, b); } }
      for (let i = 0; i < close.length; i += 2) {
        const a = close[i], b = close[i + 1], least = things[a].r + things[b].r + things[a].room + things[b].room, dx = dir[a][0] * far[a] - dir[b][0] * far[b], dy = dir[a][1] * far[a] - dir[b][1] * far[b], dz = dir[a][2] * far[a] - dir[b][2] * far[b], d2 = dx * dx + dy * dy + dz * dz; if (d2 >= least * least) continue;
        const d = Math.sqrt(d2), gap = least - d; worst = Math.max(worst, gap / least); const push = 0.5 * gap / Math.sqrt(far[a] * far[b]) / Math.max(1e-3, d); if (d < 1e-4) { mx[a] += 1e-3 * (a - b); my[a] += 1e-3; } else { mx[a] += dx * push; my[a] += dy * push; mz[a] += dz * push; mx[b] -= dx * push; my[b] -= dy * push; mz[b] -= dz * push; } hits[a]++; hits[b]++;
      }
      for (let k = 0; k < n; k++) { const less = hits[k] > 2 ? 2 / hits[k] : 1; dir[k] = onWall(unit([dir[k][0] + mx[k] * less, dir[k][1] + my[k] * less, dir[k][2] + mz[k] * less])); }
    }
  }
  return { spots: dir.map((d, k): Spot => [d[0] * far[k], d[1] * far[k], d[2] * far[k]]), clear: [0, 0, 0] };
}
/** A few things as close together as their skins allow, each beside what it is tied to. What is small gives way to what is large. */
function heap(things: readonly Thing[], ties: readonly (readonly [number, number, number])[], before: ReadonlyMap<string, Spot> | undefined): Spot[] {
  const n = things.length, wide = Math.max(...things.map(({ r, room }) => r + room)), at = things.map(({ key }, k): Spot => before?.get(key) ?? (([x, y, z]: Spot): Spot => [x * wide, y * wide, z * wide])(spiral(k, n))), warm = before !== undefined && things.every(({ key }) => before.has(key)), steps = warm ? 80 : 260, /** So that what is tied to many is not torn about between them. */ held = things.map(() => 0);
  for (const [a, b, much] of ties) { held[a] += Math.min(2, much); held[b] += Math.min(2, much); }
  for (let s = 0; s < steps; s++) {
    const heat = Math.max(0, 1 - s / (0.75 * steps)) * (warm ? 0.3 : 1), move = at.map(([x, y, z]): Spot => [-0.02 * heat * x, -0.03 * heat * y, -0.02 * heat * z]), hits = at.map(() => 0), by = (k: number, d: Spot, much: number): void => { move[k] = [move[k][0] + d[0] * much, move[k][1] + d[1] * much, move[k][2] + d[2] * much]; }, gives = (k: number, other: number): number => things[other].r / (things[k].r + things[other].r);
    if (heat) for (const [a, b, much] of ties) { const d = sub(at[b], at[a]), l = len(d) || 1, rest = things[a].r + things[b].r + 0.7 * (things[a].room + things[b].room); if (l > rest) { const k = 0.12 * heat * Math.min(2, much) * (l - rest) / l; by(a, d, k * gives(a, b) / Math.max(1, held[a] / 4)); by(b, d, -k * gives(b, a) / Math.max(1, held[b] / 4)); } }
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) { const d = sub(at[a], at[b]), l = len(d) || 1e-3, gap = things[a].r + things[b].r + things[a].room + things[b].room - l; if (gap <= 0) continue; by(a, l > 1e-2 ? d : [0.01, 0.01 * (a + 1), 0], gives(a, b) * gap / l); by(b, l > 1e-2 ? d : [0.01, 0.01 * (b + 1), 0], -gives(b, a) * gap / l); hits[a]++; hits[b]++; }
    for (let k = 0; k < n; k++) { const less = hits[k] > 2 ? 2 / hits[k] : 1; at[k] = [at[k][0] + move[k][0] * less, at[k][1] + move[k][1] * less, at[k][2] + move[k][2] * less]; }
  } return at;
}
