/**
 * Markdown language adapter for Live Documentation.
 *
 * @remarks
 * Treats Markdown documents (`.md`, `.markdown`) as first-class source files:
 * headings become public symbols indexed by their exact GitHub anchor slugs,
 * opening prose becomes the file description, per-section prose becomes symbol
 * summary documentation, and CommonMark links resolve to workspace files
 * (including code files, other documents, image/media assets, and Live Doc
 * mirror links) and specific `#anchor` symbol targets.
 *
 * Reuses the engine's single CommonMark link reader (`markdownLinks.ts`) and
 * single GitHub heading slugger (`githubSlugger.ts`), and stays free of Node
 * filesystem imports so the browser scanning page bundles it cleanly.
 *
 * @module
 */

import { createSlugger, slugText } from "../../tooling/githubSlugger";
import {
  inlineTokens,
  isLink,
  leadingDefinitions,
  linkPath,
  readMarkdownLinks,
  type LinkDefinitions
} from "../../tooling/markdownLinks";
import { documentAdapter, EXTERNAL_SCHEME, headingSymbols, pathTarget, type DocumentFacts, type DocumentHeading } from "./documents";
import type { LanguageAdapter } from "./index";
import { inSpaces } from "./spaces";

// ============================================================================
// Block & Line Patterns (CommonMark 0.31.2)
// ============================================================================

const FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})(.*)$/u;
const ATX_HEADING = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?[ \t]*$/u;
const SETEXT_UNDERLINE = /^ {0,3}(=+|-+)[ \t]*$/u;
const THEMATIC_BREAK = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/u;
const LIST_ITEM = /^ {0,3}(?:[-+*]|\d{1,9}[.)])(?:[ \t]+|$)/u;
const BLOCKQUOTE = /^ {0,3}>/u;
const BLANK_LINE = /^[ \t]*$/u;
const INDENTED_CODE = /^(?: {4}|\t)/u;
const TABLE_DELIMITER_ROW = /^[ \t]*\|?[ \t]*:?-{3,}:?[ \t]*(?:\|[ \t]*:?-{3,}:?[ \t]*)+\|?[ \t]*$|^[ \t]*\|[ \t]*:?-{3,}:?[ \t]*\|[ \t]*$/u;
const HTML_COMMENT_OPEN = /^ {0,3}<!--/u;

/** CommonMark §4.6 HTML block tags (types 1 & 6) plus declarations/instructions/CDATA. */
const HTML_BLOCK_START = /^ {0,3}<(?:\/?(?:address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|nav|noframes|ol|optgroup|option|p|param|pre|script|search|section|style|summary|table|tbody|td|textarea|tfoot|th|thead|title|tr|track|ul)(?:[\s/>]|$)|![A-Za-z]|!\[CDATA\[|\?)/iu;
/** CommonMark §4.6 HTML block type 7: a single complete open or close tag occupying the whole line. */
const HTML_STANDALONE_TAG = /^ {0,3}(?:<[A-Za-z][A-Za-z0-9-]*(?:\s+[A-Za-z_:][A-Za-z0-9_.:-]*(?:\s*=\s*(?:[^"'=<>`\s]+|'[^']*'|"[^"]*"))?)*\s*\/?>|<\/[A-Za-z][A-Za-z0-9-]*\s*>)[ \t]*$/u;

const WINDOWS_DRIVE = /^[a-zA-Z]:[\\/]/u;

// ============================================================================
// Frontmatter & Block Structure Parsing
// ============================================================================

interface RawHeading {
  readonly level: number;
  readonly rawText: string;
  /** 1-based line number of the heading's first line in the original file. */
  readonly line: number;
  /** 0-based inclusive start line index in `lines`. */
  readonly startIndex: number;
  /** 0-based inclusive end line index in `lines` (equals `startIndex` for ATX, underline index for Setext). */
  readonly endIndex: number;
}

interface ParsedDocumentStructure {
  readonly lines: readonly string[];
  readonly bodyStartLine: number;
  /** Document text with frontmatter and closed HTML comment blocks replaced by spaces (line numbers preserved). */
  readonly linkScanText: string;
  readonly headings: readonly RawHeading[];
  /** Map from 0-based heading start line index to its `RawHeading`. */
  readonly headingByStart: ReadonlyMap<number, RawHeading>;
  /** Map from 0-based opening line index of a closed block HTML comment to its 0-based inclusive closing line index. */
  readonly commentEndByStart: ReadonlyMap<number, number>;
}

/**
 * Counts leading YAML frontmatter lines (`---` on line 1 closed by `---` or `...`).
 * Returns `0` when no closed leading frontmatter block is present.
 */
function frontmatterLineCount(lines: readonly string[]): number {
  if (lines.length < 2 || !/^---[ \t]*$/u.test(lines[0])) {
    return 0;
  }
  for (let i = 1; i < lines.length; i += 1) {
    if (/^(?:---|\.\.\.)[ \t]*$/u.test(lines[i])) {
      return i + 1;
    }
  }
  return 0;
}

/**
 * Finds the 0-based closing line index and character end offset of a CommonMark HTML comment
 * starting at `startLine` (`/^ {0,3}<!--/`), or `undefined` if unclosed before EOF.
 */
function findHtmlCommentClose(lines: readonly string[], startLine: number): { endLine: number; endCol: number } | undefined {
  const first = lines[startLine];
  const openIdx = first.indexOf("<!--");
  if (openIdx === -1) return undefined;
  if (first.startsWith("<!-->", openIdx)) return { endLine: startLine, endCol: openIdx + 5 };
  if (first.startsWith("<!--->", openIdx)) return { endLine: startLine, endCol: openIdx + 6 };
  const sameLine = first.indexOf("-->", openIdx + 4);
  if (sameLine !== -1) return { endLine: startLine, endCol: sameLine + 3 };
  for (let i = startLine + 1; i < lines.length; i += 1) {
    const closeIdx = lines[i].indexOf("-->");
    if (closeIdx !== -1) return { endLine: i, endCol: closeIdx + 3 };
  }
  return undefined;
}

/** True when `line` closes a fenced code block opened by `fence`. */
function isFenceClose(line: string, fence: { char: string; length: number }): boolean {
  let index = 0;
  while (index < line.length && index < 3 && line[index] === " ") index += 1;
  let run = 0;
  while (index + run < line.length && line[index + run] === fence.char) run += 1;
  if (run < fence.length) return false;
  for (let rest = index + run; rest < line.length; rest += 1) {
    if (line[rest] !== " " && line[rest] !== "\t") return false;
  }
  return true;
}

/** Parses an opening fenced code block delimiter per CommonMark §4.5. */
function parseFenceOpen(line: string): { char: string; length: number } | undefined {
  const match = FENCE_OPEN.exec(line);
  if (!match) return undefined;
  const marker = match[1];
  const info = match[2];
  if (marker[0] === "`" && info.includes("`")) return undefined;
  return { char: marker[0], length: marker.length };
}

/** Returns how many lines a link reference definition consumes starting at `lineIndex`, or `0` if none. */
function linkDefinitionLineSpan(lines: readonly string[], lineIndex: number): number {
  const line = lines[lineIndex];
  if (!/^ {0,3}\[/u.test(line)) return 0;
  const sliceEnd = Math.min(lines.length, lineIndex + 4);
  const snippet = `${lines.slice(lineIndex, sliceEnd).join("\n")}\n`;
  const consumed = leadingDefinitions(snippet);
  if (consumed === 0) return 0;
  let newlineCount = 0;
  for (let i = 0; i < consumed; i += 1) {
    if (snippet[i] === "\n") newlineCount += 1;
  }
  return Math.max(1, newlineCount);
}

/** True when `lines[lineIndex]` starts a GFM pipe table (leading `|` or header row followed by a delimiter row). */
function isTableStart(lines: readonly string[], lineIndex: number): boolean {
  const line = lines[lineIndex];
  if (/^ {0,3}\|/u.test(line)) return true;
  if (line.includes("|") && lineIndex + 1 < lines.length && TABLE_DELIMITER_ROW.test(lines[lineIndex + 1])) {
    return true;
  }
  return false;
}

/** True when `line` starts a non-comment CommonMark HTML block. */
function isHtmlBlockStart(line: string): boolean {
  return HTML_BLOCK_START.test(line) || HTML_STANDALONE_TAG.test(line);
}

/**
 * Parses frontmatter, fenced code blocks, closed block HTML comments, and ATX/Setext headings
 * in one linear pass over the document lines.
 */
function parseDocumentStructure(raw: string): ParsedDocumentStructure {
  const withoutBom = raw.startsWith("\uFEFF") ? raw.slice(1) : raw;
  const normalized = withoutBom.replace(/\r\n?/gu, "\n");
  const lines = normalized.split("\n");
  const bodyStartLine = frontmatterLineCount(lines);

  const blankedLines = lines.slice();
  for (let i = 0; i < bodyStartLine; i += 1) {
    blankedLines[i] = inSpaces(lines[i]);
  }

  const headings: RawHeading[] = [];
  const headingByStart = new Map<number, RawHeading>();
  const commentEndByStart = new Map<number, number>();

  let fence: { char: string; length: number } | undefined;
  let paragraph: { startIndex: number; lines: string[] } | undefined;

  for (let i = bodyStartLine; i < lines.length; i += 1) {
    const line = lines[i];

    if (fence !== undefined) {
      if (isFenceClose(line, fence)) {
        fence = undefined;
      }
      paragraph = undefined;
      continue;
    }

    const openedFence = parseFenceOpen(line);
    if (openedFence !== undefined) {
      fence = openedFence;
      paragraph = undefined;
      continue;
    }

    if (HTML_COMMENT_OPEN.test(line)) {
      const closed = findHtmlCommentClose(lines, i);
      if (closed !== undefined) {
        paragraph = undefined;
        // Blank the closed HTML comment so neither headings nor links inside it are read.
        if (closed.endLine === i) {
          blankedLines[i] = inSpaces(line.slice(0, closed.endCol)) + line.slice(closed.endCol);
        } else {
          blankedLines[i] = inSpaces(line);
          for (let k = i + 1; k < closed.endLine; k += 1) {
            blankedLines[k] = inSpaces(lines[k]);
          }
          const last = lines[closed.endLine];
          blankedLines[closed.endLine] = inSpaces(last.slice(0, closed.endCol)) + last.slice(closed.endCol);
        }
        // Only record as a full-line comment block when nothing non-blank trails `-->`.
        if (lines[closed.endLine].slice(closed.endCol).trim() === "") {
          commentEndByStart.set(i, closed.endLine);
        }
        i = closed.endLine;
        continue;
      }
    }

    // Setext underline takes precedence over thematic break when directly beneath an open paragraph.
    if (paragraph !== undefined && SETEXT_UNDERLINE.test(line)) {
      const level = line.trimStart()[0] === "=" ? 1 : 2;
      const rawText = paragraph.lines.map((part) => part.trim()).join(" ");
      const heading: RawHeading = {
        level,
        rawText,
        line: paragraph.startIndex + 1,
        startIndex: paragraph.startIndex,
        endIndex: i
      };
      headings.push(heading);
      headingByStart.set(heading.startIndex, heading);
      paragraph = undefined;
      continue;
    }

    if (BLANK_LINE.test(line)) {
      paragraph = undefined;
      continue;
    }

    const atx = ATX_HEADING.exec(line);
    if (atx !== null) {
      paragraph = undefined;
      const rawContent = (atx[2] ?? "").replace(/[ \t]+$/u, "");
      const stripped = /^#+$/u.test(rawContent)
        ? ""
        : rawContent.replace(/[ \t]+#+$/u, "").trim();
      const heading: RawHeading = {
        level: atx[1].length,
        rawText: stripped,
        line: i + 1,
        startIndex: i,
        endIndex: i
      };
      headings.push(heading);
      headingByStart.set(heading.startIndex, heading);
      continue;
    }

    if (
      THEMATIC_BREAK.test(line)
      || BLOCKQUOTE.test(line)
      || LIST_ITEM.test(line)
      || isTableStart(lines, i)
      || isHtmlBlockStart(line)
    ) {
      paragraph = undefined;
      continue;
    }

    if (paragraph === undefined) {
      if (INDENTED_CODE.test(line)) {
        continue;
      }
      const defSpan = linkDefinitionLineSpan(lines, i);
      if (defSpan > 0) {
        i += defSpan - 1;
        continue;
      }
      paragraph = { startIndex: i, lines: [line] };
    } else {
      paragraph.lines.push(line);
    }
  }

  return {
    lines,
    bodyStartLine,
    linkScanText: blankedLines.join("\n"),
    headings,
    headingByStart,
    commentEndByStart
  };
}

// ============================================================================
// Inline Text Rendering & Link Stripping (Reusing CommonMark `inlineTokens`)
// ============================================================================

/** True when `line` holds only one or more Markdown images / linked badges and whitespace. */
function isStandaloneImageOrBadgeLine(line: string, definitions: LinkDefinitions): boolean {
  const trimmed = line.trim();
  if (trimmed === "") return false;
  const tokens = inlineTokens(trimmed, definitions);
  let cursor = 0;
  let imageCount = 0;
  for (const token of tokens) {
    if (token.start < cursor) continue;
    if (trimmed.slice(cursor, token.start).trim() !== "") return false;
    if (!isLink(token) || token.kind === "autolink") return false;
    if (token.image) {
      imageCount += 1;
      cursor = token.end;
      continue;
    }
    const inner = trimmed.slice(token.textStart, token.textEnd);
    if (!isStandaloneImageOrBadgeLine(inner, definitions)) return false;
    imageCount += 1;
    cursor = token.end;
  }
  return imageCount > 0 && trimmed.slice(cursor).trim() === "";
}

/**
 * Strips CommonMark emphasis (`**`, `*`, `__`, `_`, `~~`) from unprotected inline text while
 * leaving word-internal underscores (`snake_case`) and standalone operators (`a * b`) intact.
 */
function stripEmphasisWrappers(text: string): string {
  let current = text;
  for (let pass = 0; pass < 4; pass += 1) {
    const next = current
      .replace(/\*\*([^\s*](?:[^*]*?[^\s*])?)\*\*/gu, "$1")
      .replace(/(?<!\*)\*([^\s*](?:[^*]*?[^\s*])?)\*(?!\*)/gu, "$1")
      .replace(/~~([^\s~](?:[^~]*?[^\s~])?)~~/gu, "$1")
      .replace(/(^|[^\p{L}\p{N}])__([^\s_](?:[^_]*?[^\s_])?)__(?=$|[^\p{L}\p{N}])/gu, "$1$2")
      .replace(/(^|[^\p{L}\p{N}])_([^\s_](?:[^_]*?[^\s_])?)_(?=$|[^\p{L}\p{N}])/gu, "$1$2");
    if (next === current) break;
    current = next;
  }
  return current;
}

/**
 * Renders a Markdown heading into a clean human-readable display name: unwraps inline and
 * reference links/images to their visible text, unwraps backtick code spans and escapes without
 * altering their interior, strips emphasis wrappers, and collapses whitespace.
 */
function renderHeadingDisplayName(rawHeading: string, definitions: LinkDefinitions): string {
  // Use a private-use sentinel absent from the heading text to protect code spans and escapes from emphasis stripping.
  let sentinel = "\uE000";
  while (rawHeading.includes(sentinel)) {
    sentinel += "\uE000";
  }
  const closeSentinel = "\uE001";
  const protectedChunks: string[] = [];
  const protect = (chunk: string): string => {
    const id = protectedChunks.length;
    protectedChunks.push(chunk);
    return `${sentinel}${id}${closeSentinel}`;
  };

  const tokens = inlineTokens(rawHeading, definitions);
  const unwrap = (from: number, to: number): string => {
    let out = "";
    let at = from;
    for (const token of tokens) {
      if (token.start < at || token.start >= to || token.end > to) continue;
      out += rawHeading.slice(at, token.start);
      if (isLink(token)) {
        if (token.kind === "autolink") {
          out += protect(rawHeading.slice(token.textStart, token.textEnd));
        } else {
          out += unwrap(token.textStart, token.textEnd);
        }
      } else if (token.kind === "html") {
        if (!token.text.startsWith("<!--")) {
          out += protect(token.text);
        }
      } else {
        out += protect(token.text);
      }
      at = token.end;
    }
    return out + rawHeading.slice(at, to);
  };

  const unwrapped = unwrap(0, rawHeading.length)
    // Match `slugText`'s fallback for reference links whose definition is missing.
    .replace(/\[([^\]]*)\]\[[^\]]*\]/gu, "$1");
  const withoutEmphasis = stripEmphasisWrappers(unwrapped);
  const restored = protectedChunks.length === 0
    ? withoutEmphasis
    : withoutEmphasis.replace(
        new RegExp(`${sentinel}(\\d+)${closeSentinel}`, "gu"),
        (_, idx: string) => protectedChunks[Number(idx)] ?? ""
      );

  return restored.replace(/[ \t\r\n]+/gu, " ").trim();
}

/**
 * Rewrites Markdown prose inline links for summary/description storage while keeping code spans,
 * emphasis, and escapes intact:
 * - `"strip-all"`: replaces inline, reference, and image links with their readable text so
 *   symbol summaries never carry un-rebased relative links.
 * - `"strip-references"`: keeps inline links intact (for `composeDescription` rebasing) while
 *   unwrapping reference links whose `[label]:` definitions do not travel with the paragraph.
 */
function rewriteProseLinks(
  text: string,
  definitions: LinkDefinitions,
  mode: "strip-all" | "strip-references",
  tokens = inlineTokens(text, definitions),
  from = 0,
  to = text.length
): string {
  let out = "";
  let at = from;
  for (const token of tokens) {
    if (token.start < at || token.start >= to || token.end > to) continue;
    if (!isLink(token)) {
      if (token.kind === "html" && token.text.startsWith("<!--")) {
        out += text.slice(at, token.start);
      } else {
        out += text.slice(at, token.end);
      }
      at = token.end;
      continue;
    }
    if (mode === "strip-references" && token.kind !== "reference") {
      out += text.slice(at, token.end);
      at = token.end;
      continue;
    }
    out += text.slice(at, token.start);
    if (token.kind === "autolink") {
      out += text.slice(token.textStart, token.textEnd);
    } else {
      out += rewriteProseLinks(text, definitions, mode, tokens, token.textStart, token.textEnd);
    }
    at = token.end;
  }
  return out + text.slice(at, to);
}

// ============================================================================
// Prose Paragraph Extraction (Description & Section Summaries)
// ============================================================================

/**
 * Extracts the first prose paragraph in `[startIndex, endExclusive)`, skipping blank lines,
 * HTML comments, thematic breaks, link reference definitions, standalone image/badge lines,
 * and (when `allowLeadingH1` is true) one leading H1 heading. Stops at the first blank line,
 * heading, fence, list, blockquote, table, or HTML block.
 */
function extractLeadingProse(
  structure: ParsedDocumentStructure,
  definitions: LinkDefinitions,
  startIndex: number,
  endExclusive: number,
  options: { allowLeadingH1: boolean; linkMode: "strip-all" | "strip-references" }
): string | undefined {
  const { lines, headingByStart, commentEndByStart } = structure;
  const collected: string[] = [];
  let skippedLeadingH1 = false;

  for (let i = startIndex; i < endExclusive; i += 1) {
    const line = lines[i];

    const heading = headingByStart.get(i);
    if (heading !== undefined) {
      if (collected.length === 0 && options.allowLeadingH1 && heading.level === 1 && !skippedLeadingH1) {
        if (renderHeadingDisplayName(heading.rawText, definitions) !== "") {
          skippedLeadingH1 = true;
        }
        i = heading.endIndex;
        continue;
      }
      break;
    }

    const commentEnd = commentEndByStart.get(i);
    if (commentEnd !== undefined) {
      if (collected.length > 0) break;
      i = commentEnd;
      continue;
    }

    if (BLANK_LINE.test(line)) {
      if (collected.length > 0) break;
      continue;
    }

    if (parseFenceOpen(line) !== undefined) {
      break;
    }

    if (THEMATIC_BREAK.test(line)) {
      if (collected.length > 0) break;
      continue;
    }

    if (
      LIST_ITEM.test(line)
      || BLOCKQUOTE.test(line)
      || isTableStart(lines, i)
      || isHtmlBlockStart(line)
    ) {
      break;
    }

    if (collected.length === 0) {
      if (INDENTED_CODE.test(line)) {
        break;
      }
      const defSpan = linkDefinitionLineSpan(lines, i);
      if (defSpan > 0) {
        i += defSpan - 1;
        continue;
      }
      if (isStandaloneImageOrBadgeLine(line, definitions)) {
        continue;
      }
    } else if (isStandaloneImageOrBadgeLine(line, definitions)) {
      break;
    }

    collected.push(line.trim());
  }

  if (collected.length === 0) return undefined;
  const joined = collected.join(" ");
  const cleaned = rewriteProseLinks(joined, definitions, options.linkMode)
    .replace(/[ \t]+/gu, " ")
    .trim();
  return cleaned || undefined;
}

// ============================================================================
// Facts & Adapter Export
// ============================================================================

/** A link's path and fragment, decoded; where they lead is looked up on every scan. */
interface MarkdownDocumentLink {
  readonly path: string;
  readonly fragment?: string;
}

function readMarkdown(raw: string): DocumentFacts<MarkdownDocumentLink> {
  const structure = parseDocumentStructure(raw);
  const reading = readMarkdownLinks(structure.linkScanText);
  const definitions = reading.definitions;

  // 1. Headings, with exact GitHub anchor slugs and, for what holds the headings under them, slugs without a position.
  const slugger = createSlugger();
  const headings: DocumentHeading[] = structure.headings.map((heading, index) => {
    const name = renderHeadingDisplayName(heading.rawText, definitions);
    if (!name) return { level: heading.level, name, anchor: "", holder: "", line: heading.line };
    // `slug` keeps GitHub's deduplicated `#anchor` (with `-1`/`-2` suffixes); `base` is strictly stateless so parent
    // holders stay non-positional and duplicate parent sections remain honestly grouped.
    const { slug: anchor, base: holder } = slugger.slugWithContext(slugText(heading.rawText));
    const nextHeadingStart = structure.headings[index + 1]?.startIndex ?? structure.lines.length;
    const summary = extractLeadingProse(structure, definitions, heading.endIndex + 1, nextHeadingStart, {
      allowLeadingH1: false,
      linkMode: "strip-all"
    });
    return { level: heading.level, name, anchor, holder, line: heading.line, ...(summary !== undefined ? { summary } : {}) };
  });

  // 2. Extract file-level description (opening prose paragraph, falling back to leading H1).
  const openingProse = extractLeadingProse(structure, definitions, structure.bodyStartLine, structure.lines.length, {
    allowLeadingH1: true,
    linkMode: "strip-references"
  });
  const firstShown = headings.find((heading) => heading.name !== "");
  const description = openingProse ?? (firstShown?.level === 1 ? firstShown.name : undefined);

  // 3. Collect pure per-file candidate links (workspace resolution runs fresh on every scan).
  const links: MarkdownDocumentLink[] = [];
  for (const link of reading.links) {
    if (link.kind === "autolink") continue;
    const destination = link.destination.trim();
    if (!destination || EXTERNAL_SCHEME.test(destination) || destination.startsWith("//")) {
      continue;
    }

    const parsed = linkPath(destination);
    if (!parsed.path || WINDOWS_DRIVE.test(parsed.path)) {
      continue;
    }

    links.push(parsed.fragment !== undefined ? { path: parsed.path, fragment: parsed.fragment } : { path: parsed.path });
  }

  return {
    ...(description !== undefined ? { description } : {}),
    symbols: headingSymbols(headings, "markdown"),
    links
  };
}

/**
 * Language adapter for Markdown (`.md`, `.markdown`).
 *
 * Extracts ATX and Setext headings as public symbols indexed by their exact GitHub anchor
 * slugs, opening prose as the file description, per-heading prose as symbol summary
 * documentation, and CommonMark links as resolved file and `#anchor` symbol dependencies.
 */
export const markdownAdapter: LanguageAdapter = documentAdapter<MarkdownDocumentLink>({
  id: "markdown",
  extensions: [".md", ".markdown"],
  read: readMarkdown,
  leadsTo: (link, from) => pathTarget(link.path, link.fragment, from)
});
