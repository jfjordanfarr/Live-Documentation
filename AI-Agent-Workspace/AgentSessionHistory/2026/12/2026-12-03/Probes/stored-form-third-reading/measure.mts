// Probe of 2026-12-03 (not product code): the second adversarial review's measurements of a reader's cost, at sizes the
// review's cases (packages/stored-form/test/storedForm.review2.test.ts) do not run. README.md beside this file.
//
//   npx tsx --tsconfig ./tsconfig.base.json <this folder>/measure.mts links | memory | sections | text-links
//
// links:      one file of a path of L letters and m links, read whole and its graph made: the link rule's cost per link.
// memory:     what a whole read holds after its walk, on files of many small things: files, strings, wires.
// sections:   files of k sections of 256 empty files each: the read's time against what the file inflates to.
// text-links: the text form of one file whose one symbol line holds m links: scanOfText's cost per link.
import { createHash } from "node:crypto";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { deflateRawSync, inflateRawSync } from "node:zlib";

import { createWriter, graphOf, inflationBound, readScan, scanOfText, SIGNATURE, textOfScan, writeScan, type Scan, type StoredFile } from "../../../../../../../packages/stored-form/src/storedForm";

setFlagsFromString("--expose-gc");
const gc = runInNewContext("gc") as () => void;
const used = (): number => { const m = process.memoryUsage(); return m.heapUsed + m.arrayBuffers + m.external; };
const head = { location: { root: ".mdmd", baseLayer: "layer-4", extension: ".mdmd.md" }, scanner: "measure", leftOut: [] };
const small = { location: { root: "", baseLayer: "", extension: ".md" }, scanner: "measure", leftOut: [] };
const file = (codePath: string, more: Partial<StoredFile> = {}): StoredFile => ({ codePath, layer: 4, entries: [], authored: "", symbols: [], dependencies: [], ...more });

type Frame = { kind: number; count: number; raw: Uint8Array };
function framesOf(bytes: Uint8Array): Frame[] {
  const view = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength); const out: Frame[] = [];
  for (let at = 8; at < bytes.length;) { const stored = view.readUInt32LE(at + 9); out.push({ kind: bytes[at], count: view.readUInt32LE(at + 1), raw: new Uint8Array(inflateRawSync(bytes.subarray(at + 45, at + 45 + stored))) }); at += 45 + stored; }
  return out;
}
function framed(frames: Frame[], store: (raw: Uint8Array, i: number) => Uint8Array): Uint8Array {
  const parts: Uint8Array[] = [SIGNATURE]; const hashes: Uint8Array[] = [];
  frames.forEach((f, i) => { const raw = f.kind === 6 ? createHash("sha256").update(Buffer.concat(hashes)).digest() : f.raw; const hash = createHash("sha256").update(raw).digest(); hashes.push(hash); const stored = store(raw, i); const h = Buffer.alloc(13); h[0] = f.kind; h.writeUInt32LE(f.kind === 6 ? frames.length - 1 : f.count, 1); h.writeUInt32LE(raw.length, 5); h.writeUInt32LE(stored.length, 9); parts.push(h, hash, stored); });
  return Buffer.concat(parts);
}
/** A scan's file within section 3.5's bound: its first records' stream led by empty stored blocks where it must be. */
async function within(scan: Scan): Promise<Uint8Array> {
  const pieces: Uint8Array[] = []; const writer = createWriter(scan.head, { onBytes: (b) => void pieces.push(b) });
  for (const f of scan.files) await writer.add(f); await writer.finish().catch(() => undefined);
  const frames = framesOf(Buffer.concat(pieces)); const raw = frames.reduce((n, f) => n + f.raw.length, 0);
  const plain = framed(frames, (r) => deflateRawSync(r)).length;
  const blocks = Math.max(0, Math.ceil((Math.ceil((raw - 1024 * 1024) / 63) - plain) / 5)); const padding = Buffer.alloc(5 * blocks);
  for (let b = 0; b < blocks; b += 1) padding.writeUInt16LE(0xffff, 5 * b + 3);
  const first = frames.findIndex((f) => f.kind === 3);
  const bytes = framed(frames, (r, i) => (i === first ? Buffer.concat([padding, deflateRawSync(r)]) : deflateRawSync(r)));
  if (raw > inflationBound(bytes.length)) throw new Error("past the bound"); return bytes;
}
const inflated = (bytes: Uint8Array): number => framesOf(bytes).reduce((n, f) => n + f.raw.length, 0);
const ms = (t: number): string => `${t.toFixed(0)} ms`;

const [mode] = process.argv.slice(2);
if (mode === "links") {
  console.log("| path letters L | links m | file | inflates to | whole read | graph |");
  console.log("| ---: | ---: | ---: | ---: | ---: | ---: |");
  for (const [L, m] of [[1, 20_000], [4_096, 20_000], [16_384, 20_000], [1, 80_000], [16_384, 80_000], [65_536, 80_000], [262_144, 80_000]] as const) {
    const deps = Array.from({ length: m }, () => ({ label: "x", link: "x.mdmd.md", qualifiers: [] }));
    const bytes = await within({ head, files: [file("p".repeat(L), { dependencies: deps })] });
    const t0 = performance.now(); const r = await readScan(bytes); const t1 = performance.now();
    if (!r.ok) throw new Error(r.reason);
    graphOf(r.value); const t2 = performance.now();
    console.log(`| ${L} | ${m} | ${bytes.length} B | ${inflated(bytes)} B | ${ms(t1 - t0)} | ${ms(t2 - t1)} |`);
  }
} else if (mode === "memory") {
  console.log("| file of | file | inflates to | held after the whole read | per byte of the file | per byte inflated |");
  console.log("| --- | ---: | ---: | ---: | ---: | ---: |");
  for (const kind of ["200,000 empty files", "one file naming 1,000,000 distinct strings", "200,000 files each with a wire"]) {
    let scan: Scan;
    if (kind.startsWith("200,000 empty")) {
      scan = { head: small, files: Array.from({ length: 200_000 }, (_, i) => i.toString(36)).sort().map((p) => file(p)) };
    } else if (kind.startsWith("one file")) {
      scan = { head: small, files: [file("a", { symbols: [{ name: "s", kind: "k", flags: Array.from({ length: 1_000_000 }, (_, i) => i.toString(36)), references: [], sections: [], documentation: [] }] })] };
    } else {
      const paths = Array.from({ length: 200_000 }, (_, i) => i.toString(36).padStart(4, "0")).sort();
      scan = { head: small, files: paths.map((p, i) => file(p, { dependencies: [{ label: "x", link: `${paths[(i + 1) % paths.length]}.md`, qualifiers: [] }] })) };
    }
    const w = await writeScan(scan); if (!w.ok) throw new Error(w.reason);
    const bytes = w.value; scan = undefined as unknown as Scan;
    gc(); gc(); const before = used();
    const r = await readScan(bytes); if (!r.ok) throw new Error(r.reason);
    gc(); gc(); const held = used() - before;
    console.log(`| ${kind} | ${bytes.length} B | ${inflated(bytes)} B | ${(held / 1048576).toFixed(1)} MiB | ${(held / bytes.length).toFixed(0)} B | ${(held / inflated(bytes)).toFixed(1)} B |`);
    void r.value.files.length;
  }
} else if (mode === "sections") {
  console.log("| sections of records | files | file | inflates to | whole read | per MB inflated |");
  console.log("| ---: | ---: | ---: | ---: | ---: | ---: |");
  for (const k of [100, 400, 1_600]) {
    const n = 256 * k;
    const bytes = await within({ head: small, files: Array.from({ length: n }, (_, i) => `f${String(i).padStart(7, "0")}`).map((p) => file(p)) });
    const t0 = performance.now(); const r = await readScan(bytes); const t = performance.now() - t0;
    if (!r.ok) throw new Error(r.reason);
    console.log(`| ${k} | ${n} | ${bytes.length} B | ${inflated(bytes)} B | ${ms(t)} | ${(t / (inflated(bytes) / 1e6)).toFixed(0)} ms |`);
  }
} else if (mode === "text-links") {
  console.log("| path letters L | links on one line m | text | scanOfText |");
  console.log("| ---: | ---: | ---: | ---: |");
  for (const [L, m] of [[1, 40_000], [65_536, 40_000]] as const) {
    const text = textOfScan({ head, files: [file("p".repeat(L), { symbols: [{ name: "s", kind: "k", flags: [], references: [{ role: "Returns", types: Array.from({ length: m }, () => ({ name: "x", link: "x.mdmd.md" })) }], sections: [], documentation: [] }] })] });
    const t0 = performance.now(); const r = scanOfText(text); const t = performance.now() - t0;
    if (!r.ok) throw new Error(r.reason);
    console.log(`| ${L} | ${m} | ${text.length} B | ${ms(t)} |`);
  }
} else throw new Error("usage: measure.mts links | memory | sections | text-links");
