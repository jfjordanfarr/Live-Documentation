import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { normalizeLiveDocumentationConfig } from "../../config/liveDocumentationConfig";
import { composeDependencies, composeDescription, composeSymbolBlocks, computePublicSymbolHeadingInfo } from "../compose";
import { buildWorkspaceIndexes } from "../discovery";
import { parseLiveDoc, renderLiveDoc, type LiveDoc } from "../document";
import { deriveLiveDocGraph } from "../graph";
import { analyzeSourceFile } from "../sourceAnalysis";
import type { WorkspaceFileIndex } from "./index";
import { markdownAdapter } from "./markdown";

let scratchRoot: string;
let workspaceCounter = 0;

beforeAll(async () => {
  scratchRoot = await fs.mkdtemp(path.join(os.tmpdir(), "markdown-adapter-"));
});

afterAll(async () => {
  await fs.rm(scratchRoot, { recursive: true, force: true });
});

async function createWorkspace(
  files: Record<string, string>,
  options: { docLocation?: { root: string; baseLayer: string; extension: string } } = {}
): Promise<{
  workspaceRoot: string;
  fileIndex: WorkspaceFileIndex;
  targetFiles: string[];
}> {
  const workspaceRoot = path.join(scratchRoot, `ws-${workspaceCounter += 1}`);
  for (const [relativePath, content] of Object.entries(files)) {
    const abs = path.join(workspaceRoot, relativePath);
    await fs.mkdir(path.dirname(abs), { recursive: true });
    await fs.writeFile(abs, content, "utf8");
  }
  const fileIndex: WorkspaceFileIndex = Object.assign(
    new Set(Object.keys(files)),
    options.docLocation ? { docLocation: options.docLocation } : {}
  );
  const targetFiles = Object.keys(files).map((relativePath) => path.join(workspaceRoot, relativePath));
  return { workspaceRoot, fileIndex, targetFiles };
}

describe("markdownAdapter", () => {
  it("extracts ATX and Setext headings with exact 1-based line numbers while skipping YAML frontmatter, fenced code, and HTML comments", async () => {
    const doc = [
      "\uFEFF---",
      "title: Ignored Frontmatter",
      "# Not a heading inside frontmatter",
      "---",
      "<!--",
      "## Hidden in HTML comment",
      "-->",
      "Main Title",
      "==========",
      "",
      "Intro paragraph.",
      "",
      "## Section `One` with [Link](./other.md) ##",
      "",
      "```markdown",
      "# Fake H1 inside backtick fence",
      "Fake Setext",
      "-----------",
      "```",
      "",
      "~~~md",
      "### Fake H3 inside tilde fence",
      "~~~",
      "",
      "   ### **Bold** and _italic_ and snake_case",
      "",
      "Setext Sub",
      "----------",
      "",
      "#### C# ##",
      "#####   ",
      "###### Level 6"
    ].join("\r\n");

    const { workspaceRoot, fileIndex } = await createWorkspace({ "docs/guide.md": doc });
    const result = await markdownAdapter.analyze({
      absolutePath: path.join(workspaceRoot, "docs/guide.md"),
      workspaceRoot,
      fileIndex
    });

    expect(result).not.toBeNull();
    expect(result!.symbols.map((s) => ({
      name: s.name,
      kind: s.kind,
      qualifiedName: s.qualifiedName,
      line: s.location?.line
    }))).toEqual([
      { name: "Main Title", kind: "heading", qualifiedName: "main-title", line: 8 },
      { name: "Section One with Link", kind: "heading", qualifiedName: "section-one-with-link", line: 13 },
      { name: "Bold and italic and snake_case", kind: "heading", qualifiedName: "bold-and-italic-and-snake_case", line: 25 },
      { name: "Setext Sub", kind: "heading", qualifiedName: "setext-sub", line: 27 },
      { name: "C#", kind: "heading", qualifiedName: "c", line: 30 },
      { name: "Level 6", kind: "heading", qualifiedName: "level-6", line: 32 }
    ]);
  });

  it("extracts YAML frontmatter closed by `...` and keeps non-frontmatter leading thematic breaks intact", async () => {
    const withDots = [
      "---",
      "# Frontmatter comment",
      "...",
      "# Real Title"
    ].join("\n");
    const unclosed = [
      "---",
      "",
      "# After Thematic Break"
    ].join("\n");

    const { workspaceRoot, fileIndex } = await createWorkspace({
      "dots.md": withDots,
      "unclosed.md": unclosed
    });
    const dotsResult = await markdownAdapter.analyze({
      absolutePath: path.join(workspaceRoot, "dots.md"),
      workspaceRoot,
      fileIndex
    });
    const unclosedResult = await markdownAdapter.analyze({
      absolutePath: path.join(workspaceRoot, "unclosed.md"),
      workspaceRoot,
      fileIndex
    });

    expect(dotsResult!.symbols.map((s) => [s.name, s.location?.line])).toEqual([["Real Title", 4]]);
    expect(unclosedResult!.symbols.map((s) => [s.name, s.location?.line])).toEqual([["After Thematic Break", 3]]);
  });

  it("assigns distinct GitHub collision slugs to duplicate headings and resolves both `#overview` and `#overview-1` end-to-end", async () => {
    const { workspaceRoot, fileIndex, targetFiles } = await createWorkspace({
      "docs/a.md": [
        "# Guide",
        "",
        "## Overview",
        "First overview section.",
        "",
        "## Details",
        "Middle section.",
        "",
        "## Overview",
        "Second overview section."
      ].join("\n"),
      "docs/b.md": [
        "# Index",
        "",
        "See [first](./a.md#overview) and [second](./a.md#overview-1)."
      ].join("\n")
    });

    const liveDocsRoot = ".live-documentation/source";
    const docExtension = ".md";
    const { symbols: symbolIndex } = await buildWorkspaceIndexes({
      targetFiles,
      workspaceRoot,
      liveDocsRoot,
      docExtension,
      fileIndex
    });

    const analysisA = await analyzeSourceFile(path.join(workspaceRoot, "docs/a.md"), workspaceRoot, fileIndex, symbolIndex);
    const analysisB = await analyzeSourceFile(path.join(workspaceRoot, "docs/b.md"), workspaceRoot, fileIndex, symbolIndex);

    expect(analysisA.symbols.map((s) => [s.name, s.qualifiedName])).toEqual([
      ["Guide", "guide"],
      ["Overview", "overview"],
      ["Details", "details"],
      ["Overview", "overview-1"]
    ]);

    const headingsA = computePublicSymbolHeadingInfo(analysisA.symbols);
    const headingsB = computePublicSymbolHeadingInfo(analysisB.symbols);
    const liveDocsRootAbsolute = path.resolve(workspaceRoot, liveDocsRoot);
    const docDirA = path.dirname(path.resolve(liveDocsRootAbsolute, `docs/a.md${docExtension}`));
    const docDirB = path.dirname(path.resolve(liveDocsRootAbsolute, `docs/b.md${docExtension}`));

    const depsB = composeDependencies({
      analysis: analysisB,
      docDir: docDirB,
      liveDocsRootAbsolute,
      docExtension,
      headings: headingsB,
      symbolIndex
    });

    const overviewSlug1 = headingsA[1].slug;
    const overviewSlug2 = headingsA[3].slug;
    expect(overviewSlug1).not.toBe(overviewSlug2);
    expect(depsB).toEqual([
      { label: "a.overview", link: `./a.md.md#${overviewSlug1}`, qualifiers: [] },
      { label: "a.overview-1", link: `./a.md.md#${overviewSlug2}`, qualifiers: [] }
    ]);

    // Round-trip through renderLiveDoc -> parseLiveDoc -> deriveLiveDocGraph to verify exact `to` + `toSymbol`.
    const docA: LiveDoc = {
      codePath: "docs/a.md",
      layer: 4,
      archetype: "document",
      entries: [],
      authored: "### Purpose\nGuide doc.",
      symbols: composeSymbolBlocks({
        headings: headingsA,
        docDir: docDirA,
        sourceAbsolute: path.join(workspaceRoot, "docs/a.md"),
        sourceRelativePath: "docs/a.md",
        symbolIndex,
        liveDocsRootAbsolute
      }),
      dependencies: []
    };
    const docB: LiveDoc = {
      codePath: "docs/b.md",
      layer: 4,
      archetype: "document",
      entries: [],
      authored: "### Purpose\nIndex doc.",
      symbols: composeSymbolBlocks({
        headings: headingsB,
        docDir: docDirB,
        sourceAbsolute: path.join(workspaceRoot, "docs/b.md"),
        sourceRelativePath: "docs/b.md",
        symbolIndex,
        liveDocsRootAbsolute
      }),
      dependencies: depsB
    };

    const parsedA = parseLiveDoc(renderLiveDoc(docA));
    const parsedB = parseLiveDoc(renderLiveDoc(docB));
    const graph = deriveLiveDocGraph(
      [
        { docPath: `${liveDocsRoot}/docs/a.md${docExtension}`, doc: parsedA },
        { docPath: `${liveDocsRoot}/docs/b.md${docExtension}`, doc: parsedB }
      ],
      { root: ".live-documentation", baseLayer: "source", extension: docExtension }
    );

    expect(graph.files["docs/b.md"].edges.map((e) => ({ to: e.to, toSymbol: e.toSymbol }))).toEqual([
      { to: "docs/a.md", toSymbol: overviewSlug1 },
      { to: "docs/a.md", toSymbol: overviewSlug2 }
    ]);
  });

  it("resolves links to code files, code symbols/anchors, line anchors, assets, reference links, percent-encoded paths, and Live Doc mirrors while ignoring non-workspace targets", async () => {
    const config = normalizeLiveDocumentationConfig({
      root: ".mdmd",
      baseLayer: "layer-4",
      extension: ".mdmd.md"
    });
    const { workspaceRoot, fileIndex, targetFiles } = await createWorkspace(
      {
        "src/foo.ts": [
          "export function bar(): number { return 1; }",
          "export interface LiveDocGraph { id: string; }"
        ].join("\n"),
        "src/mirrorTarget.ts": "export function mirroredFn(): void {}\n",
        "docs/arch.png": "PNG",
        "docs/plan (draft).md": "# Plan\n\n## Error Handling\nHow errors flow.\n",
        "docs/guide.markdown": [
          "---",
          "ignored: [secret](../src/foo.ts)",
          "---",
          "# Guide",
          "",
          "Code by symbol anchor: [bar](../src/foo.ts#symbol-bar) and [graph](../src/foo.ts#LiveDocGraph).",
          "Line anchor only: [lines](../src/foo.ts#L1-L2).",
          "Image asset: ![architecture](./arch.png).",
          "Reference link with percent encoding: [draft][plan-ref].",
          "Live Doc mirror link: [mirror](../.mdmd/layer-4/src/mirrorTarget.ts.mdmd.md#symbol-mirroredfn).",
          "Non-matching fragment keeps file link: [missing anchor](./plan%20(draft).md#does-not-exist).",
          "Ignored targets: [web](https://example.com/a.md), <https://example.com>, [mail](mailto:a@b.com), [proto](//cdn.example/x.js), [self](#guide), [self file](./guide.markdown), [missing](./nowhere.md), [escape](../../../etc/passwd), `[code](../src/foo.ts)`.",
          "",
          "[plan-ref]: ./plan%20(draft).md#error-handling"
        ].join("\n")
      },
      { docLocation: config }
    );

    const { symbols: symbolIndex } = await buildWorkspaceIndexes({
      targetFiles,
      workspaceRoot,
      liveDocsRoot: ".mdmd/layer-4",
      docExtension: ".mdmd.md",
      fileIndex
    });

    const result = await analyzeSourceFile(
      path.join(workspaceRoot, "docs/guide.markdown"),
      workspaceRoot,
      fileIndex,
      symbolIndex
    );

    expect(result.dependencies).toEqual([
      {
        specifier: "docs/arch.png",
        resolvedPath: "docs/arch.png",
        symbols: [],
        kind: "import"
      },
      {
        specifier: "docs/plan (draft).md",
        resolvedPath: "docs/plan (draft).md",
        symbols: ["Error Handling"],
        kind: "import",
        symbolTargets: { "Error Handling": "Error Handling" }
      },
      {
        specifier: "src/foo.ts",
        resolvedPath: "src/foo.ts",
        symbols: ["bar", "LiveDocGraph"],
        kind: "import",
        symbolTargets: { LiveDocGraph: "LiveDocGraph", bar: "bar" }
      },
      {
        specifier: "src/mirrorTarget.ts",
        resolvedPath: "src/mirrorTarget.ts",
        symbols: ["mirroredFn"],
        kind: "import",
        symbolTargets: { mirroredFn: "mirroredFn" }
      }
    ]);

    // Verify a file linked ONLY with a line anchor (`#L1-L2`) or unknown fragment yields a file-level dependency (`symbols: []`).
    const { workspaceRoot: ws2, fileIndex: fi2, targetFiles: tf2 } = await createWorkspace({
      "src/code.ts": "export const x = 1;\n",
      "docs/ref.md": "See [line](../src/code.ts#L1-L2) and [unknown](../src/code.ts#nope).\n"
    });
    const { symbols: sym2 } = await buildWorkspaceIndexes({
      targetFiles: tf2,
      workspaceRoot: ws2,
      liveDocsRoot: ".live-documentation/source",
      docExtension: ".md",
      fileIndex: fi2
    });
    const refResult = await analyzeSourceFile(path.join(ws2, "docs/ref.md"), ws2, fi2, sym2);
    expect(refResult.dependencies).toEqual([
      { specifier: "src/code.ts", resolvedPath: "src/code.ts", symbols: [], kind: "import" }
    ]);
  });

  it("extracts opening prose description cleanly, skipping frontmatter/comments/badges/H1, and falls back to H1 when no intro prose exists", async () => {
    const withIntro = [
      "---",
      "title: Frontmatter Title",
      "---",
      "<!-- generated banner -->",
      "",
      "# Project Name",
      "",
      "[![CI](https://example.com/ci.svg)](https://example.com/actions) [![Cov](https://example.com/cov.svg)](https://example.com/cov)",
      "![Hero](./hero.png)",
      "",
      "First line of the opening",
      "paragraph with [a link](./guide.md).",
      "",
      "Second paragraph is ignored for the summary."
    ].join("\n");

    const h1Fallback = [
      "# Quick **Start** `CLI`",
      "",
      "## Installation",
      "",
      "Run `npm install`."
    ].join("\n");

    const h1BeforeListFallback = [
      "# Checklist",
      "",
      "- Item one",
      "- Item two"
    ].join("\n");

    const noDescription = [
      "```ts",
      "const x = 1;",
      "```"
    ].join("\n");

    const { workspaceRoot, fileIndex } = await createWorkspace({
      "intro.md": withIntro,
      "fallback.md": h1Fallback,
      "list.md": h1BeforeListFallback,
      "empty.md": noDescription
    });

    const rIntro = await markdownAdapter.analyze({ absolutePath: path.join(workspaceRoot, "intro.md"), workspaceRoot, fileIndex });
    const rFallback = await markdownAdapter.analyze({ absolutePath: path.join(workspaceRoot, "fallback.md"), workspaceRoot, fileIndex });
    const rList = await markdownAdapter.analyze({ absolutePath: path.join(workspaceRoot, "list.md"), workspaceRoot, fileIndex });
    const rEmpty = await markdownAdapter.analyze({ absolutePath: path.join(workspaceRoot, "empty.md"), workspaceRoot, fileIndex });

    expect(rIntro!.description).toBe("First line of the opening paragraph with [a link](./guide.md).");
    expect(rFallback!.description).toBe("Quick Start CLI");
    expect(rList!.description).toBe("Checklist");
    expect(rEmpty!.description).toBeUndefined();

    // Ensure composeDescription rebases relative inline links in the extracted description cleanly.
    const rebased = composeDescription(rIntro!.description, {
      sourceDir: workspaceRoot,
      docDir: path.join(workspaceRoot, ".live-documentation/source"),
      workspaceRoot
    });
    expect(rebased).toBe("First line of the opening paragraph with [a link](../../guide.md).");
  });

  it("extracts per-heading documentation summaries with link URLs stripped and skips fenced code, lists, and tables", async () => {
    const doc = [
      "# Top",
      "",
      "## With Prose",
      "",
      "<!-- note -->",
      "![diagram](./arch.png)",
      "",
      "Calls [`renderLiveDoc`](../document.ts#L10) and reads",
      "[the spec][spec-ref] while preserving `[literal](code.md)`.",
      "",
      "## Only Fence",
      "",
      "```bash",
      "npm test",
      "```",
      "",
      "Paragraph after fence is not directly under heading.",
      "",
      "## Only Table",
      "",
      "| Col A | Col B |",
      "| ----- | ----- |",
      "| 1     | 2     |",
      "",
      "## Only List",
      "",
      "- bullet one",
      "",
      "[spec-ref]: ./spec.md"
    ].join("\n");

    const { workspaceRoot, fileIndex } = await createWorkspace({ "sections.md": doc });
    const result = await markdownAdapter.analyze({
      absolutePath: path.join(workspaceRoot, "sections.md"),
      workspaceRoot,
      fileIndex
    });

    const byName = new Map(result!.symbols.map((s) => [s.name, s.documentation]));
    expect(byName.get("Top")).toBeUndefined();
    expect(byName.get("With Prose")).toEqual({
      source: "markdown",
      summary: "Calls `renderLiveDoc` and reads the spec while preserving `[literal](code.md)`."
    });
    expect(byName.get("Only Fence")).toBeUndefined();
    expect(byName.get("Only Table")).toBeUndefined();
    expect(byName.get("Only List")).toBeUndefined();
  });

  it("ignores links inside multi-line HTML comments with blank lines, handles punctuation-only headings, and resolves standalone files without fileIndex", async () => {
    const { workspaceRoot } = await createWorkspace({
      "src/gone.ts": "export const gone = 1;\n",
      "src/kept.ts": "export const kept = 1;\n",
      "docs/edge.md": [
        "<!--",
        "",
        "## Commented Heading",
        "",
        "[gone](../src/gone.ts)",
        "",
        "-->",
        "",
        "## ???",
        "",
        "Live link to [kept](../src/kept.ts)."
      ].join("\n")
    });

    const result = await markdownAdapter.analyze({
      absolutePath: path.join(workspaceRoot, "docs/edge.md"),
      workspaceRoot
    });

    expect(result).not.toBeNull();
    // Punctuation-only heading has empty GitHub slug, so qualifiedName is omitted cleanly.
    expect(result!.symbols).toEqual([
      {
        name: "???",
        kind: "heading",
        location: { line: 9, character: 1 },
        documentation: { source: "markdown", summary: "Live link to kept." }
      }
    ]);
    expect(result!.dependencies).toEqual([
      { specifier: "src/kept.ts", resolvedPath: "src/kept.ts", symbols: [], kind: "import" }
    ]);
  });
});
