/**
 * Runs the full Live Documentation generation pipeline (`runLiveDocs`) over an
 * explicit `FileHost` without importing Node's filesystem, git, or grammar
 * loaders—so the browser scanning page and CLI share one implementation.
 *
 * Builds workspace-wide file, symbol, entry, and `Cited By` indexes even for
 * `--changed` or `--include` subsets, emits structured scan facts directly into
 * the compact binary stored form (`@live-documentation/stored-form`), and
 * records per-file failures instead of aborting the scan. Node callers go
 * through `generateLiveDocs` in `generator.ts`.
 */

import {
  hasReader,
  isMarkdownDocument,
  LIVE_DOCUMENTATION_CONFIG_FILENAME,
  LIVE_DOCUMENTATION_LOG_PREFIX,
  type LiveDocumentationConfig,
  noReaderHandles,
  normalizeConfigRoot,
  normalizeLiveDocumentationConfig,
  STORED_FORM_FILENAME,
  UNSUPPORTED_ARCHETYPE
} from "@live-documentation/engine/config/liveDocumentationConfig";
import type { WorkspaceFileIndex } from "@live-documentation/engine/live-docs/adapters";
import { setGrammarHost } from "@live-documentation/engine/live-docs/adapters/treeSitter";
import { BINARY_SNIFF_BYTES, isBinaryContent, resolveArchetype } from "@live-documentation/engine/live-docs/archetype";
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
  inWorkspaceOrder,
  matchesChangedPath
} from "@live-documentation/engine/live-docs/discoveryCore";
import {
  DEFAULT_AUTHORED_BLOCK,
  UNSUPPORTED_AUTHORED_BLOCK,
  everyLineUnread,
  mostLinesUnread,
  type LineSpan
} from "@live-documentation/engine/live-docs/document";
import {
  connectionsToLeftOut,
  factsMightNameLeftOut,
  LEFT_OUT_NOTICE,
  modulePathContextOf,
  withholdLeftOutPaths,
  type ModulePathContext
} from "@live-documentation/engine/live-docs/leftOutPaths";
import { markProcess } from "@live-documentation/engine/live-docs/processMark";
import { citingDocuments, type DocumentText } from "@live-documentation/engine/live-docs/relatedDocs";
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
import { lockFilesRecord, walkLeftOutRecord } from "@live-documentation/engine/tooling/leaveOutModel";
import { normalizeWorkspacePath, toWorkspaceRelativePath } from "@live-documentation/engine/tooling/pathUtils";
import { readSourceReading, readSourceText, type SourceTextReading } from "@live-documentation/engine/tooling/sourceText";
import {
  type FileHost,
  type FolderEntries,
  type GitIgnores,
  type GitUnanswered,
  type WorkspaceReads,
  workspaceReads
} from "@live-documentation/engine/tooling/workspaceFiles";
import { workspaceListing } from "@live-documentation/engine/tooling/workspaceListing";
import type { LeftOut, StoredFile } from "@live-documentation/stored-form";

import { createStoredFormCollector } from "./storedFormSink";

/** Live progress event emitted during {@link runLiveDocs} across listing, indexing, reading/analyzing, and writing. */
export type ScanProgressEvent =
  | { phase: "listing"; listed: number }
  | { phase: "indexing"; done: number; total: number; currentFile?: string }
  | { phase: "reading"; done: number; total: number; currentFile?: string }
  | { phase: "writing"; done: number; total: number };

/** Options for emitting structured scan facts in the compact binary stored form (`@live-documentation/stored-form`). */
export interface StoredFormOutputOptions {
  /** Scanner identity recorded in the stored-form head (defaults to `"live-documentation"`). */
  scanner?: string;
  /**
   * What the scan left out, as counts, recorded in the stored-form head. Given by whoever scans with a leave-out list
   * (`leftOutRecord`). Left absent, the head records what the scan's own walk left out by git's ignore rules and the
   * configuration's `exclude` (`walkLeftOutRecord`); an empty list given here records nothing of that. The lock files
   * the scan met are recorded after it either way (`lockFilesRecord`).
   */
  leftOut?: LeftOut[];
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
  /**
   * Where `generateLiveDocs` writes the compact binary stored form on disk:
   * - `undefined`: `<workspaceRoot>/<root>/scan.fpk` (default).
   * - `string`: custom file path (resolved against `workspaceRoot` when relative).
   * - `false`: skip writing `.fpk` to disk (in-memory callers receive `storedFormBytes`).
   */
  storedFormPath?: string | false;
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
   * Optional metadata and streaming callback for the compact binary stored form (`@live-documentation/stored-form`).
   * Every scan always emits `storedFormBytes`.
   */
  storedForm?: StoredFormOutputOptions;
  /** Optional per-file hook called with each mapped file's canonical `StoredFile` record. */
  onFile?: (file: StoredFile) => void | Promise<void>;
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
export interface RunLiveDocsOptions extends Omit<GenerateLiveDocsOptions, "host" | "storedFormPath"> {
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
 */
export interface LiveDocGeneratorResult {
  processed: number;
  written: number;
  /** Files the run took up and did not map. What it never took up is in `leftOut`. */
  skipped: number;
  /** What the scan left out, as its head records it: counts by rule, never a name. */
  leftOut: LeftOut[];
  files: LiveDocWriteRecord[];
  /**
   * The files the run could not map, by source path, with the reason and the error itself, whose stack the command
   * prints under `--stack`: skipped, while the run went on (2026-11-19).
   */
  failed: Array<{ sourcePath: string; reason: string; error: unknown }>;
  /** Which files a rule other than UTF-8 read, and which were not read as text at all, by the one reading step. */
  readings: SourceReadings;
  /**
   * What the scan says its files left unlinked (each file's `Left Unlinked` section, and its lines to files the
   * scan left out), a reason at a time in the order first met, each subject as `<source path>: <subject>`.
   */
  notices: Array<{ reason: string; subjects: string[] }>;
  /** The files whose scan says their reader could not read some of their lines (`LiveDoc.unreadLines`), in the order read, with those lines. */
  unreadLines: Array<{ sourcePath: string; lines: LineSpan[]; whole?: true }>;
  /** Compact binary stored-form bytes produced by this scan. */
  storedFormBytes: Uint8Array;
  /** Resolved path of the stored-form `.fpk` file written to disk; absent on dry runs or when `storedFormPath: false`. */
  storedFormPath?: string;
  /** Per-file extraction cache validation and hit/miss counters when caching was active for this run. */
  cacheStats?: ExtractionCacheStats;
}

/** The files the one reading step read as UTF-16 or as Windows-1252, and those it did not read as text, by source path. */
export interface SourceReadings {
  utf16: string[];
  windows1252: string[];
  unread: Array<{ sourcePath: string; reason: string }>;
}

/** How a target file was handled during a run. */
export type LiveDocWriteKind = "mapped" | "skipped";

/** Per-file outcome record emitted by the generator. */
export interface LiveDocWriteRecord {
  sourcePath: string;
  change: LiveDocWriteKind;
  /** The archetype its scan record says; absent for a file the run skipped. */
  archetype?: string;
}

/** Default scanner identity written into the stored-form head when callers omit `options.storedForm.scanner`. */
const DEFAULT_SCANNER = "live-documentation";

/**
 * What makes a folder a scan of its own, by names alone: a stored-form scan (`<root>/scan.fpk`) or a configuration
 * file of this tool in it, named once for the search above the workspace and the search below it ({@link scansWithin}).
 */
export function scanMarkers(config: Pick<LiveDocumentationConfig, "root">): { scanFile: string; configurationFile: string } {
  return {
    scanFile: normalizeWorkspacePath(path.join(config.root, STORED_FORM_FILENAME)),
    configurationFile: LIVE_DOCUMENTATION_CONFIG_FILENAME
  };
}

const DEFAULT_LOGGER: LiveDocGeneratorLogger = {
  info: (message) => console.log(`${LIVE_DOCUMENTATION_LOG_PREFIX} ${message}`),
  warn: (message) => console.warn(`${LIVE_DOCUMENTATION_LOG_PREFIX} ${message}`),
  error: (message) => console.error(`${LIVE_DOCUMENTATION_LOG_PREFIX} ${message}`)
};

/**
 * Pure host-driven Live Documentation generation pipeline: discovers files through `options.host`, analyses each for
 * public symbols and dependencies, and emits every mapped file's structured facts into the compact binary stored form.
 */
export async function runLiveDocs(
  options: RunLiveDocsOptions
): Promise<LiveDocGeneratorResult> {
  const logger = options.logger ?? DEFAULT_LOGGER;
  const normalizedConfig = normalizeLiveDocumentationConfig(options.config);
  const workspaceRoot = path.resolve(options.workspaceRoot);
  const analyzeSource = options.analyze ?? defaultAnalyzeSourceFile;

  const includeSet = new Set<string>((options.include ?? []).map((entry) => normalizeWorkspacePath(entry)));
  const runStartedAtMs = Date.now();
  const host = memoizeHostForRun(options.host);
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
  const fileContexts = new Map<string, ModulePathContext>();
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

  // A scan never lies inside another scan: say so when this one would, either way round, and write the scan all the
  // same, for the generator warns and the estate reader refuses (the World Map's first ticket, 2026-10-09). A host
  // that cannot inspect folders above the workspace (a browser page) answers `undefined`, and the run says so once
  // without guessing (`docs/architecture/engine-and-hosts.md`, section 4).
  const outerScans = host.scansAbove ? await host.scansAbove(workspaceRoot, normalizedConfig) : undefined;
  if (outerScans === undefined) {
    logger.warn("Whether this folder lies inside another scan cannot be seen from a page.");
  } else {
    for (const outer of outerScans) {
      logger.warn(`This folder lies inside the scan at ${outer}. Its scan is written all the same, but a scan never lies inside another: a board that names both reads only the scan at ${outer}.`);
    }
  }
  for (const inner of await scansWithin(workspaceRoot, normalizedConfig, host, options.leaveOut)) {
    logger.warn(`A scan lies inside this folder at ${inner}. This folder's scan is written all the same, but a scan never lies inside another: a board that names both reads only the scan of this folder.`);
  }

  const { files: workspaceFiles, isLeftOut, leftOut: walkLeftOut, lockFiles, nestedRepositories } = await discoverWorkspaceTargetFilesWithHost({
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
  // are emitted into the scan.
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

  const gathered: { tests?: WorkspaceTestIndex } = {};
  const keptPaths = allTargetFiles.map((absPath) => normalizeWorkspacePath(path.relative(workspaceRoot, absPath)));
  const fileIndex: WorkspaceFileIndex = Object.assign(
    new Set(keptPaths),
    {
      archetypeOf: (file: string) => resolveArchetype(file, normalizedConfig, false, gathered.tests),
      ...(extractionCache ? { extractionCache } : {})
    },
    reads,
    workspaceListing(workspaceRoot, keptPaths)
  );
  logger.info(`Built file index with ${fileIndex.size} workspace paths`);

  // Build the workspace-wide indexes: symbols for type links and manifests for entries.
  if (options.onProgress) {
    indexing = { seen: new Set(), targets: new Set(allTargetFiles), total: allTargetFiles.length };
    options.onProgress({ phase: "indexing", done: 0, total: allTargetFiles.length });
  }
  const { symbols: symbolIndex, entries: entryIndex, tests, unmapped: unindexed } = await buildWorkspaceIndexes({
    targetFiles: allTargetFiles,
    workspaceRoot,
    fileIndex,
    onProgress: options.onProgress ? (_done, _total, absolutePath) => { if (absolutePath) takenIn(absolutePath); } : undefined
  });
  indexing = undefined;
  gathered.tests = tests;
  logger.info(`Built symbol index with ${symbolIndex.size} unique symbol names and an entry index with ${entryIndex.size} declared files`);

  // The documents that cite each file, for `Cited By` when Markdown documents are outside `fileIndex`
  // (e.g. narrowed globs). Scanned Markdown files already carry first-class edges in the graph and are never re-read.
  const citedByIndex = normalizedConfig.citedBy
    ? citingDocuments(await readMarkdownDocuments(workspaceRoot, normalizedConfig, host, reads, fileIndex, options.leaveOut, (message) => logger.warn(message)), fileIndex, normalizedConfig.bundleExclude)
    : new Map<string, string[]>();
  if (normalizedConfig.citedBy) {
    logger.info(`Read the documents' links: ${[...citedByIndex.values()].reduce((sum, documents) => sum + documents.length, 0)} citations of ${citedByIndex.size} files`);
  }

  const targetFiles = changedPaths
    ? includedFiles.filter((absolute) => matchesChangedPath(normalizeWorkspacePath(path.relative(workspaceRoot, absolute)), changedPaths))
    : includedFiles;
  if (changedPaths && nestedRepositories && nestedRepositories.length > 0) {
    const matchedNested = nestedRepositories.filter((entry) => changedPaths.has(entry.path) || changedPaths.has(`${entry.path}/`));
    if (matchedNested.length > 0) {
      logger.info(`--changed: including files under ${matchedNested.length} nested repository/repositories whose working copies are not compared internally (${matchedNested.map((entry) => entry.path).join(", ")}).`);
    }
  }

  const results: LiveDocWriteRecord[] = [];
  const failed: Array<{ sourcePath: string; reason: string; error: unknown }> = [];
  const readings: SourceReadings = { utf16: [], windows1252: [], unread: [] };
  const notices = new Map<string, string[]>();
  const unreadLines: LiveDocGeneratorResult["unreadLines"] = [];
  let written = 0;
  let skipped = 0;

  // What was left out, counted: the record whoever asked for the scan gives (a leave-out list's, counted with the
  // list), and otherwise what this scan's own walk left out by git's ignore rules and the configuration's `exclude`;
  // and in either case the lock files, which the scan leaves out whoever decides the rest.
  const leftOut = [...(options.storedForm?.leftOut ?? (walkLeftOut ? walkLeftOutRecord(walkLeftOut) : [])), ...lockFilesRecord(lockFiles)];

  // The stored form is told every path this run will hand it, so that it writes each file's facts as soon as the files
  // before it in its order have come, rather than holding every file's facts to the end (2026-12-04, `storedFormSink.ts`).
  const collector = createStoredFormCollector({
    root: normalizeConfigRoot(normalizedConfig.root),
    scanner: options.storedForm?.scanner ?? DEFAULT_SCANNER,
    leftOut,
    ...(nestedRepositories && nestedRepositories.length > 0 ? { nestedRepositories } : {})
  }, {
    paths: targetFiles.flatMap((absolute) => {
      const relative = toWorkspaceRelativePath(absolute, workspaceRoot);
      return relative ? [normalizeWorkspacePath(relative)] : [];
    }),
    ...(options.storedForm?.onBytes ? { onBytes: options.storedForm.onBytes } : {})
  });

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
        change: "skipped"
      });
      skipped += 1;
      processedTargets += 1;
      options.onProgress?.({ phase: "reading", done: processedTargets, total: totalTargets, currentFile: absoluteSourcePath });
      continue;
    }

    const normalizedSourcePath = normalizeWorkspacePath(relativeSourcePath);
    // A file that cannot be mapped is skipped and named by its source path, and the run goes on (2026-11-19).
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
      // named, only counted (the owner, 2026-12-03; `leftOutPaths.ts`). A file whose reading changed here is kept out
      // of the local extraction cache, and before the cache is saved every remaining entry's raw pre-resolution facts
      // are also checked with `factsMightNameLeftOut` so dotted/colon references that the scan itself dropped (such as
      // `Site.zzleftout.Type` or `crate::zzleftout::x`) never linger in `extraction-v1.json`.
      const rawReading = await analyzeSource(absoluteSourcePath, workspaceRoot, fileIndex, symbolIndex);
      const reading = withholdLeftOutPaths(rawReading, normalizedSourcePath, isLeftOut);
      if (reading !== rawReading) {
        extractionCache?.dropEntry(normalizedSourcePath);
      } else if (extractionCache) {
        fileContexts.set(normalizedSourcePath, modulePathContextOf(rawReading.symbols, normalizedSourcePath));
      }
      // A file its kind's reader found is none of the files it reads is unsupported, and nothing of the reading is drawn
      // or said. So is one of which the reader read less than half. One with a few lines unread keeps its kind, and says
      // which lines those are; from 2026-12-08 to January 1, 2027 it was unsupported as well.
      const mostlyUnread = reading.unreadLines !== undefined && mostLinesUnread(await readSourceText(absoluteSourcePath, fileIndex), reading.unreadLines);
      const archetype = resolveArchetype(normalizedSourcePath, normalizedConfig, binary, tests, reading.unsupported === true || mostlyUnread);
      const analysis: SourceAnalysisResult = reading.unsupported === true || binary ? { symbols: [], dependencies: [] } : reading;
      const fileBytes = cachedMeta ? cachedMeta.fileBytes : await reads.sizeOf?.(absoluteSourcePath);
      const noReader = reading.unsupported === true || noReaderHandles(normalizedSourcePath);
      const defaultAuthored = archetype === UNSUPPORTED_ARCHETYPE && noReader ? UNSUPPORTED_AUTHORED_BLOCK : DEFAULT_AUTHORED_BLOCK;

      const generated = composeGenerated({
        analysis,
        sourceRelativePath: normalizedSourcePath,
        symbolIndex,
        entryIndex,
        citedBy: citedByIndex.get(normalizedSourcePath) ?? [],
        config: normalizedConfig
      });

      // A file its reader read none of, every line that holds anything unread, is said so beside its lines.
      const unreadWhole = generated.unreadLines !== undefined && everyLineUnread(await readSourceText(absoluteSourcePath, fileIndex), generated.unreadLines);

      // No clock timestamp is written into the stored form so two scans of the same sources produce identical bytes.
      const file: StoredFile = {
        codePath: normalizedSourcePath,
        archetype,
        ...(fileBytes !== undefined ? { fileBytes } : {}),
        authored: defaultAuthored,
        ...generated,
        ...(unreadWhole ? { unreadWhole: true as const } : {})
      };

      await options.onFile?.(file);
      await collector.add(file);
      results.push({
        sourcePath: normalizedSourcePath,
        change: "mapped",
        archetype
      });
      written += 1;

      if (generated.unreadLines !== undefined) unreadLines.push({ sourcePath: normalizedSourcePath, lines: generated.unreadLines, ...(unreadWhole ? { whole: true as const } : {}) });
      // What the scan says its file left unlinked, counted a reason across files for the run's last lines.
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
      await collector.pass(normalizedSourcePath);
    } finally {
      processedTargets += 1;
      options.onProgress?.({ phase: "reading", done: processedTargets, total: totalTargets, currentFile: normalizedSourcePath });
    }
  }

  const finished = await collector.finish(
    options.onProgress ? (done, total) => options.onProgress?.({ phase: "writing", done, total }) : undefined
  );
  const storedFormBytes = finished.bytes;

  let cacheStats: ExtractionCacheStats | undefined;
  if (extractionCache) {
    cacheStats = extractionCache.stats();
    if (cacheStore && !options.dryRun) {
      if (includeSet.size === 0 && !options.changedOnly) {
        extractionCache.prune(new Set(keptPaths));
      }
      const serialized = extractionCache.serialize();
      const leftOutMemo = new Map<string, boolean>();
      const cachedIsLeftOut = (relativePath: string): boolean => {
        const known = leftOutMemo.get(relativePath);
        if (known !== undefined) return known;
        const result = isLeftOut(relativePath);
        leftOutMemo.set(relativePath, result);
        return result;
      };
      const isKept = (relativePath: string): boolean => fileIndex.has(relativePath);
      for (const [relativePath, entry] of Object.entries(serialized.entries)) {
        if (
          cachedIsLeftOut(relativePath)
          || (entry.facts && factsMightNameLeftOut(entry.facts, relativePath, cachedIsLeftOut, fileContexts.get(relativePath), isKept))
        ) {
          delete serialized.entries[relativePath];
        }
      }
      try {
        await cacheStore.save(serialized);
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
    leftOut,
    files: results,
    failed,
    readings,
    notices: [...notices].map(([reason, subjects]) => ({ reason, subjects })),
    unreadLines,
    storedFormBytes,
    ...(cacheStats !== undefined ? { cacheStats } : {})
  };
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
  const submodulesCache = new Map<string, ReadonlyMap<string, string> | null>();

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
      },
      ...(baseGit.submodules
        ? {
            submodules(workspaceRoot: string): ReadonlyMap<string, string> | null {
              if (!submodulesCache.has(workspaceRoot)) {
                submodulesCache.set(workspaceRoot, baseGit.submodules!(workspaceRoot));
              }
              return submodulesCache.get(workspaceRoot)!;
            }
          }
        : {})
    }
  };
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
  const { scanFile, configurationFile } = scanMarkers(config);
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
    if (relativeFolder !== "") {
      if (entries.files.includes(configurationFile)) {
        matches.push(`${relativeFolder}/${configurationFile}`);
      }
      if (entries.files.includes(STORED_FORM_FILENAME)) {
        const candidate = `${relativeFolder}/${STORED_FORM_FILENAME}`;
        if (candidate.endsWith(`/${scanFile}`)) {
          matches.push(candidate);
        }
      }
    }
    for (const folder of entries.folders) {
      if (folder === "node_modules" || folder === ".git") continue;
      const childRelative = relativeFolder === "" ? folder : `${relativeFolder}/${folder}`;
      if (childRelative === rootFolder || childRelative.startsWith(`${rootFolder}/`)) continue;
      if (decider?.folder(childRelative).prunable || prunedFolders?.has(childRelative)) continue;
      await visit(childRelative);
    }
  };

  if (!prunedFolders?.has("")) {
    await visit("");
  }
  if (matches.length === 0) return [];
  // What git ignores is never part of the map (the owner, 2026-10-19), so a scan or configuration there, as in
  // another agent's worktree, makes no scan; without git, every one counts.
  const ignored = decider ? null : (host.git?.ignored(workspaceRoot, matches) ?? null);
  const folders = new Set<string>();
  for (const relative of matches) {
    const isScanMarker = relative.endsWith(`/${scanFile}`);
    if (decider ? !decider.file(relative).kept : ignored?.has(relative)) {
      continue;
    }
    const folder = isScanMarker ? relative.slice(0, -scanFile.length).replace(/\/$/u, "") : path.posix.dirname(relative);
    if (folder !== "" && folder !== ".") {
      folders.add(folder);
    }
  }
  return [...folders].sort();
}

/** Composes the generated parts of a file's canonical scan facts from its source analysis and citing documents. */
function composeGenerated(params: {
  analysis: SourceAnalysisResult;
  sourceRelativePath: string;
  symbolIndex?: WorkspaceSymbolIndex;
  entryIndex: WorkspaceEntryIndex;
  /** The workspace-relative paths of the documents whose links name the file. */
  citedBy: readonly string[];
  config: LiveDocumentationConfig;
}): Pick<StoredFile, "entries" | "unreadLines" | "description" | "symbols" | "dependencies" | "leftUnlinked" | "citedBy" | "reExports"> {
  const headings = computePublicSymbolHeadingInfo(params.analysis.symbols);

  const entries = composeEntries({
    analysis: params.analysis,
    sourceRelativePath: params.sourceRelativePath,
    headings,
    declaredBy: params.entryIndex.get(params.sourceRelativePath) ?? [],
    config: params.config
  });

  const symbols = composeSymbolBlocks({
    headings,
    sourceRelativePath: params.sourceRelativePath,
    symbolIndex: params.symbolIndex,
    dependencies: params.analysis.dependencies
  });

  const dependencies = composeDependencies({
    analysis: params.analysis,
    headings,
    symbolIndex: params.symbolIndex
  });

  const reExports = composeReExports({
    reExports: params.analysis.reExportedSymbols ?? [],
    headings,
    symbolIndex: params.symbolIndex
  });

  const citedBy = composeCitedBy(params.citedBy);
  const description = composeDescription(params.analysis.description);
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
