/** What a folder's wall round a clearing has to keep: room for everything, a way in, and its places from one day to the next. */
import { describe, expect, it } from "vitest";

import { Bowls, CLEARS } from "./bowl";
import type { Tie } from "./grow";
import type { Folder } from "./nest";

type Spot = [number, number, number];
/** A folder of files, and of folders. */
const folderOf = (path: string, files: readonly string[], folders: readonly Folder[] = []): Folder => ({ path, name: path, radius: 1, files: files.length, units: [...files.map(file => ({ x: 0, y: 0, z: 0, radius: 1, file })), ...folders.map(folder => ({ x: 0, y: 0, z: 0, radius: 1, folder }))], ties: [] });
const many = (from: number, to: number, at = "src"): string[] => Array.from({ length: to - from }, (_, i) => `${at}/f${from + i}.ts`);
/** Each file uses the one before it, and every third one the first. */
const chain = (files: readonly string[]): Tie[] => files.slice(1).flatMap((file, i) => [{ a: file, b: files[i], count: 1, up: 1 }, ...(i % 3 === 2 ? [{ a: file, b: files[0], count: 1, up: 1 }] : [])]);
const sizeOf = (files: readonly string[]): Map<string, number> => new Map(files.map((file, i) => [file, 4 + 5 * (i * 7 % 11) / 10]));
const away = (a: Spot, b: Spot): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** The least air between two files, skin to skin. */
const leastAir = (spots: ReadonlyMap<string, Spot>, sizes: ReadonlyMap<string, number>): number => { const all = [...spots]; let least = Infinity; all.forEach(([a, p], i) => { for (const [b, q] of all.slice(i + 1)) least = Math.min(least, away(p, q) - sizes.get(a)! - sizes.get(b)!); }); return least; };
/** Where the building is seen from when its map opens. */
const COMES: Spot = [0.6, 0.35, 0.72], unit = ([x, y, z]: Spot): Spot => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
/** The middle of the clearing these stand round: the point from which each is as far as its own size and one distance that all share. Found by least squares. */
function clearingOf(files: readonly string[], spots: ReadonlyMap<string, Spot>, sizes: ReadonlyMap<string, number>): Spot {
  const rows = files.map(file => { const [x, y, z] = spots.get(file)!, r = sizes.get(file)!; return [2 * x, 2 * y, 2 * z, 2 * r, 1, x * x + y * y + z * z - r * r]; }), m = Array.from({ length: 5 }, (_, a) => Array.from({ length: 6 }, (__, b) => rows.reduce((sum, row) => sum + row[a] * row[b], 0)));
  for (let k = 0; k < 5; k++) { const top = [0, 1, 2, 3, 4].filter(i => i >= k).reduce((a, b) => Math.abs(m[b][k]) > Math.abs(m[a][k]) ? b : a); [m[k], m[top]] = [m[top], m[k]]; for (let i = 0; i < 5; i++) if (i !== k) { const by = m[i][k] / m[k][k]; for (let c = k; c < 6; c++) m[i][c] -= by * m[k][c]; } } return [m[0][5] / m[0][0], m[1][5] / m[1][1], m[2][5] / m[2][2]];
}
/** How far from a direction, in degrees, the nearest of these stands, seen from their clearing: where the opening is there is nobody for some way. */
const openFor = (files: readonly string[], spots: ReadonlyMap<string, Spot>, sizes: ReadonlyMap<string, number>, way: Spot): number => { const at = clearingOf(files, spots, sizes); return Math.min(...files.map(file => { const p = spots.get(file)!, d = unit([p[0] - at[0], p[1] - at[1], p[2] - at[2]]); return Math.acos(d[0] * way[0] + d[1] * way[1] + d[2] * way[2]) * 180 / Math.PI; })); };
const turned = ([x, y, z]: Spot): Spot => [-x, -y, -z];

describe("a folder as a wall round a clearing", () => {
  const files = many(0, 40), sizes = sizeOf(files), ties = chain(files), spots = new Bowls().lay(folderOf("src", files), ties, sizes);
  it("has a place for each file, with air between any two", () => { expect(spots.size).toBe(40); expect(leastAir(spots, sizes)).toBeGreaterThan(8); });
  it("is open to where one comes from, and not to any other side", () => {
    expect(openFor(files, spots, sizes, unit(COMES))).toBeGreaterThan(25); expect(openFor(files, spots, sizes, turned(unit(COMES)))).toBeLessThan(20);
    const way = unit(COMES), eye = way.map(v => v * 700) as Spot, all = [...spots]; let hidden = 0;
    for (const [file, p] of all) { const to = unit([p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]]), far = away(p, eye); if (all.some(([other, q]) => { if (other === file) return false; const d: Spot = [q[0] - eye[0], q[1] - eye[1], q[2] - eye[2]], along = d[0] * to[0] + d[1] * to[1] + d[2] * to[2]; return along < far && Math.hypot(d[0] - along * to[0], d[1] - along * to[1], d[2] - along * to[2]) < 0.6 * sizes.get(other)!; })) hidden++; }
    expect(hidden).toBeLessThan(5);
  });
  it("puts what is used most across from the opening", () => { const way = unit(COMES), ahead = (file: string): number => { const p = spots.get(file)!; return -(p[0] * way[0] + p[2] * way[2]); }, all = files.map(ahead).sort((a, b) => b - a); expect(all.indexOf(ahead(files[0]))).toBeLessThan(10); });
  it("is the same whoever lays it out", () => expect([...new Bowls().lay(folderOf("src", files), ties, sizes)]).toEqual([...spots]));
  it("moves little when a file comes, and not at all when nothing does", () => {
    const bowls = new Bowls(), before = bowls.lay(folderOf("src", files), ties, sizes), more = many(0, 41), same = bowls.lay(folderOf("src", files), ties, sizes), after = bowls.lay(folderOf("src", more), chain(more), sizeOf(more)), wide = Math.max(...[...before.values()].map(p => Math.hypot(...p)));
    expect([...same]).toEqual([...before]); const moved = files.map(file => away(before.get(file)!, after.get(file)!)).sort((a, b) => a - b); expect(moved[20]).toBeLessThan(0.12 * wide);
  });
});

describe("a folder in a folder", () => {
  const inner = many(0, 30, "src/in"), middle = (spots: ReadonlyMap<string, Spot>, files: readonly string[]): Spot => files.reduce<Spot>((sum, file) => { const p = spots.get(file)!; return [sum[0] + p[0] / files.length, sum[1] + p[1] / files.length, sum[2] + p[2] / files.length]; }, [0, 0, 0]);
  it("opens toward the clearing it stands round", () => {
    const others = [1, 2, 3, 4, 5, 6].map(k => many(0, 30, `src/o${k}`)), own = many(0, 3), all = [...own, ...inner, ...others.flat()], sizes = sizeOf(all), spots = new Bowls().lay(folderOf("src", own, [folderOf("src/in", inner), ...others.map((files, k) => folderOf(`src/o${k + 1}`, files))]), [...chain(own), ...chain(inner), ...others.flatMap(chain)], sizes), clearing = middle(spots, [...inner, ...others.flat()]); expect(leastAir(spots, sizes)).toBeGreaterThan(6);
    // Seven walls round one clearing, and each of them is open to it.
    for (const files of [inner, ...others]) { const at = middle(spots, files); const way = unit([clearing[0] - at[0], 0, clearing[2] - at[2]]); expect(openFor(files, spots, sizes, way)).toBeGreaterThan(20); expect(openFor(files, spots, sizes, turned(way))).toBeLessThan(25); }
  });
  it("opens to where one comes from where there is no clearing round it, whatever lies beside it, and does not turn when something comes", () => {
    for (const count of [1, 2, 3, 5, 8]) { const own = many(0, count), all = [...own, ...inner], sizes = sizeOf(all); expect(openFor(inner, new Bowls().lay(folderOf("src", own, [folderOf("src/in", inner)]), [...chain(own), ...chain(inner)], sizes), sizes, unit(COMES)), `${count} files beside it`).toBeGreaterThan(25); }
    const bowls = new Bowls(), lay = (count: number): Map<string, Spot> => { const own = many(0, count); return bowls.lay(folderOf("src", own, [folderOf("src/in", inner)]), [...chain(own), ...chain(inner)], new Map([...sizeOf(own), ...sizeOf(inner)])); }, about = (spots: ReadonlyMap<string, Spot>): Spot[] => { const at = middle(spots, inner); return inner.map(file => { const p = spots.get(file)!; return [p[0] - at[0], p[1] - at[1], p[2] - at[2]]; }); };
    const before = about(lay(1)), after = about(lay(2)); before.forEach((p, k) => expect(away(p, after[k])).toBeLessThan(1));
  });
  it("turns no farther than it must when the clearing comes to lie elsewhere, and stays a wall or a heap where one more or less would change that", () => {
    const bowls = new Bowls(), lay = (count: number): Map<string, Spot> => { const files = many(0, count); return bowls.lay(folderOf("src", files), chain(files), sizeOf(files)); }, seven = lay(7), six = lay(6), again = lay(7), files = many(0, 6), moved = (a: ReadonlyMap<string, Spot>, b: ReadonlyMap<string, Spot>): number => files.map(file => away(a.get(file)!, b.get(file)!)).sort((x, y) => x - y)[3], wide = Math.max(...[...seven.values()].map(p => Math.hypot(...p)));
    expect(moved(seven, six)).toBeLessThan(0.35 * wide); expect(moved(six, again)).toBeLessThan(0.35 * wide);
  });
  it("is a heap round the one thing that is nearly all of it, however many others there are and however much they use it", () => {
    const inner = many(0, 200, "src/in"), own = many(0, 60), all = [...own, ...inner], sizes = sizeOf(all), ties = [...chain(inner), ...own.flatMap((a, i) => [1, 2, 3].map(k => ({ a, b: inner[(i * 7 + k * 31) % 200], count: 9, up: 1 })))], spots = new Bowls().lay(folderOf("src", own, [folderOf("src/in", inner)]), ties, sizes), away_ = (files: readonly string[]): number => Math.max(...files.map(file => Math.hypot(...spots.get(file)!)));
    expect(leastAir(spots, sizes)).toBeGreaterThan(4); expect(away_(own)).toBeLessThan(1.9 * away_(inner));
  });
  it("is a small heap while it holds few things, each beside what it is tied to", () => { const files = many(0, CLEARS - 1), sizes = sizeOf(files), spots = new Bowls().lay(folderOf("src", files), chain(files), sizes), wide = Math.max(...[...spots.values()].map(p => Math.hypot(...p))); expect(leastAir(spots, sizes)).toBeGreaterThan(5); expect(wide).toBeLessThan(45); });
});
