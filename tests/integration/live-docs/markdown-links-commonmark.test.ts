/**
 * Compare every tracked Markdown document's links, images and autolinks with commonmark.js.
 * Keep the known limit on fences inside list items reproducible even when documents change.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { readMarkdownLinks } from "@live-documentation/engine/tooling/markdownLinks";

interface Node { type: string; destination: string; title: string }
const { Parser } = createRequire(__filename)("commonmark") as { Parser: new () => { parse(text: string): { walker(): { next(): { entering: boolean; node: Node } | null } } } };

const ROOT = path.resolve(__dirname, "../../..");

/**
 * The reference implementation's URL normalization (mdurl's `encode`): a valid percent-escape and the characters
 * it leaves are kept, anything else is percent-encoded as UTF-8. It is how commonmark.js writes a destination into
 * its tree, not how a link is read, so the rule's destinations pass through it before they are compared.
 */
function normalizeUri(uri: string): string {
  let result = "";
  for (let index = 0; index < uri.length; index += 1) {
    const character = uri[index];
    const code = character.charCodeAt(0);
    if (character === "%" && /^[0-9a-f]{2}$/iu.test(uri.slice(index + 1, index + 3))) {
      result += uri.slice(index, index + 3);
      index += 2;
    } else if (/[A-Za-z0-9;/?:@&=+$,\-_.!~*'()#]/u.test(character)) {
      result += character;
    } else if (code >= 0xd800 && code <= 0xdbff && /[\udc00-\udfff]/u.test(uri[index + 1] ?? "")) {
      result += encodeURIComponent(character + uri[index + 1]);
      index += 1;
    } else {
      result += code >= 0xd800 && code <= 0xdfff ? "%EF%BF%BD" : encodeURIComponent(character);
    }
  }
  return result;
}

function referenceLinks(text: string): string[] {
  const links: string[] = [];
  const walker = new Parser().parse(text).walker();
  for (let event = walker.next(); event; event = walker.next()) {
    if (event.entering && (event.node.type === "link" || event.node.type === "image")) links.push(`${event.node.destination} ${JSON.stringify(event.node.title ?? "")}`);
  }
  return links;
}

describe("Markdown links against commonmark.js", () => {
  it("matches every destination and title, including duplicates, in each tracked document", () => {
    const files = execFileSync("git", ["ls-files", "-z", "*.md", "*.markdown"], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 26 }).split("\0").filter(Boolean);
    expect(files.length).toBeGreaterThan(1_000);
    let links = 0;
    for (const file of files) {
      const absolute = path.join(ROOT, file);
      if (!existsSync(absolute)) continue;
      const text = readFileSync(absolute, "utf8");
      const rule = readMarkdownLinks(text).links.map((link) => `${normalizeUri(link.destination)} ${JSON.stringify(link.title ?? "")}`);
      const reference = referenceLinks(text);
      links += reference.length;
      expect(rule.sort(), file).toEqual(reference.sort());
    }
    expect(links, "the repository's documents hold tens of thousands of links").toBeGreaterThan(10_000);
  }, 300_000);

  it("still counts two examples inside a fence indented four spaces under a list item", () => {
    // From the December 6, 2025 second summary before e4ece310b. CommonMark treats both lines as code.
    const text = [
      "- **Result**: C files now have `### Dependencies` with symbol-level links:",
      "    ```markdown",
      "    - [`logger.log_message`](./logger.h.mdmd.md#symbol-log_message)",
      "    - [`metrics.compute_average`](./metrics.h.mdmd.md#symbol-compute_average)",
      "    ```"
    ].join("\n");
    expect(referenceLinks(text)).toEqual([]);
    expect(readMarkdownLinks(text).links.map(link => link.destination)).toEqual([
      "./logger.h.mdmd.md#symbol-log_message", "./metrics.h.mdmd.md#symbol-compute_average"
    ]);
  });
});
