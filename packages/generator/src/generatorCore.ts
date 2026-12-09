/**
 * Pure host-driven Live Documentation generator core.
 *
 * @remarks
 * Written 2026-11-24 for Steps 6, 7 & 8 of the road to one engine for a page and a command line
 * (`.mdmd/layer-3/engine-and-hosts.mdmd.md`, section 6). Runs the full generation pipeline over an explicit
 * {@link FileHost} without importing `node:fs`, `node:fs/promises`, or Node's disk, grammar, output, or git wrappers:
 * - generated Live Docs and the derived graph index are read, listed, written, and pruned through `host.output`;
 * - markdown documents for `Cited By` are read through `host.read`;
 * - grammars are registered from `host.grammars` when supplied;
 * - git ignore listings and `--changed` status come from `host.git` when supplied, otherwise falling back cleanly
 *   to the root `.gitignore` (through `leaveOut.ts`) or an explicit `options.leaveOut` list;
 * - ancestor scan checks come from `host.scansAbove` when supplied; when absent or returning `undefined` (as in a
 *   browser page), the run warns once rather than guessing.
 *
 * Node callers use `generateLiveDocs` in `generator.ts`, which supplies Node's default hosts and delegates here.
 *
 * @module
 */

import {
  hasReader,
  type LiveDocumentationConfig,
  noReaderHandles,
  normalizeLiveDocumentationConfig,
  UNSUPPORTED_ARCHETYPE
} from "@live-documentation/engine/config/liveDocumentationConfig";
import type { WorkspaceFileIndex } from "@live-documentation/engine/live-docs/adapters";
import { setGrammarHost } from "@live-documentation/engine/live-docs/adapters/treeSitter";
import { BINARY_SNIFF_BYTES, hasMeaningfulAuthoredContent, isBinaryContent, resolveArchetype } from "@live-documentation/engine/live-docs/archetype";
import {
  composeCitedBy,
  composeDependencies,
  composeDescription,
  composeEntries,
  composeLeftUnlinked,
  composeReExports,
  composeSymbolBlocks,
  computePublicSymbolHeadingInfo
} from "@live-documentation/engine/live-docs/compose";
import type {
  SourceAnalysisResult,
  WorkspaceEntryIndex,
  WorkspaceSymbolIndex,
  WorkspaceTestIndex
} from "@live-documentation/engine/live-docs/coreTypes";
import {
  buildWorkspaceIndexes,
  discoverDocumentsWithHost,
  discoverTargetFilesWithHost,
  discoverWorkspaceTargetFilesWithHost,
  inWorkspaceOrder
} from "@live-documentation/engine/live-docs/discoveryCore";
import {
  DEFAULT_AUTHORED_BLOCK,
  LiveDocSyntaxError,
  UNSUPPORTED_AUTHORED_BLOCK,
  authoredBlockOf,
  everyLineUnread,
  parseLiveDoc,
  renderLiveDoc,
  type LineSpan,
  type LiveDoc
} from "@live-documentation/engine/live-docs/document";
import { readLiveDocGraphWithHost, writeLiveDocGraphWithHost } from "@live-documentation/engine/live-docs/graphFilesCore";
import { connectionsToLeftOut, LEFT_OUT_NOTICE, withholdLeftOutPaths } from "@live-documentation/engine/live-docs/leftOutPaths";
import { markProcess } from "@live-documentation/engine/live-docs/processMark";
import { citingDocuments, isMarkdownDocument, type DocumentText } from "@live-documentation/engine/live-docs/relatedDocs";
import { analyzeSourceFile as defaultAnalyzeSourceFile } from "@live-documentation/engine/live-docs/sourceAnalysis";
import path from "@live-documentation/engine/tooling/enginePath";
import {
  RunExtractionCache,
  sha256Hex,
  type CachedFileMeta,
  type ExtractionCacheStats,
  type ExtractionCacheStore,
  type SerializedExtractionCache
} from "@live-documentation/engine/tooling/extractionCache";
import { leaveOut, type LeaveOutInput } from "@live-documentation/engine/tooling/leaveOut";
import { NAME_FAILURES, normalizeWorkspacePath, toWorkspaceRelativePath } from "@live-documentation/engine/tooling/pathUtils";
import { readSourceReading, readSourceText, type SourceTextReading } from "@live-documentation/engine/tooling/sourceText";
import {
  type FileHost,
  type FolderEntries,
  type GitIgnores,
  type GitUnanswered,
  type OutputSink,
  type WorkspaceReads,
  workspaceReads
} from "@live-documentation/engine/tooling/workspaceFiles";
import { workspaceListing } from "@live-documentation/engine/tooling/workspaceListing";
import type { LeftOut } from "@live-documentation/stored-form";

import { createStoredFormCollector } from "./storedFormSink";

/** Live progress event emitted during {@link runLiveDocs} across listing, indexing, reading/analyzing, and writing. */
export type ScanProgressEvent =
  | { phase: "listing"; listed: number }
  | { phase: "indexing"; done: number; total: number; currentFile?: string }
  | { phase: "reading"; done: number; total: number; currentFile?: string }
  | { phase: "writing"; done: number; total: number };

/** Options for emitting structured scan facts in the compact binary stored form (`@live-documentation/stored-form`). */
export interface StoredFormOutputOptions {
  /** Scanner identity recorded in the stored-form head (for example `"live-documentation 0.0.0"`). */
  scanner: string;
  /** Optional summary of files/folders left out by the scan, recorded in the stored-form head. */
  leftOut?: LeftOut[];
  /**
   * When true, skips reading/writing markdown Live Docs, pruning stale markdown docs, and writing `index.json`
   * through `host.output` (allowing `host.output` to be omitted entirely, as in the browser scanning page).
   */
  skipMarkdownOutput?: boolean;
  /** Optional streaming callback handed each framed chunk of stored-form bytes as the writer emits it. */
  onBytes?: (bytes: Uint8Array) => void | Promise<void>;
}

/** Options for the Node-defaulted generator entry point (`generateLiveDocs`). */
export interface GenerateLiveDocsOptions {
  workspaceRoot: string;
  config?: LiveDocumentationConfig;
  dryRun?: boolean;
  changedOnly?: boolean;
  include?: string[];
  logger?: LiveDocGeneratorLogger;
  now?: () => Date;
  /**
   * Whether a stale doc, one whose source this run does not document, is kept when it holds authored words. True for
   * a person's workspace, so that no written words vanish unread; the history's lens passes false, since a past
   * commit's mirror kept in place must give exactly the files this run documents (2026-10-20).
   */
  keepAuthoredStaleDocs?: boolean;
  /**
   * What the scan reads the workspace's files and lists its folders through: the disk, by Node, unless another host is
   * handed, as the check that the engine runs in a page hands one over the folder a person picked (2026-11-22).
   */
  host?: FileHost;
  /**
   * Optional explicit leave-out pattern list (the owner's one list). When provided, it decides folder pruning and file
   * filtering directly on the host listing, bypassing git ignore rules.
   */
  leaveOut?: LeaveOutInput;
  /** Optional live progress callback across listing, indexing, reading/analyzing, and writing phases. */
  onProgress?: (event: ScanProgressEvent) => void;
  /**
   * Optional structured-fact stored-form output (`@live-documentation/stored-form`). When provided, every mapped
   * file's structured `LiveDoc` facts are written into the compact binary format returned on `storedFormBytes`.
   */
  storedForm?: StoredFormOutputOptions;
  /** Optional per-document hook called with each mapped file's structured `LiveDoc` and workspace-relative `docPath`. */
  onDocument?: (doc: LiveDoc, docPath: string) => void | Promise<void>;
  /**
   * Controls the persistent per-file extraction cache (Path 1).
   * - `undefined` / `true`: enabled (under Node's default host, persisted at `<root>/cache/extraction-v1.json`).
   * - `false`: disabled; forces a fresh uncached scan and writes nothing to the cache.
   * - `string`: custom cache file path (resolved against `workspaceRoot` under Node).
   * - {@link ExtractionCacheStore}: custom host persistence store (e.g. IndexedDB or in-memory test store).
   */
  cache?: boolean | string | ExtractionCacheStore;
}

/** Options for {@link runLiveDocs}: requires an explicit {@link FileHost} and pulls in no Node defaults. */
export interface RunLiveDocsOptions extends Omit<GenerateLiveDocsOptions, "host"> {
  /** The host supplying file reads, folder listings, and optional grammars, git, and ancestor scan ports. */
  host: FileHost;
  /** Optional source analyzer hook (defaults to `analyzeSourceFile` from `sourceAnalysis.ts`). */
  analyze?: typeof defaultAnalyzeSourceFile;
}

/** Logger interface accepted by the Live Documentation generator. */
export interface LiveDocGeneratorLogger {
  info(message: string): void;
  warn(message: string): void;
  error(message: string): void;
}

/**
 * Summary returned by {@link runLiveDocs} and `generateLiveDocs` after processing all target files.
 *
 * The caller uses `written` and `deleted` counts for progress reporting, while
 * the `files` array gives per-file detail for dry-run previews and CI checks.
 */
export interface LiveDocGeneratorResult {
  processed: number;
  written: number;
  skipped: number;
  files: LiveDocWriteRecord[];
  deleted: number;
  deletedFiles: string[];
  /** Workspace-relative path of the graph index written after the run; absent on a dry run. */
  index?: string;
  /**
   * The files the run could not map, by source path, with the reason and the error itself, whose stack the command
   * prints under `--stack`: skipped, while the run went on (2026-11-19).
   */
  failed: Array<{ sourcePath: string; reason: string; error: unknown }>;
  /** Which files a rule other than UTF-8 read, and which were not read as text at all, by the one reading step. */
  readings: SourceReadings;
  /**
   * What the docs written say their files left unlinked (each doc's `Left Unlinked` section, and its lines to files the
   * scan left out), a reason at a time in the order first met, each subject as `<source path>: <subject>`.
   */
  notices: Array<{ reason: string; subjects: string[] }>;
  /** The files whose docs say their reader could not read some of their lines (`LiveDoc.unreadLines`), in the order read, with those lines. */
  unreadLines: Array<{ sourcePath: string; lines: LineSpan[]; whole?: true }>;
  /** Compact binary stored-form bytes produced when `options.storedForm` is provided. */
  storedFormBytes?: Uint8Array;
  /** Per-file extraction cache validation and hit/miss counters when caching was active for this run. */
  cacheStats?: ExtractionCacheStats;
}

/** The files the one reading step read as UTF-16 or as Windows-1252, and those it did not read as text, by source path. */
export interface SourceReadings {
  utf16: string[];
  windows1252: string[];
  unread: Array<{ sourcePath: string; reason: string }>;
}

/** How a target file's Live Doc changed during a run. */
export type LiveDocWriteKind = "created" | "updated" | "unchanged" | "skipped";

/** Per-file outcome record emitted by the generator. */
export interface LiveDocWriteRecord {
  sourcePath: string;
  docPath: string;
  change: LiveDocWriteKind;
  /** The archetype its doc says; absent for a file the run skipped. */
  archetype?: string;
}

/** This tool's configuration file, whose presence makes a folder a scan of its own. */
const CONFIGURATION_FILE = ".live-docs.config.json";

/**
 * What makes a folder a scan of its own, by names alone: a docs root (`<root>/<baseLayer>`) or a configuration file of
 * this tool in it, named once for the search above the workspace and the search below it ({@link scansWithin}).
 */
export function scanMarkers(config: Pick<LiveDocumentationConfig, "root" | "baseLayer">): { docsRoot: string; configurationFile: string } {
  return { docsRoot: normalizeWorkspacePath(path.join(config.root, config.baseLayer)), configurationFile: CONFIGURATION_FILE };
}

const DEFAULT_LOGGER: LiveDocGeneratorLogger = {
  info: (message) => console.log(`[live-docs] ${message}`),
  warn: (message) => console.warn(`[live-docs] ${message}`),
  error: (message) => console.error(`[live-docs] ${message}`)
};

/**
 * Pure host-driven Live Documentation generation pipeline: discovers files through `options.host`, analyses each for
 * public symbols and dependencies, renders deterministic markdown docs, prunes stale docs, and derives the graph index.
 */
export async function runLiveDocs(
  options: RunLiveDocsOptions
): Promise<LiveDocGeneratorResult> {
  const logger = options.logger ?? DEFAULT_LOGGER;
  const normalizedConfig = normalizeLiveDocumentationConfig(options.config);
  const workspaceRoot = path.resolve(options.workspaceRoot);
  const now = options.now ?? (() => new Date());
  const analyzeSource = options.analyze ?? defaultAnalyzeSourceFile;

  const includeSet = new Set<string>((options.include ?? []).map((entry) => normalizeWorkspacePath(entry)));
  const runStartedAtMs = Date.now();
  const host = memoizeHostForRun(options.host);
  const skipMarkdownOutput = options.storedForm?.skipMarkdownOutput === true;
  const output = host.output;
  if (!skipMarkdownOutput && !output) {
    throw new Error(`Cannot run Live Documentation in ${workspaceRoot}: host.output is required.`);
  }
  if (host.grammars) {
    setGrammarHost(host.grammars);
  }
  const cacheStore: ExtractionCacheStore | undefined =
    options.cache === false
      ? undefined
      : typeof options.cache === "object" && options.cache !== null
        ? options.cache
        : host.cache;
  // The first pass's count is the files whose text has been taken in, a file counted once whichever asks for it first:
  // the index pass going file by file, or a reader's table built over every file of its language on its first file
  // (C#'s types, PowerShell's workspace), which until 2026-12-03 read thousands of files under a count that stood still.
  let indexing: { seen: Set<string>; targets: ReadonlySet<string>; total: number } | undefined;
  const takenIn = (absolutePath: string): void => {
    if (!indexing || !indexing.targets.has(absolutePath) || indexing.seen.has(absolutePath)) return;
    indexing.seen.add(absolutePath);
    options.onProgress?.({ phase: "indexing", done: indexing.seen.size, total: indexing.total, currentFile: normalizeWorkspacePath(path.relative(workspaceRoot, absolutePath)) });
  };
  const reads = workspaceReads(
    host,
    { bytes: BINARY_SNIFF_BYTES, isBinary: isBinaryContent },
    {
      ...(options.onProgress ? { onFirstRead: takenIn } : {}),
      ...(cacheStore ? { hashBytes: cacheStore.hashBytes ?? sha256Hex } : {})
    }
  );
  let extractionCache: RunExtractionCache | undefined;
  if (cacheStore) {
    let loaded: SerializedExtractionCache | undefined;
    try {
      loaded = await cacheStore.load();
    } catch (error) {
      logger.warn(`Could not load extraction cache: ${error instanceof Error ? error.message : String(error)}`);
    }
    const statHost = host.stat ? (absolutePath: string) => host.stat!(absolutePath) : undefined;
    extractionCache = new RunExtractionCache({
      toolKey: cacheStore.toolKey,
      loaded,
      stat: statHost,
      reads,
      runStartedAtMs
    });
  }

  // A scan never lies inside another scan: say so when this one would, either way round, and write the docs all the
  // same, for the generator warns and the estate reader refuses (the World Map's first ticket, 2026-10-09). A host
  // that cannot inspect folders above the workspace (a browser page) answers `undefined`, and the run says so once
  // without guessing (`.mdmd/layer-3/engine-and-hosts.mdmd.md`, section 4).
  const outerScans = host.scansAbove ? await host.scansAbove(workspaceRoot, normalizedConfig) : undefined;
  if (outerScans === undefined) {
    logger.warn("Whether this folder lies inside another scan cannot be seen from a page.");
  } else {
    for (const outer of outerScans) {
      logger.warn(`This folder lies inside the scan at ${outer}. Its docs are written all the same, but a scan never lies inside another: a board that names both reads only the scan at ${outer}.`);
    }
  }
  for (const inner of await scansWithin(workspaceRoot, normalizedConfig, host, options.leaveOut)) {
    logger.warn(`A scan lies inside this folder at ${inner}. This folder's docs are written all the same, but a scan never lies inside another: a board that names both reads only the scan of this folder.`);
  }

  const { files: workspaceFiles, isLeftOut } = await discoverWorkspaceTargetFilesWithHost({
    workspaceRoot,
    config: normalizedConfig,
    include: new Set(),
    changedOnly: false,
    host,
    reads,
    leaveOut: options.leaveOut,
    warn: (message) => logger.warn(message),
    onListed: options.onProgress ? (listed) => options.onProgress?.({ phase: "listing", listed }) : undefined
  });
  const includedFiles = includeSet.size > 0
    ? await discoverTargetFilesWithHost({ workspaceRoot, config: normalizedConfig, include: includeSet, changedOnly: false, host, reads, leaveOut: options.leaveOut, warn: (message) => logger.warn(message) })
    : workspaceFiles;
  // An explicit include may name a source outside the configured globs. It is
  // still part of the workspace context for this run, but only included files
  // are rendered.
  const allTargetFiles = includeSet.size > 0
    ? inWorkspaceOrder([...new Set([...workspaceFiles, ...includedFiles])].map((file) => ({ file, relative: normalizeWorkspacePath(path.relative(workspaceRoot, file)) }))).map(({ file }) => file)
    : workspaceFiles;
  let changedPaths: Set<string> | undefined;
  if (options.changedOnly) {
    if (!host.git) {
      throw new Error(`Cannot use --changed in ${workspaceRoot}: this host has no Git access.`);
    }
    changedPaths = await host.git.changedFiles(workspaceRoot);
  }

  // Resolution requires every discovered file, even when only a few are regenerated. The index also answers each
  // path's archetype under this run's configuration, so that a reader telling a test from working code reads the
  // workspace's overrides and sample roots, as the docs' `Archetype` lines do (2026-11-19, the PowerShell probe), and,
  // once the first pass has gathered them, the readers' facts of which files exist for the tests (2026-11-21).
  // It also carries the run's reads (`workspaceFiles.ts`): every reader, every table a reader builds from many files,
  // the binary test and the count of how each file was decoded take a file's bytes from one read of the run, through
  // the host (2026-11-22; before, each file was read three to five times).
  const gathered: { tests?: WorkspaceTestIndex } = {};
  // And it answers a reader's probes, what lies at a path and what a folder holds, from the listing of the kept files
  // alone, so that no reader sees a file the scan leaves out (2026-11-22, `workspaceListing.ts`). Whether an unresolved
  // path might be one the scan's rules leave out is asked once, after the reader, by `withholdLeftOutPaths` below.
  const keptPaths = allTargetFiles.map((absPath) => normalizeWorkspacePath(path.relative(workspaceRoot, absPath)));
  const fileIndex: WorkspaceFileIndex = Object.assign(
    new Set(keptPaths),
    {
      archetypeOf: (file: string) => resolveArchetype(file, normalizedConfig, false, gathered.tests),
      docLocation: normalizedConfig,
      ...(extractionCache ? { extractionCache } : {})
    },
    reads,
    workspaceListing(workspaceRoot, keptPaths)
  );
  logger.info(`Built file index with ${fileIndex.size} workspace paths`);

  // Build the workspace-wide indexes: symbols for type links and manifests for entries.
  const liveDocsRoot = normalizeWorkspacePath(
    path.join(normalizedConfig.root, normalizedConfig.baseLayer)
  );
  if (options.onProgress) {
    indexing = { seen: new Set(), targets: new Set(allTargetFiles), total: allTargetFiles.length };
    options.onProgress({ phase: "indexing", done: 0, total: allTargetFiles.length });
  }
  const { symbols: symbolIndex, entries: entryIndex, tests, unmapped: unindexed } = await buildWorkspaceIndexes({
    targetFiles: allTargetFiles,
    workspaceRoot,
    liveDocsRoot,
    docExtension: normalizedConfig.extension,
    fileIndex,
    onProgress: options.onProgress ? (_done, _total, absolutePath) => { if (absolutePath) takenIn(absolutePath); } : undefined
  });
  indexing = undefined;
  gathered.tests = tests;
  logger.info(`Built symbol index with ${symbolIndex.size} unique symbol names and an entry index with ${entryIndex.size} declared files`);

  // The documents that cite each file, for legacy `Cited By` sections when Markdown documents are outside `fileIndex`
  // (e.g. narrowed globs). Scanned Markdown files already carry first-class edges in the graph and are never re-read.
  const citedByIndex = normalizedConfig.citedBy
    ? citingDocuments(await readMarkdownDocuments(workspaceRoot, normalizedConfig, host, reads, fileIndex, options.leaveOut, (message) => logger.warn(message)), fileIndex, normalizedConfig, normalizedConfig.bundleExclude)
    : new Map<string, string[]>();
  if (normalizedConfig.citedBy) {
    logger.info(`Read the documents' links: ${[...citedByIndex.values()].reduce((sum, documents) => sum + documents.length, 0)} citations of ${citedByIndex.size} files`);
  }

  const targetFiles = changedPaths
    ? includedFiles.filter((absolute) => changedPaths.has(normalizeWorkspacePath(path.relative(workspaceRoot, absolute))))
    : includedFiles;

  const results: LiveDocWriteRecord[] = [];
  const failed: Array<{ sourcePath: string; reason: string; error: unknown }> = [];
  const readings: SourceReadings = { utf16: [], windows1252: [], unread: [] };
  const notices = new Map<string, string[]>();
  const unreadLines: LiveDocGeneratorResult["unreadLines"] = [];
  let written = 0;
  let skipped = 0;
  const generatedDocPaths = new Set(allTargetFiles.map((absolute) =>
    resolveLiveDocPaths(workspaceRoot, normalizedConfig, normalizeWorkspacePath(path.relative(workspaceRoot, absolute)), normalizedConfig.extension).relative
  ));

  const liveDocsRootAbsolute = path.resolve(
    workspaceRoot,
    normalizedConfig.root,
    normalizedConfig.baseLayer
  );
  const docExtension = normalizedConfig.extension;

  // The stored form is told every path this run will hand it, so that it writes each file's facts as soon as the files
  // before it in its order have come, rather than holding every file's facts to the end (2026-12-04, `storedFormSink.ts`).
  const collector = options.storedForm
    ? createStoredFormCollector({
        location: {
          root: normalizeStoredFolder(normalizedConfig.root),
          baseLayer: normalizeStoredFolder(normalizedConfig.baseLayer),
          extension: normalizedConfig.extension
        },
        scanner: options.storedForm.scanner,
        leftOut: options.storedForm.leftOut ?? []
      }, {
        paths: targetFiles.flatMap((absolute) => {
          const relative = toWorkspaceRelativePath(absolute, workspaceRoot);
          return relative ? [normalizeWorkspacePath(relative)] : [];
        }),
        ...(options.storedForm.onBytes ? { onBytes: options.storedForm.onBytes } : {})
      })
    : undefined;

  const totalTargets = targetFiles.length;
  let processedTargets = 0;
  if (totalTargets === 0) {
    options.onProgress?.({ phase: "reading", done: 0, total: 0 });
  }

  for (const absoluteSourcePath of targetFiles) {
    const relativeSourcePath = toWorkspaceRelativePath(absoluteSourcePath, workspaceRoot);

    if (!relativeSourcePath) {
      logger.warn(`Skipping ${absoluteSourcePath} (outside workspace)`);
      results.push({
        sourcePath: absoluteSourcePath,
        docPath: "",
        change: "skipped"
      });
      skipped += 1;
      processedTargets += 1;
      options.onProgress?.({ phase: "reading", done: processedTargets, total: totalTargets, currentFile: absoluteSourcePath });
      continue;
    }

    const normalizedSourcePath = normalizeWorkspacePath(relativeSourcePath);
    // A file that cannot be mapped, because it cannot be read or because the doc written for it is one the grammar's
    // own reader refuses, is skipped and named by its source path, and the run goes on (2026-11-19).
    try {
      // A file whose reading threw in the index pass is one this run could not map, though it reads here.
      if (unindexed.has(absoluteSourcePath)) throw unindexed.get(absoluteSourcePath);
      // Which rule of the one reading step reads the file's text, counted for the run's last lines, where a reader reads it;
      // on a validated cache stat hit, reading metadata (`encoding`, `binary`, `fileBytes`) is answered without re-reading bytes.
      const fileHasReader = hasReader(normalizedSourcePath);
      const cachedMeta = extractionCache
        ? await extractionCache.getMeta(
            normalizedSourcePath,
            absoluteSourcePath,
            fileHasReader ? undefined : { maxUnreadRawBytes: 16 * 1024 * 1024 }
          )
        : undefined;
      if (fileHasReader) {
        if (cachedMeta) {
          noteReadingMeta(readings, normalizedSourcePath, cachedMeta);
        } else {
          noteReading(readings, normalizedSourcePath, await readSourceReading(absoluteSourcePath, fileIndex));
        }
      }
      const binary = cachedMeta ? cachedMeta.binary : await reads.isBinary(absoluteSourcePath);

      // The one place every reader's answer passes before anything is written: a path the scan's rules leave out is not
      // named, only counted (the owner, 2026-12-03; `leftOutPaths.ts`). Files whose analysis referenced a left-out path
      // are also withheld from the persisted extraction cache so no left-out path name is ever written to disk.
      const rawReading = await analyzeSource(absoluteSourcePath, workspaceRoot, fileIndex, symbolIndex);
      const reading = withholdLeftOutPaths(rawReading, normalizedSourcePath, isLeftOut);
      if (reading !== rawReading) {
        extractionCache?.dropEntry(normalizedSourcePath);
      }
      // A file its kind's reader found is none of the files it reads is unsupported, and nothing of the reading is drawn
      // or said. A file whose reader hit parse errors (`unreadLines`, whether partly read or unread whole) also takes the
      // `unsupported` archetype so maps and filters surface it honestly, while keeping every validly parsed fact from the
      // lines the reader did read (2026-12-08).
      const hasUnreadLines = reading.unreadLines !== undefined && reading.unreadLines.length > 0;
      const archetype = resolveArchetype(normalizedSourcePath, normalizedConfig, binary, tests, reading.unsupported === true || hasUnreadLines);
      const analysis: SourceAnalysisResult = reading.unsupported === true || binary ? { symbols: [], dependencies: [] } : reading;
      const fileBytes = cachedMeta ? cachedMeta.fileBytes : await reads.sizeOf?.(absoluteSourcePath);
      const docPaths = resolveLiveDocPaths(
        workspaceRoot,
        normalizedConfig,
        normalizedSourcePath,
        docExtension
      );
      const noReader = reading.unsupported === true || noReaderHandles(normalizedSourcePath);
      const defaultAuthored = archetype === UNSUPPORTED_ARCHETYPE && noReader ? UNSUPPORTED_AUTHORED_BLOCK : DEFAULT_AUTHORED_BLOCK;
      const existingContent = !skipMarkdownOutput && output ? await output.readText(docPaths.absolute) : undefined;
      const existing = readExisting(existingContent, defaultAuthored);
      const timestampNow = now().toISOString();
      const initialGeneratedAt = existing.generatedAt ?? timestampNow;

      const generated = composeGenerated({
        analysis,
        docAbsolutePath: docPaths.absolute,
        workspaceRoot,
        sourceRelativePath: normalizedSourcePath,
        liveDocsRootAbsolute,
        docExtension,
        symbolIndex,
        entryIndex,
        citedBy: citedByIndex.get(normalizedSourcePath) ?? [],
        config: normalizedConfig
      });

      // A file its reader read none of, every line that holds anything unread, is said so beside its lines.
      const unreadWhole = generated.unreadLines !== undefined && everyLineUnread(await readSourceText(absoluteSourcePath, fileIndex), generated.unreadLines);

      const buildDoc = (generatedAt: string | undefined): LiveDoc => ({
        codePath: normalizedSourcePath,
        layer: 4,
        archetype,
        ...(fileBytes !== undefined ? { fileBytes } : {}),
        ...(generatedAt !== undefined ? { generatedAt } : {}),
        authored: existing.authored,
        ...generated,
        ...(unreadWhole ? { unreadWhole: true as const } : {})
      });

      if (skipMarkdownOutput) {
        // No earlier doc says when this file's doc last changed, and the clock of this reading says nothing of the file:
        // until 2026-12-03 it was written here, to the millisecond, and two scans of one folder were two different
        // stored forms. Where no earlier doc gives a time, the file carries none (the stored form allows that).
        const doc = buildDoc(existing.generatedAt);
        await options.onDocument?.(doc, docPaths.relative);
        await collector?.add(doc, docPaths.relative);
        results.push({
          sourcePath: normalizedSourcePath,
          docPath: docPaths.relative,
          change: "created",
          archetype
        });
        written += 1;
      } else {
        let doc = buildDoc(initialGeneratedAt);
        let rendered = renderLiveDoc(doc);
        let change = classifyChange(existingContent, rendered);

        if (change !== "unchanged" && existing.generatedAt) {
          if (timestampNow !== initialGeneratedAt) {
            doc = buildDoc(timestampNow);
            rendered = renderLiveDoc(doc);
            change = classifyChange(existingContent, rendered);
          }
        }

        // Read back by the grammar's own reader before it is written: a doc the reader refuses would stop every later read.
        try {
          parseLiveDoc(rendered);
        } catch (error) {
          throw error instanceof LiveDocSyntaxError ? new Error(`Live Documentation wrote a doc for it that its own reader refuses: ${error.message}`, { cause: error }) : error;
        }

        await options.onDocument?.(doc, docPaths.relative);
        await collector?.add(doc, docPaths.relative);

        results.push({
          sourcePath: normalizedSourcePath,
          docPath: docPaths.relative,
          change,
          archetype
        });

        if (change === "unchanged") {
          skipped += 1;
        } else if (options.dryRun) {
          written += 1;
        } else {
          await output!.writeText(docPaths.absolute, rendered);
          written += 1;
        }
      }
      if (generated.unreadLines !== undefined) unreadLines.push({ sourcePath: normalizedSourcePath, lines: generated.unreadLines, ...(unreadWhole ? { whole: true as const } : {}) });
      // What the doc says its file left unlinked, counted a reason across files for the run's last lines, from the doc
      // and nothing else, so that the command line and every page that reads the docs say the same (2026-12-04).
      const said = (reason: string, subject: string): void => {
        const subjects = notices.get(reason);
        if (subjects === undefined) notices.set(reason, [`${normalizedSourcePath}: ${subject}`]);
        else subjects.push(`${normalizedSourcePath}: ${subject}`);
      };
      for (const group of generated.leftUnlinked ?? []) for (const name of group.names) said(group.reason, name);
      for (const line of generated.dependencies) if (connectionsToLeftOut([line]) > 0) said(LEFT_OUT_NOTICE, line.label);
    } catch (error) {
      // Whatever was thrown, a stack run short among it, a process that lives across generations may have read the file
      // where a fresh one would not, or the other way round (`processMark.ts`).
      markProcess("unmapped");
      failed.push({ sourcePath: normalizedSourcePath, reason: error instanceof Error ? error.message : String(error), error });
      await collector?.pass(normalizedSourcePath);
      if (!skipMarkdownOutput && output) {
        const docAbsolutePath = resolveLiveDocPaths(workspaceRoot, normalizedConfig, normalizedSourcePath, docExtension).absolute;
        // Where no stale doc is kept for its words (the history's scratch tree), no doc written on another day stands in
        // for a file this run could not map; a person's workspace keeps it, for its words, and the command says so.
        if (options.keepAuthoredStaleDocs === false && !options.dryRun) await removeDocOfUnmapped(docAbsolutePath, output);
        else await removeRefusedDoc(docAbsolutePath, options.dryRun ?? false, output);
      }
    } finally {
      processedTargets += 1;
      options.onProgress?.({ phase: "reading", done: processedTargets, total: totalTargets, currentFile: normalizedSourcePath });
    }
  }

  let deletedFiles: string[] = [];
  const shouldPrune = includeSet.size === 0;
  if (!skipMarkdownOutput && output && shouldPrune) {
    deletedFiles = await pruneStaleLiveDocs({
      workspaceRoot,
      config: normalizedConfig,
      preservedDocPaths: generatedDocPaths,
      candidateSourcePaths: changedPaths,
      dryRun: options.dryRun ?? false,
      keepAuthored: options.keepAuthoredStaleDocs ?? true,
      output,
      logger
    });
  }

  let index: string | undefined;
  if (!skipMarkdownOutput && output && !options.dryRun) {
    index = await writeLiveDocGraphWithHost(await readLiveDocGraphWithHost({ workspaceRoot, config: normalizedConfig, output }), workspaceRoot, output);
    logger.info(`Wrote the graph index to ${index}`);
  }

  let storedFormBytes: Uint8Array | undefined;
  if (collector) {
    const finished = await collector.finish(options.onProgress ? (done, total) => options.onProgress?.({ phase: "writing", done, total }) : undefined);
    storedFormBytes = finished.bytes;
  } else if (!skipMarkdownOutput && !options.dryRun) {
    options.onProgress?.({ phase: "writing", done: 1, total: 1 });
  }

  let cacheStats: ExtractionCacheStats | undefined;
  if (extractionCache) {
    cacheStats = extractionCache.stats();
    if (cacheStore && !options.dryRun) {
      if (includeSet.size === 0 && !options.changedOnly) {
        extractionCache.prune(new Set(keptPaths));
      }
      try {
        await cacheStore.save(extractionCache.serialize());
      } catch (error) {
        logger.warn(`Could not save extraction cache: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    logger.info(
      `Extraction cache: ${cacheStats.hits} hit(s), ${cacheStats.misses} miss(es) (${cacheStats.statHits} stat, ${cacheStats.hashHits} hash)`
    );
  }

  return {
    processed: targetFiles.length,
    written,
    skipped,
    files: results,
    deleted: deletedFiles.length,
    deletedFiles,
    index,
    failed,
    readings,
    notices: [...notices].map(([reason, subjects]) => ({ reason, subjects })),
    unreadLines,
    ...(storedFormBytes !== undefined ? { storedFormBytes } : {}),
    ...(cacheStats !== undefined ? { cacheStats } : {})
  };
}

/** Normalizes a config folder path (`root` or `baseLayer`) to the plain relative folder shape required by `stored-form`. */
function normalizeStoredFolder(folder: string): string {
  return folder
    .replace(/\\/gu, "/")
    .split("/")
    .filter((segment) => segment !== "" && segment !== ".")
    .join("/");
}

/** Counts which rule read a file's text: the files read as UTF-16 or as Windows-1252, and those not read as text at all. */
function noteReading(readings: SourceReadings, sourcePath: string, reading: SourceTextReading): void {
  if (reading.encoding === "unread") {
    readings.unread.push({ sourcePath, reason: reading.reason });
  } else if (reading.encoding === "windows-1252") {
    readings.windows1252.push(sourcePath);
  } else if (reading.encoding.startsWith("utf-16")) {
    readings.utf16.push(sourcePath);
  }
}

/** Records encoding statistics from validated cached reading metadata without re-reading file bytes. */
function noteReadingMeta(readings: SourceReadings, sourcePath: string, meta: CachedFileMeta): void {
  if (meta.encoding === "unread") {
    readings.unread.push({ sourcePath, reason: meta.unreadReason ?? "not readable as text" });
  } else if (meta.encoding === "windows-1252") {
    readings.windows1252.push(sourcePath);
  } else if (meta.encoding.startsWith("utf-16")) {
    readings.utf16.push(sourcePath);
  }
}

/**
 * Per-run memoization wrapper over `host.entries` and `host.git.ignores` / `ignoresCase` / `liesInNoRepository`
 * so `scansWithin`, `discoverWorkspaceTargetFilesWithHost`, `discoverTargetFilesWithHost`, and `readMarkdownDocuments`
 * share one directory walk and one git ignore listing instead of repeating them.
 */
function memoizeHostForRun(baseHost: FileHost): FileHost {
  const entriesCache = new Map<string, Promise<FolderEntries>>();
  const memoizedEntries = (absoluteFolder: string): Promise<FolderEntries> => {
    let pending = entriesCache.get(absoluteFolder);
    if (pending === undefined) {
      pending = baseHost.entries(absoluteFolder);
      const tracked = pending;
      entriesCache.set(absoluteFolder, tracked);
      // Drop rejected folder reads so downstream discovery receives the exact error if `scansWithin` swallowed it.
      tracked.then(undefined, () => {
        if (entriesCache.get(absoluteFolder) === tracked) {
          entriesCache.delete(absoluteFolder);
        }
      });
    }
    return pending;
  };

  const baseGit = baseHost.git;
  if (!baseGit) {
    return { ...baseHost, entries: memoizedEntries };
  }

  const ignoresCache = new Map<string, { result: GitIgnores | null; unanswered?: GitUnanswered }>();
  const ignoresCaseCache = new Map<string, boolean>();
  const noRepoCache = new Map<string, boolean>();

  return {
    ...baseHost,
    entries: memoizedEntries,
    git: {
      ...baseGit,
      ignores(workspaceRoot: string, unanswered?: (why: GitUnanswered) => void): GitIgnores | null {
        let cached = ignoresCache.get(workspaceRoot);
        if (cached === undefined) {
          let captured: GitUnanswered | undefined;
          const result = baseGit.ignores(workspaceRoot, (why) => {
            captured = why;
          });
          cached = captured !== undefined ? { result, unanswered: captured } : { result };
          ignoresCache.set(workspaceRoot, cached);
        }
        if (cached.unanswered !== undefined) {
          unanswered?.(cached.unanswered);
        }
        return cached.result;
      },
      ignoresCase(workspaceRoot: string): boolean {
        let cached = ignoresCaseCache.get(workspaceRoot);
        if (cached === undefined) {
          cached = baseGit.ignoresCase(workspaceRoot);
          ignoresCaseCache.set(workspaceRoot, cached);
        }
        return cached;
      },
      liesInNoRepository(folder: string): boolean {
        let cached = noRepoCache.get(folder);
        if (cached === undefined) {
          cached = baseGit.liesInNoRepository(folder);
          noRepoCache.set(folder, cached);
        }
        return cached;
      }
    }
  };
}

/**
 * Removes the doc of a file this run could not map when the grammar's reader refuses it and it holds no words of a
 * person's: the leftover of an earlier run that stopped on that file, which would otherwise stop the index's read.
 * A doc the reader reads, or one that holds authored words, is left as it is.
 */
async function removeRefusedDoc(docAbsolutePath: string, dryRun: boolean, output: OutputSink): Promise<void> {
  if (dryRun) {
    return;
  }
  // A doc path the disk cannot hold as a file (too long, or a directory standing at the doc path) holds no doc:
  // the file is named as one that could not be mapped, and the run goes on (until 2026-11-20 ENAMETOOLONG stopped
  // the whole run; on Windows EISDIR did too when a folder stood where a doc goes).
  const text = await output.readText(docAbsolutePath).catch((error: unknown) => {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== undefined && NAME_FAILURES.has(code)) return undefined;
    throw error;
  });
  if (text === undefined) {
    return;
  }
  try {
    parseLiveDoc(text);
  } catch (error) {
    if (error instanceof LiveDocSyntaxError && !hasMeaningfulAuthoredContent(authoredBlockOf(text))) {
      await output.removeFile(docAbsolutePath);
    }
  }
}

/**
 * Removes the doc of a file this run could not map, where no stale doc is kept for its words: a doc written on another
 * day must not stand in for it. A doc path the disk cannot hold as a file holds no doc, so there is nothing to remove.
 */
async function removeDocOfUnmapped(docAbsolutePath: string, output: OutputSink): Promise<void> {
  try {
    await output.removeFile(docAbsolutePath);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === undefined || (!NAME_FAILURES.has(code) && code !== "ERR_FS_EISDIR")) throw error;
  }
}

/** UTF-8 decoder keeping any leading byte-order mark intact, matching Node's `fs.readFile(..., "utf8")` byte-for-byte. */
const utf8KeepingBom = new TextDecoder("utf-8", { ignoreBOM: true });

/** Unscanned workspace markdown documents with their text; documents already in `fileIndex` are skipped to avoid double-reading. */
async function readMarkdownDocuments(
  workspaceRoot: string,
  config: LiveDocumentationConfig,
  host: FileHost,
  reads: WorkspaceReads,
  fileIndex: ReadonlySet<string>,
  leaveOutInput: LeaveOutInput | undefined,
  warn: (message: string) => void
): Promise<DocumentText[]> {
  const documents = (await discoverDocumentsWithHost({ workspaceRoot, config, host, reads, leaveOut: leaveOutInput, warn }))
    .filter((relative) => isMarkdownDocument(relative) && !fileIndex.has(relative));
  return Promise.all(documents.map(async (relative) => ({
    path: relative,
    text: utf8KeepingBom.decode(await host.read(path.join(workspaceRoot, relative)))
  })));
}

/** The folders below the workspace that are scans of their own, as workspace-relative paths. */
async function scansWithin(
  workspaceRoot: string,
  config: LiveDocumentationConfig,
  host: FileHost,
  leaveOutInput?: LeaveOutInput
): Promise<string[]> {
  const { docsRoot, configurationFile } = scanMarkers(config);
  const rootFolder = normalizeWorkspacePath(config.root);
  const decider = leaveOutInput ? leaveOut({ ...leaveOutInput, ownOutput: [...(leaveOutInput.ownOutput ?? []), rootFolder] }) : undefined;
  const prunedFolders = decider ? undefined : host.git?.ignores(workspaceRoot)?.folders;
  const matches: string[] = [];

  const visit = async (relativeFolder: string): Promise<void> => {
    const absoluteFolder = relativeFolder === "" ? workspaceRoot : path.join(workspaceRoot, relativeFolder);
    let entries;
    try {
      entries = await host.entries(absoluteFolder);
    } catch {
      return;
    }
    if (relativeFolder !== "" && entries.files.includes(configurationFile)) {
      matches.push(`${relativeFolder}/${configurationFile}`);
    }
    for (const folder of entries.folders) {
      if (folder === "node_modules" || folder === ".git") continue;
      const childRelative = relativeFolder === "" ? folder : `${relativeFolder}/${folder}`;
      if (childRelative === rootFolder || childRelative.startsWith(`${rootFolder}/`)) continue;
      if (decider?.folder(childRelative).prunable || prunedFolders?.has(childRelative)) continue;
      if (childRelative.endsWith(`/${docsRoot}`)) {
        matches.push(childRelative);
      }
      await visit(childRelative);
    }
  };

  if (!prunedFolders?.has("")) {
    await visit("");
  }
  if (matches.length === 0) return [];
  // What git ignores is never part of the map (the owner, 2026-10-19), so a docs root or a configuration there, as in
  // another agent's worktree, makes no scan; without git, every one counts.
  const ignored = decider ? null : (host.git?.ignored(workspaceRoot, matches) ?? null);
  const folders = new Set<string>();
  for (const relative of matches) {
    const isDocsMarker = relative.endsWith(`/${docsRoot}`);
    if (decider ? !(isDocsMarker ? decider.folder(relative).kept : decider.file(relative).kept) : ignored?.has(relative)) {
      continue;
    }
    const folder = isDocsMarker ? relative.slice(0, -docsRoot.length).replace(/\/$/u, "") : path.posix.dirname(relative);
    if (folder !== "" && folder !== ".") {
      folders.add(folder);
    }
  }
  return [...folders].sort();
}

function resolveLiveDocPaths(
  workspaceRoot: string,
  config: LiveDocumentationConfig,
  sourcePath: string,
  extension: string
): { absolute: string; relative: string } {
  const docRelative = path.join(
    config.root,
    config.baseLayer,
    `${sourcePath}${extension}`
  );
  const absolute = path.resolve(workspaceRoot, docRelative);
  return {
    absolute,
    relative: normalizeWorkspacePath(docRelative)
  };
}

async function pruneStaleLiveDocs(args: {
  workspaceRoot: string;
  config: LiveDocumentationConfig;
  preservedDocPaths: Set<string>;
  candidateSourcePaths?: Set<string>;
  dryRun: boolean;
  keepAuthored: boolean;
  output: OutputSink;
  logger: LiveDocGeneratorLogger;
}): Promise<string[]> {
  const baseLayerRoot = path.resolve(args.workspaceRoot, args.config.root, args.config.baseLayer);
  const exists = await args.output.hasDirectory(baseLayerRoot);
  if (!exists) {
    return [];
  }

  const files = await args.output.listFiles(baseLayerRoot, args.config.extension);
  const removed: string[] = [];

  for (const absolute of files) {
    const workspaceRelative = normalizeWorkspacePath(path.relative(args.workspaceRoot, absolute));
    if (args.candidateSourcePaths) {
      const sourcePath = normalizeWorkspacePath(path.relative(baseLayerRoot, absolute)).slice(0, -args.config.extension.length);
      if (!args.candidateSourcePaths.has(sourcePath)) continue;
    }
    if (args.preservedDocPaths.has(workspaceRelative)) {
      continue;
    }

    const content = await args.output.readText(absolute);
    if (content === undefined) {
      continue;
    }
    if (args.keepAuthored && hasMeaningfulAuthoredContent(authoredBlockOf(content))) {
      args.logger.info(`Preserving ${workspaceRelative} (authored content detected)`);
      continue;
    }

    removed.push(workspaceRelative);

    if (args.dryRun) {
      args.logger.info(`(dry-run) Would delete stale Live Doc ${workspaceRelative}`);
      continue;
    }

    await args.output.removeFile(absolute, baseLayerRoot);
    args.logger.info(`Deleted stale Live Doc ${workspaceRelative}`);
  }

  return removed;
}

/** Composes the generated parts of a doc from its source analysis and the documents that cite it: the Entry lines and the sections. */
function composeGenerated(params: {
  analysis: SourceAnalysisResult;
  docAbsolutePath: string;
  workspaceRoot: string;
  sourceRelativePath: string;
  liveDocsRootAbsolute: string;
  docExtension: string;
  symbolIndex?: WorkspaceSymbolIndex;
  entryIndex: WorkspaceEntryIndex;
  /** The workspace-relative paths of the documents whose links name the file. */
  citedBy: readonly string[];
  config: LiveDocumentationConfig;
}): Pick<LiveDoc, "entries" | "unreadLines" | "description" | "symbols" | "dependencies" | "leftUnlinked" | "citedBy" | "reExports"> {
  const docDir = path.dirname(params.docAbsolutePath);
  const sourceAbsolute = path.resolve(params.workspaceRoot, params.sourceRelativePath);
  const headings = computePublicSymbolHeadingInfo(params.analysis.symbols);

  const entries = composeEntries({
    analysis: params.analysis,
    sourceRelativePath: params.sourceRelativePath,
    headings,
    declaredBy: params.entryIndex.get(params.sourceRelativePath) ?? [],
    config: params.config,
    docDir,
    liveDocsRootAbsolute: params.liveDocsRootAbsolute,
    docExtension: params.docExtension
  });

  const symbols = composeSymbolBlocks({
    headings,
    docDir,
    sourceAbsolute,
    sourceRelativePath: params.sourceRelativePath,
    symbolIndex: params.symbolIndex,
    liveDocsRootAbsolute: params.liveDocsRootAbsolute,
    dependencies: params.analysis.dependencies
  });

  const dependencies = composeDependencies({
    analysis: params.analysis,
    docDir,
    liveDocsRootAbsolute: params.liveDocsRootAbsolute,
    docExtension: params.docExtension,
    headings,
    symbolIndex: params.symbolIndex
  });

  const reExports = composeReExports({
    reExports: params.analysis.reExportedSymbols ?? [],
    headings,
    docDir,
    liveDocsRootAbsolute: params.liveDocsRootAbsolute,
    docExtension: params.docExtension,
    symbolIndex: params.symbolIndex
  });

  const citedBy = composeCitedBy({ documents: params.citedBy, docDir, workspaceRoot: params.workspaceRoot });

  const description = composeDescription(params.analysis.description, {
    sourceDir: path.dirname(sourceAbsolute),
    docDir,
    workspaceRoot: params.workspaceRoot
  });
  const unreadLines = params.analysis.unreadLines ?? [];
  const leftUnlinked = composeLeftUnlinked(params.analysis.notices ?? []);
  return {
    entries,
    ...(unreadLines.length > 0 ? { unreadLines: unreadLines.map((span) => ({ ...span })) } : {}),
    ...(description !== undefined ? { description } : {}),
    symbols,
    dependencies,
    ...(leftUnlinked.length > 0 ? { leftUnlinked } : {}),
    ...(citedBy.length > 0 ? { citedBy } : {}),
    ...(reExports.length > 0 ? { reExports } : {})
  };
}

/**
 * What a run keeps of the doc already on disk: its authored block and its timestamp.
 *
 * A doc the grammar refuses, written before the grammar or by hand, still keeps
 * both; everything generated is replaced on this run anyway. A new doc starts
 * with `fresh`: the pending placeholders, or for a file no reader handles the
 * note saying so. The note is written once, when the doc is made, and is the
 * author's to keep or revise from then on.
 */
function readExisting(text: string | undefined, fresh: string): { authored: string; generatedAt?: string } {
  if (!text) {
    return { authored: fresh };
  }
  try {
    const doc = parseLiveDoc(text);
    return { authored: doc.authored, generatedAt: doc.generatedAt };
  } catch (error) {
    if (!(error instanceof LiveDocSyntaxError)) {
      throw error;
    }
    const generatedAt = /^- Generated At:\s*(.+)$/mu.exec(text)?.[1].trim();
    return { authored: authoredBlockOf(text), generatedAt: generatedAt || undefined };
  }
}

function classifyChange(existingContent: string | undefined, rendered: string): LiveDocWriteKind {
  if (!existingContent) {
    return "created";
  }

  // A doc checked out with CRLF line endings, as Git for Windows does by default, saved with CR alone, or given a
  // byte-order mark, as Windows PowerShell 5.1 gives any file that passes through it, is the doc written with LF and no
  // mark: the reader reads them alike, so neither a check nor a run calls it changed or rewrites it for those alone. A
  // doc the generator writes is written with LF and no mark.
  return existingContent.replace(/^\ufeff/u, "").replace(/\r\n?/gu, "\n") === rendered ? "unchanged" : "updated";
}
