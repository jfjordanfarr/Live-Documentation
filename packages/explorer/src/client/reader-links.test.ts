import { describe, expect, it } from "vitest";

import { createReaderLinkHandler, type ReaderLinkContext } from "./reader-links";

/**
 * A link written in a scanned file is a stranger's text. It becomes a link a person can press only when it says where
 * it goes: the web or mail. Everything else stays words.
 */
describe("a link in scanned prose that the map cannot resolve", () => {
  const context: ReaderLinkContext = { nodesById: new Map(), files: {} };
  const link = createReaderLinkHandler("src/a.ts", context);

  it("is a pressable link for a web or mail address, opened apart and without a referrer", () => {
    expect(link("https://example.com/page", "page")).toBe('<a href="https://example.com/page" target="_blank" rel="noopener noreferrer">page</a>');
    expect(link("http://example.com/", "page")).toContain('href="http://example.com/"');
    expect(link("mailto:someone@example.com", "mail")).toContain('href="mailto:someone@example.com"');
  });

  it("stays words for an address with no scheme of its own, which a page opened from disk would read as a network share", () => {
    // On a page opened as a file, `//host/share` is `file://host/share`: on Windows, a share the click would sign in to.
    for (const address of ["//attacker.example/share/readme.md", "\\\\attacker.example\\share\\readme.md", "<//attacker.example/share>"]) {
      const html = link(address, "the notes");
      expect(html, address).not.toContain("<a ");
      expect(html, address).not.toContain("href");
      expect(html, address).toContain("the notes");
    }
  });

  it("stays words for every other scheme", () => {
    for (const address of ["file://host/share/readme.md", "javascript:alert(1)", "vscode://file/etc/passwd", "data:text/html,x", "ms-word:ofe|u|https://example.com/x.docx"]) {
      expect(link(address, "x"), address).not.toContain("<a ");
    }
  });
});
