/**
 * Lays many held pictures of several scans out at different prices of the forces and says what each price costs the
 * others: how much further lines climb, how many steps are left in the folders' edges, how high the picture is, and how
 * many of its cards that could stand level do. Written so that a price is chosen over many files and not over four.
 *
 *   npx tsx --tsconfig tsconfig.base.json <this file> <held files, 1 to 5> <scan.fpk> ... 
 */
import { layoutHeld, WEIGHTS, type HeldWeights } from "../../../../../../../packages/explorer/src/client/views/localView/held-layout";
import { explorerGraphOf } from "../../../../../../../packages/explorer/src/shared/graph";
import { readStoredFormGraph } from "../../../../../../../scripts/live-documentation/storedFormCli";
import { pictureOf } from "./contest.mts";

const [many, ...scans] = process.argv.slice(2), each = Math.ceil(60 / scans.length);
const with_ = (some: Partial<HeldWeights>): HeldWeights => ({ ...WEIGHTS, ...some });
const PRICES: Record<string, HeldWeights> = {
  "edges free": with_({ evenness: 0, steps: 0 }), "edges 0.5 / 50": with_({ evenness: 0.5, steps: 50 }), "edges 1 / 100": with_({ evenness: 1, steps: 100 }), "edges 2 / 200": with_({ evenness: 2, steps: 200 }),
  "edges 5 / 200": with_({ evenness: 5, steps: 200 }), "edges 5 / 500": with_({ evenness: 5, steps: 500 }), "edges 10 / 1000": with_({ evenness: 10, steps: 1000 }), "edges a law": with_({ evenness: 200, steps: 20000 }),
  "height 0": with_({ tightness: 0 }), "height 2": with_({ tightness: 2 }), "height 4": with_({ tightness: 4 }), "height 8": with_({ tightness: 8 }), "height 16": with_({ tightness: 16 }),
  "level 0": with_({ levelness: 0 }), "level 0.5": with_({ levelness: 0.5 }), "level 1": with_({ levelness: 1 }), "level 2": with_({ levelness: 2 }), "level 5": with_({ levelness: 5 })
};
const found = Object.fromEntries(Object.keys(PRICES).map(name => [name, [] as number[][]]));
for (const scan of scans) {
  const graph = explorerGraphOf((await readStoredFormGraph(scan)).graph), files = graph.nodes.filter(node => (node.publicSymbols?.length ?? 0) > 0 && node.dependents.length + node.dependencies.length > 3);
  const users = new Map(files.map(node => [node.id, new Set([...node.dependencies, ...node.dependents].map(id => typeof id === "string" ? id : (id as { id?: string; target?: string }).id ?? ""))]));
  for (let index = 0; index < each; index++) {
    // Files that are held together are mostly files that use one another: each further one is a neighbour of the last.
    const held = [files[Math.floor(index * files.length / each)].id];
    while (held.length < Number(many)) { const next = [...users.get(held.at(-1)!) ?? []].find(id => users.has(id) && !held.includes(id)); if (!next) break; held.push(next); }
    if (held.length < Number(many)) continue;
    const { cards, lines } = pictureOf(graph, held);
    for (const [name, weights] of Object.entries(PRICES)) {
      const { places, folders } = layoutHeld(cards, lines, [], null, { weights });
      const climb = lines.reduce((sum, { from, at, to, on }) => sum + Math.abs(places.get(from)!.top + at * 24 - places.get(to)!.top - on * 24), 0);
      const steps = folders.reduce((sum, { segments }) => sum + segments.slice(1).filter((one, at) => one.top !== segments[at].top).length + segments.slice(1).filter((one, at) => one.bottom !== segments[at].bottom).length, 0);
      const tops = new Map<string, Set<number>>();
      for (const { id, folder } of cards) (tops.get(folder) ?? tops.set(folder, new Set()).get(folder)!).add(places.get(id)!.top);
      found[name].push([climb, steps, folders[0].height, [...tops.values()].reduce((sum, set) => sum + set.size, 0) / cards.length]);
    }
  }
}
const mean = (all: number[]): number => all.reduce((a, b) => a + b, 0) / all.length, free = found["edges free"];
console.log(`${free.length} pictures, ${many} held`);
for (const [name, all] of Object.entries(found)) console.log(name.padEnd(16), `climb ${(100 * (mean(all.map(([climb]) => climb)) / mean(free.map(([climb]) => climb)) - 1)).toFixed(1).padStart(5)}%`, `steps ${mean(all.map(([, steps]) => steps)).toFixed(1).padStart(4)}`, `no step at all ${(100 * mean(all.map(([, steps]) => Number(steps === 0)))).toFixed(0).padStart(3)}%`, `height ${mean(all.map(([, , high]) => high)).toFixed(0)}`, `different tops a card ${mean(all.map(each => each[3])).toFixed(2)}`);
