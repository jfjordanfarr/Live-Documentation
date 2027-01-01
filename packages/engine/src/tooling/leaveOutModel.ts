/**
 * Productized one-list leave-out model shared by the scanning page and the CLI twin.
 *
 * @remarks
 * Promoted from `Probes/leave-out/choice/model.mjs` and `as-text.ts` (2026-11-21) with two performance fixes for
 * 100k-file trees:
 * 1. **O(1) per-folder bottom-up rollups:** each listed folder caches immutable `{ fileCount, codeCount, kinds,
 *    firstCodeFile }` once its subtree finishes listing, and evidence-folder code totals are propagated up their
 *    ancestors once per `(ignoreCase, listing)` state. Pruned folders are accounted in O(1) instead of rescanning
 *    tens of thousands of files beneath them on every edit.
 * 2. **Iterative work stack:** cached folders are traversed synchronously without creating per-folder microtasks;
 *    evaluation only `await`s when fetching an unlisted folder from the source or yielding every `yieldEveryMs` ms
 *    so browser UIs stay responsive.
 *
 * Pure of any Node or browser module: reads nothing from disk directly and imports only engine modules.
 *
 * It also words what a scan records of what it left out ({@link leftOutRecord}), for the page and the command line
 * alike, so that one folder and one list give one record whichever of the two made the scan.
 *
 * @module
 */

import type { LeftOut } from "@live-documentation/stored-form";

import {
  hasReader,
  LIVE_DOCUMENTATION_SOURCE_FILE_NAMES
} from "../config/liveDocumentationConfig";
import path from "./enginePath";
import {
  fromGitignores,
  fromTfignores,
  leaveOut,
  proposeLines,
  type DecidingLine,
  type LeaveOut,
  type ProposedLine
} from "./leaveOut";
import { decodeSourceText } from "./sourceText";
import type { FileHost } from "./workspaceFiles";

/** The tool's own default output folder, never scanned. */
export const OWN_OUTPUT = ".live-documentation";

/** Entry kind reported by a {@link LeaveOutSource}. */
export type LeaveOutEntryKind = "file" | "folder";

/** One immediate child of a folder reported by a {@link LeaveOutSource}. */
export interface LeaveOutEntry {
  name: string;
  kind: LeaveOutEntryKind;
}

/**
 * Folder and small-text-file provider for {@link createLeaveOutSession}.
 *
 * Implemented over a disk `FileHost` ({@link createFileHostLeaveOutSource}), an in-memory pre-listed tree
 * ({@link createMemoryLeaveOutSource}), a browser `FileSystemDirectoryHandle`, or an `<input webkitdirectory>` list.
 */
export interface LeaveOutSource {
  /** Display label for the scanned root folder. */
  label?: string;
  /**
   * True when folders are listed on demand (disk host, File System Access API); false when the full listing is
   * already known ahead of time (`allFiles` populated from `<input webkitdirectory>` or memory).
   */
  lazy: boolean;
  /** Lists immediate files and subfolders of a workspace-relative folder (`""` for the root). */
  list(folder: string): Promise<readonly LeaveOutEntry[]> | readonly LeaveOutEntry[];
  /** Reads a small text file (such as `.gitignore`, `.tfignore`, or `.git/config`), or `undefined` when absent. */
  text(file: string): Promise<string | undefined> | string | undefined;
  /** Optional pre-listed workspace-relative file paths when `lazy` is `false`. */
  allFiles?: readonly string[];
  /** Optional pre-listed workspace-relative folder paths (excluding `""`) when `lazy` is `false`. */
  folders?: readonly string[];
  /** Optional immediate child names (folders with trailing `/`) for a folder when `lazy` is `false`. */
  names?: (folder: string) => readonly string[];
}

/** One folder left out whole by a line of the list or a fixed rule. */
export interface PrunedFolderEntry {
  path: string;
  /** Total files beneath this folder when known, or `null` when never listed ("not looked inside"). */
  files: number | null;
  /** Total reader-read files beneath this folder when known (`0` when not looked inside). */
  codeCount: number;
  /** Reader-read files beneath this folder outside every evidence folder (build output / packages). */
  restCode: number;
  /** First reader-read file beneath this folder, when known. */
  firstCodeFile?: string;
}

/** Shared summary of what one line or fixed rule leaves out. */
export interface LeaveOutGroup {
  folders: PrunedFolderEntry[];
  files: string[];
  kinds: Map<string, number>;
  leftOut: number;
  restCodeFiles: string[];
  restCode: number;
}

/** Files and folders left out by a specific line of the list. */
export interface LeaveOutLineGroup extends LeaveOutGroup {
  line: DecidingLine;
  fixed?: undefined;
}

/** Files and folders left out by an always-on rule (`version control` or `own output`). */
export interface LeaveOutFixedGroup extends LeaveOutGroup {
  fixed: "version control" | "own output";
  line?: undefined;
}

/** Kept folder tree node with kept file counts rolled up from descendants. */
export interface KeptFolderNode {
  path: string;
  name: string;
  kept: true;
  folders: KeptFolderNode[];
  filesKept: number;
  looseKept: number;
}

/** An ignore file discovered in an entered folder, offered to the person to use, add, or ignore. */
export interface FoundIgnoreFile {
  path: string;
  kind: ".gitignore" | ".tfignore";
  text: string;
}

/** A `!` negation line that could name files beneath one or more folders left out whole. */
export interface NegationNote {
  number: number;
  text: string;
  folders: string[];
}

/** Top-level counts for an evaluation. */
export interface LeaveOutTotals {
  read: number;
  leftOutFiles: number;
  notLookedInside: number;
  /** Reader-read files left out by list lines outside evidence folders ("look like your own code"). */
  restCode: number;
}

/** Timing breakdown for an evaluation pass. */
export interface LeaveOutTimings {
  totalMs: number;
  listMs: number;
  decideMs: number;
  countMs: number;
  listings: number;
  folders: number;
}

/** Complete result of evaluating the current one-list leave-out rules against a source. */
export interface LeaveOutEvaluation {
  label: string;
  list: string;
  ignoreCase: boolean;
  /** True when a newer evaluation, an abort signal, or `dispose()` superseded this pass before it completed. */
  superseded: boolean;
  /**
   * True for the walk's end; false for a part of it handed to {@link EvaluateOptions.onPartial} while the walk goes on,
   * whose counts are of the folders walked so far and still growing.
   */
  ended: boolean;
  root: KeptFolderNode;
  kept: string[];
  lines: LeaveOutLineGroup[];
  fixed: LeaveOutFixedGroup[];
  notes: NegationNote[];
  found: FoundIgnoreFile[];
  gitIgnoreCase?: boolean;
  totals: LeaveOutTotals;
  timings: LeaveOutTimings;
}

/** Progress update reported periodically during a long evaluation walk. */
export interface LeaveOutProgress {
  foldersListed: number;
  filesKept: number;
}

/** Options for {@link LeaveOutSession.evaluate}. */
export interface EvaluateOptions {
  onProgress?: (progress: LeaveOutProgress) => void;
  signal?: AbortSignal;
  /** Override how often (in ms) long walks yield to the event loop (`0` disables yielding). */
  yieldEveryMs?: number;
  /**
   * The walk so far, answered in parts while it goes (`ended: false`), so that a screen can show and be used before the
   * walk ends (root, 2026-12-03: the owner's folders take minutes to list, most of them in folders the first suggestion
   * leaves out). Each part is its own copy, never changed after.
   */
  onPartial?: (partial: LeaveOutEvaluation) => void;
  /** The least time (in ms) between two parts; `0` answers a part after every folder (default `250`). */
  partialEveryMs?: number;
}

/** Choice taken on discovered `.gitignore` / `.tfignore` files. */
export type FoundIgnoreChoice = "use" | "add" | "ignore";

/** Options for {@link LeaveOutSession.applyIgnoreFiles}. */
export interface ApplyIgnoreFilesOptions {
  /** Subset of discovered ignore file paths to take in; defaults to all discovered ignore files. */
  paths?: readonly string[];
}

/** Result of applying a choice on discovered ignore files. */
export interface ApplyIgnoreFilesResult {
  choice: FoundIgnoreChoice;
  list: string;
  ignoreCase: boolean;
  takenFiles: FoundIgnoreFile[];
  differences: string[];
}

/** Evidence-based starting-list proposals generated from the source's folders. */
export interface ProposedStartingList {
  proposals: ProposedLine[];
  lines: string[];
  text: string;
  actingCount: number;
}

/** Preview of how many currently known files a candidate pattern list would leave out. */
export interface ListPreview {
  leftOutFiles: number;
  notLookedInside: number;
  actingLines: number;
}

/** Plain-language and structured explanation of why a single path is kept or left out. */
export interface LeaveOutExplanation {
  path: string;
  kind: LeaveOutEntryKind;
  kept: boolean;
  line?: DecidingLine;
  fixed?: "version control" | "own output";
  /** When excluded because an ancestor folder was left out whole, the shallowest such ancestor path. */
  prunedAncestor?: string;
  notes: string[];
  summary: string;
}

/** One heading-delimited block of the list text (lines `first`..`last`, 1-based inclusive). */
export interface ListBlock {
  title: string;
  first: number;
  last: number;
}

/** Read-only snapshot of a {@link LeaveOutSession}'s current state. */
export interface LeaveOutSessionSnapshot {
  list: string;
  ignoreCase: boolean;
  ownOutput: readonly string[];
  canUndo: boolean;
  canRedo: boolean;
  foundChoice: FoundIgnoreChoice | undefined;
  foundDifferences: readonly string[];
  lastResult: LeaveOutEvaluation | undefined;
  disposed: boolean;
}

/** Options for {@link createLeaveOutSession}. */
export interface LeaveOutSessionOptions {
  source: LeaveOutSource;
  /** Initial pattern list text (defaults to `""`). */
  list?: string;
  /** Whether names match without regard to case (defaults to `true`, matching Windows). */
  ignoreCase?: boolean;
  /** Relative output folders of this tool, never scanned (defaults to `[OWN_OUTPUT]`). */
  ownOutput?: readonly string[];
  /** How often (in ms) long walks yield to the event loop (defaults to `20`; `0` disables yielding). */
  yieldEveryMs?: number;
}

/** Stateful one-list leave-out session shared by the scanning page and CLI twin. */
export interface LeaveOutSession {
  /** Current session state snapshot. */
  getState(): LeaveOutSessionSnapshot;
  /** Replaces the list text, recording an undo step when changed. */
  setList(text: string): void;
  /** Sets whether pattern names match without regard to case. */
  setIgnoreCase(ignoreCase: boolean): void;
  /** Undoes the last list/ignore-file change; returns `false` if nothing to undo. */
  undo(): boolean;
  /** Redoes the last undone change; returns `false` if nothing to redo. */
  redo(): boolean;
  /** Appends a `### <heading>` block of pattern lines at the end of the list. */
  addBlock(heading: string, lines: readonly string[]): void;
  /** Appends lines into the trailing `### Yours` block (creating it if needed). */
  addYours(lines: readonly string[], comment?: string): void;
  /** Removes lines `firstLine`..`lastLine` (1-based inclusive) from the list. */
  removeLines(firstLine: number, lastLine?: number): void;
  /** Empties the list text (undoable). */
  clear(): void;
  /** Applies a `use` (replace), `add` (append), or `ignore` choice on discovered ignore files. */
  applyIgnoreFiles(choice: FoundIgnoreChoice, options?: ApplyIgnoreFilesOptions): ApplyIgnoreFilesResult;
  /** Computes evidence-based starting-list proposals from known folders via `proposeLines`. */
  proposeStartingLines(): ProposedStartingList;
  /** Appends proposed starting lines as a block in the list and returns the proposals. */
  applyProposals(heading?: string): ProposedLine[];
  /** Quickly estimates how many known files a candidate pattern list would leave out. */
  previewList(listText: string, ignoreCaseOverride?: boolean): ListPreview;
  /** Walks/evaluates the source under the current list, superseding any earlier in-flight evaluation. */
  evaluate(options?: EvaluateOptions): Promise<LeaveOutEvaluation>;
  /** Explains why a workspace-relative file or folder path is kept or left out by the current list. */
  explain(targetPath: string, kind?: LeaveOutEntryKind): LeaveOutExplanation;
  /** Disposes the session and cancels any in-flight evaluation. */
  dispose(): void;
}

/** Options for {@link formatLeaveOutSummary}. */
export interface FormatLeaveOutSummaryOptions {
  /** Override display label for the scanned folder (defaults to `result.label`). */
  label?: string;
  /** Override whether discovered ignore files were already taken into the list (for CLI wording). */
  usedFound?: boolean;
  /** Whether to include the usage hint line (defaults to `true`). */
  includeHint?: boolean;
  /** Whether to include the timing summary line (defaults to `true`). */
  includeTimings?: boolean;
}

// ============================================================================
// Pure helpers
// ============================================================================

const SOURCE_FILE_NAMES = new Set<string>(LIVE_DOCUMENTATION_SOURCE_FILE_NAMES);
const READER_BY_KIND = new Map<string, boolean>();

function kindHasReader(kind: string): boolean {
  let answer = READER_BY_KIND.get(kind);
  if (answer === undefined) {
    answer = kind.startsWith(".") && hasReader(`file${kind}`);
    READER_BY_KIND.set(kind, answer);
  }
  return answer;
}

function nameHasReader(name: string, kind: string): boolean {
  return SOURCE_FILE_NAMES.has(name) || kindHasReader(kind);
}

const isIgnoreFile = (name: string): boolean => name === ".gitignore" || name.toLowerCase() === ".tfignore";

const pause = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/** How many times a part's cost the walk goes on before the next part: parts take at most a fifth of the walk. */
const PART_COST_SHARE = 4;

/** A path naming one folder from the top, by git's rules, with wildcard/comment characters escaped. */
export function folderPattern(folderPath: string): string {
  return `/${folderPath.replace(/[\\*?[\]!#]/gu, (character) => `\\${character}`)}/`;
}

/** A path naming one file from the top, by git's rules, with wildcard/comment characters escaped. */
export function filePattern(filePath: string): string {
  return folderPattern(filePath).slice(0, -1);
}

/** The kind of a file: its lower-cased extension, or `"(no extension)"`. */
export function kindOf(file: string): string {
  const name = file.slice(file.lastIndexOf("/") + 1);
  return kindOfName(name);
}

function kindOfName(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot).toLowerCase() : "(no extension)";
}

/** Counts lines in the list that act: neither blank nor comments. */
export function actingLineCount(list: string): number {
  let count = 0;
  for (const line of list.split("\n")) {
    const trimmed = line.trim();
    if (trimmed !== "" && !trimmed.startsWith("#")) count += 1;
  }
  return count;
}

/** Splits the list into `###` heading blocks (lines above the first heading form the first block with empty title). */
export function blocksOf(list: string): ListBlock[] {
  const lines = list.split("\n");
  const blocks: ListBlock[] = [];
  lines.forEach((line, index) => {
    if (line.startsWith("### ") || blocks.length === 0) {
      blocks.push({ title: line.startsWith("### ") ? line.slice(4).trim() : "", first: index + 1, last: index + 1 });
    } else {
      blocks[blocks.length - 1].last = index + 1;
    }
  });
  return blocks;
}

/** What will be read, grouped by file kind, largest first. */
export function byKind(kept: readonly string[]): Array<[string, number]> {
  const kinds = new Map<string, number>();
  for (const file of kept) {
    const kind = kindOf(file);
    kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
  }
  return [...kinds].sort((a, b) => b[1] - a[1]);
}

/** Computes top-level totals from an evaluation result's `kept`, `lines`, and `fixed` groups. */
export function totals(result: Pick<LeaveOutEvaluation, "kept" | "lines" | "fixed">): LeaveOutTotals {
  const groups: LeaveOutGroup[] = [...result.lines, ...result.fixed];
  return {
    read: result.kept.length,
    leftOutFiles: groups.reduce((sum, group) => sum + group.leftOut, 0),
    notLookedInside: groups.reduce((sum, group) => sum + group.folders.filter((folder) => folder.files === null).length, 0),
    restCode: result.lines.reduce((sum, group) => sum + group.restCode, 0)
  };
}

/**
 * What one rule left out, as a scan says it: the files it left out one by one, and the folders it left out whole, which
 * a scan never looks inside. A walk may know a folder's count all the same: the browser lists every file of a folder
 * chosen through its input before the page sees any, and a walk on the way may have listed a folder before the list
 * left it out. That knowledge depends on the road the folder came in by and on what the person did on the way, so it is
 * never what a scan saves: the same folder and the same list give the same saved scan whichever way the folder was handed
 * in, whenever Scan was pressed and whatever was typed and undone before (root, 2026-12-03; the road, 2026-12-04, when
 * the Windows proof found a folder chosen counting its left-out folder's five files where the same folder dropped said
 * one folder not looked inside). The screen may say what it happens to know.
 */
export function asWalkedWhole(group: Pick<LeaveOutGroup, "files" | "folders">): { files: number; notLookedInside: number } {
  return { files: group.files.length, notLookedInside: group.folders.length };
}

// ============================================================================
// Source adapters
// ============================================================================

/**
 * Adapts an engine {@link FileHost} at `workspaceRoot` into a {@link LeaveOutSource}.
 *
 * Uses `enginePath` only (zero Node imports), so it works over both `NODE_FILE_HOST` and browser hosts.
 */
export function createFileHostLeaveOutSource(
  host: Pick<FileHost, "entries" | "read">,
  workspaceRoot: string,
  options: { label?: string; lazy?: boolean } = {}
): LeaveOutSource {
  const root = path.resolve(workspaceRoot);
  const label = options.label ?? (path.basename(root) || root);
  return {
    label,
    lazy: options.lazy ?? true,
    async list(folder: string): Promise<LeaveOutEntry[]> {
      const target = folder === "" ? root : path.join(root, folder);
      const entries = await host.entries(target);
      const out: LeaveOutEntry[] = [];
      for (const name of entries.folders) out.push({ name, kind: "folder" });
      for (const name of entries.files) out.push({ name, kind: "file" });
      return out;
    },
    async text(file: string): Promise<string | undefined> {
      try {
        const bytes = await host.read(path.join(root, file));
        const reading = decodeSourceText(bytes);
        return reading.encoding === "unread" ? undefined : reading.text;
      } catch {
        return undefined;
      }
    }
  };
}

/**
 * Creates an in-memory {@link LeaveOutSource} from a flat list of workspace-relative file paths and optional file texts.
 *
 * Useful for `<input webkitdirectory>` listings, unit tests, and synthetic large-tree benchmarks.
 */
export function createMemoryLeaveOutSource(
  files: readonly string[],
  options: {
    label?: string;
    texts?: ReadonlyMap<string, string> | Readonly<Record<string, string>>;
    lazy?: boolean;
    emptyFolders?: readonly string[];
  } = {}
): LeaveOutSource {
  const children = new Map<string, Map<string, LeaveOutEntryKind>>([["", new Map()]]);
  const ensureFolder = (folder: string): Map<string, LeaveOutEntryKind> => {
    let map = children.get(folder);
    if (map !== undefined) return map;
    map = new Map<string, LeaveOutEntryKind>();
    children.set(folder, map);
    const slash = folder.lastIndexOf("/");
    const parent = slash === -1 ? "" : folder.slice(0, slash);
    const name = slash === -1 ? folder : folder.slice(slash + 1);
    ensureFolder(parent).set(name, "folder");
    return map;
  };

  for (const folder of options.emptyFolders ?? []) {
    const clean = folder.replace(/^\/+|\/+$/gu, "");
    if (clean !== "") ensureFolder(clean);
  }
  for (const rawFile of files) {
    const file = rawFile.replace(/^\/+/u, "");
    if (file === "") continue;
    const slash = file.lastIndexOf("/");
    const dir = slash === -1 ? "" : file.slice(0, slash);
    const name = slash === -1 ? file : file.slice(slash + 1);
    ensureFolder(dir).set(name, "file");
  }

  const textLookup = (file: string): string | undefined => {
    if (!options.texts) return undefined;
    if (options.texts instanceof Map) {
      const map = options.texts as ReadonlyMap<string, string>;
      return map.get(file);
    }
    const record = options.texts as Readonly<Record<string, string>>;
    return Object.hasOwn(record, file) ? record[file] : undefined;
  };

  const lazy = options.lazy ?? false;
  const folders = [...children.keys()].filter((folder) => folder !== "");
  const names = (folder: string): string[] => {
    const map = children.get(folder);
    if (!map) return [];
    const out: string[] = [];
    for (const [name, kind] of map) out.push(kind === "folder" ? `${name}/` : name);
    return out;
  };

  return {
    label: options.label ?? "workspace",
    lazy,
    ...(lazy ? {} : { allFiles: files, folders, names }),
    list(folder: string): LeaveOutEntry[] {
      const map = children.get(folder);
      if (!map) return [];
      const out: LeaveOutEntry[] = [];
      for (const [name, kind] of map) out.push({ name, kind });
      return out;
    },
    text(file: string): string | undefined {
      return textLookup(file);
    }
  };
}

// ============================================================================
// Internal folder cache & bottom-up rollup store
// ============================================================================

interface CachedFileEntry {
  name: string;
  path: string;
  kind: string;
  isCode: boolean;
}

interface CachedFolderEntry {
  name: string;
  path: string;
}

interface FolderRollup {
  fileCount: number;
  codeCount: number;
  kinds: Map<string, number>;
  firstCodeFile?: string;
}

interface CachedFolder {
  files: CachedFileEntry[];
  folders: CachedFolderEntry[];
  directFileCount: number;
  directCodeCount: number;
  directKinds: Map<string, number>;
  firstDirectCodeFile?: string;
  rollup?: FolderRollup;
}

interface EvidenceCache {
  key: string;
  evidence: Set<string>;
  evidenceCodeBeneath: Map<string, number>;
}

class SourceCache {
  readonly listed = new Map<string, CachedFolder>();
  readonly ignoreChecked = new Set<string>();
  readonly ignoreTexts = new Map<string, string | undefined>();
  private readonly namesCache = new Map<string, string[]>();
  private preindexed = false;
  private listedVersion = 0;
  private rollupVersion = 0;
  private gitIgnoreCaseLoaded = false;
  private gitIgnoreCaseValue: boolean | undefined;
  private evidenceCache: EvidenceCache | undefined;

  constructor(private readonly source: LeaveOutSource) {}

  /** Pre-indexes all folders and bottom-up rollups once when `source.lazy === false` and `source.allFiles` is supplied. */
  ensurePreindexed(): void {
    if (this.preindexed || this.source.lazy || !this.source.allFiles) return;
    this.preindexed = true;

    const childSets = new Map<string, Set<string>>();
    const makeEmpty = (folderPath: string): CachedFolder => {
      const node: CachedFolder = {
        files: [],
        folders: [],
        directFileCount: 0,
        directCodeCount: 0,
        directKinds: new Map()
      };
      this.listed.set(folderPath, node);
      childSets.set(folderPath, new Set());
      return node;
    };

    makeEmpty("");

    const ensureFolder = (folderPath: string): CachedFolder => {
      const existing = this.listed.get(folderPath);
      if (existing !== undefined) return existing;
      const node = makeEmpty(folderPath);
      const slash = folderPath.lastIndexOf("/");
      const parentPath = slash === -1 ? "" : folderPath.slice(0, slash);
      const name = slash === -1 ? folderPath : folderPath.slice(slash + 1);
      const parent = ensureFolder(parentPath);
      const seen = childSets.get(parentPath)!;
      if (!seen.has(name)) {
        seen.add(name);
        parent.folders.push({ name, path: folderPath });
      }
      return node;
    };

    for (const folder of this.source.folders ?? []) {
      const clean = folder.replace(/^\/+|\/+$/gu, "");
      if (clean !== "") ensureFolder(clean);
    }

    for (const rawFile of this.source.allFiles) {
      const file = rawFile.replace(/^\/+/u, "");
      if (file === "") continue;
      const slash = file.lastIndexOf("/");
      const dir = slash === -1 ? "" : file.slice(0, slash);
      const name = slash === -1 ? file : file.slice(slash + 1);
      const folder = ensureFolder(dir);
      const kind = kindOfName(name);
      const isCode = nameHasReader(name, kind);
      folder.files.push({ name, path: file, kind, isCode });
      folder.directFileCount += 1;
      folder.directKinds.set(kind, (folder.directKinds.get(kind) ?? 0) + 1);
      if (isCode) {
        folder.directCodeCount += 1;
        if (folder.firstDirectCodeFile === undefined) folder.firstDirectCodeFile = file;
      }
    }

    // Iterative post-order pass to compute immutable bottom-up rollups for every folder once.
    const stack: Array<{ path: string; expanded: boolean }> = [{ path: "", expanded: false }];
    while (stack.length > 0) {
      const frame = stack.pop()!;
      const node = this.listed.get(frame.path)!;
      if (!frame.expanded) {
        if (node.folders.length > 0) {
          stack.push({ path: frame.path, expanded: true });
          for (let i = node.folders.length - 1; i >= 0; i -= 1) {
            stack.push({ path: node.folders[i].path, expanded: false });
          }
          continue;
        }
      }
      node.rollup = buildRollup(node, this.listed);
    }

    this.listedVersion += 1;
    this.rollupVersion += 1;
    this.namesCache.clear();
  }

  /** Synchronously returns cached entries when already listed and ignore-checked; otherwise returns `undefined`. */
  getReadyFolder(folderPath: string): CachedFolder | undefined {
    const cached = this.listed.get(folderPath);
    if (cached === undefined) return undefined;
    if (!this.ignoreChecked.has(folderPath)) {
      // Fast sync check: most folders hold no ignore file, so we mark checked immediately without awaiting.
      let hasIgnore = false;
      for (const file of cached.files) {
        if (isIgnoreFile(file.name)) {
          hasIgnore = true;
          break;
        }
      }
      if (!hasIgnore) {
        this.ignoreChecked.add(folderPath);
      } else {
        return undefined;
      }
    }
    return cached;
  }

  /** Lists an uncached folder and/or reads ignore files inside it. */
  async loadFolder(folderPath: string): Promise<{ folder: CachedFolder; listedNow: boolean; ms: number }> {
    const started = performance.now();
    let cached = this.listed.get(folderPath);
    let listedNow = false;
    if (cached === undefined) {
      const entries = await this.source.list(folderPath);
      const files: CachedFileEntry[] = [];
      const folders: CachedFolderEntry[] = [];
      const directKinds = new Map<string, number>();
      let directFileCount = 0;
      let directCodeCount = 0;
      let firstDirectCodeFile: string | undefined;

      for (const entry of entries) {
        const childPath = folderPath === "" ? entry.name : `${folderPath}/${entry.name}`;
        if (entry.kind === "folder") {
          folders.push({ name: entry.name, path: childPath });
        } else {
          const kind = kindOfName(entry.name);
          const isCode = nameHasReader(entry.name, kind);
          files.push({ name: entry.name, path: childPath, kind, isCode });
          directFileCount += 1;
          directKinds.set(kind, (directKinds.get(kind) ?? 0) + 1);
          if (isCode) {
            directCodeCount += 1;
            if (firstDirectCodeFile === undefined) firstDirectCodeFile = childPath;
          }
        }
      }

      cached = {
        files,
        folders,
        directFileCount,
        directCodeCount,
        directKinds,
        firstDirectCodeFile
      };
      this.listed.set(folderPath, cached);
      this.namesCache.delete(folderPath);
      this.listedVersion += 1;
      listedNow = true;
    }

    if (!this.ignoreChecked.has(folderPath)) {
      for (const file of cached.files) {
        if (isIgnoreFile(file.name)) {
          this.ignoreTexts.set(file.path, await this.source.text(file.path));
        }
      }
      this.ignoreChecked.add(folderPath);
    }

    return { folder: cached, listedNow, ms: performance.now() - started };
  }

  /** Computes and caches a folder's bottom-up rollup once every child subfolder also has a complete rollup. */
  sealRollupIfComplete(folderPath: string): void {
    const node = this.listed.get(folderPath);
    if (node === undefined || node.rollup !== undefined) return;
    for (const child of node.folders) {
      if (this.listed.get(child.path)?.rollup === undefined) return;
    }
    node.rollup = buildRollup(node, this.listed);
    this.rollupVersion += 1;
  }

  /** Reads `.git/config` once (when `.git/` exists at the top) for git's `core.ignorecase` hint. */
  async getGitIgnoreCase(topFolder: CachedFolder): Promise<boolean | undefined> {
    if (this.gitIgnoreCaseLoaded) return this.gitIgnoreCaseValue;
    this.gitIgnoreCaseLoaded = true;
    if (topFolder.folders.some((entry) => entry.name === ".git")) {
      const config = await this.source.text(".git/config");
      this.gitIgnoreCaseValue = /^\s*ignorecase\s*=\s*true\s*$/imu.test(config ?? "");
    }
    return this.gitIgnoreCaseValue;
  }

  /** Folders and immediate names lookup for `proposeLines` and `fromGitignores`. */
  listingForProposals(): { folders: string[]; names: (folder: string) => readonly string[] } {
    this.ensurePreindexed();
    const folders: string[] = [];
    for (const folder of this.listed.keys()) {
      if (folder !== "") folders.push(folder);
    }
    const names = (folder: string): readonly string[] => {
      let cached = this.namesCache.get(folder);
      if (cached !== undefined) return cached;
      const node = this.listed.get(folder);
      if (node === undefined) return [];
      cached = [
        ...node.folders.map((entry) => `${entry.name}/`),
        ...node.files.map((entry) => entry.name)
      ];
      this.namesCache.set(folder, cached);
      return cached;
    };
    return { folders, names };
  }

  /** Cached evidence folders (`proposeLines`) and pre-aggregated code counts beneath each ancestor folder. */
  evidenceFor(ignoreCase: boolean): EvidenceCache {
    const key = `${ignoreCase}\0${this.listedVersion}\0${this.rollupVersion}`;
    if (this.evidenceCache?.key === key) return this.evidenceCache;
    const { folders, names } = this.listingForProposals();
    const proposed = proposeLines(folders, names, ignoreCase);
    const evidence = new Set<string>();
    for (const each of proposed) {
      for (const folder of each.folders) evidence.add(folder);
    }
    const evidenceCodeBeneath = new Map<string, number>();
    for (const folder of evidence) {
      if (hasProperAncestorIn(folder, evidence)) continue;
      const rollup = this.listed.get(folder)?.rollup;
      if (!rollup || rollup.codeCount === 0) continue;
      for (let at = folder.lastIndexOf("/"); at > 0; at = folder.lastIndexOf("/", at - 1)) {
        const ancestor = folder.slice(0, at);
        evidenceCodeBeneath.set(ancestor, (evidenceCodeBeneath.get(ancestor) ?? 0) + rollup.codeCount);
      }
      evidenceCodeBeneath.set("", (evidenceCodeBeneath.get("") ?? 0) + rollup.codeCount);
    }
    this.evidenceCache = { key, evidence, evidenceCodeBeneath };
    return this.evidenceCache;
  }

  /** Discovered ignore files in entered folders, shallowest first. */
  foundIgnoreFiles(): FoundIgnoreFile[] {
    const found: FoundIgnoreFile[] = [];
    for (const [file, text] of this.ignoreTexts) {
      const folder = file.includes("/") ? file.slice(0, file.lastIndexOf("/")) : "";
      if (!this.ignoreChecked.has(folder)) continue;
      found.push({
        path: file,
        kind: file.endsWith(".gitignore") ? ".gitignore" : ".tfignore",
        text: text ?? ""
      });
    }
    return found.sort(
      (a, b) =>
        a.path.split("/").length - b.path.split("/").length
        || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0)
    );
  }

  /** True when `folderPath` is known to be a folder in the cached listing. */
  isKnownFolder(folderPath: string): boolean {
    this.ensurePreindexed();
    return this.listed.has(folderPath);
  }
}

function buildRollup(node: CachedFolder, listed: ReadonlyMap<string, CachedFolder>): FolderRollup {
  if (node.folders.length === 0) {
    return {
      fileCount: node.directFileCount,
      codeCount: node.directCodeCount,
      kinds: node.directKinds,
      firstCodeFile: node.firstDirectCodeFile
    };
  }
  let fileCount = node.directFileCount;
  let codeCount = node.directCodeCount;
  let firstCodeFile = node.firstDirectCodeFile;
  const kinds = new Map<string, number>(node.directKinds);

  for (const child of node.folders) {
    const childRollup = listed.get(child.path)?.rollup;
    if (!childRollup) continue;
    fileCount += childRollup.fileCount;
    codeCount += childRollup.codeCount;
    if (firstCodeFile === undefined && childRollup.firstCodeFile !== undefined) {
      firstCodeFile = childRollup.firstCodeFile;
    }
    for (const [kind, count] of childRollup.kinds) {
      kinds.set(kind, (kinds.get(kind) ?? 0) + count);
    }
  }

  return { fileCount, codeCount, kinds, firstCodeFile };
}

function hasProperAncestorIn(target: string, set: ReadonlySet<string>): boolean {
  for (let at = target.lastIndexOf("/"); at > 0; at = target.lastIndexOf("/", at - 1)) {
    if (set.has(target.slice(0, at))) return true;
  }
  return false;
}

/**
 * A copy of the kept folders as walked so far, each folder's count summed from its own files and its subfolders' so
 * far, largest first, as a walk's end orders them: a folder's count joins its parent's only when the walk leaves it.
 */
function treeSoFar(node: KeptFolderNode): KeptFolderNode {
  const folders = node.folders.map(treeSoFar);
  let filesKept = node.looseKept;
  for (const child of folders) filesKept += child.filesKept;
  folders.sort((a, b) => b.filesKept - a.filesKept);
  return { path: node.path, name: node.name, kept: true, folders, filesKept, looseKept: node.looseKept };
}

function isInOrUnderEvidence(folderPath: string, evidence: ReadonlySet<string>): boolean {
  return evidence.has(folderPath) || hasProperAncestorIn(folderPath, evidence);
}

// ============================================================================
// Iterative evaluation engine
// ============================================================================

interface RawGroup {
  line?: DecidingLine;
  fixed?: "version control" | "own output";
  folders: PrunedFolderEntry[];
  files: string[];
  kinds: Map<string, number>;
  codeFiles: string[];
}

interface StackFrame {
  node: KeptFolderNode;
  parent: KeptFolderNode | undefined;
  phase: "enter" | "exit";
}

async function runEvaluation(args: {
  cache: SourceCache;
  label: string;
  list: string;
  ignoreCase: boolean;
  ownOutput: readonly string[];
  yieldEveryMs: number;
  onProgress?: (progress: LeaveOutProgress) => void;
  onPartial?: (partial: LeaveOutEvaluation) => void;
  partialEveryMs?: number;
  isCancelled: () => boolean;
}): Promise<LeaveOutEvaluation> {
  const { cache, label, list, ignoreCase, ownOutput, yieldEveryMs, onProgress, onPartial, isCancelled } = args;
  const partialEveryMs = args.partialEveryMs ?? 250;
  const started = performance.now();
  let listMs = 0;
  let decideMs = 0;
  let countMs = 0;
  let listings = 0;
  let folders = 0;

  const emptyCancelled = (): LeaveOutEvaluation => ({
    label,
    list,
    ignoreCase,
    superseded: true,
    ended: false,
    root: { path: "", name: "", kept: true, folders: [], filesKept: 0, looseKept: 0 },
    kept: [],
    lines: [],
    fixed: [],
    notes: [],
    found: cache.foundIgnoreFiles(),
    totals: { read: 0, leftOutFiles: 0, notLookedInside: 0, restCode: 0 },
    timings: { totalMs: performance.now() - started, listMs, decideMs, countMs, listings, folders }
  });

  if (isCancelled()) return emptyCancelled();

  cache.ensurePreindexed();

  let topFolder = cache.getReadyFolder("");
  if (topFolder === undefined) {
    const loaded = await cache.loadFolder("");
    topFolder = loaded.folder;
    listMs += loaded.ms;
    if (loaded.listedNow) listings += 1;
    if (isCancelled()) return emptyCancelled();
  }

  const gitIgnoreCase = await cache.getGitIgnoreCase(topFolder);
  if (isCancelled()) return emptyCancelled();

  const decide = leaveOut({ list, ignoreCase, ownOutput });
  const root: KeptFolderNode = { path: "", name: "", kept: true, folders: [], filesKept: 0, looseKept: 0 };
  const kept: string[] = [];
  const byLine = new Map<number, RawGroup>();
  const fixed = new Map<"version control" | "own output", RawGroup>();
  const notes = new Map<number, NegationNote>();

  const groupOf = (verdict: ReturnType<LeaveOut["file"]>): RawGroup => {
    if (verdict.fixed) {
      let existing = fixed.get(verdict.fixed);
      if (existing === undefined) {
        existing = { fixed: verdict.fixed, folders: [], files: [], kinds: new Map(), codeFiles: [] };
        fixed.set(verdict.fixed, existing);
      }
      return existing;
    }
    const line = verdict.line!;
    let existing = byLine.get(line.number);
    if (existing === undefined) {
      existing = { line, folders: [], files: [], kinds: new Map(), codeFiles: [] };
      byLine.set(line.number, existing);
    }
    return existing;
  };

  /**
   * The walk's answer: at its end (`ended`), its own records; while it goes, a copy of what it has so far, the kept
   * folders' counts summed from the folders walked so far.
   */
  function answer(ended: boolean): LeaveOutEvaluation {
    const countStart = performance.now();
    const { evidence, evidenceCodeBeneath } = cache.evidenceFor(ignoreCase);

    const finalizeGroup = (group: RawGroup): LeaveOutGroup => {
      let leftOut = group.files.length;
      let folderRestCode = 0;
      const finalizedFolders: PrunedFolderEntry[] = group.folders.map((folder) => {
        if (folder.files !== null) leftOut += folder.files;
        const restCode =
          folder.files === null || isInOrUnderEvidence(folder.path, evidence)
            ? 0
            : Math.max(0, folder.codeCount - (evidenceCodeBeneath.get(folder.path) ?? 0));
        folderRestCode += restCode;
        return { ...folder, restCode };
      });
      const restCodeFiles = group.codeFiles.filter((file) => !hasProperAncestorIn(file, evidence));
      return {
        folders: finalizedFolders,
        files: ended ? group.files : [...group.files],
        kinds: ended ? group.kinds : new Map(group.kinds),
        leftOut,
        restCodeFiles,
        restCode: restCodeFiles.length + folderRestCode
      };
    };

    const lines: LeaveOutLineGroup[] = [...byLine.values()]
      .map((group): LeaveOutLineGroup => ({ line: group.line!, ...finalizeGroup(group) }))
      .sort((a, b) => a.line.number - b.line.number);

    const fixedGroups: LeaveOutFixedGroup[] = [...fixed.values()]
      .map((group): LeaveOutFixedGroup => ({ fixed: group.fixed!, ...finalizeGroup(group) }));

    countMs += performance.now() - countStart;
    const keptSoFar = ended ? kept : [...kept];

    return {
      label,
      list,
      ignoreCase,
      superseded: false,
      ended,
      root: ended ? root : treeSoFar(root),
      kept: keptSoFar,
      lines,
      fixed: fixedGroups,
      notes: [...notes.values()].map((note) => (ended ? note : { ...note, folders: [...note.folders] })),
      found: cache.foundIgnoreFiles(),
      gitIgnoreCase,
      totals: totals({ kept: keptSoFar, lines, fixed: fixedGroups }),
      timings: {
        totalMs: performance.now() - started,
        listMs,
        decideMs,
        countMs,
        listings,
        folders
      }
    };
  }

  let lastYield = performance.now();
  let lastPartial = performance.now();
  let lastPartialCost = 0;
  const stack: StackFrame[] = [{ node: root, parent: undefined, phase: "enter" }];

  while (stack.length > 0) {
    const frame = stack.pop()!;
    const { node, parent } = frame;

    if (frame.phase === "exit") {
      node.folders.sort((a, b) => b.filesKept - a.filesKept);
      if (parent !== undefined) {
        parent.filesKept += node.filesKept;
      }
      cache.sealRollupIfComplete(node.path);
      continue;
    }

    let cached = cache.getReadyFolder(node.path);
    if (cached === undefined) {
      const loaded = await cache.loadFolder(node.path);
      cached = loaded.folder;
      listMs += loaded.ms;
      if (loaded.listedNow) listings += 1;
      if (isCancelled()) return emptyCancelled();
    }

    folders += 1;
    if (yieldEveryMs > 0 && performance.now() - lastYield >= yieldEveryMs) {
      onProgress?.({ foldersListed: folders, filesKept: kept.length });
      await pause();
      if (isCancelled()) return emptyCancelled();
      lastYield = performance.now();
    }

    const decideStart = performance.now();

    // Judge immediate files synchronously.
    for (const file of cached.files) {
      const verdict = decide.file(file.path);
      if (verdict.kept) {
        kept.push(file.path);
        node.filesKept += 1;
        node.looseKept += 1;
      } else {
        const group = groupOf(verdict);
        group.files.push(file.path);
        group.kinds.set(file.kind, (group.kinds.get(file.kind) ?? 0) + 1);
        if (file.isCode) group.codeFiles.push(file.path);
      }
    }

    // Judge immediate subfolders; pruned folders use O(1) precomputed rollups when available.
    const nextFrames: StackFrame[] = [];
    for (const child of cached.folders) {
      const verdict = decide.folder(child.path);
      if (verdict.prunable) {
        const group = groupOf(verdict);
        const countStart = performance.now();
        const rollup = cache.listed.get(child.path)?.rollup;
        if (rollup !== undefined) {
          group.folders.push({
            path: child.path,
            files: rollup.fileCount,
            codeCount: rollup.codeCount,
            restCode: 0,
            ...(rollup.firstCodeFile !== undefined ? { firstCodeFile: rollup.firstCodeFile } : {})
          });
          for (const [kind, count] of rollup.kinds) {
            group.kinds.set(kind, (group.kinds.get(kind) ?? 0) + count);
          }
        } else {
          group.folders.push({ path: child.path, files: null, codeCount: 0, restCode: 0 });
        }
        countMs += performance.now() - countStart;

        for (const note of verdict.notes ?? []) {
          const said = /^line (\d+), `(.*)`, may name files/u.exec(note);
          if (!said) continue;
          const num = Number(said[1]);
          let known = notes.get(num);
          if (known === undefined) {
            known = { number: num, text: said[2], folders: [] };
            notes.set(num, known);
          }
          known.folders.push(child.path);
        }
        continue;
      }

      const childNode: KeptFolderNode = {
        path: child.path,
        name: child.name,
        kept: true,
        folders: [],
        filesKept: 0,
        looseKept: 0
      };
      node.folders.push(childNode);
      nextFrames.push({ node: childNode, parent: node, phase: "enter" });
    }

    decideMs += performance.now() - decideStart;

    // Push exit marker, then children in reverse order for forward DFS order.
    stack.push({ node, parent, phase: "exit" });
    for (let i = nextFrames.length - 1; i >= 0; i -= 1) {
      stack.push(nextFrames[i]);
    }

    // A part costs the walk its own answer and what the screen does with it, both growing with the folder; the next
    // waits at least four times as long as the last cost, so that parts never take more than a fifth of the walk's
    // time. At the owner's scale, parts every 400 ms whatever they cost made the walk 1.5 times as long on the card
    // and 1.7 times slowed four times (2026-12-03, the seventh milestone's walks).
    if (onPartial !== undefined && stack.length > 0 && performance.now() - lastPartial >= Math.max(partialEveryMs, PART_COST_SHARE * lastPartialCost)) {
      const partStarted = performance.now();
      onPartial(answer(false));
      lastPartial = performance.now();
      lastPartialCost = lastPartial - partStarted;
    }
  }

  onProgress?.({ foldersListed: folders, filesKept: kept.length });
  return answer(true);
}

// ============================================================================
// Session factory
// ============================================================================

interface HistoryEntry {
  list: string;
  ignoreCase: boolean;
  foundChoice: FoundIgnoreChoice | undefined;
  beforeFoundList: string | undefined;
  foundDifferences: string[];
}

/**
 * Creates a stateful one-list leave-out session managing list text, case setting, undo/redo, ignore-file
 * discovery & actions (`use` / `add` / `ignore`), starting-list proposals, fast incremental evaluation with
 * superseding cancellation, and path explanations.
 */
export function createLeaveOutSession(options: LeaveOutSessionOptions): LeaveOutSession {
  const cache = new SourceCache(options.source);
  const label = options.source.label ?? "workspace";
  const ownOutput = options.ownOutput ? [...options.ownOutput] : [OWN_OUTPUT];
  const defaultYieldEveryMs = options.yieldEveryMs ?? 20;

  let list = options.list ?? "";
  let ignoreCase = options.ignoreCase ?? true;
  let foundChoice: FoundIgnoreChoice | undefined;
  let beforeFoundList: string | undefined;
  let foundDifferences: string[] = [];
  let lastResult: LeaveOutEvaluation | undefined;
  let disposed = false;
  let generation = 0;

  const undoStack: HistoryEntry[] = [];
  const redoStack: HistoryEntry[] = [];

  let cachedDeciderKey: string | undefined;
  let cachedDecider: LeaveOut | undefined;

  const getDecider = (): LeaveOut => {
    const key = `${ignoreCase}\0${list}`;
    if (cachedDeciderKey !== key || cachedDecider === undefined) {
      cachedDecider = leaveOut({ list, ignoreCase, ownOutput });
      cachedDeciderKey = key;
    }
    return cachedDecider;
  };

  const snapshotHistory = (): HistoryEntry => ({
    list,
    ignoreCase,
    foundChoice,
    beforeFoundList,
    foundDifferences: [...foundDifferences]
  });

  const pushList = (nextList: string, nextNotice?: { choice: FoundIgnoreChoice | undefined; before: string | undefined; differences: string[] }): void => {
    if (nextList !== list || (nextNotice !== undefined && nextNotice.choice !== foundChoice)) {
      undoStack.push(snapshotHistory());
      redoStack.length = 0;
    }
    list = nextList;
    if (nextNotice !== undefined) {
      foundChoice = nextNotice.choice;
      beforeFoundList = nextNotice.before;
      foundDifferences = [...nextNotice.differences];
    } else if (foundChoice !== undefined && list === beforeFoundList) {
      foundChoice = undefined;
    }
  };

  const stepHistory = (from: HistoryEntry[], to: HistoryEntry[]): boolean => {
    const entry = from.pop();
    if (entry === undefined) return false;
    to.push(snapshotHistory());
    list = entry.list;
    ignoreCase = entry.ignoreCase;
    foundChoice = entry.foundChoice;
    beforeFoundList = entry.beforeFoundList;
    foundDifferences = [...entry.foundDifferences];
    return true;
  };

  const proposeStartingLines = (): ProposedStartingList => {
    const listing = cache.listingForProposals();
    const proposals = proposeLines(listing.folders, listing.names, ignoreCase);
    const lines: string[] = [];
    const seenRules = new Set<string>();
    for (const proposal of proposals) {
      if (seenRules.has(proposal.rule)) continue;
      seenRules.add(proposal.rule);
      lines.push(`# ${proposal.rule}`);
      for (const item of proposals) {
        if (item.rule === proposal.rule) lines.push(item.line);
      }
    }
    const text = lines.join("\n");
    return { proposals, lines, text, actingCount: proposals.length };
  };

  const addBlock = (heading: string, linesToAdd: readonly string[]): void => {
    const body = list.replace(/\s+$/u, "");
    const next = `${body}${body ? "\n\n" : ""}### ${heading}\n${linesToAdd.join("\n")}\n`;
    pushList(next);
  };

  return {
    getState(): LeaveOutSessionSnapshot {
      return {
        list,
        ignoreCase,
        ownOutput,
        canUndo: undoStack.length > 0,
        canRedo: redoStack.length > 0,
        foundChoice,
        foundDifferences: [...foundDifferences],
        lastResult,
        disposed
      };
    },

    setList(text: string): void {
      pushList(text);
    },

    setIgnoreCase(next: boolean): void {
      if (next === ignoreCase) return;
      undoStack.push(snapshotHistory());
      redoStack.length = 0;
      ignoreCase = next;
    },

    undo(): boolean {
      return stepHistory(undoStack, redoStack);
    },

    redo(): boolean {
      return stepHistory(redoStack, undoStack);
    },

    addBlock,

    addYours(linesToAdd: readonly string[], comment?: string): void {
      const body = list.replace(/\s+$/u, "");
      const headings = body.split("\n").filter((line) => line.startsWith("### "));
      const inYours = headings.length > 0 && headings[headings.length - 1] === "### Yours";
      const header = inYours ? "" : `${body ? "\n" : ""}### Yours\n`;
      const note = comment ? `# ${comment}\n` : "";
      pushList(`${body}${body ? "\n" : ""}${header}${note}${linesToAdd.join("\n")}\n`);
    },

    removeLines(firstLine: number, lastLine: number = firstLine): void {
      const split = list.split("\n");
      const start = Math.max(0, firstLine - 1);
      const deleteCount = Math.max(0, lastLine - firstLine + 1);
      split.splice(start, deleteCount);
      pushList(split.join("\n"));
    },

    clear(): void {
      pushList("");
    },

    applyIgnoreFiles(choice: FoundIgnoreChoice, applyOptions?: ApplyIgnoreFilesOptions): ApplyIgnoreFilesResult {
      const discovered = lastResult?.found ?? cache.foundIgnoreFiles();
      const baseBefore = foundChoice === undefined ? list : (beforeFoundList ?? list);

      if (choice === "ignore") {
        pushList(baseBefore, { choice: "ignore", before: baseBefore, differences: [] });
        return { choice, list, ignoreCase, takenFiles: [], differences: [] };
      }

      const selectedSet = applyOptions?.paths ? new Set(applyOptions.paths) : undefined;
      const chosen = selectedSet ? discovered.filter((file) => selectedSet.has(file.path)) : discovered;
      const listing = cache.listingForProposals();
      const git = fromGitignores(
        chosen.filter((file) => file.kind === ".gitignore"),
        { folders: listing.folders, ignoreCase }
      );
      const tf = fromTfignores(chosen.filter((file) => file.kind === ".tfignore"));
      const differences = [...git.differences, ...tf.differences];
      let nextIgnoreCase = ignoreCase;
      if (tf.lines.length > 0 && !ignoreCase) {
        nextIgnoreCase = true;
        differences.unshift("A .tfignore matches names without case, so your list now does too.");
      }

      const combinedLines = [...git.lines, ...tf.lines];
      const heading = "The folder's own ignore files";
      const trimmedBefore = baseBefore.replace(/\s+$/u, "");
      const nextList =
        choice === "use"
          ? `### ${heading}\n${combinedLines.join("\n")}\n`
          : `${trimmedBefore}${trimmedBefore ? "\n\n" : ""}### ${heading}\n${combinedLines.join("\n")}\n`;

      undoStack.push(snapshotHistory());
      redoStack.length = 0;
      list = nextList;
      ignoreCase = nextIgnoreCase;
      foundChoice = choice;
      beforeFoundList = baseBefore;
      foundDifferences = [...differences];

      return { choice, list, ignoreCase, takenFiles: chosen, differences };
    },

    proposeStartingLines,

    applyProposals(heading = "What the folders hold"): ProposedLine[] {
      const proposed = proposeStartingLines();
      if (proposed.lines.length > 0) {
        addBlock(heading, proposed.lines);
      }
      return proposed.proposals;
    },

    previewList(listText: string, ignoreCaseOverride?: boolean): ListPreview {
      cache.ensurePreindexed();
      const decide = leaveOut({
        list: listText,
        ignoreCase: ignoreCaseOverride ?? ignoreCase,
        ownOutput
      });
      let leftOutFiles = 0;
      let notLookedInside = 0;
      const stack: string[] = [""];

      while (stack.length > 0) {
        const folderPath = stack.pop()!;
        const cached = cache.listed.get(folderPath);
        if (!cached) continue;
        for (const file of cached.files) {
          const verdict = decide.file(file.path);
          if (!verdict.kept && !verdict.fixed) leftOutFiles += 1;
        }
        for (const child of cached.folders) {
          const verdict = decide.folder(child.path);
          if (verdict.prunable) {
            if (!verdict.fixed) {
              const rollup = cache.listed.get(child.path)?.rollup;
              if (rollup !== undefined) leftOutFiles += rollup.fileCount;
              else notLookedInside += 1;
            }
          } else {
            stack.push(child.path);
          }
        }
      }

      return {
        leftOutFiles,
        notLookedInside,
        actingLines: actingLineCount(listText)
      };
    },

    async evaluate(evalOptions?: EvaluateOptions): Promise<LeaveOutEvaluation> {
      const token = ++generation;
      const isCancelled = (): boolean => disposed || token !== generation || evalOptions?.signal?.aborted === true;
      const result = await runEvaluation({
        cache,
        label,
        list,
        ignoreCase,
        ownOutput,
        yieldEveryMs: evalOptions?.yieldEveryMs ?? defaultYieldEveryMs,
        onProgress: evalOptions?.onProgress,
        onPartial: evalOptions?.onPartial === undefined ? undefined : (partial) => { if (!isCancelled()) evalOptions.onPartial!(partial); },
        partialEveryMs: evalOptions?.partialEveryMs,
        isCancelled
      });
      if (!result.superseded) {
        lastResult = result;
      }
      return result;
    },

    explain(targetPath: string, kind?: LeaveOutEntryKind): LeaveOutExplanation {
      const slashed = targetPath.replace(/\\/gu, "/").replace(/^(?:\.\/|\/)+/u, "");
      const trailingSlash = slashed.endsWith("/");
      const cleanPath = trailingSlash ? slashed.replace(/\/+$/u, "") : slashed;
      const resolvedKind: LeaveOutEntryKind =
        kind ?? (trailingSlash || (cleanPath !== "" && cache.isKnownFolder(cleanPath)) ? "folder" : "file");
      const decide = getDecider();
      const verdict = resolvedKind === "folder" ? decide.folder(cleanPath) : decide.file(cleanPath);

      let prunedAncestor: string | undefined;
      if (!verdict.kept && cleanPath.includes("/")) {
        const parts = cleanPath.split("/");
        let prefix = "";
        for (let i = 0; i < parts.length - 1; i += 1) {
          prefix = i === 0 ? parts[i] : `${prefix}/${parts[i]}`;
          if (decide.folder(prefix).prunable) {
            prunedAncestor = prefix;
            break;
          }
        }
      }

      const notes = [...(verdict.notes ?? [])];
      let summary: string;
      if (verdict.fixed === "version control") {
        summary = "Left out because it is version control's own folder (always left out).";
      } else if (verdict.fixed === "own output") {
        summary = "Left out because it is the tool's own output (always left out).";
      } else if (!verdict.kept) {
        const by = verdict.line ? `line ${verdict.line.number} (${verdict.line.text})` : "the leave-out list";
        summary =
          prunedAncestor !== undefined
            ? `Left out because ancestor folder "${prunedAncestor}/" is left out whole by ${by}.`
            : `Left out by ${by}.`;
      } else if (verdict.line) {
        summary = `Kept by negation on line ${verdict.line.number} (${verdict.line.text}).`;
      } else {
        summary = "Kept because no line in the list excludes it.";
      }

      return {
        path: cleanPath,
        kind: resolvedKind,
        kept: verdict.kept,
        ...(verdict.line !== undefined ? { line: verdict.line } : {}),
        ...(verdict.fixed !== undefined ? { fixed: verdict.fixed } : {}),
        ...(prunedAncestor !== undefined ? { prunedAncestor } : {}),
        notes,
        summary
      };
    },

    dispose(): void {
      disposed = true;
      generation += 1;
    }
  };
}

// ============================================================================
// Text formatter (CLI twin of the scanning page's leave-out view)
// ============================================================================

/**
 * A count with its noun, the count grouped as English writes it (`1,234 folders`) whatever the machine's own language.
 * What a scan records is worded by this, so the record does not differ between two machines.
 */
const plural = (n: number, one: string): string => `${n.toLocaleString("en")} ${n === 1 ? one : `${one}s`}`;

/** The reason a scan's record gives for folders it left out whole without ever listing them, after the rule's own. */
export const NOT_LOOKED_INSIDE = "folders not looked inside";

/**
 * What a scan records of what it left out (`ScanHead.leftOut`): counts only, never a path or a pattern, since a pattern
 * names what was left out (the owner's decision of 2026-12-03). Each rule, the list or a fixed one, gives the files it
 * left out where they were counted; and, where it left folders out whole without listing them, those folders as a second
 * entry ("leave-out list, folders not looked inside"), since their files were never counted.
 *
 * The counts are as a scan says them ({@link asWalkedWhole}), never the walk's own: a folder the list leaves out whole is
 * not looked inside, even where a walk had listed it before the list left it out. So the same folder and the same list
 * give the same record whatever the person did on the way (root, 2026-12-03) and whichever way the folder came in
 * (2026-12-04).
 *
 * The one wording of that record, for the scanning page and for `generate --leave-out` (since 2026-12-16). Until then
 * it lived in the page alone, the command line recorded nothing, and the page wrote its counts in the browser's own
 * language: from a thousand upward the same folder and list gave `1,000 folders` on one machine and `1.000 folders` on
 * another, and with them two different scans. Here every count is written one way.
 *
 * @param options.ownOutput - `false` leaves the tool's own output out of the record. The command line asks for that:
 * it makes that folder itself, so a record of it would make the first scan of a folder differ from the second.
 */
export function leftOutRecord(evaluation: LeaveOutEvaluation | undefined, options: { ownOutput?: boolean } = {}): LeftOut[] {
  if (!evaluation) return [];
  const entries: LeftOut[] = [];
  const record = (reason: string, groups: ReadonlyArray<Pick<LeaveOutGroup, "files" | "folders">>, detail: string): void => {
    const whole = groups.map((group) => asWalkedWhole(group));
    const files = whole.reduce((sum, group) => sum + group.files, 0);
    const unlisted = whole.reduce((sum, group) => sum + group.notLookedInside, 0);
    if (files > 0) entries.push({ reason, count: files, detail });
    if (unlisted > 0) entries.push({ reason: `${reason}, ${NOT_LOOKED_INSIDE}`, count: unlisted, detail: plural(unlisted, "folder") });
  };
  for (const fixed of evaluation.fixed) {
    if (fixed.fixed === "own output" && options.ownOutput === false) continue;
    record(fixed.fixed, [fixed], plural(fixed.folders.length, "folder"));
  }
  const acting = actingLineCount(evaluation.list);
  record("leave-out list", evaluation.lines, `${plural(acting, "pattern")} (${evaluation.ignoreCase ? "case-insensitive" : "case-sensitive"})`);
  return entries;
}

/** The reason a scan made without a list records for what git's ignore rules left out. */
export const GIT_IGNORE = "git ignore";

/** The reason a scan made without a list records for what the configuration's `exclude` left out. */
export const CONFIGURATION_EXCLUDE = "configuration exclude";

/** The reason every scan records for the lock files it met, which are never on the map (`discoveryCore.ts`). */
export const LOCK_FILES = "lock files";

/** The lock files that a scan met and left out by its own rule, as it records them beside whatever else it left out; nothing where it met none. */
export function lockFilesRecord(count: number): LeftOut[] {
  return count > 0 ? [{ reason: LOCK_FILES, count, detail: "" }] : [];
}

/**
 * What a scan's own walk left out where no leave-out list decided: counted as the walk met it, and nothing else. The
 * files are those it listed and then dropped; the folders are those it did not look inside, so their files were never
 * counted. The tool's own output is in neither.
 */
export interface WalkLeftOut {
  /** By git's ignore rules, or by the folder's root `.gitignore` where git could not be asked. */
  gitIgnore: { files: number; folders: number };
  /** By the configuration's `exclude`, where no ignore rule had already left the path out; and how many patterns `exclude` holds. */
  configurationExclude: { files: number; folders: number; patterns: number };
}

/**
 * {@link WalkLeftOut} as a scan records it (`ScanHead.leftOut`), in the shape of {@link leftOutRecord}: for each rule
 * the files left out one by one, and the folders left out whole as a second entry. Counts only. No word here depends
 * on the machine: neither its language nor how its disk tells case apart.
 */
export function walkLeftOutRecord(walk: WalkLeftOut): LeftOut[] {
  const entries: LeftOut[] = [];
  const record = (reason: string, counted: { files: number; folders: number }, detail: string): void => {
    if (counted.files > 0) entries.push({ reason, count: counted.files, detail });
    if (counted.folders > 0) entries.push({ reason: `${reason}, ${NOT_LOOKED_INSIDE}`, count: counted.folders, detail: plural(counted.folders, "folder") });
  };
  record(GIT_IGNORE, walk.gitIgnore, "");
  record(CONFIGURATION_EXCLUDE, walk.configurationExclude, plural(walk.configurationExclude.patterns, "pattern"));
  return entries;
}

function formatKinds(kinds: ReadonlyMap<string, number>): string {
  const sorted = [...kinds].sort((a, b) => b[1] - a[1]);
  const code = sorted.filter(([kind]) => kindHasReader(kind));
  const others = sorted.filter(([kind]) => !kindHasReader(kind)).slice(0, Math.max(1, 4 - code.length));
  return [...code, ...others]
    .map(([kind, n]) => `${kind} ${n}${kindHasReader(kind) ? " [read]" : ""}`)
    .join(", ");
}

function codeInKinds(kinds: ReadonlyMap<string, number>): number {
  let sum = 0;
  for (const [kind, n] of kinds) {
    if (kindHasReader(kind)) sum += n;
  }
  return sum;
}

function describeGroupCounts(group: { folders: readonly unknown[]; leftOut: number; restCode: number }): string {
  return [
    group.folders.length ? plural(group.folders.length, "folder") : "",
    group.leftOut ? plural(group.leftOut, "file") : "",
    group.restCode ? `${group.restCode.toLocaleString("en")} of which look like your own code` : ""
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Formats a {@link LeaveOutEvaluation} as the plain-text twin of the scanning page's leave-out preview:
 * discovered ignore files, totals, left-out breakdown by `###` block and line (highlighting reader-read code kinds),
 * and kept files by kind and top folder.
 */
export function formatLeaveOutSummary(
  result: LeaveOutEvaluation,
  options: FormatLeaveOutSummaryOptions = {}
): string {
  const label = options.label ?? result.label;
  const includeHint = options.includeHint ?? true;
  const includeTimings = options.includeTimings ?? true;
  const out: string[] = [];

  if (result.found.length > 0) {
    const foundCounts = ([".gitignore", ".tfignore"] as const)
      .map((kind) => [kind, result.found.filter((file) => file.kind === kind).length] as const)
      .filter(([, n]) => n > 0)
      .map(([kind, n]) => plural(n, `${kind} file`))
      .join(" and ");
    out.push(
      `Found ${foundCounts}${options.usedFound ? "; taken into the list" : "; --use-found takes them into the list"}.`
    );
  }

  const t = result.totals;
  const summaryParts = [
    `${plural(t.read, "file")} will be read`,
    t.leftOutFiles
      ? `${plural(t.leftOutFiles, "file")} left out${t.restCode ? `, ${t.restCode.toLocaleString("en")} of which look like your own code` : ""}`
      : "",
    t.notLookedInside ? `${plural(t.notLookedInside, "folder")} left out, not looked inside` : ""
  ].filter(Boolean);
  out.push(`${label}: ${summaryParts.join(" · ")}`);
  out.push(
    `The list: ${plural(actingLineCount(result.list), "line")}, names matched ${result.ignoreCase ? "without" : "with"} regard to case.`
  );

  out.push("", "Left out, by block of the list:");
  for (const group of result.fixed) {
    out.push(
      `  ${group.fixed === "version control" ? "Version control's own folder" : "The tool's own output"}  (${plural(group.folders.length, "folder")}, always)`
    );
  }
  if (result.lines.length === 0 && result.fixed.length === 0) {
    out.push("  Nothing.");
  }

  const blocks = blocksOf(result.list)
    .map((block) => {
      const acting = result.lines
        .filter((group) => group.line.number >= block.first && group.line.number <= block.last)
        .sort(
          (a, b) =>
            b.restCode - a.restCode
            || codeInKinds(b.kinds) - codeInKinds(a.kinds)
            || b.leftOut - a.leftOut
            || b.folders.length - a.folders.length
        );
      const kinds = new Map<string, number>();
      for (const group of acting) {
        for (const [kind, n] of group.kinds) kinds.set(kind, (kinds.get(kind) ?? 0) + n);
      }
      return {
        title: block.title || "Lines above the first heading",
        acting,
        kinds,
        restCode: acting.reduce((sum, group) => sum + group.restCode, 0),
        leftOut: acting.reduce((sum, group) => sum + group.leftOut, 0),
        folders: acting.flatMap((group) => group.folders)
      };
    })
    .filter((block) => block.acting.length > 0)
    .sort((a, b) => b.leftOut - a.leftOut || b.folders.length - a.folders.length);

  for (const block of blocks) {
    out.push(
      `  ${block.title}  (${describeGroupCounts(block)}${block.kinds.size ? `; ${formatKinds(block.kinds)}` : ""})`
    );
    for (const group of block.acting.slice(0, 8)) {
      out.push(
        `    ${String(group.line.number).padStart(4)}  ${group.line.text}  (${describeGroupCounts(group)}${group.kinds.size ? `; ${formatKinds(group.kinds)}` : ""})`
      );
    }
    if (block.acting.length > 8) {
      out.push(`          and ${plural(block.acting.length - 8, "more line")} that leave something out`);
    }
  }

  out.push(
    "",
    "Will be read, by kind:",
    ...byKind(result.kept)
      .slice(0, 10)
      .map(([kind, n]) => `  ${kind.padEnd(16)} ${n.toLocaleString("en").padStart(8)}`)
  );
  out.push(
    "",
    "Will be read, by top folder:",
    ...result.root.folders
      .slice(0, 10)
      .map((folder) => `  ${folder.name.padEnd(40)} ${folder.filesKept.toLocaleString("en").padStart(8)}`)
  );

  if (includeHint) {
    out.push(
      "",
      "To leave a folder out, add a line naming it: /DNN Platform/Tests/; a kind of file: *.png; to keep something back: !/packages/MyOwnPackage/."
    );
  }
  if (includeTimings) {
    out.push(
      `Listed ${result.timings.listings.toLocaleString("en")} folders in ${Math.round(result.timings.totalMs)} ms (listing ${Math.round(result.timings.listMs)} ms, deciding ${Math.round(result.timings.decideMs)} ms).`
    );
  }

  return out.join("\n");
}
