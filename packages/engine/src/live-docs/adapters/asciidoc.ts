/**
 * The reader of AsciiDoc (`.adoc`, `.asciidoc`): section titles as symbols, the opening paragraph as the file's
 * description, and the files a document names as its links.
 *
 * @remarks
 * The blocks are read as Asciidoctor reads them (`lib/asciidoctor/parser.rb`, `rx.rb`): a title begins with `=` or `#`
 * and a space, or has a line of marks under it, and stands outside every delimited block; an attribute that the
 * document sets is put in where its name stands in braces. Nothing in a comment, a listing or a passthrough is read,
 * but for `include::`, which Asciidoctor carries out before it looks at blocks at all, and by which a listing shows a
 * file of code. Where a part stands under a condition (`ifdef::`), it is read, whichever way the condition would go; an
 * attribute set there counts only where the document sets it nowhere else, since what is asked is mostly where the
 * document is shown (`env-github`), which the document does not know.
 *
 * **A link** is a file the text names plainly: `include::`, `image::`, `image:`, `video::` and `audio::`, `link:`, and
 * `xref:` or `<<file.adoc#place>>`. In a module of Antora, which reads an address from the top of the module's pages,
 * pictures or partials, it is read so.
 *
 * **Not a link**, since the text here does not settle it: an address with an attribute that this document does not set,
 * and a place that another document defines (`<<place>>`).
 *
 * Measured against Asciidoctor (`tests/integration/live-docs/documents.oracle.test.ts`).
 *
 * @module
 */

import { linkPath } from "../../tooling/markdownLinks";
import {
  documentAdapter,
  EXTERNAL_SCHEME,
  fileAt,
  headingSymbols,
  pathTarget,
  type DocumentFacts,
  type DocumentHeading,
  type DocumentPlace,
  type LinkTarget
} from "./documents";
import type { LanguageAdapter } from "./index";

// ============================================================================
// Lines
// ============================================================================

/** A file the text names, and by what: what each means by a path differs in a module of Antora. */
interface AsciidocLink {
  readonly as: "include" | "image" | "link" | "xref";
  readonly name: string;
  readonly fragment?: string;
  /** The document says where its pictures lie, so that one it names and does not find there is missing. */
  readonly settled?: true;
}

const INCLUDE = /^include::([^\s[](?:[^[]*[^\s[])?)\[.*\]$/u;
const CONDITION = /^(ifdef|ifndef|ifeval|endif)::([^\s[]*)\[(.*)\]$/u;
const MEDIA = /^(image|video|audio)::(\S(?:[^[]*[^\s[])?)\[.*\]$/u;
const ATTRIBUTE = /^:(!?[\p{L}\p{N}_][^:]*):(?:[ \t]+(.*))?$/u;
const TITLE = /^(={1,6}|#{1,6})[ \t]+(\S.*)$/u;
const ANCHOR = /^\[\[([\p{L}_:][\p{L}\p{N}_\-:.]*)(?:, *.+)?\]\]$/u;
const BLOCK_ATTRIBUTES = /^\[(?:[\p{L}\p{N}_,.#"'%{].*)?\]$/u;
const LIST_ITEM = /^[ \t]*(?:-|\*{1,5}|\.{1,5}|\u2022|\d+\.|[a-zA-Z]\.|[ivxIVX]+\)|<(?:\d+|\.)>)[ \t]+\S|^[ \t]*\S.*?(?::{2,4}|;;)(?:[ \t]|$)/u;
/** The marks that open a block, and close it where they stand again. */
const VERBATIM = /^(?:-{4,}|\.{4,}|\+{4,}|\/{4,})$/u, FENCE = /^```[^`]*$/u;
const NESTED = /^(?:={4,}|\*{4,}|_{4,}|--|[|,:!]={3,})$/u;
/** Styles by which a block or a paragraph is kept as written. */
const KEPT_AS_WRITTEN = /^(?:source|listing|literal|stem|latexmath|asciimath|pass|comment|plantuml|mermaid|graphviz|ditaa|svgbob|vega(?:lite)?|d2)$/u;
/** The marks under a title of two lines, by its level. */
const UNDERLINES = "=-~^+";

/** No path is longer, and no attribute's value is put in where it is: a file made to exhaust the reader could double one with every line. */
const LONGEST = 2048;
/** How long a text may become by the attributes put in. */
const LONGEST_FILLED = 1 << 20;
/** An attribute's name in its braces. */
const UNSET = /(?:^|[^\\])\{[\p{L}\p{N}_][\p{L}\p{N}_-]*\}/u;

interface Title {
  readonly level: number;
  readonly text: string;
  readonly line: number;
  readonly id?: string;
}

type Part = { readonly is: "title"; readonly title: Title } | { readonly is: "paragraph"; readonly text: string } | { readonly is: "other" };

/** Reads one document, line by line, and keeps what it says. */
class AsciidocReading {
  readonly parts: Part[] = [];
  readonly links: AsciidocLink[] = [];
  /** What stands for an attribute's name in braces: what the document sets, and the few marks that every document has (Asciidoctor's `INTRINSIC_ATTRIBUTES`). */
  readonly attributes = new Map<string, string>([
    ["empty", ""], ["blank", ""], ["sp", " "], ["nbsp", " "], ["zwsp", ""], ["wj", ""], ["docdir", "."], ["apos", "'"], ["quot", "\""],
    ["startsb", "["], ["endsb", "]"], ["vbar", "|"], ["caret", "^"], ["asterisk", "*"], ["tilde", "~"], ["plus", "+"], ["backslash", "\\"],
    ["backtick", "`"], ["two-colons", "::"], ["two-semicolons", ";;"], ["cpp", "C++"], ["amp", "&"], ["lt", "<"], ["gt", ">"]
  ]);

  read(lines: readonly string[]): void {
    /** The blocks open around the line, the innermost last; what is kept as written is read for its includes alone, a comment not at all. */
    const open: Array<{ mark: string; holds: "blocks" | "text" | "nothing" }> = [];
    let paragraph: string[] = [], style = "", id: string | undefined, header = true;
    /** What goes on until a blank line or the mark of a block: a paragraph kept as written, or a list's item, whose lines are no opening words. */
    let going: "kept" | "item" | undefined;
    /** For each condition around the line, whether this document leaves it open. */
    const conditions: boolean[] = [];

    const close = (): void => {
      if (paragraph.length === 0) return;
      const text = paragraph.join("\n");
      paragraph = [];
      this.inline(text);
      if (open.length === 0) this.parts.push({ is: "paragraph", text });
    };
    const other = (): void => {
      if (open.length === 0) this.parts.push({ is: "other" });
      style = "";
      id = undefined;
    };

    for (let at = 0; at < lines.length; at += 1) {
      const line = lines[at], ends = open.findIndex(({ mark }) => mark === line);
      if (ends !== -1) {
        close();
        going = undefined;
        open.length = ends;
        continue;
      }
      const around = open.at(-1)?.holds;
      if (around === "nothing") continue;
      const include = INCLUDE.exec(line);
      if (include !== null) {
        this.link("include", include[1]);
        continue;
      }
      if (around === "text" || line.startsWith("\\include::")) continue;

      if (line === "") {
        close();
        style = "";
        going = undefined;
        continue;
      }
      // A line of comment is no part of the paragraph it stands in, and does not end it.
      if (line.startsWith("//") && line[2] !== "/") continue;
      const condition = CONDITION.exec(line);
      if (condition !== null) {
        const [, asks, name, holds] = condition;
        // That an attribute is not set is what a document that does not set it may take for so.
        const unsure = asks === "ifeval" || this.attributes.has(name.toLowerCase()) !== (asks === "ifdef");
        if (asks === "endif") conditions.pop();
        else if (holds === "" || asks === "ifeval") conditions.push(unsure);
        else if (ATTRIBUTE.test(holds)) this.attribute(holds, unsure || conditions.includes(true));
        else this.inline(holds);
        continue;
      }

      const verbatim = VERBATIM.test(line) || FENCE.test(line), nested = !verbatim && NESTED.test(line);
      if (verbatim || nested) {
        close();
        const mark = line.startsWith("```") ? "```" : line;
        const kept = verbatim || KEPT_AS_WRITTEN.test(style);
        going = undefined;
        other();
        open.push({ mark, holds: line.startsWith("//") ? "nothing" : kept ? "text" : "blocks" });
        continue;
      }
      const anchor = ANCHOR.exec(line);
      if (anchor !== null || BLOCK_ATTRIBUTES.test(line)) {
        close();
        going = undefined;
        const [first = ""] = anchor === null ? line.slice(1, -1).split(",") : [];
        id = anchor?.[1] ?? /#([^.%\s"'=]+)/u.exec(first)?.[1] ?? /(?:^|,) *id="?([^",\s]+)/u.exec(line.slice(1, -1))?.[1] ?? id;
        style = /^[\p{L}\p{N}_-]+/u.exec(first)?.[0] ?? style;
        continue;
      }
      if (going === "kept") continue;
      if (going === "item") {
        // A plus alone joins the next block to the item.
        if (line === "+") going = undefined;
        else this.inline(line);
        continue;
      }
      if (paragraph.length > 0) {
        // What goes on from the line above is its paragraph's, whatever it looks like.
        paragraph.push(line);
        continue;
      }
      if (line === "+") continue;

      const attribute = ATTRIBUTE.exec(line);
      if (attribute !== null) {
        let entry = line;
        while (/[ \t]\\$/u.test(entry) && at + 1 < lines.length) entry = `${entry.slice(0, -1).trimEnd()} ${lines[at += 1].trim()}`;
        this.attribute(entry, conditions.includes(true));
        continue;
      }
      const title = open.length === 0 ? this.title(lines, at) : undefined;
      if (title !== undefined) {
        at += title.height - 1;
        if (style !== "discrete" && style !== "float") {
          this.parts.push({ is: "title", title: { level: title.level, text: title.text, line: title.line, ...(title.id ?? id ? { id: title.id ?? id } : {}) } });
        }
        this.inline(title.text);
        // Under the document's own title stand its authors and its revision, as far as the first blank line.
        if (header && title.level === 1) {
          while (at + 1 < lines.length && lines[at + 1] !== "" && !ATTRIBUTE.test(lines[at + 1]) && !INCLUDE.test(lines[at + 1]) && !/^(?:\/\/|if(?:n?def|eval)::)/u.test(lines[at + 1])) at += 1;
        }
        header = false;
        style = "";
        id = undefined;
        continue;
      }
      header = false;
      const media = MEDIA.exec(line);
      if (media !== null) {
        this.link("image", media[2]);
        style = "";
        continue;
      }
      if (/^(?:toc::\[\]|'{3,}|<{3,}|-{3}|\*{3}|[ \t]*- - -)$/u.test(line)) continue;
      if (/^\.\.?[^\s.]/u.test(line)) {
        this.inline(line.slice(1));
        continue;
      }
      if (KEPT_AS_WRITTEN.test(style) || (/^[ \t]/u.test(line) && !LIST_ITEM.test(line))) {
        // By its style, or by the space before it.
        going = "kept";
        other();
        continue;
      }
      if (LIST_ITEM.test(line) || (style !== "" && style !== "abstract" && style !== "lead")) {
        this.inline(line);
        going = "item";
        other();
        continue;
      }
      paragraph.push(line);
    }
    close();
  }

  /** The title that stands here: behind its marks, or with a line of them as long under it. */
  private title(lines: readonly string[], at: number): (Title & { height: number }) | undefined {
    const line = lines[at], marked = TITLE.exec(line), under = lines[at + 1];
    let level: number, text: string, height = 1;
    if (marked !== null) {
      const [, marks, rest] = marked;
      level = marks.length;
      text = rest.endsWith(` ${marks}`) ? rest.slice(0, -marks.length).trimEnd() : rest;
    } else {
      if (!under || under.length < 2 || !/^([=\-~^+])\1+$/u.test(under) || /^[.\s]/u.test(line) || !/[\p{L}\p{N}_]/u.test(line)) return undefined;
      if (Math.abs([...line].length - under.length) > 1) return undefined;
      level = UNDERLINES.indexOf(under[0]) + 1;
      text = line;
      height = 2;
    }
    // A title may have its address behind it: `Install [[install]]`.
    const anchored = text.endsWith("]]") ? text.lastIndexOf("[[") : -1;
    return anchored > 0
      ? { level, text: text.slice(0, anchored).trimEnd(), line: at + 1, height, id: text.slice(anchored + 2, -2).split(",")[0] }
      : { level, text, line: at + 1, height };
  }

  /** Sets or unsets an attribute by its line; where that stands under an open condition, only one that has no value yet. */
  private attribute(entry: string, open: boolean): void {
    const [, name, value = ""] = ATTRIBUTE.exec(entry) ?? [];
    if (name === undefined) return;
    const plain = name.replace(/^!|!$/gu, "").toLowerCase();
    if (open && (plain.length < name.length || this.attributes.has(plain))) return;
    const resolved = plain.length === name.length ? this.resolved(value.trim()) : undefined;
    if (resolved === undefined || resolved.length > LONGEST) this.attributes.delete(plain);
    else this.attributes.set(plain, resolved);
  }

  /** A text with the document's attributes put in; one that the document does not set stays as it is written, in its braces. */
  filled(text: string): string {
    let length = text.length;
    return text.replace(/`\+[^`]*\+`|(\\)?\{([\p{L}\p{N}_][\p{L}\p{N}_-]*)\}/gu, (whole, escaped: string | undefined, name: string | undefined) => {
      // Code between pluses is as it is written.
      if (name === undefined) return whole;
      const value = escaped === undefined ? this.attributes.get(name.toLowerCase()) : whole.slice(1);
      length += value?.length ?? 0;
      return value === undefined || length > LONGEST_FILLED ? whole : value;
    });
  }

  /** A text with the document's attributes put in; nothing where it names one the document does not set. */
  resolved(text: string): string | undefined {
    const filled = this.filled(text);
    return UNSET.test(filled.replace(/`\+[^`]*\+`/gu, "")) ? undefined : filled;
  }

  /** Keeps a file the text names, where its address says which. */
  private link(as: AsciidocLink["as"], written: string): void {
    if (written.length > LONGEST) return;
    let name = this.resolved(written), settled = true;
    if (!name || name.startsWith("/") || name.startsWith("data:") || name.includes("://")) return;
    if (as === "image") {
      const folder = this.attributes.get("imagesdir");
      if (folder?.includes("://")) return;
      settled = folder !== undefined;
      // An address with a colon or a dollar is one of Antora's, which has a folder of its own for pictures.
      if (folder && !/[:$]/u.test(name)) name = `${folder.replace(/\/$/u, "")}/${name}`;
    }
    if (as === "include") {
      this.links.push({ as, name, settled: true });
      return;
    }
    if (as === "xref") {
      const hash = name.indexOf("#");
      const path = hash === -1 ? name : name.slice(0, hash);
      // Without a file before its `#`, or with neither, it is a place: of this document, or of one that holds it.
      if (path === "" || (hash === -1 && !/\.[\p{L}\p{N}]+$/u.test(path))) return;
      const fragment = hash === -1 ? "" : name.slice(hash + 1);
      this.links.push({ as, name: /\.[\p{L}\p{N}]+$/u.test(path) ? path : `${path}.adoc`, settled: true, ...(fragment ? { fragment } : {}) });
      return;
    }
    const { path, fragment } = linkPath(name);
    if (path !== "") this.links.push({ as, name: path, ...(fragment ? { fragment } : {}), ...(settled ? { settled: true } : {}) });
  }

  /** The links in a block of text. */
  private inline(text: string): void {
    // An attribute may hold a whole address, or the beginning of a macro, so that they are put in first.
    for (const { as, name } of macrosOf(this.filled(text))) this.link(as, name);
  }
}

// ============================================================================
// Inline Markup
// ============================================================================

/** A macro in a text that names a place or a file, and the words it shows. */
interface Macro {
  readonly as: AsciidocLink["as"];
  readonly start: number;
  readonly end: number;
  readonly name: string;
  readonly words: string;
}

/** The macros of a text, in order, without those in a passthrough or behind a backslash; each mark that has no end is looked for once. */
function macrosOf(text: string): Macro[] {
  const macros: Macro[] = [], endless = new Set<string>();
  const find = (mark: string, from: number): number => {
    const found = endless.has(mark) ? -1 : text.indexOf(mark, from);
    if (found === -1) endless.add(mark);
    return found;
  };
  /** Where the bracket closes that opens a macro's words; a backslash before one keeps it among them. */
  const closing = (from: number): number => {
    let end = find("]", from);
    while (end > from && text[end - 1] === "\\") end = find("]", end + 1);
    return end;
  };
  for (let at = 0; at < text.length; at += 1) {
    const character = text[at];
    if (character === "\\") {
      if (/^(?:<<|link:|xref:|image:)/u.test(text.slice(at + 1, at + 8))) at += 2;
    } else if (character === "+" || (character === "$" && text[at + 1] === "$")) {
      const mark = character === "$" ? "$$" : text.startsWith("+++", at) ? "+++" : text[at + 1] === "+" ? "++" : "+";
      // One plus keeps what is between it and the next only where neither stands inside a word.
      if (mark === "+" && (/[\p{L}\p{N}_]/u.test(text[at - 1] ?? "") || /\s|^$/u.test(text[at + 1] ?? ""))) continue;
      const end = find(mark, at + mark.length + 1);
      if (end !== -1 && (mark !== "+" || !/\s/u.test(text[end - 1]))) at = end + mark.length - 1;
      else if (mark !== "+") at += mark.length - 1;
    } else if (character === "<" && text[at + 1] === "<") {
      const end = /[\p{L}\p{N}_#/.:{]/u.test(text[at + 2] ?? "") ? find(">>", at + 2) : -1;
      if (end === -1) continue;
      const [place, ...words] = text.slice(at + 2, end).split(",");
      macros.push({ as: "xref", start: at, end: end + 2, name: place.trim(), words: words.join(",").trim() });
      at = end + 1;
    } else if (character === ":") {
      const as = (["link", "xref", "image"] as const).find((name) => text.endsWith(name, at));
      const first = text[at + 1];
      if (as === undefined) {
        // `pass:[…]` and `stem:[…]` keep what they hold as written.
        if (/(?:pass|stem|latexmath|asciimath)$/u.test(text.slice(Math.max(0, at - 9), at)) && /^[a-z,]{0,12}\[/u.test(text.slice(at + 1, at + 14))) {
          const end = closing(at + 1);
          if (end !== -1) at = end;
        }
        continue;
      }
      const bracket = first === undefined || /[:\s[]/u.test(first) ? -1 : find("[", at + 1);
      if (bracket === -1 || bracket - at > LONGEST) continue;
      const name = text.slice(at + 1, bracket);
      const end = (as === "image" ? /\n|\s$/u : /\s/u).test(name) ? -1 : closing(bracket + 1);
      if (end === -1) continue;
      macros.push({ as, start: at - as.length, end: end + 1, name, words: text.slice(bracket + 1, end).replace(/\\\]/gu, "]") });
      at = end;
    }
  }
  return macros;
}

/** The marks around words that are set apart, longest first: each pair's words must not hold the mark, so that no text makes the search go back. */
const SET_APART: readonly RegExp[] = [
  /\*\*([^*]+)\*\*/gu, /__([^_]+)__/gu, /##([^#]+)##/gu,
  /(?<![\p{L}\p{N}_*])\*(?!\s)([^*]*[^*\s])\*(?![\p{L}\p{N}_])/gu,
  /(?<![\p{L}\p{N}_])_(?!\s)([^_]*[^_\s])_(?![\p{L}\p{N}_])/gu,
  /(?<![\p{L}\p{N}_#])(?:\[[^[\]]*\])?#(?!\s)([^#]*[^#\s])#(?![\p{L}\p{N}_])/gu
];

/**
 * A block of text in words: a title's as they are read (`plain`), or a paragraph's, with its code kept between
 * backticks as Markdown writes it. Nothing where it names an attribute that the document does not set.
 */
function wordsOf(written: string, reading: AsciidocReading, plain: boolean): string | undefined {
  const text = reading.resolved(written);
  if (text === undefined) return undefined;
  let words = "", at = 0;
  for (const macro of macrosOf(text)) {
    words += text.slice(at, macro.start);
    at = macro.end;
    if (macro.as !== "image") words += macro.words.replace(/\^$/u, "") || macro.name;
  }
  words += text.slice(at);
  let said = words
    .replace(/footnote(?:ref)?:[^\s[:]*\[[^\]]{0,4096}\]/gu, "")
    .replace(/(?:https?|mailto):[^\s[\]]{1,2048}\[([^\]]{1,4096})\]/gu, "$1")
    // Quotation marks as they are written today (`"`so`"`), and as they once were.
    .replace(/(["'])`([^`]+)`\1/gu, "$1$2$1")
    .replace(/``([^`']+)''/gu, "\"$1\"");
  for (const mark of SET_APART) said = said.replace(mark, "$1");
  said = said.replace(/``([^`]+)``/gu, "`$1`").replace(/`\+([^`]*)\+`/gu, "`$1`");
  if (plain) said = said.replace(/`([^`]+)`/gu, "$1");
  return said.replace(/^(?:NOTE|TIP|IMPORTANT|WARNING|CAUTION): /u, "").replace(/\s+/gu, " ").trim();
}

// ============================================================================
// Facts
// ============================================================================

/** The address Asciidoctor gives a title (`Section.generate_id`), with the prefix and the separator the document asks for. */
function generatedId(name: string, attributes: ReadonlyMap<string, string>): string {
  const prefix = attributes.get("idprefix") ?? "_", separator = attributes.get("idseparator") ?? "_";
  const words = name.toLowerCase().replace(/[^ \p{L}\p{N}_\-.]+/gu, "").replace(/[ .-]+/gu, separator);
  const trimmed = separator !== "" && words.endsWith(separator) ? words.slice(0, -separator.length) : words;
  return prefix + (prefix === "" && separator !== "" && trimmed.startsWith(separator) ? trimmed.slice(separator.length) : trimmed);
}

/** The first paragraph that says something among the parts from `from` on: as far as the next title, or as what is no paragraph. */
function openingOf(parts: readonly Part[], from: number, reading: AsciidocReading): string | undefined {
  for (let index = from; index < parts.length; index += 1) {
    const part = parts[index];
    if (part.is !== "paragraph") return undefined;
    const words = wordsOf(part.text, reading, false);
    if (words) return words;
  }
  return undefined;
}

function readAsciidoc(raw: string): DocumentFacts<AsciidocLink> {
  const reading = new AsciidocReading();
  reading.read(raw.replace(/^\uFEFF/u, "").split(/\r\n?|\n/u).map((line) => line.trimEnd()));
  const { parts, links } = reading;

  const ids = new Map<string, number>();
  const headings = parts.flatMap((part, index): DocumentHeading[] => {
    if (part.is !== "title") return [];
    const { level, text, line, id } = part.title;
    const name = wordsOf(text, reading, true) ?? text, holder = id ?? generatedId(name, reading.attributes), summary = openingOf(parts, index + 1, reading);
    const before = ids.get(holder) ?? 0;
    ids.set(holder, before + 1);
    const anchor = before === 0 ? holder : `${holder}${reading.attributes.get("idseparator") ?? "_"}${before + 1}`;
    return [{ level, name, anchor, holder, line, ...(summary !== undefined ? { summary } : {}) }];
  });

  const first = parts[0];
  const description = first === undefined ? undefined
    : first.is === "title" ? openingOf(parts, 1, reading) ?? headings[0].name
      : openingOf(parts, 0, reading) ?? headings[0]?.name;
  const seen = new Set<string>();
  return {
    ...(description ? { description } : {}),
    symbols: headingSymbols(headings, "asciidoc"),
    links: links.filter((link) => {
      const key = `${link.as}\0${link.name}\0${link.fragment ?? ""}`;
      return !seen.has(key) && seen.add(key);
    })
  };
}

// ============================================================================
// Where the Links Lead
// ============================================================================

/** A file of Antora's: in a module, of the page's own or one it names, in the folder for its kind. */
const ANTORA = /^(?:([\p{L}\p{N}_.-]+):)?(?:(page|partial|example|image|attachment)\$)?([^:$@]+)$/u;

function leadsTo(link: AsciidocLink, from: DocumentPlace): LinkTarget | undefined {
  const module = /^((?:.*?\/)?)modules\/([^/]+)\//u.exec(from.sourcePath);
  const antora = module !== null && fileAt(`${module[1]}antora.yml`, from) !== undefined;
  if (antora && link.as !== "link") {
    const [, named, kind, name] = ANTORA.exec(link.name) ?? [];
    if (name === undefined) return undefined;
    const beside = /^\.\.?\//u.test(name) || (link.as === "include" && named === undefined && kind === undefined);
    if (!beside) {
      const family = kind ?? (link.as === "image" ? "image" : "page");
      return pathTarget(name, link.fragment, from, `${module[1]}modules/${named ?? module[2]}/${family}s`);
    }
  }
  if (EXTERNAL_SCHEME.test(link.name)) return undefined;
  const target = pathTarget(link.name, link.fragment, from);
  if (target?.missing === undefined) return target;
  // A page that a link names and that is not here is one of the site that is made from these documents.
  return link.settled && !(link.as === "link" && /\.html?$/iu.test(link.name)) ? target : undefined;
}

/** Language adapter for AsciiDoc (`.adoc`, `.asciidoc`). */
export const asciidocAdapter: LanguageAdapter = documentAdapter<AsciidocLink>({
  id: "asciidoc",
  extensions: [".adoc", ".asciidoc"],
  read: readAsciidoc,
  leadsTo
});
