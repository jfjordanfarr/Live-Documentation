/**
 * How far a held picture moves as it grows, how well two ways to the same pins agree, and what each choice of weights
 * costs the lines: `SCANS=<scan.fpk>,<scan.fpk> WORKERS=10 npx tsx --tsconfig tsconfig.base.json still.mts <seconds> <out.json> [scenes]`, with `one-order.patch` on top of the second roads trial. A search over the weights on many cores.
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
async function scenesOf(many: number, from: number): Promise<Scene[]> {
  const scenes: Scene[] = [];
  for (const scan of SCANS) {
    const graph = explorerGraphOf((await readStoredFormGraph(scan)).graph), homes = homesOf(graph), files = graph.nodes.filter(node => (node.publicSymbols?.length ?? 0) > 0 && node.dependents.length + node.dependencies.length > 3);
    const near = new Map(files.map(node => [node.id, [...new Set([...node.dependencies, ...node.dependents].map(id => typeof id === "string" ? id : idOf(id)))]]));
    for (let index = 0, tries = 0; index < Math.ceil(many / SCANS.length) && tries < 200; tries++) {
      const ids = [files[(from + tries * 37 + index * 11) % files.length].id];
      // A chain: each is joined to the one before it, so that it can be walked from both ends.
      while (ids.length < 4) { const next = near.get(ids.at(-1)!)!.filter(id => near.has(id) && !ids.includes(id)); if (!next.length) break; ids.push(next[(from + tries + ids.length * 5) % next.length]); }
      if (ids.length < 4) continue;
      index++;
      const turned = ids.toReversed(), grow = (all: string[]): Picture[] => all.map((_, n) => pictureOf(graph, all.slice(0, n + 1)));
      scenes.push({ ids, grown: grow(ids), back: grow(turned), homes });
    }
  }
  return scenes;
}
const walkOf = (pictures: Picture[], arm: Arm, homes: Scene["homes"], ids: readonly string[]): HeldLayout[] => { const out: HeldLayout[] = []; for (const [n, { cards, lines }] of pictures.entries()) { const was = out.at(-1)?.places; out.push(layoutHeld(cards, lines, [], arm.memory === "last" && was ? { places: was } : null, { weights: arm, starts: 4, turns: 40, home: homes[arm.order], by: was?.has(ids[n]) ? ids[n] : ids[n - 1] ?? null })); } return out; };
export function marksOf(scenes: readonly Scene[], arm: Arm): Marks {
  const sums = { sideways: 0, shift: 0, moved: 0, kept: 0, stood: 0, pairs: 0, same: 0, climb: 0, crossings: 0, lines: 0, height: 0, steps: 0, pictures: 0 };
  for (const { ids, grown, back, homes } of scenes) {
    const there = walkOf(grown, arm, homes, ids), here = walkOf(back, arm, homes, ids.toReversed());
    for (const [walk, all] of [[there, ids], [here, ids.toReversed()]] as const) for (let n = 1; n < walk.length; n++) {
      // As on the screen: what was pressed stays where it is, and the rest moves about it.
      const was = walk[n - 1].places, is = walk[n].places, by = was.has(all[n]) ? all[n] : all[n - 1], dx = is.get(by)!.left - was.get(by)!.left, dy = is.get(by)!.top - was.get(by)!.top;
      for (const [id, box] of was) { const now = is.get(id); if (!now || id === by) continue; const far = Math.abs(now.top - box.top - dy) + Math.abs(now.left - box.left - dx); sums.shift += Math.min(far, 2400); sums.sideways += Math.min(Math.abs(now.left - box.left - dx), 2400); sums.moved++; if (far <= 48) sums.kept++; sums.stood++; }
    }
    const a = there.at(-1)!, b = here.at(-1)!, common = [...a.places.keys()].filter(id => b.places.has(id));
    for (const [n, p] of common.entries()) for (const q of common.slice(n + 1)) {
      const [ap, aq, bp, bq] = [a.places.get(p)!, a.places.get(q)!, b.places.get(p)!, b.places.get(q)!];
      sums.pairs++; if (Math.sign(ap.left - aq.left) === Math.sign(bp.left - bq.left) && (ap.left !== aq.left || Math.sign(ap.top - aq.top) === Math.sign(bp.top - bq.top))) sums.same++;
    }
    for (const [layouts, pictures] of [[there, grown], [here, back]] as const) for (const [n, { places, folders }] of layouts.entries()) {
      const { lines } = pictures[n], y = (id: string, row: number): number => places.get(id)!.top + row * 24;
      sums.pictures++; sums.lines += lines.length; sums.height += folders[0].height;
      for (const [i, one] of lines.entries()) { sums.climb += Math.abs(y(one.from, one.at) - y(one.to, one.on)); for (const other of lines.slice(i + 1)) if (places.get(one.from)!.left === places.get(other.from)!.left && places.get(one.to)!.left === places.get(other.to)!.left && (y(one.from, one.at) - y(other.from, other.at)) * (y(one.to, one.on) - y(other.to, other.on)) < 0) sums.crossings++; }
      for (const { segments } of folders) sums.steps += segments.slice(1).filter((one, at) => one.top !== segments[at].top).length + segments.slice(1).filter((one, at) => one.bottom !== segments[at].bottom).length;
    }
  }
  return { sideways: sums.sideways / sums.moved, shift: sums.shift / sums.moved, kept: sums.kept / sums.stood, agree: sums.same / sums.pairs, climb: sums.climb / sums.lines, crossings: sums.crossings / sums.pictures, height: sums.height / sums.pictures, steps: sums.steps / sums.pictures };
}
if (!isMainThread) {
  const scenes = await scenesOf(workerData.many, workerData.from);
  parentPort!.postMessage({ ready: scenes.length });
  parentPort!.on("message", ({ id, arm }: { id: number; arm: Arm }) => { const from = performance.now(), marks = marksOf(scenes, arm); parentPort!.postMessage({ id, arm, marks, ms: performance.now() - from }); });
} else {
  const [seconds, out, many = "24"] = process.argv.slice(2), WORKERS = Number(process.env.WORKERS ?? 12), until = performance.now() + Number(seconds) * 1000;
  const base: Arm = { ...WEIGHTS, churn: 300, home: 0, memory: "last", order: "path" }, found: Array<{ arm: Arm; marks: Marks; name?: string }> = [];
  const named: Array<[string, Arm]> = [["today", base], ["no memory", { ...base, memory: "none", churn: 0 }], ...[100, 300, 1000, 4000].flatMap(home => (["path", "graph"] as const).map(order => [`one order (${order}) at ${home}, no memory`, { ...base, memory: "none", churn: 0, home, order } as Arm] as [string, Arm])),
    ...[1000, 4000].map(churn => [`memory at ${churn}`, { ...base, churn }] as [string, Arm]), ...[0.25, 0.5, 1, 2, 4, 10].map(stay => [`staying rewarded at ${stay}`, { ...base, stay }] as [string, Arm]), ...[1, 4].map(stay => [`staying at ${stay}, one order at 300`, { ...base, stay, home: 300, order: "graph" }] as [string, Arm]), ...[300, 1000].map(home => [`memory and one order (graph) at ${home}`, { ...base, home, order: "graph" }] as [string, Arm])];
  let seed = 7; const roll = (): number => { seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648; return seed / 2_147_483_648; }, gauss = (): number => Math.sqrt(-2 * Math.log(roll() + 1e-9)) * Math.cos(2 * Math.PI * roll());
  const KEYS = ["crossing", "height", "evenness", "levelness", "steps", "tightness", "through", "churn", "home", "stay"] as const, FLOOR: Partial<Record<typeof KEYS[number], number>> = { churn: 100, home: 100, through: 50, stay: 0.2 };
  /** One number to breed by: how much less it moves and how much better two ways agree, against what the lines pay, each beside today. */
  const worth = (marks: Marks, today: Marks): number => (1 - marks.shift / today.shift) + 1.5 * (marks.agree - today.agree) / (1 - today.agree) - 2 * Math.max(0, marks.climb / today.climb - 1) - 1 * Math.max(0, marks.crossings / today.crossings - 1) - 0.5 * Math.max(0, marks.height / today.height - 1) - 0.3 * Math.max(0, marks.steps / Math.max(0.1, today.steps) - 1);
  const queue = [...named]; let next = 0, today: Marks | null = null, done = 0;
  const breed = (): Arm => { const best = today ? found.toSorted((a, b) => worth(b.marks, today!) - worth(a.marks, today!)).slice(0, 12) : [], parent = best.length && roll() < 0.8 ? best[Math.floor(roll() ** 2 * best.length)].arm : base, child = { ...parent } as Arm; for (const key of KEYS) if (roll() < 0.5) child[key] = Math.max(FLOOR[key] ?? 0.05, child[key] ?? 0) * Math.exp(gauss() * 0.7); if (roll() < 0.15) child.memory = child.memory === "last" ? "none" : "last"; if (roll() < 0.15) child.order = child.order === "path" ? "graph" : "path"; return child; };
  await Promise.all(Array.from({ length: WORKERS }, () => new Promise<void>(resolve => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { many: Number(many), from: Number(process.env.FROM ?? 0) }, execArgv: process.execArgv }); let name: string | undefined;
    const give = (): void => { if (performance.now() > until && !queue.length) { void worker.terminate(); resolve(); return; } const job = queue.shift(); name = job?.[0]; worker.postMessage({ id: next++, arm: job?.[1] ?? breed() }); };
    worker.on("message", message => { if ("ready" in message) { give(); return; } found.push({ arm: message.arm, marks: message.marks, ...(name ? { name } : {}) }); if (name === "today") today = message.marks; done++; give(); });
    worker.on("error", error => { console.error(String(error)); resolve(); });
  })));
  fs.writeFileSync(out, JSON.stringify(found));
  const say = ({ marks }: { marks: Marks }): string => `moves ${marks.shift.toFixed(0).padStart(4)} (sideways ${marks.sideways.toFixed(0)})  stay put ${(100 * marks.kept).toFixed(0).padStart(3)}%  two ways agree ${(100 * marks.agree).toFixed(1).padStart(5)}%  climb ${marks.climb.toFixed(0).padStart(4)}  crossings ${marks.crossings.toFixed(1).padStart(5)}  height ${marks.height.toFixed(0)}  steps ${marks.steps.toFixed(2)}`;
  console.log(`${done} choices of weights tried`); for (const [name] of named) { const one = found.find(each => each.name === name); if (one) console.log(name.padEnd(44), say(one)); }
  console.log("\nbred:"); for (const one of found.toSorted((a, b) => worth(b.marks, today!) - worth(a.marks, today!)).slice(0, 6)) console.log(worth(one.marks, today!).toFixed(2), say(one), JSON.stringify(Object.fromEntries([...KEYS.map(key => [key, Number((one.arm[key] ?? 0).toPrecision(2))]), ["memory", one.arm.memory], ["order", one.arm.order]])));
}
