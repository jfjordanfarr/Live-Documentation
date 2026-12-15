/** Extract both calls on the controller and both uses of request types from the same stored form. */
import { readFileSync, writeFileSync, mkdirSync, statSync } from "node:fs";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const local = (path: string) => pathToFileURL(resolve(path)).href;
const { readStoredFormGraph } = await import(local("scripts/live-documentation/storedFormCli.ts"));
const { deriveBoardGraph } = await import(local("packages/engine/src/live-docs/boardGraph.ts"));
const { referenceKey, referenceIndex, referenceRowName } = await import(
  local("packages/explorer/src/client/reference.ts")
);
const { scan, graph } = await readStoredFormGraph(process.argv[2]);
const { wires, issues } = deriveBoardGraph(
  {
    title: "Estate",
    layer: 1,
    authored: "",
    things: ["Portal", "Gateway", "Contracts", "Hub", "PaymentService"].map((name) => ({
      name,
      from: name,
      serves: [],
      holds: [],
    })),
    layout: [],
    connections: [],
    legend: [],
  },
  graph,
  "board.md",
);

assert.deepEqual(issues, []);
const { compressSnapshot, DEFAULT_SNAPSHOT } = await import(
  local("packages/explorer/src/client/persistence/compressed-url-state.ts")
);
const { GRAPHITE_VIVID } = await import(local("packages/explorer/src/client/palette.ts"));
const index = referenceIndex(graph);
const controller = "Gateway/Controllers/PaymentsController.cs";
const client = "Portal/Services/GatewayClient.cs";
const rows = wires.flatMap((w) =>
  w.lines.map((line) => ({
    line,
    door: w.door,
    from: referenceRowName(graph, line.from, line.fromSymbol),
    to: referenceRowName(graph, line.to, line.toSymbol),
  })),
);
function link(group: typeof rows) {
  assert.equal(group.length, 1);
  const [{ line, door, from, to }] = group;
  const key = referenceKey(line);
  assert.ok(index.find(line.from, key));
  assert.equal(
    index.forLink({ sourceId: line.from, targetId: line.to, sourceSymbol: from, targetSymbol: to }, key).length,
    1,
  );
  const subject = { nodeId: line.from, symbol: from || "*" };
  const other = { nodeId: line.to, symbol: to };
  const snapshot = {
    ...DEFAULT_SNAPSHOT,
    selectedNodeId: line.from,
    pinSet: { entries: [subject] },
    destination: { kind: "file", ...other },
    reference: key,
    pathStep: { index: 1, ...other },
    spatialLayout: "flow",
    ...(door ? { worldMap: { pinned: { kind: "road", id: "portal>gateway:" + door.name + ":contract" } } } : {}),
  };
  return {
    file: line.from,
    peer: line.to,
    from: from ?? null,
    to,
    door: door?.name,
    key,
    location: compressSnapshot(snapshot),
  };
}
const facts = {
  post: link(rows.filter((r) => r.line.from === client && r.line.to === controller && r.to === "Post")),
  get: link(rows.filter((r) => r.line.from === client && r.line.to === controller && r.to === "Get")),
  request: link(rows.filter((r) => r.line.from === controller && r.from === "Post" && r.to === "PaymentRequest")),
  query: link(rows.filter((r) => r.line.from === controller && r.to === "PaymentQuery")),
};
assert.equal(facts.query.from, null);
assert.equal(facts.post.from, null);
assert.equal(facts.get.from, null);
const data = { scan: scan.name, role: GRAPHITE_VIVID.role, facts };
const html = readFileSync(new URL("connections.html", import.meta.url), "utf8");
const out = "dist/Journey/";
mkdirSync(out, { recursive: true });
const explorer = "../Print/Estate.html";
assert.ok(statSync(out + explorer).isFile());
writeFileSync(out + "connections.json", JSON.stringify(data, null, 2) + "\n");
writeFileSync(
  out + "Connections.html",
  html.replace("/* SCAN */ null", () => JSON.stringify({ ...data, explorer }).replaceAll("<", "\\u003c")),
);
console.log(scan.name, Object.keys(facts));
