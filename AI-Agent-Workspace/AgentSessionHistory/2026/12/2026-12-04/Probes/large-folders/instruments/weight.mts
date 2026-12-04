// What a scan's graph (graphOf) is made of: time to read the scan back and to derive the graph, the live heap the
// graph holds, and each field's share of the graph written as JSON, summed over the files.
// Usage (from the checkout): node --expose-gc --import tsx weight.mts <scan.fpk>
import fs from "node:fs";
import { graphOf, readScan } from "@live-documentation/stored-form";
const bytes = new Uint8Array(fs.readFileSync(process.argv[2]));
const gc = (globalThis as { gc?: () => void }).gc!;
gc();
const h0 = process.memoryUsage().heapUsed;
const t0 = performance.now();
const read = await readScan(bytes);
const t1 = performance.now();
if (!read.ok) throw new Error(read.reason);
gc();
const h1 = process.memoryUsage().heapUsed;
const graph = graphOf(read.value) as { files: Record<string, Record<string, unknown>> };
const t2 = performance.now();
gc();
const h2 = process.memoryUsage().heapUsed;
const mb = (n: number): string => (n / 1048576).toFixed(1);
const files = Object.values(graph.files);
console.log(`${files.length} files, stored ${mb(bytes.length)} MB; readScan ${(t1 - t0).toFixed(0)} ms (+${mb(h1 - h0)} MB live), graphOf ${(t2 - t1).toFixed(0)} ms (+${mb(h2 - h1)} MB live)`);
const byField = new Map<string, number>();
const add = (k: string, v: unknown): void => { byField.set(k, (byField.get(k) ?? 0) + (v === undefined ? 0 : JSON.stringify(v).length)); };
let symbolCount = 0, edgeCount = 0, sectionCount = 0;
for (const f of files) {
  for (const [k, v] of Object.entries(f)) {
    if (k === "symbols") {
      for (const s of v as Array<Record<string, unknown>>) { symbolCount++; for (const [sk, sv] of Object.entries(s)) add(`symbols.${sk}`, sv); sectionCount += (s.sections as unknown[]).length; }
    } else if (k === "edges") {
      edgeCount += (v as unknown[]).length;
      for (const e of v as Array<Record<string, unknown>>) for (const [ek, ev] of Object.entries(e)) add(`edges.${ek}`, ev);
    } else add(k, v);
  }
}
const total = [...byField.values()].reduce((a, b) => a + b, 0);
console.log(`as JSON ${mb(total)} MB (field values only); ${symbolCount} symbols, ${sectionCount} sections, ${edgeCount} edges`);
for (const [k, v] of [...byField].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`${mb(v).padStart(8)} MB ${(100 * v / total).toFixed(1).padStart(5)} %  ${k}`);
// What handing the graph from a worker to the page would cost the page: a structured clone's deserialization, which
// v8's serializer stands in for here (the browser's postMessage uses the same).
const v8 = await import("node:v8");
const plain = JSON.parse(JSON.stringify(graph));
const t3 = performance.now();
const wire = v8.serialize(plain);
const t4 = performance.now();
v8.deserialize(wire);
const t5 = performance.now();
console.log(`structured clone: ${mb(wire.length)} MB, serialize ${(t4 - t3).toFixed(0)} ms, deserialize ${(t5 - t4).toFixed(0)} ms`);
