/**
 * Browser-native single-file scanning UI: Welcome screen, one-list Leave-Out editor, live Scanning Progress view,
 * Explorer sidebar Scan Bar, and Save Copy modal.
 *
 * @remarks
 * Runs directly on `file://` with zero Node stand-ins and zero network requests:
 * - Tree-sitter runtime & language grammars inflate lazily on first use from gzipped base64 `<script data-grammar>`
 *   data blocks via `DecompressionStream("gzip")`.
 * - Supports all three browser folder entry mechanisms (File System Access API `showDirectoryPicker`, drag-and-drop
 *   with `getAsFileSystemHandle` + `webkitGetAsEntry` fallback, and `<input type="file" webkitdirectory>`) plus
 *   opening a saved `.fpk` scan directly.
 * - Drives leave-out selection from `@live-documentation/engine/tooling/leaveOutModel` (`createLeaveOutSession`),
 *   runs `runLiveDocs` from `@live-documentation/generator/generatorCore` in a
 *   worker made from the page's verified worker block (`scan-worker-entry.ts`, `worker-block.ts`), verifies the emitted
 *   bytes via `hydrateEstate`, and hands off to the Explorer.
 *
 * @module scanner-ui
 */

import { hasReader, isMediaAsset } from "@live-documentation/engine/config/liveDocumentationConfig";
import { parseBoard } from "@live-documentation/engine/live-docs/board";
import type { HistoryHead } from "@live-documentation/engine/live-docs/history/format";
import enginePath from "@live-documentation/engine/tooling/enginePath";
import {
  actingLineCount,
  blocksOf,
  byKind,
  createLeaveOutSession,
  createMemoryLeaveOutSource,
  filePattern,
  folderPattern,
  leftOutRecord,
  OWN_OUTPUT,
  type KeptFolderNode,
  type LeaveOutEntry,
  type LeaveOutEvaluation,
  type LeaveOutLineGroup,
  type LeaveOutSession,
  type LeaveOutSource
} from "@live-documentation/engine/tooling/leaveOutModel";
import { decodeSourceText } from "@live-documentation/engine/tooling/sourceText";
import type { FileHost, FolderEntries, GrammarHost } from "@live-documentation/engine/tooling/workspaceFiles";
import type { ScanProgressEvent } from "@live-documentation/generator/generatorCore";
import { readScan } from "@live-documentation/stored-form";

import { version as EXPLORER_PACKAGE_VERSION } from "../../package.json";
import { escapeJsonForScript, type StaticExplorerData } from "../shared/staticExplorerData";
import { writeClipboard } from "./copy/clipboard";
import { focusQuietly } from "./dom";
import { evaluateLargeFolderWarning, readBrowserHeapLimit, type DuplicateCopyGroup } from "./large-folder-warning";
import { UNSUPPORTED_COUNT, UNSUPPORTED_SENTENCE, UNSUPPORTED } from "./panels/sources-facts";
import { mountHostedBlankCopyBar, resolveBlankScannerHref } from "./panels/sources-view";
import { answerFrom, type ScanRequest, type WorkerNews } from "./scan-worker";
import type { SceneBegin } from "./scene/in-explorer";
import type { Arrival } from "./scene/scan-here";
import {
  BUNDLED_DOCS_ELEMENT_ID,
  DuplicateFolderScanError,
  HISTORY_ELEMENT_ID,
  HISTORY_HEAD_ELEMENT_ID,
  hydrateEstate,
  READ_ONLY_SHARE_ATTR,
  readEmbeddedHistory,
  SCAN_META_ELEMENT_ID,
  SCENE_ELEMENT_ID,
  serializeReadOnlyShareHtml,
  serializeSelfContainedHtml,
  STORED_SCAN_ELEMENT_ID,
  storedScanBlockId,
  usesPageAttachments,
  type EmbeddedScanMeta,
  type EmbeddedScanSet,
  type FolderPlaces,
  type HydrateStoredScanOptions,
  type NamedStoredScan,
  type ScanForCopy
} from "./stored-scan";
import { mountEmptyBoard, type EmptyBoardHandle } from "./views/worldMap/empty-board";
import { checkedBlock, grammarBlockKey, grammarBlockSelector, SCAN_WORKER_ELEMENT_ID, unpackedBlock } from "./worker-block";

// ============================================================================
// Public types
// ============================================================================

/** High-level UI phase of the single-file scanning page. */
export type ScannerUiState = "welcome" | "leave-out" | "scanning" | "opening" | "explorer" | "error";

/** Result passed when the scanning page hands off a verified scan to the Explorer. */
export interface OpenExplorerPayload extends ScanForCopy {
  /**
   * The leave-out list's text, held in memory in the session that scanned, so that "Save Leave-Out List" is offered
   * where the person made the list. Never embedded in a saved copy: a pattern names what was left out (2026-12-03).
   */
  leaveOutList?: string;
  /** Hydrated Explorer bundle derived via `graphOf(readScan(bytes))`. */
  data: StaticExplorerData;
  /** How the one scene is opened, where the folder was put on the board in it. */
  scene?: SceneBegin;
}

/** Diagnostic handle exposed on `window.__liveDocsScanner` for browser verification. */
export interface LiveDocsScannerHandle {
  /** Current scanning page phase. */
  state: ScannerUiState;
  /** Last scanned or opened single `.fpk` bytes, or `null` before a scan opens or when multiple folders are loaded. */
  getLastScanBytes: () => Uint8Array | null;
  /** All currently loaded per-folder `.fpk` scans (never merged), or `null` before a scan opens. */
  getLastScans: () => readonly NamedStoredScan[] | null;
  /** Last scanned or opened scan metadata, or `null` before a scan opens. */
  getLastScanMeta: () => EmbeddedScanMeta | null;
  /** Hydrates raw `.fpk` bytes and mounts them directly into the Explorer. */
  openFromFpkBytes: (bytes: Uint8Array, meta?: EmbeddedScanMeta) => Promise<void>;
  /** Produces a filled Portable Workbench HTML string for the active scan, or `null` when none is loaded. */
  serializeFilledHtml: () => string | null;
  /** Produces a lightweight Read-Only Share HTML string (no worker or grammars) for the active scan, or `null` when none is loaded. */
  serializeReadOnlyShareHtml: () => string | null;
  /** Produces a blank self-contained scanner HTML string with empty scan blocks. */
  serializeBlankHtml: () => string;
}

/** Configuration for {@link createScannerController}. */
export interface ScannerControllerOptions {
  /** Root container (`#scanner-shell`) that hosts Welcome, Leave-Out, and Progress screens. */
  shell: HTMLElement;
  /** Pristine clone of `document.documentElement` captured before any runtime DOM mutation. */
  pristineRoot: HTMLElement;
  /** Remember this document's patterns and case setting together across folder choices. */
  leaveOutKey: string | null;
  /** The scan's worker script, carried in the page and checked against its build (`worker-block.ts`); refused in words otherwise. */
  workerScript: () => Promise<string>;
  /** True when booted as a lightweight read-only share snapshot without scanning chrome or worker blocks. */
  readOnly?: boolean;
  /** Callback that mounts the hydrated Explorer bundle and reveals `#main`. */
  onOpenExplorer: (payload: OpenExplorerPayload) => void;
  /** Callback that cleanly resets back to a fresh scan session. */
  onNewScan: () => void;
}

/** Controller returned by {@link createScannerController}. */
export interface ScannerController {
  /** Renders the blank Welcome screen (Trust Moments 1 & 2). */
  showWelcome: (errorMessage?: string) => void;
  /** Renders an honest refusal view when a lightweight read-only snapshot cannot be opened. */
  showReadOnlyError: (errorMessage: string) => void;
  /** Renders the Opening Saved Scan screen (Trust Moment 3). */
  showOpeningSavedScan: () => void;
  /** Start on the scan or scans that came with this page. */
  openEmbeddedScan: (scan: EmbeddedScanSet | { bytes: Uint8Array; meta: EmbeddedScanMeta }) => Promise<void>;
  /** Mounts the Explorer sidebar Scan Bar & Save Copy modal for an active scan. */
  attachExplorerBar: (payload: OpenExplorerPayload) => void;
  /** Joins a folder that was put on the board and read in the one scene to all there is, and shows the whole anew. */
  plantFolder: (arrival: Arrival, stands: FolderPlaces, scene: SceneBegin) => Promise<void>;
  /** Diagnostic handle suitable for attaching to `window.__liveDocsScanner`. */
  handle: LiveDocsScannerHandle;
}

// ============================================================================
// Narrow DOM interfaces for File System Access & webkitGetAsEntry
// ============================================================================

/** Narrow interface matching `FileSystemFileHandle` for browser folder adapters. */
export interface FileHandleLike {
  readonly kind: "file";
  readonly name: string;
  getFile(): Promise<File>;
}

/** Narrow interface matching `FileSystemDirectoryHandle` for browser folder adapters. */
export interface DirectoryHandleLike {
  readonly kind: "directory";
  readonly name: string;
  entries(): AsyncIterableIterator<[string, FileHandleLike | DirectoryHandleLike]>;
  getDirectoryHandle(name: string): Promise<DirectoryHandleLike>;
  getFileHandle(name: string): Promise<FileHandleLike>;
}

interface DataTransferItemWithHandle extends DataTransferItem {
  getAsFileSystemHandle?: () => Promise<FileHandleLike | DirectoryHandleLike | null>;
}

/** Narrow interface matching `FileSystemEntry` from `webkitGetAsEntry()`. */
export interface WebkitEntryLike {
  readonly isFile: boolean;
  readonly isDirectory: boolean;
  readonly name: string;
}

/** Narrow interface matching `FileSystemFileEntry` from `webkitGetAsEntry()`. */
export interface WebkitFileEntryLike extends WebkitEntryLike {
  readonly isFile: true;
  file(success: (file: File) => void, error?: (err: unknown) => void): void;
}

/** Narrow interface matching `FileSystemDirectoryReader` from `webkitGetAsEntry()`. */
export interface WebkitDirectoryReaderLike {
  readEntries(success: (entries: WebkitEntryLike[]) => void, error?: (err: unknown) => void): void;
}

/** Narrow interface matching `FileSystemDirectoryEntry` from `webkitGetAsEntry()`. */
export interface WebkitDirectoryEntryLike extends WebkitEntryLike {
  readonly isDirectory: true;
  createReader(): WebkitDirectoryReaderLike;
}

interface WindowWithScannerApi extends Window {
  showDirectoryPicker?: (options?: { mode?: "read" }) => Promise<DirectoryHandleLike>;
}

// ============================================================================
// Constants, scan and sharing messages, starting lists, and SVG icons
// ============================================================================

const WORKSPACE_ROOT = "/ws";
/** Scanner version identity stamped into `.fpk` heads, derived from the Explorer package manifest. */
export const SCANNER_IDENTITY = `live-documentation ${EXPLORER_PACKAGE_VERSION}`;
const VISUAL_STUDIO_HEADING = "Visual Studio's list (GitHub, CC0)";
const PROPOSED_HEADING = "What the folders hold";
const PAGE_SIZE = 50;

const TRUST_LOCAL = "Everything happening now is happening on your machine.";
const TRUST_READ_ONLY = "Your code is read as text, never built or run.";
const TRUST_OPENING_SAVED = "Opening saved scan on your machine\u2026";
const TRUST_SAVED_DATA_ONLY =
  "Unpacking saved scan data locally \u2014 no source files are read, and nothing inside the file runs.";
const TRUST_UPLOAD_NOTE =
  "Your browser may say \u201cUpload\u201d when picking a folder \u2014 nothing leaves your machine.";
const TRUST_SAVE_COPY =
  "Saved scans include paths, symbols, comments, links and service addresses, even outside this view. Source code bodies stay out. HTML copies keep any board and history bundled with this scan.";
const PROVENANCE_SAVED = "Saved scan";
const PROVENANCE_SCANNED = "Scanned locally";
const PROVENANCE_READ_ONLY = "Read-only snapshot";

/**
 * GitHub's CC0 Visual Studio `.gitignore` starting list, offered as an opt-in prefill for .NET / Visual Studio
 * workspaces. Never applied automatically; only inserted when the person chooses it.
 */
const VISUAL_STUDIO_IGNORE = [
  "# User-specific files",
  "*.rsuser",
  "*.suo",
  "*.user",
  "*.userosscache",
  "*.sln.docstates",
  "*.env",
  "*.userprefs",
  "",
  "# Build results",
  "[Dd]ebug/",
  "[Dd]ebugPublic/",
  "[Rr]elease/",
  "[Rr]eleases/",
  "x64/",
  "x86/",
  "[Ww][Ii][Nn]32/",
  "[Aa][Rr][Mm]/",
  "[Aa][Rr][Mm]64/",
  "bld/",
  "[Bb]in/",
  "[Oo]bj/",
  "[Oo]ut/",
  "[Ll]og/",
  "[Ll]ogs/",
  "**/.vs/",
  "[Tt]est[Rr]esult*/",
  "[Bb]uild[Ll]og.*",
  "*.trx",
  "BenchmarkDotNet.Artifacts/",
  "artifacts/",
  ".artifacts/",
  "*.ilk",
  "*.meta",
  "*.obj",
  "*.idb",
  "*.pch",
  "*.pdb",
  "*.pgc",
  "*.pgd",
  "*.rsp",
  "!Directory.Build.rsp",
  "*.sbr",
  "*.tlb",
  "*.tli",
  "*.tlh",
  "*.tmp",
  "*.tmp_proj",
  "*.log",
  "*.tlog",
  "*.vspscc",
  "*.vssscc",
  ".builds",
  "*.pidb",
  "*.svclog",
  "*.scc",
  "ipch/",
  "*.aps",
  "*.ncb",
  "*.opendb",
  "*.opensdf",
  "*.sdf",
  "*.cachefile",
  "*.VC.db",
  "$tf/",
  "_ReSharper*/",
  "*.[Rr]e[Ss]harper",
  "*.DotSettings.user",
  "coverage*.json",
  "coverage*.xml",
  "coverage*.info",
  "*.coverage",
  "*.coveragexml",
  "publish/",
  "*.nupkg",
  "*.snupkg",
  "**/[Pp]ackages/*",
  "!**/[Pp]ackages/build/",
  "*.nuget.props",
  "*.nuget.targets",
  "AppPackages/",
  "BundleArtifacts/",
  "ClientBin/",
  "node_modules/",
  "**/__pycache__/",
  "*.pyc",
  ".history/",
  "*.vsix"
].join("\n");

const ICONS = {
  shield: "M12 3l7 3v6c0 5-3.5 8-7 9-3.5-1-7-4-7-9V6l7-3z",
  shieldCheck: "M12 3l7 3v6c0 5-3.5 8-7 9-3.5-1-7-4-7-9V6l7-3zM9.2 12.2l2 2 3.8-4",
  folder: "M3 6h6l2 2h10v10H3z",
  drop: "M12 4v11M7.5 10.5L12 15l4.5-4.5M4 19h16",
  choose: "M4 5h16v14H4zM8 9h8M8 13h6",
  file: "M6 3h8l4 4v14H6zM14 3v4h4",
  scan: "M8 5l11 7-11 7z",
  undo: "M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3",
  redo: "M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3",
  prefill: "M4 6h16M4 12h10M4 18h7M17 15v6M14 18h6",
  copy: "M8 8h11v11H8zM5 16V5h11",
  save: "M12 4v11M7 10l5 5 5-5M5 20h14",
  load: "M12 20V9M7 14l5-5 5 5M5 4h14",
  clear: "M6 6l12 12M18 6L6 18",
  keep: "M12 5v14M5 12h14",
  leave: "M5 12h14",
  open: "M6 9l6 6 6-6",
  closed: "M9 6l6 6-6 6",
  tick: "M5 12l4 4 10-10",
  code: "M8 7l-5 5 5 5M16 7l5 5-5 5",
  alert: "M12 3L2 20h20L12 3zM12 9v5M12 17h.01",
  refresh: "M4 12a8 8 0 0 1 13.7-5.6L20 9M20 4v5h-5M20 12a8 8 0 0 1-13.7 5.6L4 15M4 20v-5h5",
  share: "M4 13v6h16v-6M12 3v12M8 7l4-4 4 4",
  arrowLeft: "M19 12H5M11 6l-6 6 6 6"
} as const;

type IconName = keyof typeof ICONS;

function svgIcon(name: IconName, large = false): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("scanner-icon");
  if (large) svg.classList.add("scanner-icon--lg");
  const pathEl = document.createElementNS("http://www.w3.org/2000/svg", "path");
  pathEl.setAttribute("d", ICONS[name]);
  svg.append(pathEl);
  return svg;
}

// ============================================================================
// Pure helpers
// ============================================================================

/** Visual World Map slice active when the user opens Save Copy (filters never redact the saved `.fpk`). */
export type ActiveWorldSlice = { shown: number; total: number } | true;

/** Context combined with decoded `.fpk` bytes to describe exactly what a saved copy discloses. */
export interface CopyHonestyContext {
  /** Number of file cards currently visible on the active 2D Isolate sheet, when on the 2D Local Map. */
  visibleOnSheet?: number;
  /** Active World Map visual slice, when systems are hidden from the current board view. */
  worldSlice?: ActiveWorldSlice;
  /** Number of extra bundled Markdown documents attached outside `scan.fpk`, if any. */
  extraBundledDocs?: number;
  /** Path of a bundled board carried in HTML copies, or `true` when synthesized from multiple folders. */
  board?: string | boolean;
  /** Embedded history metadata carried into HTML copies, when present on the page and retained by the copy. */
  history?: { commits: number; includesAuthors: boolean } | "present" | null;
}

/** Verified disclosure counts decoded straight from the `.fpk` bytes and active HTML attachments. */
export interface CopyContentsSummary {
  totalFiles: number;
  visibleOnSheet?: number;
  worldSlice?: ActiveWorldSlice;
  folders?: number;
  symbols: number;
  commentedFiles: number;
  openings: number;
  documents: number;
  board?: string | boolean;
  history: { commits: number; includesAuthors: boolean } | "present" | null;
}

/**
 * Decode the exact `.fpk` bytes going into a saved copy via `readScan` (one scan or every folder's scan) and tally
 * every class of disclosed data (files, symbols, comments/docs, openings/service addresses, Markdown documents, board
 * text, and history/authors).
 */
export async function summarizeCopyContents(
  bytesOrScans: Uint8Array | readonly NamedStoredScan[],
  context: CopyHonestyContext = {}
): Promise<CopyContentsSummary> {
  const scans: readonly NamedStoredScan[] = bytesOrScans instanceof Uint8Array
    ? [{ folderName: "", bytes: bytesOrScans }]
    : bytesOrScans;
  let totalFiles = 0;
  let symbols = 0;
  let commentedFiles = 0;
  let openings = 0;
  let documentFiles = 0;

  for (const entry of scans) {
    const decoded = await readScan(entry.bytes);
    if (!decoded.ok) {
      throw new Error(`Could not verify saved copy contents: ${decoded.reason}`);
    }
    const files = decoded.value.files;
    totalFiles += files.length;
    for (const file of files) {
      symbols += file.symbols.length;
      if (file.archetype === "document") documentFiles += 1;
      const hasComments = Boolean(file.description?.trim())
        || Boolean(file.authored.trim())
        || file.symbols.some(sym => sym.sections.length > 0);
      if (hasComments) commentedFiles += 1;
      for (const sym of file.symbols) {
        openings += (sym.openings?.length ?? 0) + (sym.contracts?.length ?? 0);
      }
      for (const dep of file.dependencies) {
        if (dep.qualifiers.includes("configuration")) openings += 1;
      }
    }
  }

  return {
    totalFiles,
    ...(context.visibleOnSheet !== undefined ? { visibleOnSheet: context.visibleOnSheet } : {}),
    ...(context.worldSlice ? { worldSlice: context.worldSlice } : {}),
    ...(scans.length > 1 ? { folders: scans.length } : {}),
    symbols,
    commentedFiles,
    openings,
    documents: documentFiles + (context.extraBundledDocs ?? 0),
    ...(context.board ? { board: context.board } : {}),
    history: context.history ?? null
  };
}

/**
 * Format live decoded two-number Save Copy honesty:
 * - Headline leads with `"N files on this sheet · M files in the saved copy"` whenever a 2D sheet shows a subset, or
 *   with the active World Map slice count when visual filters hide systems from the board.
 * - Detail line warns explicitly when a World Map visual slice is active (visual filters never redact the saved file),
 *   and lists actual decoded counts of folders (when multi-folder), symbols, commented files, service addresses, docs,
 *   board, and history/authors.
 */
export function formatCopyHonestyLines(summary: CopyContentsSummary): { headline: string; details: string } {
  const savedLabel = `${countLabel(summary.totalFiles, "file")} in the saved copy`;
  let headline = savedLabel;
  if (summary.visibleOnSheet !== undefined && summary.visibleOnSheet > 0 && summary.visibleOnSheet < summary.totalFiles) {
    headline = `${countLabel(summary.visibleOnSheet, "file")} on this sheet \u00b7 ${savedLabel}`;
  } else if (summary.worldSlice) {
    headline = summary.worldSlice === true
      ? `Filtered World Map view \u00b7 ${savedLabel}`
      : `Showing ${summary.worldSlice.shown} of ${summary.worldSlice.total} systems in this slice \u00b7 ${savedLabel}`;
  }

  const parts: string[] = [];
  if (summary.folders && summary.folders > 1) parts.push(countLabel(summary.folders, "folder"));
  parts.push(
    countLabel(summary.symbols, "symbol"),
    `${countLabel(summary.commentedFiles, "file")} with comments`
  );
  if (summary.openings > 0) parts.push(countLabel(summary.openings, "service address", "service addresses"));
  if (summary.documents > 0) parts.push(countLabel(summary.documents, "document"));
  if (summary.board) {
    parts.push(typeof summary.board === "string" ? `board (${summary.board})` : "board text");
  }
  if (summary.history === "present") {
    parts.push("bundled history (.fpk)");
  } else if (summary.history) {
    const authorWords = summary.history.includesAuthors ? "includes commit author names" : "no commit author names";
    parts.push(`${countLabel(summary.history.commits, "history commit")} (${authorWords})`);
  }

  const includesLine = `Includes ${parts.join(", ")}.`;
  const details = summary.worldSlice
    ? `Visual filters do not remove hidden systems from the saved file \u2014 this copy carries the full scan (${countLabel(summary.totalFiles, "file")}). ${includesLine}`
    : includesLine;

  return { headline, details };
}

/** Read how many file cards are currently drawn on the active 2D Isolate sheet, or `undefined` outside 2D Local Map. */
function visibleSheetCardCount(doc: Document): number | undefined {
  const mapView = doc.getElementById("view-map");
  if (!mapView || !mapView.classList.contains("active")) return undefined;
  const localContainer = doc.getElementById("map-container");
  if (!localContainer || localContainer.hidden) return undefined;
  const count = localContainer.querySelectorAll(".node-card").length;
  return count > 0 ? count : undefined;
}

/**
 * Inspect whether a World Map visual slice is currently hiding systems, returning `{ shown, total }` when the slice
 * chip reports exact counts, `true` when hidden systems are active without parsed counts, or `undefined` when unfiltered.
 */
export function activeWorldSlice(doc: Document): ActiveWorldSlice | undefined {
  const worldView = doc.getElementById("view-world");
  if (!worldView) return undefined;
  const chip = worldView.querySelector<HTMLElement>(".world-slice-chip:not([hidden])");
  if (!chip) return undefined;
  const text = chip.querySelector<HTMLElement>(".world-slice-count")?.textContent ?? chip.textContent ?? "";
  const match = /\bShowing\s+(\d+)\s+of\s+(\d+)\b/u.exec(text);
  if (match) {
    const shown = Number(match[1]);
    const total = Number(match[2]);
    if (Number.isFinite(shown) && Number.isFinite(total) && total > shown) {
      return { shown, total };
    }
  }
  return true;
}

/** Read embedded history summary retained by HTML copies of `payload`, when present. */
function copyHistorySummary(payload: ScanForCopy, doc: Document): CopyHonestyContext["history"] {
  if (!usesPageAttachments(payload)) return null;
  const embedded = readEmbeddedHistory(doc);
  if (!embedded) return null;
  if (embedded.head) {
    const head: HistoryHead = embedded.head;
    return { commits: head.commits, includesAuthors: Boolean(head.source.authors) };
  }
  return "present";
}

const byCodeUnit = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

const countLabel = (n: number, one: string, many = `${one}s`): string =>
  `${n.toLocaleString()} ${n === 1 ? one : many}`;

const isCodeKind = (kind: string): boolean => kind.startsWith(".") && hasReader(`file${kind}`);

/** What becomes of a kept file, as the leave-out screen foretells it before any doc says: a reader reads its kind; no reader handles its kind yet; or it has nothing in it to read. */
type KeptAs = "read" | "unsupported" | "nothing";
const keptAs = (path: string): KeptAs => (hasReader(path) ? "read" : isMediaAsset(path) ? "nothing" : "unsupported");

/**
 * The leave-out screen's words for what becomes of the files it keeps, in one place. A kind of file no reader handles
 * yet is "unsupported": the owner took "not read" for "left out" three times on 2026-12-03 and said of "unsupported"
 * "Yes! That helps so much!" (Turn 14). The count and the sentence under the pointer are the Explorer's own
 * (`UNSUPPORTED_COUNT` and `UNSUPPORTED_SENTENCE` in `panels/sources-facts.ts`), so the page that makes a scan and the Explorer
 * that shows it say the same thing: one kind's row names it as the Explorer's card does ("Live Documentation cannot
 * read .yml files yet."), and the totals, which gather every such kind, say "these kinds of files".
 */
export const KEPT_WORDS = {
  read: (n: number): string => `${countLabel(n, "file")} will be read`,
  unsupported: UNSUPPORTED_COUNT,
  unsupportedShort: UNSUPPORTED.toLowerCase(),
  unsupportedWhy: (kind?: string): string =>
    UNSUPPORTED_SENTENCE(kind === undefined ? "these kinds of files" : kind.startsWith(".") ? `${kind} files` : `files named ${kind}`),
  nothing: (n: number): string => `${n.toLocaleString()} with nothing to read`,
  nothingShort: "nothing to read",
  nothingWhy: "images, fonts and recordings: nothing in them for a reader"
} as const;

function codeInKinds(kinds: ReadonlyMap<string, number>): number {
  let total = 0;
  for (const [kind, n] of kinds) {
    if (isCodeKind(kind)) total += n;
  }
  return total;
}

function safeFileSlug(name: string | undefined): string {
  const raw = (name ?? "live-documentation").trim().replace(/\.fpk$/iu, "");
  const cleaned = raw.replace(/[^A-Za-z0-9._-]+/gu, "-").replace(/^-+|-+$/gu, "");
  return cleaned || "live-documentation";
}

function triggerDownload(blob: Blob, fileName: string): boolean {
  let url: string | null = null;
  try {
    url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.style.display = "none";
    document.body.append(link);
    link.click();
    link.remove();
    const revokeUrl = url;
    setTimeout(() => {
      try {
        URL.revokeObjectURL(revokeUrl);
      } catch {
        // Ignore cleanup failures in restricted preview iframes.
      }
    }, 1000);
    return true;
  } catch {
    if (url) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore cleanup failures in restricted preview iframes.
      }
    }
    return false;
  }
}

function yieldFrame(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | boolean | undefined> = {},
  ...children: Array<Node | string | null | undefined>
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === false) continue;
    if (key === "text") node.textContent = String(value);
    else node.setAttribute(key, value === true ? "" : String(value));
  }
  for (const child of children) {
    if (child !== undefined && child !== null) node.append(child);
  }
  return node;
}

/**
 * Where a child stands among its siblings for {@link drawInto}: its `data-key` where it has one, else its tag and its
 * place among its siblings of that tag that have none (text by its place among text).
 */
function identities(nodes: readonly Node[]): string[] {
  const seen = new Map<string, number>();
  return nodes.map((node) => {
    const key = node instanceof Element ? node.getAttribute("data-key") : null;
    if (key !== null) return `key ${key}`;
    const tag = node instanceof Element ? node.tagName : `#${node.nodeType}`;
    const n = seen.get(tag) ?? 0;
    seen.set(tag, n + 1);
    return `${tag} ${n}`;
  });
}

/** Makes `old` what `next` describes, in place, when the two are the same kind of node; false when they are not. */
function patchNode(old: Node, next: Node): boolean {
  if (old.nodeType !== next.nodeType) return false;
  if (!(old instanceof Element) || !(next instanceof Element)) {
    if (old.nodeValue !== next.nodeValue) old.nodeValue = next.nodeValue;
    return true;
  }
  if (old.tagName !== next.tagName || old.getAttribute("data-key") !== next.getAttribute("data-key")) return false;
  for (const name of old.getAttributeNames()) if (!next.hasAttribute(name)) old.removeAttribute(name);
  for (const name of next.getAttributeNames()) {
    const value = next.getAttribute(name)!;
    if (old.getAttribute(name) !== value) old.setAttribute(name, value);
  }
  if (old instanceof HTMLInputElement && next instanceof HTMLInputElement && old.checked !== next.checked) old.checked = next.checked;
  drawInto(old, [...next.childNodes]);
  return true;
}

/**
 * Draws `next` as `parent`'s children, keeping every node already there that stands for the same thing (the same
 * `data-key`, or the same tag at the same place) and changing it in place, so that a button under the pointer or with
 * the keyboard's focus stays the same button while what is around it is drawn again: a press held across a redraw lands
 * on what it began on, and focus is not lost. Nodes that go are taken out before any is moved, so a kept node moves
 * only when the order asks it to. A kept node keeps its own listeners, and those of `next`'s copy are dropped: a
 * listener on a drawn node must therefore depend only on what its key names, and read the rest when it runs.
 *
 * Until 2026-12-04 the leave-out screen's lists were drawn afresh at every part of its walk, so a button pressed or
 * focused while the walk went was replaced under the hand.
 */
function drawInto(parent: Element, next: readonly Node[]): void {
  const oldNodes = [...parent.childNodes];
  const byIdentity = new Map<string, Node>();
  identities(oldNodes).forEach((identity, i) => byIdentity.set(identity, oldNodes[i]));
  const wanted = identities(next).map((identity, i) => {
    const old = byIdentity.get(identity);
    if (old !== undefined && patchNode(old, next[i])) {
      byIdentity.delete(identity);
      return old;
    }
    return next[i];
  });
  for (const gone of byIdentity.values()) gone.parentNode?.removeChild(gone);
  let cursor = parent.firstChild;
  for (const node of wanted) {
    if (node === cursor) cursor = cursor.nextSibling;
    else parent.insertBefore(node, cursor);
  }
}

function breakableText(tag: "code" | "span", className: string, text: string): HTMLElement {
  const node = el(tag, { class: className });
  for (const part of text.split(/(?<=\/|\.(?=[A-Za-z]))/u)) {
    if (node.childNodes.length > 0) node.append(document.createElement("wbr"));
    node.append(part);
  }
  return node;
}

function loadRememberedList(key: string | null): { list: string; ignoreCase: boolean } {
  try {
    const raw = key && window.localStorage.getItem(key);
    const saved = raw && JSON.parse(raw) as { list?: unknown; ignoreCase?: unknown };
    if (saved && typeof saved.list === "string" && typeof saved.ignoreCase === "boolean") {
      return { list: saved.list, ignoreCase: saved.ignoreCase };
    }
  } catch {
    // Invalid or unavailable storage starts with an empty list.
  }
  return { list: "", ignoreCase: true };
}

function saveRememberedList(key: string | null, list: string, ignoreCase: boolean): void {
  if (!key) return;
  try {
    if (!list && ignoreCase) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify({ list, ignoreCase }));
  } catch {
    // Opaque origins may forbid localStorage; leave-out still works for this session.
  }
}

// ============================================================================
// Browser GrammarHost & FileHost adapters (ZERO Node stand-ins)
// ============================================================================

const ERRNO = { ENOENT: -2, ENOTDIR: -20, EISDIR: -21 } as const;
const ERR_DESCRIPTION = {
  ENOENT: "no such file or directory",
  ENOTDIR: "not a directory",
  EISDIR: "illegal operation on a directory"
} as const;

type FsErrCode = keyof typeof ERRNO;

function fsFailure(code: FsErrCode, syscall: string, target: string): Error {
  return Object.assign(new Error(`${code}: ${ERR_DESCRIPTION[code]}, ${syscall} '${target}'`), {
    errno: ERRNO[code],
    code,
    syscall,
    path: target
  });
}

function toWorkspaceRelative(absPath: string, syscall: string): string {
  const resolved = enginePath.resolve(absPath);
  if (resolved === WORKSPACE_ROOT) return "";
  if (resolved.startsWith(`${WORKSPACE_ROOT}/`)) return resolved.slice(WORKSPACE_ROOT.length + 1);
  throw fsFailure("ENOENT", syscall, absPath);
}

/**
 * Lazily inflates gzipped base64 tree-sitter `.wasm` payloads embedded in `<script data-grammar="...">` blocks.
 */
export function createPageGrammars(doc: Document = document): GrammarHost {
  const cache = new Map<string, Promise<Uint8Array>>();

  const inflate = (key: string): Promise<Uint8Array> => {
    const cached = cache.get(key);
    if (cached) return cached;
    const promise = (async (): Promise<Uint8Array> => {
      const node = doc.querySelector<HTMLScriptElement>(grammarBlockSelector(key));
      // Compiled only when it is the grammar the page was built with (`worker-block.ts`, 2026-12-04).
      return unpackedBlock(await checkedBlock(grammarBlockKey(key), node?.textContent));
    })();
    cache.set(key, promise);
    void promise.catch(() => {
      if (cache.get(key) === promise) cache.delete(key);
    });
    return promise;
  };

  return {
    runtime: () => inflate("runtime"),
    grammar: (name: string) => inflate(name)
  };
}

/** Browser folder adapter pairing a leave-out source with a {@link FileHost}. */
export interface FolderAdapter {
  label: string;
  source: LeaveOutSource;
  host: FileHost;
  /** How many files the folder's listing has found so far: what "Listing Files... (n)" says. */
  filesListed: () => number;
  /** Total on-disk byte size of readable kept files when already known without opening handles, else `null`. */
  readableBytesOf?: (keptFiles: readonly string[]) => number | null;
}

/** How long the page's work may hold its thread before it gives the page a turn to answer and draw, in milliseconds. */
const TURN_MS = 36;

/** The least time between two parts of the leave-out screen's walk drawn while it goes, in milliseconds. */
const PART_EVERY_MS = 400;

/** How long a leave-out list's rows glide to the places a new order gives them, in milliseconds. */
const GLIDE_MS = 240;

/** Folder names as a file explorer orders them: case aside, and numbers by their value ("Part2" before "Part10"). */
const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/**
 * The page's one way of giving its thread back while it works: a function to await between steps, which yields once
 * {@link TURN_MS} have passed since the last turn and otherwise returns at once. The folder's host calls it before each
 * folder listing and each read, and the listing of a chosen folder takes its turns from it too. The scan itself runs in
 * a worker since 2026-12-04 (`scan-worker.ts`); until then the host offered this to the engine as `FileHost.pause`,
 * between one file and the next, and one file's read still held the page for seconds.
 */
function pageTurns(everyMs = TURN_MS): () => Promise<void> {
  let lastTurn = performance.now();
  return async (): Promise<void> => {
    if (performance.now() - lastTurn < everyMs) return;
    await yieldFrame();
    lastTurn = performance.now();
  };
}

/** Gives a `FileHost` the page's turns before each listing, read, and stat. */
function withPageTurns(host: FileHost): FileHost {
  const turn = pageTurns();
  return {
    ...host,
    async entries(folder: string): Promise<FolderEntries> {
      await turn();
      return host.entries(folder);
    },
    async read(target: string): Promise<Uint8Array> {
      await turn();
      return host.read(target);
    },
    async head(target: string, bytes: number): Promise<Uint8Array> {
      await turn();
      return host.head(target, bytes);
    },
    ...(host.size
      ? {
          async size(target: string): Promise<number> {
            await turn();
            return host.size!(target);
          }
        }
      : {})
  };
}

/**
 * How many folders of a picked or dropped folder the page asks the browser to list at once. Measured 2026-12-03 by
 * dropping DNN Platform (2,254 folders) and a folder of the owner's scale (64,504 folders) on a page that lists them
 * with 1, 4, 8 and 16 at once, on the card and slowed four times
 * (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/scanning-page-journey/README.md`).
 */
const LISTING_AT_ONCE = 8;

/**
 * Lazy `FileSystemDirectoryHandle` adapter (File System Access API `showDirectoryPicker` & modern drag-and-drop).
 *
 * @remarks
 * Each folder is listed once, and the listing is kept: the leave-out screen's walk and the scan's own walk are both
 * answered from it (until 2026-12-03 the scan listed the whole folder again, 450 s slowed on 103,534 files, 292 of them
 * at "Listing Files... (0)"). What a single listing gets wrong: a file added to the folder after it was listed is not
 * scanned, and one deleted since is read and fails as a file the scan could not map; the scan is of the folder the
 * person saw on the leave-out screen. When a folder is listed, its subfolders are listed ahead, a few at once
 * ({@link LISTING_AT_ONCE}), since the walk that asked will almost always enter them; a folder the list leaves out is so
 * listed at most once and its own subfolders never. Only folders not yet listed keep a handle: a file is found from the
 * top by its folders' names and its own when it is read, where a handle was kept for every file and every folder
 * (103,534 and 64,504 of them, 2026-12-03). The count of
 * files listed so far is what "Listing Files... (n)" says.
 */
export function createDirectoryHandleAdapter(root: DirectoryHandleLike, grammars: GrammarHost): FolderAdapter {
  // A folder's handle is kept only until the folder is listed: after that a file in it is found from the top, folder by
  // folder, the last few folders so found kept for the next file. Each handle held costs the browser a few kilobytes
  // in its own process and in the tab (measured 2026-12-03 at the leave-out screen of 103,534 files and 64,504
  // folders); a handle a file had cost 0.66 GB there in all.
  const dirs = new Map<string, DirectoryHandleLike>([["", root]]);
  const recent = new Map<string, DirectoryHandleLike>();
  const RECENT_FOLDERS = 512;
  const remember = (folder: string, handle: DirectoryHandleLike): void => {
    recent.delete(folder);
    recent.set(folder, handle);
    if (recent.size > RECENT_FOLDERS) recent.delete(recent.keys().next().value!);
  };
  const listings = new Map<string, Promise<FolderEntries>>();
  let filesListed = 0;
  let inFlight = 0;
  const ahead: string[] = [];

  const resolveDir = async (relFolder: string, rawTarget: string): Promise<DirectoryHandleLike> => {
    const active = dirs.get(relFolder);
    if (active) return active;
    const cachedRecent = recent.get(relFolder);
    if (cachedRecent) {
      remember(relFolder, cachedRecent);
      return cachedRecent;
    }
    const parts = relFolder.split("/").filter(Boolean);
    let current = root;
    let prefix = "";
    for (const part of parts) {
      prefix = prefix ? `${prefix}/${part}` : part;
      const dirHit = dirs.get(prefix);
      if (dirHit) {
        current = dirHit;
        continue;
      }
      const recentHit = recent.get(prefix);
      if (recentHit) {
        remember(prefix, recentHit);
        current = recentHit;
        continue;
      }
      try {
        current = await current.getDirectoryHandle(part);
        remember(prefix, current);
      } catch (error) {
        const name = error instanceof Error ? error.name : "";
        if (name === "TypeMismatchError") throw fsFailure("ENOTDIR", "scandir", rawTarget);
        throw fsFailure("ENOENT", "scandir", rawTarget);
      }
    }
    return current;
  };

  const resolveFile = async (relFile: string, rawTarget: string): Promise<FileHandleLike> => {
    if (listings.has(relFile) || dirs.has(relFile)) throw fsFailure("EISDIR", "read", rawTarget);
    const slash = relFile.lastIndexOf("/");
    const parentRel = slash === -1 ? "" : relFile.slice(0, slash);
    const fileName = slash === -1 ? relFile : relFile.slice(slash + 1);
    const parent = await resolveDir(parentRel, rawTarget);
    try {
      return await parent.getFileHandle(fileName);
    } catch (error) {
      const name = error instanceof Error ? error.name : "";
      if (name === "TypeMismatchError") throw fsFailure("EISDIR", "read", rawTarget);
      throw fsFailure("ENOENT", "open", rawTarget);
    }
  };

  const listNow = async (relFolder: string, rawTarget: string): Promise<FolderEntries> => {
    const dir = await resolveDir(relFolder, rawTarget);
    const fileNames: string[] = [];
    const folderNames: string[] = [];
    for await (const [name, handle] of dir.entries()) {
      if (handle.kind === "directory") {
        dirs.set(relFolder ? `${relFolder}/${name}` : name, handle);
        folderNames.push(name);
      } else {
        fileNames.push(name);
      }
    }
    fileNames.sort(byCodeUnit);
    folderNames.sort(byCodeUnit);
    filesListed += fileNames.length;
    // Listed: its handle is no longer needed to list it, and a file in it is found from the top when read.
    if (relFolder !== "") dirs.delete(relFolder);
    return { files: fileNames, folders: folderNames };
  };

  const pump = (): void => {
    while (inFlight < LISTING_AT_ONCE && ahead.length > 0) {
      const next = ahead.shift()!;
      if (listings.has(next)) continue;
      inFlight += 1;
      const listing = listNow(next, `${WORKSPACE_ROOT}/${next}`);
      listings.set(next, listing);
      void listing.then(
        () => {
          inFlight -= 1;
          pump();
        },
        () => {
          inFlight -= 1;
          if (listings.get(next) === listing) listings.delete(next);
          pump();
        }
      );
    }
  };

  const asked = new Set<string>();
  const listDir = (relFolder: string, rawTarget: string): Promise<FolderEntries> => {
    let listing = listings.get(relFolder);
    if (listing === undefined) {
      const mine = listNow(relFolder, rawTarget);
      listing = mine;
      listings.set(relFolder, mine);
      // A failure is the asker's; the next to ask lists again.
      void mine.then(undefined, () => {
        if (listings.get(relFolder) === mine) listings.delete(relFolder);
      });
    }
    if (!asked.has(relFolder)) {
      asked.add(relFolder);
      // The folders of a folder a walk asked for are listed ahead, one level: the walk will almost always enter them.
      void listing.then((entries) => {
        for (const folder of entries.folders) ahead.push(relFolder ? `${relFolder}/${folder}` : folder);
        pump();
      }, () => asked.delete(relFolder));
    }
    return listing;
  };

  const source: LeaveOutSource = {
    label: root.name || "folder",
    lazy: true,
    async list(folder: string): Promise<LeaveOutEntry[]> {
      const listed = await listDir(folder, folder ? `${WORKSPACE_ROOT}/${folder}` : WORKSPACE_ROOT);
      const out: LeaveOutEntry[] = [];
      for (const name of listed.folders) out.push({ name, kind: "folder" });
      for (const name of listed.files) out.push({ name, kind: "file" });
      return out;
    },
    async text(file: string): Promise<string | undefined> {
      try {
        const handle = await resolveFile(file, `${WORKSPACE_ROOT}/${file}`);
        const blob = await handle.getFile();
        const reading = decodeSourceText(new Uint8Array(await blob.arrayBuffer()));
        return reading.encoding === "unread" ? undefined : reading.text;
      } catch {
        return undefined;
      }
    }
  };

  const host: FileHost = withPageTurns({
    async entries(absFolder: string): Promise<FolderEntries> {
      const rel = toWorkspaceRelative(absFolder, "scandir");
      return listDir(rel, absFolder);
    },
    async read(absPath: string): Promise<Uint8Array> {
      const rel = toWorkspaceRelative(absPath, "open");
      if (!rel) throw fsFailure("EISDIR", "read", absPath);
      const handle = await resolveFile(rel, absPath);
      const blob = await handle.getFile();
      return new Uint8Array(await blob.arrayBuffer());
    },
    async head(absPath: string, bytes: number): Promise<Uint8Array> {
      const rel = toWorkspaceRelative(absPath, "open");
      if (!rel) throw fsFailure("EISDIR", "read", absPath);
      const handle = await resolveFile(rel, absPath);
      const blob = await handle.getFile();
      return new Uint8Array(await blob.slice(0, bytes).arrayBuffer());
    },
    async size(absPath: string): Promise<number> {
      const rel = toWorkspaceRelative(absPath, "stat");
      if (!rel) throw fsFailure("EISDIR", "stat", absPath);
      const handle = await resolveFile(rel, absPath);
      const blob = await handle.getFile();
      return blob.size;
    },
    grammars
  });

  return { label: root.name || "folder", source, host, filesListed: () => filesListed };
}

/**
 * Lazy `webkitGetAsEntry()` directory adapter (fallback for drag-and-drop when `getAsFileSystemHandle` is absent).
 * Loops `reader.readEntries` until an empty batch so Chromium directories with >100 entries are never truncated.
 */
export function createWebkitDirectoryAdapter(rootEntry: WebkitDirectoryEntryLike, grammars: GrammarHost): FolderAdapter {
  const dirs = new Map<string, WebkitDirectoryEntryLike>([["", rootEntry]]);
  const files = new Map<string, WebkitFileEntryLike>();
  const listings = new Map<string, Promise<FolderEntries>>();
  let filesListed = 0;

  const readAllEntries = (dir: WebkitDirectoryEntryLike): Promise<WebkitEntryLike[]> =>
    new Promise((resolve, reject) => {
      const reader = dir.createReader();
      const collected: WebkitEntryLike[] = [];
      const readNext = (): void => {
        reader.readEntries(
          (batch) => {
            if (batch.length === 0) {
              resolve(collected);
              return;
            }
            collected.push(...batch);
            readNext();
          },
          (err) => reject(err instanceof Error ? err : new Error(String(err)))
        );
      };
      readNext();
    });

  const readEntryFile = (entry: WebkitFileEntryLike): Promise<File> =>
    new Promise((resolve, reject) => {
      entry.file(resolve, (err) => reject(err instanceof Error ? err : new Error(String(err))));
    });

  const listNow = async (relFolder: string, rawTarget: string): Promise<FolderEntries> => {
    if (files.has(relFolder)) throw fsFailure("ENOTDIR", "scandir", rawTarget);
    let dir = dirs.get(relFolder);
    if (!dir && relFolder !== "") {
      const parts = relFolder.split("/").filter(Boolean);
      let prefix = "";
      for (const part of parts) {
        await ensureListed(prefix, rawTarget);
        prefix = prefix ? `${prefix}/${part}` : part;
      }
      dir = dirs.get(relFolder);
    }
    if (!dir) {
      throw fsFailure(files.has(relFolder) ? "ENOTDIR" : "ENOENT", "scandir", rawTarget);
    }
    const entries = await readAllEntries(dir);
    const fileNames: string[] = [];
    const folderNames: string[] = [];
    for (const entry of entries) {
      const childPath = relFolder ? `${relFolder}/${entry.name}` : entry.name;
      if (entry.isDirectory) {
        dirs.set(childPath, entry as WebkitDirectoryEntryLike);
        folderNames.push(entry.name);
      } else if (entry.isFile) {
        files.set(childPath, entry as WebkitFileEntryLike);
        fileNames.push(entry.name);
      }
    }
    fileNames.sort(byCodeUnit);
    folderNames.sort(byCodeUnit);
    filesListed += fileNames.length;
    return { files: fileNames, folders: folderNames };
  };

  const ensureListed = (relFolder: string, rawTarget: string): Promise<FolderEntries> => {
    let listing = listings.get(relFolder);
    if (listing === undefined) {
      const mine = listNow(relFolder, rawTarget);
      listing = mine;
      listings.set(relFolder, mine);
      void mine.then(undefined, () => {
        if (listings.get(relFolder) === mine) listings.delete(relFolder);
      });
    }
    return listing;
  };

  const resolveFileEntry = async (relFile: string, rawTarget: string): Promise<WebkitFileEntryLike> => {
    const cached = files.get(relFile);
    if (cached) return cached;
    if (dirs.has(relFile)) throw fsFailure("EISDIR", "read", rawTarget);
    const slash = relFile.lastIndexOf("/");
    const parentRel = slash === -1 ? "" : relFile.slice(0, slash);
    await ensureListed(parentRel, rawTarget);
    const found = files.get(relFile);
    if (!found) {
      throw fsFailure(dirs.has(relFile) ? "EISDIR" : "ENOENT", "open", rawTarget);
    }
    return found;
  };

  const source: LeaveOutSource = {
    label: rootEntry.name || "folder",
    lazy: true,
    async list(folder: string): Promise<LeaveOutEntry[]> {
      const listed = await ensureListed(folder, folder ? `${WORKSPACE_ROOT}/${folder}` : WORKSPACE_ROOT);
      const out: LeaveOutEntry[] = [];
      for (const name of listed.folders) out.push({ name, kind: "folder" });
      for (const name of listed.files) out.push({ name, kind: "file" });
      return out;
    },
    async text(file: string): Promise<string | undefined> {
      try {
        const entry = await resolveFileEntry(file, `${WORKSPACE_ROOT}/${file}`);
        const blob = await readEntryFile(entry);
        const reading = decodeSourceText(new Uint8Array(await blob.arrayBuffer()));
        return reading.encoding === "unread" ? undefined : reading.text;
      } catch {
        return undefined;
      }
    }
  };

  const host: FileHost = withPageTurns({
    async entries(absFolder: string): Promise<FolderEntries> {
      const rel = toWorkspaceRelative(absFolder, "scandir");
      return ensureListed(rel, absFolder);
    },
    async read(absPath: string): Promise<Uint8Array> {
      const rel = toWorkspaceRelative(absPath, "open");
      if (!rel) throw fsFailure("EISDIR", "read", absPath);
      const entry = await resolveFileEntry(rel, absPath);
      const blob = await readEntryFile(entry);
      return new Uint8Array(await blob.arrayBuffer());
    },
    async head(absPath: string, bytes: number): Promise<Uint8Array> {
      const rel = toWorkspaceRelative(absPath, "open");
      if (!rel) throw fsFailure("EISDIR", "read", absPath);
      const entry = await resolveFileEntry(rel, absPath);
      const blob = await readEntryFile(entry);
      return new Uint8Array(await blob.slice(0, bytes).arrayBuffer());
    },
    async size(absPath: string): Promise<number> {
      const rel = toWorkspaceRelative(absPath, "stat");
      if (!rel) throw fsFailure("EISDIR", "stat", absPath);
      const entry = await resolveFileEntry(rel, absPath);
      const blob = await readEntryFile(entry);
      return blob.size;
    },
    grammars
  });

  return { label: rootEntry.name || "folder", source, host, filesListed: () => filesListed };
}

/**
 * `<input type="file" webkitdirectory>` adapter: indexes paths up front from `webkitRelativePath` without eagerly
 * loading file bytes into memory; reads bytes lazily on `host.read()` / `host.head()` and reads `.gitignore`/`.tfignore`
 * lazily on `source.text()`.
 */
export async function createFileListAdapter(
  fileList: FileList | readonly File[],
  grammars: GrammarHost,
  onListed?: (listed: number) => void
): Promise<FolderAdapter> {
  // The chosen folder's every file is indexed here before the leave-out screen can show it: 10,940 files held the page
  // still for 3.8 s, and 11 s slowed, on a welcome screen that said nothing (2026-12-03). It takes the page's turns and
  // says how far it has got in the owner's words.
  const turn = pageTurns();
  const fileMap = new Map<string, File>();
  const children = new Map<string, { files: Set<string>; folders: Set<string> }>([
    ["", { files: new Set(), folders: new Set() }]
  ]);

  const ensureFolder = (folder: string): { files: Set<string>; folders: Set<string> } => {
    let bucket = children.get(folder);
    if (bucket) return bucket;
    bucket = { files: new Set(), folders: new Set() };
    children.set(folder, bucket);
    const slash = folder.lastIndexOf("/");
    const parent = slash === -1 ? "" : folder.slice(0, slash);
    const name = slash === -1 ? folder : folder.slice(slash + 1);
    ensureFolder(parent).folders.add(name);
    return bucket;
  };

  let label = "folder";
  const count = fileList.length;
  for (let index = 0; index < count; index++) {
    if ((index & 255) === 0) {
      onListed?.(index);
      await turn();
    }
    const file = fileList[index];
    const rawRel = (file.webkitRelativePath || file.name).replace(/\\/gu, "/");
    const parts = rawRel.split("/").filter(Boolean);
    if (parts.length === 0) continue;
    let relPath: string;
    if (parts.length > 1) {
      label = parts[0];
      relPath = parts.slice(1).join("/");
    } else {
      relPath = parts[0];
    }
    fileMap.set(relPath, file);
    const slash = relPath.lastIndexOf("/");
    const parent = slash === -1 ? "" : relPath.slice(0, slash);
    const name = slash === -1 ? relPath : relPath.slice(slash + 1);
    ensureFolder(parent).files.add(name);
  }

  onListed?.(count);
  await turn();
  const allFiles = [...fileMap.keys()].sort(byCodeUnit);
  await turn();
  const baseSource = createMemoryLeaveOutSource(allFiles, { label, lazy: false });
  const source: LeaveOutSource = {
    ...baseSource,
    async text(relFile: string): Promise<string | undefined> {
      const file = fileMap.get(relFile);
      if (!file) return undefined;
      try {
        return await file.text();
      } catch {
        return undefined;
      }
    }
  };

  const host: FileHost = withPageTurns({
    async entries(absFolder: string): Promise<FolderEntries> {
      const rel = toWorkspaceRelative(absFolder, "scandir");
      if (fileMap.has(rel)) throw fsFailure("ENOTDIR", "scandir", absFolder);
      const bucket = children.get(rel);
      if (!bucket) throw fsFailure("ENOENT", "scandir", absFolder);
      return Promise.resolve({
        files: [...bucket.files].sort(byCodeUnit),
        folders: [...bucket.folders].sort(byCodeUnit)
      });
    },
    async read(absPath: string): Promise<Uint8Array> {
      const rel = toWorkspaceRelative(absPath, "open");
      if (!rel || children.has(rel)) throw fsFailure("EISDIR", "read", absPath);
      const file = fileMap.get(rel);
      if (!file) throw fsFailure("ENOENT", "open", absPath);
      return new Uint8Array(await file.arrayBuffer());
    },
    async head(absPath: string, bytes: number): Promise<Uint8Array> {
      const rel = toWorkspaceRelative(absPath, "open");
      if (!rel || children.has(rel)) throw fsFailure("EISDIR", "read", absPath);
      const file = fileMap.get(rel);
      if (!file) throw fsFailure("ENOENT", "open", absPath);
      return new Uint8Array(await file.slice(0, bytes).arrayBuffer());
    },
    async size(absPath: string): Promise<number> {
      const rel = toWorkspaceRelative(absPath, "stat");
      if (!rel || children.has(rel)) throw fsFailure("EISDIR", "stat", absPath);
      const file = fileMap.get(rel);
      if (!file) throw fsFailure("ENOENT", "stat", absPath);
      return Promise.resolve(file.size);
    },
    grammars
  });

  return {
    label,
    source,
    host,
    filesListed: () => fileMap.size,
    readableBytesOf: (keptFiles: readonly string[]): number => {
      let total = 0;
      for (const rel of keptFiles) {
        if (hasReader(rel)) total += fileMap.get(rel)?.size ?? 0;
      }
      return total;
    }
  };
}

// ============================================================================
// Progress formatting (exact owner wording)
// ============================================================================

const counted = (n: number): string => n.toLocaleString();

/**
 * The words the page says while it works, in one place. "Listing Files...", "Reading File Text..." and "Saving..." are
 * the owner's (2026-11-21); "Connecting Files..." (the second pass, which reads each file's references against the
 * tables the first pass built) and "Opening Map..." (the stored form read back and the Explorer drawn) are the root's
 * words of 2026-12-03, the owner's to change. Each pass has words of its own, so that no count starts again under the
 * same words, as the first pass's did under the second's until 2026-12-03.
 */
export const SCAN_WORDS = {
  listing: (listed: number): string => `Listing Files... (${counted(listed)})`,
  reading: (done: number, total: number): string => `Reading File Text... (${counted(done)}/${counted(total)})`,
  connecting: (done: number, total: number): string => `Connecting Files... (${counted(done)}/${counted(total)})`,
  saving: (percent: number | null): string => (percent === null ? "Saving..." : `Saving... (${percent}%)`),
  opening: "Opening Map..."
} as const;

/**
 * Where each stage of a scan starts and ends on the one bar, which runs once from empty to full across the whole scan.
 * The shares are the stages' times on DNN Platform (10,776 files, .NET Framework, the nearest public code to the
 * owner's) with the processor slowed four times, 2026-12-03: listing 0.8 s, reading 171 s, connecting 96 s, saving
 * 5.3 s, opening 9.2 s, of 283 s.
 */
export const SCAN_BAR: Readonly<Record<"listing" | "reading" | "connecting" | "saving" | "opening", readonly [number, number]>> = {
  listing: [0, 1],
  reading: [1, 61],
  connecting: [61, 95],
  saving: [95, 97],
  opening: [97, 100]
};

function along(stage: keyof typeof SCAN_BAR, done: number, total: number): number {
  const [from, to] = SCAN_BAR[stage];
  return total > 0 ? from + ((to - from) * Math.min(done, total)) / total : from;
}

/** Formats a {@link ScanProgressEvent} in the owner's plain phrases, with where the whole scan stands on the bar. */
export function formatScanProgress(event: ScanProgressEvent): { heading: string; percent: number | null; detail: string } {
  if (event.phase === "listing") {
    return { heading: SCAN_WORDS.listing(event.listed), percent: SCAN_BAR.listing[0], detail: "" };
  }
  if (event.phase === "indexing") {
    return { heading: SCAN_WORDS.reading(event.done, event.total), percent: along("reading", event.done, event.total), detail: event.currentFile ?? "" };
  }
  if (event.phase === "reading") {
    return { heading: SCAN_WORDS.connecting(event.done, event.total), percent: along("connecting", event.done, event.total), detail: event.currentFile ?? "" };
  }
  const own = event.total > 0 ? Math.min(100, Math.round((event.done / event.total) * 100)) : null;
  return { heading: SCAN_WORDS.saving(own), percent: along("saving", event.done, event.total), detail: "" };
}

/** Honest one-sentence note shown when adding a second folder onto an existing World Map scan. */
export const MULTI_FOLDER_LEAVE_OUT_NOTE =
  "This leave-out list applies only to this folder. If another folder references paths you left out there, apply the same rules to both.";

// ============================================================================
// Controller
// ============================================================================

function formatApproxSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `~${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `~${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const utf8Encoder = new TextEncoder();
const utf8Bytes = (text: string): number => utf8Encoder.encode(text).byteLength;

// Exact UTF-8 byte lengths of serialized HTML5 wrappers (kept numeric so the inline bundle contains zero raw script-tag literals).
const DOCTYPE_BYTES = 16; // `<!DOCTYPE html>\n`
const READ_ONLY_ATTR_BYTES = utf8Bytes(` ${READ_ONLY_SHARE_ATTR}="true"`);
const EMPTY_SCRIPT_SHELL_BYTES = 31; // length of empty `<script id="" type="">` + closing tag
const STORED_SCAN_EMPTY_TAG_BYTES = EMPTY_SCRIPT_SHELL_BYTES + utf8Bytes(STORED_SCAN_ELEMENT_ID) + utf8Bytes("application/octet-stream");
const SCAN_META_EMPTY_TAG_BYTES = EMPTY_SCRIPT_SHELL_BYTES + utf8Bytes(SCAN_META_ELEMENT_ID) + utf8Bytes("application/json");

interface PristineBaseSizes {
  workbenchBaseBytes: number;
  shareBaseBytes: number;
  historyBlocksBytes: number;
  existingTitleBytes: number;
  hasTitle: boolean;
}

const pristineBaseSizeCache = new WeakMap<HTMLElement, PristineBaseSizes>();

/**
 * Estimates the UTF-8 byte sizes of Lightweight Share HTML vs. Portable Workbench HTML directly from the
 * pristine DOM root and active `.fpk` payload, caching the immutable base DOM UTF-8 lengths once per `pristineRoot`
 * so repeat `Save Copy` clicks never re-serialize ~6 MB of DOM.
 */
export function estimateCopySizes(pristineRoot: HTMLElement, scan: ScanForCopy): { shareBytes: number; workbenchBytes: number } {
  let cached = pristineBaseSizeCache.get(pristineRoot);
  if (!cached) {
    const dataEl = pristineRoot.querySelector(`#${STORED_SCAN_ELEMENT_ID}`);
    const metaEl = pristineRoot.querySelector(`#${SCAN_META_ELEMENT_ID}`);
    const historyEl = pristineRoot.querySelector(`#${HISTORY_ELEMENT_ID}`);
    const historyHeadEl = pristineRoot.querySelector(`#${HISTORY_HEAD_ELEMENT_ID}`);
    const sceneEl = pristineRoot.querySelector(`#${SCENE_ELEMENT_ID}`);
    const bundledDocsEl = pristineRoot.querySelector(`#${BUNDLED_DOCS_ELEMENT_ID}`);
    const workerEl = pristineRoot.querySelector(`#${SCAN_WORKER_ELEMENT_ID}`);
    const titleEl = pristineRoot.querySelector("title");
    const bodyEl = pristineRoot.querySelector("body") ?? pristineRoot;

    const existingDataBytes = utf8Bytes(dataEl?.textContent ?? "");
    const existingMetaBytes = utf8Bytes(metaEl?.textContent ?? "");
    let existingExtraScanBlocksBytes = 0;
    for (let index = 1; ; index += 1) {
      const numbered = pristineRoot.querySelector(`#${storedScanBlockId(index)}`);
      if (!numbered) break;
      existingExtraScanBlocksBytes += utf8Bytes(numbered.outerHTML);
    }
    const missingBlocksBytes = (dataEl ? 0 : STORED_SCAN_EMPTY_TAG_BYTES) + (metaEl ? 0 : SCAN_META_EMPTY_TAG_BYTES);
    const historyBlocksBytes =
      utf8Bytes(historyEl?.outerHTML ?? "")
      + utf8Bytes(historyHeadEl?.outerHTML ?? "")
      + utf8Bytes(sceneEl?.outerHTML ?? "")
      + utf8Bytes(bundledDocsEl?.outerHTML ?? "");
    let stripForShareBytes = utf8Bytes(workerEl?.outerHTML ?? "");
    for (const node of pristineRoot.querySelectorAll("script[data-grammar]")) {
      stripForShareBytes += utf8Bytes(node.outerHTML);
    }

    const bodyReadOnlyDelta = bodyEl.hasAttribute(READ_ONLY_SHARE_ATTR) ? READ_ONLY_ATTR_BYTES : 0;
    const workbenchBaseBytes = Math.max(
      0,
      DOCTYPE_BYTES + utf8Bytes(pristineRoot.outerHTML) - existingDataBytes - existingMetaBytes - existingExtraScanBlocksBytes - bodyReadOnlyDelta + missingBlocksBytes
    );
    const shareBaseBytes = Math.max(0, workbenchBaseBytes - stripForShareBytes + READ_ONLY_ATTR_BYTES);
    cached = {
      workbenchBaseBytes,
      shareBaseBytes,
      historyBlocksBytes,
      existingTitleBytes: utf8Bytes(titleEl?.textContent ?? ""),
      hasTitle: titleEl !== null
    };
    pristineBaseSizeCache.set(pristineRoot, cached);
  }

  const baseMeta: EmbeddedScanMeta = { ...scan.meta, source: "saved" };
  const keepAttachments = usesPageAttachments(scan);
  if (!keepAttachments) {
    delete baseMeta.board;
    delete baseMeta.sampleRoots;
  }
  const workbenchMeta: EmbeddedScanMeta = { ...baseMeta };
  delete workbenchMeta.readOnly;
  const shareMeta: EmbeddedScanMeta = { ...baseMeta, readOnly: true };

  let dataBase64Bytes = 0;
  for (let index = 0; index < scan.scans.length; index += 1) {
    dataBase64Bytes += Math.ceil(scan.scans[index].bytes.byteLength / 3) * 4;
    if (index > 0) {
      dataBase64Bytes += EMPTY_SCRIPT_SHELL_BYTES + utf8Bytes(storedScanBlockId(index)) + utf8Bytes("application/octet-stream");
    }
  }
  const historyDropBytes = keepAttachments ? 0 : cached.historyBlocksBytes;
  const nextTitle = baseMeta.folderName ? `${baseMeta.folderName} \u2014 Live Documentation` : "Live Documentation";
  const titleDelta = cached.hasTitle ? utf8Bytes(nextTitle) - cached.existingTitleBytes : 0;

  return {
    workbenchBytes: Math.max(0, cached.workbenchBaseBytes + dataBase64Bytes + utf8Bytes(escapeJsonForScript(workbenchMeta)) - historyDropBytes + titleDelta),
    shareBytes: Math.max(0, cached.shareBaseBytes + dataBase64Bytes + utf8Bytes(escapeJsonForScript(shareMeta)) - historyDropBytes + titleDelta)
  };
}

/** Maximum time to wait for `DataTransferItem.getAsFileSystemHandle()` before falling back to `webkitGetAsEntry()`. */
export const DROP_HANDLE_TIMEOUT_MS = 2_000;

/** Outcome of one `DataTransferItem.getAsFileSystemHandle()` attempt during a folder drop. */
export interface DropHandleAttempt {
  handle: FileHandleLike | DirectoryHandleLike | null;
  status: string;
}

/**
 * Awaits a `getAsFileSystemHandle()` attempt with a bounded timeout so browsers whose handle promise hangs on dropped
 * folders (observed on Edge 158) fall back cleanly to the synchronously captured `webkitGetAsEntry()` instead of
 * freezing the welcome screen.
 */
export function awaitDropHandle(
  attempt: Promise<DropHandleAttempt>,
  timeoutMs: number = DROP_HANDLE_TIMEOUT_MS
): Promise<DropHandleAttempt> {
  return new Promise<DropHandleAttempt>((resolve) => {
    let settled = false;
    const timer = globalThis.setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve({ handle: null, status: `timeout(${timeoutMs}ms)` });
    }, timeoutMs);
    attempt.then(
      (result) => {
        if (settled) return;
        settled = true;
        globalThis.clearTimeout(timer);
        resolve(result);
      },
      (error: unknown) => {
        if (settled) return;
        settled = true;
        globalThis.clearTimeout(timer);
        const detail = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
        resolve({ handle: null, status: `error(${detail})` });
      }
    );
  });
}

/** True when the user arrived at this hosted scanning page from another same-origin page (e.g. hosted Explorer). */
function hasSameOriginReferrer(): boolean {
  if (window.location.protocol !== "http:" && window.location.protocol !== "https:") return false;
  if (window.origin === "null" || window.location.origin === "null") return false;
  if (!document.referrer) return false;
  try {
    const ref = new URL(document.referrer);
    return ref.origin !== "null" && ref.origin === window.location.origin && ref.pathname !== window.location.pathname;
  } catch {
    return false;
  }
}

/**
 * Creates the controller for the single-file browser scanning page, owning the Welcome screen, the one-list Leave-Out
 * editor, live Scanning Progress, the Explorer sidebar Scan Bar, and the Save Copy popover.
 */
export function createScannerController(options: ScannerControllerOptions): ScannerController {
  const { shell, pristineRoot, onOpenExplorer, onNewScan } = options;
  const isReadOnlyMode = Boolean(options.readOnly);
  const win = window as WindowWithScannerApi;
  const grammars = createPageGrammars(document);

  let uiState: ScannerUiState = "welcome";
  let dropGeneration = 0;
  let lastScan: ScanForCopy | null = null;
  let activeAdapter: FolderAdapter | null = null;
  let activeSession: LeaveOutSession | null = null;
  let activeEmptyBoard: EmptyBoardHandle | null = null;
  let explorerBarEvents: AbortController | null = null;
  let pendingMergeBase: ScanForCopy | null = null;

  const setState = (next: ScannerUiState): void => {
    if (next !== "welcome" && next !== "error") {
      activeEmptyBoard?.dispose();
      activeEmptyBoard = null;
    }
    dropGeneration += 1;
    uiState = next;
    handle.state = next;
  };

  // Shared hidden inputs for choosing a folder, adding a folder to an active map, or opening a saved .fpk scan
  const folderInput = el("input", {
    id: "scanner-folder-input",
    type: "file",
    webkitdirectory: true,
    class: "scanner-hidden-input",
    "aria-label": "Choose a folder to scan"
  });
  const addFolderInput = el("input", {
    id: "scanner-add-folder-input",
    type: "file",
    webkitdirectory: true,
    class: "scanner-hidden-input",
    "aria-label": "Add another folder to this map"
  });
  const fpkInput = el("input", {
    id: "scanner-fpk-input",
    type: "file",
    accept: ".fpk,application/octet-stream",
    class: "scanner-hidden-input",
    "aria-label": "Open a saved scan file (.fpk)"
  });

  const handleChosenFolderFiles = (chosen: File[], mergeBase: ScanForCopy | null): void => {
    pendingMergeBase = mergeBase;
    setState("leave-out");
    const listingUi = mountProgressView(SCAN_WORDS.listing(0));
    void (async () => {
      await yieldFrame();
      const adapter = await createFileListAdapter(chosen, grammars, (listed) => listingUi.update(SCAN_WORDS.listing(listed), null));
      enterLeaveOut(adapter);
    })();
  };

  folderInput.addEventListener("change", () => {
    const files = folderInput.files;
    if (files && files.length > 0) {
      const chosen = Array.from(files);
      folderInput.value = "";
      handleChosenFolderFiles(chosen, null);
    }
  });

  addFolderInput.addEventListener("change", () => {
    const files = addFolderInput.files;
    if (files && files.length > 0 && lastScan) {
      const chosen = Array.from(files);
      addFolderInput.value = "";
      handleChosenFolderFiles(chosen, lastScan);
    } else {
      addFolderInput.value = "";
    }
  });

  fpkInput.addEventListener("change", () => {
    const file = fpkInput.files?.[0];
    fpkInput.value = "";
    if (!file) return;
    void (async () => {
      try {
        showOpeningSavedScan();
        const bytes = new Uint8Array(await file.arrayBuffer());
        await openFromFpkBytes(bytes, {
          folderName: file.name.replace(/\.fpk$/iu, ""),
          source: "saved"
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        showWelcome(message);
      }
    })();
  });

  // --------------------------------------------------------------------------
  // Folder picking & drop handling
  // --------------------------------------------------------------------------

  async function pickFolderWithApi(): Promise<void> {
    if (typeof win.showDirectoryPicker !== "function") return;
    try {
      const dirHandle = await win.showDirectoryPicker({ mode: "read" });
      pendingMergeBase = null;
      enterLeaveOut(createDirectoryHandleAdapter(dirHandle, grammars));
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      const message = error instanceof Error ? error.message : String(error);
      showWelcome(`Could not open that folder: ${message}`);
    }
  }

  async function pickAdditionalFolder(): Promise<void> {
    if (!lastScan) return;
    const mergeBase = lastScan;
    if (typeof win.showDirectoryPicker === "function") {
      try {
        const dirHandle = await win.showDirectoryPicker({ mode: "read" });
        pendingMergeBase = mergeBase;
        enterLeaveOut(createDirectoryHandleAdapter(dirHandle, grammars));
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        // Fall through to the directory file input when showDirectoryPicker is blocked.
      }
    }
    addFolderInput.click();
  }

  function returnToExistingExplorer(): void {
    activeSession?.dispose();
    activeSession = null;
    activeAdapter = null;
    pendingMergeBase = null;
    document.body.dataset.scannerMode = "explorer";
    clearProgressStatus(shell);
    shell.hidden = true;
    setState("explorer");
  }

  async function openDroppedFpk(file: File): Promise<void> {
    try {
      showOpeningSavedScan();
      await openFromFpkBytes(new Uint8Array(await file.arrayBuffer()), {
        folderName: file.name.replace(/\.fpk$/iu, ""),
        source: "saved"
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      showWelcome(message);
    }
  }

  async function handleDrop(event: DragEvent): Promise<void> {
    event.preventDefault();
    const dt = event.dataTransfer;
    if (!dt) return;
    const myDrop = ++dropGeneration;

    // Synchronously snapshot every DataTransfer capability before any `await`: per the HTML Drag-and-Drop
    // specification, `DataTransfer` enters protected mode once the synchronous event turn yields, clearing `items`,
    // `files`, and causing post-await `webkitGetAsEntry()` / `getAsFile()` calls to return `null` (reproduced on Edge
    // 158 on `file://` when `getAsFileSystemHandle()` resolves `null`, rejects, or hangs without settling).
    interface CapturedDropItem {
      handlePromise: Promise<DropHandleAttempt> | null;
      webkitEntry: WebkitEntryLike | null;
      file: File | null;
    }

    const formatError = (error: unknown): string =>
      error instanceof Error ? `${error.name}: ${error.message}` : String(error);

    const captured: CapturedDropItem[] = [];
    const rawItems = dt.items ? Array.from(dt.items) : [];
    for (const rawItem of rawItems) {
      if (rawItem.kind !== "file") continue;
      const item = rawItem as DataTransferItemWithHandle;

      let handlePromise: Promise<DropHandleAttempt> | null = null;
      if (typeof item.getAsFileSystemHandle === "function") {
        try {
          handlePromise = Promise.resolve(item.getAsFileSystemHandle()).then(
            (handle) => ({ handle, status: handle ? handle.kind : "null" }),
            (error: unknown) => ({ handle: null, status: `error(${formatError(error)})` })
          );
        } catch (error) {
          handlePromise = Promise.resolve({ handle: null, status: `throw(${formatError(error)})` });
        }
      }

      let webkitEntry: WebkitEntryLike | null = null;
      if (typeof item.webkitGetAsEntry === "function") {
        try {
          webkitEntry = item.webkitGetAsEntry();
        } catch {
          webkitEntry = null;
        }
      }

      let file: File | null;
      try {
        file = item.getAsFile();
      } catch {
        file = null;
      }

      captured.push({ handlePromise, webkitEntry, file });
    }
    const droppedFiles = dt.files ? Array.from(dt.files) : [];
    const dropNotes: string[] = [];

    for (const item of captured) {
      let handleStatus = "absent";
      // Prefer modern lazy FileSystemHandle when available and non-null; bound the wait so a hung handle promise
      // falls back promptly to the synchronously captured `webkitEntry`.
      if (item.handlePromise) {
        const attempt = await awaitDropHandle(item.handlePromise, DROP_HANDLE_TIMEOUT_MS);
        if (myDrop !== dropGeneration) return;
        handleStatus = attempt.status;
        const fsHandle = attempt.handle;
        if (fsHandle?.kind === "directory") {
          enterLeaveOut(createDirectoryHandleAdapter(fsHandle, grammars), "drop: handle=directory");
          return;
        }
        if (fsHandle?.kind === "file" && fsHandle.name.toLowerCase().endsWith(".fpk")) {
          try {
            const file = await fsHandle.getFile();
            if (myDrop !== dropGeneration) return;
            await openDroppedFpk(file);
            return;
          } catch {
            // Fall through to the synchronously captured webkit entry or File fallback
          }
        }
      }

      if (item.webkitEntry?.isDirectory) {
        enterLeaveOut(
          createWebkitDirectoryAdapter(item.webkitEntry as WebkitDirectoryEntryLike, grammars),
          `drop fallback: handle=${handleStatus}, webkit=dir`
        );
        return;
      }

      if (item.webkitEntry?.isFile && item.webkitEntry.name.toLowerCase().endsWith(".fpk")) {
        let fpkFile = item.file;
        if (!fpkFile) {
          try {
            fpkFile = await new Promise<File>((resolve, reject) => {
              (item.webkitEntry as WebkitFileEntryLike).file(resolve, reject);
            });
          } catch {
            fpkFile = null;
          }
        }
        if (fpkFile) {
          await openDroppedFpk(fpkFile);
          return;
        }
      }

      if (item.file && item.file.name.toLowerCase().endsWith(".fpk")) {
        await openDroppedFpk(item.file);
        return;
      }

      const webkitKind = item.webkitEntry ? (item.webkitEntry.isDirectory ? "dir" : "file") : "null";
      dropNotes.push(`handle=${handleStatus}, webkit=${webkitKind}, file=${item.file?.name ?? "null"}`);
    }

    // Plain file drop fallback for `.fpk`
    const droppedFile = droppedFiles.find((file) => file.name.toLowerCase().endsWith(".fpk"));
    if (droppedFile) {
      await openDroppedFpk(droppedFile);
      return;
    }

    const detail = dropNotes.length > 0
      ? dropNotes.join("; ")
      : `items=${rawItems.length}, files=${droppedFiles.length}`;
    showWelcome("Drop a folder to scan, or drop a saved .fpk scan file.", detail);
  }

  // --------------------------------------------------------------------------
  // 1. Welcome Screen (Trust Moments 1 & 2)
  // --------------------------------------------------------------------------

  function showWelcome(errorMessage?: string, errorDetail?: string): void {
    activeSession?.dispose();
    activeSession = null;
    activeEmptyBoard?.dispose();
    activeEmptyBoard = null;
    activeAdapter = null;
    pendingMergeBase = null;
    document.body.dataset.scannerMode = "shell";
    shell.hidden = false;
    setState(errorMessage ? "error" : "welcome");

    const hasPicker = typeof win.showDirectoryPicker === "function";

    const backToHostedBtn = hasSameOriginReferrer()
      ? el(
          "button",
          {
            id: "scanner-back-to-hosted",
            type: "button",
            class: "scanner-btn scanner-btn--ghost scanner-btn--sm",
            title: "Return to the hosted Explorer map"
          },
          svgIcon("arrowLeft"),
          el("span", { text: "Back to Explorer" })
        )
      : null;
    backToHostedBtn?.addEventListener("click", () => window.history.back());

    const errorBanner = errorMessage
      ? el(
          "div",
          {
            class: "scanner-error-banner",
            role: "alert",
            id: "scanner-error",
            ...(errorDetail ? { "data-detail": errorDetail } : {})
          },
          svgIcon("alert"),
          el("div", { class: "scanner-error-text", text: errorMessage })
        )
      : null;

    const boardHost = el("div", {
      id: "scanner-drop-zone",
      class: "scanner-empty-board-host"
    });
    activeEmptyBoard = mountEmptyBoard(boardHost, {
      ariaLabel: "Choose a folder to scan",
      onPickFolder: () => {
        if (hasPicker) void pickFolderWithApi();
        else folderInput.click();
      },
      onDrop: (event) => {
        void handleDrop(event);
      }
    });

    const chooseFallbackBtn = hasPicker
      ? el(
          "button",
          {
            id: "scanner-choose-folder",
            type: "button",
            class: "scanner-btn scanner-btn--ghost scanner-btn--sm",
            title: "Standard fallback browser folder picker",
            "aria-describedby": "scanner-upload-note"
          },
          svgIcon("choose"),
          el("span", { text: "Browser folder dialog" })
        )
      : null;
    chooseFallbackBtn?.addEventListener("click", () => folderInput.click());

    const openSavedButton = el(
      "button",
      {
        id: "scanner-open-fpk",
        type: "button",
        class: "scanner-btn scanner-btn--ghost scanner-btn--sm",
        title: "Open a saved .fpk scan locally \u2014 read purely as data, nothing inside runs"
      },
      svgIcon("file"),
      el("span", { text: "Open saved scan (.fpk)" })
    );
    openSavedButton.addEventListener("click", () => fpkInput.click());

    const trustBox = el(
      "div",
      { class: "scanner-trust-box scanner-trust-box--welcome", id: "scanner-trust-statement" },
      svgIcon("shield", true),
      el(
        "div",
        { class: "scanner-trust-copy" },
        el("p", { class: "scanner-trust-lead", text: TRUST_LOCAL }),
        el("p", { class: "scanner-trust-detail", text: TRUST_READ_ONLY }),
        el("p", { id: "scanner-upload-note", class: "scanner-upload-note", text: TRUST_UPLOAD_NOTE })
      )
    );

    const welcomeColumn = el(
      "section",
      { class: "scanner-welcome-stage", "aria-labelledby": "scanner-welcome-heading" },
      el(
        "div",
        { class: "scanner-brand-top" },
        el("h1", { id: "scanner-welcome-heading", class: "scanner-title", text: "Live Documentation" }),
        backToHostedBtn
      ),
      errorBanner,
      boardHost,
      trustBox,
      el(
        "div",
        { class: "scanner-secondary-actions" },
        openSavedButton,
        chooseFallbackBtn
      )
    );

    const welcomeWrap = el("div", { class: "scanner-welcome scanner-welcome--board" }, welcomeColumn);
    shell.replaceChildren(folderInput, fpkInput, welcomeWrap);
    const buildingButton = boardHost.querySelector<HTMLElement>(".empty-building");
    if (buildingButton) focusQuietly(buildingButton);
    else activeEmptyBoard.focusBuilding();
  }

  function showReadOnlyError(errorMessage: string): void {
    activeSession?.dispose();
    activeSession = null;
    activeAdapter = null;
    pendingMergeBase = null;
    document.body.dataset.scannerMode = "shell";
    shell.hidden = false;
    setState("error");

    const card = el(
      "section",
      { class: "scanner-welcome-card", "aria-labelledby": "scanner-readonly-error-heading" },
      el(
        "div",
        { class: "scanner-brand" },
        el("h1", { id: "scanner-readonly-error-heading", class: "scanner-title", text: "Live Documentation" }),
        el("p", { class: "scanner-subtitle", text: "Read-only architecture snapshot" })
      ),
      el(
        "div",
        { class: "scanner-error-banner scanner-error-banner--inline", role: "alert", id: "scanner-error" },
        svgIcon("alert"),
        el("div", { class: "scanner-error-text", text: errorMessage })
      )
    );
    shell.replaceChildren(el("div", { class: "scanner-welcome" }, card));
  }

  /**
   * Reports an error that happened while reading or scanning an additional folder (`+ Add Folder`) honestly in
   * `#scanner-shell` while offering an immediate return to the untouched existing Explorer map.
   */
  function showAddFolderError(errorMessage: string, existingName?: string, errorDetail?: string): void {
    activeSession?.dispose();
    activeSession = null;
    activeAdapter = null;
    pendingMergeBase = null;
    document.body.dataset.scannerMode = "shell";
    shell.hidden = false;
    setState("error");

    const backBtn = el(
      "button",
      { id: "scanner-error-back-to-map", type: "button", class: "scanner-btn scanner-btn--primary" },
      svgIcon("arrowLeft"),
      el("span", { text: existingName ? `Back to ${existingName}` : "Back to map" })
    );
    backBtn.addEventListener("click", () => returnToExistingExplorer());

    const tryAnotherBtn = el(
      "button",
      { id: "scanner-error-try-another", type: "button", class: "scanner-btn scanner-btn--ghost" },
      svgIcon("keep"),
      el("span", { text: "Add another folder" })
    );
    tryAnotherBtn.addEventListener("click", () => {
      void pickAdditionalFolder();
    });

    const card = el(
      "section",
      { class: "scanner-welcome-card", "aria-labelledby": "scanner-add-error-heading" },
      el(
        "div",
        { class: "scanner-brand" },
        el("h1", { id: "scanner-add-error-heading", class: "scanner-title", text: "Could not add folder" }),
        el("p", {
          class: "scanner-subtitle",
          text: existingName ? `Your existing map (${existingName}) is unchanged.` : "Your existing map is unchanged."
        })
      ),
      el(
        "div",
        {
          class: "scanner-error-banner scanner-error-banner--inline",
          role: "alert",
          id: "scanner-error",
          ...(errorDetail ? { "data-detail": errorDetail } : {})
        },
        svgIcon("alert"),
        el("div", { class: "scanner-error-text", text: errorMessage })
      ),
      el("div", { class: "scanner-actions-row" }, backBtn, tryAnotherBtn)
    );
    shell.replaceChildren(folderInput, fpkInput, el("div", { class: "scanner-welcome" }, card));
    backBtn.focus({ preventScroll: true });
  }

  // --------------------------------------------------------------------------
  // 2. One-List Leave-Out Screen (createLeaveOutSession)
  // --------------------------------------------------------------------------

  function enterLeaveOut(adapter: FolderAdapter, sourceDetail?: string): void {
    activeSession?.dispose();
    activeAdapter = adapter;
    document.body.dataset.scannerMode = "shell";
    shell.hidden = false;
    setState("leave-out");

    const remembered = loadRememberedList(options.leaveOutKey);
    const session = createLeaveOutSession({
      source: adapter.source,
      list: remembered.list,
      ignoreCase: remembered.ignoreCase,
      ownOutput: [OWN_OUTPUT]
    });
    activeSession = session;

    const openedKeys = new Set<string>();
    const closedBlocks = new Set<string>();
    const shownCounts = new Map<string, number>();
    const leftAsideIgnorePaths = new Set<string>();
    let foundExpanded = false;
    let offersKept = false;
    let offersCache: {
      proposed: { lines: number; files: number };
      visualStudio: { lines: number; files: number };
    } | null = null;
    let writeTextarea = true;
    let typingTimer: number | undefined;
    let latestResult: LeaveOutEvaluation | undefined;
    /** What the screen last drew, a walk's part or its end: what a list drawn again on its own draws from. */
    let shownResult: LeaveOutEvaluation | undefined;

    // Rows hold their places (2026-12-04). Since 2026-12-03 the screen is drawn and used while its walk goes, and its
    // lists were sorted by counts that grow as it goes, so a row moved under the pointer and a press could leave out
    // another folder than the one aimed at. Now each list remembers the order its rows were drawn in: while the walk
    // goes, and while the hand is on the list's column (the pointer over it, or the keyboard's focus in it), a row keeps
    // its place, a new row comes after the rows already drawn, and only counts change; a list takes its order by size
    // when its walk has ended and the hand is away, and its rows glide there.
    const places = new Map<string, Map<string, number>>();
    const wasPlaced = (list: string, key: string): boolean => places.get(list)?.has(key) ?? false;
    const inPlace = <T,>(list: string, rows: readonly T[], keyOf: (row: T) => string, hold: boolean): T[] => {
      const before = places.get(list);
      const ordered = hold && before !== undefined
        ? [
            ...rows.filter((row) => before.has(keyOf(row))).sort((a, b) => before.get(keyOf(a))! - before.get(keyOf(b))!),
            ...rows.filter((row) => !before.has(keyOf(row)))
          ]
        : [...rows];
      places.set(list, new Map(ordered.map((row, i) => [keyOf(row), i])));
      return ordered;
    };
    /** The hand on a column: the pointer over it, or the keyboard's focus in it. */
    const handOn = (column: HTMLElement): boolean => column.matches(":hover") || column.querySelector(":focus-visible") !== null;
    /** Columns whose lists wait, for the hand to leave, to take their order by size. */
    const waitingToSort = new Set<HTMLElement>();
    const holdFor = (column: HTMLElement, result: LeaveOutEvaluation): boolean => {
      const hold = !result.ended || handOn(column);
      if (result.ended && hold) waitingToSort.add(column);
      else waitingToSort.delete(column);
      return hold;
    };
    const motionOk = (): boolean => !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    /**
     * Draws a column's list, and glides each row that the drawing moved from where it stood to where it now stands, so
     * that a list taking its order by size is seen to do so (the design's rule: transitions explain spatial change).
     */
    const drawGliding = (column: HTMLElement, box: Element, next: readonly Node[]): void => {
      const before = new Map<string, number>();
      if (motionOk()) for (const row of box.querySelectorAll<HTMLElement>("li[data-key]")) before.set(row.dataset.key!, row.getBoundingClientRect().top);
      drawInto(box, next);
      if (before.size === 0) return;
      const moved = new Map<Element, number>();
      for (const row of box.querySelectorAll<HTMLElement>("li[data-key]")) {
        const was = before.get(row.dataset.key!);
        if (was === undefined) continue;
        const by = was - row.getBoundingClientRect().top;
        moved.set(row, by);
        const outer = row.parentElement?.closest("li[data-key]");
        const own = by - (outer && column.contains(outer) ? moved.get(outer) ?? 0 : 0);
        if (Math.abs(own) >= 1) row.animate([{ transform: `translateY(${own}px)` }, { transform: "translateY(0)" }], { duration: GLIDE_MS, easing: "ease-out" });
      }
    };
    const toggleIn = (set: Set<string>, key: string): void => {
      if (set.has(key)) set.delete(key);
      else set.add(key);
    };
    const redrawLeftOut = (): void => {
      if (shownResult) renderLeftOutColumn(shownResult);
    };
    const redrawWillRead = (): void => {
      if (shownResult) renderWillReadColumn(shownResult);
    };
    /**
     * Where the pointer last was over the screen, to keep what is under it where it stands when a part changes a height
     * above it (a count that wraps a name, the found-files banner shown, the totals line wrapping).
     */
    let pointerAt: { x: number; y: number } | undefined;

    // Header elements
    const addingToExisting = pendingMergeBase !== null;
    const addingToLabel = pendingMergeBase?.meta.folderName;
    const folderHeading = el("h1", {
      id: "scanner-folder-name",
      class: "scanner-leave-folder",
      text: addingToExisting ? `Add folder: ${adapter.label}` : adapter.label
    });
    const addingContextEl =
      addingToExisting && addingToLabel
        ? el("span", { class: "scanner-adding-badge", text: `Adding to ${addingToLabel}` })
        : null;
    const addingLeaveOutNoteEl = addingToExisting
      ? el("p", {
          id: "scanner-adding-leaveout-note",
          class: "scanner-quiet scanner-adding-note",
          text: MULTI_FOLDER_LEAVE_OUT_NOTE
        })
      : null;
    const totalsEl = el("p", { id: "scanner-totals", class: "scanner-totals", role: "status" }, SCAN_WORDS.listing(adapter.filesListed()));
    const scanBtn = el(
      "button",
      { id: "scanner-start-scan", type: "button", class: "scanner-btn scanner-btn--primary" },
      svgIcon("scan"),
      el("span", { text: addingToExisting ? "Scan & Add" : "Scan" })
    );
    const changeFolderBtn = el(
      "button",
      { id: "scanner-change-folder", type: "button", class: "scanner-btn scanner-btn--ghost" },
      el("span", { text: addingToExisting ? "Back to map" : "Choose another folder" })
    );

    // Large-folder memory & repeated-copy warning banner (Option B, chosen 2026-12-04 Turn 3)
    let activeWarningCopies: DuplicateCopyGroup | null = null;
    const sizeBannerText = el("span", { id: "scanner-size-text", class: "scanner-size-text" });
    const sizeKeepOneBtn = el("button", {
      id: "scanner-size-keep-one",
      type: "button",
      class: "scanner-btn scanner-btn--sm scanner-size-action",
      hidden: true
    });
    sizeKeepOneBtn.addEventListener("click", () => {
      const copies = activeWarningCopies;
      if (!copies) return;
      commitSessionEdit(() => {
        session.addBlock(
          `Other copies of ${copies.keep}`,
          copies.leaveOut.map((folder) => folderPattern(folder))
        );
      });
    });
    const sizeBanner = el(
      "div",
      { id: "scanner-size-banner", class: "scanner-size-banner", role: "status", hidden: true },
      svgIcon("alert"),
      sizeBannerText,
      sizeKeepOneBtn
    );

    // Ignore-file notice banner
    const foundOpenBtn = el(
      "button",
      {
        id: "scanner-found-open",
        type: "button",
        class: "scanner-icon-btn",
        "aria-expanded": "false",
        "aria-label": "Show discovered ignore files"
      },
      svgIcon("closed")
    );
    const foundWhat = el("span", { id: "scanner-found-what", class: "scanner-found-what" });
    const foundChoices = el("span", { id: "scanner-found-choices", class: "scanner-found-choices" });
    const foundFilesList = el("ul", { id: "scanner-found-files", class: "scanner-found-files", hidden: true });
    const foundSaid = el("p", { id: "scanner-found-said", class: "scanner-found-said", hidden: true });
    const foundBanner = el(
      "div",
      { id: "scanner-found", class: "scanner-found-banner", hidden: true },
      el("div", { class: "scanner-found-row" }, foundOpenBtn, foundWhat, foundChoices),
      foundFilesList,
      foundSaid
    );

    // Column 1: Your List
    const undoBtn = el(
      "button",
      {
        id: "scanner-undo",
        type: "button",
        class: "scanner-icon-btn",
        "aria-label": "Undo last list change (Ctrl+Z)",
        title: "Undo (Ctrl+Z)",
        disabled: true
      },
      svgIcon("undo")
    );
    const redoBtn = el(
      "button",
      {
        id: "scanner-redo",
        type: "button",
        class: "scanner-icon-btn",
        "aria-label": "Redo list change (Ctrl+Y)",
        title: "Redo (Ctrl+Y)",
        disabled: true
      },
      svgIcon("redo")
    );
    const prefillBtn = el(
      "button",
      {
        id: "scanner-prefill",
        type: "button",
        class: "scanner-icon-btn",
        "aria-haspopup": "true",
        "aria-expanded": "false",
        "aria-label": "Add a starting list",
        title: "Add a starting list"
      },
      svgIcon("prefill")
    );
    const prefillWhatBtn = el("button", { type: "button", "data-prefill": "what-it-holds", text: "What these folders hold" });
    const prefillVsBtn = el("button", { type: "button", "data-prefill": "visual-studio", text: "GitHub's Visual Studio list" });
    const prefillMenu = el(
      "ul",
      { id: "scanner-prefill-menu", class: "scanner-menu-list", hidden: true },
      el("li", {}, prefillWhatBtn),
      el("li", {}, prefillVsBtn)
    );
    const copyBtn = el(
      "button",
      { id: "scanner-copy", type: "button", class: "scanner-icon-btn", "aria-label": "Copy leave-out list", title: "Copy list" },
      svgIcon("copy")
    );
    const saveListBtn = el(
      "button",
      {
        id: "scanner-save-list",
        type: "button",
        class: "scanner-icon-btn",
        "aria-label": "Save leave-out list as .gitignore",
        title: "Save .gitignore"
      },
      svgIcon("save")
    );
    const loadListInput = el("input", {
      id: "scanner-load-list-input",
      type: "file",
      accept: ".txt,.gitignore,.tfignore,text/plain",
      class: "scanner-hidden-input"
    });
    const loadListBtn = el(
      "button",
      {
        id: "scanner-load-list",
        type: "button",
        class: "scanner-icon-btn",
        "aria-label": "Load a leave-out list from a file",
        title: "Load list"
      },
      svgIcon("load")
    );
    const clearBtn = el(
      "button",
      { id: "scanner-clear", type: "button", class: "scanner-icon-btn", "aria-label": "Clear leave-out list", title: "Clear list" },
      svgIcon("clear")
    );
    const listStatus = el("span", { id: "scanner-list-status", class: "scanner-quiet", role: "status" });

    const offersBox = el("div", { id: "scanner-offers", class: "scanner-offers", hidden: true });
    const notesList = el("ul", { id: "scanner-notes", class: "scanner-notes", hidden: true });
    const gutter = el("pre", { id: "scanner-gutter", class: "scanner-gutter", "aria-hidden": "true" }, "1");
    const textarea = el("textarea", {
      id: "scanner-list",
      class: "scanner-textarea",
      spellcheck: "false",
      wrap: "off",
      "aria-label": "Your leave-out list: one pattern per line, as in a .gitignore"
    });
    textarea.value = remembered.list;

    const ignoreCaseInput = el("input", { id: "scanner-ignore-case", type: "checkbox" });
    ignoreCaseInput.checked = remembered.ignoreCase;
    const ignoreCaseLabel = el(
      "label",
      { class: "scanner-checkbox" },
      ignoreCaseInput,
      el("span", { text: "Names match without case" })
    );

    // Column 2 & Column 3
    const leftOutList = el("ul", { id: "scanner-left-out", class: "scanner-tree-list" });
    const willReadBox = el("div", { id: "scanner-will-read", class: "scanner-will-read" });
    const leftOutColumn = el(
      "section",
      { class: "scanner-column", "aria-label": "Left Out" },
      el("h2", { class: "scanner-column-title", text: "Left Out" }),
      el("div", { class: "scanner-column-body" }, leftOutList)
    );
    const willReadColumn = el(
      "section",
      { class: "scanner-column", "aria-label": "Will Be Read" },
      el("h2", { class: "scanner-column-title", text: "Will Be Read" }),
      el("div", { class: "scanner-column-body" }, willReadBox)
    );
    // The hand leaving a column whose lists wait to take their order by size: they take it now.
    for (const [column, redraw] of [[leftOutColumn, redrawLeftOut], [willReadColumn, redrawWillRead]] as const) {
      const leave = (): void => {
        if (waitingToSort.has(column) && !handOn(column)) redraw();
      };
      column.addEventListener("pointerleave", () => window.setTimeout(leave, 0));
      column.addEventListener("focusout", () => window.setTimeout(leave, 0));
    }

    const syncGutter = (): void => {
      const lines = textarea.value.split("\n").length;
      if (gutter.dataset.lines !== String(lines)) {
        gutter.textContent = Array.from({ length: lines }, (_, i) => String(i + 1)).join("\n");
        gutter.dataset.lines = String(lines);
      }
      gutter.scrollTop = textarea.scrollTop;
    };

    const flushTyping = (): void => {
      if (typingTimer !== undefined) {
        window.clearTimeout(typingTimer);
        typingTimer = undefined;
      }
      const current = session.getState().list;
      if (textarea.value !== current) {
        session.setList(textarea.value);
        saveRememberedList(options.leaveOutKey, textarea.value, session.getState().ignoreCase);
      }
    };

    // Scan pressed before the walk under the list as it stands has ended: the press is kept, and the scan starts at the
    // walk's end, from that walk (ruled 2026-12-03, by root, as the road builder proposed). Until then a press scanned at
    // once with what it had, so a remembered list's lines left files out and the scan's record said nothing was.
    let scanWaiting = false;
    /** The walk's result for the list as it stands now, or undefined while that walk is still going. */
    const settledResult = (): LeaveOutEvaluation | undefined => {
      const snap = session.getState();
      return latestResult !== undefined && latestResult.list === snap.list && latestResult.ignoreCase === snap.ignoreCase ? latestResult : undefined;
    };
    let walking: { list: string; ignoreCase: boolean } | undefined;

    const startScan = (result: LeaveOutEvaluation): void => {
      scanWaiting = false;
      scanBtn.removeAttribute("aria-pressed");
      void runScanWorkflow(adapter, result.list, result.ignoreCase, result);
    };

    const evaluateAndRender = async (): Promise<void> => {
      const snap = session.getState();
      saveRememberedList(options.leaveOutKey, snap.list, snap.ignoreCase);
      walking = { list: snap.list, ignoreCase: snap.ignoreCase };
      let partShown = false;
      let evaluation: LeaveOutEvaluation;
      try {
        evaluation = await session.evaluate({
          onProgress: () => {
            // The owner's words count files, from the first moment, on every road (until 2026-12-03 the handle's road said
            // "(1,146 folders)").
            if ((!latestResult && !partShown) || scanWaiting) totalsEl.textContent = SCAN_WORDS.listing(adapter.filesListed());
          },
          // The screen is shown, and can be used, while the walk goes: a suggestion taken, a line typed, an undo, each
          // applies to the rest of the walk, which never enters what the list now leaves out (root, 2026-12-03). Not while
          // Scan waits, whose line says what it waits for.
          partialEveryMs: PART_EVERY_MS,
          onPartial: (part) => {
            if (scanWaiting) return;
            partShown = true;
            offersCache = null;
            renderLeaveOut(part);
          }
        });
      } catch (error) {
        if (activeSession !== session) return;
        walking = undefined;
        scanWaiting = false;
        scanBtn.removeAttribute("aria-pressed");
        const message = error instanceof Error ? error.message : String(error);
        const errorName = error instanceof Error ? error.name : "";
        const isFileOriginWebkitBlock =
          window.location.protocol === "file:" &&
          (errorName === "EncodingError" || errorName === "SecurityError" || /URI supplied to the API was malformed/iu.test(message));
        const technical = errorName ? `${errorName}: ${message}` : message;
        const detail = sourceDetail ? `${sourceDetail}; readEntries=${technical}` : technical;
        const friendly = isFileOriginWebkitBlock
          ? "This browser cannot read a dropped folder from a local HTML file. Use Pick Folder or Choose Folder instead."
          : `Could not read that folder: ${message}`;
        if (addingToExisting) {
          showAddFolderError(friendly, addingToLabel, detail);
        } else {
          showWelcome(friendly, detail);
        }
        return;
      }
      if (evaluation.superseded) return;
      walking = undefined;
      latestResult = evaluation;
      // The suggestions, proposed over the folders listed so far while the walk went, over all of them at its end.
      if (partShown) offersCache = null;
      renderLeaveOut(evaluation);
      const settled = settledResult();
      if (scanWaiting && settled !== undefined) startScan(settled);
    };

    /** Preserves keyboard focus on a neighbor row's action button when Enter/Space removes the focused row. */
    interface PendingRowFocus {
      column: HTMLElement;
      removedKey: string;
      candidateKeys: string[];
      candidateSuffixes: string[];
      fallbackIndex: number;
    }
    let pendingRowFocus: PendingRowFocus | null = null;
    const keySuffix = (key: string): string => {
      if (key.startsWith("line:")) return `line:${key.replace(/^line:\d+:/u, "")}`;
      if (key.startsWith("block:")) return `block:${key.replace(/^block:\d+:\d+:/u, "")}`;
      return key;
    };
    const rowActionOf = (item: HTMLElement | null): HTMLButtonElement | null => {
      if (!item) return null;
      return item.querySelector<HTMLButtonElement>(":scope > .scanner-row > .scanner-row-act")
        ?? item.querySelector<HTMLButtonElement>(":scope > .scanner-row-act");
    };
    const commitRowAction = (btn: HTMLButtonElement, event: MouseEvent, edit: () => void): void => {
      const fromKeyboard = event.detail === 0 || btn.matches(":focus-visible");
      if (fromKeyboard) {
        const column = btn.closest<HTMLElement>(".scanner-column");
        const li = btn.closest<HTMLElement>("li[data-key]");
        if (column && li) {
          const siblings = li.parentElement
            ? [...li.parentElement.children].filter((child): child is HTMLElement => child instanceof HTMLElement && Boolean(child.dataset.key))
            : [];
          const at = siblings.indexOf(li);
          const neighbors: HTMLElement[] = [];
          if (at >= 0) {
            for (let i = at + 1; i < siblings.length; i += 1) neighbors.push(siblings[i]);
            for (let i = at - 1; i >= 0; i -= 1) neighbors.push(siblings[i]);
          }
          const actionNeighbors = neighbors.filter((item) => rowActionOf(item) !== null);
          const allButtons = [...column.querySelectorAll<HTMLButtonElement>("button.scanner-row-act")];
          pendingRowFocus = {
            column,
            removedKey: li.dataset.key ?? "",
            candidateKeys: actionNeighbors.map((item) => item.dataset.key!),
            candidateSuffixes: actionNeighbors.map((item) => keySuffix(item.dataset.key!)),
            fallbackIndex: Math.max(0, allButtons.indexOf(btn))
          };
        }
      }
      commitSessionEdit(edit);
    };
    const restorePendingRowFocus = (result: LeaveOutEvaluation): void => {
      if (!pendingRowFocus) return;
      const { column, removedKey, candidateKeys, candidateSuffixes, fallbackIndex } = pendingRowFocus;
      const active = document.activeElement;
      const stillOnRemovedRow =
        active instanceof HTMLElement
        && column.contains(active)
        && active.closest<HTMLElement>("li[data-key]")?.dataset.key === removedKey;
      if (stillOnRemovedRow) {
        if (result.ended) pendingRowFocus = null;
        return;
      }
      const focusDropped = !active || active === document.body || !layout.contains(active);
      if (!focusDropped) {
        pendingRowFocus = null;
        return;
      }
      let target: HTMLElement | null = null;
      for (const key of candidateKeys) {
        const match = column.querySelector<HTMLElement>(`li[data-key="${CSS.escape(key)}"]`);
        const btn = rowActionOf(match);
        if (btn) { target = btn; break; }
      }
      if (!target && candidateSuffixes.length > 0) {
        const items = [...column.querySelectorAll<HTMLElement>("li[data-key]")];
        for (const suffix of candidateSuffixes) {
          const match = items.find((item) => keySuffix(item.dataset.key ?? "") === suffix && rowActionOf(item) !== null) ?? null;
          const btn = rowActionOf(match);
          if (btn) { target = btn; break; }
        }
      }
      if (!target) {
        const buttons = [...column.querySelectorAll<HTMLButtonElement>("button.scanner-row-act")];
        if (buttons.length > 0) {
          target = buttons[Math.min(fallbackIndex, buttons.length - 1)];
        }
      }
      if (!target) {
        target = column.querySelector<HTMLElement>("button:not([disabled])") ?? textarea;
      }
      pendingRowFocus = null;
      target.focus({ preventScroll: true });
    };

    const commitSessionEdit = (edit: () => void, fromTyping = false): void => {
      if (!fromTyping) flushTyping();
      edit();
      if (!fromTyping) writeTextarea = true;
      offersCache = null;
      void evaluateAndRender();
    };

    const renderCodeBadge = (count: number): HTMLElement | null => {
      if (count <= 0) return null;
      const label = `${count.toLocaleString()} look like your own code`;
      return el(
        "span",
        {
          class: "scanner-code-badge",
          title: `Leaves out ${countLabel(count, "file")} a reader would read, outside build output and packages`,
          "aria-label": label
        },
        svgIcon("code"),
        el("span", { text: label })
      );
    };

    const renderKinds = (kinds: ReadonlyMap<string, number>): HTMLElement | null => {
      if (kinds.size === 0) return null;
      const sorted = [...kinds].sort((a, b) => b[1] - a[1]);
      const codeKinds = sorted.filter(([kind]) => isCodeKind(kind));
      const top = [...codeKinds, ...sorted.filter(([kind]) => !isCodeKind(kind)).slice(0, Math.max(1, 4 - codeKinds.length))];
      const span = el("span", { class: "scanner-kinds" });
      top.forEach(([kind, n], index) => {
        if (index > 0) span.append(" \u00b7 ");
        span.append(el("span", { class: isCodeKind(kind) ? undefined : "scanner-faded", text: `${kind} ${n.toLocaleString()}` }));
      });
      return span;
    };

    const renderOpener = (key: string, label: string, open: boolean, onToggle: () => void): HTMLButtonElement => {
      const btn = el(
        "button",
        {
          type: "button",
          class: "scanner-icon-btn",
          "aria-expanded": String(open),
          "aria-label": `${open ? "Collapse" : "Expand"} ${label}`
        },
        svgIcon(open ? "open" : "closed")
      );
      btn.addEventListener("click", onToggle);
      return btn;
    };

    const renderPaged = (container: HTMLUListElement, key: string, rows: HTMLLIElement[], redraw: () => void, initial = PAGE_SIZE): void => {
      const shown = shownCounts.get(key) ?? initial;
      container.append(...rows.slice(0, shown));
      if (rows.length > shown) {
        const remaining = rows.length - shown;
        const step = Math.min(PAGE_SIZE, remaining);
        const moreBtn = el("button", {
          type: "button",
          class: "scanner-text-btn",
          text: `${remaining.toLocaleString()} more not shown \u2014 show ${step}`
        });
        moreBtn.addEventListener("click", () => {
          shownCounts.set(key, (shownCounts.get(key) ?? initial) + PAGE_SIZE);
          redraw();
        });
        container.append(el("li", { "data-key": `more:${key}` }, moreBtn));
      }
    };

    const renderSizeBanner = (result: LeaveOutEvaluation): void => {
      const heapLimitBytes = readBrowserHeapLimit();
      const readableBytes = heapLimitBytes === null && adapter.readableBytesOf ? adapter.readableBytesOf(result.kept) : null;
      const warning = evaluateLargeFolderWarning({
        keptFiles: result.kept,
        ended: result.ended,
        ignoreCase: result.ignoreCase,
        heapLimitBytes,
        readableBytes
      });
      if (!warning) {
        activeWarningCopies = null;
        sizeBanner.hidden = true;
        delete sizeBanner.dataset.severity;
        sizeKeepOneBtn.hidden = true;
        sizeKeepOneBtn.removeAttribute("title");
        return;
      }
      activeWarningCopies = warning.copies;
      sizeBanner.hidden = false;
      sizeBanner.dataset.severity = warning.severity;
      sizeBannerText.textContent = warning.message;
      if (warning.copies && warning.keepOneLabel) {
        sizeKeepOneBtn.hidden = false;
        sizeKeepOneBtn.textContent = warning.keepOneLabel;
        if (warning.keepOneTitle) sizeKeepOneBtn.title = warning.keepOneTitle;
        else sizeKeepOneBtn.removeAttribute("title");
      } else {
        sizeKeepOneBtn.hidden = true;
        sizeKeepOneBtn.removeAttribute("title");
      }
    };

    const renderFoundNotice = (result: LeaveOutEvaluation): void => {
      if (result.found.length === 0) {
        foundBanner.hidden = true;
        return;
      }
      foundBanner.hidden = false;
      const snap = session.getState();
      const kinds = ([".gitignore", ".tfignore"] as const)
        .map((kind) => [kind, result.found.filter((file) => file.kind === kind).length] as const)
        .filter(([, n]) => n > 0);
      const filesText = kinds.map(([kind, n]) => countLabel(n, `${kind} file`)).join(" and ");

      const statusText =
        snap.foundChoice === "use"
          ? `Using rules from ${filesText}`
          : snap.foundChoice === "add"
            ? `Added rules from ${filesText}`
            : snap.foundChoice === "ignore"
              ? `Ignored ${filesText}`
              : `Found ${filesText} in this folder`;
      foundWhat.textContent = statusText;

      // Read when pressed, from what the screen shows then: the walk finds more ignore files as it goes.
      const selectedPaths = (): string[] =>
        (shownResult ?? result).found.filter((file) => !leftAsideIgnorePaths.has(file.path)).map((file) => file.path);

      const useBtn = el("button", {
        type: "button",
        class: "scanner-btn scanner-btn--sm scanner-btn--accent",
        "data-ignore-action": "use",
        text: "Use"
      });
      useBtn.addEventListener("click", () =>
        commitSessionEdit(() => {
          session.applyIgnoreFiles("use", { paths: selectedPaths() });
          foundExpanded = false;
        })
      );

      const addBtn = el("button", {
        type: "button",
        class: "scanner-btn scanner-btn--sm",
        "data-ignore-action": "add",
        text: "Add"
      });
      addBtn.addEventListener("click", () =>
        commitSessionEdit(() => {
          session.applyIgnoreFiles("add", { paths: selectedPaths() });
          foundExpanded = false;
        })
      );

      const ignoreBtn = el("button", {
        type: "button",
        class: "scanner-btn scanner-btn--sm scanner-btn--ghost",
        "data-ignore-action": "ignore",
        text: "Ignore"
      });
      ignoreBtn.addEventListener("click", () =>
        commitSessionEdit(() => {
          session.applyIgnoreFiles("ignore");
          foundExpanded = false;
        })
      );

      drawInto(foundChoices, [useBtn, addBtn, ignoreBtn]);
      foundOpenBtn.setAttribute("aria-expanded", String(foundExpanded));
      foundOpenBtn.setAttribute("aria-label", foundExpanded ? "Hide discovered ignore files" : "Show discovered ignore files");
      drawInto(foundOpenBtn, [svgIcon(foundExpanded ? "open" : "closed")]);
      foundFilesList.hidden = !foundExpanded;

      drawInto(
        foundFilesList,
        result.found.map((file) => {
          const cb = el("input", { type: "checkbox", "aria-label": `Include ${file.path}` });
          cb.checked = !leftAsideIgnorePaths.has(file.path);
          cb.addEventListener("change", () => {
            if (cb.checked) leftAsideIgnorePaths.delete(file.path);
            else leftAsideIgnorePaths.add(file.path);
          });
          const lines = actingLineCount(file.text);
          return el(
            "li",
            { "data-key": file.path },
            cb,
            el("code", { class: "scanner-code-path", text: file.path }),
            el("span", { class: "scanner-quiet", text: countLabel(lines, "line") })
          );
        })
      );

      const diffs = snap.foundDifferences;
      foundSaid.hidden = diffs.length === 0;
      foundSaid.textContent = diffs.join(" ");
    };

    const inListHeading = (heading: string): boolean =>
      session.getState().list.split("\n").some((line) => line.trim() === `### ${heading}`);

    const renderOffers = (): void => {
      const snap = session.getState();
      const empty = actingLineCount(snap.list) === 0;
      if (empty) offersKept = true;
      offersBox.hidden = !offersKept;
      if (!offersKept) return;

      if (!offersCache) {
        const proposed = session.proposeStartingLines();
        const proposedPreview = session.previewList(proposed.text);
        const vsPreview = session.previewList(VISUAL_STUDIO_IGNORE);
        offersCache = {
          proposed: { lines: proposed.actingCount, files: proposedPreview.leftOutFiles },
          visualStudio: { lines: vsPreview.actingLines, files: vsPreview.leftOutFiles }
        };
      }

      const makeOfferCard = (title: string, heading: string, summary: string, onPick: () => void): HTMLButtonElement => {
        const taken = inListHeading(heading);
        const btn = el(
          "button",
          {
            type: "button",
            class: `scanner-btn scanner-offer-card${taken ? " is-taken" : ""}`,
            "data-key": heading,
            disabled: taken
          },
          svgIcon(taken ? "tick" : "prefill"),
          el(
            "span",
            { class: "scanner-offer-card-text" },
            el("span", { class: "scanner-offer-card-title", text: title }),
            el("span", { class: "scanner-offer-card-sub", text: taken ? "In your list" : summary })
          )
        );
        btn.addEventListener("click", onPick);
        return btn;
      };

      const dismissBtn = empty
        ? null
        : el(
            "button",
            { type: "button", class: "scanner-icon-btn", "aria-label": "Hide starting lists", title: "Hide starting lists" },
            svgIcon("clear")
          );
      dismissBtn?.addEventListener("click", () => {
        offersKept = false;
        renderOffers();
      });

      const cache = offersCache;
      drawInto(offersBox, [
        el(
          "div",
          { class: "scanner-offers-head" },
          el("span", {
            class: "scanner-quiet",
            text: empty ? "Your list is empty. Start from a suggestion:" : "Starting lists"
          }),
          dismissBtn
        ),
        makeOfferCard(
          "What these folders hold",
          PROPOSED_HEADING,
          `${countLabel(cache.proposed.lines, "line")} \u00b7 ${countLabel(cache.proposed.files, "file")} left out`,
          () => commitSessionEdit(() => { session.applyProposals(PROPOSED_HEADING); })
        ),
        makeOfferCard(
          "GitHub's Visual Studio list",
          VISUAL_STUDIO_HEADING,
          `${countLabel(cache.visualStudio.lines, "line")} \u00b7 ${countLabel(cache.visualStudio.files, "file")} left out`,
          () => commitSessionEdit(() => { session.addBlock(VISUAL_STUDIO_HEADING, VISUAL_STUDIO_IGNORE.split("\n")); })
        )
      ]);
    };

    const renderNotes = (result: LeaveOutEvaluation): void => {
      notesList.hidden = result.notes.length === 0;
      if (result.notes.length === 0) return;
      const open = openedKeys.has("notes");
      const head = el(
        "li",
        { class: "scanner-row", "data-key": "notes" },
        renderOpener("notes", "negation notes", open, () => {
          toggleIn(openedKeys, "notes");
          if (shownResult) renderNotes(shownResult);
        }),
        el("span", {
          class: "scanner-row-grow scanner-quiet",
          text: `${countLabel(result.notes.length, "! line")} cannot keep what ${result.notes.length === 1 ? "it names" : "they name"}: a parent folder is left out whole`
        })
      );
      const items = open
        ? result.notes.map((note) =>
            el(
              "li",
              { class: "scanner-notes-item", "data-key": `note:${note.number}:${note.text}` },
              el("span", { class: "scanner-line-num", text: String(note.number) }),
              " ",
              el("code", { class: "scanner-code-path", text: note.text }),
              el("span", {
                class: "scanner-quiet",
                text: ` \u00b7 ${note.folders[0]}/${note.folders.length > 1 ? ` and ${countLabel(note.folders.length - 1, "more folder")}` : ""}`
              })
            )
          )
        : [];
      drawInto(notesList, [head, ...items]);
    };

    const renderLineGroup = (group: LeaveOutLineGroup, going: boolean, hold: boolean): HTMLLIElement => {
      const key = `line:${group.line.number}`;
      const open = openedKeys.has(key);
      const countsText = [
        group.folders.length ? countLabel(group.folders.length, "folder") : "",
        group.leftOut ? countLabel(group.leftOut, "file") : "",
        group.folders.some((f) => f.files === null) ? "not looked inside" : ""
      ]
        .filter(Boolean)
        .join(" · ");

      const removeBtn = el(
        "button",
        {
          type: "button",
          class: "scanner-icon-btn scanner-row-act",
          "aria-label": `Remove rule on line ${group.line.number}: ${group.line.text}`,
          title: `Remove rule (line ${group.line.number})`
        },
        svgIcon("clear")
      );
      removeBtn.addEventListener("click", (event) =>
        commitRowAction(removeBtn, event, () => {
          session.removeLines(group.line.number);
        })
      );

      const row = el(
        "li",
        { "data-key": `${key}:${group.line.text}` },
        el(
          "div",
          { class: "scanner-row" },
          renderOpener(key, `line ${group.line.number}`, open, () => {
            toggleIn(openedKeys, key);
            redrawLeftOut();
          }),
          el("span", { class: "scanner-line-num", text: String(group.line.number) }),
          el("span", { class: "scanner-row-grow" }, breakableText("code", "scanner-code-path", group.line.text), renderKinds(group.kinds)),
          renderCodeBadge(group.restCode),
          el("span", { class: "scanner-counts", text: countsText }),
          removeBtn
        )
      );

      if (open) {
        const restSet = new Set(group.restCodeFiles);
        const members = [
          ...group.folders.map((folder) => ({
            path: folder.path,
            isFolder: true,
            files: folder.files,
            restCode: folder.restCode
          })),
          ...group.files.map((file) => ({
            path: file,
            isFolder: false,
            files: null as number | null,
            restCode: restSet.has(file) ? 1 : 0
          }))
        ];
        const natural = going ? members : [...members].sort((a, b) => b.restCode - a.restCode);

        const inner = el("ul", { class: "scanner-members" });
        const memberRows = inPlace(`members:${key}:${group.line.text}`, natural, (member) => member.path, hold).map((member) => {
          const display = member.isFolder ? `${member.path}/` : member.path;
          const keepBtn = el(
            "button",
            {
              type: "button",
              class: "scanner-icon-btn scanner-row-act",
              "aria-label": `Keep ${display}`,
              title: `Keep ${display}`
            },
            svgIcon("keep")
          );
          keepBtn.addEventListener("click", (event) =>
            commitRowAction(keepBtn, event, () => {
              session.addYours([`!${member.isFolder ? folderPattern(member.path) : filePattern(member.path)}`]);
            })
          );
          const countDesc = member.isFolder
            ? member.files === null
              ? "not looked inside"
              : countLabel(member.files, "file")
            : "";
          return el(
            "li",
            { class: "scanner-row", "data-key": `m:${display}` },
            el("span", { class: "scanner-row-grow" }, breakableText("code", "scanner-code-path", display)),
            renderCodeBadge(member.restCode),
            el("span", { class: "scanner-counts", text: countDesc }),
            keepBtn
          );
        });
        renderPaged(inner, key, memberRows, redrawLeftOut);
        row.append(inner);
      }

      return row;
    };

    const renderLeftOutColumn = (result: LeaveOutEvaluation): void => {
      const going = !result.ended;
      const hold = holdFor(leftOutColumn, result);
      const rows: HTMLLIElement[] = [];

      for (const fixedGroup of inPlace("fixed", result.fixed, (group) => group.fixed, hold)) {
        const fixedTitle =
          fixedGroup.fixed === "version control" ? "Version control's own folder" : "Live Documentation's own output";
        const countsText = [
          fixedGroup.folders.length ? countLabel(fixedGroup.folders.length, "folder") : "",
          fixedGroup.leftOut ? countLabel(fixedGroup.leftOut, "file") : "",
          fixedGroup.folders.some((f) => f.files === null) ? "not looked inside" : ""
        ]
          .filter(Boolean)
          .join(" · ");
        rows.push(
          el(
            "li",
            { class: "scanner-line-group", "data-key": `fixed:${fixedGroup.fixed}` },
            el(
              "div",
              { class: "scanner-row" },
              el("span", { class: "scanner-twisty-space" }),
              el("span", { class: "scanner-row-grow", text: fixedTitle }),
              el("span", { class: "scanner-counts", text: countsText }),
              el("span", { class: "scanner-quiet", text: "always" })
            )
          )
        );
      }

      // While the walk goes, lines stand as written and blocks as the list has them, each new one after those drawn;
      // once it has ended, as they leave out most.
      const blocks = blocksOf(result.list)
        .map((block) => {
          const inBlock = result.lines.filter((group) => group.line.number >= block.first && group.line.number <= block.last);
          const natural = going
            ? inBlock
            : [...inBlock].sort(
                (a, b) =>
                  b.restCode - a.restCode
                  || codeInKinds(b.kinds) - codeInKinds(a.kinds)
                  || b.leftOut - a.leftOut
                  || b.folders.length - a.folders.length
              );
          const lines = inPlace(`lines:${block.first}:${block.title}`, natural, (group) => `${group.line.number}:${group.line.text}`, hold);
          const kinds = new Map<string, number>();
          for (const group of lines) {
            for (const [kind, n] of group.kinds) kinds.set(kind, (kinds.get(kind) ?? 0) + n);
          }
          return {
            ...block,
            lines,
            kinds,
            restCode: lines.reduce((sum, g) => sum + g.restCode, 0),
            leftOut: lines.reduce((sum, g) => sum + g.leftOut, 0),
            folders: lines.flatMap((g) => g.folders)
          };
        })
        .filter((block) => block.lines.length > 0);
      const blocksNatural = going ? blocks : [...blocks].sort((a, b) => b.leftOut - a.leftOut || b.folders.length - a.folders.length);

      for (const block of inPlace("blocks", blocksNatural, (b) => `${b.first}:${b.last}:${b.title}`, hold)) {
        const key = `block:${block.first}`;
        const open = !closedBlocks.has(key);
        const title = block.title || (blocks.length === 1 ? "Your list" : "Lines above the first heading");
        const countsText = [
          block.folders.length ? countLabel(block.folders.length, "folder") : "",
          block.leftOut ? countLabel(block.leftOut, "file") : ""
        ]
          .filter(Boolean)
          .join(" · ");

        const removeBlockBtn = el(
          "button",
          {
            type: "button",
            class: "scanner-icon-btn scanner-row-act",
            "aria-label": `Remove block ${title} (lines ${block.first} to ${block.last})`,
            title: `Remove block (lines ${block.first}–${block.last})`
          },
          svgIcon("clear")
        );
        removeBlockBtn.addEventListener("click", (event) =>
          commitRowAction(removeBlockBtn, event, () => {
            session.removeLines(block.first, block.last);
          })
        );

        const blockItem = el(
          "li",
          { class: "scanner-line-group", "data-key": `${key}:${block.last}:${title}` },
          el(
            "div",
            { class: "scanner-row" },
            renderOpener(key, title, open, () => {
              toggleIn(closedBlocks, key);
              redrawLeftOut();
            }),
            el("span", { class: "scanner-row-grow" }, el("span", { class: "scanner-block-title", text: title }), renderKinds(block.kinds)),
            renderCodeBadge(block.restCode),
            el("span", { class: "scanner-counts", text: countsText }),
            removeBlockBtn
          )
        );

        if (open) {
          const inner = el("ul", { class: "scanner-members" });
          renderPaged(
            inner,
            key,
            block.lines.map((lineGroup) => renderLineGroup(lineGroup, going, hold)),
            redrawLeftOut
          );
          blockItem.append(inner);
        }
        rows.push(blockItem);
      }

      const written = actingLineCount(result.list);
      const deciding = result.lines.length;
      if (written > deciding) {
        const unused = written - deciding;
        rows.push(
          el("li", {
            class: "scanner-row scanner-quiet",
            "data-key": "unused",
            text: `${countLabel(unused, "other line")} in your list ${unused === 1 ? "leaves" : "leave"} out nothing here`
          })
        );
      }
      if (written === 0 && result.fixed.length === 0) {
        rows.push(el("li", { class: "scanner-row scanner-quiet", "data-key": "nothing", text: "Nothing is left out." }));
      }
      if (hold) drawInto(leftOutList, rows);
      else drawGliding(leftOutColumn, leftOutList, rows);
    };

    const renderWillReadColumn = (result: LeaveOutEvaluation): void => {
      const going = !result.ended;
      const hold = holdFor(willReadColumn, result);
      // Each kept folder's files a reader will read, and the rest (unsupported, or nothing to read), told apart.
      const readIn = new Map<string, number>();
      const restIn = new Map<string, number>();
      for (const path of result.kept) {
        const into = keptAs(path) === "read" ? readIn : restIn;
        for (let slash = path.indexOf("/"); slash !== -1; slash = path.indexOf("/", slash + 1)) {
          const folder = path.slice(0, slash);
          into.set(folder, (into.get(folder) ?? 0) + 1);
        }
      }
      const folderCounts = (path: string): HTMLElement => {
        const read = readIn.get(path) ?? 0;
        const rest = restIn.get(path) ?? 0;
        // A folder the walk has not yet counted anything in says no number: none is known yet.
        return el(
          "span",
          { class: "scanner-counts" },
          going && read === 0 && rest === 0 ? null : el("span", { class: read > 0 ? "scanner-count-read" : undefined, text: read.toLocaleString() }),
          rest > 0 ? el("span", { class: "scanner-faded", title: `${rest.toLocaleString()} more kept: ${KEPT_WORDS.unsupportedShort} or ${KEPT_WORDS.nothingShort}`, text: ` +${rest.toLocaleString()}` }) : null
        );
      };
      // While the walk goes, a folder's row stands from the moment its parent is listed, by name, as a file explorer
      // shows them: its count fills in when the walk gets there, and no row comes in among rows already drawn. Once the
      // walk has ended, the folders a reader will find nothing kept in go, and the rest stand largest first.
      const shownIn = (node: KeptFolderNode): KeptFolderNode[] => {
        const list = `read:${node.path}`;
        const shown = node.folders.filter((child) => child.filesKept > 0 || (hold && (going || wasPlaced(list, child.path))));
        const natural = going ? [...shown].sort((a, b) => byName.compare(a.name, b.name)) : shown;
        return inPlace(list, natural, (child) => child.path, hold);
      };
      const folderRows = (node: KeptFolderNode, depth: number): HTMLLIElement[] =>
        shownIn(node).map((child) => {
          const key = `read:${child.path}`;
          const open = openedKeys.has(key);
          const subfolders = child.folders.length > 0 ? shownIn(child) : [];
          const leaveBtn = el(
            "button",
            {
              type: "button",
              class: "scanner-icon-btn scanner-row-act",
              "aria-label": `Leave out ${child.path}/`,
              title: `Leave out ${child.path}/`
            },
            svgIcon("leave")
          );
          leaveBtn.addEventListener("click", (event) =>
            commitRowAction(leaveBtn, event, () => {
              session.addYours([folderPattern(child.path)]);
            })
          );

          const item = el(
            "li",
            { "data-key": `f:${child.path}` },
            el(
              "div",
              { class: "scanner-row" },
              subfolders.length > 0
                ? renderOpener(key, child.path, open, () => {
                    toggleIn(openedKeys, key);
                    redrawWillRead();
                  })
                : el("span", { class: "scanner-twisty-space" }),
              breakableText("span", `scanner-row-grow${(readIn.get(child.path) ?? 0) === 0 ? " scanner-faded" : ""}`, depth === 0 ? child.name : `${child.name}/`),
              folderCounts(child.path),
              leaveBtn
            )
          );
          if (subfolders.length > 0 && open) {
            const inner = el("ul", { class: "scanner-members" });
            renderPaged(inner, key, folderRows(child, depth + 1), redrawWillRead);
            item.append(inner);
          }
          return item;
        });

      const foldersUl = el("ul", { class: "scanner-tree-list" });
      const topRows = folderRows(result.root, 0);
      if (result.root.looseKept > 0) {
        topRows.push(
          el(
            "li",
            { class: "scanner-row", "data-key": "At the top folder" },
            el("span", { class: "scanner-twisty-space" }),
            el("span", { class: "scanner-row-grow scanner-quiet", text: "At the top folder" }),
            el("span", { class: "scanner-counts", text: result.root.looseKept.toLocaleString() })
          )
        );
      }
      renderPaged(foldersUl, "read-root", topRows, redrawWillRead);

      const kindsUl = el("ul", { class: "scanner-tree-list" });
      const kindOrder: Record<KeptAs, number> = { read: 0, unsupported: 1, nothing: 2 };
      const kindsNatural = byKind(result.kept)
        .map(([kind, n]) => ({ kind, n, as: keptAs(kind.startsWith(".") ? `file${kind}` : kind) }))
        .sort((a, b) => kindOrder[a.as] - kindOrder[b.as] || b.n - a.n);
      const kindRows = inPlace("kinds", kindsNatural, (row) => row.kind, hold).map(({ kind, n, as }) => {
        const leaveKindBtn = kind.startsWith(".")
          ? el(
              "button",
              {
                type: "button",
                class: "scanner-icon-btn scanner-row-act",
                "aria-label": `Leave out every ${kind} file`,
                title: `Leave out *${kind}`
              },
              svgIcon("leave")
            )
          : el("span", { class: "scanner-twisty-space" });
        if (leaveKindBtn instanceof HTMLButtonElement) {
          leaveKindBtn.addEventListener("click", (event) =>
            commitRowAction(leaveKindBtn, event, () => {
              session.addYours([`*${kind.replace(/[\\*?[\]]/gu, (c) => `\\${c}`)}`]);
            })
          );
        }
        return el(
          "li",
          { class: `scanner-row${as === "read" ? "" : " scanner-faded"}`, "data-kept-as": as, "data-key": `k:${kind}` },
          el("span", { class: "scanner-row-grow scanner-code-path", text: kind }),
          as === "read" ? null : el("span", { class: "scanner-quiet", title: as === "unsupported" ? KEPT_WORDS.unsupportedWhy(kind) : KEPT_WORDS.nothingWhy, text: as === "unsupported" ? KEPT_WORDS.unsupportedShort : KEPT_WORDS.nothingShort }),
          el("span", { class: "scanner-counts", text: n.toLocaleString() }),
          leaveKindBtn
        );
      });
      renderPaged(kindsUl, "read-kinds", kindRows, redrawWillRead, 12);

      const next = [
        el("h3", { class: "scanner-column-subhead", text: "By folder" }),
        foldersUl,
        el("h3", { class: "scanner-column-subhead", text: "By kind" }),
        kindsUl
      ];
      if (hold) drawInto(willReadBox, next);
      else drawGliding(willReadColumn, willReadBox, next);
    };

    /**
     * What the hand is on in the lists, and where it stands: the row under the pointer, else the control with the
     * keyboard's focus.
     */
    const anchorOfHand = (): { node: Element; top: number } | undefined => {
      const under = pointerAt ? document.elementFromPoint(pointerAt.x, pointerAt.y)?.closest(".scanner-column-body [data-key]") : null;
      const focused = document.activeElement?.matches(".scanner-column-body :focus-visible") ? document.activeElement : null;
      const node = under ?? focused;
      return node ? { node, top: node.getBoundingClientRect().top } : undefined;
    };
    /**
     * Keeps what the hand is on where it stood, when a drawing changed a height above it, by scrolling its column: the
     * row the pointer is on stays under the pointer.
     */
    const keepUnderHand = (anchor: { node: Element; top: number } | undefined): void => {
      if (!anchor?.node.isConnected) return;
      const by = anchor.node.getBoundingClientRect().top - anchor.top;
      const body = anchor.node.closest(".scanner-column-body");
      if (body && Math.abs(by) >= 0.5) body.scrollTop += by;
    };

    const renderLeaveOut = (result: LeaveOutEvaluation): void => {
      const snap = session.getState();
      const t = result.totals;
      shownResult = result;
      const anchor = anchorOfHand();

      let readCount = 0;
      let unsupportedCount = 0;
      for (const path of result.kept) {
        const as = keptAs(path);
        if (as === "read") readCount += 1;
        else if (as === "unsupported") unsupportedCount += 1;
      }
      const nothingCount = t.read - readCount - unsupportedCount;
      // What the screen keeps, said apart: what a reader will read; what is kept and unsupported, no reader handling its
      // kind; and what is kept with nothing in it to read (until 2026-12-03 all three were counted as "will be read").
      const totalParts: Array<string | Node | null> = [
        el("span", { class: "scanner-totals-strong", text: KEPT_WORDS.read(readCount) }),
        unsupportedCount > 0 ? el("span", { class: "scanner-faded", title: KEPT_WORDS.unsupportedWhy(), text: ` \u00b7 ${KEPT_WORDS.unsupported(unsupportedCount)}` }) : null,
        nothingCount > 0 ? el("span", { class: "scanner-faded", title: KEPT_WORDS.nothingWhy, text: ` \u00b7 ${KEPT_WORDS.nothing(nothingCount)}` }) : null,
        ` \u00b7 ${countLabel(t.leftOutFiles, "file")} left out`,
        adapter.source.lazy && t.notLookedInside > 0
          ? ` \u00b7 ${countLabel(t.notLookedInside, "folder")} not looked inside`
          : null,
        renderCodeBadge(t.restCode)
      ];
      // While the walk goes, its counts are of the folders walked so far: the line keeps its words for listing at its
      // head, and every count of the screen leans (`data-walk="going"`) until the walk ends.
      const going = !result.ended;
      totalsEl.replaceChildren(
        ...(going ? [SCAN_WORDS.listing(adapter.filesListed()), " · "] : []),
        ...totalParts.filter((part): part is string | Node => part !== null)
      );
      layout.dataset.walk = going ? "going" : "ended";

      undoBtn.disabled = !snap.canUndo;
      redoBtn.disabled = !snap.canRedo;
      ignoreCaseInput.checked = snap.ignoreCase;

      if (writeTextarea) {
        writeTextarea = false;
        if (textarea.value !== snap.list) textarea.value = snap.list;
      }
      syncGutter();

      renderSizeBanner(result);
      renderFoundNotice(result);
      renderOffers();
      renderNotes(result);
      renderLeftOutColumn(result);
      renderWillReadColumn(result);
      restorePendingRowFocus(result);
      keepUnderHand(anchor);

      // How the listing went, for whoever measures the page (a probe, a builder): kept off the screen, where it was
      // workshop talk ("Walked lazily · 2,254 folder listings · 2923 ms") on the owner's screen until 2026-12-03.
      if (result.ended) layout.dataset.timings = `${adapter.source.lazy ? "lazy" : "browser"} ${result.timings.listings} ${Math.round(result.timings.totalMs)}`;
    };

    // Wire events
    foundOpenBtn.addEventListener("click", () => {
      foundExpanded = !foundExpanded;
      if (latestResult) renderFoundNotice(latestResult);
    });

    textarea.addEventListener("input", () => {
      syncGutter();
      if (typingTimer !== undefined) window.clearTimeout(typingTimer);
      typingTimer = window.setTimeout(() => {
        typingTimer = undefined;
        commitSessionEdit(() => {
          session.setList(textarea.value);
        }, true);
      }, 300);
    });
    textarea.addEventListener("scroll", () => {
      gutter.scrollTop = textarea.scrollTop;
    });
    textarea.addEventListener("keydown", (event) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      const key = event.key.toLowerCase();
      if (key === "z" && !event.shiftKey) {
        event.preventDefault();
        commitSessionEdit(() => { session.undo(); });
      } else if (key === "y" || (key === "z" && event.shiftKey)) {
        event.preventDefault();
        commitSessionEdit(() => { session.redo(); });
      }
    });

    undoBtn.addEventListener("click", () => commitSessionEdit(() => { session.undo(); }));
    redoBtn.addEventListener("click", () => commitSessionEdit(() => { session.redo(); }));
    ignoreCaseInput.addEventListener("change", () =>
      commitSessionEdit(() => {
        session.setIgnoreCase(ignoreCaseInput.checked);
      })
    );
    clearBtn.addEventListener("click", () => commitSessionEdit(() => { session.clear(); }));

    prefillBtn.addEventListener("click", () => {
      const opening = prefillMenu.hidden;
      prefillMenu.hidden = !opening;
      prefillBtn.setAttribute("aria-expanded", String(opening));
    });
    prefillWhatBtn.addEventListener("click", () => {
      prefillMenu.hidden = true;
      prefillBtn.setAttribute("aria-expanded", "false");
      commitSessionEdit(() => { session.applyProposals(PROPOSED_HEADING); });
    });
    prefillVsBtn.addEventListener("click", () => {
      prefillMenu.hidden = true;
      prefillBtn.setAttribute("aria-expanded", "false");
      commitSessionEdit(() => { session.addBlock(VISUAL_STUDIO_HEADING, VISUAL_STUDIO_IGNORE.split("\n")); });
    });

    copyBtn.addEventListener("click", () => {
      flushTyping();
      const text = session.getState().list;
      void writeClipboard(text).then(written => {
        if (written) listStatus.textContent = "Copied";
        else {
          textarea.select();
          listStatus.textContent = "Selected \u2014 press Ctrl+C";
        }
      });
    });

    saveListBtn.addEventListener("click", () => {
      flushTyping();
      const text = session.getState().list;
      const saved = triggerDownload(
        new Blob([text], { type: "text/plain;charset=utf-8" }),
        `${safeFileSlug(adapter.label)}-leave-out.gitignore`
      );
      listStatus.textContent = saved ? "Saved" : "Download was blocked by this preview environment.";
    });

    loadListBtn.addEventListener("click", () => loadListInput.click());
    loadListInput.addEventListener("change", () => {
      const file = loadListInput.files?.[0];
      loadListInput.value = "";
      if (!file) return;
      void (async () => {
        const text = await file.text();
        commitSessionEdit(() => { session.setList(text); });
        listStatus.textContent = `Loaded ${file.name}`;
      })();
    });

    changeFolderBtn.addEventListener("click", () => {
      if (addingToExisting) returnToExistingExplorer();
      else showWelcome();
    });

    scanBtn.addEventListener("click", () => {
      if (scanWaiting) return;
      flushTyping();
      const settled = settledResult();
      if (settled !== undefined) {
        startScan(settled);
        return;
      }
      // The walk under the list as it stands is still going: the press is kept, the button stands pressed, and the line
      // says what it waits for, in its words for listing.
      scanWaiting = true;
      scanBtn.setAttribute("aria-pressed", "true");
      totalsEl.textContent = SCAN_WORDS.listing(adapter.filesListed());
      const snap = session.getState();
      if (walking === undefined || walking.list !== snap.list || walking.ignoreCase !== snap.ignoreCase) void evaluateAndRender();
    });

    const layout = el(
      "div",
      {
        class: "scanner-leave-out",
        id: "scanner-leave-out",
        ...(sourceDetail ? { "data-source-detail": sourceDetail } : {})
      },
      el(
        "header",
        { class: "scanner-leave-header" },
        el("div", { class: "scanner-leave-title-group" }, folderHeading, addingContextEl, addingLeaveOutNoteEl, totalsEl),
        el("div", { class: "scanner-leave-actions" }, changeFolderBtn, scanBtn)
      ),
      el(
        "div",
        { class: "scanner-leave-main" },
        el(
          "div",
          { class: "scanner-columns" },
          el(
            "section",
            { class: "scanner-column", "aria-label": "Your List" },
            el("h2", { class: "scanner-column-title", text: "Your List" }),
            el(
              "div",
              { class: "scanner-column-body scanner-list-column" },
              el(
                "div",
                { class: "scanner-list-tools" },
                undoBtn,
                redoBtn,
                el("span", { class: "scanner-menu-wrap" }, prefillBtn, prefillMenu),
                copyBtn,
                saveListBtn,
                loadListBtn,
                loadListInput,
                clearBtn,
                listStatus
              ),
              offersBox,
              notesList,
              el("div", { class: "scanner-list-box" }, gutter, textarea),
              ignoreCaseLabel
            )
          ),
          leftOutColumn,
          willReadColumn
        ),
        sizeBanner,
        foundBanner
      ),
      el(
        "footer",
        { class: "scanner-leave-footer" },
        el("span", { text: `${TRUST_LOCAL} ${TRUST_READ_ONLY}` })
      )
    );

    layout.addEventListener("pointermove", (event) => {
      pointerAt = { x: event.clientX, y: event.clientY };
    });
    layout.addEventListener("pointerdown", () => {
      pendingRowFocus = null;
    });
    layout.addEventListener("keydown", (event) => {
      if (event.key === "Tab") pendingRowFocus = null;
    });
    layout.addEventListener("pointerleave", () => {
      pointerAt = undefined;
    });

    shell.replaceChildren(folderInput, fpkInput, layout);
    syncGutter();
    void evaluateAndRender();
  }

  // --------------------------------------------------------------------------
  // 3. Scanning & Opening Progress Views
  // --------------------------------------------------------------------------

  function mountProgressView(initialHeading: string, subtitle?: string, trustMode: "scan" | "saved" = "scan"): {
    update: (heading: string, percent: number | null, detail?: string) => void;
  } {
    document.body.dataset.scannerMode = "shell";
    shell.hidden = false;

    const headingEl = el("h1", {
      id: "scanner-progress-heading",
      class: "scanner-progress-heading",
      role: "status",
      "aria-live": "polite",
      text: initialHeading
    });
    const fillEl = el("div", { class: "scanner-progress-fill is-indeterminate" });
    const trackEl = el("div", { class: "scanner-progress-track", "aria-hidden": "true" }, fillEl);
    const fileEl = el("p", { id: "scanner-progress-file", class: "scanner-progress-file", text: subtitle ?? "" });

    const trustBox = el(
      "div",
      { class: "scanner-trust-box", id: "scanner-progress-trust" },
      svgIcon("shield", true),
      el(
        "div",
        { class: "scanner-trust-copy" },
        el("p", { class: "scanner-trust-lead", text: TRUST_LOCAL }),
        el("p", { class: "scanner-trust-detail", text: trustMode === "saved" ? TRUST_SAVED_DATA_ONLY : TRUST_READ_ONLY })
      )
    );

    const view = el(
      "div",
      { class: "scanner-progress-view", id: "scanner-progress-view" },
      el("section", { class: "scanner-progress-card", "aria-labelledby": "scanner-progress-heading" }, headingEl, trackEl, fileEl, trustBox)
    );
    shell.replaceChildren(folderInput, fpkInput, view);

    return {
      update(heading: string, percent: number | null, detail = ""): void {
        // Words set only when they change: setting the same words again replaces their text and costs the page a layout,
        // at each of the hundreds of turns a large scan's opening takes (2026-12-04).
        if (headingEl.textContent !== heading) headingEl.textContent = heading;
        if (fileEl.textContent !== detail) fileEl.textContent = detail;
        if (percent === null) {
          fillEl.classList.add("is-indeterminate");
          fillEl.style.width = "";
        } else {
          fillEl.classList.remove("is-indeterminate");
          fillEl.style.width = `${Math.max(0, Math.min(100, percent))}%`;
        }
      }
    };
  }

  function showOpeningSavedScan(): ReturnType<typeof mountProgressView> {
    setState("opening");
    return mountProgressView(TRUST_OPENING_SAVED, undefined, "saved");
  }

  /**
   * Runs the scan in a worker made from the worker script the page carries (`scan-worker-entry.ts`), answering what it
   * asks of the folder from `host`, and resolves with the stored form's bytes. The page's thread only answers and draws
   * while it runs.
   */
  async function scanInWorker(host: FileHost, request: ScanRequest, onProgress: (event: ScanProgressEvent) => void): Promise<Uint8Array> {
    const script = await options.workerScript();
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(new Blob([script], { type: "text/javascript" }));
      let worker: Worker;
      try {
        worker = new Worker(url);
      } catch (error) {
        URL.revokeObjectURL(url);
        reject(error instanceof Error ? error : new Error(String(error)));
        return;
      }
      let settled = false;
      const end = (): void => {
        if (settled) return;
        settled = true;
        worker.terminate();
        URL.revokeObjectURL(url);
      };
      worker.addEventListener("error", (event) => {
        event.preventDefault();
        end();
        reject(new Error(event.message || "The scan's worker stopped."));
      });
      worker.addEventListener("message", (event: MessageEvent<WorkerNews>) => {
        if (settled) return;
        const news = event.data;
        if (news.kind === "ask") {
          void answerFrom(host, news).then(
            (answer) => {
              if (!settled) worker.postMessage(answer);
            },
            (error) => {
              end();
              reject(error instanceof Error ? error : new Error(String(error)));
            }
          );
        } else if (news.kind === "progress") onProgress(news.event);
        else if (news.kind === "done") {
          end();
          resolve(news.bytes);
        } else {
          end();
          reject(new Error(news.message));
        }
      });
      worker.postMessage(request);
    });
  }

  async function runScanWorkflow(
    adapter: FolderAdapter,
    list: string,
    ignoreCase: boolean,
    evaluation: LeaveOutEvaluation | undefined
  ): Promise<void> {
    activeSession?.dispose();
    activeSession = null;
    const mergeBase = pendingMergeBase;
    pendingMergeBase = null;
    setState("scanning");

    const progressUi = mountProgressView(SCAN_WORDS.listing(0));
    await yieldFrame();

    let lastPhase = "";
    let lastPaint = 0;

    try {
      const storedFormBytes = await scanInWorker(adapter.host, {
        kind: "scan",
        workspaceRoot: WORKSPACE_ROOT,
        list,
        ignoreCase,
        ownOutput: [OWN_OUTPUT],
        scanner: SCANNER_IDENTITY,
        leftOut: leftOutRecord(evaluation)
      }, (event) => {
        const now = performance.now();
        if (event.phase === lastPhase && now - lastPaint < 48) return;
        lastPhase = event.phase;
        lastPaint = now;
        const formatted = formatScanProgress(event);
        progressUi.update(formatted.heading, formatted.percent, formatted.detail);
      });

      progressUi.update(SCAN_WORDS.saving(100), SCAN_BAR.saving[1]);
      await yieldFrame();

      if (mergeBase) {
        progressUi.update("Joining Folders...", SCAN_BAR.saving[1]);
        await yieldFrame();
        await joinFolder(mergeBase, { label: adapter.label, bytes: storedFormBytes, list, ignoreCase }, {
          step: (done, total) => progressUi.update(SCAN_WORDS.opening, along("opening", done, total)),
          ...(mergeBase.meta.layout ? { stands: { layout: mergeBase.meta.layout } } : {})
        });
        return;
      }

      // The stored form read back and the Explorer drawn: said as work, in slices that each give the page a turn.
      progressUi.update(SCAN_WORDS.opening, SCAN_BAR.opening[0]);
      await yieldFrame();
      const hydrated = await hydrateEstate([{ folderName: adapter.label, bytes: storedFormBytes }], {
        step: (done, total) => progressUi.update(SCAN_WORDS.opening, along("opening", done, total))
      });
      const meta: EmbeddedScanMeta = {
        folderName: hydrated.scans[0]?.folderName ?? adapter.label,
        scannedAt: new Date().toISOString(),
        ignoreCase,
        scanner: SCANNER_IDENTITY,
        source: "scanned"
      };
      openExplorerWith({ data: hydrated.bundle, scans: hydrated.scans, meta, leaveOutList: list });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (mergeBase) {
        const notice = error instanceof DuplicateFolderScanError ? message : `Could not add ${adapter.label}: ${message}`;
        showAddFolderError(notice, mergeBase.meta.folderName);
      } else {
        showWelcome(`Scan could not be completed: ${message}`);
      }
    }
  }

  // --------------------------------------------------------------------------
  // 4. Explorer Handoff, Top-bar Scan Actions (Trust Moment 5), & Save Copy Popover (Trust Moment 4)
  // --------------------------------------------------------------------------

  function openExplorerWith(payload: OpenExplorerPayload): void {
    const { scans, meta, fromPage } = payload;
    lastScan = { scans, meta, fromPage };
    document.body.dataset.scannerMode = "explorer";
    clearProgressStatus(shell);
    shell.hidden = true;
    onOpenExplorer(payload);
    attachExplorerBar(payload);
    setState("explorer");
  }

  /** Joins a folder that was just read to the scans there are, and shows them all. */
  async function joinFolder(base: ScanForCopy, { label, bytes, list, ignoreCase }: Arrival, options: HydrateStoredScanOptions, scene?: SceneBegin): Promise<void> {
    const { bundle, scans } = await hydrateEstate([...base.scans, { folderName: label, bytes }], options);
    const folders = scans.map(entry => entry.folderName);
    const layout = bundle.board ? parseBoard(bundle.board.text).layout : [];
    const meta: EmbeddedScanMeta = {
      folderName: folders.join(" + "),
      folders,
      ...(layout.length ? { layout } : {}),
      ignoreCase,
      source: "scanned"
    };
    openExplorerWith({ data: bundle, scans, meta, leaveOutList: list, ...(scene ? { scene } : {}) });
  }

  /** A folder that somebody put on the board in the one scene and had read there. */
  async function plantFolder(arrival: Arrival, stands: FolderPlaces, scene: SceneBegin): Promise<void> {
    if (!lastScan) throw new Error("There is no map to add it to.");
    await joinFolder(lastScan, arrival, { stands }, scene);
  }

  async function openFromScans(
    scans: readonly NamedStoredScan[],
    meta: EmbeddedScanMeta = {},
    fromPage = false
  ): Promise<void> {
    const openingUi = showOpeningSavedScan();
    await yieldFrame();
    const hydrated = await hydrateEstate(scans, {
      step: (done, total) => openingUi.update(TRUST_OPENING_SAVED, (100 * done) / total),
      ...(meta.layout ? { stands: { layout: meta.layout } } : {})
    });
    const folders = hydrated.scans.map(entry => entry.folderName);
    const scannerFromScan = hydrated.bundle.scans?.[0]?.scanner;
    const mergedMeta: EmbeddedScanMeta = {
      source: "saved",
      ...(hydrated.scans.length === 1 && scannerFromScan ? { scanner: scannerFromScan } : {}),
      ...meta,
      ...(hydrated.scans.length > 1
        ? { folderName: meta.folderName || folders.join(" + "), folders }
        : {}),
      ...(isReadOnlyMode || meta.readOnly ? { readOnly: true } : {})
    };
    openExplorerWith({ data: hydrated.bundle, scans: hydrated.scans, meta: mergedMeta, fromPage });
  }

  async function openFromFpkBytes(bytes: Uint8Array, meta: EmbeddedScanMeta = {}, fromPage = false): Promise<void> {
    await openFromScans([{ folderName: meta.folderName ?? "", bytes }], meta, fromPage);
  }

  function openSaveCopyModal(payload: OpenExplorerPayload, opener: HTMLElement): void {
    const existingBackdrop = document.getElementById("scanner-save-backdrop");
    if (existingBackdrop) {
      existingBackdrop.remove();
      opener.setAttribute("aria-expanded", "false");
      return;
    }

    const statusEl = el("p", { id: "scanner-save-status", class: "scanner-modal-status", role: "status", "aria-live": "polite" });
    const slug = safeFileSlug(payload.meta.folderName);
    const sizes = estimateCopySizes(pristineRoot, payload);

    const positionPopover = (): void => {
      const margin = 8;
      const anchor = opener.getBoundingClientRect();
      const width = Math.min(440, window.innerWidth - margin * 2);
      dialog.style.width = `${width}px`;
      const rect = dialog.getBoundingClientRect();
      const rawLeft = anchor.right - rect.width;
      const left = Math.max(margin, Math.min(rawLeft, window.innerWidth - rect.width - margin));
      const top = Math.max(margin, Math.min(anchor.bottom + 8, window.innerHeight - rect.height - margin));
      dialog.style.left = `${Math.round(left)}px`;
      dialog.style.top = `${Math.round(top)}px`;
      dialog.style.maxHeight = `${Math.max(180, Math.round(window.innerHeight - top - margin))}px`;
    };

    let closed = false;
    const closeModal = (): void => {
      closed = true;
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", positionPopover);
      backdrop.remove();
      opener.setAttribute("aria-expanded", "false");
      opener.focus({ preventScroll: true });
    };

    const optionButtons: HTMLButtonElement[] = [];

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeModal();
        return;
      }
      if (optionButtons.length === 0) return;
      const currentIndex = optionButtons.indexOf(document.activeElement as HTMLButtonElement);
      if (event.key === "ArrowDown") {
        event.preventDefault();
        const next = currentIndex < 0 ? 0 : (currentIndex + 1) % optionButtons.length;
        optionButtons[next].focus({ preventScroll: true });
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        const prev = currentIndex < 0 ? optionButtons.length - 1 : (currentIndex - 1 + optionButtons.length) % optionButtons.length;
        optionButtons[prev].focus({ preventScroll: true });
      } else if (event.key === "Home") {
        event.preventDefault();
        optionButtons[0].focus({ preventScroll: true });
      } else if (event.key === "End") {
        event.preventDefault();
        optionButtons[optionButtons.length - 1].focus({ preventScroll: true });
      }
    };

    const closeBtn = el(
      "button",
      { id: "scanner-save-close", type: "button", class: "scanner-icon-btn", "aria-label": "Close Save Copy menu" },
      svgIcon("clear")
    );
    closeBtn.addEventListener("click", closeModal);

    const makeOption = (
      id: string,
      iconName: IconName,
      title: string,
      description: string,
      onClick: () => void,
      emphasis = false
    ): HTMLButtonElement => {
      const btn = el(
        "button",
        {
          id,
          type: "button",
          role: "menuitem",
          class: `scanner-btn scanner-save-option${emphasis ? " scanner-save-option--primary" : ""}`
        },
        svgIcon(iconName, true),
        el(
          "span",
          { class: "scanner-save-option-copy" },
          el("span", { class: "scanner-save-option-title", text: title }),
          el("span", { class: "scanner-save-option-desc", text: description })
        )
      );
      btn.addEventListener("click", onClick);
      optionButtons.push(btn);
      return btn;
    };

    const saveDownload = (blob: Blob, fileName: string): void => {
      const saved = triggerDownload(blob, fileName);
      statusEl.textContent = saved ? `Saved ${fileName}` : "Download was blocked by this preview environment.";
    };

    const saveShareBtn = makeOption(
      "scanner-save-share-html",
      "share",
      "Lightweight Share (.html)",
      `Read-only snapshot for SharePoint or Teams \u2014 no scanner or grammars (${formatApproxSize(sizes.shareBytes)} \u00b7 ${slug}-share.html)`,
      () => {
        const html = serializeReadOnlyShareHtml(pristineRoot, payload);
        saveDownload(new Blob([html], { type: "text/html;charset=utf-8" }), `${slug}-share.html`);
      },
      true
    );

    const saveFilledBtn = makeOption(
      "scanner-save-filled-html",
      "save",
      "Portable Workbench (.html)",
      `Full self-contained copy with built-in scanner \u2014 can add folders or save blank copies (${formatApproxSize(sizes.workbenchBytes)} \u00b7 ${slug}-live-documentation.html)`,
      () => {
        const html = serializeSelfContainedHtml(pristineRoot, payload);
        saveDownload(new Blob([html], { type: "text/html;charset=utf-8" }), `${slug}-live-documentation.html`);
      }
    );

    const saveBlankBtn = makeOption(
      "scanner-save-blank-html",
      "folder",
      "Blank Copy (.html)",
      "Empty scanning page with no scan data (live-documentation-scanner.html)",
      () => {
        const html = serializeSelfContainedHtml(pristineRoot, null);
        saveDownload(new Blob([html], { type: "text/html;charset=utf-8" }), "live-documentation-scanner.html");
      }
    );

    const saveFpkButtons: HTMLButtonElement[] = payload.scans.length === 1
      ? [
          makeOption(
            "scanner-save-fpk",
            "file",
            "Stored Scan (.fpk)",
            `Compact binary scan facts (${slug}.fpk)`,
            () => {
              saveDownload(
                new Blob([new Uint8Array(payload.scans[0].bytes)], { type: "application/octet-stream" }),
                `${slug}.fpk`
              );
            }
          )
        ]
      : payload.scans.map((entry, index) => {
          const folderSlug = safeFileSlug(entry.folderName);
          const fileName = `${folderSlug}.fpk`;
          return makeOption(
            `scanner-save-fpk-${index + 1}`,
            "file",
            `Stored Scan: ${entry.folderName} (.fpk)`,
            `That folder\u2019s own scan facts (${formatApproxSize(entry.bytes.byteLength)} \u00b7 ${fileName})`,
            () => {
              saveDownload(new Blob([new Uint8Array(entry.bytes)], { type: "application/octet-stream" }), fileName);
            }
          );
        });

    const saveGitignoreBtn =
      payload.leaveOutList === undefined
        ? null
        : makeOption(
            "scanner-save-gitignore",
            "copy",
            "Leave-Out List (.gitignore)",
            `Pattern list used for this scan (${slug}-leave-out.gitignore)`,
            () => {
              saveDownload(
                new Blob([payload.leaveOutList ?? ""], { type: "text/plain;charset=utf-8" }),
                `${slug}-leave-out.gitignore`
              );
            }
          );

    const trustNotice = el(
      "div",
      { class: "scanner-trust-box scanner-trust-box--compact", id: "scanner-save-trust" },
      svgIcon("shieldCheck"),
      el("div", { class: "scanner-trust-copy" }, el("p", { class: "scanner-trust-detail", text: TRUST_SAVE_COPY }))
    );

    const visibleOnSheet = visibleSheetCardCount(document);
    const worldSlice = activeWorldSlice(document);
    const totalFallback = Object.keys(payload.data.graph.files).length;
    const savedFallbackLabel = `${countLabel(totalFallback, "file")} in the saved copy`;
    const initialHeadline = visibleOnSheet !== undefined && visibleOnSheet < totalFallback
      ? `${countLabel(visibleOnSheet, "file")} on this sheet \u00b7 ${savedFallbackLabel}`
      : worldSlice
        ? worldSlice === true
          ? `Filtered World Map view \u00b7 ${savedFallbackLabel}`
          : `Showing ${worldSlice.shown} of ${worldSlice.total} systems in this slice \u00b7 ${savedFallbackLabel}`
        : savedFallbackLabel;
    const sliceWarningFallback = worldSlice
      ? `Visual filters do not remove hidden systems from the saved file \u2014 this copy carries the full scan (${countLabel(totalFallback, "file")}).`
      : "";
    const honestyHeadline = el("p", {
      id: "scanner-save-honesty-headline",
      class: "scanner-trust-title",
      text: initialHeadline
    });
    const honestyDetails = el("p", {
      id: "scanner-save-honesty-details",
      class: "scanner-trust-detail",
      text: sliceWarningFallback
        ? `${sliceWarningFallback} Checking saved scan bytes\u2026`
        : "Checking saved scan bytes\u2026"
    });
    const honestyNotice = el(
      "div",
      { class: "scanner-trust-box scanner-trust-box--compact", id: "scanner-save-honesty" },
      el("div", { class: "scanner-trust-copy" }, honestyHeadline, honestyDetails)
    );

    const boardAttachment: string | boolean = usesPageAttachments(payload) && payload.meta.board
      ? payload.meta.board.path
      : false;
    const extraBundledDocs = usesPageAttachments(payload) && payload.data.bundledMarkdown
      ? Object.keys(payload.data.bundledMarkdown).filter(p => !(p in payload.data.graph.files)).length
      : 0;
    const historyAttachment = copyHistorySummary(payload, document);

    void summarizeCopyContents(payload.scans, {
      visibleOnSheet,
      worldSlice,
      extraBundledDocs,
      board: boardAttachment,
      history: historyAttachment
    }).then(summary => {
      if (closed) return;
      const lines = formatCopyHonestyLines(summary);
      honestyHeadline.textContent = lines.headline;
      honestyDetails.textContent = lines.details;
      positionPopover();
    }).catch(() => {
      if (closed) return;
      honestyDetails.textContent = sliceWarningFallback;
    });

    const dialog = el(
      "div",
      {
        id: "scanner-save-dialog",
        class: "scanner-save-popover",
        role: "dialog",
        "aria-labelledby": "scanner-save-title"
      },
      el(
        "div",
        { class: "scanner-modal-header" },
        el("h2", { id: "scanner-save-title", class: "scanner-modal-title", text: "Save Copy" }),
        closeBtn
      ),
      honestyNotice,
      trustNotice,
      // The list is offered only in the session that scanned, where the person made it: a saved copy does not hold it.
      el(
        "div",
        { class: "scanner-save-options", role: "menu", "aria-label": "Save copy formats" },
        saveShareBtn,
        saveFilledBtn,
        el("hr", { class: "scanner-save-divider" }),
        saveBlankBtn,
        ...saveFpkButtons,
        saveGitignoreBtn
      ),
      statusEl
    );

    const backdrop = el("div", { id: "scanner-save-backdrop", class: "scanner-popover-backdrop" }, dialog);
    backdrop.addEventListener("click", (event) => {
      if (event.target === backdrop) closeModal();
    });

    opener.setAttribute("aria-expanded", "true");
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", positionPopover);
    document.body.append(backdrop);
    positionPopover();
    saveShareBtn.focus({ preventScroll: true });
  }

  function attachExplorerBar(payload: OpenExplorerPayload): void {
    const slot = document.getElementById("scan-actions-slot");
    if (!slot) return;
    explorerBarEvents?.abort();
    explorerBarEvents = new AbortController();
    const { signal } = explorerBarEvents;
    document.getElementById("scanner-explorer-bar")?.remove();
    document.getElementById("scanner-scan-menu")?.remove();
    document.getElementById("scanner-save-copy-btn")?.remove();

    const fileCount = Object.keys(payload.data.graph.files).length;
    const isSaved = payload.meta.source === "saved";
    const readOnly = isReadOnlyMode || Boolean(payload.meta.readOnly);
    const folderLabel = payload.meta.folderName || "Scanned folder";

    if (readOnly) {
      // On a website that keeps an empty scanner beside its maps, this one offers it: to be opened there, or taken home.
      const scanner = window.location.protocol.startsWith("http") ? resolveBlankScannerHref(payload.meta.blankScannerHref, window.location.href, window.location.origin) : undefined;
      if (scanner) {
        mountHostedBlankCopyBar(slot, scanner);
        return;
      }
      const provenanceChip = el(
        "div",
        {
          id: "scanner-provenance-chip",
          class: "scanner-bar-provenance scanner-bar-provenance--compact",
          "data-provenance": "read-only",
          title: `${PROVENANCE_READ_ONLY}: ${folderLabel} (${countLabel(fileCount, "file")}) \u2014 ${TRUST_SAVED_DATA_ONLY}`
        },
        svgIcon("file"),
        el("span", { text: PROVENANCE_READ_ONLY })
      );

      const bar = el(
        "div",
        {
          id: "scanner-explorer-bar",
          class: "scanner-explorer-bar scanner-explorer-bar--topbar",
          "data-read-only": "true",
          role: "group",
          "aria-label": "Snapshot details"
        },
        provenanceChip
      );

      slot.append(bar);
      return;
    }

    const moreMenu = document.getElementById("frame-more-menu");
    const saveCopyBtn = el(
      "button",
      {
        id: "scanner-save-copy-btn",
        type: "button",
        class: moreMenu ? "frame-more-item frame-more-item--primary" : "scanner-btn scanner-btn--accent scanner-bar-save",
        ...(moreMenu ? { role: "menuitem" } : {}),
        "aria-haspopup": "dialog",
        "aria-expanded": "false",
        "aria-label": "Save Copy",
        title: "Save a Lightweight Share HTML, Portable Workbench HTML, blank copy, or stored scan (.fpk)"
      },
      svgIcon("save"),
      el("span", { class: moreMenu ? "frame-more-item-label" : "scanner-bar-label", text: "Save Copy" })
    );
    saveCopyBtn.addEventListener("click", () => {
      closeScanMenu();
      const anchor = moreMenu
        ? (document.getElementById("frame-more-btn") as HTMLButtonElement | null) ?? saveCopyBtn
        : saveCopyBtn;
      openSaveCopyModal(payload, anchor);
    });

    const addFolderBtn = el(
      "button",
      {
        id: "scanner-add-folder-btn",
        type: "button",
        class: "scanner-btn scanner-btn--ghost scanner-scan-menu-item",
        title: `Scan another local folder onto one World Map (${TRUST_UPLOAD_NOTE})`
      },
      svgIcon("keep"),
      el("span", { text: "Add Folder" })
    );
    addFolderBtn.addEventListener("click", () => {
      closeScanMenu();
      void pickAdditionalFolder();
    });

    const newScanBtn = el(
      "button",
      {
        id: "scanner-new-scan-btn",
        type: "button",
        class: "scanner-btn scanner-btn--ghost scanner-scan-menu-item",
        title: "Start a fresh scan or open another saved scan"
      },
      svgIcon("refresh"),
      el("span", { text: "New Scan" })
    );
    newScanBtn.addEventListener("click", () => {
      closeScanMenu();
      onNewScan();
    });

    const provenanceChip = el(
      "div",
      {
        id: "scanner-provenance-chip",
        class: "scanner-bar-provenance",
        "data-provenance": isSaved ? "saved" : "scanned",
        ...(isSaved ? { title: TRUST_SAVED_DATA_ONLY } : {})
      },
      svgIcon(isSaved ? "file" : "shield"),
      el("span", { text: isSaved ? PROVENANCE_SAVED : PROVENANCE_SCANNED })
    );

    const scanMenu = el(
      "div",
      {
        id: "scanner-scan-menu",
        class: "scanner-scan-menu",
        role: "dialog",
        "aria-label": "Scan actions",
        hidden: true
      },
      el(
        "div",
        { class: "scanner-bar-head" },
        el("span", { class: "scanner-bar-folder", title: folderLabel, text: folderLabel }),
        el("span", { class: "scanner-bar-count", text: countLabel(fileCount, "file") })
      ),
      provenanceChip,
      el("div", { class: "scanner-scan-menu-actions" }, addFolderBtn, newScanBtn)
    );

    const scanMenuBtn = el(
      "button",
      {
        id: "scanner-menu-btn",
        type: "button",
        class: "scanner-btn scanner-btn--ghost scanner-bar-menu-btn",
        "aria-haspopup": "dialog",
        "aria-expanded": "false",
        "aria-controls": "scanner-scan-menu",
        "aria-label": `Scan: ${folderLabel}`,
        title: `${folderLabel} (${countLabel(fileCount, "file")}) \u2014 ${isSaved ? PROVENANCE_SAVED : PROVENANCE_SCANNED}`
      },
      svgIcon(isSaved ? "file" : "shield"),
      el("span", { class: "scanner-bar-label", text: "Scan" })
    );

    const closeScanMenu = (restoreFocus = false): void => {
      if (scanMenu.hidden) return;
      scanMenu.hidden = true;
      scanMenuBtn.setAttribute("aria-expanded", "false");
      if (restoreFocus) scanMenuBtn.focus({ preventScroll: true });
    };

    const openScanMenu = (): void => {
      scanMenu.hidden = false;
      scanMenuBtn.setAttribute("aria-expanded", "true");
      const anchor = scanMenuBtn.getBoundingClientRect();
      const margin = 8;
      const width = Math.min(280, window.innerWidth - margin * 2);
      scanMenu.style.width = `${width}px`;
      const left = Math.max(margin, Math.min(anchor.right - width, window.innerWidth - width - margin));
      scanMenu.style.left = `${Math.round(left)}px`;
      scanMenu.style.top = `${Math.round(anchor.bottom + 8)}px`;
      addFolderBtn.focus({ preventScroll: true });
    };

    scanMenuBtn.addEventListener("click", () => {
      if (scanMenu.hidden) openScanMenu();
      else closeScanMenu(false);
    });

    document.addEventListener("pointerdown", (event) => {
      if (scanMenu.hidden) return;
      const target = event.target instanceof Node ? event.target : null;
      if (!target || scanMenu.contains(target) || scanMenuBtn.contains(target)) return;
      closeScanMenu(false);
    }, { signal });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !scanMenu.hidden) {
        event.stopPropagation();
        closeScanMenu(true);
      }
    }, { capture: true, signal });

    const bar = el(
      "div",
      {
        id: "scanner-explorer-bar",
        class: "scanner-explorer-bar scanner-explorer-bar--topbar",
        role: "group",
        "aria-label": "Scan controls"
      },
      ...(moreMenu ? [] : [saveCopyBtn]),
      scanMenuBtn,
      scanMenu,
      addFolderInput
    );

    if (moreMenu) {
      moreMenu.prepend(saveCopyBtn);
    }
    slot.append(bar);
  }

  const handle: LiveDocsScannerHandle = {
    state: uiState,
    getLastScanBytes: () => (lastScan && lastScan.scans.length === 1 ? lastScan.scans[0].bytes : null),
    getLastScans: () => lastScan?.scans ?? null,
    getLastScanMeta: () => lastScan?.meta ?? null,
    openFromFpkBytes,
    serializeFilledHtml: () => lastScan && serializeSelfContainedHtml(pristineRoot, lastScan),
    serializeReadOnlyShareHtml: () => lastScan && serializeReadOnlyShareHtml(pristineRoot, lastScan),
    serializeBlankHtml: () => {
      if (isReadOnlyMode) {
        throw new Error("Cannot create a blank scanner copy from a read-only share snapshot.");
      }
      return serializeSelfContainedHtml(pristineRoot, null);
    }
  };

  void activeAdapter;

  return {
    showWelcome,
    showReadOnlyError,
    showOpeningSavedScan,
    openEmbeddedScan: (embedded) => {
      const scans = "scans" in embedded
        ? embedded.scans
        : [{ folderName: embedded.meta.folderName ?? "", bytes: embedded.bytes }];
      return openFromScans(scans, { ...embedded.meta, source: "saved" }, true);
    },
    attachExplorerBar,
    plantFolder,
    handle
  };
}

/** Clears the scanner progress live region once the shell is hidden behind the Explorer. */
export function clearProgressStatus(container: ParentNode): void {
  const heading = container.querySelector("#scanner-progress-heading");
  if (!heading) return;
  heading.textContent = "";
  heading.removeAttribute("role");
  heading.removeAttribute("aria-live");
}
