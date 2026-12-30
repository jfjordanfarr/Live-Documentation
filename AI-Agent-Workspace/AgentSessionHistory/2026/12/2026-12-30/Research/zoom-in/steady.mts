/**
 * @file steady.mts
 * @description Does a place stay where a person learned it, when the code changes a little? Packs a scan, packs it again without
 * one file, without one in a hundred and without its tests, and says how far the files that stayed have moved.
 * With a history, it asks the same of real days: how far things have moved from each evening to the next.
 * npx tsx steady.mts <explorer-data.json, scan.fpk or history.fpk>
 */
import fs from "node:fs";
import { readStoredFormGraph } from "../../../../../../../packages/engine/src/live-docs/graphFiles";
import { graphOfShape } from "../../../../../../../packages/engine/src/live-docs/history/queries";
import { openNodeHistoryPack } from "../../../../../../../packages/engine/src/live-docs/history/nodeSource";
import { graphCommunities } from "../../../../../../../packages/engine/src/live-docs/communities";
import type { LiveDocGraph } from "../../../../../../../packages/engine/src/live-docs/graph";
import { packFolder, turnFolders, type Folder } from "./nest";

type Files = Record<string, { symbols?: unknown[]; outbound: string[]; archetype: string; edges: { to?: string }[] }>;
const [from] = process.argv.slice(2);
type Point = [number, number, number];
function places(graph: { files: Files }, left: string[]): { at: Map<string, Point>; r: number } {
  const files = graph.files, known = new Set(left), some = { ...graph, files: Object.fromEntries(left.map(path => [path, { ...files[path], edges: (files[path].edges.length ? files[path].edges : files[path].outbound.map(to => ({ to }))).filter(edge => !edge.to || known.has(edge.to)), outbound: (files[path].outbound ?? []).filter(to => known.has(to)) }])) };
  const cloudOf = new Map(graphCommunities(some as unknown as LiveDocGraph).mainComponent.communities.flatMap((cloud, i) => cloud.files.map(file => [file, i] as const))), uses = new Map(left.map(path => [path, new Map((files[path].outbound ?? []).filter(to => known.has(to) && to !== path).map(to => [to, 1]))]));
  const root = packFolder(left.map(path => ({ path, radius: 0.9 + 0.42 * Math.sqrt(files[path].symbols?.length ?? 0) })), uses, cloudOf); turnFolders(root, uses, []);
  const at = new Map<string, Point>(), lay = (folder: Folder, x: number, y: number, z: number): void => { for (const unit of folder.units) if (unit.folder) lay(unit.folder, x + unit.x, y + unit.y, z + unit.z); else at.set(unit.file!, [x + unit.x, y + unit.y, z + unit.z]); }; lay(root, 0, 0, 0); return { at, r: root.radius };
}
const median = (list: number[]): number => list.sort((a, b) => a - b)[list.length >> 1];
interface Stood { at: Map<string, Point>; r: number }
function moved(name: string, before: Stood, now: Stood): void {
  const both = [...now.at.keys()].filter(path => before.at.has(path)), far = both.map(path => { const a = before.at.get(path)!, b = now.at.get(path)!; return Math.hypot(a[0] / before.r - b[0] / now.r, a[1] / before.r - b[1] / now.r, a[2] / before.r - b[2] / now.r) / 2; });
  console.log(name.padEnd(48), "the middle file moved", (100 * median(far)).toFixed(1).padStart(4) + "% of the width", "| nine in ten less than", (100 * far.sort((a, b) => a - b)[Math.floor(far.length * 0.9)]).toFixed(1).padStart(4) + "%");
}
if (from.endsWith("history.fpk")) {
  const { reader } = await openNodeHistoryPack(from), evenings = new Map<string, number>(); reader.commits.forEach((commit, step) => { if (step <= reader.stepCount) evenings.set(new Date(commit.date).toISOString().slice(0, 10), step); });
  let before: Stood | null = null;
  for (const [day, step] of [...evenings].slice(-16)) { const graph = graphOfShape(await reader.shapeAt(step)) as unknown as { files: Files }, all = Object.keys(graph.files).sort(), now = places(graph, all); if (before) { const came = all.filter(path => !before!.at.has(path)).length, went = [...before.at.keys()].filter(path => !now.at.has(path)).length; moved(`${day}, ${all.length} files, ${came} new, ${went} gone`, before, now); } before = now; }
} else {
  const graph = (from.endsWith(".fpk") ? await readStoredFormGraph(from) : JSON.parse(fs.readFileSync(from, "utf8")).graph) as unknown as { files: Files }, all = Object.keys(graph.files).sort(), whole = places(graph, all); let seed = 7; const chance = (): number => (seed = seed * 16807 % 2147483647) / 2147483647;
  const without = (name: string, left: string[]): void => moved(name, whole, places(graph, left));
  without("the same again", all);
  for (let n = 0; n < 4; n++) { const gone = Math.floor(chance() * all.length); without(`without ${all[gone].split("/").pop()!.slice(0, 30)}`, all.filter((_, i) => i !== gone)); }
  for (let n = 0; n < 2; n++) without("without one in a hundred", all.filter(() => chance() > 0.01));
  without("without its tests", all.filter(path => graph.files[path].archetype !== "test"));
}
