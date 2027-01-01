/**
 * The reader of reStructuredText (`.rst`), in which Python's projects and many others write their guides: section titles
 * as symbols, the opening paragraph as the file's description, and the files a document names as its links.
 *
 * @remarks
 * The blocks are read as docutils reads them (`docutils/parsers/rst/states.py`): a title is a line with a line of marks
 * under it, or between two, at the left edge of the document; its level is the order in which its marks first came. What
 * is indented belongs to what stands above it, and is read as its own small document without titles. Nothing in a
 * comment, a literal block, a directive of code or a directive this reader does not know is read at all.
 *
 * **A link** is a file the text names plainly: `include`, `literalinclude`, `image` and `figure` with their paths,
 * a picture's `:target:`, a table's or a raw block's `:file:`, `:download:`, and a hyperlink target or an address in
 * angle brackets that is a relative path. Sphinx's `toctree` entries and `:doc:` name a document without its ending, and
 * a `toctree` with `:glob:` names all that match. `automodule` and its kin name a module, a class or a function of
 * Python as an import does, and lead where the import would (`pythonOriginOf`).
 *
 * **Not a link**, since the text here does not settle it: a label (`:ref:`), a role that a project defines (`:man:`), a
 * name that Sphinx looks up among what other documents describe (`:class:`, `:c:func:`), and a substitution.
 *
 * Measured against docutils and Sphinx (`tests/integration/live-docs/documents.oracle.test.ts`).
 *
 * @module
 */

import { compareText } from "../../tooling/compareText";
import path from "../../tooling/enginePath";
import { linkPath } from "../../tooling/markdownLinks";
import { normalizeWorkspacePath } from "../../tooling/pathUtils";
import {
  documentAdapter,
  EXTERNAL_SCHEME,
  fileAt,
  headingSymbols,
  linkCandidate,
  pathTarget,
  wayTo,
  type DocumentFacts,
  type DocumentHeading,
  type DocumentPlace,
  type LinkTarget
} from "./documents";
import type { LanguageAdapter, WorkspaceFileIndex } from "./index";
import { pythonOriginOf } from "./python";
import { embeddedTarget, rstAddress, rstName, rstSpans, rstWords, SIMPLE_NAME, unescapeRst } from "./restructuredText.inline";
import { namesAFile } from "./webPaths";

// ============================================================================
// What a Document Says
// ============================================================================

/**
 * A file the text names, and how: by its path; by the address of a hyperlink; as a picture, whose path may be written as
 * either; as a document without its ending; as every document that matches a pattern; or as a name of Python's.
 */
interface RstLink {
  readonly as: "path" | "address" | "picture" | "document" | "documents" | "python";
  readonly name: string;
  readonly fragment?: string;
}

/** A line of a block, without the indentation of the block, and where it stands in the file (1-based). */
interface Line {
  readonly text: string;
  readonly line: number;
}

interface Title {
  readonly level: number;
  readonly text: string;
  readonly line: number;
}

/** Lines that make a title: its text, the marks it is set with, and how many lines they are. */
interface TitleLines extends Omit<Title, "level"> {
  readonly style: string;
  readonly height: number;
}

/** What stands at the left edge of the document, in order, as far as its opening words depend on it. */
type Part = { readonly is: "title"; readonly title: Title } | { readonly is: "paragraph"; readonly text: string } | { readonly is: "other" };

// ============================================================================
// Marks of a Block (docutils' `Body.patterns`)
// ============================================================================

/** A line of one mark repeated: a title's underline, or a transition. */
const MARKS = /^([!-/:-@[-`{-~])\1*$/u;
const BULLET = /^[-+*\u2022\u2023\u2043](?: +|$)/u;
const ENUMERATOR = /^(?:\(([0-9]+|[a-zA-Z]|[ivxlcdm]+|[IVXLCDM]+|#)\)|([0-9]+|[a-zA-Z]|[ivxlcdm]+|[IVXLCDM]+|#)([.)]))(?: +|$)/u;
const ROMAN = /^m{0,4}(?:cm|cd|d?c{0,3})(?:xc|xl|l?x{0,3})(?:ix|iv|v?i{0,3})$/iu;
const FIELD = /^:(?![: ])((?:[^:\\]|\\.|:(?![ `]|$))*)(?<! ):(?: +|$)/u;
const OPTION = /^(?:[-+][a-zA-Z0-9](?: ?(?:[a-zA-Z][a-zA-Z0-9_-]*|<[^<>]+>))?|(?:--|\/)[a-zA-Z0-9][a-zA-Z0-9_-]*(?:[ =](?:[a-zA-Z][a-zA-Z0-9_-]*|<[^<>]+>))?)(?=, | {2}|$)/u;
const DOCTEST = /^>>>(?: |$)/u;
const LINE_BLOCK = /^\|(?: +|$)/u;
const GRID_TABLE = /^\+-[-+]+-\+$/u;
const SIMPLE_TABLE = /^=+(?: +=+)+$/u;
const DIRECTIVE = new RegExp(`^(${SIMPLE_NAME}) ?::(?: +|$)`, "u");
const SUBSTITUTION = /^\|(?! )([^|]*[^|\s])\|(?: +|$)/u;
const NOTE = new RegExp(`^\\[(?:[0-9]+|#(?:${SIMPLE_NAME})?|\\*|${SIMPLE_NAME})\\](?: +|$)`, "u");

/** How deep blocks are read inside blocks. No document is written deeper, and a file made to exhaust the reader could be. */
const DEEPEST = 48;
/** How many columns of a table are read, for the same reason. */
const MOST_COLUMNS = 256;

/**
 * Directives whose lines are prose like the document's own, by docutils' names and Sphinx's; any other holds code, or
 * what a project's own directive makes of it, and is not read. `all` are prose from the directive's own line on, `titled`
 * have a short text there, and `below` have a name or a signature there and prose only under it.
 */
const PROSE: ReadonlyMap<string, "all" | "titled" | "below"> = new Map([
  ...["attention", "caution", "danger", "error", "hint", "important", "note", "tip", "warning", "epigraph", "highlights",
    "pull-quote", "compound", "header", "footer", "seealso", "hlist", "glossary", "todo"].map((name) => [name, "all"] as const),
  ...["admonition", "topic", "sidebar", "table", "list-table", "rubric", "centered", "versionadded", "versionchanged",
    "deprecated", "versionremoved"].map((name) => [name, "titled"] as const),
  // The last of these are what Sphinx lets a document describe in its first domain, Python's.
  ...["container", "class", "rst-class", "figure", "function", "data", "exception", "method", "staticmethod", "classmethod",
    "attribute", "property", "decorator", "decoratormethod", "describe", "object", "option", "envvar", "confval", "program"].map((name) => [name, "below"] as const)
]);
/** What Sphinx lets a document describe in a named domain (`c:function`), with prose under it. */
const DESCRIBES = /^(?:c|cpp|py|js|rst|std):[a-z-]+$/u;
/** Directives that hold a part of the document itself, its titles among it, for some of its outputs. */
const HOLDS_A_PART: ReadonlySet<string> = new Set(["only", "ifconfig"]);

const AUTODOC = /^auto(?:module|class|exception|function|decorator|data|(method|attribute|property))$/u;
const CURRENT_MODULE = /^(?:py:)?(?:current)?module$/u;

/** What Sphinx itself makes, and a `toctree` may name. */
const MADE_BY_SPHINX: ReadonlySet<string> = new Set(["self", "genindex", "modindex", "search"]);

const indentOf = (text: string): number => text.length - text.trimStart().length;

/** The lines from `from` that belong to what stands above them, blank or indented, and where they end; without the blank lines behind them. */
function indented(lines: readonly Line[], from: number, least = 1): { block: Line[]; next: number } {
  let next = from;
  while (next < lines.length && (lines[next].text === "" || indentOf(lines[next].text) >= least)) next += 1;
  let end = next;
  while (end > from && lines[end - 1].text === "") end -= 1;
  return { block: lines.slice(from, end), next };
}

/** A block without the indentation all its lines share. */
function dedented(block: readonly Line[]): Line[] {
  let edge = Infinity;
  for (const { text } of block) if (text !== "") edge = Math.min(edge, indentOf(text));
  return block.map(({ text, line }) => ({ text: text.slice(edge === Infinity ? 0 : edge), line }));
}

/** The text of a paragraph's lines, and whether a literal block follows it (`::` at its end). */
function paragraphOf(lines: readonly Line[]): { text: string; literal: boolean } {
  const text = lines.map((each) => each.text).join("\n");
  if (!text.endsWith("::") || /(?:^|[^\\])(?:\\\\)*\\::$/u.test(text)) return { text, literal: false };
  return { text: text.length === 2 ? "" : /[ \n]::$/u.test(text) ? text.slice(0, -3).trimEnd() : text.slice(0, -1), literal: true };
}

/** A title's address, as docutils makes it (`nodes.make_id`): letters and digits of ASCII, with hyphens for all between them. */
const rstId = (name: string): string =>
  name.toLowerCase().normalize("NFKD").replace(/[^\u0020-\u007e\s]/gu, "").replace(/[^a-z0-9]+/gu, "-").replace(/^[-0-9]+|-+$/gu, "");

// ============================================================================
// Blocks
// ============================================================================

/** Reads one document, block by block, and keeps what it says. */
class RstReading {
  readonly parts: Part[] = [];
  readonly links: RstLink[] = [];
  readonly substitutions = new Map<string, string>();
  readonly targets = new Set<string>();
  /**
   * The marks of titles in the order they first came, which is the order of their levels, under the level they begin
   * below; and the marks of the document around, where this is what `only` holds of it.
   */
  private styles: string[] = [];
  private under = 0;
  private around: readonly string[] = [];
  private level = 0;
  /** The module that `.. module::` or `.. currentmodule::` last named. */
  private module = "";

  /**
   * Reads the lines of one block.
   *
   * @param own - Whether the block is the document itself, or what `only` holds of it: a title may stand there, and the
   * order of what does decides the document's opening words.
   */
  block(lines: readonly Line[], depth = 0, own = true): void {
    if (depth > DEEPEST) return;
    const say = (part: Part): void => {
      if (own) this.parts.push(part);
    };
    const inside = (block: readonly Line[]): void => this.block(block, depth + 1, false);

    let at = 0;
    while (at < lines.length) {
      const { text, line } = lines[at];
      if (text === "") {
        at += 1;
        continue;
      }
      if (text[0] === " ") {
        const quote = indented(lines, at);
        inside(dedented(quote.block));
        say({ is: "other" });
        at = quote.next;
        continue;
      }
      if (text === ".." || text.startsWith(".. ")) {
        at = this.explicit(lines, at, depth, own);
        continue;
      }
      if (text === "__" || text.startsWith("__ ")) {
        at = this.target(lines, at, text.slice(2).trimStart());
        continue;
      }

      const listed = BULLET.exec(text)?.[0] ?? this.enumerator(text, lines[at + 1]?.text);
      if (listed !== undefined) {
        // The text of an item stands behind its mark, and what belongs to it is indented as far.
        const rest = indented(lines, at + 1, text.length > listed.length ? listed.length : 1);
        const first = { text: text.slice(listed.length), line };
        inside(first.text === "" ? dedented(rest.block) : [first, ...rest.block.map((each) => ({ text: each.text.slice(listed.length), line: each.line }))]);
        say({ is: "other" });
        at = rest.next;
        continue;
      }
      const field = FIELD.exec(text), option = field === null ? this.options(text, lines[at + 1]?.text) : undefined;
      if (field !== null || option !== undefined) {
        const rest = indented(lines, at + 1);
        inside([{ text: text.slice(field?.[0].length ?? option).trimStart(), line }, ...dedented(rest.block)]);
        // A list of fields before the first paragraph is the document's own front matter.
        if (field === null) say({ is: "other" });
        at = rest.next;
        continue;
      }
      if (DOCTEST.test(text)) {
        while (at < lines.length && lines[at].text !== "") at += 1;
        say({ is: "other" });
        continue;
      }
      if (LINE_BLOCK.test(text)) {
        const spoken: string[] = [];
        for (; at < lines.length && (LINE_BLOCK.test(lines[at].text) || lines[at].text.startsWith(" ")); at += 1) spoken.push(lines[at].text.replace(LINE_BLOCK, ""));
        this.inline(spoken.join("\n"));
        continue;
      }
      if (GRID_TABLE.test(text) || SIMPLE_TABLE.test(text)) {
        at = GRID_TABLE.test(text) ? this.gridTable(lines, at, inside) : this.simpleTable(lines, at, inside);
        say({ is: "other" });
        continue;
      }

      const title = MARKS.test(text) ? this.overlined(lines, at) : this.underlined(lines, at);
      if (title !== undefined) {
        if (own) this.title(title);
        at += title.height;
        continue;
      }
      if (MARKS.test(text) && text.length >= 4) {
        // A transition, which docutils allows where a title may stand, and is a mistake elsewhere.
        at += 1;
        continue;
      }
      at = this.paragraph(lines, at, inside, say);
    }
  }

  /** The mark of a numbered item, where the line begins one: docutils asks the next line, since a sentence may begin with `A.` too. */
  private enumerator(text: string, next: string | undefined): string | undefined {
    const match = ENUMERATOR.exec(text);
    if (match === null) return undefined;
    const ordinal = match[1] ?? match[2];
    if (/^[a-z]{2,}$/iu.test(ordinal) && !ROMAN.test(ordinal)) return undefined;
    if (next === undefined || next === "" || next[0] === " ") return match[0];
    const after = ENUMERATOR.exec(next);
    if (after === null || (after[1] === undefined) !== (match[1] === undefined) || after[3] !== match[3]) return undefined;
    const following = after[1] ?? after[2];
    if (following === "#" || !/^[0-9]+$/u.test(ordinal)) return match[0];
    return Number(following) === Number(ordinal) + 1 ? match[0] : undefined;
  }

  /** Where the options of a program end that the line begins with (`-a, --all  Show all`); nothing for a sentence that begins with a hyphen, or for options with nothing said of them. */
  private options(text: string, next: string | undefined): number | undefined {
    let end = OPTION.exec(text)?.[0].length;
    while (end !== undefined && text.startsWith(", ", end)) {
      const another = OPTION.exec(text.slice(end + 2));
      end = another === null ? undefined : end + 2 + another[0].length;
    }
    return end !== undefined && (text.startsWith("  ", end) || (end === text.length && next?.startsWith(" "))) ? end : undefined;
  }

  /** A title between two lines of marks, where one stands here. */
  private overlined(lines: readonly Line[], at: number): TitleLines | undefined {
    const over = lines[at].text, title = lines[at + 1], under = lines[at + 2];
    if (title === undefined || title.text === "" || under === undefined || under.text !== over || MARKS.test(title.text)) return undefined;
    if (over.length < 4 && title.text.length > over.length) return undefined;
    return { text: title.text.trim(), line: title.line, style: over[0] + under.text[0], height: 3 };
  }

  /** A title with a line of marks under it, where one stands here. */
  private underlined(lines: readonly Line[], at: number): TitleLines | undefined {
    const { text, line } = lines[at], under = lines[at + 1]?.text;
    if (under === undefined || !MARKS.test(under) || (under.length < 4 && text.length > under.length)) return undefined;
    return { text, line, style: under[0], height: 2 };
  }

  /** Keeps a title at the level its marks say. One that skips a level, or brings new marks above the deepest level, is a mistake docutils gives no section. */
  private title({ text, line, style }: TitleLines): void {
    let place = this.styles.indexOf(style);
    if (place === -1) {
      if (this.styles.length === 0 && this.around.includes(style)) this.level = this.under = Math.min(this.under, this.around.indexOf(style));
      if (this.styles.length !== this.level - this.under) return;
      place = this.styles.push(style) - 1;
    }
    const level = this.under + place + 1;
    if (level > this.level + 1) return;
    this.level = level;
    this.targets.add(rstName(text));
    this.inline(text);
    this.parts.push({ is: "title", title: { level, text, line } });
  }

  /** Reads what `only` holds. Its titles are told apart by their marks anew, and lie in the section around it, or as high as the document's own of the same marks. */
  private partOfDocument(content: readonly Line[], depth: number): void {
    const { styles, under, around, level } = this;
    Object.assign(this, { styles: [], under: level, around: styles });
    this.block(dedented(content), depth + 1);
    Object.assign(this, { styles, under, around, level });
  }

  private paragraph(lines: readonly Line[], at: number, inside: (block: readonly Line[]) => void, say: (part: Part) => void): number {
    const next = lines[at + 1]?.text;
    if (next !== undefined && next.startsWith(" ")) {
      // One line with an indented one right under it is a term and what it means.
      const meaning = indented(lines, at + 1);
      this.inline(lines[at].text);
      inside(dedented(meaning.block));
      say({ is: "other" });
      return meaning.next;
    }
    let end = at + 1;
    while (end < lines.length && lines[end].text !== "" && lines[end].text[0] !== " ") end += 1;
    const { text, literal } = paragraphOf(lines.slice(at, end));
    if (text !== "") {
      this.inline(text);
      say({ is: "paragraph", text });
    }
    if (!literal) return end;

    const block = indented(lines, end);
    say({ is: "other" });
    if (block.block.some((each) => each.text !== "")) return block.next;
    // A literal block may also stand at the edge, each of its lines behind one and the same mark.
    const mark = lines[block.next]?.text[0];
    if (mark === undefined || !MARKS.test(mark)) return block.next;
    while (block.next < lines.length && lines[block.next].text[0] === mark) block.next += 1;
    return block.next;
  }

  // ------------------------------------------------------------ explicit markup

  /** Reads what begins with two dots: a footnote, a target, a substitution, a directive, or else a comment. */
  private explicit(lines: readonly Line[], at: number, depth: number, own: boolean): number {
    const { text, line } = lines[at], rest = text.slice(2).trimStart();
    if (rest === "" && (lines[at + 1] === undefined || lines[at + 1].text === "")) {
      return at + 1;
    }
    if (/^_(?! |$)/u.test(rest)) {
      const closing = rest[1] === "_" ? 2 : this.endOfTargetName(rest);
      if (closing !== -1 && (rest[1] !== "_" || /^__: *(?! )/u.test(rest))) {
        const name = rest.slice(1, closing).replace(/^`|`$/gu, "");
        if (rest[1] !== "_") this.targets.add(rstName(name));
        return this.target(lines, at, rest.slice(closing + 1).trimStart());
      }
    }
    const { block, next } = indented(lines, at + 1);
    const note = NOTE.exec(rest);
    if (note !== null) {
      this.block([{ text: rest.slice(note[0].length), line }, ...dedented(block)], depth + 1, false);
      return next;
    }
    const substitution = SUBSTITUTION.exec(rest);
    const named = substitution === null ? rest : rest.slice(substitution[0].length);
    const directive = DIRECTIVE.exec(named);
    if (directive !== null) {
      const first = { text: named.slice(directive[0].length), line };
      const body = [first, ...dedented(block)];
      if (substitution !== null && directive[1].toLowerCase() === "replace") {
        this.substitutions.set(rstName(substitution[1]), body.map((each) => each.text).join("\n").trim());
      } else {
        this.directive(directive[1].toLowerCase(), body, depth, own);
      }
    }
    return next;
  }

  /** Where the name of a target ends: at the first colon with a space or nothing behind it, outside backquotes and not escaped; -1 for none. */
  private endOfTargetName(rest: string): number {
    let quoted = rest[1] === "`";
    for (let at = quoted ? 2 : 1; at < rest.length; at += 1) {
      if (rest[at] === "\\") at += 1;
      else if (quoted && rest[at] === "`") quoted = false;
      else if (!quoted && rest[at] === ":" && (at + 1 === rest.length || rest[at + 1] === " ")) return at;
    }
    return -1;
  }

  /** A hyperlink target, its address on its own line and on the indented ones right under it. */
  private target(lines: readonly Line[], at: number, first: string): number {
    const written = [first];
    let next = at + 1;
    for (; next < lines.length && lines[next].text.startsWith(" "); next += 1) written.push(lines[next].text.trim());
    this.address(written.join("\n").trim());
    return next;
  }

  /** The parts of a directive, as docutils tells them apart: its first lines, its options, and what it holds. */
  private directiveParts(body: readonly Line[]): { first: Line[]; options: Map<string, string>; content: Line[] } {
    const lines = body[0]?.text === "" ? body.slice(1) : body;
    let blank = lines.findIndex((each) => each.text === "");
    if (blank === -1) blank = lines.length;
    const head = lines.slice(0, blank), options = new Map<string, string>();
    const from = head.findIndex((each) => FIELD.test(each.text));
    for (const { text } of from === -1 ? [] : head.slice(from)) {
      const option = FIELD.exec(text);
      if (option !== null) options.set(option[1].toLowerCase(), text.slice(option[0].length));
    }
    return { first: from === -1 ? head : head.slice(0, from), options, content: lines.slice(blank) };
  }

  private directive(name: string, body: readonly Line[], depth: number, own: boolean): void {
    const { first, options, content } = this.directiveParts(body);
    const inside = (block: readonly Line[]): void => this.block(dedented(block), depth + 1, false);
    const argument = first.map((each) => each.text.trim()).join("");

    if (name === "image" || name === "figure") {
      const picture = rstAddress(argument);
      if (picture !== "" && !EXTERNAL_SCHEME.test(picture) && !picture.startsWith("//")) this.links.push({ as: "picture", name: picture });
      const leadsTo = options.get("target");
      if (leadsTo !== undefined) this.address(leadsTo);
    } else if (name === "include" || name === "literalinclude") {
      this.file(argument);
    } else if (options.has("file")) {
      this.file(options.get("file")!);
    } else if (name === "toctree") {
      for (const { text } of [...first, ...content]) this.entry(text.trim(), options.has("glob"));
    } else if (CURRENT_MODULE.test(name)) {
      this.module = argument === "None" ? "" : argument;
    }

    const described = AUTODOC.exec(name);
    if (described !== null) this.described(name === "automodule" ? "module" : described[1] === undefined ? "name" : "member", argument);

    const prose = described !== null || DESCRIBES.test(name) ? "below" : PROSE.get(name);
    if (HOLDS_A_PART.has(name)) {
      if (own) this.partOfDocument(content, depth);
      else inside(content);
    } else if (prose !== undefined) {
      if (prose === "titled") this.inline(first.map((each) => each.text).join("\n"));
      if (prose === "all") inside(first);
      inside(content);
    }
  }

  // ------------------------------------------------------------ tables

  /** The cells of a table drawn with lines, each read as a block of its own. */
  private gridTable(lines: readonly Line[], at: number, inside: (block: readonly Line[]) => void): number {
    const border = lines[at].text;
    let next = at, group: Line[] = [];
    const edges = [...border.matchAll(/\+/gu)].map((match) => match.index).slice(0, MOST_COLUMNS);
    const close = (): void => {
      // A cell may span several columns: an edge counts only where every line of the row has one.
      const held = edges.filter((edge) => group.every(({ text }) => text[edge] === "|" || text[edge] === "+"));
      for (let index = 0; index + 1 < held.length; index += 1) {
        inside(dedented(group.map(({ text, line }) => ({ text: text.slice(held[index] + 1, held[index + 1]).trimEnd(), line }))));
      }
      group = [];
    };
    for (; next < lines.length && /^[+|]/u.test(lines[next].text); next += 1) {
      if (/\+[-=][-=+]*\+/u.test(lines[next].text)) close();
      else group.push(lines[next]);
    }
    close();
    return next;
  }

  /** The cells of a table whose columns are marked by lines of `=` above and below. */
  private simpleTable(lines: readonly Line[], at: number, inside: (block: readonly Line[]) => void): number {
    const border = lines[at].text, starts = [...border.matchAll(/=+/gu)].map((match) => match.index).slice(0, MOST_COLUMNS);
    let next = at + 1, borders = 0, row: Line[] = [];
    const close = (): void => {
      const longest = Math.max(0, ...row.slice(0, MOST_COLUMNS).map(({ text }) => text.length));
      // Text that runs over the space between two columns is a cell of both.
      const held = starts.filter((start) => start < longest && (start === 0 || row.every(({ text }) => (text[start - 1] ?? " ") === " ")));
      for (let index = 0; index < held.length; index += 1) {
        inside(dedented(row.map(({ text, line }) => ({ text: text.slice(held[index], held[index + 1]).trimEnd(), line }))));
      }
      row = [];
    };
    for (; next < lines.length; next += 1) {
      const { text } = lines[next];
      if (/^=[= ]*$/u.test(text)) {
        close();
        // A line of another length ends a table that docutils calls malformed.
        if (text.length !== border.length) return next + 1;
        borders += 1;
        if (borders === 2 || (lines[next + 1]?.text ?? "") === "") return next + 1;
      } else if (/^-[- ]*$/u.test(text) && text.length > 1) {
        close();
      } else {
        // A row begins where the first column holds something; a line without goes on with the row above.
        if (text !== "" && text[0] !== " ") close();
        row.push(lines[next]);
      }
    }
    close();
    return next;
  }

  // ------------------------------------------------------------ links

  /** The links in a block of text. */
  private inline(text: string): void {
    // Every link within a sentence has an angle bracket, or a role that names a file.
    if (!text.includes("<") && !text.includes(":doc:") && !text.includes(":download:")) return;
    for (const span of rstSpans(text)) {
      if (span.kind === "reference") {
        const embedded = embeddedTarget(span.content, true);
        if (embedded !== undefined) this.address(embedded.target);
      } else if (span.kind === "role" && (span.role === "doc" || span.role === "download") && !span.content.startsWith("!")) {
        const name = unescapeRst(embeddedTarget(span.content, false)?.target ?? span.content).replace(/\s+/gu, " ").trim();
        if (span.role === "download") this.file(name);
        else this.document(name);
      }
    }
  }

  /**
   * An address of a hyperlink that is a path from this document. One that ends in an underscore is the name of another
   * target, one from the top of a site says nothing of where that is, and `name@host` is one of mail, as docutils reads it.
   */
  private address(written: string): void {
    const address = rstAddress(written);
    if (/(?:^|[^\\])_$/u.test(written) || address.startsWith("/") || EXTERNAL_SCHEME.test(address) || /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/u.test(address)) return;
    const { path: name, fragment } = linkPath(address);
    if (name !== "") this.links.push({ as: "address", name, ...(fragment !== undefined ? { fragment } : {}) });
  }

  /** The path of a file, which is no address: a `#` in it is its own. */
  private file(written: string): void {
    if (written !== "" && !written.startsWith("<") && !EXTERNAL_SCHEME.test(written)) this.links.push({ as: "path", name: written });
  }

  /** One line of a `toctree`: a document, `A title <document>`, or a pattern where `:glob:` is asked for. */
  private entry(written: string, glob: boolean): void {
    const explicit = embeddedTarget(written, false), name = explicit?.target ?? written;
    if (name === "" || MADE_BY_SPHINX.has(name) || EXTERNAL_SCHEME.test(name)) return;
    if (glob && explicit === undefined && /[*?[]/u.test(name)) this.links.push({ as: "documents", name });
    else this.document(name);
  }

  /** A document of this project; one with a colon in its name is of another (`python:library/os`). */
  private document(name: string): void {
    if (name !== "" && !name.includes(":")) this.links.push({ as: "document", name });
  }

  /**
   * What `automodule` and its kin describe, its module found as Sphinx finds it (`autodoc`'s `resolve_name`): written
   * before the name, or else the one the document last named. A member has its class before it in any case.
   */
  private described(what: "module" | "name" | "member", written: string): void {
    const [, module, name] = /^(?:([A-Za-z_][\w.]*)::)?([A-Za-z_][\w.]*)/u.exec(written) ?? [];
    if (name === undefined) return;
    if (what === "module") this.module = name;
    const parts = name.split(".").length, whole = what === "module" || parts > (what === "member" ? 2 : 1);
    const from = module ?? (whole ? "" : this.module);
    if (whole || (from !== "" && (what === "name" || parts === 2))) this.links.push({ as: "python", name: from === "" ? name : `${from}.${name}` });
  }
}

// ============================================================================
// Words
// ============================================================================

/** The first paragraph that says something among the parts from `from` on: as far as the next title, or as what is no paragraph. */
function openingOf(parts: readonly Part[], from: number, reading: RstReading): string | undefined {
  for (let index = from; index < parts.length; index += 1) {
    const part = parts[index];
    if (part.is !== "paragraph") return undefined;
    const words = rstWords(part.text, reading, false);
    if (words) return words;
  }
  return undefined;
}

function readRst(raw: string): DocumentFacts<RstLink> {
  // Lines as docutils takes them in: a tab reaches to the next eighth column, and the spaces at an end are nothing.
  const lines = raw.replace(/^\uFEFF/u, "").split(/\r\n?|\n/u).map((text, index): Line => ({ text: expanded(text).trimEnd(), line: index + 1 }));
  const reading = new RstReading();
  reading.block(lines);
  const { parts } = reading;

  const ids = new Map<string, number>();
  const headings = parts.flatMap((part, index): DocumentHeading[] => {
    if (part.is !== "title") return [];
    const { level, text, line } = part.title;
    const name = rstWords(text, reading, true) ?? text, holder = rstId(name), summary = openingOf(parts, index + 1, reading);
    const before = ids.get(holder) ?? 0;
    ids.set(holder, before + 1);
    // Of several titles of one name, docutils gives the first its plain address.
    return [{ level, name, anchor: before === 0 ? holder : "", holder, line, ...(summary !== undefined ? { summary } : {}) }];
  });

  const first = parts.findIndex((part) => part.is !== "other"), title = parts[first];
  const description = first === -1 ? undefined
    : title.is !== "title" ? openingOf(parts, 0, reading)
      : openingOf(parts, first + 1, reading) ?? headings[0].name;
  const seen = new Set<string>();
  return {
    ...(description ? { description } : {}),
    symbols: headingSymbols(headings, "restructuredtext"),
    links: reading.links.filter((link) => {
      const key = `${link.as}\0${link.name}\0${link.fragment ?? ""}`;
      return !seen.has(key) && seen.add(key);
    })
  };
}

/** A line with each tab made spaces up to the next eighth column, and the marks of a page's end a space. */
function expanded(text: string): string {
  if (!/[\t\v\f]/u.test(text)) return text;
  let out = "";
  for (const character of text) {
    if (character === "\t") out += " ".repeat(8 - (out.length % 8));
    else out += character === "\v" || character === "\f" ? " " : character;
  }
  return out;
}

// ============================================================================
// Where the Links Lead
// ============================================================================

/** The endings by which a name without one is looked for: reStructuredText's, which Sphinx reads unasked, and those a project may set. */
const DOCUMENT_ENDINGS: readonly string[] = [".rst", ".md", ".txt", ".markdown", ".ipynb"];

/** The folders above a document, its own first and the workspace's top last (`""`). */
function foldersAbove(sourcePath: string): string[] {
  const folders: string[] = [];
  for (let slash = sourcePath.lastIndexOf("/"); slash !== -1; slash = sourcePath.lastIndexOf("/", slash - 1)) folders.push(sourcePath.slice(0, slash));
  return [...folders, ""];
}

const inFolder = (folder: string, name: string): string => folder === "" ? name : `${folder}/${name}`;

/**
 * Where a path written in a document stands. One that begins with a slash is read from the top of the Sphinx project,
 * the folder that holds its `conf.py`, and leads nowhere where no folder above the document holds one.
 */
function placeOf(written: string, from: DocumentPlace): { folder: string; name: string } | undefined {
  if (!written.startsWith("/")) return { folder: from.sourceDir, name: written };
  const top = foldersAbove(from.sourcePath).find((folder) => fileAt(inFolder(folder, "conf.py"), from) !== undefined);
  return top === undefined ? undefined : { folder: top === "" ? "." : top, name: written.slice(1) };
}

/** The files a name without an ending may mean are looked for in Sphinx's order, and the first that stands is meant. */
function documentTarget(written: string, from: DocumentPlace): LinkTarget | undefined {
  const place = placeOf(written.replace(/(?<=[^/])\/+$/u, ""), from), name = place && linkCandidate(place.name, place.folder);
  if (!place || !name) return undefined;
  const whole = DOCUMENT_ENDINGS.some((ending) => place.name.toLowerCase().endsWith(ending));
  const names = [...(whole ? [""] : []), ...DOCUMENT_ENDINGS];
  for (const ending of names) {
    const file = fileAt(name + ending, from);
    if (file !== undefined) return { files: [{ path: file }] };
  }
  // The map names the place where Sphinx looks first; the rule of left-out files is told of every place that was looked at.
  const way = wayTo(name, place.name, place.folder, from), shown = names.map((ending) => way + ending);
  return namesAFile(shown[0]) ? { files: [], missing: { written: shown[0], looked: shown.join("\n") } } : undefined;
}

const SORTED = new WeakMap<WorkspaceFileIndex, string[]>();

/** The workspace's files in one order, whatever order the scan met them in. */
function sortedFiles(fileIndex: WorkspaceFileIndex | undefined): readonly string[] {
  if (fileIndex === undefined) return [];
  const files = SORTED.get(fileIndex) ?? [...fileIndex].sort(compareText);
  SORTED.set(fileIndex, files);
  return files;
}

/**
 * A picture's path, as it is written (`figure #1.png`), or else read as an address, which it is to docutils. One that
 * ends in `.*` stands for the same picture in each kind it is kept in, of which Sphinx takes what its output can show.
 */
function pictureTarget({ folder, name }: { folder: string; name: string }, from: DocumentPlace): LinkTarget | undefined {
  if (name.endsWith(".*")) {
    const stem = linkCandidate(name.slice(0, -1), folder);
    return stem === undefined ? undefined : { files: sortedFiles(from.fileIndex).filter((file) => file.startsWith(stem) && !/[./]/u.test(file.slice(stem.length))).map((file) => ({ path: file })) };
  }
  const asWritten = pathTarget(name, undefined, from, folder);
  return asWritten?.files.length ? asWritten : pathTarget(linkPath(name).path, undefined, from, folder);
}

/** No path is longer; a file made to exhaust the reader could hold a pattern that is. */
const LONGEST_PATTERN = 1024;

/**
 * The documents that a pattern in a `toctree` matches, in order. It takes reStructuredText alone: whether a project
 * reads the `requirements.txt` beside it as a document, this text does not say.
 */
function documentsMatching(written: string, from: DocumentPlace): string[] {
  const place = placeOf(written, from), pattern = place && linkCandidate(place.name, place.folder);
  if (!pattern || pattern.length > LONGEST_PATTERN) return [];
  const folder = pattern.slice(0, pattern.slice(0, pattern.search(/[*?[]/u)).lastIndexOf("/") + 1);
  return sortedFiles(from.fileIndex).filter((file) => file.startsWith(folder) && file.endsWith(".rst") && matchesPattern(pattern, file.slice(0, -".rst".length)));
}

/**
 * Whether a path matches a pattern of Sphinx's: `*` stands for anything in one name, `**` for anything across folders,
 * `?` for one character, `[ab]` for one of several. The path is walked once for each star that may still grow, so that
 * no pattern takes longer than its length times the path's.
 */
export function matchesPattern(pattern: string, file: string): boolean {
  const tokens = pattern.match(/\*\*|\[[!^]?\]?[^\]]*\]|[\s\S]/gu) ?? [];
  /** Which beginnings of the pattern match the path so far. */
  let open = new Uint8Array(tokens.length + 1);
  const pass = (states: Uint8Array): void => {
    for (let index = 0; index < tokens.length; index += 1) if (states[index] === 1 && (tokens[index] === "*" || tokens[index] === "**")) states[index + 1] = 1;
  };
  open[0] = 1;
  pass(open);
  for (const character of file) {
    const next = new Uint8Array(tokens.length + 1);
    for (let index = 0; index < tokens.length; index += 1) {
      if (open[index] === 0) continue;
      const token = tokens[index];
      if (token === "**" || (token === "*" && character !== "/")) next[index] = 1;
      else if (token === "*") continue;
      else if (token === "?" ? character !== "/" : token.length > 2 ? inSet(token, character) : token === character) next[index + 1] = 1;
    }
    pass(next);
    open = next;
  }
  return open[tokens.length] === 1;
}

/** Whether a character is one of a pattern's set (`[a-z]`, `[!_]`). */
function inSet(token: string, character: string): boolean {
  const without = token[1] === "!" || token[1] === "^", set = token.slice(without ? 2 : 1, -1);
  let found = false;
  for (let index = 0; index < set.length; index += 1) {
    if (set[index + 1] === "-" && index + 2 < set.length) {
      found ||= character >= set[index] && character <= set[index + 2];
      index += 2;
    } else {
      found ||= set[index] === character;
    }
  }
  return found !== without && character !== "/";
}

/**
 * Where a name of Python's leads: looked for under each folder above the document, and under the `src` of each, the
 * nearest first. A document describes the code of the project it lies in, and there its module lies, if it lies here.
 */
async function pythonTarget(name: string, { sourcePath, workspaceRoot, fileIndex }: DocumentPlace): Promise<LinkTarget | undefined> {
  const roots = foldersAbove(sourcePath).flatMap((folder) => [path.join(workspaceRoot, folder), path.join(workspaceRoot, folder, "src")]);
  const origin = await pythonOriginOf(name, roots, workspaceRoot, fileIndex);
  if (origin === undefined) return undefined;
  const file = normalizeWorkspacePath(path.relative(workspaceRoot, origin.file));
  return { files: [origin.name !== undefined ? { path: file, symbol: origin.name } : { path: file }] };
}

function leadsTo(link: RstLink, from: DocumentPlace): LinkTarget | undefined | Promise<LinkTarget | undefined> {
  if (link.as === "python") return pythonTarget(link.name, from);
  if (link.as === "document") return documentTarget(link.name, from);
  if (link.as === "documents") return { files: documentsMatching(link.name, from).map((file) => ({ path: file })) };
  const place = placeOf(link.name, from);
  if (!place) return undefined;
  if (link.as === "picture") return pictureTarget(place, from);
  const target = pathTarget(place.name, link.fragment, from, place.folder);
  // A page that a hyperlink names and that is not here is one of the site that is made from these documents.
  return link.as === "address" && target?.missing !== undefined && /\.html?$/iu.test(place.name) ? undefined : target;
}

/** Language adapter for reStructuredText (`.rst`). */
export const restructuredTextAdapter: LanguageAdapter = documentAdapter<RstLink>({
  id: "restructuredtext",
  extensions: [".rst"],
  read: readRst,
  leadsTo
});
