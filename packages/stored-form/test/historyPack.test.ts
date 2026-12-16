import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { deflateRawSync, inflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";

import {
  appendHistoryPack,
  base64ByteRangeSource,
  blobByteRangeSource,
  emptyPackFileRows,
  emptyPackRowsChange,
  emptyPackShapeChange,
  footerHashHex,
  HISTORY_FOOTER_BYTES,
  HISTORY_FOOTER_SIGNATURE,
  HISTORY_HEADER_BYTES,
  HISTORY_PACK_VERSION,
  HISTORY_SIGNATURE,
  MAX_HISTORY_CHUNK_STEPS,
  memoryByteRangeSource,
  openHistoryPack,
  packEdgeEnds,
  packEdgeKey,
  readHistoryPackFooter,
  windowHistoryPack,
  writeHistoryPack,
  type ByteRangeSource,
  type HistoryCommitInfo,
  type HistoryLensInfo,
  type HistoryPackInput,
  type HistoryPackStepInput,
  type HistorySourceInfo,
  type PackFileRows,
  type PackFileShape,
  type PackRows,
  type PackShape,
  type PackShapeChange,
  type PackWordsDirectory
} from "../src/historyPack.ts";
import { SIGNATURE as SCAN_SIGNATURE, writeScan } from "../src/storedForm.ts";

const LENS: HistoryLensInfo = {
  key: "deadbeef01234567",
  generator: { version: "1.0.0", code: "abc123", commit: "00000001", modified: null, unicode: "16.0" },
  configuration: { root: ".live-documentation", exclude: ["node_modules/**"], bundleExclude: [] }
};

const SOURCE: HistorySourceInfo = {
  system: "git",
  root: ".",
  branch: "main",
  head: "c_head",
  shallow: false,
  knowledgeBegins: "c0",
  sampling: { rule: "every-commit" },
  authors: true
};

function commit(i: number, authors = true): HistoryCommitInfo {
  return {
    id: `commit-${String(i).padStart(4, "0")}`,
    parents: i === 0 ? [] : [`commit-${String(i - 1).padStart(4, "0")}`],
    date: `2026-12-${String((i % 28) + 1).padStart(2, "0")}T12:00:00Z`,
    ...(authors ? { author: i % 2 === 0 ? "Ada" : "Grace" } : {}),
    subject: `Step ${i}: update module`
  };
}

function sampleInput(): HistoryPackInput {
  const baseShape: PackShape = {
    files: new Map<string, PackFileShape>([
      ["src/app/main.ts", { archetype: "implementation", symbols: 2, entry: true, fileBytes: 1200 }],
      ["src/core/util.ts", { archetype: "implementation", symbols: 1, entry: false, fileBytes: 420 }],
      ["tests/main.test.ts", { archetype: "test", symbols: 0, entry: false, fileBytes: 600 }]
    ]),
    edges: new Map<string, number>([
      [packEdgeKey("src/app/main.ts", "src/core/util.ts"), 2],
      [packEdgeKey("tests/main.test.ts", "src/app/main.ts"), 1]
    ]),
    docLinks: new Set<string>([packEdgeKey("src/app/main.ts", "docs/guide.md")])
  };

  const baseRows: PackRows = new Map<string, PackFileRows>([
    [
      "src/app/main.ts",
      {
        entries: [{ reason: "program", symbol: "main", command: "app", declarer: "package.json" }],
        symbols: [
          {
            name: "main (function)",
            slug: "main",
            kind: "function",
            flags: ["default"],
            references: [
              { role: "parameter", parameter: "opts", type: "Options", array: true, to: "src/core/util.ts", toSymbol: "options" },
              { role: "returns", type: "Result", promise: true }
            ],
            text: 1
          }
        ],
        dependencies: [
          { label: "../core/util", kind: "import", to: "src/core/util.ts", toSymbol: "helper" },
          { label: "external-pkg", kind: "import", typeOnly: true, basis: "contract", symbols: ["Foo", "Bar"] }
        ],
        reExports: [{ name: "helper", slug: "helper", from: "src/core/util.ts", fromLabel: "../core/util", flags: ["type-only"] }],
        citedBy: ["docs/guide.md"],
        authored: 0
      }
    ],
    [
      "src/core/util.ts",
      {
        entries: [],
        symbols: [{ name: "helper (function)", slug: "helper", kind: "function", flags: [], references: [], text: 2 }],
        dependencies: [],
        reExports: [],
        citedBy: [],
        authored: "unread"
      }
    ],
    ["tests/main.test.ts", emptyPackFileRows()]
  ]);

  // Step 1: bytes-only edit to src/app/main.ts (no symbol resize) + directory rename src/core -> src/engine
  const step1Shape: PackShapeChange = {
    ...emptyPackShapeChange(),
    renamed: [["src/core/util.ts", "src/engine/util.ts"]],
    directoriesRenamed: [["src/core", "src/engine"]],
    bytesChanged: [["src/app/main.ts", 1850]],
    modified: ["src/app/main.ts"]
  };
  const step1Rows = {
    ...emptyPackRowsChange(),
    authored: [["src/app/main.ts", 3] as [string, number]]
  };

  // Step 2: resize util.ts + add new file lib/extra.ts + remove doc link
  const step2Shape: PackShapeChange = {
    ...emptyPackShapeChange(),
    born: [["lib/extra.ts", { archetype: "implementation", symbols: 3, entry: false, fileBytes: 980 }]],
    resized: [["src/engine/util.ts", 2]],
    bytesChanged: [["src/engine/util.ts", 760]],
    edgesAdded: [["src/app/main.ts", "lib/extra.ts", 4]],
    docLinksRemoved: [["src/app/main.ts", "docs/guide.md"]],
    modified: ["src/app/main.ts", "src/engine/util.ts"]
  };
  const step2Rows = {
    ...emptyPackRowsChange(),
    symbolsBorn: [
      [
        "src/engine/util.ts",
        1,
        { name: "smooth (function)", slug: "smooth", kind: "function", flags: [], references: [], text: 4 }
      ] as [string, number, PackFileRows["symbols"][number]]
    ],
    authored: [["lib/extra.ts", 5] as [string, number]]
  };

  const words: PackWordsDirectory[] = [
    { directory: "lib", entries: [[5, "Extra helpers."]] },
    { directory: "src/app", entries: [[0, "Runs the app."], [1, "Starts execution."], [3, "Runs the app (updated)."]] },
    { directory: "src/core", entries: [[2, "Core helper."]] },
    { directory: "src/engine", entries: [[2, "Core helper."], [4, "Smooths curves."]] }
  ];

  return {
    lens: LENS,
    source: SOURCE,
    base: { commit: commit(0), shape: baseShape, rows: baseRows },
    steps: [
      { commit: commit(1), shapeDelta: step1Shape, rowsDelta: step1Rows },
      { commit: commit(2), shapeDelta: step2Shape, rowsDelta: step2Rows }
    ],
    words
  };
}

function syntheticMultiChunkInput(totalSteps: number): HistoryPackInput {
  const baseShape: PackShape = {
    files: new Map<string, PackFileShape>([
      ["src/main.ts", { archetype: "implementation", symbols: 1, entry: true, fileBytes: 100 }],
      ["src/keep.ts", { archetype: "implementation", symbols: 1, entry: false, fileBytes: 200 }]
    ]),
    edges: new Map([[packEdgeKey("src/main.ts", "src/keep.ts"), 1]]),
    docLinks: new Set()
  };
  const baseRows: PackRows = new Map<string, PackFileRows>([
    [
      "src/main.ts",
      {
        entries: [{ reason: "program", symbol: "main" }],
        symbols: [{ name: "main", slug: "main", kind: "function", flags: [], references: [], text: 0 }],
        dependencies: [{ label: "./keep", kind: "import", to: "src/keep.ts" }],
        reExports: [],
        citedBy: [],
        authored: 0
      }
    ],
    ["src/keep.ts", emptyPackFileRows()]
  ]);
  const steps: HistoryPackStepInput[] = [];
  for (let s = 1; s <= totalSteps; s += 1) {
    const shapeDelta = emptyPackShapeChange();
    const rowsDelta = emptyPackRowsChange();
    if (s % 50 === 0) {
      // Structural resize every 50 steps
      shapeDelta.resized.push(["src/main.ts", 1 + Math.floor(s / 50)]);
      shapeDelta.bytesChanged.push(["src/main.ts", 100 + s * 10]);
    } else if (s === 256) {
      // Boundary step 256: add a file right at the chunk boundary
      shapeDelta.born.push(["src/boundary.ts", { archetype: "implementation", symbols: 2, entry: false, fileBytes: 2560 }]);
      shapeDelta.edgesAdded.push(["src/main.ts", "src/boundary.ts", 3]);
      rowsDelta.authored.push(["src/boundary.ts", 1]);
    } else {
      // Bytes-only edit
      shapeDelta.bytesChanged.push(["src/main.ts", 100 + s * 10]);
      shapeDelta.modified.push("src/main.ts");
    }
    steps.push({ commit: commit(s), shapeDelta, rowsDelta });
  }
  return {
    lens: LENS,
    source: { ...SOURCE, head: commit(totalSteps).id },
    base: { commit: commit(0), shape: baseShape, rows: baseRows },
    steps,
    words: [{ directory: "src", entries: [[0, "Base doc"], [1, "Boundary doc"]] }]
  };
}

function countingSource(inner: ByteRangeSource): ByteRangeSource & { reads: Array<[number, number]> } {
  const reads: Array<[number, number]> = [];
  return {
    reads,
    size: () => inner.size(),
    read: async (offset, length) => {
      reads.push([offset, length]);
      return inner.read(offset, length);
    }
  };
}

describe("historyPack: module isolation", () => {
  it("imports only ./framing.ts and touches no Node builtins or browser globals", () => {
    const source = readFileSync(path.join(__dirname, "../src/historyPack.ts"), "utf8");
    const imports = [...source.matchAll(/^\s*(?:import|export)\b[^;]*?\bfrom\s+["']([^"']+)["']/gmu)].map((m) => m[1]);
    expect(imports.every((specifier) => specifier === "./framing.ts")).toBe(true);
    expect(source).not.toMatch(/\brequire\(|\bimport\(|\bprocess\.|\bglobalThis\.|\bwindow\.|\bdocument\.|\beval\(|new Function|\batob\b|\bbtoa\b/u);
  });
});

describe("historyPack: write, read, fileBytes, rows, and lazy words", () => {
  it("round-trips shapes, fileBytes, bytesChanged, symbol rows, and directory prose with zero rows/words reads on open", async () => {
    const input = sampleInput();
    const written = await writeHistoryPack(input);
    expect(written.ok).toBe(true);
    if (!written.ok) return;

    const tracked = countingSource(memoryByteRangeSource(written.value));
    const opened = await openHistoryPack(tracked);
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    const reader = opened.value;

    expect(reader.head.version).toBe(HISTORY_PACK_VERSION);
    expect(reader.head.commits).toBe(3);
    expect(reader.commits.map((c) => c.id)).toEqual(["commit-0000", "commit-0001", "commit-0002"]);
    expect(reader.wordsDirectories).toEqual(["lib", "src/app", "src/core", "src/engine"]);
    // Open reads ONLY header, footer, index, head, and paths segment — ZERO chunks or words!
    expect(reader.stats().shapeChunksLoaded).toBe(0);
    expect(reader.stats().rowsChunksLoaded).toBe(0);
    expect(reader.stats().wordsPartsLoaded).toBe(0);

    const shape0 = await reader.shapeAt(0);
    expect(shape0.files.get("src/app/main.ts")).toEqual({ archetype: "implementation", symbols: 2, entry: true, fileBytes: 1200 });
    expect(shape0.docLinks.has(packEdgeKey("src/app/main.ts", "docs/guide.md"))).toBe(true);

    const delta1 = await reader.changeAt(1);
    expect(delta1.bytesChanged).toEqual([["src/app/main.ts", 1850]]);
    expect(delta1.modified).toEqual(["src/app/main.ts"]);
    expect(delta1.resized).toEqual([]);
    expect(delta1.directoriesRenamed).toEqual([["src/core", "src/engine"]]);

    const delta2 = await reader.changeAt(2);
    expect(delta2.modified).toEqual(["src/app/main.ts", "src/engine/util.ts"]);

    // Older v2 packs are cleanly refused rather than silently misreading lossy `touched` arrays as `modified`.
    const v2 = written.value.slice();
    new DataView(v2.buffer).setUint32(8, HISTORY_PACK_VERSION - 1, true);
    const oldOpen = await openHistoryPack(memoryByteRangeSource(v2));
    expect(oldOpen.ok).toBe(false);
    if (!oldOpen.ok) expect(oldOpen.reason).toContain(`history pack version is ${HISTORY_PACK_VERSION - 1}; this reader reads ${HISTORY_PACK_VERSION}`);

    const shape1 = await reader.shapeAt(1);
    expect(shape1.files.get("src/app/main.ts")?.fileBytes).toBe(1850);
    expect(shape1.files.has("src/engine/util.ts")).toBe(true);
    expect(shape1.files.has("src/core/util.ts")).toBe(false);

    const shape2 = await reader.shapeAt(2);
    expect(shape2.files.get("src/engine/util.ts")).toEqual({ archetype: "implementation", symbols: 2, entry: false, fileBytes: 760 });
    expect(shape2.files.get("lib/extra.ts")).toEqual({ archetype: "implementation", symbols: 3, entry: false, fileBytes: 980 });
    expect(shape2.docLinks.size).toBe(0);

    // Shape scrubbing NEVER touches rows or words!
    expect(reader.stats().shapeChunksLoaded).toBe(1);
    expect(reader.stats().rowsChunksLoaded).toBe(0);
    expect(reader.stats().wordsPartsLoaded).toBe(0);

    // Rows on demand
    const rows2 = await reader.rowsAt(2);
    expect(rows2.get("src/app/main.ts")?.authored).toBe(3);
    expect(rows2.get("src/app/main.ts")?.dependencies[0].to).toBe("src/engine/util.ts");
    expect(rows2.get("src/engine/util.ts")?.symbols.map((s) => s.slug)).toEqual(["helper", "smooth"]);
    expect(rows2.get("lib/extra.ts")?.authored).toBe(5);
    expect(reader.stats().rowsChunksLoaded).toBe(1);
    expect(reader.stats().wordsPartsLoaded).toBe(0);

    // Words on demand: reading src/app loads ONLY 1 words part
    const appWords = await reader.wordsForDirectory("src/app");
    expect(appWords.get(0)).toBe("Runs the app.");
    expect(appWords.get(3)).toBe("Runs the app (updated).");
    expect(reader.stats().wordsPartsLoaded).toBe(1);
    expect((await reader.wordsForDirectory("nonexistent/dir")).size).toBe(0);
    expect(reader.stats().wordsPartsLoaded).toBe(1);
  });

  it("keeps what holds a symbol and its reduced parameter types through a keyframe and a step, and refuses either when empty", async () => {
    const input = sampleInput();
    const overload = (n: number, reducedParameters: string): PackFileRows["symbols"][number] =>
      ({ name: `Get (method overload ${n})`, slug: `get-method-overload-${n}`, kind: "method", flags: [], owner: "Orders", reducedParameters, references: [] });
    const main = input.base.rows.get("src/app/main.ts")!;
    main.symbols.push(overload(1, "(int)"), overload(2, "<T>(string,List<int>?)"));
    // A later step: the second overload's parameter types change, and a third is born with a holder alone.
    input.steps[1].rowsDelta = {
      ...input.steps[1].rowsDelta,
      symbolsChanged: [["src/app/main.ts", "get-method-overload-2", overload(2, "(string...)")]],
      symbolsBorn: [
        ...input.steps[1].rowsDelta.symbolsBorn,
        ["src/app/main.ts", 3, { name: "Get (method overload 3)", slug: "get-method-overload-3", kind: "method", flags: [], owner: "Orders.Lines", references: [] }]
      ]
    };
    const written = await writeHistoryPack(input);
    expect(written.ok).toBe(true);
    if (!written.ok) return;
    const opened = await openHistoryPack(memoryByteRangeSource(written.value));
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    expect(opened.value.head.version).toBe(4);

    const first = (await opened.value.rowsAt(0)).get("src/app/main.ts")!.symbols;
    expect(first.map((symbol) => [symbol.slug, symbol.owner, symbol.reducedParameters])).toEqual([
      ["main", undefined, undefined],
      ["get-method-overload-1", "Orders", "(int)"],
      ["get-method-overload-2", "Orders", "<T>(string,List<int>?)"]
    ]);
    // A symbol alone in its name keeps neither: the members are absent, not empty.
    expect(first[0]).not.toHaveProperty("owner");
    expect(first[0]).not.toHaveProperty("reducedParameters");

    const last = (await opened.value.rowsAt(2)).get("src/app/main.ts")!.symbols;
    expect(last.map((symbol) => [symbol.slug, symbol.owner, symbol.reducedParameters])).toEqual([
      ["main", undefined, undefined],
      ["get-method-overload-1", "Orders", "(int)"],
      ["get-method-overload-2", "Orders", "(string...)"],
      ["get-method-overload-3", "Orders.Lines", undefined]
    ]);

    // None is said by absence: an empty holder or an empty list is refused when written.
    for (const [field, words] of [["owner", /owner is marked and empty/u], ["reducedParameters", /reduced parameters are marked and empty/u]] as const) {
      const empty = sampleInput();
      empty.base.rows.get("src/app/main.ts")!.symbols.push({ ...overload(1, "(int)"), [field]: "" });
      const refused = await writeHistoryPack(empty);
      expect(refused.ok, field).toBe(false);
      if (!refused.ok) expect(refused.reason).toMatch(words);
    }
  });

  it("handles 600 steps across 3 chunks (CHUNK_STEPS=256), including boundary step 256 delta, seek, and rows", async () => {
    const input = syntheticMultiChunkInput(600);
    const dependency = input.base.rows.get("src/main.ts")!.dependencies[0];
    input.steps[255].rowsDelta.dependencyLines.push(["src/main.ts", [0], [[0, { ...dependency, from: "main" }]]]);
    const written = await writeHistoryPack(input);
    expect(written.ok).toBe(true);
    if (!written.ok) return;

    const opened = await openHistoryPack(memoryByteRangeSource(written.value));
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    const reader = opened.value;

    expect(reader.index.shapeChunks.map((c) => [c.startStep, c.endStep])).toEqual([
      [0, 255],
      [256, 511],
      [512, 600]
    ]);
    expect(reader.stats().shapeChunksLoaded).toBe(0);

    // Seek directly to tail step 600 -> loads ONLY chunk 2!
    const shape600 = await reader.shapeAt(600);
    expect(shape600.files.get("src/main.ts")?.fileBytes).toBe(100 + 600 * 10);
    expect(shape600.files.get("src/main.ts")?.symbols).toBe(1 + 12);
    expect(shape600.files.get("src/boundary.ts")?.fileBytes).toBe(2560);
    expect(reader.stats().shapeChunksLoaded).toBe(1);
    expect(reader.hasShapeChunkFor(600)).toBe(true);
    expect(reader.hasShapeChunkFor(256)).toBe(false);
    expect(reader.hasShapeChunkFor(0)).toBe(false);

    // Boundary step 256: delta AND shape live in chunk 1 (no chunk 0 needed!)
    const delta256 = await reader.changeAt(256);
    expect(delta256.born.map(([p]) => p)).toEqual(["src/boundary.ts"]);
    const shape256 = await reader.shapeAt(256);
    expect(shape256.files.has("src/boundary.ts")).toBe(true);
    expect(shape256.files.get("src/main.ts")?.fileBytes).toBe(100 + 255 * 10);
    expect(reader.stats().shapeChunksLoaded).toBe(2);
    expect(reader.hasShapeChunkFor(0)).toBe(false);

    // Step 255 in chunk 0 has no boundary.ts
    const shape255 = await reader.shapeAt(255);
    expect(shape255.files.has("src/boundary.ts")).toBe(false);
    expect(reader.stats().shapeChunksLoaded).toBe(3);

    // Rows at boundary step 256 loads ONLY 1 rows chunk
    const rows256 = await reader.rowsAt(256);
    expect(rows256.get("src/boundary.ts")?.authored).toBe(1);
    expect(reader.stats().rowsChunksLoaded).toBe(1);
    expect(rows256.get("src/main.ts")?.dependencies).toEqual([{ ...dependency, from: "main" }]);
    expect((await reader.rowsAt(255)).get("src/main.ts")?.dependencies).toEqual([dependency]);
    expect((await reader.rowsAt(600)).get("src/main.ts")?.dependencies).toEqual([{ ...dependency, from: "main" }]);
  });

  it("supports pure append-only continuation preserving prefix bytes verbatim and re-using untouched words frames", async () => {
    const full = sampleInput();
    const external = full.base.rows.get("src/app/main.ts")!.dependencies[1];
    external.from = "main";
    const initial = await writeHistoryPack({
      ...full,
      source: { ...full.source, head: full.steps[0].commit.id },
      steps: [full.steps[0]],
      words: full.words.filter((w) => w.directory !== "lib")
    });
    expect(initial.ok).toBe(true);
    if (!initial.ok) return;

    const appended = await appendHistoryPack(memoryByteRangeSource(initial.value), {
      lens: full.lens,
      source: full.source,
      steps: [full.steps[1]],
      modifiedWords: [
        { directory: "lib", entries: [[5, "Extra helpers."]] },
        { directory: "src/engine", entries: [[2, "Core helper."], [4, "Smooths curves."]] }
      ]
    });
    expect(appended.ok).toBe(true);
    if (!appended.ok) return;

    expect(appended.value.appendedOffset).toBe(initial.value.byteLength);
    const combined = new Uint8Array(initial.value.byteLength + appended.value.tailBytes.byteLength);
    combined.set(initial.value, 0);
    combined.set(appended.value.tailBytes, initial.value.byteLength);

    // Byte-for-byte prefix preservation!
    expect(combined.subarray(0, initial.value.byteLength)).toEqual(initial.value);

    const opened = await openHistoryPack(memoryByteRangeSource(combined));
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    const reader = opened.value;

    expect(reader.commits.map((c) => c.id)).toEqual(["commit-0000", "commit-0001", "commit-0002"]);
    expect(reader.index.paths.length).toBe(2); // original segment + appended segment for lib/extra.ts
    // Untouched words part "src/app" still points inside the original prefix!
    const appDesc = reader.index.wordsParts.find((w) => w.directory === "src/app")!;
    expect(appDesc.frame.offset).toBeLessThan(initial.value.byteLength);
    // Newly added words part "lib" lies in the appended tail!
    const libDesc = reader.index.wordsParts.find((w) => w.directory === "lib")!;
    expect(libDesc.frame.offset).toBeGreaterThanOrEqual(initial.value.byteLength);

    expect((await reader.shapeAt(2)).files.get("lib/extra.ts")?.fileBytes).toBe(980);
    expect((await reader.rowsAt(2)).get("lib/extra.ts")?.authored).toBe(5);
    expect((await reader.rowsAt(2)).get("src/app/main.ts")?.dependencies[1]).toEqual(external);
    expect((await reader.wordsForDirectory("src/app")).get(3)).toBe("Runs the app (updated).");
    expect((await reader.wordsForDirectory("lib")).get(5)).toBe("Extra helpers.");
    expect(footerHashHex(reader.footer)).toBe(footerHashHex(appended.value.footer));

    const footerOnly = await readHistoryPackFooter(memoryByteRangeSource(combined));
    expect(footerOnly.ok).toBe(true);
    if (footerOnly.ok) expect(footerHashHex(footerOnly.value.footer)).toBe(footerHashHex(reader.footer));
  });

  it("windows a suffix into a standalone re-based history.fpk with only referenced prose", async () => {
    const written = await writeHistoryPack(sampleInput());
    expect(written.ok).toBe(true);
    if (!written.ok) return;
    const opened = await openHistoryPack(memoryByteRangeSource(written.value));
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;

    const windowed = await windowHistoryPack(opened.value, 1, { rule: "last", count: 2 });
    expect(windowed.ok).toBe(true);
    if (!windowed.ok) return;

    const winOpened = await openHistoryPack(memoryByteRangeSource(windowed.value));
    expect(winOpened.ok).toBe(true);
    if (!winOpened.ok) return;
    const w = winOpened.value;
    expect(w.head.window).toEqual({ rule: "last", count: 2 });
    expect(w.commits.map((c) => c.id)).toEqual(["commit-0001", "commit-0002"]);
    expect(w.paths).not.toContain("src/core/util.ts");
    expect((await w.shapeAt(0)).files.get("src/app/main.ts")?.fileBytes).toBe(1850);
    expect((await w.shapeAt(1)).files.get("lib/extra.ts")?.fileBytes).toBe(980);
    // Text 0 ("Runs the app.") was replaced by text 3 at step 1, so the window drops text 0!
    const appWords = await w.wordsForDirectory("src/app");
    expect(appWords.has(0)).toBe(false);
    expect(appWords.get(3)).toBe("Runs the app (updated).");
    expect(w.wordsDirectories).not.toContain("src/core");
  });
});

describe("historyPack: ByteRangeSource adapters (Blob/File.slice & O(1) base64 slicing)", () => {
  it("reads identically through blobByteRangeSource and base64ByteRangeSource (with and without newlines)", async () => {
    const written = await writeHistoryPack(sampleInput());
    expect(written.ok).toBe(true);
    if (!written.ok) return;

    const blob = new Blob([written.value]);
    const fromBlob = await openHistoryPack(blobByteRangeSource(blob));
    expect(fromBlob.ok).toBe(true);
    if (fromBlob.ok) {
      expect((await fromBlob.value.shapeAt(2)).files.get("lib/extra.ts")?.fileBytes).toBe(980);
    }

    const b64 = Buffer.from(written.value).toString("base64");
    const b64Wrapped = b64.match(/.{1,76}/gu)!.join("\n");
    for (const text of [b64, b64Wrapped]) {
      const src = base64ByteRangeSource(text);
      expect(await src.size()).toBe(written.value.byteLength);
      // Verify arbitrary unaligned slices across 3-byte group boundaries match byte-for-byte
      for (const [off, len] of [
        [0, 1],
        [1, 5],
        [2, 7],
        [3, 12],
        [written.value.byteLength - 56, 56],
        [written.value.byteLength - 1, 1]
      ]) {
        expect(await src.read(off, len)).toEqual(written.value.subarray(off, off + len));
      }
      const fromB64 = await openHistoryPack(src);
      expect(fromB64.ok).toBe(true);
      if (fromB64.ok) {
        expect((await fromB64.value.shapeAt(2)).files.get("src/engine/util.ts")?.fileBytes).toBe(760);
      }
    }
  });

  it("refuses malformed base64 and non-canonical padding bits", async () => {
    for (const bad of ["not!valid!b64!", "ABC", "AB==", "AAB=", "AA==AAAA", "A==="]) {
      const opened = await openHistoryPack(base64ByteRangeSource(bad));
      expect(opened.ok).toBe(false);
    }
  });
});

describe("historyPack: untrusted bytes & security refusals", () => {
  it("distinguishes scan.fpk from history.fpk with a clear message", async () => {
    const scan = await writeScan({ head: { root: "", scanner: "test", leftOut: [] }, files: [] });
    expect(scan.ok).toBe(true);
    if (!scan.ok) return;
    expect(scan.value.subarray(0, 8)).toEqual(SCAN_SIGNATURE);
    const opened = await openHistoryPack(memoryByteRangeSource(scan.value));
    expect(opened.ok).toBe(false);
    if (!opened.ok) expect(opened.reason).toMatch(/scan, not a history/u);
  });

  it("refuses truncation, trailing bytes, bad magic, wrong version, and flipped hashes", async () => {
    const written = await writeHistoryPack(sampleInput());
    expect(written.ok).toBe(true);
    if (!written.ok) return;
    const valid = written.value;

    // Too short
    expect((await openHistoryPack(memoryByteRangeSource(valid.subarray(0, HISTORY_HEADER_BYTES + HISTORY_FOOTER_BYTES - 1)))).ok).toBe(false);

    // Trailing garbage byte
    const withTail = new Uint8Array(valid.length + 1);
    withTail.set(valid, 0);
    expect((await openHistoryPack(memoryByteRangeSource(withTail))).ok).toBe(false);

    // Bad header signature
    const badSig = valid.slice();
    badSig[0] ^= 0xff;
    expect((await openHistoryPack(memoryByteRangeSource(badSig))).ok).toBe(false);

    // Both ends reject the earlier file without source anchors and unknown future versions.
    for (const offset of [8, valid.length - HISTORY_FOOTER_BYTES + 8]) {
      for (const version of [1, 99]) {
        const badVer = valid.slice();
        badVer[offset] = version;
        expect((await openHistoryPack(memoryByteRangeSource(badVer))).ok).toBe(false);
      }
    }

    // Bad footer signature
    const badFooterSig = valid.slice();
    badFooterSig[valid.length - HISTORY_FOOTER_BYTES] ^= 1;
    expect((await openHistoryPack(memoryByteRangeSource(badFooterSig))).ok).toBe(false);

    // Flipped index SHA-256 in footer
    const badIndexHash = valid.slice();
    badIndexHash[valid.length - 1] ^= 1;
    expect((await openHistoryPack(memoryByteRangeSource(badIndexHash))).ok).toBe(false);

    // Flipped byte inside a SHAPE_CHUNK payload -> open succeeds lazily, reading that chunk refuses with SHA-256 or deflate error!
    const opened0 = await openHistoryPack(memoryByteRangeSource(valid));
    expect(opened0.ok).toBe(true);
    if (!opened0.ok) return;
    const shapeOff = opened0.value.index.shapeChunks[0].frame.offset;
    const tampered = valid.slice();
    tampered[shapeOff + 45] ^= 0x80;
    const openedTampered = await openHistoryPack(memoryByteRangeSource(tampered));
    expect(openedTampered.ok).toBe(true);
    if (openedTampered.ok) {
      await expect(openedTampered.value.shapeAt(0)).rejects.toThrow(/deflate|hash/u);
    }
  });

  it("refuses hostile paths, lone surrogates, and prototype-pollution lens keys on write", async () => {
    const malformed = sampleInput();
    malformed.base.rows.get("src/app/main.ts")!.dependencies[1].from = "bad#anchor";
    const refused = await writeHistoryPack(malformed);
    expect(refused).toMatchObject({ ok: false, reason: expect.stringContaining("dependency source symbol") });
    const base = sampleInput();
    // Path traversal
    const badPathInput: HistoryPackInput = {
      ...base,
      base: {
        ...base.base,
        shape: {
          files: new Map([["../escape.ts", { archetype: "implementation", symbols: 0, entry: false }]]),
          edges: new Map(),
          docLinks: new Set()
        },
        rows: new Map([["../escape.ts", emptyPackFileRows()]])
      },
      steps: [],
      words: []
    };
    expect((await writeHistoryPack(badPathInput)).ok).toBe(false);

    // Prototype pollution in lens configuration
    const polluted: HistoryPackInput = {
      ...base,
      lens: {
        ...base.lens,
        configuration: JSON.parse('{"constructor":{"polluted":true}}') as Record<string, unknown>
      }
    };
    expect((await writeHistoryPack(polluted)).ok).toBe(false);

    // Lone surrogate in subject
    const badText: HistoryPackInput = {
      ...base,
      base: { ...base.base, commit: { ...base.base.commit, subject: "bad \uD800 surrogate" } }
    };
    expect((await writeHistoryPack(badText)).ok).toBe(false);
  });

  it("refuses deflate zip-bombs in the index frame BEFORE inflating (both declared-huge and lying rawLength)", async () => {
    // 1. Valid SHA-256 + 64 MiB declared rawLength from ~64 KiB deflate bomb -> refused immediately on inflation bound, zero 64 MiB inflate!
    const zeros = Buffer.alloc(64 * 1024 * 1024);
    const bomb = new Uint8Array(deflateRawSync(zeros));
    const zerosHash = new Uint8Array(createHash("sha256").update(zeros).digest());
    const out = new Uint8Array(HISTORY_HEADER_BYTES + 45 + bomb.length + HISTORY_FOOTER_BYTES);
    out.set(HISTORY_SIGNATURE, 0);
    new DataView(out.buffer).setUint32(8, HISTORY_PACK_VERSION, true);
    const idxOff = HISTORY_HEADER_BYTES;
    out[idxOff] = 6; // FRAME_INDEX
    new DataView(out.buffer).setUint32(idxOff + 1, 1, true); // deflate-raw
    new DataView(out.buffer).setUint32(idxOff + 5, zeros.length, true); // 64 MiB
    new DataView(out.buffer).setUint32(idxOff + 9, bomb.length, true);
    out.set(zerosHash, idxOff + 13);
    out.set(bomb, idxOff + 45);
    const footOff = idxOff + 45 + bomb.length;
    out.set(HISTORY_FOOTER_SIGNATURE, footOff);
    new DataView(out.buffer).setUint32(footOff + 8, HISTORY_PACK_VERSION, true);
    new DataView(out.buffer).setUint32(footOff + 12, idxOff, true);
    new DataView(out.buffer).setUint32(footOff + 20, 45 + bomb.length, true);
    out.set(zerosHash, footOff + 24);

    const t0 = performance.now();
    const opened = await openHistoryPack(memoryByteRangeSource(out));
    expect(opened.ok).toBe(false);
    if (!opened.ok) expect(opened.reason).toMatch(/inflation bound/u);
    expect(performance.now() - t0).toBeLessThan(200);

    // 2. Lying rawLength = 16 wrapping a 64 MiB deflate stream -> cancelled cleanly inside streaming drain!
    const lying = out.slice();
    new DataView(lying.buffer).setUint32(idxOff + 5, 16, true);
    const openedLying = await openHistoryPack(memoryByteRangeSource(lying));
    expect(openedLying.ok).toBe(false);
    if (!openedLying.ok) expect(openedLying.reason).toMatch(/past the 16 bytes it declares/u);
  });

  it("enforces all adversarial hardening invariants (root, canonical lens, chunk span cap, duplicate slugs, WORDS_PART order, base64 edge cases, 1-commit/0-file packs, cross-chunk null bytesChanged)", async () => {
    // 1. Unvalidated source.root refused on write
    const base = sampleInput();
    for (const badRoot of ["/abs/path", "C:\\Windows", "../escape", "dir\u202e/evil"]) {
      const r = await writeHistoryPack({ ...base, source: { ...base.source, root: badRoot } });
      expect(r.ok, `badRoot=${badRoot}`).toBe(false);
    }

    // 2. Unknown lens fields, Object.prototype keys, and non-canonical lens JSON refused
    const extraLens = await writeHistoryPack({
      ...base,
      lens: { ...base.lens, extraField: 1 } as unknown as HistoryLensInfo
    });
    expect(extraLens.ok).toBe(false);
    const protoKey = await writeHistoryPack({
      ...base,
      lens: { ...base.lens, configuration: { toString: "evil" } }
    });
    expect(protoKey.ok).toBe(false);

    // 3. packEdgeEnds refuses malformed keys
    expect(() => packEdgeEnds("no-nul")).toThrow(/malformed edge key/u);
    expect(() => packEdgeEnds("a\u0000b\u0000c")).toThrow(/malformed edge key/u);

    // 4. chunkSteps cap enforced on write and append
    const tooBigChunk = await writeHistoryPack(base, { chunkSteps: MAX_HISTORY_CHUNK_STEPS + 1 });
    expect(tooBigChunk.ok).toBe(false);

    // 5. appendHistoryPack refuses lens key mismatch
    const packedBase = await writeHistoryPack(base);
    expect(packedBase.ok).toBe(true);
    if (!packedBase.ok) return;
    const wrongLensAppend = await appendHistoryPack(memoryByteRangeSource(packedBase.value), {
      lens: { ...base.lens, key: "different-lens-key" },
      source: base.source,
      steps: [],
      modifiedWords: []
    });
    expect(wrongLensAppend.ok).toBe(false);
    if (!wrongLensAppend.ok) expect(wrongLensAppend.reason).toMatch(/different-lens-key/u);

    // 6. base64ByteRangeSource rejects NBSP/BOM/invalid chars & non-canonical padding directly via size() and read() on >= 68B inputs
    const longValid = Buffer.from(packedBase.value).toString("base64");
    await expect(base64ByteRangeSource(`\u00A0${longValid}`).size()).rejects.toThrow(/base64/u);
    await expect(base64ByteRangeSource(`\uFEFF${longValid}`).size()).rejects.toThrow(/base64/u);
    const badMiddle = `${longValid.slice(0, 12)}!!!!${longValid.slice(16)}`;
    await expect(base64ByteRangeSource(badMiddle).read(9, 6)).rejects.toThrow(/base64/u);
    await expect(base64ByteRangeSource("AAAB===").size()).rejects.toThrow(/base64/u);
    await expect(base64ByteRangeSource("AAAB").read(-1, 2)).rejects.toThrow(/invalid byte offset/u);
    await expect(base64ByteRangeSource("AAAB").read(0, 99)).rejects.toThrow(/exceeds pack size/u);

    // 7. Short read from a hostile ByteRangeSource is refused
    const shortSource = {
      size: () => Promise.resolve(packedBase.value.length),
      read: () => Promise.resolve(new Uint8Array(1))
    };
    const shortOpened = await openHistoryPack(shortSource);
    expect(shortOpened.ok).toBe(false);
    if (!shortOpened.ok) expect(shortOpened.reason).toMatch(/source returned 1 bytes/u);

    // 8. Writer rejects self-edge in edgesAdded, invalid authored id, invalid dep kind, and no-op directoriesRenamed
    const selfEdge = await writeHistoryPack({
      ...base,
      steps: [{ ...base.steps[0], shapeDelta: { ...emptyPackShapeChange(), edgesAdded: [["src/a.ts", "src/a.ts", 1]] }, rowsDelta: emptyPackRowsChange() }]
    });
    expect(selfEdge.ok).toBe(false);
    const noopDir = await writeHistoryPack({
      ...base,
      steps: [{ ...base.steps[0], shapeDelta: { ...emptyPackShapeChange(), directoriesRenamed: [["src", "src"]] }, rowsDelta: emptyPackRowsChange() }]
    });
    expect(noopDir.ok).toBe(false);

    // 9. 1-commit and 0-file packs round-trip cleanly
    const emptyRepoPack = await writeHistoryPack({
      lens: base.lens,
      source: { ...base.source, head: "c0", knowledgeBegins: "c0" },
      base: { commit: commit(0), shape: { files: new Map(), edges: new Map(), docLinks: new Set() }, rows: new Map() },
      steps: [],
      words: []
    });
    expect(emptyRepoPack.ok).toBe(true);
    if (emptyRepoPack.ok) {
      const r = await openHistoryPack(memoryByteRangeSource(emptyRepoPack.value));
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(r.value.stepCount).toBe(0);
        expect((await r.value.shapeAt(0)).files.size).toBe(0);
        expect((await r.value.rowsAt(0)).size).toBe(0);
      }
    }

    // 10. bytesChanged clearing fileBytes to null across a chunk boundary persists into the next keyframe
    const clearBytesPack = await writeHistoryPack(
      {
        lens: base.lens,
        source: base.source,
        base: {
          commit: commit(0),
          shape: {
            files: new Map([["src/a.ts", { archetype: "implementation", symbols: 1, entry: true, fileBytes: 4200 }]]),
            edges: new Map(),
            docLinks: new Set()
          },
          rows: new Map([["src/a.ts", emptyPackFileRows()]])
        },
        steps: [
          { commit: commit(1), shapeDelta: { ...emptyPackShapeChange(), bytesChanged: [["src/a.ts", null]] }, rowsDelta: emptyPackRowsChange() },
          { commit: commit(2), shapeDelta: emptyPackShapeChange(), rowsDelta: emptyPackRowsChange() }
        ],
        words: []
      },
      { chunkSteps: 1 }
    );
    expect(clearBytesPack.ok).toBe(true);
    if (clearBytesPack.ok) {
      const r = await openHistoryPack(memoryByteRangeSource(clearBytesPack.value));
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect((await r.value.shapeAt(0)).files.get("src/a.ts")?.fileBytes).toBe(4200);
        expect((await r.value.shapeAt(1)).files.get("src/a.ts")?.fileBytes).toBeUndefined();
        expect((await r.value.shapeAt(2)).files.get("src/a.ts")?.fileBytes).toBeUndefined();
      }
    }

    // 11. Duplicate slug in symbolsOrdered is refused instead of silently deleting symbols
    const dupOrder = await writeHistoryPack({
      lens: base.lens,
      source: base.source,
      base: {
        commit: commit(0),
        shape: { files: new Map([["src/a.ts", { archetype: "implementation", symbols: 2, entry: true }]]), edges: new Map(), docLinks: new Set() },
        rows: new Map([
          [
            "src/a.ts",
            {
              ...emptyPackFileRows(),
              symbols: [
                { name: "alpha", slug: "alpha", kind: "function", flags: [], references: [] },
                { name: "beta", slug: "beta", kind: "function", flags: [], references: [] }
              ]
            }
          ]
        ])
      },
      steps: [
        {
          commit: commit(1),
          shapeDelta: emptyPackShapeChange(),
          rowsDelta: { ...emptyPackRowsChange(), symbolsOrdered: [["src/a.ts", ["alpha", "alpha"]]] }
        }
      ],
      words: []
    });
    expect(dupOrder.ok).toBe(false);
    if (!dupOrder.ok) expect(dupOrder.reason).toMatch(/unmatched set/u);

    // 12. WORDS_PART sorts entries canonically by ascending id and refuses duplicate ids
    const unsortedWords = await writeHistoryPack({
      ...base,
      words: [{ directory: "src", entries: [[5, "five"], [1, "one"], [3, "three"]] }]
    });
    expect(unsortedWords.ok).toBe(true);
    if (unsortedWords.ok) {
      const r = await openHistoryPack(memoryByteRangeSource(unsortedWords.value));
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect([...(await r.value.wordsForDirectory("src")).entries()]).toEqual([[1, "one"], [3, "three"], [5, "five"]]);
      }
    }
    const dupWordId = await writeHistoryPack({
      ...base,
      words: [{ directory: "src", entries: [[1, "a"], [1, "b"]] }]
    });
    expect(dupWordId.ok).toBe(false);
  });

  it("refuses reserved fileMark bits, reserved symbolMark bits, trailing frame bytes, and overlapping INDEX frames", async () => {
    const sample = sampleInput();
    sample.base.rows.get("src/app/main.ts")!.dependencies[0].from = "source-anchor";
    const written = await writeHistoryPack(sample);
    expect(written.ok).toBe(true);
    if (!written.ok) return;
    const baseBytes = written.value;
    const opened0 = await openHistoryPack(memoryByteRangeSource(baseBytes));
    expect(opened0.ok).toBe(true);
    if (!opened0.ok) return;

    /** Rebuilds a single frame with modified uncompressed payload and updates its descriptor in INDEX + Footer. */
    const rebuildWithFrame = (
      kind: number,
      targetOffset: number,
      mutateRaw: (raw: Uint8Array) => Uint8Array
    ): Uint8Array => {
      const view = new DataView(baseBytes.buffer, baseBytes.byteOffset, baseBytes.byteLength);
      const flags = view.getUint32(targetOffset + 1, true);
      const storedLen = view.getUint32(targetOffset + 9, true);
      const stored = baseBytes.subarray(targetOffset + 45, targetOffset + 45 + storedLen);
      const oldRaw = flags === 1 ? new Uint8Array(inflateRawSync(stored)) : stored;
      const newRaw = mutateRaw(oldRaw.slice());
      const newHash = new Uint8Array(createHash("sha256").update(newRaw).digest());
      const newFrame = new Uint8Array(45 + newRaw.length);
      newFrame[0] = kind;
      new DataView(newFrame.buffer).setUint32(1, 0, true); // raw
      new DataView(newFrame.buffer).setUint32(5, newRaw.length, true);
      new DataView(newFrame.buffer).setUint32(9, newRaw.length, true);
      newFrame.set(newHash, 13);
      newFrame.set(newRaw, 45);

      // Re-pack into a fresh buffer placing modified frame at baseBytes.length and rebuilding INDEX + Footer
      const idxOff = opened0.value.footer.indexOffset;
      const idxFlags = view.getUint32(idxOff + 1, true);
      const idxStoredLen = view.getUint32(idxOff + 9, true);
      const idxRaw = idxFlags === 1
        ? new Uint8Array(inflateRawSync(baseBytes.subarray(idxOff + 45, idxOff + 45 + idxStoredLen)))
        : baseBytes.subarray(idxOff + 45, idxOff + 45 + idxStoredLen);

      // Build clean raw copy of INDEX patching the one descriptor matching targetOffset
      const oldHash = baseBytes.subarray(targetOffset + 13, targetOffset + 45);
      const oldHashIdx = Buffer.from(idxRaw).indexOf(Buffer.from(oldHash));
      expect(oldHashIdx).toBeGreaterThan(0);
      // Locate descriptor start by finding oldHash and replacing the preceding offset/storedLen/rawLen/flags varints
      const newFrameOff = baseBytes.length;
      const encodeVarint = (n: number): number[] => {
        const bytes: number[] = [];
        let v = n;
        while (v >= 0x80) {
          bytes.push((v % 128) | 0x80);
          v = Math.floor(v / 128);
        }
        bytes.push(v);
        return bytes;
      };
      const oldDescBytes = Buffer.from([
        ...encodeVarint(targetOffset),
        ...encodeVarint(storedLen),
        ...encodeVarint(oldRaw.length),
        ...encodeVarint(flags),
        ...oldHash
      ]);
      const descPos = Buffer.from(idxRaw).indexOf(oldDescBytes);
      expect(descPos).toBeGreaterThanOrEqual(0);
      const newDescBytes = Buffer.from([
        ...encodeVarint(newFrameOff),
        ...encodeVarint(newRaw.length),
        ...encodeVarint(newRaw.length),
        ...encodeVarint(0),
        ...newHash
      ]);
      const patchedIdxRaw = Buffer.concat([
        idxRaw.subarray(0, descPos),
        newDescBytes,
        idxRaw.subarray(descPos + oldDescBytes.length)
      ]);
      const patchedIdxHash = new Uint8Array(createHash("sha256").update(patchedIdxRaw).digest());
      const patchedIdxFrame = new Uint8Array(45 + patchedIdxRaw.length);
      patchedIdxFrame[0] = 6;
      new DataView(patchedIdxFrame.buffer).setUint32(1, 0, true);
      new DataView(patchedIdxFrame.buffer).setUint32(5, patchedIdxRaw.length, true);
      new DataView(patchedIdxFrame.buffer).setUint32(9, patchedIdxRaw.length, true);
      patchedIdxFrame.set(patchedIdxHash, 13);
      patchedIdxFrame.set(patchedIdxRaw, 45);

      const newIdxOff = newFrameOff + newFrame.length;
      const footer = new Uint8Array(HISTORY_FOOTER_BYTES);
      footer.set(HISTORY_FOOTER_SIGNATURE, 0);
      new DataView(footer.buffer).setUint32(8, HISTORY_PACK_VERSION, true);
      new DataView(footer.buffer).setUint32(12, newIdxOff >>> 0, true);
      new DataView(footer.buffer).setUint32(16, Math.floor(newIdxOff / 0x100000000), true);
      new DataView(footer.buffer).setUint32(20, patchedIdxFrame.length, true);
      footer.set(patchedIdxHash, 24);

      return Buffer.concat([baseBytes, newFrame, patchedIdxFrame, footer]);
    };

    // 1. Reserved fileMark bit (bit 2 = 0x04) inside SHAPE_CHUNK keyframe
    const shapeOff = opened0.value.index.shapeChunks[0].frame.offset;
    const badFileMark = rebuildWithFrame(3, shapeOff, (raw) => {
      // Layout: startStep(0), endStep(2), fileCount(3), then file 0: pathId(varint), archId(varint), symbols(varint), fileMark(varint)
      raw[6] |= 0x04;
      return raw;
    });
    const r1 = await openHistoryPack(memoryByteRangeSource(badFileMark));
    expect(r1.ok).toBe(true);
    if (r1.ok) await expect(r1.value.shapeAt(0)).rejects.toThrow(/reserved fileMark/u);

    // 2. Trailing byte inside SHAPE_CHUNK payload
    const trailingShape = rebuildWithFrame(3, shapeOff, (raw) => Buffer.concat([raw, Buffer.from([0x00])]));
    const r2 = await openHistoryPack(memoryByteRangeSource(trailingShape));
    expect(r2.ok).toBe(true);
    if (r2.ok) await expect(r2.value.shapeAt(0)).rejects.toThrow(/after its last fact/u);

    // 3. Trailing byte inside HEAD payload (refused immediately on open!)
    const headOff = opened0.value.index.head.offset;
    const trailingHead = rebuildWithFrame(1, headOff, (raw) => Buffer.concat([raw, Buffer.from([0x00])]));
    const r3 = await openHistoryPack(memoryByteRangeSource(trailingHead));
    expect(r3.ok).toBe(false);
    if (!r3.ok) expect(r3.reason).toMatch(/after its last fact/u);

    // 4. Overlapping active frames in INDEX (head & paths[0] aliased to same offset) -> refused immediately on open!
    const idxOff = opened0.value.footer.indexOffset;
    const view = new DataView(baseBytes.buffer, baseBytes.byteOffset, baseBytes.byteLength);
    const idxFlags = view.getUint32(idxOff + 1, true);
    const idxStoredLen = view.getUint32(idxOff + 9, true);
    const idxRaw = idxFlags === 1
      ? new Uint8Array(inflateRawSync(baseBytes.subarray(idxOff + 45, idxOff + 45 + idxStoredLen)))
      : baseBytes.subarray(idxOff + 45, idxOff + 45 + idxStoredLen);
    // Overwrite paths[0] descriptor with head descriptor (identical offset -> overlap!)
    const pDesc = opened0.value.index.paths[0];
    const hDesc = opened0.value.index.head;
    const encodeVarint = (n: number): number[] => {
      const out: number[] = [];
      let v = n;
      while (v >= 0x80) {
        out.push((v % 128) | 0x80);
        v = Math.floor(v / 128);
      }
      out.push(v);
      return out;
    };
    const packDesc = (d: typeof hDesc): Buffer =>
      Buffer.from([...encodeVarint(d.offset), ...encodeVarint(d.storedLength), ...encodeVarint(d.rawLength), ...encodeVarint(d.flags), ...d.sha256]);
    const oldP = packDesc(pDesc);
    const pPos = Buffer.from(idxRaw).indexOf(oldP);
    expect(pPos).toBeGreaterThan(0);
    const overlapIdxRaw = Buffer.concat([idxRaw.subarray(0, pPos), packDesc(hDesc), idxRaw.subarray(pPos + oldP.length)]);
    const overlapHash = new Uint8Array(createHash("sha256").update(overlapIdxRaw).digest());
    const overlapFrame = new Uint8Array(45 + overlapIdxRaw.length);
    overlapFrame[0] = 6;
    new DataView(overlapFrame.buffer).setUint32(1, 0, true);
    new DataView(overlapFrame.buffer).setUint32(5, overlapIdxRaw.length, true);
    new DataView(overlapFrame.buffer).setUint32(9, overlapIdxRaw.length, true);
    overlapFrame.set(overlapHash, 13);
    overlapFrame.set(overlapIdxRaw, 45);
    const overlapFooter = new Uint8Array(HISTORY_FOOTER_BYTES);
    overlapFooter.set(HISTORY_FOOTER_SIGNATURE, 0);
    new DataView(overlapFooter.buffer).setUint32(8, HISTORY_PACK_VERSION, true);
    new DataView(overlapFooter.buffer).setUint32(12, baseBytes.length >>> 0, true);
    new DataView(overlapFooter.buffer).setUint32(16, Math.floor(baseBytes.length / 0x100000000), true);
    new DataView(overlapFooter.buffer).setUint32(20, overlapFrame.length, true);
    overlapFooter.set(overlapHash, 24);
    const overlapPack = Buffer.concat([baseBytes, overlapFrame, overlapFooter]);
    const r4 = await openHistoryPack(memoryByteRangeSource(overlapPack));
    expect(r4.ok).toBe(false);
    if (!r4.ok) expect(r4.reason).toMatch(/overlapping active frames/u);

    // 5. Reserved bit in sourceFlags inside HEAD frame -> refused on open
    const badSourceFlags = rebuildWithFrame(1, headOff, (raw) => {
      // Find `"git"` + root `"."` + branch `"main"` + head `"c_head"`, then mutate sourceFlags byte
      const marker = Buffer.from("c_head");
      const at = Buffer.from(raw).indexOf(marker);
      expect(at).toBeGreaterThan(0);
      raw[at + marker.length] |= 0x04; // bit 2 is reserved on sourceFlags
      return raw;
    });
    const r5 = await openHistoryPack(memoryByteRangeSource(badSourceFlags));
    expect(r5.ok).toBe(false);
    if (!r5.ok) expect(r5.reason).toMatch(/unknown flag bit/u);

    // 6. Non-canonical HEAD lens JSON (trailing space / hidden __proto__ key on read) -> refused on open
    const nonCanonicalHead = rebuildWithFrame(1, headOff, (raw) => {
      // First field of HEAD is varint-prefixed lens JSON text: splice a space before closing brace
      let pos = 0;
      let len = 0;
      let shift = 0;
      for (;;) {
        const b = raw[pos++];
        len |= (b & 0x7f) << shift;
        if ((b & 0x80) === 0) break;
        shift += 7;
      }
      const lensText = Buffer.from(raw.subarray(pos, pos + len)).toString("utf8");
      const smuggled = Buffer.from(`${lensText} `, "utf8");
      return Buffer.concat([Buffer.from(encodeVarint(smuggled.length)), smuggled, raw.subarray(pos + len)]);
    });
    const r6 = await openHistoryPack(memoryByteRangeSource(nonCanonicalHead));
    expect(r6.ok).toBe(false);
    if (!r6.ok) expect(r6.reason).toMatch(/not canonical/u);

    // 7. Prototype-polluting __proto__ key in raw HEAD lens JSON on read -> refused on open
    const protoHead = rebuildWithFrame(1, headOff, (raw) => {
      let pos = 0;
      let len = 0;
      let shift = 0;
      for (;;) {
        const b = raw[pos++];
        len |= (b & 0x7f) << shift;
        if ((b & 0x80) === 0) break;
        shift += 7;
      }
      const lensText = Buffer.from(raw.subarray(pos, pos + len)).toString("utf8");
      const injectedText = lensText.replace('"root":".live-documentation"', '"__proto__":{"polluted":true}');
      expect(injectedText).not.toBe(lensText);
      const injected = Buffer.from(injectedText, "utf8");
      return Buffer.concat([Buffer.from(encodeVarint(injected.length)), injected, raw.subarray(pos + len)]);
    });
    const r7 = await openHistoryPack(memoryByteRangeSource(protoHead));
    expect(r7.ok).toBe(false);
    if (!r7.ok) expect(r7.reason).toMatch(/not canonical|forbidden key/u);

    // 8. Reserved symbolMark & fileRowsMark bits inside ROWS_CHUNK -> refused on rowsAt(0)
    const rowsOff = opened0.value.index.rowsChunks[0].frame.offset;
    const badSource = rebuildWithFrame(4, rowsOff, raw => {
      const at = Buffer.from(raw).indexOf("source-anchor");
      expect(at).toBeGreaterThan(0);
      raw[at] = 0x23; // '#'
      return raw;
    });
    const badSourceReader = await openHistoryPack(memoryByteRangeSource(badSource));
    expect(badSourceReader.ok).toBe(true);
    if (badSourceReader.ok) await expect(badSourceReader.value.rowsAt(0)).rejects.toThrow(/dependency source symbol/u);
    const badFileRowsMark = rebuildWithFrame(4, rowsOff, (raw) => {
      // Locate first file entry after startStep, endStep, names[] table, fileCount:
      // Walk startStep, endStep, nameCount + names[], fileCount, pathId -> next byte is fileRowsMark!
      let pos = 0;
      const readVar = (): number => {
        let out = 0;
        let sh = 0;
        for (;;) {
          const b = raw[pos++];
          out += (b & 0x7f) * 2 ** sh;
          if ((b & 0x80) === 0) return out;
          sh += 7;
        }
      };
      readVar(); // startStep
      readVar(); // endStep
      const nameCount = readVar();
      for (let i = 0; i < nameCount; i += 1) {
        const len = readVar();
        pos += len;
      }
      readVar(); // fileCount
      readVar(); // pathId
      const origMark = raw[pos];
      return Buffer.concat([raw.subarray(0, pos), Buffer.from([origMark | 0x80, 0x01]), raw.subarray(pos + 1)]);
    });
    const r8 = await openHistoryPack(memoryByteRangeSource(badFileRowsMark));
    expect(r8.ok).toBe(true);
    if (r8.ok) await expect(r8.value.rowsAt(0)).rejects.toThrow(/reserved mark bits/u);

    // 9. Raw PATHS front-coding error (prefix length past previous string) -> refused on open
    const pathsOff = opened0.value.index.paths[0].offset;
    const badPathsPrefix = rebuildWithFrame(2, pathsOff, (raw) => {
      // Layout: pathCount(varint), then entry 0: prefixLen(0), suffixLen, suffixBytes -> set entry 0 prefixLen = 1!
      raw[1] = 1;
      return raw;
    });
    const r9 = await openHistoryPack(memoryByteRangeSource(badPathsPrefix));
    expect(r9.ok).toBe(false);
    if (!r9.ok) expect(r9.reason).toMatch(/prefix|past/u);

    // 10. Non-canonical LEB128 varint (0x80 0x00 encoding 0) in SHAPE_CHUNK -> refused on shapeAt(0)
    const nonCanonVarint = rebuildWithFrame(3, shapeOff, (raw) => Buffer.concat([Buffer.from([0x80, 0x00]), raw.subarray(1)]));
    const r10 = await openHistoryPack(memoryByteRangeSource(nonCanonVarint));
    expect(r10.ok).toBe(true);
    if (r10.ok) await expect(r10.value.shapeAt(0)).rejects.toThrow(/written longer than it needs/u);

    // 11. Invalid UTF-8 byte sequence inside HEAD frame -> refused on open
    const badUtf8 = rebuildWithFrame(1, headOff, (raw) => {
      const idx = Buffer.from(raw).indexOf(Buffer.from("main"));
      expect(idx).toBeGreaterThan(0);
      raw[idx] = 0xff;
      return raw;
    });
    const r11 = await openHistoryPack(memoryByteRangeSource(badUtf8));
    expect(r11.ok).toBe(false);
    if (!r11.ok) expect(r11.reason).toMatch(/UTF-8/u);

    // 12. Chunk span exceeding MAX_HISTORY_CHUNK_STEPS in INDEX -> refused on open
    const hugeSpanIdxRaw = (() => {
      // Locate shapeCount(1), startStep(0), endStep(2) right after paths[0] descriptor in idxRaw
      const pEnd = pPos + oldP.length;
      expect(idxRaw[pEnd]).toBe(1); // shapeCount = 1
      expect(idxRaw[pEnd + 1]).toBe(0); // startStep = 0
      expect(idxRaw[pEnd + 2]).toBe(2); // endStep = 2
      return Buffer.concat([
        idxRaw.subarray(0, pEnd + 2),
        Buffer.from(encodeVarint(MAX_HISTORY_CHUNK_STEPS + 5)),
        idxRaw.subarray(pEnd + 3)
      ]);
    })();
    const hugeSpanHash = new Uint8Array(createHash("sha256").update(hugeSpanIdxRaw).digest());
    const hugeSpanFrame = new Uint8Array(45 + hugeSpanIdxRaw.length);
    hugeSpanFrame[0] = 6;
    new DataView(hugeSpanFrame.buffer).setUint32(1, 0, true);
    new DataView(hugeSpanFrame.buffer).setUint32(5, hugeSpanIdxRaw.length, true);
    new DataView(hugeSpanFrame.buffer).setUint32(9, hugeSpanIdxRaw.length, true);
    hugeSpanFrame.set(hugeSpanHash, 13);
    hugeSpanFrame.set(hugeSpanIdxRaw, 45);
    const hugeSpanFooter = new Uint8Array(HISTORY_FOOTER_BYTES);
    hugeSpanFooter.set(HISTORY_FOOTER_SIGNATURE, 0);
    new DataView(hugeSpanFooter.buffer).setUint32(8, HISTORY_PACK_VERSION, true);
    new DataView(hugeSpanFooter.buffer).setUint32(12, baseBytes.length >>> 0, true);
    new DataView(hugeSpanFooter.buffer).setUint32(16, Math.floor(baseBytes.length / 0x100000000), true);
    new DataView(hugeSpanFooter.buffer).setUint32(20, hugeSpanFrame.length, true);
    hugeSpanFooter.set(hugeSpanHash, 24);
    const r12 = await openHistoryPack(memoryByteRangeSource(Buffer.concat([baseBytes, hugeSpanFrame, hugeSpanFooter])));
    expect(r12.ok).toBe(false);
    if (!r12.ok) expect(r12.reason).toMatch(/past the limit/u);

    // Helper to repack an arbitrary modified INDEX raw buffer with a matching Footer
    const packModifiedIndex = (modIdxRaw: Uint8Array): Uint8Array => {
      const hash = new Uint8Array(createHash("sha256").update(modIdxRaw).digest());
      const frame = new Uint8Array(45 + modIdxRaw.length);
      frame[0] = 6;
      new DataView(frame.buffer).setUint32(1, 0, true);
      new DataView(frame.buffer).setUint32(5, modIdxRaw.length, true);
      new DataView(frame.buffer).setUint32(9, modIdxRaw.length, true);
      frame.set(hash, 13);
      frame.set(modIdxRaw, 45);
      const foot = new Uint8Array(HISTORY_FOOTER_BYTES);
      foot.set(HISTORY_FOOTER_SIGNATURE, 0);
      new DataView(foot.buffer).setUint32(8, HISTORY_PACK_VERSION, true);
      new DataView(foot.buffer).setUint32(12, baseBytes.length >>> 0, true);
      new DataView(foot.buffer).setUint32(16, Math.floor(baseBytes.length / 0x100000000), true);
      new DataView(foot.buffer).setUint32(20, frame.length, true);
      foot.set(hash, 24);
      return Buffer.concat([baseBytes, frame, foot]);
    };

    // 13. Reserved samplingBits in HEAD -> refused on open
    const badSampling = rebuildWithFrame(1, headOff, (raw) => {
      const marker = Buffer.from("c_head");
      const at = Buffer.from(raw).indexOf(marker);
      expect(at).toBeGreaterThan(0);
      // After head("c_head"): sourceFlags (1 byte), knowledgeBegins (varint len + "c0"), samplingBits (1 byte)
      const kbPos = at + marker.length + 1;
      const kbLen = raw[kbPos];
      const samplingPos = kbPos + 1 + kbLen;
      raw[samplingPos] |= 0x80;
      return raw;
    });
    const r13 = await openHistoryPack(memoryByteRangeSource(badSampling));
    expect(r13.ok).toBe(false);
    if (!r13.ok) expect(r13.reason).toMatch(/unknown sampling/u);

    // 14. Reserved symbolMark, refMark, depMark, entryMark, reExportMark bits inside ROWS_CHUNK -> each refused on rowsAt(0)
    const mutateRowsMark = (target: "symbol" | "ref" | "dep" | "entry" | "reExport"): Uint8Array =>
      rebuildWithFrame(4, rowsOff, (raw) => {
        let pos = 0;
        const readVar = (): number => {
          let out = 0;
          let sh = 0;
          for (;;) {
            const b = raw[pos++];
            out += (b & 0x7f) * 2 ** sh;
            if ((b & 0x80) === 0) return out;
            sh += 7;
          }
        };
        readVar(); // startStep
        readVar(); // endStep
        const nameCount = readVar();
        for (let i = 0; i < nameCount; i += 1) {
          const len = readVar();
          pos += len;
        }
        readVar(); // fileCount
        readVar(); // pathId (src/app/main.ts)
        const fileMark = readVar();
        if ((fileMark & 0x03) === 2) readVar(); // authored text id
        const symCount = readVar();
        expect(symCount).toBe(1);
        readVar(); // sym.name
        readVar(); // sym.slug
        readVar(); // sym.kind
        const symMarkPos = pos;
        const symMark = readVar();
        if (target === "symbol") {
          // Bits 3 and 4 say an owner and reduced parameters follow (layout version 4); bit 5 is the first no reader knows.
          raw[symMarkPos] = symMark | 0x20;
          return raw;
        }
        if (symMark & 0x01) readVar(); // text id
        if (symMark & 0x02) {
          const fc = readVar();
          for (let i = 0; i < fc; i += 1) readVar();
        }
        const refCount = readVar();
        expect(refCount).toBe(2);
        for (let r = 0; r < refCount; r += 1) {
          pos += 1; // roleIdx
          const refMarkPos = pos;
          const refMark = readVar();
          if (r === 0 && target === "ref") {
            raw[refMarkPos] = refMark | 0x20;
            return raw;
          }
          readVar(); // type
          if (refMark & 0x01) readVar(); // parameter
          if (refMark & 0x08) readVar(); // to
          if (refMark & 0x10) readVar(); // toSymbol
        }
        const depCount = readVar();
        expect(depCount).toBe(2);
        for (let d = 0; d < depCount; d += 1) {
          readVar(); // label
          const depMarkPos = pos;
          const depMark = readVar();
          if (d === 0 && target === "dep") {
            return Buffer.concat([raw.subarray(0, depMarkPos), Buffer.from(encodeVarint(depMark | 0x80)), raw.subarray(pos)]);
          }
          if (depMark & 0x04) pos += 1; // basis
          if (depMark & 0x40) readVar(); // from
          if (depMark & 0x08) readVar(); // to
          if (depMark & 0x10) readVar(); // toSymbol
          if (depMark & 0x20) {
            const sc = readVar();
            for (let i = 0; i < sc; i += 1) readVar();
          }
        }
        const entryCount = readVar();
        expect(entryCount).toBe(1);
        readVar(); // reason
        const entryMarkPos = pos;
        const entryMark = readVar();
        if (target === "entry") {
          raw[entryMarkPos] = entryMark | 0x08;
          return raw;
        }
        if (entryMark & 0x01) readVar(); // symbol
        if (entryMark & 0x02) readVar(); // command
        if (entryMark & 0x04) readVar(); // declarer
        const reExpCount = readVar();
        expect(reExpCount).toBe(1);
        readVar(); // name
        const reExpMarkPos = pos;
        const reExpMark = readVar();
        if (target === "reExport") {
          raw[reExpMarkPos] = reExpMark | 0x10;
          return raw;
        }
        return raw;
      });

    for (const [label, pattern] of [
      ["symbol", /reserved symbolMark/u],
      ["ref", /reference sets reserved mark/u],
      ["dep", /dependency sets reserved mark/u],
      ["entry", /entry sets reserved mark/u],
      ["reExport", /re-export sets reserved mark/u]
    ] as const) {
      const opened = await openHistoryPack(memoryByteRangeSource(mutateRowsMark(label)));
      expect(opened.ok, label).toBe(true);
      if (opened.ok) await expect(opened.value.rowsAt(0)).rejects.toThrow(pattern);
    }

    // 15. varint53 > Number.MAX_SAFE_INTEGER (2^53 - 1) inside SHAPE_CHUNK fileBytes -> refused on shapeAt(0)
    const hugeVarint53 = rebuildWithFrame(3, shapeOff, (raw) => {
      // File 0 starts at byte 3: pathId(1B), archId(1B), symbols(1B), fileMark(1B=0x03), fileBytes(varint53 of 1200 = 2 bytes)
      // Replace 2-byte fileBytes with 8-byte varint53 > 2^53 - 1 (all 0x7f payload bits -> 56 bits set)
      const overMax = Buffer.from([0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0x7f]);
      return Buffer.concat([raw.subarray(0, 7), overMax, raw.subarray(9)]);
    });
    const r15 = await openHistoryPack(memoryByteRangeSource(hugeVarint53));
    expect(r15.ok).toBe(true);
    if (r15.ok) await expect(r15.value.shapeAt(0)).rejects.toThrow(/past 2\^53 - 1/u);

    // 16. Forged huge count inside SHAPE_CHUNK (fileCount = 100000 in tiny frame) -> refused immediately without OOM
    const forgedCount = rebuildWithFrame(3, shapeOff, (raw) =>
      Buffer.concat([raw.subarray(0, 2), Buffer.from(encodeVarint(100_000)), raw.subarray(3)])
    );
    const r16 = await openHistoryPack(memoryByteRangeSource(forgedCount));
    expect(r16.ok).toBe(true);
    if (r16.ok) await expect(r16.value.shapeAt(0)).rejects.toThrow(/claims 100000 items in/u);

    // 17. Unknown frame kind, unknown frame flags, and descriptor rawLength mismatch
    const wrongKind = baseBytes.slice();
    wrongKind[shapeOff] = 99;
    const r17a = await openHistoryPack(memoryByteRangeSource(wrongKind));
    expect(r17a.ok).toBe(true);
    if (r17a.ok) await expect(r17a.value.shapeAt(0)).rejects.toThrow(/kind 99, expected 3/u);

    const wrongFlags = baseBytes.slice();
    new DataView(wrongFlags.buffer).setUint32(shapeOff + 1, 7, true);
    const r17b = await openHistoryPack(memoryByteRangeSource(wrongFlags));
    expect(r17b.ok).toBe(true);
    if (r17b.ok) await expect(r17b.value.shapeAt(0)).rejects.toThrow(/does not match|unknown frame flags/u);

    // 18. Chunk-span nonzero start, chunk-span gap, and rowsChunks mismatch in INDEX -> refused on open
    const pEnd = pPos + oldP.length;
    const nonZeroStartIdx = idxRaw.slice();
    nonZeroStartIdx[pEnd + 1] = 1; // shape chunk 0 starts at 1 instead of 0
    const r18a = await openHistoryPack(memoryByteRangeSource(packModifiedIndex(nonZeroStartIdx)));
    expect(r18a.ok).toBe(false);
    if (!r18a.ok) expect(r18a.reason).toMatch(/starts at step 1, expected 0/u);

    // rowsChunks span mismatch against shapeChunks (use a 2-chunk pack to test both gap & rows mismatch cleanly)
    const twoChunk = await writeHistoryPack(sampleInput(), { chunkSteps: 1 });
    expect(twoChunk.ok).toBe(true);
    if (twoChunk.ok) {
      const openTwo = await openHistoryPack(memoryByteRangeSource(twoChunk.value));
      expect(openTwo.ok).toBe(true);
      if (openTwo.ok) {
        const twoView = new DataView(twoChunk.value.buffer, twoChunk.value.byteOffset, twoChunk.value.byteLength);
        const twoIdxOff = openTwo.value.footer.indexOffset;
        const twoIdxFlags = twoView.getUint32(twoIdxOff + 1, true);
        const twoIdxStored = twoView.getUint32(twoIdxOff + 9, true);
        const twoIdxRaw = twoIdxFlags === 1
          ? new Uint8Array(inflateRawSync(twoChunk.value.subarray(twoIdxOff + 45, twoIdxOff + 45 + twoIdxStored)))
          : twoChunk.value.subarray(twoIdxOff + 45, twoIdxOff + 45 + twoIdxStored);
        const packTwoIdx = (modRaw: Uint8Array): Uint8Array => {
          const hash = new Uint8Array(createHash("sha256").update(modRaw).digest());
          const frame = new Uint8Array(45 + modRaw.length);
          frame[0] = 6;
          new DataView(frame.buffer).setUint32(1, 0, true);
          new DataView(frame.buffer).setUint32(5, modRaw.length, true);
          new DataView(frame.buffer).setUint32(9, modRaw.length, true);
          frame.set(hash, 13);
          frame.set(modRaw, 45);
          const foot = new Uint8Array(HISTORY_FOOTER_BYTES);
          foot.set(HISTORY_FOOTER_SIGNATURE, 0);
          new DataView(foot.buffer).setUint32(8, HISTORY_PACK_VERSION, true);
          new DataView(foot.buffer).setUint32(12, twoChunk.value.length >>> 0, true);
          new DataView(foot.buffer).setUint32(16, Math.floor(twoChunk.value.length / 0x100000000), true);
          new DataView(foot.buffer).setUint32(20, frame.length, true);
          foot.set(hash, 24);
          return Buffer.concat([twoChunk.value, frame, foot]);
        };
        // Find shapeChunk 0 descriptor to locate shapeChunk 1 startStep right after it
        const sc0 = packDesc(openTwo.value.index.shapeChunks[0].frame);
        const sc0End = Buffer.from(twoIdxRaw).indexOf(sc0) + sc0.length;
        expect(twoIdxRaw[sc0End]).toBe(1); // shape chunk 1 startStep = 1
        expect(twoIdxRaw[sc0End + 1]).toBe(1); // shape chunk 1 endStep = 1
        // Gap: change chunk 1 startStep from 1 -> 2, endStep -> 2
        const gapped = twoIdxRaw.slice();
        gapped[sc0End] = 2;
        gapped[sc0End + 1] = 2;
        const r18b = await openHistoryPack(memoryByteRangeSource(packTwoIdx(gapped)));
        expect(r18b.ok).toBe(false);
        if (!r18b.ok) expect(r18b.reason).toMatch(/starts at step 2, expected 1/u);

        // rowsChunks mismatch: find rowsChunk 0 descriptor and alter its endStep
        const rc0 = packDesc(openTwo.value.index.rowsChunks[0].frame);
        const rc0Pos = Buffer.from(twoIdxRaw).indexOf(rc0);
        const rowsMismatch = twoIdxRaw.slice();
        rowsMismatch[rc0Pos - 1] = 1; // endStep 1 instead of 0
        const r18c = await openHistoryPack(memoryByteRangeSource(packTwoIdx(rowsMismatch)));
        expect(r18c.ok).toBe(false);
        if (!r18c.ok) expect(r18c.reason).toMatch(/does not match shape chunk/u);
      }
    }
  });
});
