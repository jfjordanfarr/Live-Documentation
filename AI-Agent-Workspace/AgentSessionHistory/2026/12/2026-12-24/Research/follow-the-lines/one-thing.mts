/**
 * Do the maps that several people grow from different files agree on where a thing stands? Above or below, and left or right,
 * for each two things that two maps share: `SCANS=<scan.fpk>,... npx tsx --tsconfig tsconfig.base.json one-thing.mts <maps>`, with `one-order.patch`
 * on top of the second roads trial.
 */
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads"; import fs from "node:fs";
import { layoutHeld, WEIGHTS, type HeldLayout, type HeldWeights } from "../../../../../../../packages/explorer/src/client/views/localView/held-layout";
import { explorerGraphOf } from "../../../../../../../packages/explorer/src/shared/graph"; import { readStoredFormGraph } from "../../../../../../../scripts/live-documentation/storedFormCli"; import { pictureOf } from "../layout-forces/contest.mts";
const SCANS = (process.env.SCANS ?? ".live-documentation/scan.fpk").split(",");
export interface Arm extends HeldWeights { memory: "none" | "last"; order: "path" | "graph" }
export interface Marks { sideways: number; shift: number; kept: number; agree: number; climb: number; crossings: number; height: number; steps: number }
type Picture = ReturnType<typeof pictureOf>; interface Scene { ids: string[]; grown: Picture[]; back: Picture[]; homes: Record<Arm["order"], Map<string, number>> }
const idOf = (end: unknown): string => typeof end === "string" ? end : (end as { id: string }).id, dirOf = (id: string): string => id.split("/").slice(0, -1).join("/");

/** Every file and folder in one order: by its path, or with each folder's parts sorted by what they are joined to. */
function homesOf(graph: ReturnType<typeof explorerGraphOf>): Scene["homes"] {
  const files = graph.nodes.map(node => node.id), dirs = new Set<string>([""]);
  for (const id of files) for (let at = dirOf(id); at; at = dirOf(at)) dirs.add(at);
  const kids = new Map<string, string[]>([...dirs].map(dir => [dir, []])); for (const id of [...files, ...dirs]) if (id) kids.get(dirOf(id))?.push(id);
  let value = new Map(files.toSorted().map((id, n) => [id, n / files.length])); const near = new Map<string, string[]>(files.map(id => [id, []]));
  for (const link of graph.links) { const a = idOf(link.source), b = idOf(link.target); if (a !== b && near.has(a) && near.has(b)) { near.get(a)!.push(b); near.get(b)!.push(a); } }
  const walk = (key: (id: string) => number | string): Map<string, number> => { const out = new Map<string, number>(); const visit = (dir: string): void => { out.set(dir, out.size); for (const kid of kids.get(dir)!.toSorted((a, b) => key(a) < key(b) ? -1 : 1)) if (dirs.has(kid)) visit(kid); else out.set(kid, out.size); }; visit(""); return out; };
  const path = walk(id => id);
  for (let round = 0; round < 40; round++) { const next = new Map(files.map(id => { const all = near.get(id)!; return [id, all.length ? 0.3 * value.get(id)! + 0.7 * all.reduce((sum, each) => sum + value.get(each)!, 0) / all.length : value.get(id)!]; })); const sorted = files.toSorted((a, b) => next.get(a)! - next.get(b)!); value = new Map(sorted.map((id, n) => [id, n / files.length])); }
  const mean = new Map<string, number>(); const meanOf = (dir: string): number => { if (!mean.has(dir)) { const all = files.filter(id => id.startsWith(dir ? `${dir}/` : "")); mean.set(dir, all.reduce((sum, id) => sum + value.get(id)!, 0) / Math.max(1, all.length)); } return mean.get(dir)!; };
  return { path, graph: walk(id => dirs.has(id) ? meanOf(id) : value.get(id)!) };
}

/** Maps grown from many entry points, each on its own: do two that show the same two files agree on which stands left, and which above? */
if (!isMainThread) {
  const graph = explorerGraphOf((await readStoredFormGraph(workerData.scan)).graph), homes = homesOf(graph), files = graph.nodes.filter(node => (node.publicSymbols?.length ?? 0) > 0 && node.dependents.length + node.dependencies.length > 3);
  const near = new Map(files.map(node => [node.id, [...new Set([...node.dependencies, ...node.dependents].map(id => typeof id === "string" ? id : idOf(id)))]])), out: Record<string, { across: [number, number]; down: [number, number]; pairs: number; maps: number }> = {};
  for (const [name, arm, order] of workerData.arms as Array<[string, HeldWeights, Arm["order"]]>) {
    const seen = new Map<string, Array<{ x: number; y: number; same: boolean }>>(); let maps = 0;
    for (let n = 0; n < workerData.maps; n++) {
      // A flood from one entry: its neighbours, and theirs, five files held.
      const start = files[(n * 53 + 5) % files.length].id, held = [start], queue = [start];
      while (held.length < 5 && queue.length) { const at = queue.shift()!; for (const id of near.get(at)!) if (near.has(id) && !held.includes(id) && held.length < 5) { held.push(id); queue.push(id); } }
      if (held.length < 4) continue;
      const { cards, lines } = pictureOf(graph, held); if (cards.length > 60) continue;
      const { places } = layoutHeld(cards, lines, [], null, { weights: arm, starts: 4, turns: 40, home: homes[order] }); maps++;
      const ids = [...places.keys()].filter(id => near.has(id)).toSorted();
      for (const [i, a] of ids.entries()) for (const b of ids.slice(i + 1)) { const p = places.get(a)!, q = places.get(b)!, key = `${a}\0${b}`; (seen.get(key) ?? seen.set(key, []).get(key)!).push({ x: Math.sign(p.left - q.left), y: Math.sign(p.top - q.top), same: p.left === q.left }); }
    }
    const across: [number, number] = [0, 0], down: [number, number] = [0, 0]; let pairs = 0;
    for (const all of seen.values()) { if (all.length < 2) continue; pairs++; for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) { if (a.x || b.x) { across[1] += 1 / all.length; if (a.x === b.x) across[0] += 1 / all.length; } if (a.y && b.y) { down[1] += 1 / all.length; if (a.y === b.y) down[0] += 1 / all.length; } } }
    out[name] = { across, down, pairs, maps };
  }
  parentPort!.postMessage(out);
} else {
  const arms: Array<[string, HeldWeights, string]> = [["today", { ...WEIGHTS, churn: 0 }, "path"], ...[300, 1000, 4000].flatMap(home => (["path", "graph"] as const).map(order => [`one order (${order}) at ${home}`, { ...WEIGHTS, churn: 0, home }, order] as [string, HeldWeights, string]))];
  const jobs = SCANS.flatMap(scan => arms.map(arm => ({ scan, arm }))), all: Record<string, Array<{ scan: string; across: [number, number]; down: [number, number]; pairs: number; maps: number }>> = {};
  await Promise.all(Array.from({ length: 11 }, async () => { for (let job = jobs.shift(); job; job = jobs.shift()) { const { scan, arm } = job, one = await new Promise<Record<string, { across: [number, number]; down: [number, number]; pairs: number; maps: number }>>((resolve, reject) => { const worker = new Worker(new URL(import.meta.url), { workerData: { scan, arms: [arm], maps: Number(process.argv[2] ?? 60) }, execArgv: process.execArgv }); worker.once("message", message => { resolve(message); void worker.terminate(); }); worker.once("error", reject); }); for (const [name, value] of Object.entries(one)) (all[name] ??= []).push({ scan: scan.split("/").at(-1) === "scan.fpk" ? "here" : scan.split("/").at(-1)!.replace(".fpk", ""), ...value }); } }));
  for (const [name] of arms) for (const { scan, across, down, pairs, maps } of all[name].toSorted((a, b) => a.scan < b.scan ? -1 : 1)) console.log(name.padEnd(28), scan.padEnd(8), `${maps} maps, ${pairs} pairs seen twice or more: left/right agree ${(100 * across[0] / across[1]).toFixed(0)}%, above/below agree ${(100 * down[0] / down[1]).toFixed(0)}%`);
}
