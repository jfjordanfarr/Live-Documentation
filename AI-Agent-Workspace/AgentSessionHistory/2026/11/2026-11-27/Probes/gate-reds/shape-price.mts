// The shape the 2D Flow picture's price chooses on opening packages/explorer/src/client with its four ancestors open,
// computed as the page computes it (branch-renderer.ts `shapeOfDirectories`, under the suite's tuning: reading arrival,
// no continuing search, Show Tests on, Show Assets off), on a built explorer-data.json, optionally with named links
// removed, and every wrap of the ranks priced, not only those the walk reached. Measured 2026-11-27 for the flow trial's
// red case; its output on the tip's map, with and without the two links into palette.ts, is shape-price.txt.
// Usage: tsx --tsconfig <checkout>/tsconfig.base.json shape-price.mts <explorer-data.json> <checkout> [source>target#targetSymbol ...]
import fs from "node:fs";
import path from "node:path";

const [dataFile, worktree, ...drops] = process.argv.slice(2);
const client = path.join(worktree, "packages/explorer/src/client");
const { explorerGraphOf } = await import(path.join(worktree, "packages/explorer/src/shared/graph.ts"));
const { getDefaultTuning } = await import(path.join(client, "persistence/local-storage.ts"));
const { EMPTY_PIN_SET } = await import(path.join(client, "views/pin-state.ts"));
const { candidateStarts, scoreOf, signalsOf, startOrder } = await import(path.join(client, "views/localView/branch-restarts.ts"));
const { layoutScene, planBranches } = await import(path.join(client, "views/localView/branch-scene.ts"));
const { arrangeExploration, exploreBranches, orderExploration } = await import(path.join(client, "views/localView/branches.ts"));
const { nominalMeasurer, searchFlowShape, shapeRecord } = await import(path.join(client, "views/localView/directory-flow.ts"));

const graph = explorerGraphOf(JSON.parse(fs.readFileSync(dataFile, "utf8")).graph);
const endpoint = (end: string | { id: string }): string => typeof end === "string" ? end : end.id;
for (const drop of drops) {
  const [ends, symbol] = drop.split("#");
  const [source, target] = ends.split(">");
  const before = graph.links.length;
  graph.links = graph.links.filter((link: { source: string; target: string; targetSymbol?: string }) =>
    !(endpoint(link.source) === source && endpoint(link.target) === target && (!symbol || link.targetSymbol === symbol)));
  console.log(`dropped ${before - graph.links.length} link(s) ${source} -> ${target}${symbol ? `#${symbol}` : ""}`);
}
const opened = new Set(["", "packages", "packages/explorer", "packages/explorer/src", "packages/explorer/src/client"]);
for (const ancestors of ["whole-tree", "local"] as const) {
  const tuning = { ...getDefaultTuning().localMap, arrival: "reading", searchStarts: 0, moveMs: 0, directoryLayout: "flow", flowAncestors: ancestors };
  const sceneTuning = { columnGap: tuning.columnGap, itemGap: tuning.itemGap, bandGap: tuning.bandGap, neck: tuning.membraneNeck, bandPadding: tuning.membranePadding,
    cardMaxWidth: tuning.cardMaxWidth, evenness: tuning.membraneEvenness, levelness: tuning.rowLevelness, fromTop: true };
  const costs = { crossing: tuning.crossingCost, height: tuning.heightCost, width: tuning.widthCost, churn: tuning.churnCost,
    evenness: tuning.membraneEvenness, levelness: tuning.rowLevelness, steps: tuning.membraneSimplicity };
  const filtered = (node: { archetype?: string }): boolean => (node.archetype || "").toLowerCase() !== "asset";
  const own = exploreBranches(null, graph, EMPTY_PIN_SET, filtered, {
    symbolOrder: tuning.symbolOrder, ranking: { pull: tuning.rankingPull, tie: tuning.rankingTie }, membraneDepth: tuning.membraneDepth,
    openDirectories: opened, directoryFlow: true, flowAncestors: tuning.flowAncestors
  });
  const boxes = new Set(own.closed.keys());
  const price = (shape: unknown): number => {
    const laid = arrangeExploration(own, shape);
    let best = Infinity;
    for (const start of candidateStarts(tuning.orderStarts, tuning.orderSeed, null, laid.ranking.columns.map((column: Array<{ id: string }>) => column.map(node => node.id)))) {
      const branches = orderExploration(laid, { sweeps: tuning.orderSweeps, ...startOrder(start) });
      const plan = planBranches(branches, sceneTuning.bandPadding);
      const scene = layoutScene(plan, branches, nominalMeasurer(plan.items.keys(), (id: string) => boxes.has(id)), sceneTuning);
      best = Math.min(best, scoreOf(signalsOf(branches, scene, null), { ...costs, churn: 0 }));
    }
    return best;
  };
  const search = searchFlowShape(own.arrangement, price);
  const columns = arrangeExploration(own, search.shape).ranking.columns.length;
  console.log(ancestors.padEnd(10), "chosen", JSON.stringify(shapeRecord(search.shape)), "columns", columns);
  console.log("   priced", search.priced.map((entry: { shape: unknown; price: number }) => `${JSON.stringify(shapeRecord(entry.shape))}=${Math.round(entry.price)}`).join("  "));
  // Every wrap the walk could have tried, priced, so that the cheapest is known as well as the one the walk stopped at.
  const { wrapChoices } = await import(path.join(client, "views/localView/directory-flow.ts"));
  const all = [null, ...wrapChoices(own.arrangement.ranked)].map(rows => ({ rows, price: Math.round(price({ rows, boxRows: new Map(), looseColumns: new Map() })) }));
  console.log("   every wrap", all.map(entry => `${entry.rows ?? "none"}=${entry.price}`).join("  "));
}
