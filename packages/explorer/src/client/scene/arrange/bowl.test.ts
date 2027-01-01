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

describe("a folder as a wall round a clearing", () => {
  const files = many(0, 40), sizes = sizeOf(files), ties = chain(files), spots = new Bowls().lay(folderOf("src", files), ties, sizes);
  it("has a place for each file, with air between any two", () => { expect(spots.size).toBe(40); expect(leastAir(spots, sizes)).toBeGreaterThan(8); });
  it("is open to where one comes from: from there every file is seen past all others, into the clearing", () => {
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
  it("opens toward the clearing it stands round", () => {
    const inner = many(0, 14, "src/in"), own = many(0, 12), all = [...own, ...inner], sizes = sizeOf(all), spots = new Bowls().lay(folderOf("src", own, [folderOf("src/in", inner)]), [...chain(own), ...chain(inner)], sizes), middle = (files: readonly string[]): Spot => files.reduce<Spot>((sum, file) => { const p = spots.get(file)!; return [sum[0] + p[0] / files.length, sum[1] + p[1] / files.length, sum[2] + p[2] / files.length]; }, [0, 0, 0]);
    expect(leastAir(spots, sizes)).toBeGreaterThan(6);
    // Toward the opening there is nothing: seen from the folder's middle, the widest gap between its files is on the side of the others.
    const at = middle(inner), to = unit([middle(own)[0] - at[0], 0, middle(own)[2] - at[2]]), side = inner.map(file => { const p = spots.get(file)!, d = unit([p[0] - at[0], 0, p[2] - at[2]]); return d[0] * to[0] + d[2] * to[2]; }); expect(side.filter(v => v > 0.8).length).toBeLessThanOrEqual(3);
  });
  it("is a heap round the one thing that is nearly all of it, however many others there are and however much they use it", () => {
    const inner = many(0, 200, "src/in"), own = many(0, 60), all = [...own, ...inner], sizes = sizeOf(all), ties = [...chain(inner), ...own.flatMap((a, i) => [1, 2, 3].map(k => ({ a, b: inner[(i * 7 + k * 31) % 200], count: 9, up: 1 })))], spots = new Bowls().lay(folderOf("src", own, [folderOf("src/in", inner)]), ties, sizes), away_ = (files: readonly string[]): number => Math.max(...files.map(file => Math.hypot(...spots.get(file)!)));
    expect(leastAir(spots, sizes)).toBeGreaterThan(4); expect(away_(own)).toBeLessThan(1.9 * away_(inner));
  });
  it("is a small heap while it holds few things, each beside what it is tied to", () => { const files = many(0, CLEARS - 1), sizes = sizeOf(files), spots = new Bowls().lay(folderOf("src", files), chain(files), sizes), wide = Math.max(...[...spots.values()].map(p => Math.hypot(...p))); expect(leastAir(spots, sizes)).toBeGreaterThan(5); expect(wide).toBeLessThan(45); });
});
