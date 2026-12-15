/** Compare exact copies against the pre-existing same-branch and wrong-branch oracle. */
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";

const root = process.argv[2];
const { readStoredFormGraph } = await import(
  pathToFileURL(resolve("scripts/live-documentation/storedFormCli.ts")).href
);
const { graph, scan } = await readStoredFormGraph(resolve(root, "runs/websitepanel-branches/scan.fpk"));
const input = JSON.parse(
  readFileSync("scripts/real-repositories/expectations/websitepanel-branches.lines.json", "utf8"),
);
const at = (path: string) => resolve(root, "websitepanel-branches/WebsitePanel/Branches", path);
const hash = (f: string) =>
  createHash("sha256")
    .update(readFileSync(at(f)))
    .digest("hex");
const selected = input.lines.filter(
  (row) => row.from.endsWith("/PackagesProxy.cs") && row.to.endsWith("/esPackages.asmx.cs"),
);
const pairs = selected.map(({ from, to, truth }) => {
  const hit = graph.files[from].edges.some((e) => e.to === to);
  assert.equal(String(hit), truth);
  return { from, to, hit, clientHash: hash(from), providerHash: hash(to) };
});
assert.equal(pairs.length, 5);
assert.equal(new Set(pairs.map((p) => p.clientHash)).size, 1);
assert.equal(new Set(pairs.map((p) => p.providerHash)).size, 1);
writeFileSync(
  new URL("copies.json", import.meta.url),
  JSON.stringify({ scan: scan.name, pairs }, null, 2) + "\n",
);
