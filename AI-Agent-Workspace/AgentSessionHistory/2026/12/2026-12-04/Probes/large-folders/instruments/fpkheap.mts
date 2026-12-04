// Live heap of a stored form's files held as objects, as the collector holds them before it writes.
// Usage (from the checkout): node --expose-gc --import tsx fpkheap.mts <scan.fpk>
import fs from "node:fs";
import { readScan } from "@live-documentation/stored-form";
const bytes = new Uint8Array(fs.readFileSync(process.argv[2]));
globalThis.gc!();
const before = process.memoryUsage().heapUsed;
const read = await readScan(bytes);
if (!read.ok) throw new Error(read.reason);
// Each file copied through JSON, so that no string is a slice shared with the reader's tables.
const files = read.value.files.map((file: unknown) => JSON.parse(JSON.stringify(file)));
(read as { value: unknown }).value = undefined;
globalThis.gc!();
const after = process.memoryUsage().heapUsed;
console.log(`${files.length} files, ${(bytes.length / 1048576).toFixed(2)} MB stored, held as objects ${((after - before) / 1048576).toFixed(1)} MB`);
