/**
 * The reader of the plain-text documents that a repository keeps by name (`LICENSE`, `COPYING`, `NOTICE`, `CHANGELOG`,
 * `AUTHORS`, `CONTRIBUTING`, `README`, with no extension or `.txt`). Such a text has no format to hold a title or a
 * link, so this reader says what the file is, in its own first words, and nothing more.
 *
 * @module
 */

import { isPlainTextDocumentName } from "../../config/liveDocumentationConfig";
import { documentAdapter, type DocumentFacts } from "./documents";
import type { LanguageAdapter } from "./index";

/** A line that says nothing: marks alone, or an address alone. */
const SAYS_NOTHING = /^(?:[^\p{L}\p{N}]*|<?https?:\/\/\S+>?)$/u;
/** A line that names a person by their address of mail: a list of them is no paragraph, and the map has no use for it. */
const NAMES_A_PERSON = /\S@\S+\.\S/u;
/** The marks that Markdown and its like put before a title, which some of these files are written in all the same. */
const TITLE_MARK = /^(?:#{1,6}|={1,6}) +/u;
/** How much of a first paragraph is kept, at the end of a line: some of these files are one paragraph from end to end. */
const ENOUGH = 600;
/** A title that only says which of these files it is, as the file's name does. */
const SAYS_ITS_NAME = /^(?:readme|licen[cs]e|notice|change ?log|changes|authors|contributors|contributing)[:.]?$/iu;

/**
 * The first paragraph that says something, on one line: a licence's name, as it stands over its text; what a readme
 * says it is. A title that only repeats the file's name is passed over, and so is a list of people.
 */
function openingOf(raw: string): string | undefined {
  const lines = raw.replace(/^\uFEFF/u, "").split(/\r\n?|\n/u);
  let paragraph: string[] = [], length = 0, title: string | undefined;
  for (let index = 0; index <= lines.length; index += 1) {
    const line = lines[index]?.trim() ?? "";
    if (line !== "" && !NAMES_A_PERSON.test(line)) {
      if (!SAYS_NOTHING.test(line)) {
        if (length < ENOUGH) paragraph.push(line.replace(TITLE_MARK, ""));
        length += line.length;
      }
      // A line of marks under one line makes that line a title, and what it is a title of comes after it.
      else if (paragraph.length === 1 && /^([=\-~*#])\1+$/u.test(line)) {
        title ??= paragraph[0];
        paragraph = [];
        length = 0;
      }
      continue;
    }
    const words = paragraph.join(" ").replace(/\s+/gu, " ");
    paragraph = [];
    length = 0;
    if (words === "") continue;
    if (!SAYS_ITS_NAME.test(words)) return words;
    title ??= words;
  }
  return title;
}

function readPlainText(raw: string): DocumentFacts<never> {
  const description = openingOf(raw);
  return { ...(description !== undefined ? { description } : {}), symbols: [], links: [] };
}

/** Adapter for the plain-text documents known by their names. */
export const plainTextAdapter: LanguageAdapter = documentAdapter<never>({
  id: "plaintext",
  extensions: [],
  readsName: isPlainTextDocumentName,
  read: readPlainText,
  leadsTo: () => undefined
});
