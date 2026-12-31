/**
 * @file nearness.mts
 * @description What a distance says in an arrangement. Last night's question was only whether the nearest file is a tied one,
 * and equal gaps pass that as well as measured ones do. Here also: do the gaps between tied files follow how much they use
 * one another, how much do gaps differ at all, and does any skin go through another.
 * npx tsx nearness.mts <explorer-data.json or scan.fpk> [places.json: where files stand in the Explorer's two arrangements]
 */
import fs from "node:fs";
import { readStoredFormGraph } from "../../../../../../../packages/engine/src/live-docs/graphFiles";
import { byUse, Growth, GROW } from "../../../../../../../packages/explorer/src/client/scene/arrange/grow";
import { measuresOf } from "../../../../../../../packages/explorer/src/client/scene/arrange/measures";
import { packFolder, turnFolders, type Folder } from "../../../../../../../packages/explorer/src/client/scene/arrange/nest";

Object.assign(GROW, JSON.parse(process.env.GROW ?? "{}"));
const [from, places] = process.argv.slice(2), graph = from.endsWith(".fpk") ? await readStoredFormGraph(from) : JSON.parse(fs.readFileSync(from, "utf8")).graph, { radius, cloud, ties, uses, cloudOf } = measuresOf(graph), own = [...radius.keys()].sort();
type At = Map<string, readonly [number, number, number]>;
const laid = (root: Folder): At => { const at: At = new Map(), lay = (folder: Folder, x: number, y: number, z: number): void => { for (const unit of folder.units) if (unit.folder) lay(unit.folder, x + unit.x, y + unit.y, z + unit.z); else at.set(unit.file!, [x + unit.x, y + unit.y, z + unit.z]); }; lay(root, 0, 0, 0); return at; };
const tied = new Map(own.map(path => [path, new Set<string>()])); for (const { a, b } of ties) { tied.get(a)!.add(b); tied.get(b)!.add(a); }
/** How well two lists of numbers rise and fall together, by rank: 1 always, 0 as chance has it. */
function together(a: number[], b: number[]): number { const rank = (list: number[]): number[] => { const order = list.map((_, i) => i).sort((i, j) => list[i] - list[j]), ranks = new Array<number>(list.length); for (let i = 0; i < order.length;) { let j = i; while (j < order.length && list[order[j]] === list[order[i]]) j++; for (let k = i; k < j; k++) ranks[order[k]] = (i + j - 1) / 2; i = j; } return ranks; }, x = rank(a), y = rank(b), mean = (a.length - 1) / 2; let xy = 0, xx = 0, yy = 0; for (let i = 0; i < x.length; i++) { xy += (x[i] - mean) * (y[i] - mean); xx += (x[i] - mean) ** 2; yy += (y[i] - mean) ** 2; } return xy / Math.sqrt(xx * yy); }
function ask(name: string, at: At, size: (path: string) => number, more = ""): void {
  const spots = own.map(path => at.get(path)!), gapOf = (a: string, b: string): number => { const p = at.get(a)!, q = at.get(b)!; return Math.max(0, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) - size(a) - size(b)); };
  const nearest = (a: string): string[] => { const [x, y, z] = at.get(a)!, best: [number, string][] = []; for (let i = 0; i < own.length; i++) { if (own[i] === a) continue; const p = spots[i], d = Math.hypot(p[0] - x, p[1] - y, p[2] - z) - size(own[i]); if (best.length < 5 || d < best[4][0]) { best.push([d, own[i]]); best.sort((p, q) => p[0] - q[0]); best.length = Math.min(5, best.length); } } return best.map(([, path]) => path); };
  let first = 0, five = 0, asked = 0; const gaps: number[] = []; for (const a of own) { const near = nearest(a); gaps.push(gapOf(a, near[0])); if (!tied.get(a)!.size) continue; asked++; if (tied.get(a)!.has(near[0])) first++; if (near.some(b => tied.get(a)!.has(b))) five++; }
  const width = Math.max(...[0, 1, 2].map(k => Math.max(...spots.map(p => p[k])) - Math.min(...spots.map(p => p[k])))), lines = ties.map(({ a, b }) => gapOf(a, b)), strong = ties.map(tie => tie.count), share = (n: number): string => `${(100 * n).toFixed(0)}%`.padStart(4), sorted = [...gaps].sort((a, b) => a - b), at_ = (p: number): number => sorted[Math.floor(p * (sorted.length - 1))];
  const above = ties.filter(({ a, b, up }) => up !== 0 && (at.get(a)![1] - at.get(b)![1]) * up > 0).length / ties.filter(tie => tie.up !== 0).length;
  console.log(name.padEnd(30), "nearest is tied", share(first / asked), "| one of five", share(five / asked), "| the more it is used, the shorter the line", (-together(strong, lines)).toFixed(2), "| line, of the width", share(lines.reduce((sum, v) => sum + v, 0) / lines.length / width), "| gap to the nearest, 1 in 10 / middle / 9 in 10, of the middle", (at_(0.1) / at_(0.5)).toFixed(2), "/ 1 /", (at_(0.9) / at_(0.5)).toFixed(1), "| user above", share(above), more);
}
const leaves = own.map(path => ({ path, radius: radius.get(path)! })), flat = own.map(path => ({ path, radius: radius.get(path)! + cloud.get(path)! })), ones = new Map([...uses].map(([path, to]) => [path, new Map([...to.keys()].map(other => [other, 1]))]));
{ const t = performance.now(), root = packFolder(leaves, ones, cloudOf); turnFolders(root, ones, []); ask("packed (last night)", laid(root), path => radius.get(path)!, `| ${Math.round(performance.now() - t)} ms`); }
{ const t = performance.now(), root = packFolder(flat, uses, cloudOf); turnFolders(root, uses, []); const packed = performance.now(), growth = new Growth(root, ties, new Map(flat.map(leaf => [leaf.path, leaf.radius])), []).run(); const ms = performance.now() - packed; const { pairs, most } = growth.tooClose(); growth.write(); ask("grown", laid(root), path => radius.get(path)!, `| ${Math.round(packed - t)} + ${Math.round(ms)} ms | too close for their skins: ${pairs} pairs, by ${(100 * most).toFixed(0)}% at most`);
  const sizes = new Map(flat.map(leaf => [leaf.path, leaf.radius])), free = new Growth(byUse(own, ties, cloudOf, sizes), ties, sizes, [], new Map(growth.paths.map((path, i) => [path, [growth.x[i], growth.y[i], growth.z[i]]])), GROW.apartByUse).run(); ask("grown, folders away", new Map(free.paths.map((path, i) => [path, [free.x[i], free.y[i], free.z[i]]])), path => radius.get(path)!); }
if (places) { const today = JSON.parse(fs.readFileSync(places, "utf8")) as Record<"structure" | "flow", Record<string, [number, number, number]>>; for (const name of ["structure", "flow"] as const) ask(`the Explorer's ${name}`, new Map(own.map(path => [path, today[name][path]])), path => radius.get(path)!); }
