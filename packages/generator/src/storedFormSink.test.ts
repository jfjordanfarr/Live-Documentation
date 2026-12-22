import * as fs from "node:fs/promises";
import * as os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { normalizeLiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import type { WorkspaceFileIndex } from "@live-documentation/engine/live-docs/adapters";
import { composeDependencies, composeSymbolBlocks, computePublicSymbolHeadingInfo } from "@live-documentation/engine/live-docs/compose";
import { buildWorkspaceIndexes } from "@live-documentation/engine/live-docs/discovery";
import { LINKS_SECTION, parseLiveDoc } from "@live-documentation/engine/live-docs/document";
import { docPathOf, renderStoredFileMarkdown } from "@live-documentation/engine/live-docs/export";
import { deriveLiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { analyzeSourceFile } from "@live-documentation/engine/live-docs/sourceAnalysis";
import { NODE_GRAMMAR_HOST } from "@live-documentation/engine/tooling/nodeGrammars";
import { NODE_FILE_HOST } from "@live-documentation/engine/tooling/nodeHost";
import type { FileHost } from "@live-documentation/engine/tooling/workspaceFiles";
import { comparePaths, graphOf, readScan, type ScanHead, type StoredFile } from "@live-documentation/stored-form";

import { withoutExportedParts } from "../../../scripts/oracle/exported-parts";
import { runLiveDocs, type ScanProgressEvent } from "./generatorCore";
import { createStoredFormCollector } from "./storedFormSink";

const REPO_ROOT = path.resolve(__dirname, "..", "..", "..");
const ESTATE_ROOT = path.join(REPO_ROOT, "tests", "integration", "programs", "csharp", "estate");

const HEAD: ScanHead = {
  root: ".live-documentation",
  scanner: "live-documentation 0.0.0",
  leftOut: []
};

describe("createStoredFormCollector", () => {
  it("streams rich canonical StoredFile facts faithfully into .fpk and derives the graph", async () => {
    const fileA: StoredFile = {
      codePath: "src/a.ts",
      archetype: "implementation",
      fileBytes: 1234,
      entries: [
        { reason: "program", symbol: { name: "main", slug: "main" } },
        { reason: "command", command: "build", declarer: "package.json" },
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
          sourceLine: 10,
          references: [
            { role: "Returns", types: [{ name: "Widget", to: "src/b.ts", toSymbol: "widget", promise: true }] },
            {
              role: "Parameters",
              parameters: [
                { name: "items", types: [{ name: "Item", to: "src/b.ts", toSymbol: "item", array: true }, { name: "string" }] }
              ]
            },
            { role: "Extends", types: [{ name: "Base" }] },
            { role: "Implements", types: [{ name: "IRunnable", to: "src/b.ts", toSymbol: "irunnable" }] },
            { role: "Constraints", types: [{ name: "TKey" }] }
          ],
          sections: [
            { title: "Summary", body: ["Runs the app."] },
            {
              title: LINKS_SECTION,
              body: [
                "- [`Widget`](./b.ts#widget)",
                "- [`BadArg`](./b.ts#badarg) (exception) — when input is null",
                "- `UnresolvedRef`",
                "- [External Docs](https://example.com)"
              ]
            }
          ],
          documentation: [
            { name: "Widget", to: "src/b.ts", toSymbol: "widget" },
            { name: "BadArg", element: "exception", to: "src/b.ts", toSymbol: "badarg" },
            { name: "UnresolvedRef" }
          ]
        }
      ],
      dependencies: [
        { label: "src/b.ts", to: "src/b.ts", qualifiers: ["type-only"] },
        { label: "external-pkg", symbols: ["foo"], qualifiers: [] }
      ],
      leftUnlinked: [{ reason: "paths several projects hold, left unlinked", names: ["~/Site.master", "~/Admin.master"] }],
      citedBy: ["README.md"],
      reExports: [
        { name: "Widget", slug: "widget-reexport", from: { label: "src/b.ts", to: "src/b.ts" }, flags: ["type-only"] }
      ]
    };

    const fileB: StoredFile = {
      codePath: "src/b.ts",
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
          sections: [],
          documentation: []
        }
      ],
      dependencies: []
    };

    const head: ScanHead = {
      root: ".live-documentation",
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
    await collector.add(fileB);
    await collector.add(fileA);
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
    expect(graph.files["src/a.ts"].leftUnlinked).toEqual(fileA.leftUnlinked);
    expect(graph.files["src/b.ts"].leftUnlinked).toBeUndefined();
    expect(graph.files["src/a.ts"].fileBytes).toBe(1234);
    expect(graph.files["src/b.ts"].fileBytes).toBeUndefined();
    expect(graph.files["src/a.ts"].description).toBe(fileA.description);
    expect(graph.files["src/b.ts"].description).toBeUndefined();
    expect(graph.files["src/b.ts"].documentedBy).toEqual(["src/a.ts"]);
    expect(graph.files["src/a.ts"].documentation).toEqual([
      { label: "Widget", to: "src/b.ts", toSymbol: "widget", from: "main" },
      { label: "BadArg", element: "exception", to: "src/b.ts", toSymbol: "badarg", from: "main" }
    ]);
  });

  it("writes a name that holds half a surrogate pair with the replacement character, and never stops the scan for it", async () => {
    const collector = createStoredFormCollector({ root: ".live-documentation", scanner: "test", leftOut: [] });
    const file: StoredFile = {
      codePath: "odd.json", entries: [], authored: "", dependencies: [],
      symbols: [{ name: "a\ud800b", kind: "key", flags: [], references: [], sections: [], documentation: [], parts: [{ name: "c\udc00", type: "string" }, { name: "whole \u{1f600}" }] }]
    };
    await collector.add(file);
    const read = await readScan((await collector.finish()).bytes);
    expect(read.ok, read.ok ? "" : read.reason).toBe(true);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.files[0].symbols[0]).toMatchObject({ name: "a\ufffdb", parts: [{ name: "c\ufffd", type: "string" }, { name: "whole \u{1f600}" }] });
    expect(file.symbols[0].name, "the caller's own facts are left as they were").toBe("a\ud800b");
  });

  it("round-trips special filenames and self-references identically through .fpk", async () => {
    const specialPath = "src/R&D/plan (draft) #2? 100% é.ts";
    const fileA: StoredFile = {
      codePath: "src/a.ts",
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
            { role: "Returns", types: [{ name: "Plan", to: specialPath, toSymbol: "symbol-plan" }, { name: "Self", to: "src/a.ts", toSymbol: "symbol-self" }] }
          ],
          sections: [],
          documentation: [
            { name: "Plan", to: specialPath, toSymbol: "symbol-plan" },
            { name: "Self", to: "src/a.ts", toSymbol: "symbol-self" }
          ]
        }
      ],
      dependencies: [
        { label: "plan", to: specialPath, toSymbol: "symbol-plan", qualifiers: [] },
        { label: "self", to: "src/a.ts", toSymbol: "symbol-self", qualifiers: [] }
      ]
    };
    const fileSpecial: StoredFile = {
      codePath: specialPath,
      archetype: "implementation",
      entries: [],
      authored: "### Purpose\nSpecial path.",
      symbols: [{ name: "Plan", slug: "symbol-plan", kind: "class", flags: [], references: [], sections: [], documentation: [] }],
      dependencies: []
    };

    const collector = createStoredFormCollector(HEAD);
    await collector.add(fileA);
    await collector.add(fileSpecial);
    const { bytes } = await collector.finish();
    const decoded = await readScan(bytes);
    if (!decoded.ok) throw new Error(decoded.reason);
    const graph = graphOf(decoded.value);

    expect(graph.files["src/a.ts"].outbound).toEqual([specialPath]);
    expect(graph.files[specialPath].inbound).toEqual(["src/a.ts"]);
    expect(graph.files["src/a.ts"].dependencies).toEqual([
      { label: "plan", to: specialPath, toSymbol: "symbol-plan", qualifiers: [] },
      { label: "self", to: "src/a.ts", toSymbol: "symbol-self", qualifiers: [] }
    ]);
    expect(graph.files["src/a.ts"].edges).toEqual([
      { kind: "import", label: "plan", to: specialPath, toSymbol: "symbol-plan" },
      { kind: "import", label: "self", to: "src/a.ts", toSymbol: "symbol-self" },
      { kind: "returns", label: "Plan", to: specialPath, toSymbol: "symbol-plan", from: "symbol-run" },
      { kind: "returns", label: "Self", to: "src/a.ts", toSymbol: "symbol-self", from: "symbol-run" }
    ]);
    expect(graph.files["src/a.ts"].documentation).toEqual([
      { label: "Plan", to: specialPath, toSymbol: "symbol-plan", from: "symbol-run" },
      { label: "Self", to: "src/a.ts", toSymbol: "symbol-self", from: "symbol-run" }
    ]);
  });

  it("told the paths it will be given, writes each file once those before it have come, to the same bytes", async () => {
    const fileOf = (codePath: string): StoredFile => ({ codePath, entries: [], authored: "### Purpose\nTest.", symbols: [], dependencies: [] });
    const paths = [...Array.from({ length: 600 }, (_, i) => `src/f${String(i).padStart(3, "0")}.ts`), "src/😀.ts", "src/.ts", "src/＀.ts"];
    paths.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    const unmapped = "src/f007.ts";

    const holding = createStoredFormCollector(HEAD);
    for (const codePath of paths) if (codePath !== unmapped) await holding.add(fileOf(codePath));
    const held = await holding.finish();

    const chunks: number[] = [];
    let arrived = 0;
    const streaming = createStoredFormCollector(HEAD, { paths, onBytes: () => void chunks.push(arrived) });
    for (const codePath of paths) {
      arrived += 1;
      if (codePath === unmapped) await streaming.pass(codePath);
      else await streaming.add(fileOf(codePath));
    }
    expect(streaming.size()).toBe(paths.length - 1);
    expect(chunks.filter((at) => at < paths.length).length).toBeGreaterThanOrEqual(3);
    const streamed = await streaming.finish();
    expect(Buffer.compare(Buffer.from(streamed.bytes), Buffer.from(held.bytes))).toBe(0);

    const unexpected = createStoredFormCollector(HEAD, { paths: ["a.ts"] });
    await unexpected.add(fileOf("b.ts"));
    await expect(unexpected.finish()).rejects.toThrow("was not told to expect");
    const twice = createStoredFormCollector(HEAD, { paths: ["a.ts", "b.ts"] });
    await twice.add(fileOf("a.ts"));
    await twice.add(fileOf("a.ts"));
    await twice.add(fileOf("b.ts"));
    await expect(twice.finish()).rejects.toThrow("given \"a.ts\" twice");
    const twiceHeld = createStoredFormCollector(HEAD);
    await twiceHeld.add(fileOf("a.ts"));
    await twiceHeld.add(fileOf("a.ts"));
    await expect(twiceHeld.finish()).rejects.toThrow("given \"a.ts\" twice");
  });

  it("sorts non-BMP filenames in canonical UTF-8 comparePaths order rather than UTF-16 order", async () => {
    const collector = createStoredFormCollector(HEAD);

    const paths = ["src/😀.ts", "src/\uFF00.ts", "src/\uE000.ts", "src/a.ts"];
    expect("src/😀.ts" < "src/\uE000.ts").toBe(true);
    expect(comparePaths("src/\uE000.ts", "src/😀.ts")).toBeLessThan(0);

    for (const codePath of paths) {
      await collector.add({
        codePath,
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

  it("preserves distinct toSymbol anchors for duplicate Markdown headings through compose and .fpk", async () => {
    const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), "stored-form-md-"));
    try {
      await fs.mkdir(path.join(tmpRoot, "docs"), { recursive: true });
      const docAPath = path.join(tmpRoot, "docs", "a.md");
      const docBPath = path.join(tmpRoot, "docs", "b.md");
      await fs.writeFile(docAPath, "# Guide\n\n## Overview\nFirst.\n\n## Overview\nSecond.\n", "utf8");
      await fs.writeFile(docBPath, "# Index\n\nLinks: [one](./a.md#overview) and [two](./a.md#overview-1).\n", "utf8");

      const fileIndex: WorkspaceFileIndex = new Set(["docs/a.md", "docs/b.md"]);
      const { symbols: symbolIndex } = await buildWorkspaceIndexes({
        targetFiles: [docAPath, docBPath],
        workspaceRoot: tmpRoot,
        fileIndex
      });

      const analysisA = await analyzeSourceFile(docAPath, tmpRoot, fileIndex, symbolIndex);
      const analysisB = await analyzeSourceFile(docBPath, tmpRoot, fileIndex, symbolIndex);
      const headingsA = computePublicSymbolHeadingInfo(analysisA.symbols);
      const headingsB = computePublicSymbolHeadingInfo(analysisB.symbols);

      const fileA: StoredFile = {
        codePath: "docs/a.md",
        archetype: "document",
        entries: [],
        authored: "### Purpose\nGuide.",
        symbols: composeSymbolBlocks({ headings: headingsA, sourceRelativePath: "docs/a.md", symbolIndex }),
        dependencies: []
      };
      const fileB: StoredFile = {
        codePath: "docs/b.md",
        archetype: "document",
        entries: [],
        authored: "### Purpose\nIndex.",
        symbols: composeSymbolBlocks({ headings: headingsB, sourceRelativePath: "docs/b.md", symbolIndex }),
        dependencies: composeDependencies({ analysis: analysisB, headings: headingsB, symbolIndex })
      };

      expect(fileB.dependencies.map((d) => ({ to: d.to, toSymbol: d.toSymbol }))).toEqual([
        { to: "docs/a.md", toSymbol: headingsA[1].slug },
        { to: "docs/a.md", toSymbol: headingsA[2].slug }
      ]);
      expect(headingsA[1].slug).not.toBe(headingsA[2].slug);

      const collector = createStoredFormCollector(HEAD);
      await collector.add(fileA);
      await collector.add(fileB);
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
  it("produces stored-form bytes whose graph matches exported Markdown Live Docs identically and emits live progress", async () => {
    const config = normalizeLiveDocumentationConfig({
      root: ".live-documentation",
      exclude: ["expected/**"]
    });
    const exportLocation = { root: ".live-documentation", extension: ".md" };
    const silentLogger = { info: () => undefined, warn: () => undefined, error: () => undefined };

    const events: ScanProgressEvent[] = [];
    const directDocs: Array<{ docPath: string; doc: ReturnType<typeof parseLiveDoc> }> = [];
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
      logger: silentLogger,
      storedForm: {
        scanner: "live-documentation 0.0.0"
      },
      onFile: (file) => {
        directDocs.push({
          docPath: docPathOf(exportLocation, file.codePath),
          doc: parseLiveDoc(renderStoredFileMarkdown(file, exportLocation))
        });
      },
      onProgress: (event) => events.push(event)
    });

    expect(storedRun.failed).toEqual([]);
    expect(storedRun.processed).toBeGreaterThan(20);
    expect(storedRun.storedFormBytes).toBeInstanceOf(Uint8Array);
    expect(storedRun.storedFormBytes.byteLength).toBeGreaterThan(100);

    const listing = events.filter((e): e is Extract<ScanProgressEvent, { phase: "listing" }> => e.phase === "listing");
    const indexing = events.filter((e): e is Extract<ScanProgressEvent, { phase: "indexing" }> => e.phase === "indexing");
    const reading = events.filter((e): e is Extract<ScanProgressEvent, { phase: "reading" }> => e.phase === "reading");
    const writing = events.filter((e): e is Extract<ScanProgressEvent, { phase: "writing" }> => e.phase === "writing");

    expect(listing.length).toBeGreaterThan(0);
    expect(listing[listing.length - 1].listed).toBeGreaterThanOrEqual(storedRun.processed);
    for (let i = 1; i < listing.length; i += 1) {
      expect(listing[i].listed).toBeGreaterThanOrEqual(listing[i - 1].listed);
    }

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

    expect(writing.length).toBeGreaterThan(0);
    expect(writing[writing.length - 1]).toEqual({ phase: "writing", done: storedRun.processed, total: storedRun.processed });

    const decoded = await readScan(storedRun.storedFormBytes);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) throw new Error(decoded.reason);
    const compared = withoutExportedParts(deriveLiveDocGraph(directDocs, exportLocation), graphOf(decoded.value));
    const { read: markdownGraph, stored: storedGraph } = compared;
    expect(compared.symbols).toBeGreaterThan(20);

    const storedKeys = Object.keys(storedGraph.files).sort();
    const markdownKeys = Object.keys(markdownGraph.files).sort();
    expect(storedKeys).toEqual(markdownKeys);

    for (const key of markdownKeys) {
      const sf = storedGraph.files[key];
      const mf = markdownGraph.files[key];
      expect(sf.codePath, key).toBe(mf.codePath);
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
