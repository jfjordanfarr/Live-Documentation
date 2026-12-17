import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { rowAddresses } from "../address";
import { composeDependencies, composeDescription, composeSymbolBlocks, computePublicSymbolHeadingInfo } from "../compose";
import { buildWorkspaceIndexes } from "../discovery";
import { parseLiveDoc, renderLiveDoc } from "../document";
import { storedFileToLiveDoc } from "../export";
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
  files: Record<string, string>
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
  const fileIndex: WorkspaceFileIndex = new Set(Object.keys(files));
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

    const { symbols: symbolIndex } = await buildWorkspaceIndexes({
      targetFiles,
      workspaceRoot,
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

    const depsB = composeDependencies({
      analysis: analysisB,
      headings: headingsB,
      symbolIndex
    });

    const overviewSlug1 = headingsA[1].slug;
    const overviewSlug2 = headingsA[3].slug;
    expect(overviewSlug1).not.toBe(overviewSlug2);
    expect(depsB).toEqual([
      { label: "a.overview", to: "docs/a.md", toSymbol: overviewSlug1, qualifiers: [] },
      { label: "a.overview-1", to: "docs/a.md", toSymbol: overviewSlug2, qualifiers: [] }
    ]);

    // Round-trip through storedFileToLiveDoc -> renderLiveDoc -> parseLiveDoc -> deriveLiveDocGraph to verify exact `to` + `toSymbol`.
    const location = { root: ".live-documentation", extension: ".md" };
    const docA = storedFileToLiveDoc({
      codePath: "docs/a.md",
      archetype: "document",
      entries: [],
      authored: "### Purpose\nGuide doc.",
      symbols: composeSymbolBlocks({
        headings: headingsA,
        sourceRelativePath: "docs/a.md",
        symbolIndex
      }),
      dependencies: []
    }, location);
    const docB = storedFileToLiveDoc({
      codePath: "docs/b.md",
      archetype: "document",
      entries: [],
      authored: "### Purpose\nIndex doc.",
      symbols: composeSymbolBlocks({
        headings: headingsB,
        sourceRelativePath: "docs/b.md",
        symbolIndex
      }),
      dependencies: depsB
    }, location);

    const parsedA = parseLiveDoc(renderLiveDoc(docA));
    const parsedB = parseLiveDoc(renderLiveDoc(docB));
    const graph = deriveLiveDocGraph(
      [
        { docPath: ".live-documentation/docs/a.md.md", doc: parsedA },
        { docPath: ".live-documentation/docs/b.md.md", doc: parsedB }
      ],
      location
    );

    expect(graph.files["docs/b.md"].edges.map((e) => ({ to: e.to, toSymbol: e.toSymbol }))).toEqual([
      { to: "docs/a.md", toSymbol: overviewSlug1 },
      { to: "docs/a.md", toSymbol: overviewSlug2 }
    ]);
  });

  it("resolves links to code files, code symbols/anchors, line anchors, assets, reference links, and percent-encoded paths while ignoring non-workspace targets", async () => {
    const { workspaceRoot, fileIndex, targetFiles } = await createWorkspace({
      "src/foo.ts": [
        "export function bar(): number { return 1; }",
        "export interface LiveDocGraph { id: string; }"
      ].join("\n"),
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
        "Non-matching fragment keeps file link: [missing anchor](./plan%20(draft).md#does-not-exist).",
        "Ignored targets: [web](https://example.com/a.md), <https://example.com>, [mail](mailto:a@b.com), [proto](//cdn.example/x.js), [self](#guide), [self file](./guide.markdown), [missing](./nowhere.md), [escape](../../../etc/passwd), `[code](../src/foo.ts)`.",
        "",
        "[plan-ref]: ./plan%20(draft).md#error-handling"
      ].join("\n")
    });

    const { symbols: symbolIndex } = await buildWorkspaceIndexes({
      targetFiles,
      workspaceRoot,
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

    // composeDescription keeps relative inline links relative to the source file without rebasing to a mirror dir.
    expect(composeDescription(rIntro!.description)).toBe("First line of the opening paragraph with [a link](./guide.md).");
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

  it("assigns non-positional stateless parent-heading owners across ATX, Setext, skipped levels, duplicate parents, and empty/punctuation siblings without altering anchors", async () => {
    const { workspaceRoot, fileIndex } = await createWorkspace({
      "docs/changelog.md": [
        "Release Notes",
        "=============",
        "",
        "## v1.0.0 — Initial",
        "",
        "#### Bug fixes",
        "",
        "v2.0.0",
        "------",
        "",
        "### Bug fixes",
        "",
        "##",
        "",
        "### Standalone",
        "",
        "## ???",
        "",
        "### Standalone",
        "",
        "## Repeat",
        "",
        "### Notes",
        "",
        "## Repeat",
        "",
        "### Notes"
      ].join("\n")
    });

    const result = await markdownAdapter.analyze({
      absolutePath: path.join(workspaceRoot, "docs/changelog.md"),
      workspaceRoot,
      fileIndex
    });

    expect(result).not.toBeNull();
    expect(result!.symbols.map((s) => ({
      name: s.name,
      qualifiedName: s.qualifiedName,
      owner: s.owner
    }))).toEqual([
      { name: "Release Notes", qualifiedName: "release-notes", owner: undefined },
      { name: "v1.0.0 — Initial", qualifiedName: "v100--initial", owner: "release-notes" },
      { name: "Bug fixes", qualifiedName: "bug-fixes", owner: "release-notes.v100--initial" },
      { name: "v2.0.0", qualifiedName: "v200", owner: "release-notes" },
      { name: "Bug fixes", qualifiedName: "bug-fixes-1", owner: "release-notes.v200" },
      // Empty `##` closed `v2.0.0`, leaving only `Release Notes` above the first `Standalone`.
      { name: "Standalone", qualifiedName: "standalone", owner: "release-notes" },
      { name: "???", qualifiedName: undefined, owner: "release-notes" },
      // Punctuation-only `## ???` closed `v2.0.0` and contributed no empty slug segment.
      { name: "Standalone", qualifiedName: "standalone-1", owner: "release-notes" },
      { name: "Repeat", qualifiedName: "repeat", owner: "release-notes" },
      { name: "Notes", qualifiedName: "notes", owner: "release-notes.repeat" },
      // Second `Repeat` gets GitHub anchor `repeat-1`, yet its child's owner stays stateless `release-notes.repeat` (no `-1`).
      { name: "Repeat", qualifiedName: "repeat-1", owner: "release-notes" },
      { name: "Notes", qualifiedName: "notes-1", owner: "release-notes.repeat" }
    ]);

    const blocks = composeSymbolBlocks({
      headings: computePublicSymbolHeadingInfo(result!.symbols),
      sourceRelativePath: "docs/changelog.md"
    });
    // Unique headings drop `owner` in composed stored symbols; colliding headings keep it.
    expect(blocks.find((b) => b.name === "v1.0.0 — Initial")?.owner).toBeUndefined();
    const addresses = rowAddresses(blocks);
    const bugFixBlocks = blocks.filter((b) => b.name === "Bug fixes" || b.name.startsWith("Bug fixes ("));
    expect(bugFixBlocks.map((b) => addresses.own.get(b))).toEqual([
      "release-notes.v100--initial.Bug fixes",
      "release-notes.v200.Bug fixes"
    ]);
    // Same-parent duplicates remain honestly unaddressable.
    const noteBlocks = blocks.filter((b) => b.name === "Notes" || b.name.startsWith("Notes ("));
    expect(noteBlocks.map((b) => addresses.own.get(b))).toEqual([undefined, undefined]);
  });
});
