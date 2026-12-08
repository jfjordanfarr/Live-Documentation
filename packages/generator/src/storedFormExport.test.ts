import * as fs from "node:fs";
import { isBuiltin } from "node:module";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { normalizeLiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import { LINKS_SECTION, parseLiveDoc } from "@live-documentation/engine/live-docs/document";
import { deriveLiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { readLiveDocGraphWithHost } from "@live-documentation/engine/live-docs/graphFilesCore";
import enginePath from "@live-documentation/engine/tooling/enginePath";
import { NODE_GRAMMAR_HOST } from "@live-documentation/engine/tooling/nodeGrammars";
import { NODE_FILE_HOST } from "@live-documentation/engine/tooling/nodeHost";
import type { FileHost, OutputSink } from "@live-documentation/engine/tooling/workspaceFiles";
import {
  docLinkOf,
  docPathOf,
  graphOf,
  readScan,
  writeScan,
  type Location,
  type Scan,
  type StoredFile
} from "@live-documentation/stored-form";

import { runLiveDocs } from "./generatorCore";
import {
  checkExportPaths,
  renderStoredFileMarkdown,
  storedFileToLiveDoc,
  validateExportLocation
} from "./storedFormExport";

const REPO_ROOT = path.resolve(__dirname, "..", "..", "..");
const ESTATE_ROOT = path.join(REPO_ROOT, "tests", "integration", "programs", "csharp", "estate");
const LOCATION: Location = { root: ".live-documentation", baseLayer: "source", extension: ".md" };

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

describe("storedFormExport: storedFileToLiveDoc & renderStoredFileMarkdown", () => {
  it("imports zero Node built-in modules so browser bundles require no Node stand-ins", () => {
    const source = fs.readFileSync(path.join(__dirname, "storedFormExport.ts"), "utf8");
    const specifiers = [...source.matchAll(/(?:from|import)\s+["']([^"']+)["']/gu)].map((match) => match[1]);
    expect(specifiers.length).toBeGreaterThan(0);
    expect(specifiers.filter((spec) => isBuiltin(spec))).toEqual([]);
  });

  it("round-trips the Estate sample from .fpk back to Markdown with 1:1 graph equality against both graphOf(scan) and Markdown generation", async () => {
    const fixedNow = (): Date => new Date("2026-12-08T00:00:00.000Z");
    const config = normalizeLiveDocumentationConfig({
      root: LOCATION.root,
      baseLayer: LOCATION.baseLayer,
      extension: LOCATION.extension,
      exclude: ["expected/**"]
    });
    const silentLogger = { info: () => undefined, warn: () => undefined, error: () => undefined };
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
      }
    });
    expect(storedRun.failed).toEqual([]);
    expect(storedRun.storedFormBytes).toBeInstanceOf(Uint8Array);

    const decoded = await readScan(storedRun.storedFormBytes!);
    expect(decoded.ok, decoded.ok ? "" : decoded.reason).toBe(true);
    if (!decoded.ok) throw new Error(decoded.reason);

    const scan = decoded.value;
    const storedGraph = graphOf(scan);

    const pathCheck = checkExportPaths(
      scan.files.map((f) => f.codePath),
      scan.head.location
    );
    expect(pathCheck.ok).toBe(true);

    // Export every StoredFile to Markdown, parse it back through parseLiveDoc, and derive the graph.
    const parsedDocs = scan.files.map((file) => {
      const markdown = renderStoredFileMarkdown(file, scan.head.location);
      const doc = parseLiveDoc(markdown);
      return { docPath: docPathOf(scan.head.location, file.codePath), doc };
    });
    const exportedGraph = deriveLiveDocGraph(parsedDocs, scan.head.location);

    // Run standard Markdown generation into memory for independent oracle comparison.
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

    // Strip generatedAt (skipMarkdownOutput omits generatedAt for deterministic .fpk bytes) when comparing against markdownRun.
    expect(JSON.parse(JSON.stringify(exportedGraph))).toEqual(JSON.parse(JSON.stringify(storedGraph)));

    const exportedKeys = Object.keys(exportedGraph.files).sort();
    const markdownKeys = Object.keys(markdownGraph.files).sort();
    expect(exportedKeys).toEqual(markdownKeys);

    for (const key of markdownKeys) {
      const ef = exportedGraph.files[key];
      const mf = markdownGraph.files[key];
      expect(ef.codePath, key).toBe(mf.codePath);
      expect(ef.docPath, key).toBe(mf.docPath);
      expect(ef.layer, key).toBe(mf.layer);
      expect(ef.archetype, key).toBe(mf.archetype);
      expect(ef.entries, key).toEqual(mf.entries);
      expect(ef.unreadLines, key).toEqual(mf.unreadLines);
      expect(ef.unreadWhole, key).toBe(mf.unreadWhole);
      expect(ef.fileBytes, key).toBe(mf.fileBytes);
      expect(ef.description, key).toBe(mf.description);
      expect(ef.authored, key).toBe(mf.authored);
      expect(ef.symbols, key).toEqual(mf.symbols);
      expect(ef.dependencies, key).toEqual(mf.dependencies);
      expect(ef.leftUnlinked, key).toEqual(mf.leftUnlinked);
      expect(ef.citedBy, key).toEqual(mf.citedBy);
      expect(ef.reExports, key).toEqual(mf.reExports);
      expect(ef.edges, key).toEqual(mf.edges);
      expect(ef.outbound, key).toEqual(mf.outbound);
      expect(ef.inbound, key).toEqual(mf.inbound);
      expect(ef.documentation, key).toEqual(mf.documentation);
      expect(ef.documentedBy, key).toEqual(mf.documentedBy);
    }
  }, 60_000);

  it("round-trips every StoredFile field including unreadWhole, openings, contracts, self-type #anchor, and percent-encoded filenames", async () => {
    const location: Location = { root: ".mdmd", baseLayer: "layer-4", extension: ".mdmd.md" };
    const specialPath = "src/R&D/plan (draft) #2.ts";
    const linkToSpecial = docLinkOf(location, "src/a.ts", specialPath, "symbol-plan", true);
    const depLinkToSpecial = docLinkOf(location, "src/a.ts", specialPath, undefined, false);

    const files: StoredFile[] = [
      {
        codePath: specialPath,
        layer: 4,
        archetype: "implementation",
        entries: [{ reason: "declared" }],
        fileBytes: 512,
        generatedAt: "2026-12-08T00:00:00.000Z",
        authored: "### Purpose\nSpecial filename with spaces, parens, hash, and ampersand.",
        symbols: [
          {
            name: "Plan",
            slug: "symbol-plan",
            kind: "class",
            flags: ["default"],
            source: { path: "../../../src/R%26D/plan%20%28draft%29%20%232.ts", line: 1 },
            contracts: [{ name: "{http://tempuri.org/}IPlanService", kind: "service-contract" }],
            references: [],
            sections: [{ title: "Summary", body: ["Represents a draft plan."] }],
            documentation: []
          }
        ],
        dependencies: [],
        // Empty citedBy / reExports on a StoredFile must not produce empty Markdown sections rejected by parseLiveDoc.
        citedBy: [],
        reExports: []
      },
      {
        codePath: "src/a.ts",
        layer: 4,
        archetype: "implementation",
        entries: [
          { reason: "program", symbol: { name: "main", link: "#symbol-main" } },
          { reason: "command", command: "run", declarer: { label: "package.json", link: "../package.json.mdmd.md" } },
          { reason: "opening", symbol: { name: "GET api/plans", link: "#symbol-main" } }
        ],
        fileBytes: 2048,
        generatedAt: "2026-12-08T00:00:00.000Z",
        authored: "### Purpose\nEntry point.\n\n### Notes\n<script>alert(1)</script> stays literal text.",
        description: "Orchestrates draft plan execution.\n\nSupports **Markdown** and `code`.",
        symbols: [
          {
            name: "main",
            slug: "symbol-main",
            kind: "function",
            flags: ["default"],
            source: { path: "../../src/a.ts", line: 12 },
            openings: [
              { name: "GET api/plans", kind: "route" },
              { name: "POST api/plans", kind: "route" }
            ],
            contracts: [{ name: "{http://example.org/}IMain", kind: "service-contract" }],
            references: [
              {
                role: "Returns",
                types: [
                  { name: "Plan", to: specialPath, toSymbol: "symbol-plan", promise: true },
                  { name: "SelfResult", to: "src/a.ts", toSymbol: "symbol-self" }
                ]
              },
              {
                role: "Parameters",
                parameters: [
                  {
                    name: "plans",
                    types: [{ name: "Plan", to: specialPath, toSymbol: "symbol-plan", array: true }, { name: "string" }]
                  }
                ]
              },
              { role: "Extends", types: [{ name: "BaseRunner" }] },
              { role: "Implements", types: [{ name: "ISelf", to: "src/a.ts", toSymbol: "symbol-self" }] },
              { role: "Constraints", types: [{ name: "TPlan", to: specialPath, toSymbol: "symbol-plan" }] }
            ],
            sections: [
              { title: "Summary", body: ["Runs the planner.", "Supports unicode: \u00e9."] },
              {
                title: LINKS_SECTION,
                body: [
                  `- [\`Plan\`](${linkToSpecial})`,
                  "- [`SelfResult`](#symbol-self) (inheritdoc)",
                  "- `UnresolvedRef`"
                ]
              }
            ],
            documentation: [
              { name: "Plan", to: specialPath, toSymbol: "symbol-plan" },
              { name: "SelfResult", element: "inheritdoc", to: "src/a.ts", toSymbol: "symbol-self" },
              { name: "UnresolvedRef" }
            ]
          },
          {
            name: "SelfResult",
            slug: "symbol-self",
            kind: "interface",
            flags: ["type-only"],
            references: [],
            sections: [],
            documentation: []
          }
        ],
        dependencies: [
          { label: specialPath, to: specialPath, qualifiers: ["type-only"] },
          { label: "node:fs", symbols: ["readFileSync"], qualifiers: [] },
          { label: "GET external/health", qualifiers: ["contract", "route"] }
        ],
        unreadLines: [{ from: 40, to: 45 }, { from: 60, to: 60 }],
        leftUnlinked: [{ reason: "paths several projects hold, left unlinked", names: ["~/Site.master", "~/Admin.master"] }],
        citedBy: [{ label: "README.md", link: "../../README.md" }],
        reExports: [
          { name: "Plan", slug: "plan-reexport", from: { label: specialPath, link: depLinkToSpecial }, flags: ["type-only"] },
          { name: "ExternalThing", flags: [] }
        ]
      },
      {
        codePath: "src/broken.cs",
        layer: 4,
        archetype: "unsupported",
        entries: [],
        fileBytes: 99,
        authored: "### Purpose\n_Pending authored purpose_",
        symbols: [],
        dependencies: [],
        unreadLines: [{ from: 1, to: 8 }],
        unreadWhole: true
      }
    ];

    const scan: Scan = {
      head: { location, scanner: "test-scanner 1.0", leftOut: [] },
      files
    };

    const written = await writeScan(scan);
    expect(written.ok, written.ok ? "" : written.reason).toBe(true);
    if (!written.ok) throw new Error(written.reason);

    const decoded = await readScan(written.value);
    expect(decoded.ok, decoded.ok ? "" : decoded.reason).toBe(true);
    if (!decoded.ok) throw new Error(decoded.reason);

    const storedGraph = graphOf(decoded.value);

    // Verify bareSelf `#symbol-self` link derivation directly in storedFileToLiveDoc.
    const docA = storedFileToLiveDoc(decoded.value.files[1], location);
    expect(docA.symbols[0].references[0]).toEqual({
      role: "Returns",
      types: [
        { name: "Plan", link: linkToSpecial, promise: true },
        { name: "SelfResult", link: "#symbol-self" }
      ]
    });
    expect(docA.dependencies[0].link).toBe(depLinkToSpecial);
    expect(docA.dependencies[0].link).toContain("plan%20%28draft%29%20%232.ts.mdmd.md");

    // Verify renderStoredFileMarkdown -> parseLiveDoc -> deriveLiveDocGraph matches graphOf(scan) 1:1.
    const parsedDocs = decoded.value.files.map((file) => {
      const md = renderStoredFileMarkdown(file, location);
      return { docPath: docPathOf(location, file.codePath), doc: parseLiveDoc(md) };
    });
    const exportedGraph = deriveLiveDocGraph(parsedDocs, location);

    // Special file had empty citedBy/reExports on StoredFile -> omitted cleanly in Markdown.
    expect(exportedGraph.files[specialPath].citedBy).toBeUndefined();
    expect(exportedGraph.files[specialPath].reExports).toBeUndefined();

    // Check unreadWhole & fileBytes & description & openings & contracts & leftUnlinked survived cleanly.
    expect(exportedGraph.files["src/broken.cs"].unreadLines).toEqual([{ from: 1, to: 8 }]);
    expect(exportedGraph.files["src/broken.cs"].unreadWhole).toBe(true);
    expect(exportedGraph.files["src/broken.cs"].fileBytes).toBe(99);
    expect(exportedGraph.files["src/broken.cs"].description).toBeUndefined();
    expect(exportedGraph.files["src/a.ts"].description).toBe(files[1].description);
    expect(storedGraph.files["src/a.ts"].description).toBe(files[1].description);
    expect(exportedGraph.files["src/a.ts"].symbols[0].openings).toEqual(files[1].symbols[0].openings);
    expect(exportedGraph.files["src/a.ts"].symbols[0].contracts).toEqual(files[1].symbols[0].contracts);
    expect(exportedGraph.files["src/a.ts"].leftUnlinked).toEqual(files[1].leftUnlinked);
    expect(exportedGraph.files["src/a.ts"].citedBy).toEqual(files[1].citedBy);
    expect(exportedGraph.files["src/a.ts"].reExports).toEqual(files[1].reExports);
    expect(exportedGraph.files["src/a.ts"].edges).toEqual(storedGraph.files["src/a.ts"].edges);
    expect(exportedGraph.files["src/a.ts"].outbound).toEqual(storedGraph.files["src/a.ts"].outbound);
    expect(exportedGraph.files["src/a.ts"].documentation).toEqual(storedGraph.files["src/a.ts"].documentation);
    expect(exportedGraph.files[specialPath].documentedBy).toEqual(storedGraph.files[specialPath].documentedBy);
  });

  it("throws a clear grammar verification error when a StoredFile cannot be read back by parseLiveDoc", () => {
    const badFile: StoredFile = {
      codePath: "src/invalid.ts",
      layer: 4,
      entries: [],
      authored: "",
      symbols: [],
      dependencies: []
    };
    expect(() => renderStoredFileMarkdown(badFile, LOCATION)).toThrow(/failed grammar verification/);

    const injectedHeading: StoredFile = {
      codePath: "src/inject.ts",
      layer: 4,
      entries: [],
      authored: "### Purpose\nSneaky.\n## Generated\nMore text.",
      symbols: [],
      dependencies: []
    };
    expect(() => renderStoredFileMarkdown(injectedHeading, LOCATION)).toThrow(/failed grammar verification/);
  });
});

describe("storedFormExport: Section 9 checkExportPaths & validateExportLocation", () => {
  const mdmdLoc: Location = { root: ".mdmd", baseLayer: "layer-4", extension: ".mdmd.md" };
  const noExtLoc: Location = { root: "exported", baseLayer: "", extension: "" };

  it("accepts clean relative paths including special Markdown characters", () => {
    const res = checkExportPaths(
      ["src/a.ts", "src/console.ts", "src/aux_helper.ts", "src/R&D/plan (draft) #2.ts"],
      mdmdLoc
    );
    expect(res.ok).toBe(true);
    if (!res.ok) throw new Error("expected ok");
    expect(res.docPaths).toEqual([
      { codePath: "src/a.ts", docPath: ".mdmd/layer-4/src/a.ts.mdmd.md" },
      { codePath: "src/console.ts", docPath: ".mdmd/layer-4/src/console.ts.mdmd.md" },
      { codePath: "src/aux_helper.ts", docPath: ".mdmd/layer-4/src/aux_helper.ts.mdmd.md" },
      { codePath: "src/R&D/plan (draft) #2.ts", docPath: ".mdmd/layer-4/src/R&D/plan (draft) #2.ts.mdmd.md" }
    ]);
  });

  it("refuses Windows reserved device names (bare, before first dot, nested directory, or padded with spaces)", () => {
    for (const bad of [
      "CON",
      "src/CON.ts",
      "src/aux.txt",
      "src/LPT1.md",
      "src/prn.cs",
      "src/COM9.json",
      "src/NUL/file.ts",
      "src/CON .ts"
    ]) {
      const res = checkExportPaths([bad], mdmdLoc);
      expect(res.ok, bad).toBe(false);
      if (!res.ok) {
        expect(res.issues[0].reason, bad).toMatch(/reserved device name/i);
      }
    }
  });

  it("refuses trailing dots and trailing spaces in any path segment", () => {
    // Trailing dot on directory segment and on filename segment (when no extension follows or extension ends in dot)
    for (const [codePath, loc] of [
      ["dir./a.ts", mdmdLoc],
      ["src/a.", noExtLoc],
      ["src/a.ts", { root: ".mdmd", baseLayer: "layer-4", extension: ".md." }]
    ] as const) {
      const res = checkExportPaths([codePath], loc);
      expect(res.ok, `${codePath} under ${loc.extension}`).toBe(false);
      if (!res.ok) {
        expect(res.issues[0].reason).toMatch(/trailing dot/i);
      }
    }

    // Trailing space on directory segment and on filename segment
    for (const [codePath, loc] of [
      ["dir /a.ts", mdmdLoc],
      ["src/a ", noExtLoc],
      ["src/a.ts", { root: ".mdmd", baseLayer: "layer-4", extension: ".md " }]
    ] as const) {
      const res = checkExportPaths([codePath], loc);
      expect(res.ok, `${codePath} under ${loc.extension}`).toBe(false);
      if (!res.ok) {
        expect(res.issues[0].reason).toMatch(/trailing space/i);
      }
    }
  });

  it("refuses colons (NTFS alternate data streams and drive letters)", () => {
    for (const bad of ["src/a:stream.ts", "C:/foo.ts", "a:b/c.ts"]) {
      const res = checkExportPaths([bad], mdmdLoc);
      expect(res.ok, bad).toBe(false);
      if (!res.ok) {
        expect(res.issues[0].reason).toMatch(/colon/i);
      }
    }
  });

  it("refuses traversal, leading slash, backslash, empty segments, and control/bidi characters", () => {
    for (const bad of [
      "",
      "/etc/passwd",
      "src\\a.ts",
      "../escape.ts",
      "src/../escape.ts",
      "src/./a.ts",
      "src//a.ts",
      "src/a\u0000b.ts",
      "src/a\nb.ts",
      "src/a\u007fb.ts",
      "src/a\u202eb.ts"
    ]) {
      const res = checkExportPaths([bad], { root: "", baseLayer: "", extension: ".md" });
      expect(res.ok, JSON.stringify(bad)).toBe(false);
    }
  });

  it("refuses case-insensitive collisions (Windows/macOS)", () => {
    const res = checkExportPaths(["src/Foo.ts", "src/foo.ts"], mdmdLoc);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.issues).toHaveLength(1);
      expect(res.issues[0].codePath).toBe("src/foo.ts");
      expect(res.issues[0].reason).toMatch(/case-insensitively/i);
    }
  });

  it("refuses Unicode NFC/NFD canonical normalization collisions and combined case+normalization collisions (macOS)", () => {
    const nfcVsNfd = checkExportPaths(["src/caf\u00e9.ts", "src/cafe\u0301.ts"], mdmdLoc);
    expect(nfcVsNfd.ok).toBe(false);
    if (!nfcVsNfd.ok) {
      expect(nfcVsNfd.issues).toHaveLength(1);
      expect(nfcVsNfd.issues[0].reason).toMatch(/Unicode NFC normalization/i);
    }

    const mixedCaseAndNorm = checkExportPaths(["src/Caf\u00e9.ts", "src/cafe\u0301.ts"], mdmdLoc);
    expect(mixedCaseAndNorm.ok).toBe(false);
    if (!mixedCaseAndNorm.ok) {
      expect(mixedCaseAndNorm.issues).toHaveLength(1);
      expect(mixedCaseAndNorm.issues[0].reason).toMatch(/Unicode normalization and case folding/i);
    }
  });

  it("refuses file-vs-directory prefix collisions when extension is empty", () => {
    const res = checkExportPaths(["src/a", "src/a/b.ts"], noExtLoc);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.issues[0].reason).toMatch(/directory prefix/i);
    }
  });

  it("validates export location overrides against Section 4.1 rules", () => {
    expect(validateExportLocation(mdmdLoc, ["src/a.ts"])).toBeUndefined();
    expect(validateExportLocation({ root: "", baseLayer: "", extension: "" }, ["src/a.ts"])).toMatch(/all empty/i);
    expect(validateExportLocation({ root: "../escape", baseLayer: "", extension: ".md" })).toMatch(/invalid --root/i);
    expect(validateExportLocation({ root: ".docs", baseLayer: "a:b", extension: ".md" })).toMatch(/invalid --base-layer/i);
    expect(validateExportLocation({ root: ".docs", baseLayer: "", extension: ".md:ads" })).toMatch(/invalid --extension/i);
    expect(
      validateExportLocation({ root: "src", baseLayer: "", extension: "" }, ["a.ts", "src/a.ts"])
    ).toMatch(/collides with a scanned file/i);
    expect(
      validateExportLocation({ root: "", baseLayer: "", extension: ".md" }, ["a.ts", "a.ts.md"])
    ).toMatch(/collides with a scanned file/i);
  });
});
