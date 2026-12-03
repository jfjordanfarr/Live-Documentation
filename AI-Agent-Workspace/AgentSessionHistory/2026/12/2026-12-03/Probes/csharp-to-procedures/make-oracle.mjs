// Writes a repository's oracle: the drawn sample with the truth as read (judgments.json over the draft's defaults).
// Usage: node make-oracle.mjs <draft.json> <repository name> <oracle.json>
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const [draftFile, name, out] = process.argv.slice(2);
const here = path.dirname(fileURLToPath(import.meta.url));
const draft = JSON.parse(fs.readFileSync(draftFile, "utf8"));
const judgments = JSON.parse(fs.readFileSync(path.join(here, "judgments.json"), "utf8"))[name] ?? {};
const sample = draft.sample.map((s) => {
  const j = judgments[s.id] ?? {};
  const kind = j.kind ?? "call";
  const procedure = j.procedure ?? s.procedures[0]?.name ?? null;
  const definedAt = kind === "call" ? (s.procedures.find((p) => p.name.toLowerCase() === (procedure ?? "").toLowerCase())?.definedAt ?? []) : [];
  return {
    id: s.id, file: s.file, line: s.line, form: j.formAsRead ?? s.form, held: s.held, expression: s.expression, syntax: s.syntax,
    truth: { kind, procedure: kind === "call" ? procedure : null, definedAt, ...(j.note ? { note: j.note } : {}) }
  };
});
fs.writeFileSync(out, JSON.stringify({ repository: name, seed: draft.seed, population: draft.population, quota: draft.quota, sample }, null, 1) + "\n");
const calls = sample.filter((s) => s.truth.kind === "call");
console.log(JSON.stringify({ sample: sample.length, calls: calls.length, definedSomewhere: calls.filter((s) => s.truth.definedAt.length).length, definedNowhere: calls.filter((s) => !s.truth.definedAt.length).length, notCalls: sample.length - calls.length }));
