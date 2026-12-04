// Times the two steps of opening a stored form, as the page's `hydrateStoredScan` takes them: reading the scan, and
// deriving the graph from it. Usage (from the checkout): node --import tsx hydrate.mts <scan.fpk>
import fs from "node:fs";
import { graphOf, readScan } from "@live-documentation/stored-form";
const bytes = new Uint8Array(fs.readFileSync(process.argv[2]));
for (let round = 0; round < 3; round++) {
  const t0 = performance.now();
  const read = await readScan(bytes);
  const t1 = performance.now();
  if (!read.ok) throw new Error(read.reason);
  const graph = graphOf(read.value) as { files: Record<string, unknown> };
  const t2 = performance.now();
  const t3 = performance.now();
  const json = JSON.stringify(graph);
  const t4 = performance.now();
  JSON.parse(json);
  const t5 = performance.now();
  console.log(`round ${round}: files ${read.value.files.length}, readScan ${(t1 - t0).toFixed(0)} ms, graphOf ${(t2 - t1).toFixed(0)} ms; the graph as JSON ${(json.length / 1048576).toFixed(1)} MB, stringify ${(t4 - t3).toFixed(0)} ms, parse ${(t5 - t4).toFixed(0)} ms`);
}
