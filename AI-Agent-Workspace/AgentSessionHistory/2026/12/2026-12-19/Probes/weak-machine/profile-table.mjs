// Use each CPU profile sample's elapsed interval to report where the renderer thread waited.
import { readFileSync } from "node:fs";
for (const file of process.argv.slice(2)) {
  const { samples, timeDeltas, nodes } = JSON.parse(readFileSync(file));
  const where = new Map(nodes.map(n => [n.id, n.callFrame.functionName || "(anonymous)"]));
  const totals = new Map();
  for (const [i, id] of samples.entries()) {
    const name = where.get(id);
    totals.set(name, (totals.get(name) ?? 0) + timeDeltas[i]);
  }
  console.log(file, Math.round(timeDeltas.reduce((a,b)=>a+b,0)/1000), "ms", [...totals.entries()].sort((a,b)=>b[1]-a[1]).slice(0,8).map(([s,t])=>[s,Math.round(t/1000)]));
}
