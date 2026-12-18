/**
 * Finds broken local Markdown links, image paths, and undefined reference labels
 * in a single file, returning 1-based line and column diagnostics.
 *
 * Parses links through the engine's CommonMark reader (`readMarkdownLinks` /
 * `linkPath`) so code blocks and inline code spans are ignored and percent-encoded
 * characters like `%23` and `%3F` decode cleanly before disk lookup.
 */

import fs from "node:fs";
import path from "node:path";

import { linkPath, readMarkdownLinks } from "@live-documentation/engine/tooling/markdownLinks";

import { readLinkText } from "../../packages/explorer/src/client/persistence/link-format";
import { readLocationParam } from "../../packages/explorer/src/client/persistence/view-code";
import { computeLineStarts, toLineAndColumn } from "./markdownShared";

/** A broken link detected in a markdown file. */
export interface MarkdownLinkIssue {
  file: string;
  line: number;
  column: number;
  raw: string;
  target: string;
  reason?: string;
}

/** Configuration for scanning markdown files for broken local links. */
export interface MarkdownLinkAuditOptions {
  workspaceRoot: string;
  ignoreTargetPatterns?: RegExp[];
  /** When true, validate `?s=` and `#s=` Explorer state parameters against the current Format 4 link decoder. */
  checkExplorerLinks?: boolean;
}

const EXTERNAL_SCHEME = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
const HOSTED_EXPLORER_HOST = "jfjordanfarr.github.io";
const HOSTED_EXPLORER_PREFIX = "/Live-Documentation";
const RELATIVE_URL_BASE = "https://live-docs.invalid/";

/**
 * Scans a markdown file for links and images, inline or by reference, whose
 * local targets cannot be resolved on disk, and for references whose label
 * no definition names. Links are read by CommonMark's rule, as the engine and
 * the Explorer read them, so anything inside a fenced code block or an inline
 * code span is an example rather than a link.
 *
 * External URLs, autolinks, fragment-only links, and targets matching any
 * `ignoreTargetPatterns` are skipped.
 */
export function findBrokenMarkdownLinks(
  filePath: string,
  options: MarkdownLinkAuditOptions
): MarkdownLinkIssue[] {
  const content = fs.readFileSync(filePath, "utf8");
  const reading = readMarkdownLinks(content);
  const lineStarts = computeLineStarts(content);
  const ignorePatterns = options.ignoreTargetPatterns ?? [];
  const issues: MarkdownLinkIssue[] = [];

  for (const link of reading.links) {
    const target = link.destination;
    if (link.kind === "autolink" || shouldIgnoreTarget(target, ignorePatterns)) {
      continue;
    }

    if (options.checkExplorerLinks) {
      const stateReason = invalidExplorerLinkReason(target);
      if (stateReason !== undefined) {
        issues.push(makeIssue(filePath, link.start, content.slice(link.start, link.end), target, lineStarts, stateReason));
      }
    }

    if (!isLocalPath(target)) {
      continue;
    }

    const resolved = resolveTarget(target, filePath, options.workspaceRoot);
    if (resolved && !fs.existsSync(resolved)) {
      issues.push(makeIssue(filePath, link.start, content.slice(link.start, link.end), target, lineStarts));
    }
  }

  // A reference whose label no definition names is text to a markdown viewer, a link its author meant.
  for (const reference of reading.unresolved) {
    if (!shouldIgnoreTarget(reference.label, ignorePatterns)) {
      issues.push(makeIssue(filePath, reference.start, content.slice(reference.start, reference.end), reference.label, lineStarts));
    }
  }

  return issues.sort((a, b) => a.line - b.line || a.column - b.column);
}

function makeIssue(
  file: string,
  index: number,
  raw: string,
  target: string,
  lineStarts: number[],
  reason?: string
): MarkdownLinkIssue {
  const position = toLineAndColumn(index, lineStarts);
  return {
    file,
    line: position.line,
    column: position.column,
    raw,
    target,
    ...(reason === undefined ? {} : { reason })
  };
}

/**
 * Returns the Format 4 reader's refusal line when `target` is a local or hosted Explorer URL carrying an
 * invalid or stale-version `?s=` / `#s=` payload, or `undefined` when it carries none or decodes cleanly.
 */
function invalidExplorerLinkReason(target: string): string | undefined {
  if (!target.includes("?") && !target.includes("#")) {
    return undefined;
  }
  let parsed: URL;
  try {
    parsed = EXTERNAL_SCHEME.test(target) ? new URL(target) : new URL(target, RELATIVE_URL_BASE);
  } catch {
    return undefined;
  }
  const isLocalOrigin = parsed.origin === new URL(RELATIVE_URL_BASE).origin;
  const isHostedExplorer = (parsed.protocol === "https:" || parsed.protocol === "http:")
    && parsed.hostname === HOSTED_EXPLORER_HOST
    && (parsed.pathname === HOSTED_EXPLORER_PREFIX || parsed.pathname.startsWith(`${HOSTED_EXPLORER_PREFIX}/`));
  if (!isLocalOrigin && !isHostedExplorer) {
    return undefined;
  }
  const packed = readLocationParam(parsed, "s");
  if (packed === null) {
    return undefined;
  }
  const reading = readLinkText(packed);
  return reading.ok ? undefined : reading.line;
}

function isLocalPath(target: string): boolean {
  return target !== "" && !EXTERNAL_SCHEME.test(target) && !target.startsWith("#");
}

function shouldIgnoreTarget(target: string, patterns: RegExp[]): boolean {
  return patterns.some((pattern) => pattern.test(target));
}

/**
 * The file a local link names on disk: its path read as a browser reads it, before its query and fragment and
 * percent-decoded, from the workspace root when it begins with `/` and from the file's folder otherwise.
 */
function resolveTarget(target: string, filePath: string, workspaceRoot: string): string | undefined {
  const decoded = linkPath(target).path;
  if (!decoded) {
    return undefined;
  }

  if (decoded.startsWith("/")) {
    return path.resolve(workspaceRoot, "." + decoded);
  }

  return path.resolve(path.dirname(filePath), decoded);
}
