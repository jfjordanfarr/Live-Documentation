/** Hold out the hand-checked remote pairs and all edges. How much resemblance survives in ordered public names? */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { transform } from "esbuild";
import assert from "node:assert/strict";
const local = (f: string) => pathToFileURL(resolve(f)).href;
const { readStoredFormGraph } = await import(local("scripts/live-documentation/storedFormCli.ts"));
const { parseBoard } = await import(local("packages/engine/src/live-docs/board.ts"));
const { graph, scan } = await readStoredFormGraph(process.argv[2] || "dist/Print/Estate.fpk");
// Only the repository's own History source goes through the transpiler. The fixture is read as data.
const code = readFileSync("packages/engine/src/live-docs/history/rows.ts", "utf8") + "\nexport {listEdit};";
const js = await transform(code, { loader: "ts", format: "esm" });
const { listEdit } = await import("data:text/javascript;base64," + Buffer.from(js.code).toString("base64"));
const sample = "tests/integration/programs/csharp/estate/";
const board = parseBoard(readFileSync(sample + "board.md", "utf8"));
const folders = board.things.filter((t) => t.from).map((t) => t.from);
const display = folders.map((s) => s.split("/").at(-1));
const data = folders.map((folder) =>
  Object.entries(graph.files)
    .filter(([p]) => p.startsWith(folder + "/"))
    .map(([p, f]) => ({
      file: p,
      words: f.symbols.map((s) => s.kind + " " + s.name),
    })),
);
const gateway = display.indexOf("Gateway");
assert.ok(gateway >= 0);
// Additional unconnected copy of the public lists, with unrelated paths. Never add it to the fixture.
data.push(data[gateway].map((f, i) => ({ ...f, file: "Archive/file" + i })));
display.push("Copy");
const total = (group) => group.reduce((sum, f) => sum + f.words.length, 0);
function align(before, after) {
  const candidates = before.map((left) =>
    after.map((right) => {
      const [removed] = listEdit(left.words, right.words);
      return { from: left.file, to: right.file, common: left.words.filter((_, i) => !removed.includes(i)) };
    }),
  );
  // Exact maximum with each file used at most once on either side, only for this tiny example.
  assert.ok(after.length <= 12);
  const memo = new Map();
  function fit(i, mask) {
    if (i === before.length) return { matched: 0, files: [] };
    const key = i + "/" + mask;
    if (memo.has(key)) return memo.get(key);
    let best = fit(i + 1, mask);
    for (const [j, entry] of candidates[i].entries()) {
      if (!entry.common.length || mask & (1 << j)) continue;
      const tail = fit(i + 1, mask | (1 << j));
      const matched = entry.common.length + tail.matched;
      if (matched > best.matched) best = { matched, files: [entry, ...tail.files] };
    }
    memo.set(key, best);
    return best;
  }
  const result = fit(0, 0);
  return {
    ...result,
    left: total(before),
    right: total(after),
    score: (2 * result.matched) / (total(before) + total(after)),
  };
}
const pairs = data.map((group, i) => data.map((other, j) => (i === j ? null : align(group, other))));
const oracle = JSON.parse(readFileSync(sample + "expected/hand-verified-edges.json", "utf8"));
const calls = oracle.edges
  .filter((e) => e.remote)
  .map((e) => {
    const piece = (path) => folders.findIndex((folder) => path.startsWith("../" + folder + "/"));
    const from = piece(e.from),
      to = piece(e.to);
    assert.ok(from >= 0 && to >= 0 && from !== to);
    return { from, to, evidence: e.via };
  });
const truth = [...new Set(calls.map((c) => [c.from, c.to].join(",")))].map((pair) =>
  pair.split(",").map(Number),
);
assert.equal(truth.length, 5);
for (const [i, j] of truth) console.log(display[i], display[j], pairs[i][j].matched, pairs[i][j].score);
for (let i = 0; i < data.length - 1; i++)
  console.log(display[i], pairs[i].map((p) => p?.matched ?? "-").join(" "));
const result = { scan: scan.name, display, pairs, calls };
writeFileSync(new URL("alignment.json", import.meta.url), JSON.stringify(result, null, 2) + "\n");
if (process.argv.includes("--html")) {
  const doc = readFileSync(new URL("alignment.html", import.meta.url), "utf8");
  mkdirSync("dist/Relations", { recursive: true });
  writeFileSync(
    "dist/Relations/Alignment.html",
    doc.replace("/*MEASURED*/", () => JSON.stringify(result).replaceAll("<", "\\u003c")),
  );
}
