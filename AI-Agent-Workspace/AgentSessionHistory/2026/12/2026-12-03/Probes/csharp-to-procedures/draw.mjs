// Draws the oracle's sample from a census: a seeded random choice of places, every form in proportion and none left
// out, and prints each with its line of source and the line of each procedure of that name, for the truth to be read by
// hand. Usage: node draw.mjs <census.json> <checkout> <seed> <count> <draft.json>
import fs from "node:fs";
import path from "node:path";

const [censusFile, root, seedText, countText, out] = process.argv.slice(2);
const census = JSON.parse(fs.readFileSync(censusFile, "utf8"));
const seed = Number(seedText), count = Number(countText);

// mulberry32: a small seeded generator, so that the same seed draws the same sample
function random(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const next = random(seed);

const byForm = new Map();
for (const p of census.places) byForm.set(p.form, [...(byForm.get(p.form) ?? []), p]);
const total = census.places.length;
const target = Math.min(count, total);
// every form at least one; the rest by largest remainder of its share
const forms = [...byForm.keys()].sort();
const quota = new Map(forms.map((f) => [f, 1]));
let left = target - forms.length;
const shares = forms.map((f) => ({ f, exact: (byForm.get(f).length / total) * target }));
for (const s of shares) { const extra = Math.max(0, Math.floor(s.exact) - 1); const take = Math.min(extra, left, byForm.get(s.f).length - 1); quota.set(s.f, 1 + take); left -= take; }
for (const s of shares.sort((x, y) => (y.exact % 1) - (x.exact % 1) || (x.f < y.f ? -1 : 1))) {
  if (left <= 0) break;
  if (quota.get(s.f) < byForm.get(s.f).length) { quota.set(s.f, quota.get(s.f) + 1); left -= 1; }
}
const sample = [];
for (const f of forms) {
  const pool = [...byForm.get(f)].sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line));
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  sample.push(...pool.slice(0, quota.get(f)));
}
sample.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line));

const lines = new Map();
const lineOf = (file, n) => {
  if (!lines.has(file)) lines.set(file, fs.readFileSync(path.join(root, file), "utf8").split(/\r?\n/u));
  return (lines.get(file)[n - 1] ?? "").trim();
};
const defs = new Map();
for (const d of census.definitions) defs.set(d.name.toLowerCase(), [...(defs.get(d.name.toLowerCase()) ?? []), d]);

const draft = sample.map((p, i) => {
  const names = p.execNames.length ? p.execNames : p.named ? [p.named] : [];
  return {
    id: `${path.basename(root)}-${String(i + 1).padStart(3, "0")}`,
    file: p.file, line: p.line, form: p.form, held: p.held, expression: p.expression,
    syntax: { ...p.ctx, spOnVariable: p.spOnVariable, ...(p.wrapper ? { wrapper: p.wrapper } : {}), execNames: p.execNames, parts: p.parts },
    procedures: names.map((name) => ({ name, definedAt: (defs.get(name.toLowerCase()) ?? []).map((d) => ({ file: d.file, line: d.line, schema: d.schema, ...(d.inString ? { inString: true } : {}) })) }))
  };
});
fs.writeFileSync(out, JSON.stringify({ seed, count: draft.length, population: total, quota: Object.fromEntries(quota), sample: draft }, null, 1));
for (const d of draft) {
  console.log(`${d.id} ${d.file}:${d.line} [${d.form}] ${lineOf(d.file, d.line).slice(0, 160)}`);
  for (const p of d.procedures) {
    const first = p.definedAt[0];
    console.log(`    ${p.name}: ${p.definedAt.length} definitions${first ? `; ${first.file}:${first.line} ${lineOf(first.file, first.line).slice(0, 90)}` : ""}`);
  }
}
console.log(JSON.stringify(Object.fromEntries(quota)));
