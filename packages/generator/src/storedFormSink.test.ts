import * as fs from "node:fs/promises";
import * as os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { normalizeLiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import type { WorkspaceFileIndex } from "@live-documentation/engine/live-docs/adapters";
import { composeDependencies, composeSymbolBlocks, computePublicSymbolHeadingInfo } from "@live-documentation/engine/live-docs/compose";
import { buildWorkspaceIndexes } from "@live-documentation/engine/live-docs/discovery";
import { LINKS_SECTION, type LiveDoc } from "@live-documentation/engine/live-docs/document";
import { readLiveDocGraphWithHost } from "@live-documentation/engine/live-docs/graphFilesCore";
import { analyzeSourceFile } from "@live-documentation/engine/live-docs/sourceAnalysis";
import enginePath from "@live-documentation/engine/tooling/enginePath";
import { NODE_GRAMMAR_HOST } from "@live-documentation/engine/tooling/nodeGrammars";
import { NODE_FILE_HOST } from "@live-documentation/engine/tooling/nodeHost";
import type { FileHost, OutputSink } from "@live-documentation/engine/tooling/workspaceFiles";
import { comparePaths, graphOf, readScan, type ScanHead } from "@live-documentation/stored-form";

import { runLiveDocs, type ScanProgressEvent } from "./generatorCore";
import { createStoredFormCollector, liveDocToStoredFile, sanitizeStoredLink } from "./storedFormSink";

const REPO_ROOT = path.resolve(__dirname, "..", "..", "..");
const ESTATE_ROOT = path.join(REPO_ROOT, "tests", "integration", "programs", "csharp", "estate");

const LOCATION = { root: ".live-documentation", baseLayer: "source", extension: ".md" };

function createMemoryOutputSink(): OutputSink {
  const written = new Map<string, string>();
  const byCodeUnit = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
  return {
    async readText(absPath: string) {
      return written.get(enginePath.resolve(absPath));
    },
    async writeText(absPath: string, content: string) {
      written.set(enginePath.resolve(absPath), content);
    },
    async removeFile(absPath: string) {
      written.delete(enginePath.resolve(absPath));
    },
    async hasDirectory(absPath: string) {
      const prefix = `${enginePath.resolve(absPath)}/`;
      for (const file of written.keys()) {
        if (file.startsWith(prefix)) return true;
      }
      return false;
    },
    async listFiles(baseLayerRoot: string, extension: string) {
      const prefix = `${enginePath.resolve(baseLayerRoot)}/`;
      const out: string[] = [];
      for (const file of written.keys()) {
        if (file.startsWith(prefix) && file.endsWith(extension)) out.push(file);
      }
      return out.sort(byCodeUnit);
    }
  };
}

describe("sanitizeStoredLink", () => {
  it("keeps valid relative links and omits empty, absolute, backslash, bidi, or URI-scheme links", () => {
    expect(sanitizeStoredLink("b.ts.md#widget")).toBe("b.ts.md#widget");
    expect(sanitizeStoredLink("../package.json.md")).toBe("../package.json.md");
    expect(sanitizeStoredLink("#symbol-main")).toBe("#symbol-main");
    expect(sanitizeStoredLink("sub/a:b.ts.md")).toBe("sub/a:b.ts.md");
    expect(sanitizeStoredLink("./a:b.ts.md")).toBe("./a:b.ts.md");

    for (const bad of [
      undefined,
      "",
      "/etc/passwd",
      "\\server\\share",
      "a\\b.md",
      "C:/Users/foo.ts",
      "c:foo",
      "https://example.com/docs",
      "http://localhost:8080",
      "file:///etc/passwd",
      "javascript:alert(1)",
      "data:text/plain;base64,SGk=",
      "a\u0000b.md",
      "a\u202eb.md",
      " b.md",
      "b.md ",
      "java\tscript:alert(1)",
      "jav\nascript:alert(1)",
      "\u0001javascript:alert(1)",
      "a\u007fb.md"
    ]) {
      expect(sanitizeStoredLink(bad), String(bad)).toBeUndefined();
    }
  });
});

describe("liveDocToStoredFile & createStoredFormCollector", () => {
  it("maps rich LiveDoc facts faithfully, extracts Links documentation references, and sanitizes invalid links", async () => {
    const docA: LiveDoc = {
      codePath: "src/a.ts",
      layer: 4,
      archetype: "implementation",
      fileBytes: 1234,
      entries: [
        { reason: "program", symbol: { name: "main", link: "#main" } },
        { reason: "command", command: "build", declarer: { label: "package.json", link: "../package.json.md" } },
        { reason: "declared" }
      ],
      generatedAt: "2026-11-25T00:00:00.000Z",
      authored: "### Purpose\nEntry point.",
      description: "Entry point module extracted from source comments.\n\nOrchestrates widgets.",
      symbols: [
        {
          name: "main",
          slug: "main",
          kind: "function",
          flags: ["default"],
          source: { path: "../../src/a.ts", line: 10 },
          references: [
            { role: "Returns", types: [{ name: "Widget", link: "b.ts.md#widget", promise: true }] },
            {
              role: "Parameters",
              parameters: [
                { name: "items", types: [{ name: "Item", link: "b.ts.md#item", array: true }, { name: "string" }] }
              ]
            },
            { role: "Extends", types: [{ name: "Base", link: "https://evil.example/base" }] },
            { role: "Implements", types: [{ name: "IRunnable", link: "b.ts.md#irunnable" }] },
            { role: "Constraints", types: [{ name: "TKey", link: "" }] }
          ],
          sections: [
            { title: "Summary", body: ["Runs the app."] },
            {
              title: LINKS_SECTION,
              body: [
                "- [`Widget`](b.ts.md#widget)",
                "- [`BadArg`](b.ts.md#badarg) (exception) — when input is null",
                "- `UnresolvedRef`",
                "- [External Docs](https://example.com)",
                "- [`WebScheme`](https://example.com/x)"
              ]
            }
          ]
        }
      ],
      dependencies: [
        { label: "src/b.ts", link: "b.ts.md", qualifiers: ["type-only"] },
        { label: "external-pkg", symbols: ["foo"], qualifiers: [] },
        { label: "bad-scheme", link: "javascript:alert(1)", qualifiers: [] },
        { label: "bad-slash", link: "/abs/path.md", qualifiers: [] },
        { label: "bad-backslash", link: "dir\\file.md", qualifiers: [] }
      ],
      leftUnlinked: [{ reason: "paths several projects hold, left unlinked", names: ["~/Site.master", "~/Admin.master"] }],
      citedBy: [
        { label: "README.md", link: "../../README.md" },
        { label: "bad-cite", link: "file:///etc/passwd" }
      ],
      reExports: [
        { name: "Widget", slug: "widget-reexport", from: { label: "src/b.ts", link: "b.ts.md" }, flags: ["type-only"] },
        { name: "BadFrom", from: { label: "evil", link: "data:text/html,x" }, flags: [] }
      ]
    };

    const docB: LiveDoc = {
      codePath: "src/b.ts",
      layer: 4,
      archetype: "implementation",
      entries: [],
      authored: "### Purpose\nWidget.",
      symbols: [
        {
          name: "Widget",
          slug: "widget",
          kind: "class",
          flags: [],
          references: [],
          sections: []
        }
      ],
      dependencies: []
    };

    const storedA = liveDocToStoredFile(docA, ".live-documentation/source/src/a.ts.md", LOCATION);
    expect(storedA.codePath).toBe("src/a.ts");
    expect(storedA.fileBytes).toBe(1234);
    expect(storedA.description).toBe(docA.description);
    expect(storedA.symbols[0].documentation).toEqual([
      { name: "Widget", to: "src/b.ts", toSymbol: "widget" },
      { name: "BadArg", element: "exception", to: "src/b.ts", toSymbol: "badarg" },
      { name: "UnresolvedRef" },
      { name: "WebScheme" }
    ]);
    // Invalid links were cleanly omitted while preserving labels/qualifiers.
    expect(storedA.dependencies.find((d) => d.label === "bad-scheme")?.to).toBeUndefined();
    expect(storedA.dependencies.find((d) => d.label === "bad-slash")?.to).toBeUndefined();
    expect(storedA.dependencies.find((d) => d.label === "bad-backslash")?.to).toBeUndefined();
    expect(storedA.citedBy).toEqual([{ label: "README.md", link: "../../README.md" }]);
    expect(storedA.reExports?.[1].from).toBeUndefined();
    expect(storedA.symbols[0].references[2]).toEqual({ role: "Extends", types: [{ name: "Base" }] });
    expect(storedA.symbols[0].references[4]).toEqual({ role: "Constraints", types: [{ name: "TKey" }] });

    const head: ScanHead = {
      location: LOCATION,
      scanner: "live-documentation 0.0.0",
      leftOut: [{ reason: "pattern list", count: 5, detail: "node_modules/" }]
    };
    const chunks: Uint8Array[] = [];
    const collector = createStoredFormCollector(head, {
      onBytes: (chunk) => {
        chunks.push(chunk);
      }
    });
    // Add out of order; collector must sort by comparePaths.
    await collector.add(docB);
    await collector.add(docA);
    expect(collector.size()).toBe(2);

    const progress: Array<[number, number]> = [];
    const finished = await collector.finish((done, total) => progress.push([done, total]));

    expect(progress).toEqual([[1, 2], [2, 2]]);
    expect(chunks.reduce((sum, c) => sum + c.length, 0)).toBe(finished.bytes.length);

    const decoded = await readScan(finished.bytes);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) throw new Error(decoded.reason);
    const graph = graphOf(decoded.value);
    expect(graph.files["src/a.ts"].outbound).toEqual(["src/b.ts"]);
    expect(graph.files["src/b.ts"].inbound).toEqual(["src/a.ts"]);
    // What the doc says its file left unlinked goes through as it is, and is no line (2026-12-04).
    expect(graph.files["src/a.ts"].leftUnlinked).toEqual(docA.leftUnlinked);
    expect(graph.files["src/b.ts"].leftUnlinked).toBeUndefined();
    expect(graph.files["src/a.ts"].fileBytes).toBe(1234);
    expect(graph.files["src/b.ts"].fileBytes).toBeUndefined();
    expect(graph.files["src/a.ts"].description).toBe(docA.description);
    expect(graph.files["src/b.ts"].description).toBeUndefined();
    expect(graph.files["src/b.ts"].documentedBy).toEqual(["src/a.ts"]);
    expect(graph.files["src/a.ts"].documentation).toEqual([
      { label: "Widget", link: "./b.ts.md#widget", to: "src/b.ts", toSymbol: "widget", from: "main" },
      { label: "BadArg", element: "exception", link: "./b.ts.md#badarg", to: "src/b.ts", toSymbol: "badarg", from: "main" }
    ]);
  });

  it("round-trips percent-encoded filenames and self-references identically through v2 stored form", async () => {
    const specialPath = "src/R&D/plan (draft) #2? 100% é.ts";
    const encodedLink = "./R%26D/plan%20%28draft%29%20%232%3F%20100%25%20é.ts.md#symbol-plan";
    const docA: LiveDoc = {
      codePath: "src/a.ts",
      layer: 4,
      archetype: "implementation",
      entries: [],
      authored: "### Purpose\nCaller.",
      symbols: [
        {
          name: "run",
          slug: "symbol-run",
          kind: "function",
          flags: [],
          references: [
            { role: "Returns", types: [{ name: "Plan", link: encodedLink }, { name: "Self", link: "#symbol-self" }] }
          ],
          sections: [
            { title: LINKS_SECTION, body: [`- [\`Plan\`](${encodedLink})`, "- [`Self`](#symbol-self)"] }
          ]
        }
      ],
      dependencies: [
        { label: "plan", link: encodedLink, qualifiers: [] },
        { label: "self", link: "./a.ts.md#symbol-self", qualifiers: [] }
      ]
    };
    const docSpecial: LiveDoc = {
      codePath: specialPath,
      layer: 4,
      archetype: "implementation",
      entries: [],
      authored: "### Purpose\nSpecial path.",
      symbols: [{ name: "Plan", slug: "symbol-plan", kind: "class", flags: [], references: [], sections: [] }],
      dependencies: []
    };

    const head: ScanHead = { location: LOCATION, scanner: "live-documentation 0.0.0", leftOut: [] };
    const collector = createStoredFormCollector(head);
    await collector.add(docA);
    await collector.add(docSpecial);
    const { bytes } = await collector.finish();
    const decoded = await readScan(bytes);
    if (!decoded.ok) throw new Error(decoded.reason);
    const graph = graphOf(decoded.value);

    expect(graph.files["src/a.ts"].outbound).toEqual([specialPath]);
    expect(graph.files[specialPath].inbound).toEqual(["src/a.ts"]);
    expect(graph.files["src/a.ts"].dependencies).toEqual([
      { label: "plan", link: encodedLink, qualifiers: [] },
      { label: "self", link: "./a.ts.md#symbol-self", qualifiers: [] }
    ]);
    expect(graph.files["src/a.ts"].edges).toEqual([
      { kind: "import", label: "plan", link: encodedLink, to: specialPath, toSymbol: "symbol-plan" },
      { kind: "import", label: "self", link: "./a.ts.md#symbol-self", to: "src/a.ts", toSymbol: "symbol-self" },
      { kind: "returns", label: "Plan", link: encodedLink, to: specialPath, toSymbol: "symbol-plan", from: "symbol-run" },
      { kind: "returns", label: "Self", link: "#symbol-self", to: "src/a.ts", toSymbol: "symbol-self", from: "symbol-run" }
    ]);
    expect(graph.files["src/a.ts"].documentation).toEqual([
      { label: "Plan", link: encodedLink, to: specialPath, toSymbol: "symbol-plan", from: "symbol-run" },
      { label: "Self", link: "#symbol-self", to: "src/a.ts", toSymbol: "symbol-self", from: "symbol-run" }
    ]);
  });

  it("told the paths it will be given, writes each file once those before it have come, to the same bytes", async () => {
    const head: ScanHead = { location: LOCATION, scanner: "live-documentation 0.0.0", leftOut: [] };
    const docOf = (codePath: string): LiveDoc => ({ codePath, layer: 4, entries: [], authored: "### Purpose\nTest.", symbols: [], dependencies: [] });
    // More files than one section of records holds (256), so that a section is set down while files still come; in UTF-16
    // order, as a run meets them, with the astral and the private-use names that UTF-8 orders the other way round, and
    // one file the run could not map.
    const paths = [...Array.from({ length: 600 }, (_, i) => `src/f${String(i).padStart(3, "0")}.ts`), "src/😀.ts", "src/.ts", "src/＀.ts"];
    paths.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    const unmapped = "src/f007.ts";

    const holding = createStoredFormCollector(head);
    for (const codePath of paths) if (codePath !== unmapped) await holding.add(docOf(codePath));
    const held = await holding.finish();

    const chunks: number[] = [];
    let arrived = 0;
    const streaming = createStoredFormCollector(head, { paths, onBytes: () => void chunks.push(arrived) });
    for (const codePath of paths) {
      arrived += 1;
      if (codePath === unmapped) await streaming.pass(codePath);
      else await streaming.add(docOf(codePath));
    }
    expect(streaming.size()).toBe(paths.length - 1);
    // The signature, the head and the first section of records were set down before the last file came.
    expect(chunks.filter((at) => at < paths.length).length).toBeGreaterThanOrEqual(3);
    const streamed = await streaming.finish();
    expect(Buffer.compare(Buffer.from(streamed.bytes), Buffer.from(held.bytes))).toBe(0);

    // A file it cannot place fails the finish, as the writer's refusal of a file out of order did when every file waited.
    const unexpected = createStoredFormCollector(head, { paths: ["a.ts"] });
    await unexpected.add(docOf("b.ts"));
    await expect(unexpected.finish()).rejects.toThrow("was not told to expect");
    const twice = createStoredFormCollector(head, { paths: ["a.ts", "b.ts"] });
    await twice.add(docOf("a.ts"));
    await twice.add(docOf("a.ts"));
    await twice.add(docOf("b.ts"));
    await expect(twice.finish()).rejects.toThrow("given \"a.ts\" twice");
    const twiceHeld = createStoredFormCollector(head);
    await twiceHeld.add(docOf("a.ts"));
    await twiceHeld.add(docOf("a.ts"));
    await expect(twiceHeld.finish()).rejects.toThrow("given \"a.ts\" twice");
  });

  it("sorts non-BMP filenames in canonical UTF-8 comparePaths order rather than UTF-16 order", async () => {
    const head: ScanHead = { location: LOCATION, scanner: "live-documentation 0.0.0", leftOut: [] };
    const collector = createStoredFormCollector(head);

    // U+1F600 (UTF-16 surrogate 0xD83D) sorts BEFORE U+E000 in UTF-16, but AFTER U+E000 and U+FF00 in UTF-8!
    const paths = ["src/😀.ts", "src/\uFF00.ts", "src/\uE000.ts", "src/a.ts"];
    expect("src/😀.ts" < "src/\uE000.ts").toBe(true);
    expect(comparePaths("src/\uE000.ts", "src/😀.ts")).toBeLessThan(0);

    for (const codePath of paths) {
      await collector.add({
        codePath,
        layer: 4,
        entries: [],
        authored: "### Purpose\nTest.",
        symbols: [],
        dependencies: []
      });
    }

    const finished = await collector.finish();
    const decoded = await readScan(finished.bytes);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) throw new Error(decoded.reason);
    expect(decoded.value.files.map((f) => f.codePath)).toEqual([
      "src/a.ts",
      "src/\uE000.ts",
      "src/\uFF00.ts",
      "src/😀.ts"
    ]);
  });

  it("preserves distinct toSymbol anchors for duplicate Markdown headings through liveDocToStoredFile and v2 stored form", async () => {
    const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), "stored-form-md-"));
    try {
      await fs.mkdir(path.join(tmpRoot, "docs"), { recursive: true });
      const docAPath = path.join(tmpRoot, "docs", "a.md");
      const docBPath = path.join(tmpRoot, "docs", "b.md");
      await fs.writeFile(docAPath, "# Guide\n\n## Overview\nFirst.\n\n## Overview\nSecond.\n", "utf8");
      await fs.writeFile(docBPath, "# Index\n\nLinks: [one](./a.md#overview) and [two](./a.md#overview-1).\n", "utf8");

      const fileIndex: WorkspaceFileIndex = new Set(["docs/a.md", "docs/b.md"]);
      const liveDocsRoot = `${LOCATION.root}/${LOCATION.baseLayer}`;
      const { symbols: symbolIndex } = await buildWorkspaceIndexes({
        targetFiles: [docAPath, docBPath],
        workspaceRoot: tmpRoot,
        liveDocsRoot,
        docExtension: LOCATION.extension,
        fileIndex
      });

      const analysisA = await analyzeSourceFile(docAPath, tmpRoot, fileIndex, symbolIndex);
      const analysisB = await analyzeSourceFile(docBPath, tmpRoot, fileIndex, symbolIndex);
      const headingsA = computePublicSymbolHeadingInfo(analysisA.symbols);
      const headingsB = computePublicSymbolHeadingInfo(analysisB.symbols);
      const liveDocsRootAbs = path.resolve(tmpRoot, liveDocsRoot);
      const docDirB = path.dirname(path.resolve(liveDocsRootAbs, `docs/b.md${LOCATION.extension}`));

      const docA: LiveDoc = {
        codePath: "docs/a.md",
        layer: 4,
        archetype: "document",
        entries: [],
        authored: "### Purpose\nGuide.",
        symbols: composeSymbolBlocks({
          headings: headingsA,
          docDir: path.dirname(path.resolve(liveDocsRootAbs, `docs/a.md${LOCATION.extension}`)),
          sourceAbsolute: docAPath,
          sourceRelativePath: "docs/a.md",
          symbolIndex,
          liveDocsRootAbsolute: liveDocsRootAbs
        }),
        dependencies: []
      };
      const docB: LiveDoc = {
        codePath: "docs/b.md",
        layer: 4,
        archetype: "document",
        entries: [],
        authored: "### Purpose\nIndex.",
        symbols: composeSymbolBlocks({
          headings: headingsB,
          docDir: docDirB,
          sourceAbsolute: docBPath,
          sourceRelativePath: "docs/b.md",
          symbolIndex,
          liveDocsRootAbsolute: liveDocsRootAbs
        }),
        dependencies: composeDependencies({
          analysis: analysisB,
          docDir: docDirB,
          liveDocsRootAbsolute: liveDocsRootAbs,
          docExtension: LOCATION.extension,
          headings: headingsB,
          symbolIndex
        })
      };

      const storedB = liveDocToStoredFile(docB, `${liveDocsRoot}/docs/b.md${LOCATION.extension}`, LOCATION);
      expect(storedB.archetype).toBe("document");
      expect(storedB.dependencies.map((d) => ({ to: d.to, toSymbol: d.toSymbol }))).toEqual([
        { to: "docs/a.md", toSymbol: headingsA[1].slug },
        { to: "docs/a.md", toSymbol: headingsA[2].slug }
      ]);
      expect(headingsA[1].slug).not.toBe(headingsA[2].slug);

      const collector = createStoredFormCollector({ location: LOCATION, scanner: "live-documentation 0.0.0", leftOut: [] });
      await collector.add(docA);
      await collector.add(docB);
      const { bytes } = await collector.finish();
      const decoded = await readScan(bytes);
      expect(decoded.ok).toBe(true);
      if (!decoded.ok) throw new Error(decoded.reason);
      const graph = graphOf(decoded.value);
      expect(graph.files["docs/b.md"].edges.map((e) => ({ to: e.to, toSymbol: e.toSymbol }))).toEqual([
        { to: "docs/a.md", toSymbol: headingsA[1].slug },
        { to: "docs/a.md", toSymbol: headingsA[2].slug }
      ]);
    } finally {
      await fs.rm(tmpRoot, { recursive: true, force: true });
    }
  });
});

describe("runLiveDocs with storedForm + live progress on the estate fixture", () => {
  it("produces stored-form bytes whose graph matches markdown Live Docs identically and emits live progress", async () => {
    const fixedNow = (): Date => new Date("2026-11-25T00:00:00.000Z");
    const config = normalizeLiveDocumentationConfig({
      root: ".live-documentation",
      baseLayer: "source",
      extension: ".md",
      exclude: ["expected/**"]
    });
    const silentLogger = { info: () => undefined, warn: () => undefined, error: () => undefined };

    // 1. Run structured-fact storedForm scan WITHOUT host.output (just like the browser scanning page).
    const events: ScanProgressEvent[] = [];
    const hostWithoutOutput: FileHost = {
      read: NODE_FILE_HOST.read,
      head: NODE_FILE_HOST.head,
      size: NODE_FILE_HOST.size,
      entries: NODE_FILE_HOST.entries,
      grammars: NODE_GRAMMAR_HOST
    };
    const storedRun = await runLiveDocs({
      workspaceRoot: ESTATE_ROOT,
      config,
      host: hostWithoutOutput,
      now: fixedNow,
      logger: silentLogger,
      storedForm: {
        scanner: "live-documentation 0.0.0",
        skipMarkdownOutput: true
      },
      onProgress: (event) => events.push(event)
    });

    expect(storedRun.failed).toEqual([]);
    expect(storedRun.processed).toBeGreaterThan(20);
    expect(storedRun.storedFormBytes).toBeInstanceOf(Uint8Array);
    expect(storedRun.storedFormBytes!.byteLength).toBeGreaterThan(100);

    // 2. Verify live progress events fired across listing, indexing, reading, and writing monotonically.
    const listing = events.filter((e): e is Extract<ScanProgressEvent, { phase: "listing" }> => e.phase === "listing");
    const indexing = events.filter((e): e is Extract<ScanProgressEvent, { phase: "indexing" }> => e.phase === "indexing");
    const reading = events.filter((e): e is Extract<ScanProgressEvent, { phase: "reading" }> => e.phase === "reading");
    const writing = events.filter((e): e is Extract<ScanProgressEvent, { phase: "writing" }> => e.phase === "writing");

    expect(listing.length).toBeGreaterThan(0);
    expect(listing[listing.length - 1].listed).toBeGreaterThanOrEqual(storedRun.processed);
    for (let i = 1; i < listing.length; i += 1) {
      expect(listing[i].listed).toBeGreaterThanOrEqual(listing[i - 1].listed);
    }

    // The first pass counts the files whose text has been taken in, from none, one more at each event, whichever asks
    // for a file first (the index pass, or a reader's table built over every file of its language): 2026-12-03.
    expect(indexing.length).toBe(storedRun.processed + 1);
    expect(indexing[0]).toEqual({ phase: "indexing", done: 0, total: storedRun.processed });
    for (let i = 1; i < indexing.length; i += 1) {
      expect(indexing[i].done).toBe(indexing[i - 1].done + 1);
      expect(indexing[i].total).toBe(storedRun.processed);
    }

    expect(reading.length).toBe(storedRun.processed);
    expect(reading[0].done).toBe(1);
    expect(reading[reading.length - 1].done).toBe(storedRun.processed);
    expect(reading[reading.length - 1].total).toBe(storedRun.processed);
    for (let i = 1; i < reading.length; i += 1) {
      expect(reading[i].done).toBe(reading[i - 1].done + 1);
    }

    // Each file's facts are written as the files before it have come, while the files are read (2026-12-04), so that
    // the writing phase says the whole once, as the last section is set down.
    expect(writing.length).toBeGreaterThan(0);
    expect(writing[writing.length - 1]).toEqual({ phase: "writing", done: storedRun.processed, total: storedRun.processed });

    // 3. Decode stored-form bytes and derive graph.
    const decoded = await readScan(storedRun.storedFormBytes!);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) throw new Error(decoded.reason);
    const storedGraph = graphOf(decoded.value);

    // 4. Run standard markdown Live Docs generation into an in-memory OutputSink and derive its graph.
    const output = createMemoryOutputSink();
    const markdownRun = await runLiveDocs({
      workspaceRoot: ESTATE_ROOT,
      config,
      host: { ...hostWithoutOutput, output },
      now: fixedNow,
      logger: silentLogger
    });
    expect(markdownRun.failed).toEqual([]);
    const markdownGraph = await readLiveDocGraphWithHost({ workspaceRoot: ESTATE_ROOT, config, output });

    // 5. Assert 1:1 graph fidelity between storedFormBytes and markdown Live Docs.
    const storedKeys = Object.keys(storedGraph.files).sort();
    const markdownKeys = Object.keys(markdownGraph.files).sort();
    expect(storedKeys).toEqual(markdownKeys);

    for (const key of markdownKeys) {
      const sf = storedGraph.files[key];
      const mf = markdownGraph.files[key];
      expect(sf.codePath, key).toBe(mf.codePath);
      expect(sf.docPath, key).toBe(mf.docPath);
      expect(sf.layer, key).toBe(mf.layer);
      expect(sf.archetype, key).toBe(mf.archetype);
      expect(sf.entries, key).toEqual(mf.entries);
      expect(sf.outbound, key).toEqual(mf.outbound);
      expect(sf.inbound, key).toEqual(mf.inbound);
      expect(sf.documentedBy, key).toEqual(mf.documentedBy);
      expect(sf.documentation, key).toEqual(mf.documentation);
      expect(sf.edges, key).toEqual(mf.edges);
      expect(sf.symbols, key).toEqual(mf.symbols);
      expect(sf.dependencies, key).toEqual(mf.dependencies);
      expect(sf.citedBy, key).toEqual(mf.citedBy);
      expect(sf.reExports, key).toEqual(mf.reExports);
      expect(sf.leftUnlinked, key).toEqual(mf.leftUnlinked);
      expect(sf.fileBytes, key).toBe(mf.fileBytes);
      expect(typeof sf.fileBytes, key).toBe("number");
      expect(sf.fileBytes!, key).toBeGreaterThanOrEqual(0);
    }
  }, 60_000);
});
