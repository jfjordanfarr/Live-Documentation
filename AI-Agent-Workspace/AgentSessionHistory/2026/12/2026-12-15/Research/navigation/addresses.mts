/** Count references that would be indistinguishable if a journey carried only files or symbol names. */
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const local = (path: string) => pathToFileURL(resolve(path)).href;
const { readStoredFormGraph } = await import(local("scripts/live-documentation/storedFormCli.ts"));
const { deriveBoardGraph } = await import(local("packages/engine/src/live-docs/boardGraph.ts"));
const { referenceKey, referenceIndex, referenceRowName } = await import(
  local("packages/explorer/src/client/reference.ts")
);
const [estate, root] = process.argv.slice(2);
async function measure(file: string, from: string, to: string, kind: string) {
  const { scan, graph } = await readStoredFormGraph(file);
  const { wires, issues } = deriveBoardGraph(
    {
      title: "Walk",
      layer: 1,
      authored: "",
      things: [from, to].map((name) => ({ name, from: name, serves: [], holds: [] })),
      layout: [],
      connections: [],
      legend: [],
    },
    graph,
    "board.md",
  );
  assert.deepEqual(issues, []);
  const index = referenceIndex(graph);
  const calls = wires.filter(
    (w) => !w.incidental && w.from === from && w.to === to && w.door && (kind === "all" || w.door.kind === kind),
  );
  const pairs = new Map<string, string[]>();
  const rows = new Set<string>();
  const exact = new Set<string>();
  let found = 0;
  for (const w of calls) {
    for (const line of w.lines) {
      const pair = [line.from, line.to];
      const ids = JSON.stringify(pair);
      const names = pairs.get(ids) ?? [];
      names.push(w.door!.name);
      pairs.set(ids, names);
      const row = [
        referenceRowName(graph, line.from, line.fromSymbol),
        referenceRowName(graph, line.to, line.toSymbol),
      ];
      rows.add(JSON.stringify([...pair, ...row]));
      const key = referenceKey(line);
      exact.add(key);
      const link = { sourceId: line.from, targetId: line.to, sourceSymbol: row[0], targetSymbol: row[1] };
      if (index.find(line.from, key) && index.forLink(link, key).length === 1) found++;
    }
  }
  const summary = [];
  for (const [pair, names] of pairs) {
    const [source, provider] = JSON.parse(pair);
    if (kind === "procedure") {
      const raw = (name: string) =>
        readFileSync(resolve(root, "websitepanel-trunk/WebsitePanel/Trunk", name), "utf8");
      const bare = (s: string) => s.replace(/^dbo\./i, "").toLowerCase();
      const declared = new Set(
        Array.from(raw(provider).matchAll(/^\s*CREATE\s+PROC(?:EDURE)?\s+(?:\[?dbo\]?\.)?\[?(\w+)/gim), (m) =>
          bare(m[1]),
        ),
      );
      const called = Array.from(raw(source).matchAll(/CommandType\.StoredProcedure\s*,\s*"([^"]+)"/g), (m) =>
        bare(m[1]),
      );
      assert.deepEqual(new Set(names.map(bare)), new Set(called.filter((n) => declared.has(n))));
    }
    summary.push({ source, provider, names: names.length, sample: names.sort().slice(0, 2) });
  }
  return {
    scan: scan.name,
    from,
    to,
    kind,
    calls: calls.length,
    filePairs: pairs.size,
    rowPairs: rows.size,
    keys: exact.size,
    uniqueLookups: found,
    summary,
  };
}
const small = await measure(estate, "Portal", "Gateway", "all");
const large = await measure(resolve(root, "runs/websitepanel-trunk/scan.fpk"), ".", "Database", "procedure");
console.log(JSON.stringify({ small, large }, null, 2));
