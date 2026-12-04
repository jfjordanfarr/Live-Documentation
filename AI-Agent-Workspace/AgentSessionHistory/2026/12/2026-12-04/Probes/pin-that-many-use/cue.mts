// Scratch: the returning references a pin has, from the graph alone (the ranking's back edges), every card and folded,
// and what it costs, against what the cue counts from the drawn wires.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = process.env.REPO!;
const load = (p: string) => import(pathToFileURL(path.join(REPO, p)).href);
const { explorerGraphOf } = await load("packages/explorer/src/shared/graph.ts");
const { exploreBranches } = await load("packages/explorer/src/client/views/localView/branches.ts");
const { addPin, EMPTY_PIN_SET } = await load("packages/explorer/src/client/views/pin-state.ts");
const data = JSON.parse(fs.readFileSync(path.join(REPO, "dist/explorer/explorer-data.json"), "utf8"));
const graph = explorerGraphOf(data.graph);
const include = (node: { archetype?: string }) => (node.archetype ?? "").toLowerCase() !== "asset";
for (const file of process.argv.slice(2)) {
  const node = graph.nodes.find((n: { id: string }) => n.id === file);
  for (const hub of [false, true]) {
    const runs: number[] = [];
    let back = 0, cards = 0, links = 0;
    for (let i = 0; i < 5; i += 1) {
      const t = performance.now();
      const e = exploreBranches(node, graph, addPin(EMPTY_PIN_SET, file, "*"), include, hub ? { hub: {} } : {});
      runs.push(performance.now() - t);
      back = e.ranking.back.size; cards = e.subgraph.nodes.length; links = e.subgraph.links.length;
    }
    runs.sort((a, b) => a - b);
    console.log(`${file} ${hub ? "folded" : "every card"}: ${cards} cards, ${links} references between them, ${back} returning (ranking's back edges); exploration ${runs[2].toFixed(1)} ms median of 5`);
  }
}
