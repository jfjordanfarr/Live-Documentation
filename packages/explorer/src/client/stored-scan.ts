/**
 * Stored-form hydration and self-contained HTML serialization for the Explorer and single-file scanning page.
 *
 * @remarks
 * Pure browser-safe module: decodes base64 safely in chunks (never spreading large byte arrays onto the call stack),
 * verifies embedded or opened `.fpk` scans via `@live-documentation/stored-form`'s `readScan` and derives their
 * `LiveDocGraph` as `graphOf` does, in slices that give the page its turns, and clones the startup pristine DOM root
 * to save filled or blank self-contained HTML copies whose executable `<script>` keeps the exact same SHA-256 CSP hash
 * across generations.
 *
 * @module stored-scan
 */

import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { CHUNK, type GraphFile, graphViewOf, readScan, type Scan } from "@live-documentation/stored-form";

import { explorerGraphInTurns, STEPS_A_FILE } from "../shared/graph";
import type { StaticExplorerData } from "../shared/staticExplorerData";
import { ExplorerRefusal } from "./errors";

/**
 * How long a slice of the graph's making runs before the page is given a turn: the 50 ms of work at a time in which a
 * page still answers a person within a tenth of a second (RAIL's budget for idle work). Each turn costs the page a
 * timer and a frame of the progress drawn: in slices of 30 ms, on two cores with the processor slowed four times,
 * WebsitePanel's trunk opened in 17.0 s where it had taken 13.3 s in one piece (2026-12-04).
 */
const SLICE_MS = 50;

/**
 * A turn for the page: the rest of the work waits behind whatever the page has to do, a frame among it. Taken through a
 * message, not a timer: a timer nested many times waits at least 4 ms, and a browser lets the timers of a tab out of
 * sight run about once a second, which would stretch the hundreds of turns of a large opening into minutes for a
 * person who looked at another tab meanwhile (an independent review, 2026-12-04).
 */
function pageTurn(): Promise<void> {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      channel.port1.close();
      resolve();
    };
    channel.port2.postMessage(undefined);
  });
}

/** Metadata stored alongside an embedded stored-form scan in `#live-docs-scan-meta`. */
export interface EmbeddedScanMeta {
  /** Display name of the scanned root folder. */
  folderName?: string;
  /** ISO timestamp when the scan was performed. */
  scannedAt?: string;
  /** Whether the leave-out list matched names without regard to case. */
  ignoreCase?: boolean;
  /** Scanner identity recorded in the stored-form head. */
  scanner?: string;
  /** Provenance: freshly scanned in this session or opened from a saved file on disk. */
  source?: "scanned" | "saved";
}

/** DOM id of the non-executable data block holding base64-encoded stored-form bytes. */
export const STORED_SCAN_ELEMENT_ID = "live-docs-stored-scan";

/** DOM id of the non-executable JSON block holding {@link EmbeddedScanMeta}. */
export const SCAN_META_ELEMENT_ID = "live-docs-scan-meta";

/**
 * Chunk size for base64 encoding, chosen as a multiple of 3 bytes (30,720 bytes = 10,240 3-byte groups) so each
 * non-final chunk encodes cleanly with no trailing `=` padding and stays far below JS argument/string limits.
 */
const BASE64_ENCODE_CHUNK = 3 * 10240;

/** Pre-computed single-character lookup for each byte value (0..255) so encoding never spreads onto the call stack. */
const BYTE_TO_CHAR: readonly string[] = Array.from({ length: 256 }, (_, i) => String.fromCharCode(i));

/**
 * Encodes raw bytes to standard base64 in fixed-size chunks without spreading onto the call stack.
 */
export function bytesToBase64(bytes: Uint8Array): string {
  if (bytes.byteLength === 0) return "";
  const parts: string[] = [];
  for (let offset = 0; offset < bytes.byteLength; offset += BASE64_ENCODE_CHUNK) {
    const end = Math.min(offset + BASE64_ENCODE_CHUNK, bytes.byteLength);
    const chars = new Array<string>(end - offset);
    for (let i = offset; i < end; i += 1) {
      chars[i - offset] = BYTE_TO_CHAR[bytes[i]];
    }
    parts.push(btoa(chars.join("")));
  }
  return parts.join("");
}

/**
 * Decodes standard base64 (ignoring ASCII whitespace) into a `Uint8Array` without using call-stack spreads.
 */
export function base64ToBytes(b64: string): Uint8Array {
  const cleaned = b64.replace(/\s+/gu, "");
  if (cleaned.length === 0) return new Uint8Array(0);
  const binary = atob(cleaned);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

/**
 * Verifies raw stored-form (`.fpk`) bytes with {@link readScan} and projects them to {@link StaticExplorerData}, the
 * graph `graphOf` derives, made through {@link graphViewOf}. Between slices the page is given a turn, and `step` is told
 * the work done of the whole, to draw it. Throws {@link ExplorerRefusal} when the bytes are refused.
 */
export async function hydrateStoredScan(
  bytes: Uint8Array,
  options: { step?: (done: number, total: number) => void | Promise<void> } = {}
): Promise<{ data: StaticExplorerData; scan: Scan }> {
  // In slices, each its own task, with a turn for the page between them, and the work said as it goes: reading back
  // a section of records (256 files) at a time, then the graph a file at a time for about a frame's length. Until
  // 2026-12-03 the two were one task; until 2026-12-04 each was one task of its own, and on WebsitePanel's whole export
  // (45,247 files) the page did not answer for 29 s, 16.7 of them in one task (`AI-Agent-Workspace/AgentSessionHistory/
  // 2026/12/2026-12-04/Probes/large-folders/README.md`). The graph is `graphOf`'s, file by file through its view; and
  // the Explorer's projection of it is made here in the same way, for the Explorer to take when it starts.
  // The work of the whole, in files' worth: each section of records read as the files it holds, then each file of the
  // graph, then the projection's steps. The sections are known when the reading begins, and the files are taken to
  // fill them until the reading ends and says how many there are, so that the share done only ever grows (it fell
  // back to nothing after the reading, until an independent review of 2026-12-04 found it).
  let reading = CHUNK;
  let files = CHUNK;
  const total = (): number => reading + files + STEPS_A_FILE * files;
  // A turn for the page about every `SLICE_MS`, and at the start and the end; `step` is told the work done then.
  let since = -Infinity;
  const due = (): boolean => performance.now() - since >= SLICE_MS;
  const said = async (done: number, now = false): Promise<void> => {
    if (!now && !due()) return;
    await options.step?.(done, total());
    await pageTurn();
    since = performance.now();
  };
  await said(0, true);
  const read = await readScan(bytes, {
    step: (done, sections) => {
      reading = files = sections * CHUNK;
      return said(done * CHUNK);
    }
  });
  if (!read.ok) {
    throw new ExplorerRefusal(`The saved scan could not be opened: ${read.reason}`);
  }
  const view = graphViewOf(read.value);
  files = view.paths.length;
  const made = Object.create(null) as Record<string, GraphFile>;
  for (let i = 0; i < files; i += 1) {
    made[view.paths[i]] = view.file(view.paths[i])!;
    if (due()) await said(reading + i + 1);
  }
  const graph = { root: view.root, baseLayer: view.baseLayer, extension: view.extension, files: made } as unknown as LiveDocGraph;
  await explorerGraphInTurns(graph, (done) => said(reading + files + done), SLICE_MS);
  await said(total(), true);
  return {
    // What the scan says of what it left out, counts only, for Knowledge Sources to say.
    data: { graph, leftOut: read.value.head.leftOut },
    scan: read.value
  };
}

/** Safely extracts recognized {@link EmbeddedScanMeta} fields from parsed JSON. */
function parseEmbeddedMeta(raw: string | null | undefined): EmbeddedScanMeta {
  const trimmed = raw?.trim();
  if (!trimmed) return {};
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const record = parsed as Record<string, unknown>;
    const meta: EmbeddedScanMeta = {};
    if (typeof record.folderName === "string") meta.folderName = record.folderName;
    if (typeof record.scannedAt === "string") meta.scannedAt = record.scannedAt;
    // A copy saved before 2026-12-03 carries the leave-out list's text as `leaveOutList`: it is ignored, and never
    // written again, since a pattern names what the person left out (the owner's decision of that day).
    if (typeof record.ignoreCase === "boolean") meta.ignoreCase = record.ignoreCase;
    if (typeof record.scanner === "string") meta.scanner = record.scanner;
    if (record.source === "scanned" || record.source === "saved") meta.source = record.source;
    return meta;
  } catch {
    return {};
  }
}

/**
 * Reads an embedded stored-form scan and its metadata from `#live-docs-stored-scan` and `#live-docs-scan-meta`, or
 * returns `null` when no embedded scan bytes are present.
 */
export function readEmbeddedScan(doc: Document = document): { bytes: Uint8Array; meta: EmbeddedScanMeta } | null {
  const dataEl = doc.getElementById(STORED_SCAN_ELEMENT_ID);
  const raw = dataEl?.textContent?.trim();
  if (!raw) return null;
  let bytes: Uint8Array;
  try {
    bytes = base64ToBytes(raw);
  } catch {
    throw new ExplorerRefusal("The saved scan could not be opened: the embedded data is not valid base64.");
  }
  const metaEl = doc.getElementById(SCAN_META_ELEMENT_ID);
  const meta = parseEmbeddedMeta(metaEl?.textContent);
  return { bytes, meta };
}

/** Serializes JSON safely for placement inside an HTML `<script type="application/json">` element. */
function escapeJsonForScriptTag(value: unknown): string {
  // Replacing `<` with `\u003c` is valid RFC 8259 JSON inside strings and prevents `</script`, `<script`, and HTML
  // comment openers from ever affecting the HTML5 script tokenizer without putting a raw opener token in this script.
  return JSON.stringify(value)
    .replace(/</gu, "\\u003c")
    .replace(/\u2028/gu, "\\u2028")
    .replace(/\u2029/gu, "\\u2029");
}

/**
 * Produces a complete self-contained HTML document from the startup pristine root clone: populates `#live-docs-stored-scan`
 * and `#live-docs-scan-meta` when saving a filled copy, or clears both when saving a blank scanner copy. Because the
 * executable `<script>` text is never touched, every saved copy keeps the exact same SHA-256 CSP hash.
 */
export function serializeSelfContainedHtml(
  pristineRoot: HTMLElement,
  payload: { bytes: Uint8Array; meta: EmbeddedScanMeta } | null
): string {
  const clone = pristineRoot.cloneNode(true) as HTMLElement;
  const doc = clone.ownerDocument;

  let dataEl = clone.querySelector<HTMLElement>(`#${STORED_SCAN_ELEMENT_ID}`);
  let metaEl = clone.querySelector<HTMLElement>(`#${SCAN_META_ELEMENT_ID}`);

  const body = clone.querySelector("body") ?? clone;
  if (!dataEl) {
    dataEl = doc.createElement("script");
    dataEl.id = STORED_SCAN_ELEMENT_ID;
    dataEl.setAttribute("type", "application/octet-stream");
    body.append(dataEl);
  }
  if (!metaEl) {
    metaEl = doc.createElement("script");
    metaEl.id = SCAN_META_ELEMENT_ID;
    metaEl.setAttribute("type", "application/json");
    body.append(metaEl);
  }

  if (payload) {
    dataEl.textContent = bytesToBase64(payload.bytes);
    metaEl.textContent = escapeJsonForScriptTag(payload.meta);
  } else {
    dataEl.textContent = "";
    metaEl.textContent = "";
  }

  return `<!DOCTYPE html>\n${clone.outerHTML}`;
}
