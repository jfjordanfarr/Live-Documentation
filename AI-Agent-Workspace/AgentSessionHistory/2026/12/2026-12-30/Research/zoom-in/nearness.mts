/**
 * @file nearness.mts
 * @description What does the packing know of who uses whom? Of every file: is the nearest one tied to it, and how many of
 * its five nearest are; how long the lines are against the whole; how often a user stands above what it uses. The same
 * questions were asked of Structure and Flow on December 16 (folder-gravity). npx tsx nearness.mts <explorer-data.json or scan.fpk> [places.json: where files stand in today's two arrangements]
 */
import fs from "node:fs";
import { readStoredFormGraph } from "../../../../../../../packages/engine/src/live-docs/graphFiles";
import { graphCommunities } from "../../../../../../../packages/engine/src/live-docs/communities";
import { packFolder, PLAN, turnFolders, type Folder } from "./nest";

const [from, places] = process.argv.slice(2), only = "", graph = from.endsWith(".fpk") ? await readStoredFormGraph(from) : JSON.parse(fs.readFileSync(from, "utf8")).graph, files = graph.files as unknown as Record<string, { symbols: unknown[]; outbound: string[] }>;
const own = Object.keys(files).filter(path => !only || path.startsWith(`${only}/`)).sort(), known = new Set(own), uses = new Map(own.map(path => [path, new Map((files[path].outbound ?? []).filter(to => known.has(to) && to !== path).map(to => [to, 1]))]));
const tied = new Map(own.map(path => [path, new Set<string>()])); for (const [a, others] of uses) for (const b of others.keys()) { tied.get(a)!.add(b); tied.get(b)!.add(a); }
function measure(name: string, root: Folder, ms: number): void {
  const at = new Map<string, [number, number, number]>(), lay = (folder: Folder, x: number, y: number, z: number): void => { for (const unit of folder.units) if (unit.folder) lay(unit.folder, x + unit.x, y + unit.y, z + unit.z); else at.set(unit.file!, [x + unit.x, y + unit.y, z + unit.z]); }; lay(root, 0, 0, 0);
  ask(name, at, 2 * root.radius, `radius ${root.radius.toFixed(0)}, ${ms} ms`);
}
function ask(name: string, at: ReadonlyMap<string, readonly [number, number, number]>, width: number, more: string): void {
  const far = (a: string, b: string): number => Math.hypot(...at.get(a)!.map((v, i) => v - at.get(b)![i])), dir = (path: string): string => path.slice(0, path.lastIndexOf("/"));
  const spots = own.map(path => at.get(path)!), nearest = (a: string): [number, string][] => { const [x, y, z] = at.get(a)!, best: [number, string][] = []; for (let i = 0; i < own.length; i++) { if (own[i] === a) continue; const p = spots[i], d = (p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2; if (best.length < 5 || d < best[4][0]) { best.push([d, own[i]]); best.sort((p, q) => p[0] - q[0]); best.length = Math.min(5, best.length); } } return best; };
  let wired = 0, same = 0, other = 0, five = 0, asked = 0, holds = 0;
  for (const a of own) { if (!tied.get(a)!.size) continue; asked++; const near = nearest(a); if (tied.get(a)!.has(near[0][1])) wired++; else if (dir(near[0][1]) === dir(a)) same++; else other++; five += near.filter(([, b]) => tied.get(a)!.has(b)).length; holds += near.some(([, b]) => tied.get(a)!.has(b)) ? 1 : 0; }
  let long = 0, count = 0, above = 0; for (const [a, others] of uses) for (const b of others.keys()) { long += far(a, b); count++; if (at.get(a)![1] > at.get(b)![1]) above++; }
  const share = (n: number, of: number): string => `${(100 * n / of).toFixed(1)}%`;
  console.log(name.padEnd(34), "nearest is tied", share(wired, asked), "| untied, same folder", share(same, asked), "| untied, elsewhere", share(other, asked), "| one of five is tied", share(holds, asked), "| line, of the width", share(long / count, width), "| user above used", share(above, count), "|", more);
}
const clouds = new Map(graphCommunities(graph).mainComponent.communities.flatMap((cloud, i) => cloud.files.map(file => [file, i] as const)));
const leaves = own.map(path => ({ path, radius: 0.9 + 0.42 * Math.sqrt(files[path].symbols?.length ?? 0) }));
for (const [name, plan, turned] of [["folders only", { ties: false, rim: false, parts: false, lobes: false }, false], ["+ ties gather them", { ties: true, rim: false, parts: false, lobes: false }, false], ["+ rim, parts apart", { ties: true, rim: true, parts: true, lobes: false }, false], ["+ folders turned", { ties: true, rim: true, parts: true, lobes: false }, true], ["+ lobes", { ties: true, rim: true, parts: true, lobes: true }, true]] as const) {
  Object.assign(PLAN, plan); const t = performance.now(), root = packFolder(leaves, uses, clouds); if (turned) turnFolders(root, uses, []); measure(name, root, Math.round(performance.now() - t));
}
console.log("files", own.length);
if (places) { const today = JSON.parse(fs.readFileSync(places, "utf8")) as Record<"structure" | "flow", Record<string, [number, number, number]>>; for (const name of ["structure", "flow"] as const) { const at = new Map(own.map(path => [path, today[name][path]])), spots = [...at.values()], width = Math.max(...[0, 1, 2].map(i => Math.max(...spots.map(p => p[i])) - Math.min(...spots.map(p => p[i])))); ask(`the Explorer's ${name}`, at, width, ""); } }
