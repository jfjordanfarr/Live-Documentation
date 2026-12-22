/**
 * Compares a looker's answers with the sealed ones. Says only right or wrong until `--reveal` is passed, so that a
 * missed picture can be looked at again another way before the truth is known.
 *
 *   node grade.mjs <folder of draw.mjs> <my-answers.json> [--reveal]
 */
import fs from "node:fs";
import path from "node:path";
const [, , dir, mine, reveal] = process.argv;
const { answers } = JSON.parse(fs.readFileSync(path.join(dir, "answers.sealed.json"), "utf8"));
const said = JSON.parse(fs.readFileSync(mine, "utf8"));
const norm = (v) => String(v).toLowerCase().replace(/\.ts\b/g, "").split(",").map((s) => s.trim()).filter(Boolean).sort().join(", ");
const tally = {};
for (const [id, given] of Object.entries(said)) {
  const truth = answers[id], ok = norm(given) === norm(truth.answer), kind = id.split("-")[0];
  (tally[kind] ??= [0, 0])[ok ? 0 : 1]++;
  console.log(`${ok ? "right" : "WRONG"}  ${id}${reveal ? `  said: ${given}  |  truth: ${truth.answer}  |  ${truth.difficulty}` : ""}`);
}
console.log(Object.entries(tally).map(([k, [r, w]]) => `${k} ${r}/${r + w}`).join("  "));
