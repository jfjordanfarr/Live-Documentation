import { describe, expect, it } from "vitest";

import { BLANK_SCANNER_FILENAME, renderBlankCopyCard, resolveBlankScannerHref } from "./sources-view";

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
  it("renders both Download Blank Copy (.html) and Open Scanner Here links with local-first wording", () => {
    const html = renderBlankCopyCard("/live-documentation-scanner.html", false);

    expect(html).toContain('data-section="blank-copy"');
    expect(html).toContain('id="sources-download-blank-copy"');
    expect(html).toContain(`download="${BLANK_SCANNER_FILENAME}"`);
    expect(html).toContain('href="/live-documentation-scanner.html"');
    expect(html).toContain("Download Blank Copy (.html)");
    expect(html).toContain('id="sources-open-scanner"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener"');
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
