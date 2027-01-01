/**
 * @file heard.ts
 * @description What of every file can be heard, taken from the scene as it was placed: how large it is, how high it stands,
 * how much it is used and by whom, all between nought and one over the whole board. So the page and whoever makes the page
 * ahead of time ask the tuning the very same question.
 */
import type { SceneData, SlimFolder } from "../payload";
import type { Moment, Voice } from "./cadence";
import type { Heard } from "./piece";

/** The voice that files of each kind have. */
export const KINDS: Readonly<Record<string, Voice>> = { implementation: "code", test: "test", document: "words", asset: "thing", unsupported: "unread" };
const hold = (v: number, low = 0, high = 1): number => Math.max(low, Math.min(high, v));
/** The changes of a scene, one after another: those read from git, or else one for each day of its history. */
export const momentsOf = (data: SceneData): Moment[] => data.moments ?? (data.days ?? []).map(({ came, changed, left, at }) => ({ at, came, changed, left }));
/** What of every file can be heard, by its place in the scene's list of paths. */
export function heardIn(data: SceneData): Map<number, Heard> {
  const heard = new Map<number, Heard>(), places = new Map((data.paths ?? data.files.map(([path]) => path)).map((path, i) => [path, i])), place = data.files.map(([path]) => places.get(path)!), spots: { which: number; x: number; y: number; z: number; r: number; reach: number }[] = [];
  const lay = (folder: SlimFolder, x: number, y: number, z: number, reach: number): void => { for (const [ux, uy, uz, r, what] of folder.u) if (typeof what === "number") spots.push({ which: what, x: x + ux, y: y + uy, z: z + uz, r: r - data.files[what][7], reach }); else lay(what, x + ux, y + uy, z + uz, reach); };
  for (const { nest } of data.systems) if (nest) lay(nest, 0, 0, 0, nest.r); if (!spots.length) return heard;
  const users = new Int32Array(data.files.length), strong = new Map<number, number>(), keyOf = (a: number, b: number): number => Math.min(a, b) * 1e6 + Math.max(a, b); data.files.forEach(([, , , , uses]) => { for (const to of uses) users[to]++; }); for (const [a, b, count] of data.ties ?? []) strong.set(keyOf(a, b), count);
  const at = (list: number[], share: number): number => list.sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * share))], [low, high, small, large] = [at(spots.map(s => s.y / s.reach), 0.02), at(spots.map(s => s.y / s.reach), 0.98), at(spots.map(s => s.r), 0), at(spots.map(s => s.r), 0.99)];
  for (const { which, x, y, z, r, reach } of spots) heard.set(place[which], {
    kind: KINDS[data.files[which][1]] ?? "thing", place: hold((y / reach - low) / Math.max(1e-6, high - low)), size: hold((r - small) / Math.max(1e-6, large - small)), /* Where all are of one size there is no range to measure by, and a file that was a little larger once would fall to the bottom. */ ball: r / Math.max(1e-6, large - small, 0.5 * large), used: Math.min(1, Math.log2(1 + users[which]) / 7), side: [hold(x / reach, -1), hold(z / reach, -1)],
    uses: data.files[which][4].map(to => [place[to], 0.35 + 0.65 * Math.min(1, Math.log2(strong.get(keyOf(which, to)) ?? 1) / 5)] as const)
  });
  return heard;
}
