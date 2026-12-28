/**
 * CSS language adapter for Live Documentation.
 *
 * @remarks
 * Extracts dependencies from CSS files by parsing:
 * - `@import` rules for nested CSS dependencies
 * - `url()` references for fonts, images, and other assets
 * - `@font-face src` declarations
 *
 * This enables CSS assets to show connectivity to their font, image,
 * and nested stylesheet dependencies in the Live Documentation Explorer.
 *
 * @module
 */

import path from "../../tooling/enginePath";
import { readSourceText } from "../../tooling/sourceText";
import type { DependencyEntry, SourceAnalysisResult } from "../core";
import type { SourceNotice } from "../coreTypes";
import type { LanguageAdapter, WorkspaceFileIndex } from "./index";
import { inSpaces } from "./spaces";
import { webDependencies } from "./webPaths";

// ============================================================================
// Patterns
// ============================================================================

/**
 * Matches CSS `@import` rules.
 *
 * @remarks
 * Handles both `@import url("...")` and `@import "..."` syntax.
 */
const CSS_IMPORT_PATTERN = /@import\s+(?:url\(\s*)?["']([^"']+)["']\s*\)?[^;]*;/gi;

/**
 * Matches CSS `url()` references.
 *
 * @remarks
 * Handles double quotes, single quotes, and bare (unquoted) URLs.
 */
const CSS_URL_PATTERN = /url\(\s*(?:"([^"()]+)"|'([^'()]+)'|([^"'()\s][^\s)]*?))\s*\)/gi;

/**
 * The style sheet with every comment written over in spaces, its line breaks kept, so that positions keep: a comment
 * is `/*` to the first `*\/` after it (CSS Syntax, "Consume comments"), and none starts inside a string, which runs to
 * its closing quote past any escaped character or to the line's end, nor inside an unquoted `url(…)`, which runs to its
 * `)`. Outside a string a backslash escapes the character after it ("Consume an escaped code point"), so `.a\"b` opens
 * no string. `//` is no comment in CSS. A comment left open runs to the end. The guard of 2026-11-21
 * (`commentGuard.test.ts`): until then a commented-out `@import` or `url()` was read as real.
 */
export function withoutCssComments(text: string): string {
  let result = "";
  let at = 0;
  let index = 0;
  while (index < text.length) {
    const char = text[index];
    if (char === "/" && text[index + 1] === "*") {
      const close = text.indexOf("*/", index + 2);
      const until = close === -1 ? text.length : close + 2;
      result += text.slice(at, index) + inSpaces(text.slice(index, until));
      at = index = until;
    } else if (char === "\\") {
      index += 2;
    } else if (char === "\"" || char === "'") {
      index += 1;
      while (index < text.length && text[index] !== char && text[index] !== "\n") index += text[index] === "\\" ? 2 : 1;
      index += 1;
    } else if (UNQUOTED_URL.test(text.slice(index, index + 256)) && !/[\w-]/u.test(text[index - 1] ?? "")) {
      const close = text.indexOf(")", index);
      index = close === -1 ? text.length : close + 1;
    } else {
      index += 1;
    }
  }
  return result + text.slice(at);
}

/** The opening of a `url(` function whose address is not quoted, in any case. */
const UNQUOTED_URL = /^url\(\s*[^\s"')]/iu;

// ============================================================================
// Dependency Extraction
// ============================================================================

/**
 * Extracts all resource dependencies from CSS content.
 */
function extractCssDependencies(params: {
  content: string;
  absolutePath: string;
  workspaceRoot: string;
  files: WorkspaceFileIndex | undefined;
}): { dependencies: DependencyEntry[]; notices: SourceNotice[] } {
  const { content, absolutePath, workspaceRoot, files } = params;
  const addresses: string[] = [];

  let match: RegExpExecArray | null;

  // Extract @import rules
  CSS_IMPORT_PATTERN.lastIndex = 0;
  while ((match = CSS_IMPORT_PATTERN.exec(content)) !== null) {
    const importPath = match[1];
    if (importPath) {
      addresses.push(importPath);
    }
  }

  // Extract url() references
  CSS_URL_PATTERN.lastIndex = 0;
  while ((match = CSS_URL_PATTERN.exec(content)) !== null) {
    // Capture groups: [1] = double-quoted, [2] = single-quoted, [3] = bare
    const urlPath = match[1] ?? match[2] ?? match[3];
    if (urlPath) {
      addresses.push(urlPath);
    }
  }

  return webDependencies(addresses, path.dirname(absolutePath), workspaceRoot, files);
}

// ============================================================================
// Adapter Export
// ============================================================================

/** Language adapter for CSS (`.css`). Extracts `@import` and `url()` dependencies, none inside a comment ({@link withoutCssComments}). */
export const cssAdapter: LanguageAdapter = {
  id: "css",
  extensions: [".css"],

  async analyze({ absolutePath, workspaceRoot, fileIndex }): Promise<SourceAnalysisResult | null> {
    const content = await readSourceText(absolutePath, fileIndex);

    const { dependencies, notices } = extractCssDependencies({
      content: withoutCssComments(content),
      absolutePath,
      workspaceRoot,
      files: fileIndex
    });

    return {
      symbols: [], // CSS files don't export symbols in the programmatic sense
      dependencies,
      ...(notices.length > 0 ? { notices } : {})
    };
  }
};
