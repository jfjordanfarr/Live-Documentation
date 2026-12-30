/**
 * @file through-time.mts
 * @description Can one arrangement serve a whole history, so that nothing ever moves while files come and go? Packs every
 * file of the last days together once, with all the ties it had on any of them, and asks of each evening what a packing of
 * that evening alone would have shown: is the nearest file one that is tied to this one, is one of its five nearest?
 * npx tsx through-time.mts <history.fpk> [days]
 */
import { graphCommunities } from "../../../../../../../packages/engine/src/live-docs/communities";
import type { LiveDocGraph } from "../../../../../../../packages/engine/src/live-docs/graph";
import { openNodeHistoryPack } from "../../../../../../../packages/engine/src/live-docs/history/nodeSource";
import { graphOfShape } from "../../../../../../../packages/engine/src/live-docs/history/queries";
import { packFolder, turnFolders, type Folder } from "./nest";

type Files = Record<string, { symbols?: unknown[]; outbound: string[]; archetype: string; edges: { to?: string }[] }>;
type Point = [number, number, number];
const [from, days = "15"] = process.argv.slice(2), { reader } = await openNodeHistoryPack(from), evenings = new Map<string, number>();
reader.commits.forEach((commit, step) => { if (step <= reader.stepCount) evenings.set(new Date(commit.date).toISOString().slice(0, 10), step); });
function stand(files: Files): { at: Map<string, Point>; r: number } {
  const all = Object.keys(files).sort(), known = new Set(all), some = { files: Object.fromEntries(all.map(path => [path, { ...files[path], edges: files[path].outbound.filter(to => known.has(to)).map(to => ({ to })), outbound: files[path].outbound.filter(to => known.has(to)) }])) };
  const cloudOf = new Map(graphCommunities(some as unknown as LiveDocGraph).mainComponent.communities.flatMap((cloud, i) => cloud.files.map(file => [file, i] as const))), uses = new Map(all.map(path => [path, new Map(files[path].outbound.filter(to => known.has(to) && to !== path).map(to => [to, 1]))]));
  const root = packFolder(all.map(path => ({ path, radius: 0.9 + 0.42 * Math.sqrt(files[path].symbols?.length ?? 0) })), uses, cloudOf); turnFolders(root, uses, []);
  const at = new Map<string, Point>(), lay = (folder: Folder, x: number, y: number, z: number): void => { for (const unit of folder.units) if (unit.folder) lay(unit.folder, x + unit.x, y + unit.y, z + unit.z); else at.set(unit.file!, [x + unit.x, y + unit.y, z + unit.z]); }; lay(root, 0, 0, 0);
  return { at, r: root.radius };
}
function near(files: Files, at: ReadonlyMap<string, Point>): [number, number] {
  const all = Object.keys(files), tied = new Map(all.map(path => [path, new Set<string>()])); for (const a of all) for (const b of files[a].outbound) if (a !== b && tied.has(b)) { tied.get(a)!.add(b); tied.get(b)!.add(a); }
  let one = 0, five = 0, asked = 0;
  for (const a of all) { const own = tied.get(a)!; if (!own.size) continue; asked++; const p = at.get(a)!, best: [number, string][] = []; for (const b of all) { if (b === a) continue; const q = at.get(b)!, d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; if (best.length < 5 || d < best[4][0]) { best.push([d, b]); best.sort((x, y) => x[0] - y[0]); if (best.length > 5) best.pop(); } } if (own.has(best[0][1])) one++; if (best.some(([, b]) => own.has(b))) five++; }
  return [100 * one / asked, 100 * five / asked];
}
const list = await Promise.all([...evenings].slice(-Number(days)).map(async ([day, step]) => ({ day, files: (graphOfShape(await reader.shapeAt(step)) as unknown as { files: Files }).files }))), ever: Files = {};
for (const { files } of list) for (const [path, file] of Object.entries(files)) { const known = ever[path]; ever[path] = { ...file, outbound: [...new Set([...known?.outbound ?? [], ...file.outbound])], symbols: (file.symbols?.length ?? 0) > (known?.symbols?.length ?? 0) ? file.symbols : known?.symbols ?? file.symbols }; }
const began = performance.now(), whole = stand(ever); console.log(`${list[0].day} to ${list.at(-1)!.day}: ${Object.keys(ever).length} files in all, packed once in ${((performance.now() - began) / 1000).toFixed(1)} s, nothing moves from day to day`);
for (const { day, files } of list) { const own = stand(files), [a, b] = near(files, whole.at), [c, d] = near(files, own.at); console.log(day, String(Object.keys(files).length).padStart(5), "files", `| one arrangement for all days: nearest is tied ${a.toFixed(0)}%, one of five ${b.toFixed(0)}%`, `| packed for this day alone: ${c.toFixed(0)}%, ${d.toFixed(0)}%`, `| the room is ${(whole.r / own.r).toFixed(2)} times as wide`); }
