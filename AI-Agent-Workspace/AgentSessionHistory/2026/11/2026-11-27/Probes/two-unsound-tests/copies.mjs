// How many bytes of ArrayBuffers the platform's inflation allocates for one section, against the section's own size:
// one 2 MiB incompressible section inflated as the reader inflates it (DecompressionStream, every chunk read, joined),
// with the collector held off, then after collection.
// Usage: node --expose-gc copies.mjs
import { randomBytes } from "node:crypto";
import { deflateRawSync } from "node:zlib";

const MiB = 1048576;
const raw = new Uint8Array(randomBytes(2 * MiB));
const stored = new Uint8Array(deflateRawSync(raw));
const buffers = () => process.memoryUsage().arrayBuffers;

for (let run = 0; run < 3; run += 1) {
  gc();
  gc();
  const before = buffers();
  const stream = new DecompressionStream("deflate-raw");
  const writer = stream.writable.getWriter();
  const written = writer.write(stored).then(() => writer.close());
  const reader = stream.readable.getReader();
  const parts = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    total += value.length;
  }
  await written;
  const out = new Uint8Array(total);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  const allocated = buffers() - before;
  parts.length = 0;
  gc();
  gc();
  const kept = buffers() - before;
  console.log(JSON.stringify({ section: +(raw.length / MiB).toFixed(2), chunks: Math.round(total / 16384), allocatedUncollected: +(allocated / MiB).toFixed(2), keptAfterCollection: +(kept / MiB).toFixed(2), ratio: +(allocated / raw.length).toFixed(2), same: out.length === raw.length }));
}
