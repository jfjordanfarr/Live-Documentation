/** A document that is not Markdown is shown as its author wrote it, with its titles as places to go to. */
import { describe, expect, it } from "vitest";

import type { GraphFile } from "@live-documentation/engine/live-docs/graph";

import { renderDocumentText } from "./reader-document";

const title = (name: string, sourceLine: number): GraphFile["symbols"][number] => ({ name, sourceLine, kind: "heading", flags: [], references: [], sections: [] });

describe("renderDocumentText", () => {
  it("renders Markdown, and what no reader knows for a document, as before", () => {
    expect(renderDocumentText("docs/guide.md", "# Guide\n\n*So*", undefined)).toContain('<h1 id="guide">Guide</h1>');
    expect(renderDocumentText("docs/guide.notes", "# Guide", undefined)).toContain('<h1 id="guide">Guide</h1>');
  });

  it("shows another format as it is written, each title the scan found a heading without the marks that set it off", () => {
    const text = "Before & <b>.\r\n\r\n=======\r\n Guide\r\n=======\r\n\r\n.. code::\r\n\r\n   # not a title\r\n\r\nUse\r\n---\r\n* a list\r\n\r\nUse\r\n---\r\n";
    expect(renderDocumentText("docs/guide.rst", text, { symbols: [title("Guide", 4), title("Use (heading overload 1)", 11), title("Use (heading overload 2)", 15)] })).toBe(
      '<pre class="reader-written">Before &amp; &lt;b&gt;.</pre><h3 id="guide">Guide</h3><pre class="reader-written">.. code::\n\n   # not a title</pre>'
      + '<h3 id="use">Use</h3><pre class="reader-written">* a list</pre><h3 id="use-1">Use</h3>'
    );
    expect(renderDocumentText("guide.adoc", "= Guide\n\n== Use it ==\nSo.\n", { symbols: [title("Guide", 1), title("Use it", 3)] })).toBe('<h3 id="guide">Guide</h3><h3 id="use-it">Use it</h3><pre class="reader-written">So.</pre>');
  });

  it("shows a licence whole, with the space before its lines and none around it", () => {
    expect(renderDocumentText("LICENSE", "\n\n      Apache License\n   Version 2.0\n\n", undefined)).toBe('<pre class="reader-written">      Apache License\n   Version 2.0</pre>');
  });
});
