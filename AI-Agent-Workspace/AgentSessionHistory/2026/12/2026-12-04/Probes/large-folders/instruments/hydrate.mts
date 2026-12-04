// Reads a stored form back and derives its graph, as the page's `hydrateStoredScan` does, for a CPU profile.
// Usage (from the checkout): node --cpu-prof --cpu-prof-dir <dir> --import tsx hydrate.mts <scan.fpk>
import fs from "node:fs";
import { graphOf, readScan } from "@live-documentation/stored-form";
const bytes = new Uint8Array(fs.readFileSync(process.argv[2]));
const t0 = performance.now();
const read = await readScan(bytes);
if (!read.ok) throw new Error(read.reason);
const t1 = performance.now();
const graph = graphOf(read.value);
const t2 = performance.now();
console.log(`readScan ${(t1 - t0).toFixed(0)} ms, graphOf ${(t2 - t1).toFixed(0)} ms, ${Object.keys(graph.files).length} files`);
