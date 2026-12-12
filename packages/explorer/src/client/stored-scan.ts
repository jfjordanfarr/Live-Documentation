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

import { renderBoard, type Board, type Thing } from "@live-documentation/engine/live-docs/board";
import { deriveBoardGraph, type BoardGraph } from "@live-documentation/engine/live-docs/boardGraph";
import { indexCrossScanTargets, matchCrossScanTargets, type CrossScanFileLike } from "@live-documentation/engine/live-docs/estateGraph";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import type { HistoryHead } from "@live-documentation/engine/live-docs/history/format";
import { PROJECT_KINDS } from "@live-documentation/engine/live-docs/openings";
import {
  CHUNK,
  comparePaths,
  graphViewOf,
  KEPT_NAME_KINDS,
  readScan,
  writeScan,
  type GraphFile,
  type LeftOut,
  type Scan,
  type StoredDependency,
  type StoredFile,
  type StoredReference,
  type StoredSymbol
} from "@live-documentation/stored-form";
import { base64ByteRangeSource, type ByteRangeSource } from "@live-documentation/stored-form/history";

import { explorerGraphInTurns, STEPS_A_FILE } from "../shared/graph";
import type { BundledBoard, StaticExplorerData } from "../shared/staticExplorerData";
import { ExplorerRefusal } from "./errors";
import { SCAN_WORKER_ELEMENT_ID } from "./worker-block";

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
  /** Display name of the scanned root folder (or joined root names for multi-folder scans). */
  folderName?: string;
  /** Ordered root folder names when this scan combines multiple folders into one World Map. */
  folders?: string[];
  /** True when saved as a lightweight read-only share HTML snapshot without the scan worker or WASM grammars. */
  readOnly?: boolean;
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

/** DOM id of the non-executable base64 block holding an embedded `history.fpk` companion (read lazily via O(1) slicing). */
export const HISTORY_ELEMENT_ID = "live-docs-history";

/** DOM id of the non-executable JSON block holding the embedded history's compact {@link HistoryHead}. */
export const HISTORY_HEAD_ELEMENT_ID = "live-docs-history-head";

/** Body attribute marking a lightweight read-only share snapshot (no scanner worker, grammars, or scan chrome). */
export const READ_ONLY_SHARE_ATTR = "data-read-only-share";

/** One scan handed to {@link mergeStoredScans}. */
export interface StoredScanInput {
  /** Display name of the scanned folder. */
  folderName: string;
  /** Verified stored-form `.fpk` bytes for this scan. */
  bytes: Uint8Array;
  /**
   * Existing root folder names when `bytes` is already a merged multi-folder scan, so adding another folder extends
   * the existing roots without double-prefixing paths.
   */
  folders?: readonly string[];
}

/** Options controlling {@link hydrateStoredScan}. */
export interface HydrateStoredScanOptions {
  /** Progress callback receiving `(done, total)` work units across reading, graph assembly, and Explorer projection. */
  step?: (done: number, total: number) => void | Promise<void>;
  /** Root folder names for a multi-folder scan; when two or more folders are present, synthesizes a World Map board. */
  folders?: readonly string[];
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

/** Rewrites every internal canonical path inside a {@link StoredFile} using `mapPath`. */
function rewriteStoredFile(
  file: StoredFile,
  mapPath: (p: string) => string
): StoredFile {
  const mapRefs = (refs: StoredReference[]): StoredReference[] =>
    refs.map((ref) =>
      ref.role === "Parameters"
        ? {
            role: "Parameters" as const,
            parameters: ref.parameters.map((param) => ({
              name: param.name,
              types: param.types.map((t) => (t.to !== undefined ? { ...t, to: mapPath(t.to) } : { ...t }))
            }))
          }
        : {
            role: ref.role,
            types: ref.types.map((t) => (t.to !== undefined ? { ...t, to: mapPath(t.to) } : { ...t }))
          }
    );

  const symbols: StoredSymbol[] = file.symbols.map((sym) => ({
    ...sym,
    flags: [...sym.flags],
    ...(sym.openings ? { openings: sym.openings.map((o) => ({ ...o })) } : {}),
    ...(sym.contracts ? { contracts: sym.contracts.map((c) => ({ ...c })) } : {}),
    references: mapRefs(sym.references),
    sections: sym.sections.map((sec) => ({ title: sec.title, body: [...sec.body] })),
    documentation: sym.documentation.map((doc) => (doc.to !== undefined ? { ...doc, to: mapPath(doc.to) } : { ...doc }))
  }));

  const dependencies: StoredDependency[] = file.dependencies.map((dep) => ({
    ...dep,
    ...(dep.to !== undefined ? { to: mapPath(dep.to) } : {}),
    ...(dep.symbols ? { symbols: [...dep.symbols] } : {}),
    qualifiers: [...dep.qualifiers]
  }));

  return {
    ...file,
    codePath: mapPath(file.codePath),
    entries: file.entries.map((entry) => ({
      ...entry,
      ...(entry.symbol ? { symbol: { ...entry.symbol } } : {}),
      ...(entry.declarer !== undefined ? { declarer: mapPath(entry.declarer) } : {})
    })),
    symbols,
    dependencies,
    ...(file.citedBy ? { citedBy: file.citedBy.map(mapPath) } : {}),
    ...(file.reExports ? { reExports: file.reExports.map((r) => ({ ...r, flags: [...r.flags], ...(r.from ? { from: { ...r.from, to: mapPath(r.from.to) } } : {}) })) } : {}),
    ...(file.unreadLines ? { unreadLines: file.unreadLines.map((u) => ({ ...u })) } : {}),
    ...(file.leftUnlinked ? { leftUnlinked: file.leftUnlinked.map((g) => ({ reason: g.reason, names: [...g.names] })) } : {})
  };
}

/**
 * Connects cross-folder openings, contracts, addresses, SQL objects, and .NET project references between independently
 * scanned folders inside a merged `StoredFile[]`, delegating directly to the engine's canonical cross-scan matcher
 * (`packages/engine/src/live-docs/estateGraph.ts`) so there is one implementation of cross-scan linking.
 */
function linkCrossFolderDependencies(files: StoredFile[], scanOf: ReadonlyMap<string, number>): void {
  const filesByPath = new Map<string, CrossScanFileLike>(files.map((file) => [file.codePath, file]));
  const crossIndex = indexCrossScanTargets(files, scanOf);

  for (const file of files) {
    const scan = scanOf.get(file.codePath)!;
    const dotnetProject = file.symbols.some((symbol) => PROJECT_KINDS.has(symbol.kind));
    const landed = new Set(file.dependencies.map((dep) => `${dep.to ?? ""}\u0000${dep.toSymbol ?? ""}\u0000${dep.label}`));
    const additions: StoredDependency[] = [];

    for (const dep of file.dependencies) {
      const basis = dep.qualifiers.find((q): q is "contract" | "configuration" => q === "contract" || q === "configuration");
      const opening = dep.to === undefined ? dep.qualifiers.find((q) => KEPT_NAME_KINDS.has(q)) : undefined;
      const { targets } = matchCrossScanTargets(
        {
          label: dep.label,
          basis,
          opening,
          to: dep.to,
          toSymbol: dep.toSymbol,
          isLinked: dep.to !== undefined
        },
        file,
        scan,
        dotnetProject,
        filesByPath,
        crossIndex
      );

      for (const target of targets) {
        const key = `${target.file}\u0000${target.slug ?? ""}\u0000${dep.label}`;
        if (landed.has(key)) continue;
        landed.add(key);
        if (dep.to === undefined) {
          dep.to = target.file;
          if (target.slug !== undefined) dep.toSymbol = target.slug;
          else delete dep.toSymbol;
        } else {
          // Construct explicitly rather than spreading `dep` so a `toSymbol` set on the first target (or on an
          // already home-linked route call) never leaks onto subsequent targets that carry no symbol slug.
          additions.push({
            label: dep.label,
            to: target.file,
            ...(target.slug !== undefined ? { toSymbol: target.slug } : {}),
            ...(dep.symbols ? { symbols: [...dep.symbols] } : {}),
            qualifiers: [...dep.qualifiers]
          });
        }
      }
    }

    if (additions.length > 0) {
      file.dependencies.push(...additions);
    }
  }
}

/** Combines `ScanHead.leftOut` counts across merged scans without ever introducing excluded paths or patterns. */
function mergeLeftOutEntries(allLeftOut: ReadonlyArray<readonly LeftOut[]>, folderCount: number): LeftOut[] {
  const byReason = new Map<string, { count: number; details: Set<string> }>();
  for (const list of allLeftOut) {
    for (const entry of list) {
      const bucket = byReason.get(entry.reason) ?? { count: 0, details: new Set<string>() };
      bucket.count += entry.count;
      bucket.details.add(entry.detail);
      byReason.set(entry.reason, bucket);
    }
  }
  const merged: LeftOut[] = [];
  for (const [reason, bucket] of byReason) {
    if (bucket.count <= 0) continue;
    const detail = bucket.details.size === 1 ? [...bucket.details][0] : `across ${folderCount} folders`;
    merged.push({ reason, count: bucket.count, detail });
  }
  return merged;
}

/**
 * Merges two or more independently scanned `.fpk` stored-form payloads into ONE canonical `.fpk` stored-form binary
 * ("One source of facts": no private JSON side-channel for multi-folder graphs).
 *
 * @remarks
 * - Disambiguates colliding root folder names case-insensitively (`app`, `app-2`, ...).
 * - Prefixes every file path and internal target inside each single-folder scan with `<folderRoot>/`, and preserves
 *   existing root prefixes when extending an already-merged multi-folder scan.
 * - Links cross-folder openings (HTTP routes, SOAP/WCF contracts, configuration addresses, SQL objects, and .NET
 *   projects) so `deriveBoardGraph` automatically draws interactive World Map roads between scanned folders.
 */
export async function mergeStoredScans(
  scans: ReadonlyArray<StoredScanInput>
): Promise<{ bytes: Uint8Array; folders: string[] }> {
  if (scans.length === 0) {
    throw new ExplorerRefusal("Cannot combine zero scans.");
  }

  const decoded: Array<{ input: StoredScanInput; scan: Scan }> = [];
  for (const input of scans) {
    const read = await readScan(input.bytes);
    if (!read.ok) {
      throw new ExplorerRefusal(`The scan for ${input.folderName} could not be read: ${read.reason}`);
    }
    decoded.push({ input, scan: read.value });
  }

  const usedLower = new Set<string>();
  const folders: string[] = [];
  const mergedFiles: StoredFile[] = [];
  const scanOf = new Map<string, number>();
  let nextPartition = 0;

  for (const { input, scan } of decoded) {
    const existingRoots = input.folders && input.folders.length >= 2 ? input.folders : null;
    if (existingRoots) {
      // Extending an already-merged multi-folder scan: preserve its per-folder partitions without double-prefixing.
      const remap = new Map<string, { nextRoot: string; partition: number }>();
      for (const oldRoot of existingRoots) {
        const sanitized = sanitizeFolderRootName(oldRoot);
        const nextRoot = disambiguateFolderName(sanitized, usedLower);
        const partition = nextPartition++;
        folders.push(nextRoot);
        remap.set(oldRoot, { nextRoot, partition });
      }
      const fallbackPartition = remap.values().next().value?.partition ?? nextPartition++;
      const remapPath = (p: string): string => {
        const slash = p.indexOf("/");
        if (slash !== -1) {
          const head = p.slice(0, slash);
          const entry = remap.get(head);
          if (entry) return entry.nextRoot === head ? p : `${entry.nextRoot}${p.slice(slash)}`;
        }
        return p;
      };
      for (const file of scan.files) {
        const slash = file.codePath.indexOf("/");
        const head = slash === -1 ? "" : file.codePath.slice(0, slash);
        const entry = remap.get(head);
        const rewritten = rewriteStoredFile(file, remapPath);
        mergedFiles.push(rewritten);
        scanOf.set(rewritten.codePath, entry?.partition ?? fallbackPartition);
      }
    } else {
      const folderRoot = disambiguateFolderName(sanitizeFolderRootName(input.folderName), usedLower);
      const partition = nextPartition++;
      folders.push(folderRoot);
      const prefixPath = (p: string): string => `${folderRoot}/${p}`;
      for (const file of scan.files) {
        const rewritten = rewriteStoredFile(file, prefixPath);
        mergedFiles.push(rewritten);
        scanOf.set(rewritten.codePath, partition);
      }
    }
  }

  linkCrossFolderDependencies(mergedFiles, scanOf);
  mergedFiles.sort((a, b) => comparePaths(a.codePath, b.codePath));

  const firstHead = decoded[0].scan.head;
  const mergedScan: Scan = {
    head: {
      root: firstHead.root,
      scanner: firstHead.scanner,
      leftOut: mergeLeftOutEntries(
        decoded.map((entry) => entry.scan.head.leftOut),
        folders.length
      )
    },
    files: mergedFiles
  };

  const written = await writeScan(mergedScan);
  if (!written.ok) {
    throw new ExplorerRefusal(`Could not save the combined scan: ${written.reason}`);
  }
  return { bytes: written.value, folders };
}

/**
 * Synthesizes a canonical World Map {@link Board} (one piece per root folder) and derives its {@link BoardGraph}
 * through the engine's own {@link deriveBoardGraph}.
 */
export function synthesizeMultiFolderBoard(
  folders: readonly string[],
  graph: LiveDocGraph
): { board: Board; boardGraph: BoardGraph; bundledBoard: BundledBoard } {
  const usedNames = new Set<string>();
  const things: Thing[] = folders.map((folder) => ({
    name: boardThingNameOf(folder, usedNames),
    from: folder,
    serves: [],
    holds: []
  }));
  const title = folders.join(" + ").replace(/[\r\n]+/gu, " ").trim() || "Multi-folder map";
  const board: Board = {
    title,
    layer: 3,
    authored: `### Purpose\nMulti-folder scan combining ${folders.join(", ")}.`,
    things,
    connections: [],
    legend: [],
    layout: []
  };
  const boardPath = "board.md";
  const boardGraph = deriveBoardGraph(board, graph, boardPath);
  return {
    board,
    boardGraph,
    bundledBoard: { path: boardPath, text: renderBoard(board) }
  };
}

/**
 * Verifies raw stored-form (`.fpk`) bytes with {@link readScan} and projects them to {@link StaticExplorerData}, the
 * graph `graphOf` derives, made through {@link graphViewOf}. When `options.folders` carries two or more root folders,
 * synthesizes a canonical World Map board and derives its {@link BoardGraph} via {@link deriveBoardGraph}. Between
 * slices the page is given a turn, and `step` is told the work done of the whole, to draw it. Throws
 * {@link ExplorerRefusal} when the bytes are refused.
 */
export async function hydrateStoredScan(
  bytes: Uint8Array,
  options: HydrateStoredScanOptions = {}
): Promise<{ data: StaticExplorerData; scan: Scan; boardGraph?: BoardGraph }> {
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
  const graph: LiveDocGraph = { root: view.root, files: made };
  await explorerGraphInTurns(graph, (done) => said(reading + files + done), SLICE_MS);
  await said(total(), true);

  let board: BundledBoard | undefined;
  let boardGraph: BoardGraph | undefined;
  const folders = options.folders?.filter((folder) => folder.trim().length > 0);
  if (folders && folders.length >= 2) {
    const synthesized = synthesizeMultiFolderBoard(folders, graph);
    board = synthesized.bundledBoard;
    boardGraph = synthesized.boardGraph;
  }

  return {
    // What the scan says of what it left out, counts only, for Knowledge Sources to say.
    data: { graph, leftOut: read.value.head.leftOut, ...(board ? { board } : {}) },
    scan: read.value,
    ...(boardGraph ? { boardGraph } : {})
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
    if (typeof record.readOnly === "boolean") meta.readOnly = record.readOnly;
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

/** Ensures `#live-docs-stored-scan` and `#live-docs-scan-meta` exist on a cloned root and returns them alongside `<body>`. */
function ensureScanBlocks(clone: HTMLElement): { body: HTMLElement; dataEl: HTMLElement; metaEl: HTMLElement } {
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

  return { body, dataEl, metaEl };
}

/**
 * Produces a complete self-contained Portable Workbench HTML document from the startup pristine root clone: populates
 * `#live-docs-stored-scan` and `#live-docs-scan-meta` when saving a filled copy, or clears both when saving a blank
 * scanner copy. Because the executable `<script>` text is never touched, every saved copy keeps the exact same SHA-256
 * CSP hash.
 */
export function serializeSelfContainedHtml(
  pristineRoot: HTMLElement,
  payload: { bytes: Uint8Array; meta: EmbeddedScanMeta } | null
): string {
  const clone = pristineRoot.cloneNode(true) as HTMLElement;
  const { body, dataEl, metaEl } = ensureScanBlocks(clone);
  if (typeof body.removeAttribute === "function") {
    body.removeAttribute(READ_ONLY_SHARE_ATTR);
  }

  const titleEl = clone.querySelector("title");
  if (payload) {
    const cleanMeta: EmbeddedScanMeta = { ...payload.meta };
    delete cleanMeta.readOnly;
    dataEl.textContent = bytesToBase64(payload.bytes);
    metaEl.textContent = escapeJsonForScriptTag(cleanMeta);
    if (titleEl && cleanMeta.folderName) {
      titleEl.textContent = `${cleanMeta.folderName} \u2014 Live Documentation`;
    }
  } else {
    dataEl.textContent = "";
    metaEl.textContent = "";
    clone.querySelector(`#${HISTORY_ELEMENT_ID}`)?.remove();
    clone.querySelector(`#${HISTORY_HEAD_ELEMENT_ID}`)?.remove();
    if (titleEl) {
      titleEl.textContent = "Live Documentation";
    }
  }

  return `<!DOCTYPE html>\n${clone.outerHTML}`;
}

/**
 * Produces a lightweight Read-Only Share HTML snapshot (~2.3 MB) from the startup pristine root clone for sharing
 * static architecture maps on SharePoint or Teams.
 *
 * @remarks
 * Removes `#live-docs-scan-worker` and every `<script data-grammar="...">` block (cutting ~3.5 MB), marks `<body>`
 * with `data-read-only-share="true"`, and embeds the `.fpk` payload with `{ ...meta, readOnly: true, source: "saved" }`.
 * Because the executable `<script>` text is untouched, the saved file keeps the exact same SHA-256 CSP hash with zero
 * server rebuild.
 */
export function serializeReadOnlyShareHtml(
  pristineRoot: HTMLElement,
  bytes: Uint8Array,
  meta: EmbeddedScanMeta
): string {
  const clone = pristineRoot.cloneNode(true) as HTMLElement;
  clone.querySelector(`#${SCAN_WORKER_ELEMENT_ID}`)?.remove();
  for (const grammarEl of Array.from(clone.querySelectorAll("script[data-grammar]"))) {
    grammarEl.remove();
  }

  const { body, dataEl, metaEl } = ensureScanBlocks(clone);
  body.setAttribute(READ_ONLY_SHARE_ATTR, "true");

  const shareMeta: EmbeddedScanMeta = {
    ...meta,
    source: "saved",
    readOnly: true
  };
  dataEl.textContent = bytesToBase64(bytes);
  metaEl.textContent = escapeJsonForScriptTag(shareMeta);

  const titleEl = clone.querySelector("title");
  if (titleEl && shareMeta.folderName) {
    titleEl.textContent = `${shareMeta.folderName} \u2014 Live Documentation`;
  }

  return `<!DOCTYPE html>\n${clone.outerHTML}`;
}
