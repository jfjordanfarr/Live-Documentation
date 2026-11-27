// One run of the blind case "inflates at most READ_AHEAD past the section it checks", outside vitest, with three
// measures taken in the same run:
//   sampled   the case's own: peak of process.memoryUsage().arrayBuffers + external above a baseline, sampled every ms
//   held      the same sampler, but with the collector forced (twice) before each sample: what is live at that moment
//   inflated  independent of both and of the reader's own bookkeeping: every byte that comes out of a
//             DecompressionStream during the read, counted by a wrapper around the platform's class
// Usage: node --expose-gc window.mjs <storedForm.ts> <sampler: plain|forced> [runs]
import { randomBytes } from "node:crypto";
import { deflateRawSync } from "node:zlib";

const [modulePath, samplerMode = "plain", runsText = "1"] = process.argv.slice(2);
const MiB = 1048576;

// The wrapper: counts each stream's output, and how many are open.
const probe = { streams: 0, open: 0, maxOpen: 0, out: 0, openOut: new Map(), maxOpenOut: 0 };
const Real = globalThis.DecompressionStream;
globalThis.DecompressionStream = class {
  constructor(format) {
    const inner = new Real(format);
    const id = probe.streams++;
    probe.open += 1;
    probe.maxOpen = Math.max(probe.maxOpen, probe.open);
    probe.openOut.set(id, 0);
    const close = () => {
      if (probe.openOut.delete(id)) probe.open -= 1;
    };
    this.writable = inner.writable;
    this.readable = inner.readable.pipeThrough(new TransformStream({
      transform(chunk, controller) {
        probe.out += chunk.byteLength;
        probe.openOut.set(id, probe.openOut.get(id) + chunk.byteLength);
        let sum = 0;
        for (const n of probe.openOut.values()) sum += n;
        probe.maxOpenOut = Math.max(probe.maxOpenOut, sum);
        controller.enqueue(chunk);
      },
      flush: close,
      cancel: close
    }));
  }
};

const { READ_AHEAD, readScan, SIGNATURE } = await import(modulePath);

// The case's own construction, copied from storedForm.blind.test.ts.
async function framed(frames) {
  const parts = [SIGNATURE];
  const hashes = [];
  for (const f of frames) {
    const raw = f.kind === 6 ? new Uint8Array(await crypto.subtle.digest("SHA-256", Buffer.concat(hashes))) : f.raw;
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", raw));
    hashes.push(hash);
    const stored = deflateRawSync(raw);
    const header = Buffer.alloc(13);
    header[0] = f.kind;
    header.writeUInt32LE(f.kind === 6 ? frames.length - 1 : f.count, 1);
    header.writeUInt32LE(raw.length, 5);
    header.writeUInt32LE(stored.length, 9);
    parts.push(header, hash, stored);
  }
  return Buffer.concat(parts);
}
const text = (s) => {
  const b = Buffer.from(s);
  return Buffer.concat([Buffer.from([b.length]), b]);
};
const head = (root, baseLayer, extension, version = 1) => Buffer.concat([Buffer.from([version]), text(root), text(baseLayer), text(extension), text("s"), Buffer.from([0])]);
const paths = (entries) => Buffer.concat(entries.map(([shared, rest]) => Buffer.concat([Buffer.from([shared]), text(rest)])));

async function makeBytes() {
  const sections = 24;
  const files = sections * 256;
  const names = Array.from({ length: files }, (_, i) => `f${String(i).padStart(5, "0")}`);
  const coded = names.map((name, i) => {
    let shared = 0;
    const before = i === 0 ? "" : names[i - 1];
    while (shared < before.length && before[shared] === name[shared]) shared += 1;
    return [shared, name.slice(shared)];
  });
  const records = Array.from({ length: sections }, () => {
    const raw = new Uint8Array(randomBytes(2 * MiB));
    raw[0] = 5;
    return { kind: 3, count: 256, raw };
  });
  const strings = { kind: 2, count: files, raw: Buffer.concat(names.map((n) => text(n))) };
  return framed([{ kind: 1, count: 0, raw: head("", "", ".md") }, strings, ...records, { kind: 4, count: files, raw: paths(coded) }, { kind: 5, count: files, raw: new Uint8Array(files) }, { kind: 6, count: 0, raw: new Uint8Array(32) }]);
}

const usedSum = () => {
  const m = process.memoryUsage();
  return m.arrayBuffers + m.external;
};
const usedBuffers = () => process.memoryUsage().arrayBuffers;

async function once() {
  const bytes = await makeBytes();
  gc();
  gc();
  Object.assign(probe, { streams: 0, open: 0, maxOpen: 0, out: 0, maxOpenOut: 0 });
  probe.openOut.clear();
  const sample = samplerMode === "forced" ? () => (gc(), gc(), undefined) : samplerMode === "forced1" ? () => (gc(), undefined) : () => undefined;
  const baseSum = usedSum();
  const baseBuffers = usedBuffers();
  const baseExternal = process.memoryUsage().external;
  let peakSum = baseSum;
  let peakBuffers = baseBuffers;
  let peakExternal = baseExternal;
  let samples = 0;
  const take = () => {
    sample();
    samples += 1;
    const m = process.memoryUsage();
    peakSum = Math.max(peakSum, m.arrayBuffers + m.external);
    peakBuffers = Math.max(peakBuffers, m.arrayBuffers);
    peakExternal = Math.max(peakExternal, m.external);
  };
  const sampler = setInterval(take, 1);
  const started = performance.now();
  const read = await readScan(bytes);
  const atRefusal = { streams: probe.streams, out: probe.out, open: probe.open, ms: performance.now() - started };
  await new Promise((resolve) => setTimeout(resolve, 300));
  clearInterval(sampler);
  take();
  return {
    reason: read.ok ? "read" : read.reason.slice(0, 40),
    sampledSum: (peakSum - baseSum) / MiB,
    sampledBuffers: (peakBuffers - baseBuffers) / MiB,
    sampledExternal: +((peakExternal - baseExternal) / MiB).toFixed(1),
    inflated: probe.out / MiB,
    streams: probe.streams,
    maxOpen: probe.maxOpen,
    maxOpenOut: probe.maxOpenOut / MiB,
    atRefusal: { streams: atRefusal.streams, inflated: atRefusal.out / MiB, open: atRefusal.open, ms: Math.round(atRefusal.ms) },
    samples,
    bound: (READ_AHEAD + 8 * MiB) / MiB
  };
}

for (let i = 0; i < Number(runsText); i += 1) {
  const r = await once();
  console.log(JSON.stringify({ sampler: samplerMode, ...r, sampledSum: +r.sampledSum.toFixed(1), sampledBuffers: +r.sampledBuffers.toFixed(1), inflated: +r.inflated.toFixed(2), maxOpenOut: +r.maxOpenOut.toFixed(2), atRefusal: { ...r.atRefusal, inflated: +r.atRefusal.inflated.toFixed(2) } }));
}
