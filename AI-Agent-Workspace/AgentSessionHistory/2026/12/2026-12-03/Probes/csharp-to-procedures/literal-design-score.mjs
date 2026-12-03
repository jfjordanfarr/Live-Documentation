// Scores section 11's design, as `literal-design.mts` found its places, on the three procedure oracles: a call the
// oracle holds is joined when the design has a place on its line whose name binds to a file that creates the procedure.
// Each place the design would join that the oracle does not hold as a call is listed, for reading by hand.
// Usage: node literal-design-score.mjs <design.json> <expectations folder>
import fs from "node:fs";
import path from "node:path";

const [designFile, expectations] = process.argv.slice(2);
const design = JSON.parse(fs.readFileSync(designFile, "utf8"));
const report = {};
for (const corpus of ["bugnet", "appleseed", "subtext"]) {
  const oracle = JSON.parse(fs.readFileSync(path.join(expectations, `${corpus}.procedures.json`), "utf8"));
  const found = design[corpus].found;
  const calls = oracle.sample.filter((s) => s.truth.kind === "call" && s.truth.definedAt.length);
  const joined = [];
  const lost = [];
  for (const s of calls) {
    const files = new Set(s.truth.definedAt.map((d) => d.file));
    const place = found.find((p) => p.file === s.file && p.line === s.line && p.binds.some((b) => files.has(b.split("\t")[0])));
    (place ? joined : lost).push({ id: s.id, file: s.file, line: s.line, held: s.held, expression: s.expression, form: s.form });
  }
  // Places on an oracle's sampled line that the oracle does not hold as a call to what they bind.
  const notCalls = oracle.sample.filter((s) => s.truth.kind !== "call").flatMap((s) => found.filter((p) => p.file === s.file && p.line === s.line && p.binds.length).map((p) => ({ id: s.id, name: p.name, truth: s.truth })));
  report[corpus] = { calls: calls.length, joined: joined.length, lost, notCalls };
  console.log(corpus, calls.length, "calls,", joined.length, "joined,", notCalls.length, "joined that are not calls");
}
fs.writeFileSync(designFile.replace(/\.json$/u, "-score.json"), JSON.stringify(report, null, 1));
