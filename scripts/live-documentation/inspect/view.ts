/**
 * Inspects a shared Format 4 link, `ld:` view code, or plain Explorer address against a loaded scan
 * (`inspect --view <input>`), using the Explorer's exact reader (`readLinkText` / `readPlainAddress`),
 * single resolution gate (`resolveLink`), and outgoing summary (`summarizeLinkPayload`).
 *
 * Exit codes:
 * - `0` (`EXIT_FOUND`): valid link where every asked name resolves uniquely in this scan (even when
 *   `scanMismatch` prints a calm `stderr` note or retired settings are listed as skipped).
 * - `5` (`EXIT_VIEW_INCOMPLETE`): valid link decoded and printed in full, with one or more names
 *   missing or ambiguous in this scan.
 * - `1` (`EXIT_COULD_NOT_ASK`): unreadable input, unsupported format version, inflation-limit refusal,
 *   or malformed payload (empty `stdout`, one-line refusal on `stderr` echoing nothing of the link).
 *
 * @module
 */
import {
  formatAddress,
  formatHeld,
  formatReference,
  type AddressGround
} from "@live-documentation/engine/live-docs/address";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";

import {
  LINK_FORMAT,
  readLinkText,
  type FileKind,
  type Format4Payload
} from "../../../packages/explorer/src/client/persistence/link-format";
import {
  resolveLink,
  type LinkAmbiguous,
  type LinkGround,
  type LinkIssue,
  type LinkResolutionResult,
  type ReferenceLookup,
  type ResolvedLink
} from "../../../packages/explorer/src/client/persistence/link-resolve";
import {
  formatLinkSummary,
  summarizeLinkPayload,
  type LinkSummary
} from "../../../packages/explorer/src/client/persistence/link-summary";
import { readPlainAddress } from "../../../packages/explorer/src/client/persistence/plain-address";
import {
  extractCompressedFromInput,
  parseHashParams
} from "../../../packages/explorer/src/client/persistence/view-code";
import { resolveReferenceLine } from "../../../packages/explorer/src/client/reference";
import {
  EXIT_COULD_NOT_ASK,
  EXIT_FOUND,
  EXIT_VIEW_INCOMPLETE,
  sanitizeSingleLineTerminalText,
  stringifyTerminalSafeJson
} from "./emit";

const RELATIVE_URL_BASE = "https://live-docs.invalid/";
const PLAIN_PARAM_PREFIX = /^(?:view|mode|layout|node|dir)=/u;

/** Hard display cap for any single link-supplied name in human text output (JSON stays lossless). */
export const MAX_VIEW_TEXT_NAME_CHARS = 200;

/** Result of parsing raw `--view` input into a validated Format 4 payload before scan resolution. */
export type ViewInputReading =
  | { ok: true; payload: Format4Payload; droppedSettings: string[]; fromPacked: boolean }
  | { ok: false; line: string };

/** JSON-serializable mirror of {@link ResolvedLink} with `hidden` encoded as a sorted string array. */
export type SerializedResolvedLink = Omit<ResolvedLink, "hidden"> & {
  hidden: FileKind[];
};

/** Exact `--json` contract emitted by `inspect --view`. */
export interface InspectViewJson {
  kind: "view";
  format: typeof LINK_FORMAT;
  scan: string | null;
  currentScan: string | null;
  scanMatches: boolean | null;
  summary: LinkSummary;
  state: Format4Payload;
  resolved: SerializedResolvedLink;
  notFound: LinkIssue[];
  ambiguous: LinkAmbiguous[];
  droppedSettings: string[];
}

/** Complete evaluated result of `inspect --view`, ready to write to stdout/stderr with its exit code. */
export interface InspectViewOutput {
  exitCode: typeof EXIT_FOUND | typeof EXIT_COULD_NOT_ASK | typeof EXIT_VIEW_INCOMPLETE;
  stdout: string;
  stderr: string;
  json?: InspectViewJson;
}

/** Optional scan context passed when resolving a `--view` link. */
export interface InspectViewOptions {
  /** 8 lower-case hexadecimal tag of the loaded scan, when known. */
  scanHash?: string;
  /** Optional board names when a World Map board was loaded alongside the scan. */
  board?: AddressGround["board"];
  /** Optional known historical commit ids for checking `ask.when`. */
  commits?: ReadonlySet<string> | readonly string[];
  /** Optional historical file/folder lookup when history is loaded. */
  past?: LinkGround["past"];
  /** Emit structured JSON instead of plain terminal text. */
  json?: boolean;
}

const NOT_A_LINK_LINE = "This is not a Live Documentation link or view code.";

/**
 * Escapes control, line-break, and bidi characters for one terminal line and caps overly long
 * link-supplied names while stating their exact original character length.
 */
export function formatViewLineName(raw: string): string {
  const escaped = sanitizeSingleLineTerminalText(raw);
  if (escaped.length <= MAX_VIEW_TEXT_NAME_CHARS) {
    return escaped;
  }
  let cut = escaped.slice(0, MAX_VIEW_TEXT_NAME_CHARS);
  // Avoid cutting in the middle of a `\uXXXX` escape sequence.
  cut = cut.replace(/\\(?:u[0-9a-f]{0,3})?$/u, "");
  return `${cut}\u2026 (${raw.length} chars)`;
}

/**
 * Parses a `--view` argument (`ld:...`, `?s=...`, `#s=...`, full/relative URL, bare packed code,
 * or plain Explorer `?view=...&node=...` address) through the Explorer's own reader.
 * Refusals never echo raw untrusted input.
 */
export function parseViewInput(raw: string): ViewInputReading {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, line: NOT_A_LINK_LINE };
  }

  // 1. Packed link (`ld:...`, `?s=...`, `#s=...`, full/relative URL with `s=`, or bare URI-safe packed string).
  const packed = extractCompressedFromInput(trimmed, () => true);
  if (packed !== null) {
    const reading = readLinkText(packed);
    if (!reading.ok) {
      return { ok: false, line: reading.line };
    }
    return {
      ok: true,
      payload: reading.payload,
      droppedSettings: reading.droppedSettings,
      fromPacked: true
    };
  }

  // 2. Plain Explorer address (`?view=local&node=...`, `/samples/estate/?view=world`, `view=local&dir=src`).
  let candidate = trimmed;
  if (candidate.startsWith("<") && candidate.endsWith(">") && candidate.length > 2) {
    candidate = candidate.slice(1, -1).trim();
  }
  if (!/[\r\n]/u.test(candidate) && (candidate.includes("?") || candidate.includes("#") || PLAIN_PARAM_PREFIX.test(candidate))) {
    try {
      const normalized = PLAIN_PARAM_PREFIX.test(candidate) ? `?${candidate}` : candidate;
      const parsed = new URL(normalized, RELATIVE_URL_BASE);
      const plain = readPlainAddress(parsed.searchParams) ?? readPlainAddress(parseHashParams(parsed.hash));
      if (plain !== null) {
        return {
          ok: true,
          payload: plain,
          droppedSettings: [],
          fromPacked: false
        };
      }
    } catch {
      // Fall through to generic one-line refusal below.
    }
  }

  return { ok: false, line: NOT_A_LINK_LINE };
}

function buildCliReferenceLookup(graph: LiveDocGraph): (ref: Parameters<NonNullable<LinkGround["reference"]>>[0]) => ReferenceLookup {
  return (ref) => {
    const resolved = resolveReferenceLine(graph, ref, "link");
    if (resolved.outcome === "not in this scan") return resolved;
    if (resolved.outcome === "one") return { outcome: "one", reference: resolved.reference };
    return { outcome: "several", candidates: resolved.candidates.map((candidate) => candidate.reference) };
  };
}

function pictureWords(picture: ResolvedLink["start"]["picture"]): string {
  switch (picture) {
    case "cards":
      return "2D Local Map";
    case "room":
      return "3D Local Map";
    case "world":
      return "World Map";
    case "center":
      return "Knowledge Center";
  }
}

function serializeResolvedLink(resolved: ResolvedLink): SerializedResolvedLink {
  return {
    ...resolved,
    hidden: [...resolved.hidden]
  };
}

function formatScanLine(scan: string | null, currentScan: string | null, scanMatches: boolean | null): string {
  if (scan && currentScan) {
    return scanMatches
      ? `Scan: link ${scan}, this scan ${currentScan} (match)`
      : `Scan: link ${scan}, this scan ${currentScan} (different scan)`;
  }
  if (scan) return `Scan: link ${scan}, this scan has no tag`;
  if (currentScan) return `Scan: link has no tag, this scan ${currentScan}`;
  return "Scan: none";
}

function hasBoardMissing(notFound: readonly LinkIssue[]): boolean {
  return notFound.some((issue) => /^(?:system|region|token|door):/u.test(issue.text));
}

function formatViewText(
  payload: Format4Payload,
  resolution: LinkResolutionResult,
  summary: LinkSummary,
  currentScan: string | null,
  scanMatches: boolean | null,
  hasBoard: boolean
): string {
  const { state, notFound, ambiguous, droppedSettings } = resolution;
  const lines: string[] = [];

  const arranged = state.start.arranged ? ` (${state.start.arranged})` : "";
  lines.push(`View: ${pictureWords(state.start.picture)}${arranged}`);
  lines.push(formatScanLine(payload.scan ?? null, currentScan, scanMatches));

  const summaryText = formatLinkSummary(summary);
  if (summaryText) {
    lines.push(`Summary: ${summaryText}`);
  }

  if (state.subject) {
    lines.push(`Subject: ${formatViewLineName(formatAddress(state.subject))}`);
  }

  if (state.held.length > 0) {
    lines.push(`Held (${state.held.length}):`);
    for (const item of state.held) {
      lines.push(`  - ${formatViewLineName(formatHeld(item))}`);
    }
  }

  if (state.story) {
    const { story } = state, of = "path" in story ? `the path from ${story.path.map((end) => formatViewLineName(formatAddress(end))).join(" to ")}` : formatViewLineName(story.title);
    lines.push(`Story: ${of}, step ${story.step + 1}`);
  }
  if (state.to) {
    lines.push(`Path destination: ${formatViewLineName(formatAddress(state.to))}`);
  }
  if (state.via) {
    lines.push(`Via reference: ${formatViewLineName(formatReference(state.via))}`);
  }
  if (state.at) {
    lines.push(`At step ${state.at.step}: ${formatViewLineName(formatAddress(state.at.of))}`);
  }
  if (state.compare) {
    const row0 = formatViewLineName(formatAddress(state.compare.rows[0]));
    const row1 = formatViewLineName(formatAddress(state.compare.rows[1]));
    const target = formatViewLineName(formatAddress(state.compare.with));
    const active = state.compare.front === 0 ? row0 : row1;
    lines.push(`Compare: ${row0} vs ${row1} with ${target} (active: ${active})`);
  }
  if (state.read) {
    const ofText = formatViewLineName(formatAddress(state.read.of));
    const asText = state.read.as === "document" ? " (document)" : "";
    const sectionText = state.read.section ? ` #${formatViewLineName(state.read.section)}` : "";
    lines.push(`Reading: ${ofText}${asText}${sectionText}`);
  }
  if (state.found) {
    lines.push(`Found: ${formatViewLineName(formatAddress(state.found))}`);
  }
  if (state.reachFrom) {
    lines.push(`Reach from: ${formatViewLineName(formatAddress(state.reachFrom))}`);
  }
  if (state.when) {
    lines.push(`History commit: ${formatViewLineName(state.when)}`);
  }
  if (state.hidden.size > 0) {
    lines.push(`Hidden: ${[...state.hidden].join(", ")}`);
  }
  if (state.group) {
    lines.push("Connected group: yes");
  }
  if (state.builtOn) {
    lines.push("Built on: yes");
  }

  if (notFound.length > 0) {
    lines.push(`Not in this scan (${notFound.length}):`);
    for (const issue of notFound) {
      lines.push(`  - [${issue.field}] ${formatViewLineName(issue.text)} (${issue.why})`);
    }
    if (!hasBoard && hasBoardMissing(notFound)) {
      lines.push("Note: no World Map board was loaded, so board names could not be checked.");
    }
  }

  if (ambiguous.length > 0) {
    lines.push(`Needs a choice (${ambiguous.length}):`);
    for (const entry of ambiguous) {
      const choices = entry.candidates.map(formatViewLineName).join(" | ");
      lines.push(`  - [${entry.field}] ${formatViewLineName(entry.text)} -> ${choices}`);
    }
  }

  if (droppedSettings.length > 0) {
    lines.push(`Skipped settings (${droppedSettings.length}): ${droppedSettings.map(formatViewLineName).join(", ")}`);
  }

  return lines.join("\n");
}

/**
 * Decodes, validates, resolves, and formats a `--view` link against `graph`.
 * Pure aside from its inputs so both unit tests and `scripts/live-documentation/inspect.ts` share one implementation.
 */
export function evaluateInspectView(
  rawInput: string,
  graph: LiveDocGraph,
  options: InspectViewOptions = {}
): InspectViewOutput {
  const reading = parseViewInput(rawInput);
  if (!reading.ok) {
    return {
      exitCode: EXIT_COULD_NOT_ASK,
      stdout: "",
      stderr: sanitizeSingleLineTerminalText(reading.line)
    };
  }

  const scanAddressGround: AddressGround = {
    files: graph.files,
    ...(options.board ? { board: options.board } : {})
  };
  const ground: LinkGround = {
    scan: scanAddressGround,
    ...(options.scanHash ? { scanHash: options.scanHash } : {}),
    ...(options.past ? { past: options.past } : {}),
    ...(options.commits !== undefined ? { commits: options.commits } : {}),
    reference: buildCliReferenceLookup(graph)
  };

  const resolution = resolveLink(reading.payload, ground, reading.droppedSettings);
  const absentSpellings = [
    ...resolution.notFound.map((issue) => issue.text),
    ...resolution.ambiguous.map((entry) => entry.text)
  ];
  const summary = summarizeLinkPayload(reading.payload, { absent: absentSpellings });

  const scan = reading.payload.scan ?? null;
  const currentScan = options.scanHash ?? null;
  const scanMatches: boolean | null = scan && currentScan ? scan === currentScan : null;

  const exitCode = resolution.notFound.length > 0 || resolution.ambiguous.length > 0
    ? EXIT_VIEW_INCOMPLETE
    : EXIT_FOUND;

  const stderr = scanMatches === false
    ? `Note: this link was made on scan ${scan}; this scan is ${currentScan}.`
    : "";

  const jsonPayload: InspectViewJson = {
    kind: "view",
    format: LINK_FORMAT,
    scan,
    currentScan,
    scanMatches,
    summary,
    state: reading.payload,
    resolved: serializeResolvedLink(resolution.state),
    notFound: resolution.notFound,
    ambiguous: resolution.ambiguous,
    droppedSettings: resolution.droppedSettings
  };

  const stdout = options.json
    ? stringifyTerminalSafeJson(jsonPayload)
    : formatViewText(reading.payload, resolution, summary, currentScan, scanMatches, Boolean(options.board));

  return {
    exitCode,
    stdout,
    stderr,
    json: jsonPayload
  };
}
