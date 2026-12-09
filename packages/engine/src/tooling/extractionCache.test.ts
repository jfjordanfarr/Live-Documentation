import * as crypto from "node:crypto";
import { describe, expect, it, vi } from "vitest";

import { markProcess, processMarkCount } from "../live-docs/processMark";
import {
  EXTRACTION_CACHE_FORMAT_VERSION,
  RACY_MTIME_WINDOW_MS,
  RunExtractionCache,
  sha256Hex,
  type FactCodec,
  type SerializedExtractionCache
} from "./extractionCache";
import { type FileHost, workspaceReads } from "./workspaceFiles";

interface VirtualFile {
  bytes: Uint8Array;
  mtimeMs: number;
}

function createHarness(initialFiles: Record<string, { text: string; mtimeMs: number }>) {
  const files = new Map<string, VirtualFile>();
  for (const [absPath, info] of Object.entries(initialFiles)) {
    files.set(absPath, { bytes: Buffer.from(info.text, "utf8"), mtimeMs: info.mtimeMs });
  }

  let readCalls = 0;
  let headCalls = 0;
  let statCalls = 0;

  const host: FileHost = {
    async read(absolutePath: string): Promise<Uint8Array> {
      readCalls += 1;
      const entry = files.get(absolutePath);
      if (!entry) throw Object.assign(new Error(`ENOENT: ${absolutePath}`), { code: "ENOENT" });
      return new Uint8Array(entry.bytes);
    },
    async head(absolutePath: string, bytes: number): Promise<Uint8Array> {
      headCalls += 1;
      const entry = files.get(absolutePath);
      if (!entry) throw Object.assign(new Error(`ENOENT: ${absolutePath}`), { code: "ENOENT" });
      return entry.bytes.subarray(0, bytes);
    },
    async size(absolutePath: string): Promise<number> {
      const entry = files.get(absolutePath);
      if (!entry) throw Object.assign(new Error(`ENOENT: ${absolutePath}`), { code: "ENOENT" });
      return entry.bytes.byteLength;
    },
    async stat(absolutePath: string): Promise<{ size: number; mtimeMs: number }> {
      statCalls += 1;
      const entry = files.get(absolutePath);
      if (!entry) throw Object.assign(new Error(`ENOENT: ${absolutePath}`), { code: "ENOENT" });
      return { size: entry.bytes.byteLength, mtimeMs: entry.mtimeMs };
    },
    async entries() {
      return { files: [], folders: [] };
    }
  };

  const makeReads = () =>
    workspaceReads(
      host,
      { bytes: 8000, isBinary: (head) => head.includes(0) },
      { hashBytes: sha256Hex }
    );

  return {
    files,
    host,
    makeReads,
    counts: () => ({ readCalls, headCalls, statCalls }),
    resetCounts: () => {
      readCalls = 0;
      headCalls = 0;
      statCalls = 0;
    },
    setFile(absolutePath: string, text: string, mtimeMs: number) {
      files.set(absolutePath, { bytes: Buffer.from(text, "utf8"), mtimeMs });
    }
  };
}

describe("sha256Hex", () => {
  it("matches standard NIST test vectors", () => {
    expect(sha256Hex(new Uint8Array())).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    );
    expect(sha256Hex(Buffer.from("abc", "utf8"))).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
    expect(
      sha256Hex(Buffer.from("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq", "utf8"))
    ).toBe("248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1");
    expect(sha256Hex(Buffer.alloc(1_000_000, "a"))).toBe(
      "cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0"
    );
  });

  it("matches node:crypto across block-boundary and large byte lengths", () => {
    for (const length of [0, 1, 55, 56, 57, 63, 64, 65, 119, 120, 127, 128, 129, 1024, 65_537]) {
      const bytes = new Uint8Array(length);
      for (let i = 0; i < length; i += 1) {
        bytes[i] = (i * 31 + 17) & 0xff;
      }
      const expected = crypto.createHash("sha256").update(bytes).digest("hex");
      expect(sha256Hex(bytes), `length=${length}`).toBe(expected);
    }
  });
});

describe("RunExtractionCache", () => {
  it("uses fast stat hits outside the 2-second racy-mtime window without reading file bytes", async () => {
    const abs = "/repo/src/a.ts";
    const harness = createHarness({ [abs]: { text: "export const x = 1;\n", mtimeMs: 5_000 } });

    const run1 = new RunExtractionCache({
      toolKey: "tool-v1",
      stat: harness.host.stat,
      reads: harness.makeReads(),
      runStartedAtMs: 10_000
    });
    const extract1 = vi.fn(async () => ({ symbols: ["x"] }));
    expect(await run1.getOrExtract("src/a.ts", abs, "ts", extract1)).toEqual({ symbols: ["x"] });
    expect(extract1).toHaveBeenCalledTimes(1);
    expect(run1.stats()).toEqual({ hits: 0, misses: 1, statHits: 0, hashHits: 0 });

    const serialized = JSON.parse(JSON.stringify(run1.serialize())) as SerializedExtractionCache;
    harness.resetCounts();

    const run2 = new RunExtractionCache({
      toolKey: "tool-v1",
      loaded: serialized,
      stat: harness.host.stat,
      reads: harness.makeReads(),
      runStartedAtMs: 20_000
    });
    const extract2 = vi.fn(async () => ({ symbols: ["should-not-run"] }));
    const meta = await run2.getMeta("src/a.ts", abs);
    const facts = await run2.getOrExtract("src/a.ts", abs, "ts", extract2);

    expect(meta).toEqual({ binary: false, fileBytes: 20, encoding: "utf-8" });
    expect(facts).toEqual({ symbols: ["x"] });
    expect(extract2).toHaveBeenCalledTimes(0);
    expect(harness.counts().readCalls).toBe(0);
    expect(harness.counts().statCalls).toBe(1);
    expect(run2.stats()).toEqual({ hits: 1, misses: 0, statHits: 1, hashHits: 0 });
  });

  it("enforces the 2-second racy-mtime guard and catches rapid same-size edits", async () => {
    const abs = "/repo/src/racy.ts";
    const savedAt = 10_000;
    const racyMtime = savedAt - RACY_MTIME_WINDOW_MS; // exact boundary must still verify content hash
    const harness = createHarness({ [abs]: { text: "export const alpha = 1;\n", mtimeMs: racyMtime } });

    const run1 = new RunExtractionCache({
      toolKey: "tool-v1",
      stat: harness.host.stat,
      reads: harness.makeReads(),
      runStartedAtMs: savedAt
    });
    expect(await run1.getOrExtract("src/racy.ts", abs, "ts", async () => ({ name: "alpha" }))).toEqual({ name: "alpha" });
    const serialized = JSON.parse(JSON.stringify(run1.serialize())) as SerializedExtractionCache;

    // Same byte length AND identical mtimeMs within racy window!
    harness.setFile(abs, "export const bravo = 1;\n", racyMtime);
    harness.resetCounts();

    const run2 = new RunExtractionCache({
      toolKey: "tool-v1",
      loaded: serialized,
      stat: harness.host.stat,
      reads: harness.makeReads(),
      runStartedAtMs: 10_500
    });
    const extract2 = vi.fn(async () => ({ name: "bravo" }));
    expect(await run2.getOrExtract("src/racy.ts", abs, "ts", extract2)).toEqual({ name: "bravo" });
    expect(extract2).toHaveBeenCalledTimes(1);
    expect(harness.counts().readCalls).toBe(1);
    expect(run2.stats()).toEqual({ hits: 0, misses: 1, statHits: 0, hashHits: 0 });
  });

  it("scores a content-hash cache hit on mtime-only touch and refreshes mtime for the next run", async () => {
    const abs = "/repo/src/touched.ts";
    const harness = createHarness({ [abs]: { text: "export const stable = true;\n", mtimeMs: 5_000 } });

    const run1 = new RunExtractionCache({
      toolKey: "tool-v1",
      stat: harness.host.stat,
      reads: harness.makeReads(),
      runStartedAtMs: 10_000
    });
    await run1.getOrExtract("src/touched.ts", abs, "ts", async () => ({ stable: true }));
    const saved1 = JSON.parse(JSON.stringify(run1.serialize())) as SerializedExtractionCache;

    // Advance mtime without changing bytes (simulates git checkout / touch).
    harness.setFile(abs, "export const stable = true;\n", 15_000);
    harness.resetCounts();

    const run2 = new RunExtractionCache({
      toolKey: "tool-v1",
      loaded: saved1,
      stat: harness.host.stat,
      reads: harness.makeReads(),
      runStartedAtMs: 20_000
    });
    const extract2 = vi.fn(async () => ({ stable: false }));
    expect(await run2.getOrExtract("src/touched.ts", abs, "ts", extract2)).toEqual({ stable: true });
    expect(extract2).toHaveBeenCalledTimes(0);
    expect(harness.counts().readCalls).toBe(1);
    expect(run2.stats()).toEqual({ hits: 1, misses: 0, statHits: 0, hashHits: 1 });

    // Run 3 now hits fast stat with 0 file reads!
    const saved2 = JSON.parse(JSON.stringify(run2.serialize())) as SerializedExtractionCache;
    harness.resetCounts();
    const run3 = new RunExtractionCache({
      toolKey: "tool-v1",
      loaded: saved2,
      stat: harness.host.stat,
      reads: harness.makeReads(),
      runStartedAtMs: 25_000
    });
    const extract3 = vi.fn(async () => ({ stable: false }));
    expect(await run3.getOrExtract("src/touched.ts", abs, "ts", extract3)).toEqual({ stable: true });
    expect(extract3).toHaveBeenCalledTimes(0);
    expect(harness.counts().readCalls).toBe(0);
    expect(run3.stats()).toEqual({ hits: 1, misses: 0, statHits: 1, hashHits: 0 });
  });

  it("invalidates all entries on toolKey or formatVersion mismatch", async () => {
    const abs = "/repo/src/a.ts";
    const harness = createHarness({ [abs]: { text: "export const a = 1;\n", mtimeMs: 1_000 } });

    const run1 = new RunExtractionCache({
      toolKey: "tool-v1",
      stat: harness.host.stat,
      reads: harness.makeReads(),
      runStartedAtMs: 10_000
    });
    await run1.getOrExtract("src/a.ts", abs, "ts", async () => ({ v: 1 }));
    const saved = run1.serialize();

    const mismatchKey = new RunExtractionCache({
      toolKey: "tool-v2",
      loaded: saved,
      stat: harness.host.stat,
      reads: harness.makeReads(),
      runStartedAtMs: 20_000
    });
    const extractKey = vi.fn(async () => ({ v: 2 }));
    expect(await mismatchKey.getOrExtract("src/a.ts", abs, "ts", extractKey)).toEqual({ v: 2 });
    expect(extractKey).toHaveBeenCalledTimes(1);

    const mismatchVersion = new RunExtractionCache({
      toolKey: "tool-v1",
      loaded: { ...saved, formatVersion: (EXTRACTION_CACHE_FORMAT_VERSION + 1) as typeof EXTRACTION_CACHE_FORMAT_VERSION },
      stat: harness.host.stat,
      reads: harness.makeReads(),
      runStartedAtMs: 20_000
    });
    const extractVer = vi.fn(async () => ({ v: 3 }));
    expect(await mismatchVersion.getOrExtract("src/a.ts", abs, "ts", extractVer)).toEqual({ v: 3 });
    expect(extractVer).toHaveBeenCalledTimes(1);
  });

  it("records and replays markProcess('deep') on cache hits without leaking onto non-deep entries", async () => {
    const deepAbs = "/repo/src/deep.ts";
    const shallowAbs = "/repo/src/shallow.ts";
    const harness = createHarness({
      [deepAbs]: { text: "export const deep = true;\n", mtimeMs: 1_000 },
      [shallowAbs]: { text: "export const shallow = true;\n", mtimeMs: 1_000 }
    });

    const run1 = new RunExtractionCache({
      toolKey: "tool-v1",
      stat: harness.host.stat,
      reads: harness.makeReads(),
      runStartedAtMs: 10_000
    });
    await run1.getOrExtract("src/deep.ts", deepAbs, "ts", async () => {
      markProcess("deep");
      return { ok: true };
    });
    await run1.getOrExtract("src/shallow.ts", shallowAbs, "ts", async () => ({ ok: true }));

    const saved = JSON.parse(JSON.stringify(run1.serialize())) as SerializedExtractionCache;
    expect(saved.entries["src/deep.ts"].facts?.ts?.deep).toBe(true);
    expect(saved.entries["src/shallow.ts"].facts?.ts?.deep).toBeUndefined();

    const run2 = new RunExtractionCache({
      toolKey: "tool-v1",
      loaded: saved,
      stat: harness.host.stat,
      reads: harness.makeReads(),
      runStartedAtMs: 20_000
    });

    const beforeShallow = processMarkCount("deep");
    await run2.getOrExtract("src/shallow.ts", shallowAbs, "ts", async () => {
      throw new Error("should hit cache");
    });
    expect(processMarkCount("deep")).toBe(beforeShallow);

    const beforeDeep = processMarkCount("deep");
    await run2.getOrExtract("src/deep.ts", deepAbs, "ts", async () => {
      throw new Error("should hit cache");
    });
    expect(processMarkCount("deep")).toBe(beforeDeep + 1);
  });

  it("never caches failed extractions and recovers cleanly from corrupt codec payloads", async () => {
    const abs = "/repo/src/flaky.py";
    const harness = createHarness({ [abs]: { text: "def f(): return 1\n", mtimeMs: 1_000 } });

    const run1 = new RunExtractionCache({
      toolKey: "tool-v1",
      stat: harness.host.stat,
      reads: harness.makeReads(),
      runStartedAtMs: 10_000
    });

    await expect(
      run1.getOrExtract("src/flaky.py", abs, "python", async () => {
        throw new Error("boom");
      })
    ).rejects.toThrow("boom");

    const codec: FactCodec<Set<string>> = {
      pack: (set) => Array.from(set),
      unpack: (raw) => {
        if (!Array.isArray(raw)) throw new Error("corrupt");
        return new Set(raw as string[]);
      }
    };

    const recovered = await run1.getOrExtract("src/flaky.py", abs, "python", async () => new Set(["f"]), codec);
    expect(recovered).toEqual(new Set(["f"]));

    // Corrupt the packed value on disk and verify run2 falls back to re-extract cleanly.
    const saved = JSON.parse(JSON.stringify(run1.serialize())) as SerializedExtractionCache;
    saved.entries["src/flaky.py"].facts!.python.value = { bad: true };

    const run2 = new RunExtractionCache({
      toolKey: "tool-v1",
      loaded: saved,
      stat: harness.host.stat,
      reads: harness.makeReads(),
      runStartedAtMs: 20_000
    });
    const reextract = vi.fn(async () => new Set(["f", "g"]));
    expect(await run2.getOrExtract("src/flaky.py", abs, "python", reextract, codec)).toEqual(new Set(["f", "g"]));
    expect(reextract).toHaveBeenCalledTimes(1);
  });

  it("prunes removed files and handles prototype-named paths safely", async () => {
    const protoPaths = [
      "src/constructor.ts",
      "src/__proto__.ts",
      "src/toString.ts",
      "src/deleted.ts"
    ];
    const initial: Record<string, { text: string; mtimeMs: number }> = {};
    for (const rel of protoPaths) {
      initial[`/repo/${rel}`] = { text: `export const file = "${rel}";\n`, mtimeMs: 1_000 };
    }
    const harness = createHarness(initial);

    const run1 = new RunExtractionCache({
      toolKey: "tool-v1",
      stat: harness.host.stat,
      reads: harness.makeReads(),
      runStartedAtMs: 10_000
    });
    for (const rel of protoPaths) {
      await run1.getOrExtract(rel, `/repo/${rel}`, "ts", async () => ({ rel }));
    }
    run1.prune(new Set(["src/constructor.ts", "src/__proto__.ts", "src/toString.ts"]));

    const serializedText = JSON.stringify(run1.serialize());
    const reloaded = JSON.parse(serializedText) as SerializedExtractionCache;
    expect(Object.keys(reloaded.entries).sort()).toEqual([
      "src/__proto__.ts",
      "src/constructor.ts",
      "src/toString.ts"
    ]);

    const run2 = new RunExtractionCache({
      toolKey: "tool-v1",
      loaded: reloaded,
      stat: harness.host.stat,
      reads: harness.makeReads(),
      runStartedAtMs: 20_000
    });
    for (const rel of ["src/constructor.ts", "src/__proto__.ts", "src/toString.ts"]) {
      const value = await run2.getOrExtract(rel, `/repo/${rel}`, "ts", async () => {
        throw new Error("should hit cache");
      });
      expect(value).toEqual({ rel });
    }
    expect(run2.stats()).toEqual({ hits: 3, misses: 0, statHits: 3, hashHits: 0 });
  });
});
