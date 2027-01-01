/**
 * @file matter.ts
 * @description All there is to hear of a scene, taken from its data alone: the changes, how the calendar cuts them, in which
 * building every file stands, what became of the packages, and which connections were made. So the page, and a command that has no
 * page, ask the tuner the very same question, and the same history is the same song wherever it is asked for.
 */
import { Footing } from "../footing";
import { stirsOf } from "../landmarks";
import { FILLS } from "../light";
import type { SceneData, SlimFolder } from "../payload";
import type { Moment } from "./cadence";
import { heardIn, momentsOf } from "./heard";
import type { Turning } from "./piece";
import type { Link } from "./ties";
import type { Matter } from "./written";

type Spot = readonly [x: number, y: number, z: number];
const apart = (a: Spot, b: Spot): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** The calendar cut into what a slider goes through: the days of a history with the changes of each, or else one change after another. */
export function slicesOf({ days }: Pick<SceneData, "days">, moments: readonly Moment[]): number[][] { if (!days) return moments.map((_, k) => [k]); let k = 0; return days.map(({ at }) => { const list: number[] = []; while (k < moments.length && moments[k].at <= at) list.push(k++); return list; }); }

/**
 * Where every file stands in the end, and one that is gone by then where it stood among all there ever were; by its place in the
 * list of paths. With the building it stands in, -1 for none, and how far each building's files reach.
 */
function placesIn({ systems, files, paths, days }: SceneData): { at: Map<number, Spot>; houseBy: Int16Array; reach: number[] } {
  const list = paths ?? files.map(([path]) => path), place = new Map(list.map((path, i) => [path, i])), at = new Map<number, Spot>(), houseBy = new Int16Array(list.length).fill(-1), last = days ? days.length - 1 : -1, there = new Set<number>(); for (const { came, left } of days ?? []) { for (const i of came) there.add(i); for (const i of left) there.delete(i); }
  const reach = systems.map(({ nest, box: [cx, cy, wide, deep, high, floor], days: own, fine }, house) => {
    if (!nest) return 1; const middle: Spot = [cx, floor + high / 2, cy], scale = FILLS * Math.min(wide, high, deep) / nest.r, mine: number[] = [];
    const lay = (folder: SlimFolder, [x, y, z]: Spot): void => { for (const [ux, uy, uz, , what] of folder.u) { const spot: Spot = [x + ux * scale, y + uy * scale, z + uz * scale]; if (typeof what !== "number") { lay(what, spot); continue; } const i = place.get(files[what][0])!; houseBy[i] = house; at.set(i, spot); mine.push(i); } }; lay(nest, middle);
    const slim = own?.[last]; if (slim) { const spots = new Int16Array(Uint8Array.from(atob(slim.at), letter => letter.charCodeAt(0)).buffer), base = middle[1] - high / 2 * (1 - slim.room), to = fine! * scale; mine.sort((a, b) => a - b).filter(i => there.has(i)).forEach((i, k) => at.set(i, [cx + spots[3 * k] * to, base + spots[3 * k + 1] * to, cy + spots[3 * k + 2] * to])); } return nest.r * scale;
  }); return { at, houseBy, reach };
}
/** The connections that were made from day to day, but for those that were there on the first; between buildings only where one calls the other or is built on it. How far one reaches is measured against the room it is in, or against the board. */
function linksIn({ days, roads, systems }: SceneData, { at, houseBy, reach }: ReturnType<typeof placesIn>): Link[] {
  const has = new Map<number, ReadonlySet<number>>(), met = new Set<string>(), links: Link[] = [], ways = new Set(roads.flatMap(({ from, to }) => [`${from}\0${to}`, `${to}\0${from}`])), middles = systems.map(({ box: [x, z, , , high, floor] }): Spot => [x, floor + high / 2, z]), wide = Math.max(1, ...middles.flatMap(a => middles.map(b => apart(a, b))));
  days?.forEach(({ uses, left }, slice) => {
    for (const [i, ...to] of uses) {
      const before = has.get(i), a = houseBy[i], from = at.get(i); has.set(i, new Set(to)); if (!from) continue;
      for (const j of to) { const b = houseBy[j], other = at.get(j); if (before?.has(j) || !other || j === i) continue; const across = a !== b, key = `${systems[a].name}\0${systems[b].name}`; if (across && !ways.has(key)) continue; const first = across && !met.has(key); if (across) met.add(key); if (slice) links.push({ slice, from: i, to: j, houses: [a, b], far: Math.min(1, across ? apart(middles[a], middles[b]) / wide : apart(from, other) / (1.7 * reach[a])), first }); }
    }
    for (const i of left) has.delete(i);
  }); return links;
}
/** What became of the packages under each building, day by day. */
const turningsIn = ({ systems, days, packages = [], versions = [] }: SceneData): Turning[] => days ? systems.flatMap(({ ground }, house) => ground ? new Footing(ground, packages, versions).heard().map(({ day, ...rest }) => ({ slice: day, house, ...rest })) : []) : [];
/** Everything the tuner is told once. */
export function matterOf(data: SceneData): Matter {
  const moments = momentsOf(data), places = placesIn(data);
  return { files: heardIn(data), paths: data.paths ?? data.files.map(([path]) => path), moments, past: data.past, tuned: data.tuned, pitches: data.pitches, slices: slicesOf(data, moments), stirs: stirsOf(data), ...(data.days?.some(({ sizes }) => sizes) ? { sizes: data.days.map(({ sizes = [] }) => sizes) } : {}), houseBy: places.houseBy, houses: data.systems.length, shorter: Boolean(data.days ?? data.systems.filter(({ nest }) => nest).length > 1), turnings: turningsIn(data), links: linksIn(data, places) };
}
