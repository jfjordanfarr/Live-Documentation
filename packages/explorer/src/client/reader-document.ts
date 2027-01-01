/**
 * A document's whole text for the reader. Markdown is rendered; a document in any other format, a licence or a guide in
 * reStructuredText, is shown as it is written, for to render it as Markdown would show what its author did not write.
 * Its section titles, which the engine found, are headings all the same, so that a title chosen on the map opens there.
 */

import { isDocumentPath, isMarkdownDocument } from "@live-documentation/engine/config/liveDocumentationConfig";
import { symbolName } from "@live-documentation/engine/live-docs/document";
import type { GraphFile } from "@live-documentation/engine/live-docs/graph";

import { escapeHtml } from "./graph-helpers";
import { renderMarkdown } from "./markdown";
import { headingSlugsOf } from "./reader-links";

/** A line of marks that sets a title off, over it or under it. */
const MARKS = /^([^\p{L}\p{N}\s])\1+[ \t]*$/u;

/**
 * The text of a document as HTML.
 *
 * @param file - The document as the scan has it, which says on which lines its titles stand; without it a text that is not Markdown has none.
 * @param linkHandler - What a Markdown link becomes. The links of another format are among the file's dependencies, under the text.
 */
export function renderDocumentText(
  docPath: string,
  content: string,
  file: Pick<GraphFile, "symbols"> | undefined,
  linkHandler?: (href: string, text: string) => string
): string {
  if (!isDocumentPath(docPath) || isMarkdownDocument(docPath)) {
    return renderMarkdown(content, { linkHandler });
  }
  const lines = content.replace(/^\uFEFF/u, "").split(/\r\n?|\n/u);
  const symbols = file?.symbols ?? [], slugs = headingSlugsOf(symbols);
  const parts: string[] = [];
  const written = (from: number, to: number): void => {
    const text = lines.slice(from, to).join("\n").replace(/^(?:[ \t]*\n)+|\s+$/gu, "");
    if (text !== "") parts.push(`<pre class="reader-written">${escapeHtml(text)}</pre>`);
  };
  let from = 0;
  for (const symbol of symbols) {
    const at = (symbol.sourceLine ?? 0) - 1;
    if (at < from || at >= lines.length) continue;
    written(from, at > from && MARKS.test(lines[at - 1]) ? at - 1 : at);
    parts.push(`<h3 id="${escapeHtml(slugs.get(symbol.name) ?? "")}">${escapeHtml(symbolName(symbol))}</h3>`);
    from = at + (MARKS.test(lines[at + 1] ?? "") ? 2 : 1);
  }
  written(from, lines.length);
  return parts.join("");
}
