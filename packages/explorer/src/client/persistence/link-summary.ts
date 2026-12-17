/**
 * Outgoing link summary shared by the Share popover and `inspect --view`.
 *
 * Counts distinct names carried by a format-4 link across `ask` and `look` from the exact outgoing text (never from a
 * scan), separating names the caller marks as absent on this scan so the sender can inspect or omit them before copying.
 *
 * @module link-summary
 */

import {
  formatAddress,
  formatHeld,
  isReference,
  parseHeld,
  UNSPELLED_TYPE,
  type Address
} from "@live-documentation/engine/live-docs/address";

import { readLinkText, type Format4Payload, type LinkSlice } from "./link-format";

// ─── Types ─────────────────────────────────────────────────────────

/** Label shown when `look.authors === true`; the flag itself carries zero author names. */
export const SHOW_AUTHORS_LABEL = "Show authors" as const;

/** Optional absent-name information supplied by a caller that resolved the link against a scan. */
export interface LinkSummaryOptions {
  /** Link spellings absent from this scan; excluded from resolved counts and listed in `absentNames` when present in the payload. */
  absent?: readonly string[];
  /** Resolution issues or spellings not found on this scan (accepts `LinkResolutionResult.notFound` directly). */
  notFound?: readonly (string | { readonly text: string })[];
  /** Explicit absent-name count when only a count is held by the caller. */
  absentCount?: number;
  /** Live board counts for an active World Map filter (`shown` of `total` systems), when known by the caller. */
  sliceCounts?: { shown: number; total: number };
}

/** Distinct name counts and flags carried by a format-4 link. */
export interface LinkSummary {
  files: number;
  rows: number;
  rowsWithParameters: number;
  folders: number;
  boardItems: number;
  commits: number;
  includesLook: boolean;
  includesAuthors: boolean;
  /** `"Show authors"` when `look.authors === true`, or `null` otherwise. */
  authorsLabel: typeof SHOW_AUTHORS_LABEL | null;
  /** Human-readable World Map filter description (e.g. `"Filtered to CLOUD (2 of 7)"`), or `null` when unfiltered. */
  sliceLabel: string | null;
  /** Distinct absent spellings that actually appear in this link, excluded from the resolved counts above. */
  absentNames: string[];
  /** Count of absent names carried separately (`absentNames.length`, or `options.absentCount` when higher). */
  absentCount: number;
}

// ─── Parameter-Type Detection ──────────────────────────────────────

/**
 * Whether a row's address spelling includes a parameter list naming at least one type.
 *
 * Counted strictly from the outgoing text (never from the scan): `Run()` and `Post(_)` name zero types;
 * `Post(int)`, `Get<T>(string)`, and `Post(PaymentRequest)@POST api/payments` name at least one.
 */
export function rowHasParameterTypes(rowText: string): boolean {
  let beforeOpening = rowText;
  for (let i = 1; i < rowText.length; i += 1) {
    if (rowText[i] === "@" && rowText[i - 1] !== ".") {
      beforeOpening = rowText.slice(0, i);
      break;
    }
  }
  if (!beforeOpening.endsWith(")")) return false;

  let depth = 0;
  let openIndex = -1;
  for (let i = beforeOpening.length - 1; i >= 0; i -= 1) {
    const ch = beforeOpening[i];
    if (ch === ")") depth += 1;
    else if (ch === "(") {
      depth -= 1;
      if (depth === 0) {
        openIndex = i;
        break;
      }
    }
  }
  if (openIndex <= 0) return false;

  const inner = beforeOpening.slice(openIndex + 1, -1).trim();
  if (inner === "") return false;

  let nested = 0;
  let start = 0;
  for (let i = 0; i <= inner.length; i += 1) {
    const ch = i < inner.length ? inner[i] : ",";
    if (ch === "<" || ch === "(" || ch === "[" || ch === "{") nested += 1;
    else if (ch === ">" || ch === ")" || ch === "]" || ch === "}") nested = Math.max(0, nested - 1);
    else if (ch === "," && nested === 0) {
      const part = inner.slice(start, i).trim();
      if (part.length > 0 && part !== UNSPELLED_TYPE) return true;
      start = i + 1;
    }
  }
  return false;
}

// ─── Summarization ─────────────────────────────────────────────────

function isStringList(value: LinkSummaryOptions | readonly string[]): value is readonly string[] {
  return Array.isArray(value);
}

function extractAbsentOption(options: LinkSummaryOptions | readonly string[] | undefined): { keys: Set<string>; explicitCount: number } {
  const keys = new Set<string>();
  const addSpelling = (text: string): void => {
    keys.add(text);
    const parsed = parseHeld(text);
    if (parsed.ok) keys.add(formatHeld(parsed.value));
  };

  if (options === undefined) return { keys, explicitCount: 0 };
  if (isStringList(options)) {
    for (const item of options) addSpelling(item);
    return { keys, explicitCount: 0 };
  }
  for (const item of options.absent ?? []) addSpelling(item);
  for (const item of options.notFound ?? []) addSpelling(typeof item === "string" ? item : item.text);
  const explicitCount = typeof options.absentCount === "number" && Number.isFinite(options.absentCount)
    ? Math.max(0, Math.floor(options.absentCount))
    : 0;
  return { keys, explicitCount };
}

function formatSliceLabel(
  slice: LinkSlice | undefined,
  counts?: { shown: number; total: number }
): string | null {
  if (!slice || slice.of.length === 0) return null;
  const names = slice.of.map((seed) => seed.replace(/^(?:system|region):/u, "")).join(", ");
  const hasCounts = counts !== undefined && Number.isFinite(counts.shown) && Number.isFinite(counts.total) && counts.total > 0;
  const countText = hasCounts ? `${Math.max(0, Math.floor(counts.shown))} of ${Math.floor(counts.total)}` : null;
  if (slice.show === "only") {
    return countText ? `Filtered to ${names} (${countText})` : `Filtered to ${names}`;
  }
  const direction = slice.show === "uses" ? "uses" : slice.show === "usedBy" ? "used by" : "connected";
  return countText
    ? `Filtered to ${names} \u00b7 ${direction} (${countText})`
    : `Filtered to ${names} (${direction})`;
}

/**
 * Summarizes the distinct names and flags carried by a format-4 payload across `ask` and `look`.
 *
 * Each address is canonicalized before deduplication. A row or file's internals also counts its file;
 * a reference counts both of its ends under their own kinds. Any entry listed in `options` as absent
 * is recorded in `absentNames` and excluded from the resolved name counts.
 */
export function summarizeLinkPayload(
  payload: Format4Payload,
  options?: LinkSummaryOptions | readonly string[]
): LinkSummary {
  const { keys: absentKeys, explicitCount } = extractAbsentOption(options);

  const files = new Set<string>();
  const rows = new Set<string>();
  const rowsWithParameters = new Set<string>();
  const folders = new Set<string>();
  const boardItems = new Set<string>();
  const commits = new Set<string>();
  const matchedAbsent = new Set<string>();

  const countAddress = (addr: Address): void => {
    const canonical = formatAddress(addr);
    if (absentKeys.has(canonical)) {
      matchedAbsent.add(canonical);
      return;
    }
    switch (addr.kind) {
      case "file":
        files.add(canonical);
        break;
      case "row":
        files.add(formatAddress({ kind: "file", path: addr.path }));
        rows.add(canonical);
        if (rowHasParameterTypes(addr.row)) rowsWithParameters.add(canonical);
        break;
      case "internals":
        files.add(formatAddress({ kind: "file", path: addr.path }));
        rows.add(canonical);
        break;
      case "folder":
        folders.add(canonical);
        break;
      default:
        boardItems.add(canonical);
        break;
    }
  };

  const countEntry = (text: string): void => {
    if (absentKeys.has(text)) {
      matchedAbsent.add(text);
      return;
    }
    const parsed = parseHeld(text);
    if (!parsed.ok) return;
    const canonical = formatHeld(parsed.value);
    if (absentKeys.has(canonical)) {
      matchedAbsent.add(canonical);
      return;
    }
    if (isReference(parsed.value)) {
      countAddress(parsed.value.from);
      countAddress(parsed.value.to);
    } else {
      countAddress(parsed.value);
    }
  };

  const { ask, look } = payload;

  if (ask.subject !== undefined) countEntry(ask.subject);
  for (const item of ask.held ?? []) countEntry(item);
  if (ask.to !== undefined) countEntry(ask.to);
  if (ask.via !== undefined) countEntry(ask.via);
  if (ask.at !== undefined) countEntry(ask.at.address);
  if (ask.compare !== undefined) {
    countEntry(ask.compare.rows[0]);
    countEntry(ask.compare.rows[1]);
    countEntry(ask.compare.with);
  }
  if (ask.read !== undefined) {
    countEntry(ask.read.of);
    if (ask.read.as === "document" && ask.read.section !== undefined) {
      const sectionKey = `${ask.read.of}#${ask.read.section}`;
      if (absentKeys.has(sectionKey)) matchedAbsent.add(sectionKey);
    }
  }
  if (ask.found !== undefined) countEntry(ask.found);
  if (ask.reachFrom !== undefined) countEntry(ask.reachFrom);
  if (ask.when !== undefined) {
    if (absentKeys.has(ask.when)) matchedAbsent.add(ask.when);
    else commits.add(ask.when);
  }
  for (const seed of ask.slice?.of ?? []) countEntry(seed);

  if (look !== undefined) {
    for (const entry of look.rows ?? []) countEntry(entry.of);
    for (const folder of look.unfolded ?? []) countEntry(folder);
    for (const folder of look.popped ?? []) countEntry(folder);
    for (const entry of look.described ?? []) countEntry(entry.of);
  }

  const includesLook = look !== undefined;
  const includesAuthors = look?.authors === true;
  const sliceCounts = options !== undefined && !isStringList(options) ? options.sliceCounts : undefined;
  const sliceLabel = formatSliceLabel(ask.slice, sliceCounts);
  const absentNames = [...matchedAbsent];

  return {
    files: files.size,
    rows: rows.size,
    rowsWithParameters: rowsWithParameters.size,
    folders: folders.size,
    boardItems: boardItems.size,
    commits: commits.size,
    includesLook,
    includesAuthors,
    authorsLabel: includesAuthors ? SHOW_AUTHORS_LABEL : null,
    sliceLabel,
    absentNames,
    absentCount: Math.max(absentNames.length, explicitCount)
  };
}

const VIEW_CODE_PREFIX = /^ld:/iu;

/**
 * Decodes the exact packed link (or `ld:` view code) about to be copied and summarizes it.
 * Returns `null` when the text does not decode as a valid format-4 link so callers refuse to offer a broken link.
 */
export function summarizeLinkCode(
  code: string,
  options?: LinkSummaryOptions | readonly string[]
): LinkSummary | null {
  const trimmed = code.trim();
  const bare = VIEW_CODE_PREFIX.test(trimmed) ? trimmed.slice(3).trim() : trimmed;
  if (!bare) return null;
  const reading = readLinkText(bare);
  if (!reading.ok) return null;
  return summarizeLinkPayload(reading.payload, options);
}

/**
 * Formats a {@link LinkSummary} into a single compact line for the Share sheet and CLI output,
 * omitting zero groups and describing `look.authors` as `"Show authors"`.
 */
export function formatLinkSummary(summary: LinkSummary): string {
  const parts: string[] = [];
  if (summary.files > 0) parts.push(`${summary.files} ${summary.files === 1 ? "file" : "files"}`);
  if (summary.rows > 0) {
    const base = `${summary.rows} ${summary.rows === 1 ? "row" : "rows"}`;
    parts.push(summary.rowsWithParameters > 0 ? `${base} (${summary.rowsWithParameters} with parameter types)` : base);
  }
  if (summary.folders > 0) parts.push(`${summary.folders} ${summary.folders === 1 ? "folder" : "folders"}`);
  if (summary.boardItems > 0) parts.push(`${summary.boardItems} ${summary.boardItems === 1 ? "board item" : "board items"}`);
  if (summary.commits > 0) parts.push(`${summary.commits} ${summary.commits === 1 ? "commit" : "commits"}`);

  const extras: string[] = [];
  if (summary.sliceLabel) extras.push(summary.sliceLabel);
  if (summary.authorsLabel) extras.push(summary.authorsLabel);

  if (parts.length === 0) {
    return extras.length > 0 ? extras.join(" \u00b7 ") : "Names this map";
  }
  const head = `Names ${parts.join(" \u00b7 ")}`;
  return extras.length > 0 ? `${head} \u00b7 ${extras.join(" \u00b7 ")}` : head;
}
