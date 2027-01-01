// A building as the trials need it: its files on the last day, what they use, how large they are, its folders, and where the product put them.
import fs from "node:fs";
import { packFolder, turnFolders, type Folder, type Door } from "/workspaces/Live-Documentation/packages/explorer/src/client/scene/arrange/nest";
import type { Tie } from "./grow-clear";
export interface File { path: string; r: number; halo: number; kind: string; used: number; uses: number[] }
export interface Building { name: string; files: File[]; ties: Tie[]; uses: Map<string, Map<string, number>>; nest(): Folder; doors: Door[]; shipped: Float64Array | null }
const DATA = "/tmp/claude-1000/s/791865081162/scratchpad/cave/data/";
const cache = new Map<string, any>();
export function building(page: string, system: string | null): Building {
  const data = cache.get(page) ?? cache.set(page, JSON.parse(fs.readFileSync(`${DATA}${page}.json`, "utf8"))).get(page), slimOf = new Map<string, any>(data.files.map((f: any) => [f[0], f])), radius = new Map<string, number>();
  const inSystem = new Map<string, string>();
  for (const s of data.systems) if (s.nest) { const walk = (f: any): void => { for (const [, , , r, what] of f.u) if (typeof what === "number") { const file = data.files[what]; radius.set(file[0], r - file[7]); inSystem.set(file[0], s.name); } else walk(what); }; walk(s.nest); }
  const there = new Set<number>(), uses = new Map<number, number[]>(), paths: string[] = data.paths;
  for (const day of data.days) { for (const i of day.came) there.add(i); for (const i of day.left) there.delete(i); for (const [i, ...to] of day.uses) uses.set(i, to); }
  const mine = [...there].sort((a, b) => a - b).filter(i => radius.has(paths[i]) && (system === null || inSystem.get(paths[i]) === system)), at = new Map(mine.map((i, n) => [i, n]));
  const counts = new Map<string, number>((data.ties as number[][]).map(([a, b, n]) => { const p = data.files[a][0], q = data.files[b][0]; return [p < q ? `${p}\0${q}` : `${q}\0${p}`, n]; }));
  const files: File[] = mine.map(i => ({ path: paths[i], r: radius.get(paths[i])!, halo: 0, kind: slimOf.get(paths[i])[1], used: 0, uses: [...new Set((uses.get(i) ?? []).flatMap(j => at.has(j) && j !== i ? [at.get(j)!] : []))] }));
  files.forEach(f => f.uses.forEach(j => files[j].used++)); files.forEach(f => { f.halo = 1.5 * Math.log2(1 + f.used); });
  const both = new Map<string, Tie>(), useMap = new Map<string, Map<string, number>>(files.map(f => [f.path, new Map()]));
  for (const f of files) for (const j of f.uses) { const a = f.path, b = files[j].path, key = a < b ? `${a}\0${b}` : `${b}\0${a}`, n = counts.get(key) ?? 1, tie = both.get(key) ?? { a: a < b ? a : b, b: a < b ? b : a, count: n, up: 0 }; tie.up += a < b ? 1 : -1; both.set(key, tie); useMap.get(a)!.set(b, n); }
  const clouds = new Map<string, number>(files.map(f => [f.path, slimOf.get(f.path)[6]])), leaves = files.map(f => ({ path: f.path, radius: f.r + f.halo }));
  const sys = system === null ? null : data.systems.find((s: any) => s.name === system), doors: Door[] = (sys?.windows ?? []).flatMap((w: any) => w.files.filter((p: string) => useMap.has(p)).map((file: string) => ({ file, toward: [w.out[0], 0.25, w.out[2]] })));
  let shipped: Float64Array | null = null;
  if (sys) { const last = sys.days.at(-1), bytes = Buffer.from(last.at, "base64"), list = new Int16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2); if (list.length === 3 * files.length) shipped = Float64Array.from(list, v => v * sys.fine); else console.error(`${system}: ${list.length / 3} places for ${files.length} files`); }
  return { name: system ? `${page}/${system}` : page, files, ties: [...both.values()], uses: useMap, doors, shipped, nest: () => { const nest = packFolder(leaves, useMap, clouds); turnFolders(nest, useMap, doors); return nest; } };
}
/** The folders as a flat list, each with its own files and folders, by number. */
export interface Fold { path: string; name: string; parent: number; depth: number; height: number; own: number[]; inner: number[]; all: number[] }
export function foldsOf(b: Building, nest: Folder): Fold[] {
  const at = new Map(b.files.map((f, i) => [f.path, i])), folds: Fold[] = [];
  const walk = (f: Folder, parent: number, depth: number): number => { const own = folds.length, fold: Fold = { path: f.path, name: f.name || f.path || b.name, parent, depth, height: 1, own: [], inner: [], all: [] }; folds.push(fold); for (const u of f.units) if (u.file) fold.own.push(at.get(u.file)!); for (const u of f.units) if (u.folder) { const k = walk(u.folder, own, depth + 1); fold.inner.push(k); fold.height = Math.max(fold.height, folds[k].height + 1); } fold.all = [...fold.own, ...fold.inner.flatMap(k => folds[k].all)]; return own; };
  walk(nest, -1, 0); return folds;
}
