// Reads a .cpuprofile and prints self time by function (top N) and the inclusive time of the functions named.
// Usage: node prof.mjs <file.cpuprofile> [name,name,...] [top]
import fs from "node:fs";
const [file, namesArg = "", topArg = "30"] = process.argv.slice(2);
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
console.log(`total ${(total / 1e6).toFixed(2)} s`);
for (const [k, t] of [...selfBy].sort((a, b) => b[1] - a[1]).slice(0, Number(topArg))) console.log(`${(t / 1e6).toFixed(2).padStart(8)} s  ${k}`);
// The longest stretches without an idle sample (the long tasks, as the profile sees them), each with the functions
// whose frames fill it, by inclusive time.
{
  const idle = new Set(prof.nodes.filter((n) => n.callFrame.functionName === "(idle)").map((n) => n.id));
  const runs = []; let start = -1, t = 0, startT = 0;
  for (let i = 0; i < prof.samples.length; i++) {
    t += dt[i] ?? 0;
    const busy = !idle.has(prof.samples[i]);
    if (busy && start < 0) { start = i; startT = t; }
    if ((!busy || i === prof.samples.length - 1) && start >= 0) { runs.push({ start, end: i, ms: (t - startT) / 1000 }); start = -1; }
  }
  for (const run of runs.sort((a, b) => b.ms - a.ms).slice(0, Number(process.env.RUNS ?? 3))) {
    const inc = new Map();
    for (let i = run.start; i < run.end; i++) {
      const seen = new Set();
      for (let id = prof.samples[i]; id !== undefined; id = parent.get(id)) { const n = byId.get(id); const k = n.callFrame.functionName || "(anon)"; if (seen.has(k)) continue; seen.add(k); inc.set(k, (inc.get(k) ?? 0) + (dt[i] ?? 0)); }
    }
    console.log(`-- a stretch of ${run.ms.toFixed(0)} ms busy:`);
    for (const [k, v] of [...inc].sort((a, b) => b[1] - a[1]).slice(0, Number(process.env.DEPTH ?? 25))) console.log(`   ${(v / 1000).toFixed(0).padStart(7)} ms  ${k}`);
  }
}
for (const name of namesArg.split(",").filter(Boolean)) {
  let t = 0;
  for (let i = 0; i < prof.samples.length; i++) {
    for (let id = prof.samples[i]; id !== undefined; id = parent.get(id)) { if (byId.get(id).callFrame.functionName === name) { t += dt[i] ?? 0; break; } }
  }
  console.log(`inclusive ${(t / 1e6).toFixed(2).padStart(8)} s  ${name}`);
}
