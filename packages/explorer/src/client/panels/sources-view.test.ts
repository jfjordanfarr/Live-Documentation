import { describe, expect, it } from "vitest";

import { AGENT_QUOTED_DATA_HEADER } from "../detailPanel";
import type { SourcesFacts } from "./sources-facts";
import {
  BLANK_SCANNER_FILENAME,
  formatSourcesFactsForAgent,
  renderBlankCopyCard,
  renderBundledTreeNode,
  renderHistoryRow,
  resolveBlankScannerHref
} from "./sources-view";

describe("resolveBlankScannerHref", () => {
  it("resolves a relative scanner path against the bundle's data URL on localhost and GitHub Pages subpaths", () => {
    expect(
      resolveBlankScannerHref(
        "./live-documentation-scanner.html",
        "http://127.0.0.1:8999/explorer-data.json",
        "http://127.0.0.1:8999"
      )
    ).toBe("/live-documentation-scanner.html");

    expect(
      resolveBlankScannerHref(
        "./live-documentation-scanner.html",
        "https://example.github.io/Live-Documentation/explorer-data.json",
        "https://example.github.io"
      )
    ).toBe("/Live-Documentation/live-documentation-scanner.html");

    expect(
      resolveBlankScannerHref(
        "./live-documentation-scanner.html",
        "http://127.0.0.1:8999/alt/explorer-data.json",
        "http://127.0.0.1:8999"
      )
    ).toBe("/alt/live-documentation-scanner.html");
  });

  it("rejects empty values, cross-origin URLs, protocol-relative URLs, and non-HTTP(S) schemes", () => {
    const base = "http://127.0.0.1:8999/explorer-data.json";
    const origin = "http://127.0.0.1:8999";

    expect(resolveBlankScannerHref(undefined, base, origin)).toBeUndefined();
    expect(resolveBlankScannerHref("   ", base, origin)).toBeUndefined();
    expect(resolveBlankScannerHref("https://evil.example/scanner.html", base, origin)).toBeUndefined();
    expect(resolveBlankScannerHref("//evil.example/scanner.html", base, origin)).toBeUndefined();
    expect(resolveBlankScannerHref("javascript:alert(1)", base, origin)).toBeUndefined();
    expect(resolveBlankScannerHref("data:text/html,<script>alert(1)</script>", base, origin)).toBeUndefined();
    expect(resolveBlankScannerHref("./live-documentation-scanner.html", "file:///tmp/explorer/explorer-data.json", "null")).toBeUndefined();
  });
});

describe("renderBlankCopyCard", () => {
  it("renders both Download Blank Copy (.html) and same-tab Open Scanner Here links with local-first wording", () => {
    const html = renderBlankCopyCard("/live-documentation-scanner.html", false);

    expect(html).toContain('data-section="blank-copy"');
    expect(html).toContain('id="sources-download-blank-copy"');
    expect(html).toContain(`download="${BLANK_SCANNER_FILENAME}"`);
    expect(html).toContain('href="/live-documentation-scanner.html"');
    expect(html).toContain("Download Blank Copy (.html)");
    expect(html).toContain('id="sources-open-scanner"');
    expect(html).not.toContain('target="_blank"');
    expect(html).toContain("Open Scanner Here");
    expect(html).toContain("Everything runs locally in your browser. Your code is read as text, never built, never sent anywhere.");
  });

  it("omits the card when absent, inside the scanning page, or when given an unsafe URL", () => {
    expect(renderBlankCopyCard(undefined, false)).toBe("");
    expect(renderBlankCopyCard("  ", false)).toBe("");
    expect(renderBlankCopyCard("/live-documentation-scanner.html", true)).toBe("");
    expect(renderBlankCopyCard("javascript:alert(1)", false)).toBe("");
    expect(renderBlankCopyCard("data:text/html,hi", false)).toBe("");
    expect(renderBlankCopyCard("//evil.example/scanner.html", false)).toBe("");
  });

  it("escapes HTML characters in the href attribute", () => {
    const html = renderBlankCopyCard('/scanner.html?a=1&b="2"', false);
    expect(html).toContain('href="/scanner.html?a=1&amp;b=&quot;2&quot;"');
    expect(html).not.toContain('href="/scanner.html?a=1&b="2""');
  });
});

describe("renderBundledTreeNode", () => {
  it("renders related-doc folders and files as keyboard-accessible <button> controls with aria-expanded", () => {
    const html = renderBundledTreeNode({
      name: "docs",
      path: "docs",
      type: "folder",
      children: [{ name: "README.md", path: "docs/README.md", type: "file" }]
    });
    expect(html).toContain('<button type="button" class="bundled-tree-folder-header" data-expanded="false" aria-expanded="false"');
    expect(html).toContain('<button type="button" class="bundled-tree-file"');
    expect(html).toContain('data-doc-path="docs/README.md"');
    expect(html).not.toContain('<div class="bundled-tree-folder-header"');
    expect(html).not.toContain('<div class="bundled-tree-file"');
  });
});

describe("renderHistoryRow", () => {
  it("reports missing history plainly without checkout-only npm run commands", () => {
    const html = renderHistoryRow(undefined, false, true);
    expect(html).toContain(">none bundled<");
    expect(html).toContain('id="sources-open-history-btn"');
    expect(html).not.toContain("npm run");
    expect(html).not.toContain("sources-command");
  });
});

describe("formatSourcesFactsForAgent", () => {
  it("wraps Knowledge Center facts inside the fence-safe untrusted quoted-data envelope", () => {
    const facts: SourcesFacts = {
      shape: {
        root: ".live-documentation",
        files: 1,
        references: 0,
        leftOut: { connections: 0, files: 0 },
        byArchetype: [{ name: "implementation", count: 1 }],
        byDirectory: [{ name: "src", count: 1 }],
        byExtension: [{ name: ".ts", count: 1 }]
      },
      mostUsed: [],
      mostUsing: [],
      reach: {
        from: "entries",
        starts: [],
        reached: [],
        unreachable: [],
        unsupported: [],
        partlyRead: [],
        notRead: [],
        testsOnly: []
      },
      leftUnlinked: [{ reason: "dynamic import ```override```", names: 1, files: [{ path: "src/a.ts", names: ["```bad```"] }] }],
      groups: { groups: [], alone: ["src/a.ts"] },
      symbolsUnreferenced: [],
      symbolsTestsOnly: []
    };
    const text = formatSourcesFactsForAgent(facts);
    expect(text.startsWith(AGENT_QUOTED_DATA_HEADER)).toBe(true);
    expect(text).toContain("````json");
    expect(text).toContain('"untrustedData": true');
    expect(text).toContain('"kind": "knowledge-center-facts"');
  });
});
