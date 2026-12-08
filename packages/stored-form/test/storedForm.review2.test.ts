// The stored form's second adversarial review, of 2026-12-03: each case is one attack on a guarantee the specification
// (.mdmd/layer-3/stored-form.mdmd.md) states, built as the file, the text or the call that makes it. Every finding is
// resolved in layout version 2 (direct canonical target paths, streaming text export, WHATWG-safe links, doc-path
// collision refusal, and per-add MAX_SECTION rollback) and every case holds as a plain `it`. The review's record, with
// the probes that measured each finding at larger sizes, is
// AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/stored-form-third-reading/README.md.
import { createHash } from "node:crypto";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { deflateRawSync, inflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";

import { bytesOfText, comparePaths, createWriter, docLinkOf, docPathOf, graphOf, inflationBound, MAX_SECTION, openScan, readScan, scanOfText, SIGNATURE, textOf, textOfScan, writeScan, writeTextLines, type Scan, type ScanHead, type StoredFile, type StoredSymbol } from "../src/storedForm";
import { everyFact, random, seededScan } from "./testScans";

const head: ScanHead = { location: { root: ".mdmd", baseLayer: "layer-4", extension: ".mdmd.md" }, scanner: "review 2", leftOut: [] };
const smallHead: ScanHead = { location: { root: "", baseLayer: "", extension: ".md" }, scanner: "review 2", leftOut: [] };
const file = (codePath: string, more: Partial<StoredFile> = {}): StoredFile => ({ codePath, layer: 4, entries: [], authored: "", symbols: [], dependencies: [], ...more });
const emptySymbol: StoredSymbol = { name: "", kind: "", flags: [], references: [], sections: [], documentation: [] };
const sorted = (files: StoredFile[]): StoredFile[] => files.sort((a, b) => comparePaths(a.codePath, b.codePath));
/** A file whose only targets are its one symbol's documentation references, which make no wire (section 4.5). */
const documenting = (codePath: string, targets: string[]): StoredFile => file(codePath, { symbols: [{ ...emptySymbol, name: "S", slug: "s", kind: "k", documentation: targets.map((to, i) => ({ name: `r${i}`, to })) }] });

interface Frame {
  kind: number;
  count: number;
  raw: Uint8Array;
}

function framesOf(bytes: Uint8Array): Frame[] {
  const view = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out: Frame[] = [];
  for (let at = SIGNATURE.length; at < bytes.length; ) {
    const stored = view.readUInt32LE(at + 9);
    out.push({ kind: bytes[at], count: view.readUInt32LE(at + 1), raw: new Uint8Array(inflateRawSync(bytes.subarray(at + 45, at + 45 + stored))) });
    at += 45 + stored;
  }
  return out;
}

/** Frames set down with their own hashes and the end naming them; `store` compresses each, raw deflate by default. */
function framed(frames: Frame[], store: (raw: Uint8Array, i: number) => Uint8Array = (raw) => deflateRawSync(raw)): Uint8Array {
  const parts: Uint8Array[] = [SIGNATURE];
  const hashes: Uint8Array[] = [];
  frames.forEach((f, i) => {
    const raw = f.kind === 6 ? createHash("sha256").update(Buffer.concat(hashes)).digest() : f.raw;
    const hash = createHash("sha256").update(raw).digest();
    hashes.push(hash);
    const stored = store(raw, i);
    const header = Buffer.alloc(13);
    header[0] = f.kind;
    header.writeUInt32LE(f.kind === 6 ? frames.length - 1 : f.count, 1);
    header.writeUInt32LE(raw.length, 5);
    header.writeUInt32LE(stored.length, 9);
    parts.push(header, hash, stored);
  });
  return Buffer.concat(parts);
}

/** `count` empty stored blocks: five bytes each, inflating to nothing, which every inflater reads (RFC 1951, 3.2.4). */
function emptyBlocks(count: number): Buffer {
  const padding = Buffer.alloc(5 * count);
  for (let b = 0; b < count; b += 1) padding.writeUInt16LE(0xffff, 5 * b + 3);
  return padding;
}

/** The frames a writer sets down for a scan, asked for as it sets them down, whether or not its finish refuses. */
async function writtenFrames(scan: Scan): Promise<Frame[]> {
  const pieces: Uint8Array[] = [];
  const writer = createWriter(scan.head, { onBytes: (b) => void pieces.push(b) });
  for (const f of scan.files) await writer.add(f);
  await writer.finish().catch(() => undefined);
  return framesOf(Buffer.concat(pieces));
}

/**
 * A scan's file, its first records' stream led by empty stored blocks until the file is at least `size` bytes, or, by
 * default, a 63rd of what it inflates to: within section 3.5's bound. Any raw deflate stream is allowed (section 3.4).
 */
async function padded(scan: Scan, size?: number): Promise<Uint8Array> {
  return paddedFrames(await writtenFrames(scan), size);
}

function paddedFrames(frames: Frame[], size?: number): Uint8Array {
  const raw = frames.reduce((n, f) => n + f.raw.length, 0);
  const plain = framed(frames).length;
  const want = size ?? Math.ceil((raw - 1024 * 1024) / 63);
  const blocks = Math.max(0, Math.ceil((want - plain) / 5));
  const first = frames.findIndex((f) => f.kind === 3);
  const bytes = framed(frames, (r, i) => (i === first ? Buffer.concat([emptyBlocks(blocks), deflateRawSync(r)]) : deflateRawSync(r)));
  if (raw > inflationBound(bytes.length)) throw new Error("the made file is past the bound it was made to be within");
  return bytes;
}

async function bytesOf(scan: Scan): Promise<Uint8Array> {
  const written = await writeScan(scan);
  if (!written.ok) throw new Error(written.reason);
  return written.value;
}

async function scanOf(bytes: Uint8Array): Promise<Scan> {
  const read = await readScan(bytes);
  if (!read.ok) throw new Error(read.reason);
  return read.value;
}

async function timed<T>(work: () => Promise<T> | T): Promise<{ value: T; ms: number }> {
  const start = performance.now();
  const value = await work();
  return { value, ms: performance.now() - start };
}

const inflatedOf = (bytes: Uint8Array): number => framesOf(bytes).reduce((n, f) => n + f.raw.length, 0);

describe("review 2: a reader's cost is bounded by the file it is handed (sections 3.5 and 6)", () => {
  it(
    "the walk's time is linear in what the file inflates to: with direct target paths, a file of one 64 KiB path and 40,000 targets reads in linear time with no per-link path resolution",
    async () => {
      const links = (m: number) => Array.from({ length: m }, () => ({ label: "x", to: "x", qualifiers: [] }));
      const long = await padded({ head, files: [file("p".repeat(65_536), { dependencies: links(40_000) })] });
      const short = await padded({ head, files: [file("p", { dependencies: links(40_000 + 65_536 / 2) })] });
      expect(Math.abs(inflatedOf(long) - inflatedOf(short))).toBeLessThan(inflatedOf(short) / 10);
      const slow = await timed(() => readScan(long));
      const fast = await timed(() => readScan(short));
      expect(slow.value.ok && fast.value.ok).toBe(true);
      expect(slow.ms, `a file of ${long.length} bytes read in ${slow.ms.toFixed(0)} ms; one of ${short.length} bytes that inflates as much, in ${fast.ms.toFixed(0)} ms`).toBeLessThan(5 * fast.ms + 250);
    },
    120_000
  );

  it(
    "for any bytes, facts or a refusal and never a crash: with no link-rule cache, one 1 MiB target named from 600 folders holds one shared string and reads comfortably within a 256 MiB heap",
    async () => {
      const placeholder = "zzzz-placeholder";
      const long = "z".repeat(1024 * 1024);
      const scan: Scan = { head: smallHead, files: Array.from({ length: 600 }, (_, i) => file(`d${String(i).padStart(4, "0")}/f`, { dependencies: [{ label: "x", to: placeholder, qualifiers: [] }] })) };
      const frames = (await writtenFrames(scan)).map((f) => {
        if (f.kind !== 2) return f;
        const raw = Buffer.from(f.raw);
        const at = raw.indexOf(Buffer.from(placeholder));
        if (at < 0) return f;
        const length = Buffer.byteLength(long);
        const varint: number[] = [];
        for (let n = length; ; n = Math.floor(n / 128)) {
          if (n < 128) {
            varint.push(n);
            break;
          }
          varint.push((n & 0x7f) | 0x80);
        }
        return { ...f, raw: Buffer.concat([raw.subarray(0, at - 1), Buffer.from(varint), Buffer.from(long), raw.subarray(at + placeholder.length)]) };
      });
      const bytes = paddedFrames(frames);
      const { Worker } = await import("node:worker_threads");
      const answer = await new Promise<string>((resolve) => {
        const worker = new Worker(
          `const { parentPort, workerData } = require("node:worker_threads");
           import(workerData.url).then(async (m) => { const r = await m.readScan(workerData.bytes); parentPort.postMessage(r.ok ? "facts" : "refused: " + r.reason.slice(0, 100)); });`,
          { eval: true, workerData: { url: new URL("../src/storedForm.ts", import.meta.url).href, bytes }, resourceLimits: { maxOldGenerationSizeMb: 256 } }
        );
        worker.on("message", (m: string) => {
          resolve(m);
          void worker.terminate();
        });
        worker.on("error", (error) => resolve(`died: ${String(error)}`));
      });
      expect(answer, `a file of ${bytes.length} bytes`).toBe("facts");
    },
    120_000
  );

  it(
    "for any bytes, facts or a refusal and never a throw of another kind: a valid 8.5 MB file whose text exceeds V8's longest string gets a clean refusal from textOf and streams every line through writeTextLines",
    async () => {
      const n = 500_000;
      const textLength = n * (1000 + 96);
      const scan: Scan = { head: smallHead, files: [file("p".repeat(1000), { symbols: Array.from({ length: n }, () => emptySymbol) })] };
      const bytes = await padded(scan, Math.ceil((textLength - 1024 * 1024) / 64) + 4096);
      expect(inflationBound(bytes.length)).toBeGreaterThan(textLength);
      const answer = await textOf(bytes).then(
        (r) => (r.ok ? "a text" : `refused: ${r.reason}`),
        (error: unknown) => `threw ${String(error)}`
      );
      expect(answer).toMatch(/^refused:.*exceeds the longest string.*the file itself is valid$/u);
      let streamedLines = 0;
      const streamed = await writeTextLines(bytes, () => {
        streamedLines += 1;
      });
      expect(streamed.ok).toBe(true);
      if (streamed.ok) {
        // format, location, scanner, file, authored, 500_000 symbols, end
        expect(streamed.value.lines).toBe(n + 6);
        expect(streamedLines).toBe(n + 6);
        expect(streamed.value.bytes).toBeGreaterThan(536_870_888);
      }
    },
    120_000
  );

  it(
    "the text's bound is counted as the text is written, so one long string named on many lines by a part of a symbol the first review did not use, a documentation reference's element, is refused and not written",
    async () => {
      // The first review's first finding by a different means: 7 KB naming one 32 KiB string 20,000 times as an element.
      const element = "e".repeat(32 * 1024);
      const bytes = await bytesOf({ head: smallHead, files: [file("a", { symbols: Array.from({ length: 20_000 }, (_, i) => ({ ...emptySymbol, name: `s${i}`, documentation: [{ name: "", element }] })) })] });
      const text = await timed(() => textOf(bytes));
      expect(text.value.ok ? "written" : text.value.reason).toMatch(/the file itself is valid/u);
      expect(text.ms).toBeLessThan(10_000);
    },
    60_000
  );

  it(
    "the text of a file of 300,000 lines, each an entry, is written or refused and never thrown",
    async () => {
      // The first review's second finding (a spread call of one argument a line) by a different means: entries, not
      // symbols, and lines enough that a spread of them would pass the platform's limit on arguments.
      const bytes = await bytesOf({ head: smallHead, files: [file("a", { entries: Array.from({ length: 300_000 }, () => ({ reason: "tooling" as const })) })] });
      const answer = await textOf(bytes).then(
        (r) => (r.ok ? "a text" : `refused: ${r.reason}`),
        (error: unknown) => `threw ${String(error)}`
      );
      expect(answer).not.toMatch(/^threw/u);
    },
    60_000
  );

  it(
    "a file refused by its first section of records costs little more than the quick open, however many sections follow it",
    async () => {
      // The first review's fourth finding by a different means: every header and hash right, and the first records
      // section holds a string number past the next new one, before 156 sections of records that are each whole and
      // inflate to 31 MB, four times the reader's window of 8 MiB.
      const paths = Array.from({ length: 40_000 }, (_, i) => `f${String(i).padStart(6, "0")}`);
      const valid = await writtenFrames({ head: smallHead, files: paths.map((p, i) => file(p, { authored: i.toString(36).padStart(4, "-").repeat(200) })) });
      const records = valid.findIndex((f) => f.kind === 3);
      const bad = Buffer.from(valid[records].raw);
      bad[0] = 0x7f;
      const bytes = paddedFrames(valid.map((f, i) => (i === records ? { ...f, raw: bad } : f)));
      const quick = await timed(() => openScan(bytes));
      const whole = await timed(() => readScan(bytes));
      expect(quick.value.ok).toBe(true);
      expect(whole.value.ok ? "read" : whole.value.reason).toMatch(/a string numbered/u);
      expect(whole.ms, `quick open in ${quick.ms.toFixed(0)} ms, the whole read refused in ${whole.ms.toFixed(0)} ms`).toBeLessThan(10 * quick.ms + 500);
    },
    120_000
  );

  it(
    "what a read holds stays within the first review's bound on files made of many small things the reader must keep: 100,000 files in one folder, each with a wire",
    async () => {
      // The first review's fifth finding by a different means: not one file's decoded facts, which the rebuilt reader no
      // longer keeps, but what the walk keeps for every file (its path, its string, its wires both ways, its place in
      // the index). Measured at 13 to 20 bytes held for each byte inflated, 61 to 67 for each byte of the file.
      setFlagsFromString("--expose-gc");
      const gc = runInNewContext("gc") as () => void;
      const used = (): number => {
        const m = process.memoryUsage();
        return m.heapUsed + m.arrayBuffers + m.external;
      };
      const n = 100_000;
      const paths = Array.from({ length: n }, (_, i) => i.toString(36).padStart(4, "0")).sort();
      const bytes = await bytesOf({ head: smallHead, files: paths.map((p, i) => file(p, { dependencies: [{ label: "x", to: paths[(i + 1) % n], qualifiers: [] }] })) });
      gc();
      const before = used();
      const read = await readScan(bytes);
      gc();
      const held = used() - before;
      expect(read.ok && read.value.files.length).toBe(n);
      expect(held, `a file of ${bytes.length} bytes`).toBeLessThanOrEqual(48 * 1024 * 1024 + 64 * bytes.length);
    },
    120_000
  );
});

describe("review 2: one file, one map (sections 3.2, 4.3 and 5)", () => {
  it(
    "direct canonical target paths never run case-folding scheme regexes: `ſ:/x` (U+017F) and `K:/y` (U+212A, the Kelvin sign) match their scanned files identically in every reader",
    async () => {
      const scan: Scan = { head: smallHead, files: sorted([documenting("a", ["\u017f:/x", "\u212a:/y"]), file("\u017f:/x"), file("\u212a:/y")]) };
      const graph = graphOf(await scanOf(await bytesOf(scan)));
      expect(graph.files["\u017f:/x"].documentedBy).toEqual(["a"]);
      expect(graph.files["\u212a:/y"].documentedBy).toEqual(["a"]);
    }
  );

  it("...and the wires for a direct target `ſ:/x` match every reader without regex case-folding drift", async () => {
    const scan: Scan = { head: smallHead, files: sorted([file("a", { dependencies: [{ label: "s", to: "\u017f:/x", qualifiers: [] }] }), file("\u017f:/x")]) };
    const written = await bytesOf(scan);
    const frames = framesOf(written);
    const wires = frames.findIndex((f) => f.kind === 5);
    expect([...frames[wires].raw]).toEqual([1, 1, 0]);
    const read = await readScan(written);
    expect(read.ok ? "read" : read.reason).toBe("read");
  });

  it(
    "two correct readers give one map with zero Unicode case-mapping dependence: Garay capital extension `.𐵐` (U+10D50) matches targets by exact bytes and docLinkOf preserves exact extension bytes without case folding",
    async () => {
      const location = { root: "", baseLayer: "d", extension: ".\u{10d50}" };
      expect("\u{10d50}".toLowerCase()).toBe("\u{10d70}");
      // Exact target "y" lands on "y" and derives exact extension bytes; a distinct unscanned path "y.𐵰" does not fold to "y".
      const scan: Scan = {
        head: { location, scanner: "s", leftOut: [] },
        files: sorted([documenting("x", ["y", "y.\u{10d70}"]), file("y")])
      };
      const graph = graphOf(await scanOf(await bytesOf(scan)));
      expect(graph.files.x.documentation).toEqual([{ label: "r0", link: "./y.\u{10d50}", to: "y", from: "s" }]);
      expect(graph.files.y.documentedBy).toEqual(["x"]);
      expect(docLinkOf(location, "x", "y")).toBe("./y.\u{10d50}");
    }
  );

  it("direct target paths and deterministic docLinkOf handle spaces, percent signs, Unicode, sibling folders, anchors and unscanned targets without loss", async () => {
    const r = ".mdmd/layer-4";
    const cases: [string, string | undefined, string, string | undefined, string | undefined][] = [
      ["lib/a b.ts", undefined, "./a%20b.ts.mdmd.md", "lib/a b.ts", undefined],
      ["lib/b%41.ts", undefined, "./b%2541.ts.mdmd.md", "lib/b%41.ts", undefined],
      ["lib/bA.ts", "y", "./bA.ts.mdmd.md#y", "lib/bA.ts", "y"],
      ["lib/\u00e9.ts", undefined, "./\u00e9.ts.mdmd.md", "lib/\u00e9.ts", undefined],
      ["other/c.ts", undefined, "../other/c.ts.mdmd.md", "other/c.ts", undefined],
      ["lib/a.ts", "%41", "./a.ts.mdmd.md#%41", "lib/a.ts", "%41"],
      ["lib/not-scanned.ts", "sym", "./not-scanned.ts.mdmd.md#sym", undefined, undefined]
    ];
    const scan: Scan = {
      head,
      files: sorted([
        file("lib/a b.ts"),
        file("lib/a.ts", { dependencies: cases.map(([to, toSymbol], i) => ({ label: `d${i}`, to, ...(toSymbol !== undefined ? { toSymbol } : {}), qualifiers: [] })) }),
        file("lib/b%41.ts"),
        file("lib/bA.ts"),
        file("lib/\u00e9.ts"),
        file("other/c.ts")
      ])
    };
    const graph = graphOf(await scanOf(await bytesOf(scan)));
    expect(graph.files["lib/a.ts"].docPath).toBe(`${r}/lib/a.ts.mdmd.md`);
    expect(graph.files["lib/a.ts"].edges.map((e) => [e.link, e.to, e.toSymbol])).toEqual(cases.map(([, , link, to, toSymbol]) => [link, to, toSymbol]));
  });

  it("a text read back into bytes and written again is the same text, for mutants of a text that the text form accepts", async () => {
    // The first review found the text parser and the graph never fuzzed. Every accepted mutant of a text must be the one
    // text of its facts: written into bytes and back, it is the same text.
    const base = textOfScan(everyFact());
    const next = random(20261203);
    const pieces = ["", " ", ",", "\"", "\\", "\\u0041", "0", "4.0", "null", "[]", "{}", "\n", "\r", "#", "%41", "\u202e", "\u017f", "\u0000"];
    let accepted = 0;
    for (let i = 0; i < 400; i += 1) {
      const at = Math.floor(next() * base.length);
      const cut = Math.floor(next() * 3);
      const variant = base.slice(0, at) + pieces[Math.floor(next() * pieces.length)] + base.slice(at + cut);
      const read = scanOfText(variant);
      if (!read.ok) continue;
      accepted += 1;
      const bytes = await bytesOf(read.value);
      const again = await textOf(bytes);
      expect(again.ok && again.value).toBe(variant);
      expect(() => graphOf(read.value)).not.toThrow();
    }
    expect(accepted).toBeGreaterThan(0);
  });
});

describe("review 2: refusals (section 6)", () => {
  it(
    "the quick open, a file asked of it, and the graph of what is read answer every mutant with facts or a refusal: the parts the package's fuzzer never calls",
    async () => {
      const { mutant } = (await import(new URL("./fuzz/mutants.mjs", import.meta.url).href)) as { mutant: (base: Uint8Array, seed: number, bomb: Uint8Array) => { kind: string; bytes: Uint8Array } };
      const bases = [await bytesOf(everyFact()), await bytesOf(seededScan(3, 300)), await bytesOf(seededScan(4, 600))];
      const shaped = (r: unknown): boolean => {
        const x = r as { ok?: unknown; value?: unknown; reason?: unknown } | null;
        return x !== null && typeof x === "object" && ((x.ok === true && "value" in x) || (x.ok === false && typeof x.reason === "string" && x.reason.length > 0));
      };
      const bad: string[] = [];
      let graphs = 0;
      for (let seed = 0; seed < 600; seed += 1) {
        if (seed % 8 === 3) continue;
        const { kind, bytes } = mutant(bases[Math.floor(seed / 8) % bases.length], seed, new Uint8Array(0));
        try {
          const opened = await openScan(bytes);
          if (!shaped(opened)) bad.push(`${seed} ${kind}: the quick open's answer is not facts or a refusal`);
          if (opened.ok) {
            for (const i of [0, opened.value.paths.length - 1, opened.value.paths.length, -1, 0.5]) {
              if (!shaped(await opened.value.file(i))) bad.push(`${seed} ${kind}: file(${i}) is not facts or a refusal`);
            }
          }
          const read = await readScan(bytes);
          if (read.ok) {
            const graph = graphOf(read.value);
            graphs += 1;
            if (Object.keys(graph.files).length !== read.value.files.length) bad.push(`${seed} ${kind}: the graph has another number of files`);
          }
        } catch (error) {
          bad.push(`${seed} ${kind}: threw ${String(error)}`);
        }
      }
      expect(bad).toEqual([]);
      expect(graphs).toBeGreaterThan(0);
    },
    120_000
  );

  it("a text of any nesting, any line and any bytes is facts or a refusal", () => {
    const base = textOfScan({ head: smallHead, files: [file("a")] });
    const deep = `${"[".repeat(1_000_000)}${"]".repeat(1_000_000)}`;
    for (const variant of [base.replace('[null,"end",1]', `["a","symbol",${deep}]\n[null,"end",1]`), base.replace('[null,"end",1]', `["a","symbol",{"name":${deep}}]\n[null,"end",1]`), "\n", "", "\n\n", `${base}\n`, base.replace("\n", " "), new TextDecoder().decode(new Uint8Array([0xef, 0xbb, 0xbf])) + base]) {
      let answer: string;
      try {
        const r = scanOfText(variant);
        answer = r.ok ? "facts" : "refused";
      } catch (error) {
        answer = `threw ${String(error)}`;
      }
      expect(answer).not.toMatch(/^threw/u);
    }
  });
});

describe("review 2: one set of facts, one text (section 8)", () => {
  // The first review's sixth finding (the end line read by its value) by a different means: the head's lines.
  const text = textOfScan({ head: { ...head, leftOut: [{ reason: "r", count: 2, detail: "d" }] }, files: [file("a")] });
  for (const [from, to] of [
    ['[null,"location",".mdmd","layer-4",".mdmd.md"]', '[null, "location",".mdmd","layer-4",".mdmd.md"]'],
    ['[null,"location",".mdmd","layer-4",".mdmd.md"]', '[null,"location",".mdmd","layer\\u002d4",".mdmd.md"]'],
    ['[null,"scanner","review 2"]', '[null,"scanner","review 2"] '],
    ['[null,"left-out","r",2,"d"]', '[null,"left-out","r",2.0,"d"]'],
    ['[null,"left-out","r",2,"d"]', '[null,"left-out","r",2e0,"d"]'],
    ['[null,"format","fact-pack",2]', '[null,"format","fact-pack",2.0]'],
    ['["a","file",4,null,null]', '["a","file",4,null,null,null]']
  ] as const) {
    it(`refuses the line ${JSON.stringify(to)}`, () => {
      const variant = text.replace(from, to);
      expect(variant).not.toBe(text);
      expect(scanOfText(variant).ok).toBe(false);
    });
  }

  // Mended on 2026-12-03: section 8's list now names the head, and `checkSections` sizes it.
  it(
    "a valid text is exactly the text of some valid file: a head past 64 MiB (one left-out detail of 64 MiB) is refused as text, as no file holds it",
    async () => {
      // The first review's eighth finding by a different means, and the blind Python reader's question 7.
      const text = textOfScan({ head: { ...smallHead, leftOut: [{ reason: "r", count: 1, detail: "d".repeat(64 * 1024 * 1024) }] }, files: [file("a")] });
      const asText = scanOfText(text).ok;
      const asBytes = (await bytesOfText(text)).ok;
      expect(asBytes).toBe(false);
      expect(asText).toBe(asBytes);
    },
    120_000
  );

  it("two texts of one set of facts cannot both be read: the text read back, written to bytes and read again, is itself", async () => {
    const t = textOfScan(everyFact());
    const read = scanOfText(t);
    expect(read.ok).toBe(true);
    const again = await textOf(await bytesOf(read.ok ? read.value : everyFact()));
    expect(again.ok && again.value).toBe(t);
    expect((await bytesOfText(t)).ok).toBe(true);
  });
});

describe("review 2: every string is untrusted (sections 2.4, 4.1 and 9)", () => {
  it(
    "no document path lands on a scanned file: writer, reader, quick open, and text form all refuse collisions in either path order",
    async () => {
      const cases: Array<{ location: ScanHead["location"]; files: string[]; docPath: string }> = [
        { location: { root: "src", baseLayer: "", extension: "" }, files: ["a.ts", "src/a.ts"], docPath: "src/a.ts" },
        { location: { root: "a", baseLayer: "", extension: "" }, files: ["a/z.ts", "z.ts"], docPath: "a/z.ts" },
        { location: { root: "", baseLayer: "", extension: ".md" }, files: ["a.ts", "a.ts.md"], docPath: "a.ts.md" }
      ];
      for (const { location, files: paths, docPath } of cases) {
        const collisionHead: ScanHead = { location, scanner: "s", leftOut: [] };
        const scanFiles = paths.map((p) => file(p));
        expect(docPathOf(location, paths.find((p) => p !== docPath)!)).toBe(docPath);
        // writeScan & createWriter.add
        expect((await writeScan({ head: collisionHead, files: scanFiles })).ok, docPath).toBe(false);
        const writer = createWriter(collisionHead);
        await writer.add(scanFiles[0]);
        await expect(writer.add(scanFiles[1])).rejects.toThrow(/collides with a scanned file/u);
        // scanOfText
        expect(scanOfText(textOfScan({ head: collisionHead, files: scanFiles })).ok, docPath).toBe(false);
        // Crafted binary with colliding head location: both openScan and readScan refuse
        const valid = await bytesOf({ head, files: scanFiles });
        const frames = framesOf(valid);
        const encodeStr = (s: string): Buffer => {
          const b = Buffer.from(s, "utf8");
          return Buffer.concat([Buffer.from([b.length]), b]);
        };
        const craftedHead = Buffer.concat([Buffer.from([2]), encodeStr(location.root), encodeStr(location.baseLayer), encodeStr(location.extension), encodeStr("s"), Buffer.from([0])]);
        const crafted = framed(frames.map((f, i) => (i === 0 ? { ...f, raw: craftedHead } : f)));
        const opened = await openScan(crafted);
        expect(opened.ok ? "opened" : opened.reason, `openScan ${docPath}`).toMatch(/collides with a scanned file/u);
        const read = await readScan(crafted);
        expect(read.ok ? "read" : read.reason, `readScan ${docPath}`).toMatch(/collides with a scanned file/u);
      }
    }
  );

  it(
    "a stored link names no URI scheme and no other host, as a browser's URL parser reads it: leading/trailing spaces, controls, DEL and backslashes are refused across all link fields",
    async () => {
      // The independent oracle is the WHATWG URL parser (Node's URL), against a base of the holding file's document.
      const base = "https://docs.example/.mdmd/layer-4/a.mdmd.md";
      const attacks = [
        " javascript:alert(1)",
        "java\tscript:alert(1)",
        "jav\nascript:alert(1)",
        "jav\rascript:alert(1)",
        "\u0001javascript:alert(1)",
        " //evil.example/x",
        "\t//evil.example/x",
        " https://evil.example/x",
        "/\\evil.example/x",
        "a\\b",
        "a\u007fb",
        "a.md "
      ];
      const carriers: Array<[string, (link: string) => StoredFile]> = [
        ["citedBy", (link) => file("a", { citedBy: [{ label: "x", link }] })],
        ["entry.symbol", (link) => file("a", { entries: [{ reason: "program", symbol: { name: "main", link } }] })],
        ["entry.declarer", (link) => file("a", { entries: [{ reason: "module", declarer: { label: "pkg", link } }] })],
        ["reExports", (link) => file("a", { reExports: [{ name: "X", from: { label: "b", link }, flags: [] }] })],
        ["symbol.source", (link) => file("a", { symbols: [{ ...emptySymbol, name: "S", kind: "fn", source: { path: link, line: 1 } }] })]
      ];
      const named: string[] = [];
      for (const [carrier, makeFile] of carriers) {
        for (const link of attacks) {
          const stored = await writeScan({ head, files: [makeFile(link)] });
          const url = new URL(link, base);
          if (stored.ok) named.push(`${carrier}: ${JSON.stringify(link)} was stored (resolves to ${url.protocol}//${url.host})`);
        }
      }
      expect(named).toEqual([]);
    }
  );

  it("a link or target path naming a scheme or a place outside the folder is refused, and percent-encoded paths are literal names", async () => {
    for (const link of ["HTTPS://x", "JavaScript:x", "x+y-z.w:q", "z:", "\\\\server\\share", "/etc/passwd", "a\u2069b"]) {
      expect((await writeScan({ head, files: [file("a", { citedBy: [{ label: "x", link }] })] })).ok, JSON.stringify(link)).toBe(false);
    }
    for (const badPath of ["file:///etc/passwd", "C:/x", "\\\\server\\share", "/etc/passwd", "../escape", "a\u2069b"]) {
      expect((await writeScan({ head, files: [file("a", { dependencies: [{ label: "x", to: badPath, qualifiers: [] }] })] })).ok, JSON.stringify(badPath)).toBe(false);
    }
    // A literal path containing "%68" is never percent-decoded and does not match an unrelated file.
    const scan = await scanOf(await bytesOf({ head: smallHead, files: [file("a", { dependencies: [{ label: "x", to: "%68ttps/a", qualifiers: [] }] })] }));
    expect(graphOf(scan).files.a.edges[0].to).toBeUndefined();
    expect(graphOf(scan).files.a.edges[0].link).toBe("./%2568ttps/a.md");
  });

  it("a file named for a member every plain object has is a file like any other in the whole graph", async () => {
    // The first review's seventh finding by different names.
    const names = ["__defineGetter__", "constructor", "hasOwnProperty", "toString", "valueOf"];
    const scan: Scan = { head: smallHead, files: sorted(names.map((n, i) => file(n, { dependencies: [{ label: "x", to: names[(i + 1) % names.length], qualifiers: [] }] }))) };
    const graph = graphOf(await scanOf(await bytesOf(scan)));
    expect(Object.keys(graph.files)).toEqual([...names].sort());
    expect(graph.files.toString.inbound).toEqual(["hasOwnProperty"]);
    expect((graph.files as Record<string, unknown>).isPrototypeOf).toBeUndefined();
  });
});

describe("review 2: writing (section 7.1)", () => {
  it(
    "a fact the layout cannot hold is refused when its file is added, and a refused file leaves the writer as it was: strings or records past 64 MiB are refused at add() with full rollback",
    async () => {
      // 1. Single file whose strings exceed MAX_SECTION
      const writer = createWriter(smallHead);
      const added = await writer.add(file("a", { authored: "x".repeat(MAX_SECTION + 1) })).then(
        () => "taken",
        (error: unknown) => `refused: ${String(error)}`
      );
      await writer.add(file("b"));
      const finished = await writer.finish().then(
        async (bytes) => ((await readScan(bytes)).ok ? "finished" : "invalid"),
        (error: unknown) => `refused: ${String(error)}`
      );
      expect([added, finished]).toEqual([expect.stringMatching(/^refused/u), "finished"]);

      // 2. Multi-file chunk whose cumulative strings exceed MAX_SECTION: first file kept, second refused & rolled back, third succeeds
      const multi = createWriter(smallHead);
      await multi.add(file("a", { authored: "a".repeat(40 * 1024 * 1024) }));
      await expect(multi.add(file("b", { authored: "b".repeat(30 * 1024 * 1024) }))).rejects.toThrow(/section of strings/u);
      await multi.add(file("c", { authored: "small" }));
      expect(multi.files()).toBe(2);
      // Finish will fail inflationBound on 40 MiB of 'a's, so verify rollback directly via the emitted frames or smaller test;
      // use a second writer with incompressible-looking or verify add rollback with a separate records-overflow check:
      // 3. Oversized records section (single file > 64 MiB and multi-file chunk > 64 MiB) refused at add() with rollback
      const qualifiers = Array.from({ length: 700 }, () => "q");
      const dep = { label: "x", qualifiers };
      const recWriter = createWriter(smallHead);
      await expect(recWriter.add(file("a", { dependencies: Array.from({ length: 100_000 }, () => dep) }))).rejects.toThrow(/section of records/u);
      await recWriter.add(file("b", { authored: "ok" }));
      const recBytes = await recWriter.finish();
      const recRead = await readScan(recBytes);
      expect(recRead.ok && recRead.value.files.map((f) => f.codePath)).toEqual(["b"]);

      const chunkRecWriter = createWriter(smallHead);
      await chunkRecWriter.add(file("a", { dependencies: Array.from({ length: 50_000 }, () => dep) }));
      await expect(chunkRecWriter.add(file("b", { dependencies: Array.from({ length: 50_000 }, () => dep) }))).rejects.toThrow(/section of records/u);
      await chunkRecWriter.add(file("c", { authored: "still intact" }));
      expect(chunkRecWriter.files()).toBe(2);
    },
    120_000
  );
});
