// The longest stretch between two turns of readScan's walk, and before the first, in Node.
import fs from "node:fs";
import { readScan } from "@live-documentation/stored-form";
const bytes = new Uint8Array(fs.readFileSync(process.argv[2]));
let last = performance.now(); const start = last; let longest = 0; let first = -1; let n = 0;
const read = await readScan(bytes, { step: async () => { const now = performance.now(); if (first < 0) first = now - start; longest = Math.max(longest, now - last); n++; await new Promise((r) => setTimeout(r, 0)); last = performance.now(); } });
if (!read.ok) throw new Error(read.reason);
console.log(`${n} turns; before the first ${first.toFixed(0)} ms; the longest between two ${longest.toFixed(0)} ms; whole ${(performance.now() - start).toFixed(0)} ms`);
