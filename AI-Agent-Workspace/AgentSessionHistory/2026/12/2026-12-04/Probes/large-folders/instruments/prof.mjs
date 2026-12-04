// Reads a .cpuprofile and prints self time by function (top N) and inclusive time of functions whose names are given.
// Usage: node prof.mjs <file.cpuprofile> [name,name,...]
import fs from "node:fs";
const [file, namesArg = ""] = process.argv.slice(2);
const prof = JSON.parse(fs.readFileSync(file, "utf8"));
const byId = new Map(prof.nodes.map((n) => [n.id, n]));
const parent = new Map();
for (const n of prof.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
const self = new Map();
const dt = prof.timeDeltas; let total = 0;
for (let i = 0; i < prof.samples.length; i++) { const d = dt[i] ?? 0; total += d; self.set(prof.samples[i], (self.get(prof.samples[i]) ?? 0) + d); }
const label = (n) => `${n.callFrame.functionName || "(anon)"} ${n.callFrame.url.split("/").slice(-2).join("/")}:${n.callFrame.lineNumber + 1}`;
const selfBy = new Map();
for (const [id, t] of self) { const k = label(byId.get(id)); selfBy.set(k, (selfBy.get(k) ?? 0) + t); }
console.log(`total ${(total / 1e6).toFixed(1)} s`);
for (const [k, t] of [...selfBy].sort((a, b) => b[1] - a[1]).slice(0, 30)) console.log(`${(t / 1e6).toFixed(2).padStart(8)} s  ${k}`);
const names = namesArg.split(",").filter(Boolean);
for (const name of names) {
  // Inclusive: each sample counted once if any ancestor frame has the function name.
  let t = 0;
  for (let i = 0; i < prof.samples.length; i++) {
    for (let id = prof.samples[i]; id !== undefined; id = parent.get(id)) { if (byId.get(id).callFrame.functionName === name) { t += dt[i] ?? 0; break; } }
  }
  console.log(`inclusive ${(t / 1e6).toFixed(2).padStart(8)} s  ${name}`);
}
