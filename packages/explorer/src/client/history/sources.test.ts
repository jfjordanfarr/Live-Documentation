import { describe, expect, it } from "vitest";

import { DEFAULT_LIVE_DOCUMENTATION_CONFIG } from "@live-documentation/engine/config/liveDocumentationConfig";
import { packInputOfSequence, SequenceBuilder, timelineOfReader } from "@live-documentation/engine/live-docs/history/sequence";
import { edgeKey, type Shape } from "@live-documentation/engine/live-docs/history/shape";
import { followPath, ticksFor } from "@live-documentation/engine/live-docs/history/ticks";
import {
  HISTORY_CHUNK_STEPS,
  memoryByteRangeSource,
  openHistoryPack,
  writeHistoryPack
} from "@live-documentation/stored-form/history";

import { ExplorerRefusal } from "../errors";
import { HistoryCursor } from "./cursor";
import { directoryHandleHistorySource, httpRangeByteRangeSource } from "./sources";
import { stepSummary } from "./step-summary";

function buildMultiChunkPack(totalSteps: number): Promise<Uint8Array> {
  const head = {
    lens: {
      key: "multi-chunk-test",
      generator: { version: "1.0.0", code: "abc", commit: "c0", modified: null },
      configuration: DEFAULT_LIVE_DOCUMENTATION_CONFIG
    },
    source: {
      system: "git" as const,
      root: ".",
      branch: "main",
      head: `c${String(totalSteps).padStart(4, "0")}`,
      shallow: false,
      knowledgeBegins: "c0000",
      sampling: { rule: "every-commit" as const },
      authors: false
    }
  };
  const makeCommit = (i: number) => ({
    id: `c${String(i).padStart(4, "0")}`,
    parents: i === 0 ? [] : [`c${String(i - 1).padStart(4, "0")}`],
    date: `2026-01-${String((i % 28) + 1).padStart(2, "0")}T12:00:00Z`,
    subject: `Step ${i}`
  });
  const shapeAtStep = (i: number): Shape => {
    const file = i < 300 ? "src/old.ts" : "src/new.ts";
    return {
      files: new Map([
        [file, { archetype: "implementation", symbols: 1 + (i === HISTORY_CHUNK_STEPS ? 3 : 0), entry: true, fileBytes: 1000 + i * 50 }],
        ["tests/app.test.ts", { archetype: "test", symbols: 0, entry: false, fileBytes: 400 }]
      ]),
      edges: new Map([[edgeKey("tests/app.test.ts", file), 1]]),
      docLinks: new Set()
    };
  };
  const builder = new SequenceBuilder(head, makeCommit(0), shapeAtStep(0));
  for (let i = 1; i <= totalSteps; i += 1) {
    const renamed: Array<[string, string]> = i === 300 ? [["src/old.ts", "src/new.ts"]] : [];
    const modified = i === 300 ? [] : [i < 300 ? "src/old.ts" : "src/new.ts"];
    builder.add(makeCommit(i), shapeAtStep(i), { renamed, modified });
  }
  const sequence = builder.finish();
  return writeHistoryPack(packInputOfSequence(sequence)).then((res) => {
    if (!res.ok) throw new Error(res.reason);
    return res.value;
  });
}

describe("httpRangeByteRangeSource", () => {
  it("reads chunks over 206 Partial Content with header prefix caching and zero full-file fetch", async () => {
    const bytes = await buildMultiChunkPack(10);
    const requests: Array<{ range: string | null }> = [];
    const mockFetch: typeof fetch = (input, init) => {
      void input;
      const headers = new Headers(init?.headers);
      const range = headers.get("range");
      requests.push({ range });
      if (range) {
        const match = /^bytes=(\d+)-(\d+)$/u.exec(range);
        if (match) {
          const start = Number(match[1]);
          const end = Math.min(Number(match[2]), bytes.byteLength - 1);
          const slice = bytes.slice(start, end + 1);
          return Promise.resolve(new Response(slice, {
            status: 206,
            headers: { "Content-Range": `bytes ${start}-${end}/${bytes.byteLength}` }
          }));
        }
      }
      return Promise.resolve(new Response(bytes.slice(), { status: 200 }));
    };

    const source = httpRangeByteRangeSource(new URL("https://example.test/explorer-history.fpk"), {
      fetch: mockFetch,
      origin: "https://example.test"
    });
    const opened = await openHistoryPack(source);
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    // First probe was bytes=0-11, cached for the header read (no duplicate 0-11 fetch!).
    expect(requests.filter(r => r.range === "bytes=0-11")).toHaveLength(1);
    expect(opened.value.stats().shapeChunksLoaded).toBe(0);
    expect(opened.value.stats().rowsChunksLoaded).toBe(0);
    expect(opened.value.stats().wordsPartsLoaded).toBe(0);
    await opened.value.ensureShapeChunk(10);
    expect((await opened.value.shapeAt(10)).files.get("src/old.ts")?.fileBytes).toBe(1500);
  });

  it("falls back cleanly to one buffered 200 OK response when a server ignores Range", async () => {
    const bytes = await buildMultiChunkPack(5);
    let fetchCount = 0;
    const mockFetch: typeof fetch = () => {
      fetchCount += 1;
      return Promise.resolve(new Response(bytes.slice(), { status: 200 }));
    };
    const source = httpRangeByteRangeSource(new URL("https://example.test/explorer-history.fpk"), {
      fetch: mockFetch,
      origin: "https://example.test"
    });
    const opened = await openHistoryPack(source);
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    await opened.value.ensureShapeChunk(5);
    expect(opened.value.loadedShapeAt(5).files.get("src/old.ts")?.fileBytes).toBe(1250);
    expect(fetchCount).toBe(1);
  });

  it("refuses cross-origin URLs immediately before any fetch", () => {
    expect(() =>
      httpRangeByteRangeSource(new URL("https://evil.example/history.fpk"), {
        origin: "https://example.test",
        fetch: () => Promise.reject(new Error("must not fetch"))
      })
    ).toThrow(ExplorerRefusal);
  });
});

describe("directoryHandleHistorySource", () => {
  it("opens history.fpk via File.slice and returns null on NotFoundError", async () => {
    const bytes = await buildMultiChunkPack(3);
    const present = await directoryHandleHistorySource({
      getFileHandle: () => Promise.resolve({ getFile: () => Promise.resolve(new Blob([bytes.slice()])) })
    });
    expect(present).not.toBeNull();
    const opened = await openHistoryPack(present!);
    expect(opened.ok).toBe(true);

    const missing = await directoryHandleHistorySource({
      getFileHandle: () => {
        const err = new Error("missing");
        err.name = "NotFoundError";
        return Promise.reject(err);
      }
    });
    expect(missing).toBeNull();
  });
});

describe("multi-chunk (>256 steps) lazy HistoryPackReader + HistoryCursor + stepSummary + ticksFor", () => {
  it("loads only 1 SHAPE_CHUNK on open at HEAD, handles boundary step 256, and follows renames across 3 chunks", async () => {
    const bytes = await buildMultiChunkPack(600);
    const opened = await openHistoryPack(memoryByteRangeSource(bytes));
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    const reader = opened.value;
    expect(reader.index.shapeChunks.length).toBe(3);

    // Open at HEAD (step 600): only chunk 2 loaded, 0 rows chunks, 0 words parts!
    await reader.ensureShapeChunk(600);
    expect(reader.stats().shapeChunksLoaded).toBe(1);
    expect(reader.stats().rowsChunksLoaded).toBe(0);
    expect(reader.stats().wordsPartsLoaded).toBe(0);

    // Ensure all shape chunks for full cross-chunk boundary check (still 0 rows/words!).
    await reader.ensureAllShapeChunks();
    expect(reader.stats().shapeChunksLoaded).toBe(3);
    expect(reader.stats().rowsChunksLoaded).toBe(0);
    expect(reader.stats().wordsPartsLoaded).toBe(0);

    const timeline = timelineOfReader(reader);
    const cursor = new HistoryCursor(timeline, 600);
    const renames = cursor.moveTo(HISTORY_CHUNK_STEPS);
    expect(renames.files.get("src/new.ts")).toBe("src/old.ts");

    // Step 256 sits on the exact chunk boundary (chunk 1 start; before = step 255 in chunk 0).
    const summary256 = stepSummary(timeline, HISTORY_CHUNK_STEPS, cursor.shape, (p) => p === "src/new.ts");
    expect(summary256.step).toBe(HISTORY_CHUNK_STEPS);
    expect(summary256.resized).toHaveLength(1);
    expect(summary256.resized[0].before).toBe(1);
    expect(summary256.resized[0].after).toBe(4);
    expect(summary256.resized[0].file.today).toEqual({ kind: "today", path: "src/new.ts" });

    // Cross-chunk followPath & ticksFor across the step-300 rename
    expect(followPath(timeline, "src/new.ts", 600, 0)).toEqual({ path: "src/old.ts", step: 0 });
    const ticks = ticksFor(timeline, { files: ["src/new.ts"], directories: [] }, 600);
    // Step 256 (resized up), step 257 (resized back down), step 300 (renamed) are major ticks; byte-only edits are minor!
    expect(ticks.major).toEqual([256, 257, 300]);
    expect(ticks.minor.length).toBe(597);
  });
});
