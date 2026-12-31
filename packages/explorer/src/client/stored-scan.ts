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
 * Several folders are held as several scans, each its own bytes, in memory and in every saved copy, and joined by the
 * engine's one join (`estateGraph.ts`, {@link hydrateEstate}). Until 2026-12-16 this module joined them itself into one
 * combined scan: it wrote each match between two folders into a file's own dependencies as if that folder had found
 * it, kept only the first scan's head, and dropped the names several folders answer. A combined scan saved and opened
 * again had no folders at all.
 *
 * @module stored-scan
 */

import { renderBoard, type Board, type Placement, type Thing } from "@live-documentation/engine/live-docs/board";
import { deriveEstateGraph, type EstateGraph, type EstateJoin, type EstateUnjoined } from "@live-documentation/engine/live-docs/estateGraph";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import type { HistoryHead } from "@live-documentation/engine/live-docs/history/format";
import { CHUNK, graphViewOf, readScan, type GraphFile, type LeftOut, type Scan } from "@live-documentation/stored-form";
import { base64ByteRangeSource, type ByteRangeSource } from "@live-documentation/stored-form/history";

import { explorerGraphInTurns, STEPS_A_FILE } from "../shared/graph";
import {
  escapeJsonForScript,
  mergeNestedRepositories,
  portablePath,
  type BundledBoard,
  type BundledMarkdownTreeNode,
  type EmbeddedScanMeta,
  type RelatedDocLink,
  type StaticExplorerData
} from "../shared/staticExplorerData";
import { ExplorerRefusal } from "./errors";
import { SCAN_WORKER_ELEMENT_ID, unpackedBlock } from "./worker-block";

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

export type { EmbeddedScanMeta };

/** DOM id of the non-executable data block holding base64-encoded stored-form bytes. */
export const STORED_SCAN_ELEMENT_ID = "live-docs-stored-scan";

/** DOM id of the non-executable JSON block holding {@link EmbeddedScanMeta}. */
export const SCAN_META_ELEMENT_ID = "live-docs-scan-meta";

/** DOM id of the non-executable base64 block holding an embedded `history.fpk` companion (read lazily via O(1) slicing). */
export const HISTORY_ELEMENT_ID = "live-docs-history";

/** DOM id of the non-executable JSON block holding the embedded history's compact {@link HistoryHead}. */
export const HISTORY_HEAD_ELEMENT_ID = "live-docs-history-head";

/** DOM id of the non-executable block holding the one scene, prepared ahead: JSON, gzipped and written in base64. */
export const SCENE_ELEMENT_ID = "live-docs-scene";

/** DOM id of the non-executable JSON block holding carried workspace Markdown documents for offline single-file HTML copies. */
export const BUNDLED_DOCS_ELEMENT_ID = "live-docs-bundled-docs";

/** Body attribute marking a lightweight read-only share snapshot (no scanner worker, grammars, or scan chrome). */
export const READ_ONLY_SHARE_ATTR = "data-read-only-share";

/** One folder's scan as the page holds it: never rewritten, and never combined with another's. */
export interface NamedStoredScan {
  /** The folder's name. {@link hydrateEstate} gives it back made safe to be a path's first segment and told apart from the others. */
  folderName: string;
  /** The scan's own verified `.fpk` bytes. */
  bytes: Uint8Array;
}

/** What opening one or several scans gives. */
export interface HydratedEstate {
  /** What the Explorer draws: the joined graph, its board, and what each scan says of itself. */
  bundle: StaticExplorerData;
  /** The scans handed in, the same bytes, each under the name the graph's paths use for it. */
  scans: readonly NamedStoredScan[];
  /** Each link the join made between two scans; none for one scan. */
  joined: readonly EstateJoin[];
  /** Each name a file keeps that several other scans answer, joined to none. */
  unjoined: readonly EstateUnjoined[];
}

/** Options for {@link hydrateEstate}. */
export interface HydrateStoredScanOptions {
  /** Progress callback receiving `(done, total)` work units across reading, graph assembly, and Explorer projection. */
  step?: (done: number, total: number) => void | Promise<void>;
  /** Where somebody put the folders on the board made for them. */
  stands?: FolderPlaces;
}

/** Where folders stand on a board that is made for them, in the board's units. */
export interface FolderPlaces {
  /** By the names of their buildings; a name the board does not have is passed over. */
  layout: readonly Placement[];
  /** The place of the last folder, whose building has no name yet. */
  newest?: { x: number; y: number };
}

/**
 * Two of the scans to open are the same scan: by the name each computes from its own contents, which a scan already
 * holds. A folder joined to a second copy of itself would have every name answered by its own twin.
 */
export class DuplicateFolderScanError extends ExplorerRefusal {
  constructor(
    /** The folder refused. */
    readonly folderName: string,
    /** The folder already held whose scan is the same. */
    readonly sameAs: string
  ) {
    super(`${folderName || "This folder"} is the same scan as ${sameAs || "one already here"}. It was not added.`);
    this.name = "DuplicateFolderScanError";
  }
}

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

// ============================================================================
// Multi-folder stored-form merge & World Map board synthesis
// ============================================================================

function isBidiOrControlCode(code: number): boolean {
  return (
    code <= 0x1f ||
    code === 0x7f ||
    code === 0x061c ||
    code === 0x200e ||
    code === 0x200f ||
    code === 0x2028 ||
    code === 0x2029 ||
    (code >= 0x202a && code <= 0x202e) ||
    (code >= 0x2066 && code <= 0x2069)
  );
}

/**
 * Turns a folder's display name into a single plain relative path segment valid for both `@live-documentation/stored-form`
 * paths and World Map board `From:` lines (no slashes, backslashes, backticks, control characters, `.` or `..`).
 */
function sanitizeFolderRootName(raw: string): string {
  let cleaned = "";
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    const code = raw.charCodeAt(i);
    if (isBidiOrControlCode(code) || ch === "`") continue;
    if (ch === "/" || ch === "\\") {
      cleaned += "-";
      continue;
    }
    cleaned += ch;
  }
  const trimmed = cleaned.trim().replace(/^-+|-+$/gu, "");
  if (!trimmed || trimmed === "." || trimmed === "..") return "folder";
  return trimmed;
}

/** Deduplicates a root folder name case-insensitively (Windows-safe) using `-2`, `-3`, ... suffixes. */
function disambiguateFolderName(base: string, usedLower: Set<string>): string {
  if (!usedLower.has(base.toLowerCase())) {
    usedLower.add(base.toLowerCase());
    return base;
  }
  let suffix = 2;
  while (usedLower.has(`${base}-${suffix}`.toLowerCase())) {
    suffix += 1;
  }
  const candidate = `${base}-${suffix}`;
  usedLower.add(candidate.toLowerCase());
  return candidate;
}

/** Turns a root folder path into a unique valid Board `Thing.name` (`^[A-Za-z0-9_-]+$`). */
function boardThingNameOf(folder: string, usedLower: Set<string>): string {
  const sanitized = /^[A-Za-z0-9_-]+$/u.test(folder)
    ? folder
    : folder
        .replace(/[^A-Za-z0-9_-]+/gu, "-")
        .replace(/^-+|-+$/gu, "") || "folder";
  return disambiguateFolderName(sanitized, usedLower);
}

/** The path a board made here is carried under: beside the folders, as a board written by hand would be. */
const SYNTHESIZED_BOARD_PATH = "board.md";

/**
 * A board with one piece for each scanned folder, for the World Map to draw where no board was written by hand.
 *
 * One folder's piece comes `From: .`: a lone scan's paths start at its own root, whatever the folder is called. Several
 * folders' pieces each come from the folder's name, which is the first segment of that scan's paths in the joined
 * graph. The board is framing only: no piece of it enters a scan, a count or a link.
 *
 * @param folders - The folders' names, one or more, as {@link hydrateEstate} gives them back.
 * @param graph - The graph the board is for; unused by the pieces themselves, and kept so that a caller hands over what it draws.
 * @param stands - Where somebody put the folders; every other gets a free place when the board is drawn.
 */
export function synthesizeBoard(folders: readonly string[], graph: LiveDocGraph, stands?: FolderPlaces): Board {
  void graph;
  const usedNames = new Set<string>();
  const lone = folders.length === 1;
  const things: Thing[] = folders.map((folder) => ({
    name: boardThingNameOf(folder, usedNames),
    from: lone ? "." : folder,
    serves: [],
    holds: []
  }));
  const newest = stands?.newest && { name: things[things.length - 1].name, ...stands.newest };
  const layout = things.flatMap(({ name }) => (newest?.name === name ? newest : stands?.layout.find((place) => place.name === name)) ?? []);
  const title = folders.join(" + ").replace(/[\r\n]+/gu, " ").trim() || "Scanned folder";
  return {
    title,
    layer: 3,
    authored: lone ? `### Purpose\nA scan of ${title}.` : `### Purpose\nMulti-folder scan combining ${folders.join(", ")}.`,
    things,
    connections: [],
    legend: [],
    layout
  };
}

/** One scan read and its graph made: the scan as stored, with the name it computes from its own contents, and its files as `graphOf` gives them. */
interface ReadScan {
  scan: Scan & { name: string };
  graph: LiveDocGraph;
}

/**
 * The turns a long opening gives the page, and the work said as it goes: a turn about every {@link SLICE_MS}, and at
 * the start and the end, with `step` told the work done of the whole then.
 */
function turns(options: HydrateStoredScanOptions, total: () => number): (done: number, now?: boolean) => Promise<void> {
  let since = -Infinity;
  return async (done, now = false) => {
    if (!now && performance.now() - since < SLICE_MS) return;
    await options.step?.(done, total());
    await pageTurn();
    since = performance.now();
  };
}

/**
 * Reads one scan's bytes and makes its graph, in slices: a section of records (256 files) at a time, then the graph a
 * file at a time for about a frame's length. `said` is told the work done, in files' worth: each section read as the
 * files it holds, then each file of the graph; `sized` is told how much there is once the reading says.
 */
async function readGraphInTurns(bytes: Uint8Array, refusal: (reason: string) => ExplorerRefusal, sized: (files: number) => void, said: (done: number) => Promise<void>): Promise<ReadScan> {
  let reading = CHUNK;
  const read = await readScan(bytes, {
    step: (done, sections) => {
      reading = sections * CHUNK;
      sized(reading);
      return said(done * CHUNK);
    }
  });
  if (!read.ok) {
    throw refusal(read.reason);
  }
  const view = graphViewOf(read.value);
  const files = view.paths.length;
  sized(files);
  const made = Object.create(null) as Record<string, GraphFile>;
  for (let i = 0; i < files; i += 1) {
    made[view.paths[i]] = view.file(view.paths[i])!;
    await said(reading + i + 1);
  }
  return { scan: read.value, graph: { root: view.root, files: made } };
}

/** Every scan's left-out counts together, one entry for each reason and detail: counts only, and no word of ours. */
function leftOutTogether(scans: ReadonlyArray<{ head: { leftOut: readonly LeftOut[] } }>): LeftOut[] {
  const together = new Map<string, LeftOut>();
  for (const scan of scans) {
    for (const entry of scan.head.leftOut) {
      const key = `${entry.reason}\u0000${entry.detail}`;
      const held = together.get(key);
      if (held) held.count += entry.count;
      else together.set(key, { ...entry });
    }
  }
  return [...together.values()].filter((entry) => entry.count > 0);
}

/**
 * Opens one scan or several: verifies each scan's bytes, makes each scan's graph, joins them with the engine's one
 * join, and makes the board the World Map draws. No scan's bytes are changed, and none is written into another: what
 * the join added is in `joined` and marked in the graph, and what it could not join is in `unjoined`.
 *
 * - **Names.** Each folder's name is made one safe path segment and told apart from the others without regard to case
 *   (`app`, `app-2`). Naming the names it gives back again changes nothing, so a saved copy opens as it was saved.
 * - **One scan** keeps its own paths, from its own root, and its board's one piece comes `From: .`.
 * - **The same scan twice** is refused ({@link DuplicateFolderScanError}), by the name each scan computes from its
 *   own contents.
 *
 * The join itself is one task: it holds each name against the few doors that could answer it (`estateGraph.ts`), and
 * was not seen to need turns of its own on the folders measured.
 *
 * @throws {@link ExplorerRefusal} when a scan's bytes are refused, when there is none, and for the same scan twice.
 */
export async function hydrateEstate(scans: readonly NamedStoredScan[], options: HydrateStoredScanOptions = {}): Promise<HydratedEstate> {
  if (scans.length === 0) {
    throw new ExplorerRefusal("There is no scan to open.");
  }
  const several = scans.length > 1;
  // The work of the whole, in a scan's bytes until its files are known: each scan read and its graph made, then the
  // joined graph's projection, which is the larger part (`STEPS_A_FILE` to a file).
  const bytesOfAll = scans.reduce((sum, scan) => sum + scan.bytes.byteLength, 0) || 1;
  const SHARE = 1_000_000;
  const readShare = (2 * SHARE) / (2 + STEPS_A_FILE);
  const total = (): number => SHARE;
  const said = turns(options, total);
  await said(0, true);

  const usedLower = new Set<string>();
  const byIdentity = new Map<string, string>();
  const opened: Array<{ name: string; bytes: Uint8Array; read: ReadScan }> = [];
  let bytesBefore = 0;
  for (const input of scans) {
    let size = CHUNK;
    const read = await readGraphInTurns(
      input.bytes,
      (reason) => new ExplorerRefusal(several ? `The scan for ${input.folderName || "a folder"} could not be read: ${reason}` : `The saved scan could not be opened: ${reason}`),
      (files) => {
        size = files;
      },
      // A scan's reading and its graph are each its files' worth: together twice that, of this scan's share by its bytes.
      (done) => said(Math.floor(readShare * ((bytesBefore + input.bytes.byteLength * Math.min(1, done / (2 * size))) / bytesOfAll)))
    );
    bytesBefore += input.bytes.byteLength;
    const safe = sanitizeFolderRootName(input.folderName);
    const name = several ? disambiguateFolderName(safe, usedLower) : safe;
    const same = byIdentity.get(read.scan.name);
    if (same !== undefined) {
      throw new DuplicateFolderScanError(name, same);
    }
    byIdentity.set(read.scan.name, name);
    opened.push({ name, bytes: input.bytes, read });
  }

  // One scan is its own graph. Several are joined: each scan's files under its folder's name, and the join's links marked.
  const estate: EstateGraph = deriveEstateGraph(
    opened.map(({ name, read }) => ({
      folder: several ? name : "",
      graph: read.graph,
      scanner: read.scan.head.scanner,
      leftOut: read.scan.head.leftOut,
      ...(read.scan.head.nestedRepositories && read.scan.head.nestedRepositories.length > 0
        ? { nestedRepositories: read.scan.head.nestedRepositories }
        : {}),
      name: read.scan.name
    })),
    { root: opened[0].read.graph.root }
  );
  const { scans: scanFacts, joined, unjoined, scanHash, ...graph } = estate;
  const files = Object.keys(graph.files).length || 1;
  await explorerGraphInTurns(graph, (done) => said(Math.floor(readShare + (SHARE - readShare) * Math.min(1, done / (STEPS_A_FILE * files)))), SLICE_MS);
  await said(SHARE, true);

  const nestedRepositories = mergeNestedRepositories(scanFacts);

  const names = opened.map((each) => each.name);
  const knownName = !several && scans[0].folderName.trim().length > 0;
  const bundle: StaticExplorerData = {
    graph,
    // What the scans say of what they left out, counts only, for Knowledge Sources to say.
    leftOut: several ? leftOutTogether(opened.map((each) => each.read.scan)) : opened[0].read.scan.head.leftOut,
    // Each scan's own facts, as the join gives them: nothing here is counted a second time.
    scans: scanFacts,
    ...(nestedRepositories.length > 0 ? { nestedRepositories } : {}),
    // The tag of these scans, from the names of the bytes read here, and never from a copy's metadata.
    ...(scanHash !== undefined ? { scanHash } : {}),
    ...(knownName ? { folderName: names[0] } : {}),
    board: { path: SYNTHESIZED_BOARD_PATH, text: renderBoard(synthesizeBoard(names, graph, options.stands)) }
  };
  return {
    bundle,
    scans: opened.map(({ name, bytes }) => ({ folderName: name, bytes })),
    joined: joined ?? [],
    unjoined: unjoined ?? []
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
    if (Array.isArray(record.folders)) {
      const folders = record.folders.filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0);
      if (folders.length > 0) meta.folders = folders;
    }
    if (record.board && typeof record.board === "object") {
      const { path, text } = record.board as Partial<BundledBoard>;
      if (portablePath(path) && typeof text === "string") meta.board = { path, text };
    }
    if (Array.isArray(record.sampleRoots)) {
      const roots = record.sampleRoots.filter(portablePath);
      if (roots.length) meta.sampleRoots = roots;
    }
    if (Array.isArray(record.layout)) {
      const layout = (record.layout as Partial<Placement>[]).flatMap((place) => place && typeof place.name === "string" && Number.isFinite(place.x) && Number.isFinite(place.y) ? [{ name: place.name, x: place.x!, y: place.y! }] : []);
      if (layout.length) meta.layout = layout;
    }
    if (typeof record.readOnly === "boolean") meta.readOnly = record.readOnly;
    if (typeof record.blankScannerHref === "string") meta.blankScannerHref = record.blankScannerHref;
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

/** Carried workspace Markdown documents embedded in a single-file HTML copy. */
export interface EmbeddedBundledDocs {
  bundledMarkdown: Record<string, string>;
  bundledMarkdownTree?: BundledMarkdownTreeNode;
  relatedDocLinks?: RelatedDocLink[];
}

/**
 * Reads carried Markdown documents from `#live-docs-bundled-docs`, validating every path as workspace-portable,
 * or returns `null` when the page carries none.
 */
export function readEmbeddedBundledDocs(doc: Document = document): EmbeddedBundledDocs | null {
  const raw = doc.getElementById(BUNDLED_DOCS_ELEMENT_ID)?.textContent?.trim();
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const record = parsed as Record<string, unknown>;
    if (!record.bundledMarkdown || typeof record.bundledMarkdown !== "object" || Array.isArray(record.bundledMarkdown)) {
      return null;
    }
    const bundledMarkdown: Record<string, string> = Object.create(null) as Record<string, string>;
    let count = 0;
    for (const [docPath, content] of Object.entries(record.bundledMarkdown as Record<string, unknown>)) {
      if (portablePath(docPath) && typeof content === "string") {
        bundledMarkdown[docPath] = content;
        count += 1;
      }
    }
    if (count === 0) return null;

    const bundledMarkdownTree = record.bundledMarkdownTree && typeof record.bundledMarkdownTree === "object" && !Array.isArray(record.bundledMarkdownTree)
      ? record.bundledMarkdownTree as BundledMarkdownTreeNode
      : undefined;

    let relatedDocLinks: RelatedDocLink[] | undefined;
    if (Array.isArray(record.relatedDocLinks)) {
      const validLinks = record.relatedDocLinks.filter((entry): entry is RelatedDocLink => {
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) return false;
        const candidate = entry as Partial<RelatedDocLink>;
        return portablePath(candidate.sourceId)
          && portablePath(candidate.targetPath)
          && (candidate.direction === "cites" || candidate.direction === "cited-by");
      });
      if (validLinks.length > 0) relatedDocLinks = validLinks;
    }

    return {
      bundledMarkdown,
      ...(bundledMarkdownTree ? { bundledMarkdownTree } : {}),
      ...(relatedDocLinks ? { relatedDocLinks } : {})
    };
  } catch {
    return null;
  }
}

/**
 * Reads an embedded `history.fpk` companion lazily from `#live-docs-history` (and its compact head from
 * `#live-docs-history-head`) without decoding the full base64 payload upfront, or returns `null` when absent.
 */
export function readEmbeddedHistory(doc: Document = document): { source: ByteRangeSource; head?: HistoryHead } | null {
  const dataEl = doc.getElementById(HISTORY_ELEMENT_ID);
  const raw = dataEl?.textContent;
  if (!raw || raw.trim().length === 0) return null;
  let head: HistoryHead | undefined;
  const headText = doc.getElementById(HISTORY_HEAD_ELEMENT_ID)?.textContent?.trim();
  if (headText) {
    try {
      const parsed = JSON.parse(headText) as Partial<HistoryHead>;
      if (parsed && typeof parsed === "object" && typeof parsed.commits === "number" && parsed.first && parsed.last) {
        head = parsed as HistoryHead;
      }
    } catch {
      // Ignore malformed optional head cache; openHistoryPack verifies the binary HEAD frame authoritatively.
    }
  }
  return { source: base64ByteRangeSource(raw), ...(head ? { head } : {}) };
}

/** How the one scene is read that a page carries prepared, when somebody asks for it; `null` where the page carries none. */
export function readEmbeddedScene(doc: Document = document): (() => Promise<unknown>) | null {
  const raw = doc.getElementById(SCENE_ELEMENT_ID)?.textContent?.trim();
  return raw ? async () => JSON.parse(new TextDecoder().decode(await unpackedBlock(raw))) as unknown : null;
}

/**
 * The id of the data block that holds one of a page's scans: the first folder's is {@link STORED_SCAN_ELEMENT_ID}
 * itself, as a page of one scan has always had it, and each further folder's is that with its number (`-2`, `-3`).
 */
export function storedScanBlockId(index: number): string {
  return index === 0 ? STORED_SCAN_ELEMENT_ID : `${STORED_SCAN_ELEMENT_ID}-${index + 1}`;
}

/** The scans a page carries, each folder's its own bytes, and the page's metadata. */
export interface EmbeddedScanSet {
  /** One scan, or one for each of `meta.folders` in their order. */
  scans: readonly NamedStoredScan[];
  meta: EmbeddedScanMeta;
}

/**
 * Reads every scan a page carries, from `#live-docs-stored-scan` and the blocks numbered after it, with the page's
 * metadata from `#live-docs-scan-meta`; `null` when the page carries none.
 *
 * @throws {@link ExplorerRefusal} when a block is not base64, and when the page names more or fewer folders than it holds scans.
 */
export function readEmbeddedScans(doc: Document = document): EmbeddedScanSet | null {
  const blockOf = (index: number): Uint8Array | null => {
    const raw = doc.getElementById(storedScanBlockId(index))?.textContent?.trim();
    if (!raw) return null;
    try {
      return base64ToBytes(raw);
    } catch {
      throw new ExplorerRefusal("The saved scan could not be opened: the embedded data is not valid base64.");
    }
  };
  const first = blockOf(0);
  if (!first) return null;
  const meta = parseEmbeddedMeta(doc.getElementById(SCAN_META_ELEMENT_ID)?.textContent);
  const folders = meta.folders && meta.folders.length >= 2 ? meta.folders : null;
  if (!folders) {
    if (blockOf(1)) throw new ExplorerRefusal("The saved copy holds more scans than it names folders, and was not opened.");
    return { scans: [{ folderName: meta.folderName ?? "", bytes: first }], meta };
  }
  const scans: NamedStoredScan[] = [];
  for (const [index, folderName] of folders.entries()) {
    const bytes = index === 0 ? first : blockOf(index);
    if (!bytes) throw new ExplorerRefusal(`The saved copy names ${folders.length} folders and holds ${index} scans, and was not opened.`);
    scans.push({ folderName, bytes });
  }
  if (blockOf(folders.length)) throw new ExplorerRefusal("The saved copy holds more scans than it names folders, and was not opened.");
  return { scans, meta };
}

/** Ensures `#live-docs-stored-scan` and `#live-docs-scan-meta` exist on a cloned root, empty, with no numbered block left from a page of several folders, and returns `<body>`. */
function ensureScanBlocks(clone: HTMLElement): HTMLElement {
  const doc = clone.ownerDocument;
  const body = clone.querySelector<HTMLElement>("body") ?? clone;

  let dataEl = clone.querySelector<HTMLElement>(`#${STORED_SCAN_ELEMENT_ID}`);
  let metaEl = clone.querySelector<HTMLElement>(`#${SCAN_META_ELEMENT_ID}`);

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
  dataEl.textContent = "";
  metaEl.textContent = "";
  // The page this is a copy of may itself hold several folders' scans: its numbered blocks go, and the copy's own are written.
  for (let index = 1; ; index += 1) {
    const numbered = clone.querySelector<HTMLElement>(`#${storedScanBlockId(index)}`);
    if (!numbered) break;
    numbered.remove();
  }
  return body;
}

/** What a saved copy is made of: its scans, each folder's its own, and its metadata. Only the scan opened with the page can carry that page's board, sample folders and history. */
export interface ScanForCopy {
  /** One scan, or one for each of `meta.folders` in their order. */
  scans: readonly NamedStoredScan[];
  meta: EmbeddedScanMeta;
  /** Set at startup only. A newly chosen .fpk can have the same name and even the same bytes. */
  fromPage?: boolean;
}

/** Only the scan set opened with the page can reuse that page's board, sample folders, bundled documents, history and prepared scene. */
export function usesPageAttachments(scan: Pick<ScanForCopy, "meta" | "fromPage">): boolean {
  return scan.fromPage === true;
}

/**
 * Fills a page's data blocks with scans, each folder's scan in a block of its own, and its metadata block. Text in,
 * text out: the page's script is not touched, so its hash is the same for a blank page and one of any number of scans.
 *
 * The first scan goes into `#live-docs-stored-scan`, so that a page of one scan is byte for byte what it has always
 * been; each further scan goes into a block of its own right after it ({@link storedScanBlockId}). No scan's bytes are
 * changed and none is combined with another. With no scans both blocks are emptied: a blank page.
 *
 * @param html - The page's text, holding both blocks, which stand before the page's script. Blocks numbered after the
 * first are replaced, as on a page that was itself a copy of several folders.
 * @throws When the text holds no block for a scan or none for the metadata.
 */
export function fillCopyScans(html: string, scans: readonly NamedStoredScan[], meta: EmbeddedScanMeta): string {
  // A block by its id, whatever else its tag carries: non-executable data, whose text holds no `<`.
  const block = (id: string): RegExp => new RegExp(`(<script\\b(?:[^>]*\\s)?id="${id}"[^>]*>)[^<]*(</script>)`, "u");
  let filled = html;
  for (let index = 1; ; index += 1) {
    const numbered = new RegExp(`\\s*\\x3cscript\\b(?:[^>]*\\s)?id="${storedScanBlockId(index)}"[^>]*>[^<]*\\x3c/script>`, "u");
    if (!numbered.test(filled)) break;
    filled = filled.replace(numbered, "");
  }
  if (!block(STORED_SCAN_ELEMENT_ID).test(filled) || !block(SCAN_META_ELEMENT_ID).test(filled)) {
    throw new Error("The page has no place for a scan: its data blocks are missing.");
  }
  const further = scans.slice(1).map((scan, at) => `\x3cscript id="${storedScanBlockId(at + 1)}" type="application/octet-stream">${bytesToBase64(scan.bytes)}\x3c/script>`).join("");
  // A function for each replacement, so that no `$` of the text put in is read as a pattern.
  filled = filled.replace(block(STORED_SCAN_ELEMENT_ID), (_whole, open: string, close: string) => `${open}${scans.length > 0 ? bytesToBase64(scans[0].bytes) : ""}${close}${further}`);
  return filled.replace(block(SCAN_META_ELEMENT_ID), (_whole, open: string, close: string) => `${open}${scans.length > 0 ? escapeJsonForScript(meta) : ""}${close}`);
}

function fillCopy(clone: HTMLElement, scan: ScanForCopy | null, readOnly: boolean): string {
  const body = ensureScanBlocks(clone);
  const meta: EmbeddedScanMeta | undefined = scan ? { ...scan.meta, source: "saved" } : undefined;
  if (!scan || !usesPageAttachments(scan)) {
    clone.querySelector(`#${HISTORY_ELEMENT_ID}`)?.remove();
    clone.querySelector(`#${HISTORY_HEAD_ELEMENT_ID}`)?.remove();
    clone.querySelector(`#${SCENE_ELEMENT_ID}`)?.remove();
    clone.querySelector(`#${BUNDLED_DOCS_ELEMENT_ID}`)?.remove();
    if (meta) {
      delete meta.board;
      delete meta.sampleRoots;
    }
  }
  if (readOnly && meta) {
    meta.readOnly = true;
    body.setAttribute(READ_ONLY_SHARE_ATTR, "true");
  } else {
    if (meta) delete meta.readOnly;
    body.removeAttribute(READ_ONLY_SHARE_ATTR);
  }
  const titleEl = clone.querySelector("title");
  if (titleEl) titleEl.textContent = meta?.folderName ? `${meta.folderName} — Live Documentation` : "Live Documentation";
  return fillCopyScans(`<!DOCTYPE html>\n${clone.outerHTML}`, scan?.scans ?? [], meta ?? {});
}

/** Save this scan or make a blank scanner. The pristine executable script keeps its original CSP hash. */
export function serializeSelfContainedHtml(pristineRoot: HTMLElement, scan: ScanForCopy | null): string {
  return fillCopy(pristineRoot.cloneNode(true) as HTMLElement, scan, false);
}

/** Save a lightweight share with the same executable script and no scan worker or grammar blocks. */
export function serializeReadOnlyShareHtml(pristineRoot: HTMLElement, scan: ScanForCopy): string {
  const clone = pristineRoot.cloneNode(true) as HTMLElement;
  clone.querySelector(`#${SCAN_WORKER_ELEMENT_ID}`)?.remove();
  for (const grammarEl of Array.from(clone.querySelectorAll("script[data-grammar]"))) grammarEl.remove();
  return fillCopy(clone, scan, true);
}
