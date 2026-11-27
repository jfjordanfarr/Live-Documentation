/**
 * Root's probe for Turn 10 of 2026-11-27: the owner saw the Documented mark on spheres around `types.ts` at one hop, and
 * "no combination of 'Display' checkboxes" showed a document. This asks the page's own pure functions, over the built
 * bundle and without a browser, whether the documents are in the data the 3D map is given and within the hops it shows.
 * Nothing here is product code. Run from the repository root after `npm run live-docs:visualize`:
 *   npx tsx --tsconfig ./tsconfig.base.json <this file>
 */
import fs from "node:fs";

import { spatialGraphOf } from "/workspaces/Live-Documentation/packages/explorer/src/client/views/forceGraphData";
import { linkPulls } from "/workspaces/Live-Documentation/packages/explorer/src/client/views/forceGraphLayout";
import { spatialScope } from "/workspaces/Live-Documentation/packages/explorer/src/client/views/forceGraphScope";
import { explorerGraphOf } from "/workspaces/Live-Documentation/packages/explorer/src/shared/graph";
import type { StaticExplorerData } from "/workspaces/Live-Documentation/packages/explorer/src/shared/staticExplorerData";

const bundle = JSON.parse(fs.readFileSync("/workspaces/Live-Documentation/dist/explorer/explorer-data.json", "utf8")) as StaticExplorerData;
const graph = explorerGraphOf(bundle.graph);
const SUBJECT = process.argv[2] ?? "packages/explorer/src/client/types.ts";

for (const [says, related, citing] of [["neither switch", false, false], ["Show Related Docs", true, false], ["Show Citing Docs", false, true], ["both", true, true]] as const) {
  const shown = (bundle.relatedDocLinks ?? []).filter(link => link.direction === "cited-by" ? citing : related);
  const data = spatialGraphOf(graph, node => (node.archetype ?? "").toLowerCase() !== "asset", shown, "connections");
  const documents = data.nodes.filter(node => node.id.startsWith("related:"));
  for (const hops of [0, 1]) {
    const scope = spatialScope(data.nodes, data.links, new Set([SUBJECT]), hops, link => linkPulls(link, "connections"), { question: true });
    const reached = [...scope.hops].filter(([id]) => id.startsWith("related:"));
    console.log(`${says}, ${hops} hops: ${documents.length} documents in the data; ${reached.length} within the scope (${reached.filter(([, hop]) => hop <= hops).length} at or inside the last hop); ${scope.hidden.filter(id => id.startsWith("related:")).length} hidden`);
    if (hops === 1 && reached.length) console.log(`   ${reached.slice(0, 4).map(([id, hop]) => `${id.slice(8)} @${hop}`).join("; ")}`);
  }
}
