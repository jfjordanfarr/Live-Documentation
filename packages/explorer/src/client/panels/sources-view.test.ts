import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect, it } from "vitest";

import type { StopsReport } from "@live-documentation/engine/live-docs/stops";

import { AGENT_QUOTED_DATA_HEADER } from "../detailPanel";
import type { SourcesFacts } from "./sources-facts";
import {
  BLANK_SCANNER_FILENAME,
  formatSourcesFactsForAgent,
  renderBlankCopyCard,
  renderBundledTreeNode,
  renderHistoryRow,
  renderMissing,
  renderReadingStops,
  renderWalkthroughsSection,
  resolveBlankScannerHref,
  resolveStaticWalkthroughs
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

describe("renderReadingStops", () => {
  const sampleStops: StopsReport = {
    examined: 10,
    total: 5,
    groups: [
      {
        reason: "not-read",
        label: "Not read",
        detail: "File not read or partly read",
        count: 2,
        items: [
          { file: "src/broken.cs", name: "lines 10-18", detail: "partly read" },
          { file: "src/whole.json", name: "lines 1-5", detail: "whole file" }
        ]
      },
      {
        reason: "left-out",
        label: "Left out",
        detail: "Left out by your list (count only, never a name)",
        count: 3,
        items: [{ file: "App/Orders.cs", count: 3 }]
      }
    ]
  };

  it("renders non-empty stop chips with <= 2-word labels, counts, tooltips, and aria-describedby without fabricating dormant reasons", () => {
    const html = renderReadingStops(sampleStops, null);
    expect(html).toContain('data-section="stops"');
    expect(html).toContain('data-stop-reason="not-read"');
    expect(html).toContain('aria-describedby="stop-help-not-read"');
    expect(html).toContain('title="File not read or partly read"');
    expect(html).toContain(">Not read<");
    expect(html).toContain(">Left out<");
    expect(html).not.toContain('data-stop-reason="internal-code"');
  });

  it("expands Not read files as press-only buttons and keeps Left out strictly count-only", () => {
    const notReadHtml = renderReadingStops(sampleStops, "not-read");
    expect(notReadHtml).toContain('data-active-stop="not-read"');
    expect(notReadHtml).toContain('data-node-id="src/broken.cs"');
    expect(notReadHtml).toContain("lines 10-18");
    expect(notReadHtml).toContain("lines 1-5 (whole file)");

    const leftOutHtml = renderReadingStops(sampleStops, "left-out");
    expect(leftOutHtml).toContain('data-node-id="App/Orders.cs"');
    expect(leftOutHtml).toContain("3 connections to files left out");
    expect(leftOutHtml).not.toContain("sources-stop-target");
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

    const snapshotHtml = renderHistoryRow(undefined, true, true, true);
    expect(snapshotHtml).toContain(">none (not included in this snapshot)<");
    expect(snapshotHtml).not.toContain("scanned in browser");

    const browserScanHtml = renderHistoryRow(undefined, true, true, false);
    expect(browserScanHtml).toContain(">none (scanned in browser)<");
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
      missing: [],
      stops: { examined: 1, total: 0, groups: [] },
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

describe("renderMissing", () => {
  const render = (missing: SourcesFacts["missing"]): string => renderMissing({ facts: { missing } as SourcesFacts, perspective: "2d", onLocalVisit: () => undefined });
  it("says each file that is not there with the way to the files that name it, and how many more there are", () => {
    const html = render([{ missing: "css/<gone>.css", namedBy: ["a.html", "b.html", "c.html", "d.html", "e.html", "f.html"] }]);
    expect(html).toContain('<code class="sources-missing">css/&lt;gone&gt;.css</code>');
    expect(html.match(/data-visit=/gu)).toHaveLength(4);
    expect(html).toContain('data-visit="?view=local&amp;mode=2d&amp;node=a.html"');
    expect(html).toContain(">+2<");
    expect(html).not.toContain("<details");
  });
  it("folds a long list away under its count, and is nothing where nothing is missing", () => {
    expect(render(Array.from({ length: 21 }, (_, index) => ({ missing: `${index}.png`, namedBy: ["a.html"] })))).toMatch(/>21<[\s\S]*<details/u);
    expect(render([])).toBe("");
  });
});

describe("resolveStaticWalkthroughs and renderWalkthroughsSection", () => {
  it("resolves curated sample walkthroughs cleanly on localhost and GitHub Pages subpaths and marks the current page", () => {
    const atRoot = resolveStaticWalkthroughs({
      blankScannerHref: "/Live-Documentation/live-documentation-scanner.html",
      locationHref: "https://example.github.io/Live-Documentation/?view=sources",
      rootName: "Live-Documentation",
      hasSampleStarts: true
    });
    expect(atRoot.map(item => [item.id, item.href, item.current])).toEqual([
      ["live-documentation", "/Live-Documentation/", true],
      ["estate", "/Live-Documentation/samples/estate/", false],
      ["history", "/Live-Documentation/samples/history/", false],
      ["rosetta-typescript", "/Live-Documentation/samples/rosetta/typescript/", false]
    ]);

    const insideEstate = resolveStaticWalkthroughs({
      blankScannerHref: "/Live-Documentation/samples/estate/live-documentation-scanner.html",
      locationHref: "https://example.github.io/Live-Documentation/samples/estate/?view=world",
      rootName: "estate"
    });
    expect(insideEstate.map(item => [item.id, item.href, item.current])).toEqual([
      ["live-documentation", "/Live-Documentation/", false],
      ["estate", "/Live-Documentation/samples/estate/", true],
      ["history", "/Live-Documentation/samples/history/", false],
      ["rosetta-typescript", "/Live-Documentation/samples/rosetta/typescript/", false]
    ]);

    const html = renderWalkthroughsSection(insideEstate);
    expect(html).toContain('data-section="walkthroughs"');
    expect(html).toContain('<a class="sources-file" href="/Live-Documentation/">Live Documentation</a>');
    expect(html).toContain('<span class="sources-file" aria-current="page">Multi-Service Estate</span>');
    expect(html).toContain(">Here<");
    expect(html).toContain('href="/Live-Documentation/samples/history/"');
    expect(html).toContain('href="/Live-Documentation/samples/rosetta/typescript/"');
  });

  it("never renders walkthrough links in standalone file:// copies, in-page scans, read-only shares, or unrelated repos", () => {
    expect(resolveStaticWalkthroughs({
      blankScannerHref: "./live-documentation-scanner.html",
      locationHref: "file:///tmp/explorer/index.html",
      rootName: "Live-Documentation",
      hasSampleStarts: true
    })).toEqual([]);

    expect(resolveStaticWalkthroughs({
      blankScannerHref: "/live-documentation-scanner.html",
      locationHref: "http://127.0.0.1:8766/",
      scannedInPage: true,
      rootName: "Live-Documentation",
      hasSampleStarts: true
    })).toEqual([]);

    expect(resolveStaticWalkthroughs({
      blankScannerHref: "/live-documentation-scanner.html",
      locationHref: "http://127.0.0.1:8766/",
      readOnlyShare: true,
      rootName: "Live-Documentation",
      hasSampleStarts: true
    })).toEqual([]);

    expect(resolveStaticWalkthroughs({
      blankScannerHref: "/live-documentation-scanner.html",
      locationHref: "https://internal.corp.example/billing/",
      rootName: "billing-service",
      hasSampleStarts: false
    })).toEqual([]);

    expect(renderWalkthroughsSection([])).toBe("");
  });

  it("keeps the Knowledge Center header fixed above a scrolling body and gives reader <pre> blocks a horizontal scroll affordance", () => {
    const css = fs.readFileSync(path.join(__dirname, "../styles/shell.css"), "utf8");
    expect(css).toMatch(/#view-sources\.sources-overlay\.is-overlay\s+\.sources-view\s*\{[^}]*display:\s*flex;[^}]*flex-direction:\s*column;[^}]*overflow:\s*hidden;/u);
    expect(css).toMatch(/#view-sources\.sources-overlay\s+\.sources-header\s*\{[^}]*flex:\s*none;/u);
    expect(css).toMatch(/#view-sources\.sources-overlay\s+\.sources-body\s*\{[^}]*flex:\s*1 1 auto;[^}]*min-height:\s*0;[^}]*overflow-y:\s*auto;/u);
    expect(css).toMatch(/#view-sources\.sources-overlay\s+\.sources-panel\s*\{[^}]*flex:\s*none;/u);
    expect(css).toMatch(/#view-sources\.sources-overlay\.is-overlay\s+\.sources-body::-webkit-scrollbar\s*\{[^}]*width:\s*7px;/u);
    expect(css).not.toMatch(/\.sources-view::-webkit-scrollbar/u);
    expect(css).toContain("@supports (-moz-orient: inline)");
    expect(css).not.toContain("@supports not selector(::-webkit-scrollbar)");
    expect(css).toContain("scrollbar-width: thin;");
    expect(css).toMatch(/body\.knowledge-center-open #views::after\s*\{[^}]*z-index:\s*410;[^}]*pointer-events:\s*none;/u);
    expect(css).not.toContain('html[data-world-sky="light"] body.world-active:not(.knowledge-center-open) .frame-crumbs');
    expect(css).toContain('html[data-world-sky="light"] body.world-active #view-sources.sources-overlay');
    expect(css).toContain('html:not([data-ground="light"])[data-world-sky="light"] body.world-active .share-popover');
    expect(css).toContain("--signal-error: color-mix(in srgb, rgb(var(--signal-error-rgb)) 50%, var(--world-light-text));");
    expect(css).toMatch(/html\[data-world-sky="light"\] body\.world-active \.pin-tray\s*\{[^}]*--line-border:\s*color-mix\(in srgb, var\(--world-light-muted\) 75%, var\(--world-light-page\)\);/u);
    expect(css).toMatch(/#view-sources\.sources-overlay\.is-overlay\[data-can-scroll-down\]::after\s*\{[^}]*opacity:\s*1;/u);
    expect(css).toMatch(/\.reader-prose pre\s*\{[^}]*overflow-x:\s*auto;[^}]*scrollbar-width:\s*thin;/u);
    expect(css).toMatch(/\.reader-prose pre\s*\{[^}]*no-repeat local[^}]*no-repeat scroll/u);

    const viewSrc = fs.readFileSync(path.join(__dirname, "sources-view.ts"), "utf8");
    expect(viewSrc).toContain('const body = container.querySelector<HTMLElement>(".sources-body") ?? container;');
    expect(viewSrc).toContain("scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop > 2");
    expect(viewSrc).toContain('container.addEventListener("toggle", state.sync, { capture: true });');
    expect(viewSrc).toContain('class="action-btn ghost" id="copy-stops-agent-btn"');
    expect(viewSrc).toContain('id="copy-facts-agent-btn" type="button" class="action-btn ghost"');
    expect(viewSrc).toContain("`${entry.name}\\u00A0${entry.count.toLocaleString()}`");
    expect(viewSrc).toContain('data-section="nested-repositories"');
    expect(viewSrc).toContain("if (!repos || repos.length === 0)");
    expect(viewSrc).toContain('button[data-open-directory]');
    expect(viewSrc).toContain("formatNestedRepoStatus(repo, rootName)");
    expect(css).toContain("#view-sources.sources-overlay .sources-nested-list");

    const stopsHtml = renderReadingStops({
      examined: 1,
      total: 1,
      groups: [{ reason: "unsupported", label: "Unsupported", detail: "No reader", count: 1, items: [{ file: "a.bin" }] }]
    });
    expect(stopsHtml).toContain('class="action-btn ghost" id="copy-stops-agent-btn"');
  });
});
