// Today's reader against the oracle: for each sampled place, whether the scan joins its file to a file that creates
// the procedure it names, read with `npm run live-docs:inspect -- --from <file> --json` (the file's direct uses). A join
// at file level is confirmed at the procedure's name by the file's Live Doc, which names each dependency's symbols.
// Usage: node score-today.mjs <oracle.json> <scanned copy> <checkout of this repository> <out.json>
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const [oracleFile, workspace, checkout, out] = process.argv.slice(2);
const oracle = JSON.parse(fs.readFileSync(oracleFile, "utf8"));
const uses = new Map();
for (const file of new Set(oracle.sample.map((s) => s.file))) {
  const text = execFileSync("npm", ["run", "-s", "live-docs:inspect", "--", "--workspace", workspace, "--from", file, "--json"], { cwd: checkout, encoding: "utf8", maxBuffer: 1 << 28 });
  const json = JSON.parse(text);
  const outbound = json.neighbours.find((n) => n.direction === "outbound");
  const doc = fs.readFileSync(path.join(workspace, json.from.docPath), "utf8");
  uses.set(file, { files: new Set((outbound?.files ?? []).map((f) => f.codePath)), cut: outbound?.cut ?? 0, doc });
}
const results = oracle.sample.map((s) => {
  const u = uses.get(s.file);
  const definers = new Set((s.truth.definedAt ?? []).map((d) => d.file));
  const joined = [...u.files].filter((f) => definers.has(f));
  const named = s.truth.procedure ? new RegExp(`\\b${s.truth.procedure.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")}\\b`, "iu").test(u.doc) : false;
  let outcome;
  if (s.truth.kind !== "call") outcome = named && joined.length ? "joined wrongly" : "rightly not joined";
  else if (definers.size === 0) outcome = "defined nowhere";
  else if (joined.length && named) outcome = "joined rightly";
  else outcome = "not joined";
  return { id: s.id, outcome, joinedTo: joined, cut: u.cut };
});
const tally = {};
for (const r of results) tally[r.outcome] = (tally[r.outcome] ?? 0) + 1;
fs.writeFileSync(out, JSON.stringify({ tally, results }, null, 1));
console.log(JSON.stringify(tally));
