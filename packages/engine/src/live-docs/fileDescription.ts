/**
 * Extracts a source file's top-level comment or docstring into clean Markdown prose.
 *
 * @remarks
 * Each language has its own rule for distinguishing a comment that describes
 * the file as a whole from one attached to its first declaration: explicit
 * file-level JSDoc tags (`@module`, `@file`, `@fileoverview`,
 * `@packageDocumentation`), Python module docstrings, Rust inner doc comments
 * (`//!` / `/*!`), Go package comments above `package`, PowerShell
 * script-level comment-based help, and unattached leading comments across
 * C-family, SQL, Ruby, and markup/configuration files. Preamble directives,
 * decorative banner rules, auto-generated notices, and copyright/license-only
 * headers are stripped so that real repositories never turn license banners
 * into card descriptions.
 *
 * @module
 */

import ts from "typescript";

import { SQL_SCRIPT_EXTENSIONS } from "../config/liveDocumentationConfig";
import path from "../tooling/enginePath";
import { SUPPORTED_SCRIPT_EXTENSIONS } from "./coreConstants";
import { inferScriptKind } from "./symbolExtraction";

// ============================================================================
// Extension dispatch
// ============================================================================

type CommentLanguageFamily =
  | "typescript"
  | "python"
  | "powershell"
  | "rust"
  | "go"
  | "csharp"
  | "java"
  | "c"
  | "css"
  | "sql"
  | "ruby"
  | "markup";

const EXTENSION_FAMILY = new Map<string, CommentLanguageFamily>([
  ...Array.from(SUPPORTED_SCRIPT_EXTENSIONS, (ext): [string, CommentLanguageFamily] => [ext, "typescript"]),
  [".py", "python"],
  [".pyw", "python"],
  [".ps1", "powershell"],
  [".psm1", "powershell"],
  [".psd1", "powershell"],
  [".rs", "rust"],
  [".go", "go"],
  [".cs", "csharp"],
  [".java", "java"],
  [".c", "c"],
  [".h", "c"],
  [".cpp", "c"],
  [".cc", "c"],
  [".cxx", "c"],
  [".hpp", "c"],
  [".hh", "c"],
  [".hxx", "c"],
  [".inl", "c"],
  [".css", "css"],
  ...SQL_SCRIPT_EXTENSIONS.map((extension): [string, CommentLanguageFamily] => [extension, "sql"]),
  [".rb", "ruby"],
  [".rake", "ruby"],
  [".gemspec", "ruby"],
  [".ru", "ruby"],
  [".html", "markup"],
  [".htm", "markup"],
  [".xml", "markup"],
  [".aspx", "markup"],
  [".ascx", "markup"],
  [".master", "markup"],
  [".ashx", "markup"],
  [".asmx", "markup"],
  [".asax", "markup"],
  [".svc", "markup"],
  [".cshtml", "markup"],
  [".razor", "markup"],
  [".config", "markup"],
  [".csproj", "markup"],
  [".vbproj", "markup"],
  [".fsproj", "markup"],
  [".xsd", "markup"],
  [".dbml", "markup"],
  [".edmx", "markup"],
  [".slnx", "markup"],
  [".xaml", "markup"],
  [".axaml", "markup"],
  [".proto", "c"]
]);

function familyForPath(filePath: string): CommentLanguageFamily | undefined {
  const fileName = path.basename(filePath);
  if (fileName === "pom.xml") {
    return "markup";
  }
  const ext = path.extname(fileName).toLowerCase();
  return EXTENSION_FAMILY.get(ext);
}

/**
 * Returns true when the file path has a supported comment syntax for file-level
 * description extraction (and is not JSON, binary, or an unsupported format).
 */
export function supportsFileDescription(filePath: string): boolean {
  return familyForPath(filePath) !== undefined;
}

// ============================================================================
// Public entry points
// ============================================================================

/**
 * Extracts a file-level description from an already-parsed TypeScript or
 * JavaScript `ts.SourceFile`.
 */
export function extractTsFileDescription(sourceFile: ts.SourceFile): string | undefined {
  const fullText = sourceFile.getFullText();
  if (!fullText || hasBinaryNullByte(fullText)) {
    return undefined;
  }

  const firstStmt = sourceFile.statements[0];
  const primary = extractTsLeadingBeforeStatement(fullText, sourceFile, firstStmt, skipBomAndShebang(fullText));
  if (primary !== undefined) {
    return primary;
  }

  // If the file begins with a directive prologue such as `"use strict";`,
  // also check leading comments immediately following it before the second statement.
  if (firstStmt && isDirectivePrologue(firstStmt)) {
    const secondStmt = sourceFile.statements[1];
    return extractTsLeadingBeforeStatement(fullText, sourceFile, secondStmt, firstStmt.getEnd(), true);
  }

  return undefined;
}

/**
 * Extracts a file-level description from raw source text for any supported
 * language. Returns `undefined` for JSON, binary content, unsupported file
 * kinds, or files without a descriptive top-level file comment.
 */
export function extractFileDescription(content: string, filePath: string): string | undefined {
  if (!content || hasBinaryNullByte(content)) {
    return undefined;
  }
  const family = familyForPath(filePath);
  if (!family) {
    return undefined;
  }

  switch (family) {
    case "typescript": {
      const ext = path.extname(filePath).toLowerCase();
      const sourceFile = ts.createSourceFile(filePath, content, ts.ScriptTarget.Latest, true, inferScriptKind(ext));
      return extractTsFileDescription(sourceFile);
    }
    case "python":
      return extractPythonFileDescription(content);
    case "powershell":
      return extractPowerShellFileDescription(content);
    case "rust":
      return extractRustFileDescription(content);
    case "go":
      return extractGoFileDescription(content);
    case "csharp":
    case "java":
    case "c":
    case "css":
      return extractCStyleFileDescription(content, family);
    case "sql":
      return extractSqlFileDescription(content);
    case "ruby":
      return extractRubyFileDescription(content);
    case "markup":
      return extractMarkupFileDescription(content);
  }
}

// ============================================================================
// Shared normalization, directive, banner, and license filtering
// ============================================================================

function hasBinaryNullByte(text: string): boolean {
  // Check the leading chunk for NUL bytes so binary content misnamed with a code extension yields nothing.
  const limit = Math.min(text.length, 8192);
  for (let i = 0; i < limit; i += 1) {
    if (text.charCodeAt(i) === 0) return true;
  }
  return false;
}

function skipBom(text: string): number {
  return text.startsWith("\ufeff") ? 1 : 0;
}

function skipBomAndShebang(text: string, allowRustInnerAttr = false): number {
  let pos = skipBom(text);
  if (text.startsWith("#!", pos)) {
    if (allowRustInnerAttr && text[pos + 2] === "[") {
      return pos;
    }
    const nl = text.indexOf("\n", pos);
    pos = nl === -1 ? text.length : nl + 1;
  }
  return pos;
}

function hasBlankLineBetween(gap: string): boolean {
  return /\r?\n[ \t]*\r?\n/u.test(gap);
}

function countBlankLinesBetween(gap: string): number {
  const lines = gap.replace(/\r\n?/gu, "\n").split("\n");
  // Between the end of line A and start of line B on the same/next line:
  // "a\nb" -> ["", ""] (0 blank lines); "a\n\nb" -> ["", "", ""] (1 blank line).
  if (lines.length <= 2) return 0;
  let blanks = 0;
  for (let i = 1; i < lines.length - 1; i += 1) {
    if (lines[i].trim() === "") blanks += 1;
  }
  return blanks;
}

/** Decorative ASCII / Unicode horizontal rule or box border line. */
const BANNER_LINE_PATTERN = /^[\s=*#~_+.\-|/\\:<>!@•·─━═╭╮╯╰┌┐└┘├┤┬┴┼╔╗╚╝╠╣╦╩╬]+$/u;

/** Pure single-line tool/compiler/linter/editor directives that carry no human file description. */
const DIRECTIVE_LINE_PATTERNS: readonly RegExp[] = [
  /^-\*-.*-\*-$/u,
  /^coding[:=]\s*[\w.-]+/iu,
  /^(?:vim|ex|vi):\s*/iu,
  /^frozen_string_literal:\s*(?:true|false)\b/iu,
  /^(?:encoding|warn_indent|shareable_constant_value):\s*/iu,
  /^eslint(?:-(?:disable|enable|env)(?:-(?:next-)?line)?)?\b/iu,
  /^globals?\s+[\w$,:\s]+$/u,
  /^(?:jshint|jslint)\b/iu,
  /^tslint:/iu,
  /^@ts-(?:ignore|expect-error|nocheck|check)\b/iu,
  /^@jsx(?:ImportSource|Frag|Runtime)?\b/u,
  /^(?:prettier|biome|oxlint)-(?:ignore|disable)\b/iu,
  /^(?:istanbul|c8|v8)\s+ignore\b/iu,
  /^webpack[A-Z]\w*:/u,
  /^@?vite-ignore\b/iu,
  /^\/?\s*<(?:reference|amd-module|amd-dependency)\b[^>]*\/?>$/iu,
  /^type:\s*ignore\b/iu,
  /^(?:noqa|flake8|pylint|mypy|pyright|ruff|isort|pragma):\s*/iu,
  /^fmt:\s*(?:on|off|skip)\b/iu,
  /^rubocop:(?:disable|enable|todo)\b/iu,
  /^go:(?:build|generate|embed|noinline|linkname)\b/u,
  /^\+build\b/u,
  /^nolint(?::\S+)?\b/iu,
  /^NOSONAR\b/u,
  /^noinspection\b/iu,
  /^CHECKSTYLE:/u,
  /^ReSharper\b/iu,
  /^#?pragma\s+warning\b/iu,
  /^#?nullable\s+(?:enable|disable|restore)\b/iu,
  /^#?Requires\s+-/iu,
  /^region\b|^endregion\b/iu,
  /^Live Documentation:\s+\S+/u,
  /^SPDX-License-Identifier:/iu,
  /^SPDX-FileCopyrightText:/iu
];

/** Strong auto-generated header signals that invalidate the entire comment block. */
const AUTO_GENERATED_PATTERN =
  /<auto-generated\b|^\s*(?:auto[- ]generated|automatically generated)\b|\bthis (?:file|code|module|source|class) (?:was|is|has been) (?:auto[- ]?|automatically |machine[- ]?)?generated\b|^\s*(?:code )?generated by\b|\bmachine[- ]generated\b|\bdo not (?:edit|modify) this file\b|\bDO NOT EDIT\.?\s*$/imu;

/** Strong license body signals that mark an entire comment block as a legal header. */
const FULL_LICENSE_BLOCK_PATTERN = new RegExp(
  [
    "Permission is hereby granted,\\s*free of charge",
    "THE SOFTWARE IS PROVIDED\\s+[\"']?AS IS[\"']?",
    "Licensed under the\\s+",
    "Licensed to the\\s+.+?\\s+under one or more agreements",
    "Unless required by applicable law or agreed to in writing",
    "Redistribution and use in source and binary forms",
    "This program is free software",
    "GNU (?:Lesser |Affero )?General Public License",
    "Mozilla Public License",
    "Apache License,?\\s+Version",
    "distributed under the (?:MIT |Apache |BSD |GPL |LGPL |MPL )?License",
    "See the LICENSE(?:\\.\\w+)? file",
    "Subject to the .*?License",
    "Confidential and proprietary",
    "WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND",
    "WITHOUT WARRANTY OF ANY KIND",
    "You may obtain a copy of the License at",
    "All rights reserved\\.?"
  ].join("|"),
  "iu"
);

/** Single-paragraph copyright / SPDX / legal metadata lines that can be peeled off above real prose. */
const COPYRIGHT_OR_META_LINE_PATTERN = new RegExp(
  [
    "^(?:@?copyright\\b|©|\\(c\\)\\s*\\d{4})",
    "^SPDX-(?:License-Identifier|FileCopyrightText):",
    "^(?:License|Licensed)\\s*:",
    "^Author(?:s)?\\s*:",
    "^Created(?:\\s+(?:by|on|date))?\\s*:",
    "^Modified(?:\\s+(?:by|on|date))?\\s*:",
    "^Date\\s*:",
    "^Version\\s*:",
    "^File(?:name)?\\s*:\\s*\\S+$",
    "^Object\\s*:\\s*",
    "^Script Date\\s*:",
    "^\\$Id:.*\\$$",
    "^https?://(?:www\\.)?(?:apache\\.org/licenses|opensource\\.org/licenses|gnu\\.org/licenses|mozilla\\.org/MPL|creativecommons\\.org)"
  ].join("|"),
  "iu"
);

function isDirectiveLine(line: string): boolean {
  const trimmed = line.trim();
  if (trimmed === "") return false;
  return DIRECTIVE_LINE_PATTERNS.some((pattern) => pattern.test(trimmed));
}

function isBannerLine(line: string): boolean {
  const trimmed = line.trim();
  if (trimmed === "") return false;
  return BANNER_LINE_PATTERN.test(trimmed);
}

/**
 * Strips decorative banner lines, directive-only lines, auto-generated notices,
 * and copyright/license boilerplate from already-uncommented lines, returning
 * clean Markdown prose or `undefined` when nothing descriptive remains.
 */
function finalizeProse(rawLines: readonly string[]): string | undefined {
  const normalized = rawLines.map((line) => line.replace(/\r$/u, "").replace(/[ \t]+$/u, ""));

  // Strip surrounding blank lines first.
  const trimmedOuter = trimBlankEdges(normalized);
  if (trimmedOuter.length === 0) return undefined;

  // Reject blocks whose content is an auto-generated notice or full license banner.
  const joinedRaw = trimmedOuter.join("\n");
  if (AUTO_GENERATED_PATTERN.test(joinedRaw) || FULL_LICENSE_BLOCK_PATTERN.test(joinedRaw)) {
    return undefined;
  }

  // Strip banner lines and standalone directive lines (preserving code fences verbatim).
  const kept: string[] = [];
  let inFence = false;
  let fenceChar = "";
  let fenceLen = 0;

  for (const line of trimmedOuter) {
    const fenceMatch = /^ {0,3}(`{3,}|~{3,})/u.exec(line);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      if (!inFence) {
        inFence = true;
        fenceChar = marker[0];
        fenceLen = marker.length;
      } else if (marker[0] === fenceChar && marker.length >= fenceLen && line.trim() === marker) {
        inFence = false;
      }
      kept.push(line);
      continue;
    }

    if (inFence) {
      kept.push(line);
      continue;
    }

    const stripped = stripBoxFrame(line);
    if (stripped.trim() === "") {
      kept.push("");
      continue;
    }
    if (isBannerLine(stripped)) {
      if (kept.length > 0 && kept[kept.length - 1] !== "") {
        kept.push("");
      }
      continue;
    }
    if (isDirectiveLine(stripped)) {
      continue;
    }
    kept.push(stripped);
  }

  // Split into paragraphs and drop copyright/metadata-only paragraphs (while preserving fences).
  const paragraphs = splitParagraphsRespectingFences(kept);
  const descriptiveParagraphs = paragraphs.filter((para) => !isMetadataOnlyParagraph(para));
  if (descriptiveParagraphs.length === 0) {
    return undefined;
  }

  // Rejoin paragraphs with single blank lines and strip common leading indentation outside fences.
  const outLines: string[] = [];
  descriptiveParagraphs.forEach((para, idx) => {
    if (idx > 0) outLines.push("");
    outLines.push(...para);
  });

  const finalLines = trimBlankEdges(dedentPreservingFirstLineIfNeeded(outLines));
  if (finalLines.length === 0) {
    return undefined;
  }

  // Collapse runs of >1 blank line outside code fences.
  const collapsed: string[] = [];
  let blankRun = 0;
  inFence = false;
  for (const line of finalLines) {
    const fenceMatch = /^ {0,3}(`{3,}|~{3,})/u.exec(line);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      if (!inFence) {
        inFence = true;
        fenceChar = marker[0];
        fenceLen = marker.length;
      } else if (marker[0] === fenceChar && marker.length >= fenceLen && line.trim() === marker) {
        inFence = false;
      }
      blankRun = 0;
      collapsed.push(line);
      continue;
    }
    if (!inFence && line.trim() === "") {
      blankRun += 1;
      if (blankRun <= 1) collapsed.push("");
      continue;
    }
    blankRun = 0;
    collapsed.push(line);
  }

  const result = trimBlankEdges(collapsed).join("\n");
  return result.trim() === "" ? undefined : result;
}

/** Strips framing border characters such as `* text *` or `| text |` or `# text #` around a banner box line. */
function stripBoxFrame(line: string): string {
  const box = /^[ \t]*([*|#])[ \t]+(.+?)[ \t]+\1[ \t]*$/u.exec(line);
  if (box) {
    return box[2].trimEnd();
  }
  return line;
}

function splitParagraphsRespectingFences(lines: readonly string[]): string[][] {
  const paragraphs: string[][] = [];
  let current: string[] = [];
  let inFence = false;
  let fenceChar = "";
  let fenceLen = 0;

  for (const line of lines) {
    const fenceMatch = /^ {0,3}(`{3,}|~{3,})/u.exec(line);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      if (!inFence) {
        inFence = true;
        fenceChar = marker[0];
        fenceLen = marker.length;
      } else if (marker[0] === fenceChar && marker.length >= fenceLen && line.trim() === marker) {
        inFence = false;
      }
      current.push(line);
      continue;
    }
    if (!inFence && line.trim() === "") {
      if (current.length > 0) {
        paragraphs.push(current);
        current = [];
      }
      continue;
    }
    current.push(line);
  }
  if (current.length > 0) {
    paragraphs.push(current);
  }
  return paragraphs;
}

function isMetadataOnlyParagraph(lines: readonly string[]): boolean {
  const nonEmpty = lines.map((line) => line.trim()).filter((line) => line !== "");
  if (nonEmpty.length === 0) return true;
  if (nonEmpty.every((line) => COPYRIGHT_OR_META_LINE_PATTERN.test(line) || isDirectiveLine(line) || isBannerLine(line))) {
    return true;
  }
  const joined = nonEmpty.join(" ");
  if (FULL_LICENSE_BLOCK_PATTERN.test(joined) || AUTO_GENERATED_PATTERN.test(joined)) {
    return true;
  }
  return false;
}

function trimBlankEdges(lines: readonly string[]): string[] {
  let start = 0;
  let end = lines.length;
  while (start < end && lines[start].trim() === "") start += 1;
  while (end > start && lines[end - 1].trim() === "") end -= 1;
  return lines.slice(start, end);
}

/** Dedents lines using the minimum leading space count across all non-empty lines (or lines 1..N when line 0 had its leading spaces stripped). */
function dedentLines(lines: readonly string[]): string[] {
  let minIndent = Infinity;
  for (const line of lines) {
    if (line.trim() === "") continue;
    const match = /^[ \t]*/u.exec(line);
    const indent = match ? match[0].length : 0;
    if (indent < minIndent) minIndent = indent;
  }
  if (!Number.isFinite(minIndent) || minIndent === 0) {
    return lines.map((line) => (line.trim() === "" ? "" : line));
  }
  return lines.map((line) => (line.trim() === "" ? "" : line.slice(minIndent)));
}

/** PEP-257-style dedent: trims line 0 if needed, then dedents subsequent lines by their own common indent. */
function dedentPreservingFirstLineIfNeeded(lines: readonly string[]): string[] {
  if (lines.length === 0) return [];
  if (lines.length === 1) return [lines[0].trim()];
  const firstIndent = (/^[ \t]*/u.exec(lines[0])?.[0].length) ?? 0;
  let restMinIndent = Infinity;
  for (let i = 1; i < lines.length; i += 1) {
    if (lines[i].trim() === "") continue;
    const indent = (/^[ \t]*/u.exec(lines[i])?.[0].length) ?? 0;
    if (indent < restMinIndent) restMinIndent = indent;
  }
  if (firstIndent === 0 && Number.isFinite(restMinIndent) && restMinIndent > 0) {
    // Only strip restMinIndent if every subsequent non-empty line is uniformly indented (PEP 257 style).
    // Check that we don't accidentally strip intentional markdown list continuation indents when line 0 is a bullet.
    if (!/^[-*+]\s|^\d+[.)]\s/u.test(lines[0])) {
      return [
        lines[0].trimEnd(),
        ...lines.slice(1).map((line) => (line.trim() === "" ? "" : line.slice(restMinIndent)))
      ];
    }
  }
  return dedentLines(lines);
}

// ============================================================================
// Block & JSDoc comment unwrapping
// ============================================================================

const EXPLICIT_FILE_JSDOC_TAG_PATTERN = /^\s*@(?:module|file|fileoverview|packageDocumentation)\b/iu;

const EXPLICIT_FILE_DOXYGEN_TAG_PATTERN = /^\s*[@\\](?:file|fileoverview|packageDocumentation|brief)\b/iu;

/**
 * Unwraps a `/* ... *\/` or `/** ... *\/` or `/*! ... *\/` block comment into raw lines
 * (removing delimiters and leading `*` prefixes).
 */
function unwrapCBlockComment(raw: string): string[] {
  let inner = raw;
  if (inner.startsWith("/**") && inner.length >= 5) {
    inner = inner.slice(3, -2);
  } else if (inner.startsWith("/*!") && inner.length >= 5) {
    inner = inner.slice(3, -2);
  } else if (inner.startsWith("/*") && inner.length >= 4) {
    inner = inner.slice(2, -2);
  }

  const lines = inner.replace(/\r\n?/gu, "\n").split("\n");
  return lines.map((line, index) => {
    if (index === 0) {
      return line.replace(/^[ \t]+/u, "").replace(/[ \t]+$/u, "");
    }
    const stripped = line.replace(/^[ \t]*\*[ \t]?/u, "");
    return stripped.replace(/[ \t]+$/u, "");
  });
}

/**
 * Detects whether a JSDoc/Doxygen block contains an explicit file-level tag outside code fences.
 */
function hasExplicitTag(lines: readonly string[], pattern: RegExp): boolean {
  let inFence = false;
  for (const line of lines) {
    if (/^\s*(?:```|~~~)/u.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (!inFence && pattern.test(line)) {
      return true;
    }
  }
  return false;
}

/** Metadata JSDoc/Doxygen tags dropped at file level (together with their continuation lines). */
const DROPPED_FILE_TAG_PATTERN =
  /^\s*[@\\](?:author|copyright|license|version|since|deprecated|preserve|internal|public|private|beta|alpha|experimental|ts-[\w-]+|eslint[\w-]*|category|group|preferred)\b/iu;

/**
 * Cleans JSDoc/Doxygen tags out of file-level block comment lines, keeping
 * summary prose and `@remarks` paragraphs cleanly formatted as Markdown.
 */
function cleanFileDocTagLines(lines: readonly string[]): string[] {
  const out: string[] = [];
  let inFence = false;
  let skippingTagBlock = false;

  for (const line of lines) {
    if (/^\s*(?:```|~~~)/u.test(line)) {
      inFence = !inFence;
      if (!skippingTagBlock) out.push(line);
      continue;
    }
    if (inFence) {
      if (!skippingTagBlock) out.push(line);
      continue;
    }

    const trimmed = line.trim();

    // Standalone file-marker tags: drop line completely (or keep prose after @file when it's not just a filename).
    const fileTag = /^[@\\](?:file|module)\b(.*)$/iu.exec(trimmed);
    if (fileTag) {
      skippingTagBlock = false;
      const rest = fileTag[1].trim();
      // Drop bare `@module`, `@module some/name`, `@file`, or `@file detailPanel.ts`.
      if (rest !== "" && /\s/u.test(rest) && !/^\{[^}]+\}\s+\S+$/u.test(rest)) {
        out.push(rest);
      }
      continue;
    }

    if (/^[@\\]packageDocumentation\b/iu.test(trimmed)) {
      skippingTagBlock = false;
      continue;
    }

    // Tags whose body IS the file description prose.
    const proseTag = /^[@\\](?:fileoverview|description|summary|brief)\b\s*(.*)$/iu.exec(trimmed);
    if (proseTag) {
      skippingTagBlock = false;
      if (proseTag[1].trim() !== "") {
        out.push(proseTag[1].trim());
      }
      continue;
    }

    // `@remarks` introduces a new paragraph of prose.
    const remarksTag = /^[@\\]remarks\b\s*(.*)$/iu.exec(trimmed);
    if (remarksTag) {
      skippingTagBlock = false;
      if (out.length > 0 && out[out.length - 1] !== "") {
        out.push("");
      }
      if (remarksTag[1].trim() !== "") {
        out.push(remarksTag[1].trim());
      }
      continue;
    }

    // Metadata-only file tags (`@author`, `@copyright`, `@license`, `@version`, etc.) are dropped until the next tag or blank line.
    if (DROPPED_FILE_TAG_PATTERN.test(trimmed)) {
      skippingTagBlock = true;
      continue;
    }

    // Other block tags (`@see`, `@example`, `@param`, `@returns`, etc.) are not file overview prose; stop collecting that tag block.
    // Match only plain alphabetic JSDoc tags (followed by space or EOL) so npm scopes like `@live-documentation/engine` stay intact.
    if (/^@[a-zA-Z]+(?:\s|$)/u.test(trimmed) && !/^@(?:import|media|keyframes|layer|charset|namespace|page|model|using|inject)\b/u.test(trimmed)) {
      skippingTagBlock = true;
      continue;
    }

    if (skippingTagBlock) {
      if (trimmed === "") {
        skippingTagBlock = false;
      }
      continue;
    }

    out.push(line);
  }

  return out;
}

// ============================================================================
// TypeScript / JavaScript extraction
// ============================================================================

interface CommentRun {
  kind: "jsdoc" | "block" | "line";
  start: number;
  end: number;
  hasExplicitFileTag: boolean;
  isDirectiveOnly: boolean;
  prose: string | undefined;
}

function isDirectivePrologue(stmt: ts.Statement): boolean {
  return ts.isExpressionStatement(stmt) && ts.isStringLiteral(stmt.expression);
}

/**
 * True when a top-level statement is a declaration that owns a directly
 * adjacent leading comment (as opposed to a file-level import/re-export/prologue).
 */
function isTsDeclarationStatement(stmt: ts.Statement | undefined): boolean {
  if (!stmt) return false;
  if (
    ts.isImportDeclaration(stmt) ||
    ts.isImportEqualsDeclaration(stmt) ||
    ts.isExportDeclaration(stmt) ||
    isDirectivePrologue(stmt)
  ) {
    return false;
  }
  return (
    ts.isClassDeclaration(stmt) ||
    ts.isInterfaceDeclaration(stmt) ||
    ts.isFunctionDeclaration(stmt) ||
    ts.isTypeAliasDeclaration(stmt) ||
    ts.isEnumDeclaration(stmt) ||
    ts.isVariableStatement(stmt) ||
    ts.isModuleDeclaration(stmt) ||
    ts.isExportAssignment(stmt)
  );
}

function extractTsLeadingBeforeStatement(
  fullText: string,
  sourceFile: ts.SourceFile,
  firstStmt: ts.Statement | undefined,
  startPos: number,
  afterPreviousToken = false
): string | undefined {
  // TypeScript's `getLeadingCommentRanges(text, pos)` skips through the next newline whenever `pos > 0`
  // (treating `pos` as the end of a previous token). When `startPos` sits at column 0 after a BOM or
  // shebang (`afterPreviousToken === false`), slice from `startPos` so line 2 comments are never skipped.
  const rawRanges =
    startPos === 0 || afterPreviousToken
      ? ts.getLeadingCommentRanges(fullText, startPos)
      : ts.getLeadingCommentRanges(fullText.slice(startPos), 0)?.map((r) => ({
          ...r,
          pos: r.pos + startPos,
          end: r.end + startPos
        }));
  if (!rawRanges || rawRanges.length === 0) {
    return undefined;
  }

  const scanEnd = firstStmt ? firstStmt.getStart(sourceFile) : sourceFile.endOfFileToken.getStart(sourceFile);
  const leading = rawRanges.filter((r) => r.end <= scanEnd);
  if (leading.length === 0) {
    return undefined;
  }

  // Group consecutive `//` comments with no blank line between them into one run; each `/* ... */` block is its own run.
  const runs: CommentRun[] = [];
  let idx = 0;
  while (idx < leading.length) {
    const range = leading[idx];
    if (range.kind === ts.SyntaxKind.MultiLineCommentTrivia) {
      const raw = fullText.slice(range.pos, range.end);
      const isJsDoc = raw.startsWith("/**") && !/^\/\*{3,}\/$/u.test(raw);
      const unwrapped = unwrapCBlockComment(raw);
      const explicit = hasExplicitTag(unwrapped, EXPLICIT_FILE_JSDOC_TAG_PATTERN);
      const directiveOnly = unwrapped.every((line) => line.trim() === "" || isDirectiveLine(line) || isBannerLine(line));
      const cleaned = isJsDoc || explicit ? cleanFileDocTagLines(unwrapped) : unwrapped;
      runs.push({
        kind: isJsDoc ? "jsdoc" : "block",
        start: range.pos,
        end: range.end,
        hasExplicitFileTag: explicit,
        isDirectiveOnly: directiveOnly,
        prose: finalizeProse(cleaned)
      });
      idx += 1;
    } else {
      const groupStart = range.pos;
      let groupEnd = range.end;
      const lines: string[] = [];
      let allDirectives = true;

      while (idx < leading.length && leading[idx].kind === ts.SyntaxKind.SingleLineCommentTrivia) {
        const cur = leading[idx];
        if (idx > 0 && leading[idx - 1].kind === ts.SyntaxKind.SingleLineCommentTrivia && lines.length > 0) {
          if (hasBlankLineBetween(fullText.slice(groupEnd, cur.pos))) {
            break;
          }
        }
        const rawLine = fullText.slice(cur.pos, cur.end);
        // Strip triple-slash reference directives and regular `//` prefix.
        const body = rawLine.startsWith("///") ? rawLine.slice(3).replace(/^ /u, "") : rawLine.slice(2).replace(/^ /u, "");
        if (body.trim() !== "" && !isDirectiveLine(body) && !isBannerLine(body)) {
          allDirectives = false;
        }
        lines.push(body);
        groupEnd = cur.end;
        idx += 1;
      }

      runs.push({
        kind: "line",
        start: groupStart,
        end: groupEnd,
        hasExplicitFileTag: false,
        isDirectiveOnly: allDirectives,
        prose: finalizeProse(lines)
      });
    }
  }

  return selectFileDescriptionFromRuns(runs, fullText, scanEnd, isTsDeclarationStatement(firstStmt));
}

/**
 * Selects the file-level description from leading comment runs, excluding any
 * run directly attached to a top-level declaration (unless explicitly marked
 * with a file-level tag).
 */
function selectFileDescriptionFromRuns(
  runs: readonly CommentRun[],
  fullText: string,
  firstCodePos: number,
  firstIsDeclaration: boolean
): string | undefined {
  if (runs.length === 0) return undefined;

  const excluded = new Set<number>();
  if (firstIsDeclaration) {
    let anchorPos = firstCodePos;
    for (let i = runs.length - 1; i >= 0; i -= 1) {
      const run = runs[i];
      const gap = fullText.slice(run.end, anchorPos);
      if (hasBlankLineBetween(gap)) {
        break;
      }
      if (run.isDirectiveOnly) {
        // Directive sitting directly on a declaration does not shield an adjacent doc comment above it.
        anchorPos = run.start;
        continue;
      }
      if (!run.hasExplicitFileTag) {
        excluded.add(i);
      }
      break;
    }
  }

  const candidates = runs.filter((run, index) => !excluded.has(index) && !run.isDirectiveOnly && run.prose !== undefined);
  if (candidates.length === 0) return undefined;

  // Priority: explicit file-level doc tag > JSDoc block > first non-boilerplate block/line run.
  const explicit = candidates.find((run) => run.hasExplicitFileTag);
  if (explicit) return explicit.prose;

  const jsdoc = candidates.find((run) => run.kind === "jsdoc");
  if (jsdoc) return jsdoc.prose;

  return candidates[0].prose;
}

// ============================================================================
// Python extraction
// ============================================================================

const PYTHON_DECL_PATTERN = /^(?:async\s+def\b|def\b|class\b|@)/u;

/**
 * reStructuredText, in which much of Python is described, underlines its titles, and the wave under one would open a code block
 * in Markdown. The rule goes, and a title that is nothing but the module's own name goes with it where more is said.
 */
function withoutUnderlines(lines: readonly string[]): string[] {
  const kept: string[] = [];
  lines.forEach((line, at) => {
    const title = kept.at(-1)?.trim() ?? "";
    if (!title || !/^\s*([=\-~^"'*+#])\1{2,}\s*$/u.test(line) || line.trim().length < title.length) { kept.push(line); return; }
    if (!/\s/u.test(title) && lines.slice(at + 1).some((later) => later.trim() !== "")) kept.pop();
  });
  return kept;
}

function extractPythonFileDescription(content: string): string | undefined {
  const posAfterShebang = skipBomAndShebang(content);
  let pos = posAfterShebang;

  interface HashRun {
    start: number;
    end: number;
    isDirectiveOnly: boolean;
    prose: string | undefined;
  }

  const hashRuns: HashRun[] = [];

  // Scan leading blank lines and `#` comment runs until the first non-comment token.
  while (pos < content.length) {
    // Skip whitespace and newlines.
    while (pos < content.length && /[ \t\r\n]/u.test(content[pos])) {
      pos += 1;
    }
    if (pos >= content.length) break;

    if (content[pos] === "#") {
      const runStart = pos;
      let runEnd = pos;
      const lines: string[] = [];
      let allDirectives = true;

      while (pos < content.length) {
        const lineEnd = findLineEnd(content, pos);
        const lineText = content.slice(pos, lineEnd);
        const body = lineText.slice(1).replace(/^ /u, "");
        if (body.trim() !== "" && !isDirectiveLine(body) && !isBannerLine(body)) {
          allDirectives = false;
        }
        lines.push(body);
        runEnd = lineEnd;
        pos = skipSingleLineEnding(content, lineEnd);

        // Continue the same `#` run if the next line starts with optional horizontal space + `#`.
        const nextHoriz = skipHorizontalSpace(content, pos);
        if (nextHoriz < content.length && content[nextHoriz] === "#") {
          pos = nextHoriz;
          continue;
        }
        break;
      }

      hashRuns.push({
        start: runStart,
        end: runEnd,
        isDirectiveOnly: allDirectives,
        prose: finalizeProse(lines)
      });
      continue;
    }

    break;
  }

  // 1. Check if the first statement is a Python module docstring (string literal).
  const docstring = tryReadPythonModuleDocstring(content, pos);
  if (docstring !== undefined) {
    const cleaned = finalizeProse(withoutUnderlines(docstring.replace(/\r\n?/gu, "\n").split("\n")));
    if (cleaned !== undefined) {
      return cleaned;
    }
  }

  // 2. Otherwise fall back to leading `#` comment run(s), excluding any directly attached to def/class/decorator.
  if (hashRuns.length === 0) return undefined;
  const firstCodeLine = content.slice(pos, findLineEnd(content, pos)).trim();
  const isDecl = PYTHON_DECL_PATTERN.test(firstCodeLine);

  const runs: CommentRun[] = hashRuns.map((run) => ({
    kind: "line",
    start: run.start,
    end: run.end,
    hasExplicitFileTag: false,
    isDirectiveOnly: run.isDirectiveOnly,
    prose: run.prose
  }));
  return selectFileDescriptionFromRuns(runs, content, pos, isDecl);
}

/**
 * Reads a standalone Python string literal at `pos` (`"""..."""`, `'''...'''`,
 * `"..."`, or `'...'`, with optional `r`/`u` prefix) when it stands alone as a
 * module docstring statement.
 */
function tryReadPythonModuleDocstring(content: string, pos: number): string | undefined {
  let cursor = pos;
  let isRaw = false;
  // Accept optional r/R/u/U prefix (reject f/b prefixes).
  while (cursor < content.length && /[rRuU]/u.test(content[cursor])) {
    if (content[cursor] === "r" || content[cursor] === "R") isRaw = true;
    cursor += 1;
    if (cursor - pos > 2) return undefined;
  }

  const quote = content[cursor];
  if (quote !== "\"" && quote !== "'") return undefined;

  const isTriple = content.startsWith(quote.repeat(3), cursor);
  const delimLen = isTriple ? 3 : 1;
  const bodyStart = cursor + delimLen;
  let i = bodyStart;

  while (i < content.length) {
    if (content[i] === "\\") {
      i += 2;
      continue;
    }
    if (!isTriple && (content[i] === "\n" || content[i] === "\r")) {
      return undefined;
    }
    if (isTriple ? content.startsWith(quote.repeat(3), i) : content[i] === quote) {
      const afterClose = i + delimLen;
      // Ensure this string literal is a standalone statement (not `"a" + "b"` or `x = ...`).
      const restOfLine = content.slice(afterClose, findLineEnd(content, afterClose)).trim();
      if (restOfLine !== "" && !restOfLine.startsWith("#") && restOfLine !== ";") {
        return undefined;
      }
      const rawBody = content.slice(bodyStart, i);
      return isRaw ? rawBody : unescapePythonString(rawBody);
    }
    i += 1;
  }

  return undefined;
}

function unescapePythonString(raw: string): string {
  return raw.replace(/\\(\r?\n|[\\'"nrt])/gu, (_match, seq: string) => {
    if (seq === "\n" || seq === "\r\n") return "";
    if (seq === "n") return "\n";
    if (seq === "r") return "\r";
    if (seq === "t") return "\t";
    return seq;
  });
}

// ============================================================================
// PowerShell extraction
// ============================================================================

const POWERSHELL_FUNC_OR_CLASS_PATTERN = /^(?:(?:global:|script:|local:|private:)?(?:function|filter|workflow)|class)\b/iu;
const POWERSHELL_HELP_DIRECTIVE_PATTERN = /^\s*\.(SYNOPSIS|DESCRIPTION|PARAMETER|EXAMPLE|INPUTS|OUTPUTS|NOTES|LINK|COMPONENT|ROLE|FUNCTIONALITY|FORWARDHELPTARGETNAME|FORWARDHELPCATEGORY|REMOTEHELPRUNSPACE|EXTERNALHELP)\b/iu;

function extractPowerShellFileDescription(content: string): string | undefined {
  let pos = skipBomAndShebang(content);

  interface PsRun {
    start: number;
    end: number;
    isHelp: boolean;
    isDirectiveOnly: boolean;
    prose: string | undefined;
  }

  const runs: PsRun[] = [];

  while (pos < content.length) {
    while (pos < content.length && /[ \t\r\n]/u.test(content[pos])) {
      pos += 1;
    }
    if (pos >= content.length) break;

    if (content.startsWith("<#", pos)) {
      const close = content.indexOf("#>", pos + 2);
      if (close === -1) break;
      const runStart = pos;
      const runEnd = close + 2;
      const rawLines = content.slice(pos + 2, close).replace(/\r\n?/gu, "\n").split("\n");
      const isHelp = rawLines.some((line) => POWERSHELL_HELP_DIRECTIVE_PATTERN.test(line));
      const formatted = isHelp ? formatPowerShellHelp(rawLines) : finalizeProse(rawLines);
      const directiveOnly = !isHelp && rawLines.every((line) => line.trim() === "" || isDirectiveLine(line) || isBannerLine(line));
      runs.push({ start: runStart, end: runEnd, isHelp, isDirectiveOnly: directiveOnly, prose: formatted });
      pos = runEnd;
      continue;
    }

    if (content[pos] === "#") {
      const runStart = pos;
      let runEnd = pos;
      const lines: string[] = [];
      let allDirectives = true;

      while (pos < content.length) {
        const lineEnd = findLineEnd(content, pos);
        const lineText = content.slice(pos, lineEnd);
        const body = lineText.slice(1).replace(/^ /u, "");
        if (body.trim() !== "" && !isDirectiveLine(body) && !isBannerLine(body)) {
          allDirectives = false;
        }
        lines.push(body);
        runEnd = lineEnd;
        pos = skipSingleLineEnding(content, lineEnd);

        const nextHoriz = skipHorizontalSpace(content, pos);
        if (nextHoriz < content.length && content[nextHoriz] === "#") {
          pos = nextHoriz;
          continue;
        }
        break;
      }

      const isHelp = lines.some((line) => POWERSHELL_HELP_DIRECTIVE_PATTERN.test(line));
      const formatted = isHelp ? formatPowerShellHelp(lines) : finalizeProse(lines);
      runs.push({
        start: runStart,
        end: runEnd,
        isHelp,
        isDirectiveOnly: !isHelp && allDirectives,
        prose: formatted
      });
      continue;
    }

    // Stop at first code token (so comment-based help inside a function body is never touched).
    break;
  }

  if (runs.length === 0) return undefined;

  const firstCodeLine = content.slice(pos, findLineEnd(content, pos)).trim();
  const isFuncOrClass = POWERSHELL_FUNC_OR_CLASS_PATTERN.test(firstCodeLine);

  const excluded = new Set<number>();
  if (isFuncOrClass) {
    let anchorPos = pos;
    for (let i = runs.length - 1; i >= 0; i -= 1) {
      const run = runs[i];
      const gap = content.slice(run.end, anchorPos);
      const blankLines = countBlankLinesBetween(gap);
      if (run.isDirectiveOnly && blankLines === 0) {
        anchorPos = run.start;
        continue;
      }
      // PowerShell comment-based help separated by <= 1 blank line from a function belongs to that function.
      // Plain comment prose separated by 0 blank lines from a function/class belongs to that declaration.
      if (run.isHelp ? blankLines <= 1 : blankLines === 0) {
        excluded.add(i);
      }
      break;
    }
  }

  const candidates = runs.filter((run, index) => !excluded.has(index) && !run.isDirectiveOnly && run.prose !== undefined);
  if (candidates.length === 0) return undefined;

  const helpRun = candidates.find((run) => run.isHelp);
  return helpRun ? helpRun.prose : candidates[0].prose;
}

function formatPowerShellHelp(lines: readonly string[]): string | undefined {
  let currentSection: string | undefined;
  const sections = new Map<string, string[]>();

  for (const line of lines) {
    const directive = POWERSHELL_HELP_DIRECTIVE_PATTERN.exec(line);
    if (directive) {
      currentSection = directive[1].toUpperCase();
      if (!sections.has(currentSection)) {
        sections.set(currentSection, []);
      }
      continue;
    }
    if (currentSection !== undefined) {
      sections.get(currentSection)!.push(line);
    }
  }

  const parts: string[] = [];
  for (const key of ["SYNOPSIS", "DESCRIPTION"] as const) {
    const raw = sections.get(key);
    if (!raw) continue;
    const cleaned = finalizeProse(raw);
    if (cleaned) parts.push(cleaned);
  }

  return parts.length > 0 ? parts.join("\n\n") : undefined;
}

// ============================================================================
// Rust extraction
// ============================================================================

function extractRustFileDescription(content: string): string | undefined {
  let pos = skipBomAndShebang(content, true);

  const innerDocBlocks: string[] = [];
  const plainRuns: CommentRun[] = [];
  let sawInnerAttr = false;

  while (pos < content.length) {
    while (pos < content.length && /[ \t\r\n]/u.test(content[pos])) {
      pos += 1;
    }
    if (pos >= content.length) break;

    // Inner attribute `#![...]` may appear between or before inner doc comments.
    if (content.startsWith("#![", pos)) {
      const endAttr = skipBalancedBrackets(content, pos + 2);
      if (endAttr === -1) break;
      sawInnerAttr = true;
      pos = endAttr;
      continue;
    }

    // Block comments: `/*! ... */` (inner doc), `/** ... */` (outer doc - never file), `/* ... */` (plain).
    if (content.startsWith("/*", pos)) {
      const endBlock = skipRustNestedBlockComment(content, pos);
      if (endBlock === -1) break;
      const raw = content.slice(pos, endBlock);
      const isInner = raw.startsWith("/*!") && !/^\/\*!?\*\/$/u.test(raw);
      const isOuter = raw.startsWith("/**") && !/^\/\*{3,}\/$/u.test(raw);

      if (isInner) {
        const cleaned = finalizeProse(unwrapCBlockComment(raw));
        if (cleaned) innerDocBlocks.push(cleaned);
      } else if (!isOuter && !sawInnerAttr) {
        const unwrapped = unwrapCBlockComment(raw);
        const directiveOnly = unwrapped.every((line) => line.trim() === "" || isDirectiveLine(line) || isBannerLine(line));
        plainRuns.push({
          kind: "block",
          start: pos,
          end: endBlock,
          hasExplicitFileTag: false,
          isDirectiveOnly: directiveOnly,
          prose: finalizeProse(unwrapped)
        });
      } else if (isOuter) {
        // Outer doc comment belongs to the first item — stop scanning plain comments.
        pos = endBlock;
        break;
      }

      pos = endBlock;
      continue;
    }

    // Line comments: `//!` (inner doc), `///` (outer doc - never file), `//` (plain).
    if (content.startsWith("//", pos)) {
      const isInner = content.startsWith("//!", pos);
      const isOuter = content.startsWith("///", pos) && content[pos + 3] !== "/";

      if (isOuter) {
        // Outer doc comment belongs to the following item, never the file.
        break;
      }

      const runStart = pos;
      let runEnd = pos;
      const lines: string[] = [];
      let allDirectives = true;

      while (pos < content.length) {
        const lineEnd = findLineEnd(content, pos);
        const lineText = content.slice(pos, lineEnd);
        const body = isInner ? lineText.slice(3).replace(/^ /u, "") : lineText.slice(2).replace(/^ /u, "");
        if (body.trim() !== "" && !isDirectiveLine(body) && !isBannerLine(body)) {
          allDirectives = false;
        }
        lines.push(body);
        runEnd = lineEnd;
        pos = skipSingleLineEnding(content, lineEnd);

        const nextHoriz = skipHorizontalSpace(content, pos);
        if (nextHoriz >= content.length) break;
        if (isInner && content.startsWith("//!", nextHoriz)) {
          pos = nextHoriz;
          continue;
        }
        if (!isInner && content.startsWith("//", nextHoriz) && !content.startsWith("//!", nextHoriz) && !(content.startsWith("///", nextHoriz) && content[nextHoriz + 3] !== "/")) {
          pos = nextHoriz;
          continue;
        }
        break;
      }

      if (isInner) {
        const cleaned = finalizeProse(lines);
        if (cleaned) innerDocBlocks.push(cleaned);
      } else if (!sawInnerAttr) {
        plainRuns.push({
          kind: "line",
          start: runStart,
          end: runEnd,
          hasExplicitFileTag: false,
          isDirectiveOnly: allDirectives,
          prose: finalizeProse(lines)
        });
      }
      continue;
    }

    break;
  }

  // Inner doc comments (`//!` and `/*! ... */`) always belong to the file and win over plain comments.
  if (innerDocBlocks.length > 0) {
    return innerDocBlocks.join("\n\n");
  }

  // Otherwise accept unattached plain leading comments separated by a blank line from the first item.
  const firstCodeLine = content.slice(pos, findLineEnd(content, pos)).trim();
  const isFirstItem = firstCodeLine !== "" && !/^(?:use\b|extern\s+crate\b)/u.test(firstCodeLine);
  return selectFileDescriptionFromRuns(plainRuns, content, pos, isFirstItem);
}

function skipBalancedBrackets(content: string, openPos: number): number {
  let depth = 0;
  let i = openPos;
  while (i < content.length) {
    if (content[i] === "[") depth += 1;
    else if (content[i] === "]") {
      depth -= 1;
      if (depth === 0) return i + 1;
    } else if (content[i] === "\"") {
      i += 1;
      while (i < content.length && content[i] !== "\"") {
        if (content[i] === "\\") i += 1;
        i += 1;
      }
    }
    i += 1;
  }
  return -1;
}

function skipRustNestedBlockComment(content: string, startPos: number): number {
  let depth = 0;
  let i = startPos;
  while (i < content.length - 1) {
    if (content[i] === "/" && content[i + 1] === "*") {
      depth += 1;
      i += 2;
      continue;
    }
    if (content[i] === "*" && content[i + 1] === "/") {
      depth -= 1;
      i += 2;
      if (depth === 0) return i;
      continue;
    }
    i += 1;
  }
  return -1;
}

// ============================================================================
// Go extraction
// ============================================================================

function extractGoFileDescription(content: string): string | undefined {
  const { runs, stopPos } = scanCStyleLeadingRuns(content, skipBom(content), false);
  if (runs.length === 0) return undefined;

  const firstCodeLine = content.slice(stopPos, findLineEnd(content, stopPos)).trim();
  if (!/^package\s+\w+/u.test(firstCodeLine)) {
    return undefined;
  }

  // In Go, the package comment immediately precedes `package <name>` (or sits separated above it after skipping directives/license headers).
  const candidates = runs.filter((run) => !run.isDirectiveOnly && run.prose !== undefined);
  if (candidates.length === 0) return undefined;

  // Prefer the comment run closest to `package` (Go's canonical package doc comment) if multiple non-license runs exist.
  return candidates[candidates.length - 1].prose;
}

// ============================================================================
// C#, Java, C, C++, CSS extraction
// ============================================================================

const PREAMBLE_LINE_BY_FAMILY: Record<"csharp" | "java" | "c" | "css", RegExp> = {
  csharp: /^(?:(?:global\s+)?using\b|extern\s+alias\b|namespace\b|\[assembly:|#\s*(?:nullable|pragma\s+(?:warning|checksum))\b|#:)/u,
  java: /^(?:package\b|import\b)/u,
  c: /^(?:#\s*(?:include|pragma|ifndef|ifdef|if|define)\b|import\b|module\b)/u,
  css: /^@(?:charset|import|layer|namespace)\b/iu
};

/**
 * Pure file-header directives that may appear before a file's top-level comment
 * (skipped only while no descriptive prose run has been collected yet, so a comment
 * placed *above* `#pragma once` or `#nullable enable` still treats that directive as
 * a file-level preamble boundary).
 */
const LEADING_FILE_DIRECTIVE_BY_FAMILY: Partial<Record<"csharp" | "java" | "c" | "css", RegExp>> = {
  csharp: /^(?:#:[a-zA-Z][\w-]*\b|#\s*nullable\s+(?:enable|disable|restore)\b|#\s*pragma\s+(?:warning|checksum)\b)/iu,
  c: /^#\s*pragma\s+once\b/iu
};

function extractCStyleFileDescription(content: string, family: "csharp" | "java" | "c" | "css"): string | undefined {
  const startPos = family === "csharp" || family === "java" ? skipBomAndShebang(content) : skipBom(content);
  const { runs, stopPos } = scanCStyleLeadingRuns(
    content,
    startPos,
    family === "csharp",
    LEADING_FILE_DIRECTIVE_BY_FAMILY[family]
  );
  if (runs.length === 0) return undefined;

  const firstCodeLine = content.slice(stopPos, findLineEnd(content, stopPos)).trim();
  const isPreamble = firstCodeLine === "" || PREAMBLE_LINE_BY_FAMILY[family].test(firstCodeLine);

  // In C#, triple-slash XML doc comments (`///`) are always attached to declarations, never file descriptions.
  const filteredRuns = family === "csharp" ? runs.filter((run) => !run.isXmlDoc) : runs;

  return selectFileDescriptionFromRuns(filteredRuns, content, stopPos, !isPreamble);
}

interface ScannedCStyleRun extends CommentRun {
  isXmlDoc?: boolean;
}

function scanCStyleLeadingRuns(
  content: string,
  startPos: number,
  trackXmlDoc: boolean,
  leadingDirectivePattern?: RegExp
): { runs: ScannedCStyleRun[]; stopPos: number } {
  let pos = startPos;
  const runs: ScannedCStyleRun[] = [];

  while (pos < content.length) {
    while (pos < content.length && /[ \t\r\n]/u.test(content[pos])) {
      pos += 1;
    }
    if (pos >= content.length) break;

    if (content.startsWith("/*", pos)) {
      const close = content.indexOf("*/", pos + 2);
      if (close === -1) break;
      const runEnd = close + 2;
      const raw = content.slice(pos, runEnd);
      const isDocBlock = (raw.startsWith("/**") || raw.startsWith("/*!")) && !/^\/\*{3,}\/$/u.test(raw);
      const unwrapped = unwrapCBlockComment(raw);
      const explicit = hasExplicitTag(unwrapped, EXPLICIT_FILE_DOXYGEN_TAG_PATTERN);
      const directiveOnly = unwrapped.every((line) => line.trim() === "" || isDirectiveLine(line) || isBannerLine(line));
      const cleaned = isDocBlock || explicit ? cleanFileDocTagLines(unwrapped) : unwrapped;
      runs.push({
        kind: isDocBlock ? "jsdoc" : "block",
        start: pos,
        end: runEnd,
        hasExplicitFileTag: explicit,
        isDirectiveOnly: directiveOnly,
        prose: finalizeProse(cleaned)
      });
      pos = runEnd;
      continue;
    }

    if (content.startsWith("//", pos)) {
      const runStart = pos;
      let runEnd = pos;
      const lines: string[] = [];
      let allDirectives = true;
      const startLineEnd = findLineEnd(content, pos);
      const startLineText = content.slice(pos, startLineEnd);
      const runIsXmlDoc = trackXmlDoc && startLineText.startsWith("///") && startLineText[3] !== "/";

      while (pos < content.length) {
        const lineEnd = findLineEnd(content, pos);
        const lineText = content.slice(pos, lineEnd);
        const isTriple = lineText.startsWith("///") && lineText[3] !== "/";
        const body = isTriple ? lineText.slice(3).replace(/^ /u, "") : lineText.slice(2).replace(/^ /u, "");
        if (body.trim() !== "" && !isDirectiveLine(body) && !isBannerLine(body)) {
          allDirectives = false;
        }
        lines.push(body);
        runEnd = lineEnd;
        pos = skipSingleLineEnding(content, lineEnd);

        const nextHoriz = skipHorizontalSpace(content, pos);
        if (nextHoriz < content.length && content.startsWith("//", nextHoriz)) {
          if (trackXmlDoc) {
            const nextIsTriple = content.startsWith("///", nextHoriz) && content[nextHoriz + 3] !== "/";
            if (nextIsTriple !== runIsXmlDoc) {
              break;
            }
          }
          pos = nextHoriz;
          continue;
        }
        break;
      }

      runs.push({
        kind: "line",
        start: runStart,
        end: runEnd,
        hasExplicitFileTag: false,
        isDirectiveOnly: allDirectives,
        prose: finalizeProse(lines),
        isXmlDoc: runIsXmlDoc
      });
      continue;
    }

    if (
      leadingDirectivePattern !== undefined &&
      runs.every((run) => run.isDirectiveOnly || run.prose === undefined)
    ) {
      const lineEnd = findLineEnd(content, pos);
      const restLine = content.slice(pos, lineEnd);
      if (leadingDirectivePattern.test(restLine)) {
        pos = skipSingleLineEnding(content, lineEnd);
        continue;
      }
    }

    break;
  }

  return { runs, stopPos: pos };
}

// ============================================================================
// SQL extraction
// ============================================================================

function extractSqlFileDescription(content: string): string | undefined {
  let pos = skipBom(content);
  const runs: CommentRun[] = [];

  while (pos < content.length) {
    while (pos < content.length && /[ \t\r\n]/u.test(content[pos])) {
      pos += 1;
    }
    if (pos >= content.length) break;

    if (content.startsWith("/*", pos)) {
      const close = content.indexOf("*/", pos + 2);
      if (close === -1) break;
      const runEnd = close + 2;
      const unwrapped = unwrapCBlockComment(content.slice(pos, runEnd));
      const directiveOnly = unwrapped.every((line) => line.trim() === "" || isDirectiveLine(line) || isBannerLine(line));
      runs.push({
        kind: "block",
        start: pos,
        end: runEnd,
        hasExplicitFileTag: false,
        isDirectiveOnly: directiveOnly,
        prose: finalizeProse(unwrapped)
      });
      pos = runEnd;
      continue;
    }

    if (content.startsWith("--", pos)) {
      const runStart = pos;
      let runEnd = pos;
      const lines: string[] = [];
      let allDirectives = true;

      while (pos < content.length) {
        const lineEnd = findLineEnd(content, pos);
        const lineText = content.slice(pos, lineEnd);
        const body = lineText.replace(/^--+[ \t]?/u, "");
        if (body.trim() !== "" && !isDirectiveLine(body) && !isBannerLine(body)) {
          allDirectives = false;
        }
        lines.push(body);
        runEnd = lineEnd;
        pos = skipSingleLineEnding(content, lineEnd);

        const nextHoriz = skipHorizontalSpace(content, pos);
        if (nextHoriz < content.length && content.startsWith("--", nextHoriz)) {
          pos = nextHoriz;
          continue;
        }
        break;
      }

      runs.push({
        kind: "line",
        start: runStart,
        end: runEnd,
        hasExplicitFileTag: false,
        isDirectiveOnly: allDirectives,
        prose: finalizeProse(lines)
      });
      continue;
    }

    break;
  }

  // Leading SQL header comments before the first SQL statement belong to the script.
  const candidates = runs.filter((run) => !run.isDirectiveOnly && run.prose !== undefined);
  return candidates.length > 0 ? candidates[0].prose : undefined;
}

// ============================================================================
// Ruby extraction
// ============================================================================

const RUBY_DECL_PATTERN = /^(?:class\b|module\b|def\b)/u;

function extractRubyFileDescription(content: string): string | undefined {
  let pos = skipBomAndShebang(content);
  const runs: CommentRun[] = [];

  while (pos < content.length) {
    while (pos < content.length && /[ \t\r\n]/u.test(content[pos])) {
      pos += 1;
    }
    if (pos >= content.length) break;

    if (content.startsWith("=begin", pos) && (pos === 0 || content[pos - 1] === "\n" || content[pos - 1] === "\r")) {
      const bodyStart = skipSingleLineEnding(content, findLineEnd(content, pos));
      const endMatch = /^=end\b/mu.exec(content.slice(bodyStart));
      if (!endMatch) break;
      const endPos = findLineEnd(content, bodyStart + endMatch.index);
      const rawLines = content.slice(bodyStart, bodyStart + endMatch.index).replace(/\r\n?/gu, "\n").split("\n");
      const directiveOnly = rawLines.every((line) => line.trim() === "" || isDirectiveLine(line) || isBannerLine(line));
      runs.push({
        kind: "block",
        start: pos,
        end: endPos,
        hasExplicitFileTag: false,
        isDirectiveOnly: directiveOnly,
        prose: finalizeProse(rawLines)
      });
      pos = skipSingleLineEnding(content, endPos);
      continue;
    }

    if (content[pos] === "#") {
      const runStart = pos;
      let runEnd = pos;
      const lines: string[] = [];
      let allDirectives = true;

      while (pos < content.length) {
        const lineEnd = findLineEnd(content, pos);
        const lineText = content.slice(pos, lineEnd);
        const body = lineText.slice(1).replace(/^ /u, "");
        if (body.trim() !== "" && !isDirectiveLine(body) && !isBannerLine(body)) {
          allDirectives = false;
        }
        lines.push(body);
        runEnd = lineEnd;
        pos = skipSingleLineEnding(content, lineEnd);

        const nextHoriz = skipHorizontalSpace(content, pos);
        if (nextHoriz < content.length && content[nextHoriz] === "#") {
          pos = nextHoriz;
          continue;
        }
        break;
      }

      runs.push({
        kind: "line",
        start: runStart,
        end: runEnd,
        hasExplicitFileTag: false,
        isDirectiveOnly: allDirectives,
        prose: finalizeProse(lines)
      });
      continue;
    }

    break;
  }

  const firstCodeLine = content.slice(pos, findLineEnd(content, pos)).trim();
  const isDecl = RUBY_DECL_PATTERN.test(firstCodeLine);
  return selectFileDescriptionFromRuns(runs, content, pos, isDecl);
}

// ============================================================================
// HTML / XML / ASP.NET / Config extraction
// ============================================================================

const RAZOR_DIRECTIVE_LINE_PATTERN = /^@(?:page|model|using|namespace|inject|addTagHelper|removeTagHelper|tagHelperPrefix|layout|inherits|implements|attribute|rendermode)\b/iu;

function extractMarkupFileDescription(content: string): string | undefined {
  let pos = skipBom(content);
  const runs: CommentRun[] = [];

  while (pos < content.length) {
    while (pos < content.length && /[ \t\r\n]/u.test(content[pos])) {
      pos += 1;
    }
    if (pos >= content.length) break;

    // Skip XML declarations `<?xml ... ?>` and processing instructions.
    if (content.startsWith("<?", pos)) {
      const close = content.indexOf("?>", pos + 2);
      if (close === -1) break;
      pos = close + 2;
      continue;
    }

    // Skip `<!DOCTYPE ...>`.
    if (/^<!DOCTYPE\b/iu.test(content.slice(pos, pos + 16))) {
      const close = content.indexOf(">", pos + 9);
      if (close === -1) break;
      pos = close + 1;
      continue;
    }

    // Skip ASP.NET directives `<%@ ... %>`.
    if (content.startsWith("<%@", pos)) {
      const close = content.indexOf("%>", pos + 3);
      if (close === -1) break;
      pos = close + 2;
      continue;
    }

    // Skip ASP.NET server comment `<%-- ... --%>`.
    if (content.startsWith("<%--", pos)) {
      const close = content.indexOf("--%>", pos + 4);
      if (close === -1) break;
      const rawLines = content.slice(pos + 4, close).replace(/\r\n?/gu, "\n").split("\n");
      const directiveOnly = rawLines.every((line) => line.trim() === "" || isDirectiveLine(line) || isBannerLine(line));
      runs.push({
        kind: "block",
        start: pos,
        end: close + 4,
        hasExplicitFileTag: false,
        isDirectiveOnly: directiveOnly,
        prose: finalizeProse(rawLines)
      });
      pos = close + 4;
      continue;
    }

    // Razor comment `@* ... *@`.
    if (content.startsWith("@*", pos)) {
      const close = content.indexOf("*@", pos + 2);
      if (close === -1) break;
      const rawLines = content.slice(pos + 2, close).replace(/\r\n?/gu, "\n").split("\n");
      const directiveOnly = rawLines.every((line) => line.trim() === "" || isDirectiveLine(line) || isBannerLine(line));
      runs.push({
        kind: "block",
        start: pos,
        end: close + 2,
        hasExplicitFileTag: false,
        isDirectiveOnly: directiveOnly,
        prose: finalizeProse(rawLines)
      });
      pos = close + 2;
      continue;
    }

    // HTML / XML comment `<!-- ... -->`.
    if (content.startsWith("<!--", pos)) {
      const close = content.indexOf("-->", pos + 4);
      if (close === -1) break;
      const inner = content.slice(pos + 4, close);
      // Skip Live Doc markers if ever encountered in markup.
      if (!inner.trimStart().startsWith("LIVE-DOC:")) {
        const rawLines = inner.replace(/\r\n?/gu, "\n").split("\n");
        const directiveOnly = rawLines.every((line) => line.trim() === "" || isDirectiveLine(line) || isBannerLine(line));
        runs.push({
          kind: "block",
          start: pos,
          end: close + 3,
          hasExplicitFileTag: false,
          isDirectiveOnly: directiveOnly,
          prose: finalizeProse(rawLines)
        });
      }
      pos = close + 3;
      continue;
    }

    // Skip leading Razor file directives (`@page`, `@model`, `@using`, etc.) before top-level comments.
    const restLine = content.slice(pos, findLineEnd(content, pos));
    if (RAZOR_DIRECTIVE_LINE_PATTERN.test(restLine)) {
      pos = skipSingleLineEnding(content, findLineEnd(content, pos));
      continue;
    }

    break;
  }

  const candidates = runs.filter((run) => !run.isDirectiveOnly && run.prose !== undefined);
  return candidates.length > 0 ? candidates[0].prose : undefined;
}

// ============================================================================
// Low-level line helpers
// ============================================================================

function findLineEnd(text: string, from: number): number {
  let i = from;
  while (i < text.length && text[i] !== "\n" && text[i] !== "\r") {
    i += 1;
  }
  return i;
}

function skipSingleLineEnding(text: string, pos: number): number {
  if (text[pos] === "\r") {
    return text[pos + 1] === "\n" ? pos + 2 : pos + 1;
  }
  if (text[pos] === "\n") {
    return pos + 1;
  }
  return pos;
}

function skipHorizontalSpace(text: string, pos: number): number {
  let i = pos;
  while (i < text.length && (text[i] === " " || text[i] === "\t")) {
    i += 1;
  }
  return i;
}
