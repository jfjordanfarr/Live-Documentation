import { describe, expect, it } from "vitest";

import { renderSymbolBlocks, type SymbolBlock } from "@live-documentation/engine/live-docs/document";
import type { GraphFile } from "@live-documentation/engine/live-docs/graph";

import type { ExplorerNodePayload } from "../shared/types";
import { inspectedSymbolHtml, renderBundledDocumentNode, renderDocumentation, unreadLinesRow } from "./detailPanel";
import { renderMarkdown } from "./markdown";
import { fileInspection, headingSlugsOf, resolveReaderTarget, type ReaderLinkContext } from "./reader-links";
import { purposeOf } from "./views/localView/card-reading";

const link = (href: string, text: string): string => `<a data-href="${href}">${text}</a>`;

const block: SymbolBlock = {
  name: "a\nb",
  kind: "function",
  flags: [],
  source: { path: "../src/a.ts", line: 3 },
  references: [{ role: "Parameters", parameters: [{ name: "x``y", types: [{ name: "Plan", link: "./plan.ts.md#symbol-plan", array: true }] }] }],
  sections: [
    { title: "Summary", body: ["Opens an example:", "```ts", "const x = 1;"] },
    { title: "Remarks", body: ["After the example, *read* as text."] }
  ]
};

describe("the inspected symbol in the reader", () => {
  it("shows the names the doc's reader reads, never the form the doc writes them in", () => {
    const html = inspectedSymbolHtml(block, link);
    expect(html).toContain("<h4><code>a\nb</code></h4>");
    expect(html).toContain('Parameters: <code>x``y</code>: <a data-href="./plan.ts.md#symbol-plan"><code>Plan</code></a>[]');
    expect(html).toContain('Source: <a data-href="../src/a.ts#L3">source</a>');
    expect(html).not.toContain("&quot;");
    expect(html).not.toContain("\\");
  });

  it("ends a section's unclosed fence with its section, so the next section reads as itself", () => {
    const html = inspectedSymbolHtml(block, link);
    expect(html).toContain('<pre><code class="language-ts">const x = 1;</code></pre>');
    expect(html).toContain("<h5><code>a\nb</code> — Remarks</h5>\n<p>After the example, <em>read</em> as text.</p>");
  });

  it("differs from rendering the doc's written form, which showed the quoted name and swallowed what followed the fence", () => {
    const written = renderMarkdown(renderSymbolBlocks([block]).join("\n"), { linkHandler: link });
    expect(written).not.toContain("<h4><code>a\nb</code></h4>");
    expect(inspectedSymbolHtml(block, link)).not.toBe(written);
  });

  it("renders attached external openings and contracts on inspected symbols", () => {
    const doorway: SymbolBlock = {
      name: "GetAlive",
      kind: "method",
      flags: [],
      openings: [
        { name: "GET alive", kind: "route" },
        { name: "HEAD alive", kind: "route" }
      ],
      contracts: [{ name: "{urn:example}IHealth", kind: "service-contract" }],
      references: [],
      sections: []
    };
    const html = inspectedSymbolHtml(doorway, link);
    expect(html).toContain("Opening: <code>GET alive</code> (route)");
    expect(html).toContain("Opening: <code>HEAD alive</code> (route)");
    expect(html).toContain("Contract: <code>{urn:example}IHealth</code> (service-contract)");
  });
});

describe("the unread-lines parse-error callout in the detail panel", () => {
  it("renders nothing for files read whole", () => {
    expect(unreadLinesRow({ codePath: "src/app.ts", archetype: "implementation" })).toBe("");
  });

  it("renders a parse-error callout with line spans and truthful explanation for partly-read files", () => {
    const html = unreadLinesRow({
      codePath: "App/Procedures/LineSeparatorDirective.cs",
      archetype: "unsupported",
      unreadLines: "12"
    });
    expect(html).toContain('class="metadata-row unread-lines-row"');
    expect(html).toContain('<span class="path-label">Unread lines:</span>');
    expect(html).toContain('<code class="unread-lines-value">12</code>');
    expect(html).toContain("Parse error on line 12: symbols and connections from unread lines may be missing.");
  });

  it("renders whole-file parse failures without falsely claiming no reader exists", () => {
    const html = unreadLinesRow({
      codePath: "settings/broken.json",
      archetype: "unsupported",
      unreadLines: "1-3 (the whole file)"
    });
    expect(html).toContain('<code class="unread-lines-value">1-3 (the whole file)</code>');
    expect(html).toContain("Parse error: Live Documentation could not read lines 1-3 (the whole file).");
    expect(html).not.toContain("cannot read this kind");
  });
});

describe("file-level description fallback in cards and detail panel", () => {
  const baseFile: GraphFile = {
    codePath: "src/router.ts",
    docPath: ".mdmd/layer-4/src/router.ts.mdmd.md",
    layer: 4,
    archetype: "implementation",
    entries: [],
    authored: "### Purpose\n_Pending authored purpose_\n\n### Notes\n_Pending notes_",
    description: "Matches incoming HTTP paths to **route** handlers.",
    symbols: [],
    dependencies: [],
    edges: [],
    outbound: [],
    inbound: []
  };

  const node: ExplorerNodePayload = {
    id: "src/router.ts",
    name: "router.ts",
    codePath: "src/router.ts",
    codeRelativePath: "src/router.ts",
    docPath: ".mdmd/layer-4/src/router.ts.mdmd.md",
    docRelativePath: ".mdmd/layer-4/src/router.ts.mdmd.md",
    archetype: "implementation",
    publicSymbols: [],
    dependencies: [],
    dependents: [],
    missingDependencies: []
  };

  const links: ReaderLinkContext = {
    nodesById: new Map([[node.id, node]]),
    files: { [baseFile.codePath]: baseFile }
  };

  it("falls back to file.description in purposeOf and renderDocumentation when authored Purpose is pending or absent", () => {
    expect(purposeOf(baseFile)).toBe("Matches incoming HTTP paths to **route** handlers.");
    expect(purposeOf({ ...baseFile, authored: "" })).toBe("Matches incoming HTTP paths to **route** handlers.");
    expect(purposeOf({ ...baseFile, authored: "### Purpose\n_Pending_" })).toBe("Matches incoming HTTP paths to **route** handlers.");

    const htmlPending = renderDocumentation(baseFile, node, links);
    expect(htmlPending).toContain('data-reader-section="description"');
    expect(htmlPending).toContain("Matches incoming HTTP paths to <strong>route</strong> handlers.");
    expect(htmlPending).not.toContain("Pending authored purpose");
    expect(htmlPending).not.toContain("Pending notes");

    const htmlEmptyAuthored = renderDocumentation({ ...baseFile, authored: "" }, node, links);
    expect(htmlEmptyAuthored).toContain('data-reader-section="description"');
    expect(htmlEmptyAuthored).toContain("Matches incoming HTTP paths to <strong>route</strong> handlers.");
  });

  it("keeps authored Purpose without duplicating file.description when real authored Purpose is present", () => {
    const withPurpose: GraphFile = {
      ...baseFile,
      authored: "### Purpose\nAuthored purpose for the router.\n\n### Notes\nMaintainer note."
    };

    expect(purposeOf(withPurpose)).toBe("Authored purpose for the router.");

    const html = renderDocumentation(withPurpose, node, links);
    expect(html).toContain("Authored purpose for the router.");
    expect(html).not.toContain('data-reader-section="description"');
    expect(html).not.toContain("Matches incoming HTTP paths");
  });

  it("returns empty purpose when neither authored Purpose nor description exists", () => {
    const plain: GraphFile = { ...baseFile, description: undefined };
    expect(purposeOf(plain)).toBe("");
    const html = renderDocumentation(plain, node, links);
    expect(html).not.toContain('data-reader-section="description"');
  });
});

describe("first-class Markdown document rendering and anchor resolution", () => {
  const codeNode: ExplorerNodePayload = {
    id: "src/router.ts",
    name: "router.ts",
    codePath: "src/router.ts",
    codeRelativePath: "src/router.ts",
    docPath: ".mdmd/layer-4/src/router.ts.mdmd.md",
    docRelativePath: ".mdmd/layer-4/src/router.ts.mdmd.md",
    archetype: "implementation",
    dependencies: [],
    dependents: ["docs/guide.md", "src/app.ts"],
    missingDependencies: [],
    publicSymbols: ["matchRoute (function)"]
  };
  const appNode: ExplorerNodePayload = {
    id: "src/app.ts",
    name: "app.ts",
    codePath: "src/app.ts",
    codeRelativePath: "src/app.ts",
    docPath: ".mdmd/layer-4/src/app.ts.mdmd.md",
    docRelativePath: ".mdmd/layer-4/src/app.ts.mdmd.md",
    archetype: "implementation",
    dependencies: [],
    dependents: [],
    missingDependencies: [],
    publicSymbols: []
  };
  const docNode: ExplorerNodePayload = {
    id: "docs/guide.md",
    name: "guide.md",
    codePath: "docs/guide.md",
    codeRelativePath: "docs/guide.md",
    docPath: ".mdmd/layer-4/docs/guide.md.mdmd.md",
    docRelativePath: ".mdmd/layer-4/docs/guide.md.mdmd.md",
    archetype: "document",
    dependencies: [{ targetId: "src/router.ts", label: "router", raw: "../src/router.ts", resolved: true, kind: "dependency" }],
    dependents: [],
    missingDependencies: [],
    publicSymbols: ["Overview (heading)", "Error Handling (heading)", "Overview (heading #2)"]
  };
  const docFile: GraphFile = {
    codePath: "docs/guide.md",
    docPath: ".mdmd/layer-4/docs/guide.md.mdmd.md",
    layer: 4,
    archetype: "document",
    entries: [],
    authored: "",
    description: "Walkthrough of the router.",
    symbols: [
      { name: "Overview (heading)", slug: "overview-heading", kind: "heading", flags: [], references: [], sections: [] },
      { name: "Error Handling (heading)", slug: "error-handling-heading", kind: "heading", flags: [], references: [], sections: [] },
      { name: "Overview (heading #2)", slug: "overview-heading-2", kind: "heading", flags: [], references: [], sections: [] }
    ],
    dependencies: [],
    edges: [{ kind: "import", label: "router", to: "src/router.ts" }],
    outbound: ["src/router.ts"],
    inbound: []
  };
  const codeFile: GraphFile = {
    codePath: "src/router.ts",
    docPath: ".mdmd/layer-4/src/router.ts.mdmd.md",
    layer: 4,
    archetype: "implementation",
    entries: [],
    authored: "",
    symbols: [],
    dependencies: [],
    edges: [],
    outbound: [],
    inbound: ["docs/guide.md", "src/app.ts"]
  };
  const context: ReaderLinkContext = {
    nodesById: new Map([[codeNode.id, codeNode], [appNode.id, appNode], [docNode.id, docNode]]),
    files: { [codeFile.codePath]: codeFile, [docFile.codePath]: docFile },
    bundledMarkdown: {
      "docs/guide.md": "# Overview\n\nSee [router](../src/router.ts).\n\n## Error Handling\n\nThrows clearly.\n\n## Overview\n\nSecond overview.\n"
    }
  };

  it("resolves GitHub heading anchors including duplicate #overview-1 to exact document heading symbols", () => {
    const slugs = headingSlugsOf(docFile.symbols);
    expect(slugs.get("Overview (heading)")).toBe("overview");
    expect(slugs.get("Error Handling (heading)")).toBe("error-handling");
    expect(slugs.get("Overview (heading #2)")).toBe("overview-1");

    expect(fileInspection(docNode, "error-handling", context)).toEqual({
      kind: "file",
      nodeId: "docs/guide.md",
      symbol: "Error Handling (heading)"
    });
    expect(fileInspection(docNode, "overview-1", context)).toEqual({
      kind: "file",
      nodeId: "docs/guide.md",
      symbol: "Overview (heading #2)"
    });
    expect(resolveReaderTarget("../docs/guide.md#error-handling", "src/router.ts", context)).toEqual({
      kind: "file",
      nodeId: "docs/guide.md",
      symbol: "Error Handling (heading)"
    });
  });

  it("renders full bundled Markdown prose with relative workspace links and graph Dependencies for document nodes", () => {
    const html = renderBundledDocumentNode(docNode, docFile, context.bundledMarkdown!["docs/guide.md"], context);
    expect(html).toContain('data-reader-section="document"');
    expect(html).toContain('<h1 id="overview">Overview</h1>');
    expect(html).toContain('<h2 id="error-handling">Error Handling</h2>');
    expect(html).toContain('<h2 id="overview-1">Overview</h2>');
    expect(html).toContain('data-node-id="src/router.ts"');
    expect(html).toContain('data-reader-section="dependencies"');
  });

  it("separates citing document nodes into Cited By rather than Dependents on non-document files", () => {
    const html = renderDocumentation(codeFile, codeNode, context);
    const dependentsSection = html.split('data-reader-section="dependents"')[1]?.split('data-reader-section="cited-by"')[0] ?? "";
    const citedBySection = html.split('data-reader-section="cited-by"')[1] ?? "";
    expect(dependentsSection).toContain("src/app.ts");
    expect(dependentsSection).not.toContain("docs/guide.md");
    expect(citedBySection).toContain('data-node-id="docs/guide.md"');
    expect(citedBySection).toContain("<code>docs/guide.md</code>");
  });

  it("renders composed top-level source descriptions resolving doc-relative links with reference definitions", () => {
    const fileWithDesc: GraphFile = {
      ...codeFile,
      authored: "",
      description: "Follows [the guide](../../../docs/guide.md#error-handling) and [by ref][guide].\n\n[guide]: ../../../docs/guide.md \"The guide\""
    };
    const html = renderDocumentation(fileWithDesc, codeNode, context);
    expect(html).toContain('data-reader-section="description"');
    expect(html).toContain('data-node-id="docs/guide.md"');
    expect(html).toContain('data-symbol="Error Handling (heading)"');
    expect(html).toContain(">by ref</a>");
    expect(html).not.toContain("[guide]:");
  });
});
