/**
 * HTML language adapter for Live Documentation.
 *
 * @remarks
 * Extracts dependencies from HTML files by parsing standard HTML elements
 * that reference external resources: `<link>`, `<script>`, `<img>`, `<source>`,
 * `<video>`, `<audio>`, etc.
 *
 * This enables HTML assets to show connectivity to their CSS, JS, image,
 * font, and media dependencies in the Live Documentation Explorer.
 *
 * @module
 */

import { compareText } from "../../tooling/compareText";
import path from "../../tooling/enginePath";
import { readSourceText } from "../../tooling/sourceText";
import type { DependencyEntry, SourceAnalysisResult } from "../core";
import type { PublicSymbolEntry, SourceNotice, SymbolPart } from "../coreTypes";
import type { LanguageAdapter, WorkspaceFileIndex } from "./index";
import { inSpaces } from "./spaces";
import { PATH_REASONS, webDependencies } from "./webPaths";

// ============================================================================
// Patterns
// ============================================================================

/**
 * Matches HTML attributes that reference external resources.
 *
 * @remarks
 * Captures: src, href, srcset, data-src, data-href, poster
 * Handles both double and single quoted values.
 */
const HTML_RESOURCE_ATTR =
  /\b(?<attr>srcset|src|href|data-src|data-href|poster)\s*=\s*(?:"(?<dq>[^"]+)"|'(?<sq>[^']+)')/gi;

// ============================================================================
// Comments
// ============================================================================

/** The elements whose content HTML reads as text, in which `<!--` opens no comment: raw text and escapable raw text. */
const TEXT_ELEMENTS: ReadonlySet<string> = new Set(["script", "style", "textarea", "title"]);

/** A start tag's opening and its name. */
const START_TAG = /^<([A-Za-z][^\s/>]*)/u;

/** The first end of a comment after `from`, `-->` or `--!>` (WHATWG HTML, "comment end bang state"), as the index just past it; the text's end when there is none. */
function commentEnd(text: string, from: number): number {
  const ends = [text.indexOf("-->", from), text.indexOf("--!>", from)].filter((at) => at !== -1);
  if (ends.length === 0) return text.length;
  const at = Math.min(...ends);
  return at + (text.startsWith("-->", at) ? 3 : 4);
}

/**
 * The markup with what HTML makes no element of written over in spaces ({@link inSpaces}), so that positions keep:
 * each comment, as HTML parses one, from `<!--` to the first `-->` or `--!>` after it, or at once when it is `<!-->`
 * or `<!--->`, so that the content a downlevel-revealed conditional comment (`<!--[if !IE]><!--> … <!--<![endif]-->`)
 * leaves outside every comment is kept, and a comment left open runs to the end; and the text of each `<script>`,
 * `<style>`, `<textarea>` and `<title>`, which HTML reads as text to that element's end tag, so that an `id=`, `src=`
 * or `href=` a script's code or comment writes is no element's (mojoPortal's ckeditor samples write `// Replace the
 * <textarea id="editor"> …`; a script's own references are the DOM heuristic's, read from its syntax tree). `<!--`
 * opens a comment only where a tag may start: never inside a tag's quoted attribute value. No browser runs a script,
 * loads a style sheet or makes an element that a comment holds, so the readers of markup read none (the comment guard
 * of 2026-11-21, `commentGuard.test.ts`). A `<noscript>`'s text, raw to a browser that runs scripts, is read as markup.
 */
export function withoutHtmlComments(text: string): string {
  let result = "";
  let at = 0;
  let index = 0;
  for (;;) {
    const open = text.indexOf("<", index);
    if (open === -1) return result + text.slice(at);
    if (text.startsWith("<!--", open)) {
      const rest = text.slice(open + 4, open + 6);
      const until = rest.startsWith(">") ? open + 5 : rest === "->" ? open + 6 : commentEnd(text, open + 4);
      result += text.slice(at, open) + inSpaces(text.slice(open, until));
      at = index = until;
      continue;
    }
    const tag = START_TAG.exec(text.slice(open, open + 64));
    if (!tag) {
      index = open + 1;
      continue;
    }
    index = endOfTag(text, open + 1);
    const name = tag[1].toLowerCase();
    // A tag closed by `/>` holds no text, as ASP.NET's page parser reads `<title />` in a page's head (DNN's
    // `Default.aspx`); a browser reading such a tag in an `.html` file would take the rest for its text, which no page
    // measured writes.
    if (TEXT_ELEMENTS.has(name) && text[index - 2] !== "/") {
      const end = new RegExp(`</${name}[\\s/>]`, "giu");
      end.lastIndex = index;
      const until = end.exec(text)?.index ?? text.length;
      result += text.slice(at, index) + inSpaces(text.slice(index, until));
      at = index = until;
    }
  }
}

/**
 * The index just past a tag whose name starts at `start`, its quoted attribute values passed over, a quote opening a
 * value only where one may start, after `=`; the text's end when it never closes.
 */
function endOfTag(text: string, start: number): number {
  let quote: string | undefined;
  let afterEquals = false;
  for (let index = start; index < text.length; index += 1) {
    const char = text[index];
    if (quote) {
      if (char === quote) quote = undefined;
    } else if ((char === "\"" || char === "'") && afterEquals) {
      quote = char;
      afterEquals = false;
    } else if (char === ">") {
      return index + 1;
    } else if (char === "=") {
      afterEquals = true;
    } else if (!/\s/u.test(char)) {
      afterEquals = false;
    }
  }
  return text.length;
}

// ============================================================================
// Dependency Extraction
// ============================================================================

/**
 * Extracts srcset entries (handles "url 1x, url 2x" format).
 */
function parseSrcset(srcset: string): string[] {
  return srcset
    .split(",")
    .map((entry) => entry.trim().split(/\s+/)[0])
    .filter((url) => url && url.length > 0);
}

/**
 * Extracts all resource dependencies from HTML content.
 */
function extractHtmlDependencies(params: {
  content: string;
  absolutePath: string;
  workspaceRoot: string;
  files: WorkspaceFileIndex | undefined;
}): { dependencies: DependencyEntry[]; notices: SourceNotice[] } {
  const { content, absolutePath, workspaceRoot, files } = params;
  const addresses: string[] = [];

  // Extract all resource attributes
  let match: RegExpExecArray | null;

  // Reset regex state
  HTML_RESOURCE_ATTR.lastIndex = 0;

  while ((match = HTML_RESOURCE_ATTR.exec(content)) !== null) {
    const attr = match.groups?.attr?.toLowerCase();
    const value = match.groups?.dq ?? match.groups?.sq;

    if (!value) {
      continue;
    }

    if (attr === "srcset") {
      // Handle srcset with multiple URLs
      addresses.push(...parseSrcset(value));
    } else {
      addresses.push(value);
    }
  }

  return webDependencies(addresses, path.dirname(absolutePath), workspaceRoot, files);
}

// ============================================================================
// Symbol Extraction (id attributes)
// ============================================================================

/**
 * Matches `id` attributes in HTML elements.
 *
 * @remarks
 * Element `id` attributes are the public API of an HTML file — client code
 * references them via `getElementById()`. Extracting them as public symbols
 * enables Live Documentation to track which source files depend on which
 * DOM elements, completing the HTML→TS dependency graph.
 */
const HTML_ID_ATTR = /\bid\s*=\s*(?:"(?<dq>[^"]+)"|'(?<sq>[^']+)')/gi;

/** The controls of a form that hold a value, and the kinds of `<input>` that only press something. */
const FORM_TAG = /<(?<end>\/?)(?<name>form|input|select|textarea)(?=[\s/>])/giu;
const PRESSES: ReadonlySet<string> = new Set(["submit", "button", "reset", "image"]);
/** A name that a page writes out, and not code that makes one as it is served. */
const WRITTEN_NAME = /^[\p{L}_][\p{L}\p{N}_.$:[\]-]*$/u;

/** The value of an attribute of one tag. */
function attributeOf(tag: string, name: string): string | undefined {
  const match = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, "iu").exec(tag);
  return match?.[1] ?? match?.[2] ?? match?.[3];
}

/**
 * What each form that has an id is made of: the values it sends, by the names it sends them under, in the order of the
 * page. A field that has only an id is known by that, as a script reads it. Buttons of one group send one value.
 */
function formFields(content: string): Map<string, SymbolPart[]> {
  const forms = new Map<string, SymbolPart[]>();
  let open: string | undefined;
  for (const { index, groups } of content.matchAll(FORM_TAG)) {
    const element = groups!.name.toLowerCase(), tag = content.slice(index, endOfTag(content, index + 1));
    if (element === "form") {
      open = groups!.end ? undefined : attributeOf(tag, "id");
      continue;
    }
    const form = attributeOf(tag, "form") ?? open, type = element === "input" ? attributeOf(tag, "type")?.toLowerCase() : undefined;
    const id = attributeOf(tag, "id"), name = attributeOf(tag, "name") ?? id;
    if (groups!.end || !form || !name || !WRITTEN_NAME.test(name) || PRESSES.has(type ?? "")) continue;
    const fields = forms.get(form) ?? forms.set(form, []).get(form)!;
    if (!fields.some((field) => field.name === name)) fields.push({ name, ...(type ? { type } : {}), ...(id ? { symbol: { name: id } } : {}) });
  }
  return forms;
}

/**
 * Every element id in a markup file, sorted and unique, a form with its fields. Shared with the ASP.NET
 * markup adapter so that a script's `getElementById` link lands on a symbol the
 * target doc actually publishes, whatever the markup dialect.
 */
export function elementSymbols(content: string): PublicSymbolEntry[] {
  const ids = new Set<string>(), forms = formFields(content);
  for (const { groups } of content.matchAll(HTML_ID_ATTR)) ids.add((groups?.dq ?? groups?.sq)!);
  return [...ids].sort(compareText).map((id) => ({ name: id, kind: "variable", exportType: "named", ...(forms.has(id) ? { parts: forms.get(id)! } : {}) }));
}

// ============================================================================
// Adapter Export
// ============================================================================

/** What a tool writes at the head of a page it makes: `<!-- Generated by Apache Maven Doxia at … -->`, `<!-- Generated by javadoc (17) … -->`. */
const MADE_BY_A_TOOL = /<!--(?:(?!-->)[\s\S]){0,400}\bgenerated\s+(?:automatically\s+)?by\b/iu;

/** Language adapter for HTML (`.html`, `.htm`). Extracts resource attributes such as `<script src>`, `<link href>` and `<img src>` as dependencies. Extracts element `id` attributes as public symbols, a form with the fields it sends. Neither is read inside an HTML comment ({@link withoutHtmlComments}). */
export const htmlAdapter: LanguageAdapter = {
  id: "html",
  extensions: [".html", ".htm"],

  async analyze({ absolutePath, workspaceRoot, fileIndex }): Promise<SourceAnalysisResult | null> {
    const written = await readSourceText(absolutePath, fileIndex), content = withoutHtmlComments(written);

    const { dependencies, notices: all } = extractHtmlDependencies({
      content,
      absolutePath,
      workspaceRoot,
      files: fileIndex
    });

    // One page kept of a site that a tool made leads to a hundred others that are made again with the site, and misses none.
    const notices = MADE_BY_A_TOOL.test(written.slice(0, 20_000)) ? all.map((notice) => notice.reason === PATH_REASONS.none ? { ...notice, reason: PATH_REASONS.generated } : notice) : all;

    return {
      symbols: elementSymbols(content),
      dependencies,
      ...(notices.length > 0 ? { notices } : {})
    };
  }
};
