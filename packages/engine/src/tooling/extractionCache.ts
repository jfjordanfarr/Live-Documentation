/**
 * Persistent per-file extracted-fact cache for Live Documentation (Path 1).
 *
 * @remarks
 * Caches pure per-file extracted syntax facts and source reading metadata keyed by tool identity, workspace-relative
 * path, `(rawSize, mtimeMs)`, and SHA-256 content hash, while cross-file resolution always runs fresh across the whole
 * current workspace on every scan. Works without Git (CI, TFS, local Git, browser hosts) and imports nothing from
 * Node.js so the browser scanning page bundles it with zero Node stand-ins.
 *
 * Fast `stat` hits skip reading file bytes only when `(size, mtimeMs)` match and `mtimeMs < loadedSavedAtMs - 2000`
 * (the 2-second racy-clean guard, matching Git's racy-git rule). Within that window, or whenever `mtimeMs` differs or
 * `host.stat` is absent, bytes are read through the run's shared `WorkspaceReads` and verified by SHA-256 content hash;
 * matching hashes still hit the parse cache and refresh `(rawSize, mtimeMs)`.
 *
 * @module
 */
import { sha256Hex } from "@live-documentation/stored-form";

import { markProcess, processMarkCount } from "../live-docs/processMark";
import type { SourceTextReading } from "./sourceText";
import type { FileHost, SourceReadingMeta, WorkspaceReads } from "./workspaceFiles";

export { sha256Hex };

/** Current schema version for serialized per-file extraction caches. */
export const EXTRACTION_CACHE_FORMAT_VERSION = 1 as const;

/**
 * Guard window (ms) for fast `stat` validation: a cached `mtimeMs` is trusted without reading bytes only when it is
 * strictly older than `loadedSavedAtMs - RACY_MTIME_WINDOW_MS`, catching rapid same-size edits made within coarse
 * filesystem timestamp resolution (Git's racy-git rule).
 */
export const RACY_MTIME_WINDOW_MS = 2000;

/** Cached source reading metadata and optional file-level description for one file. */
export interface CachedFileMeta {
  binary: boolean;
  fileBytes: number;
  encoding: SourceTextReading["encoding"];
  unreadReason?: string;
  description?: string;
  descriptionChecked?: boolean;
}

/** One extractor's cached per-file facts, together with whether parsing triggered `markProcess("deep")`. */
export interface CachedFactEntry {
  value: unknown;
  deep?: true;
}

/** Cached validation fingerprint, metadata, and extracted facts for one workspace-relative file. */
export interface CachedFileEntry {
  rawSize: number;
  mtimeMs?: number;
  contentHash: string;
  meta?: CachedFileMeta;
  facts?: Record<string, CachedFactEntry>;
}

/** On-disk / host-persisted JSON shape for the per-file extraction cache. */
export interface SerializedExtractionCache {
  formatVersion: typeof EXTRACTION_CACHE_FORMAT_VERSION;
  toolKey: string;
  savedAtMs: number;
  entries: Record<string, CachedFileEntry>;
}

/** Host persistence port for loading and saving the per-file extraction cache. */
export interface ExtractionCacheStore {
  /** Deterministic fingerprint of the engine/generator code and Unicode runtime that produced the cached facts. */
  readonly toolKey: string;
  /** Loads a previously saved cache, or `undefined` when absent, unreadable, or corrupt. */
  load(): Promise<SerializedExtractionCache | undefined>;
  /** Persists the updated cache (never called during `--dry-run` / `--check`). */
  save(cache: SerializedExtractionCache): Promise<void>;
  /** Optional host-accelerated SHA-256 hex digest over raw bytes (e.g. `node:crypto`); falls back to pure-TS {@link sha256Hex}. */
  hashBytes?: (bytes: Uint8Array) => string;
}

/** Cache validation and extraction hit/miss counters for one scan run. */
export interface ExtractionCacheStats {
  hits: number;
  misses: number;
  statHits: number;
  hashHits: number;
}

/** Lossless JSON pack/unpack codec for per-file facts holding non-JSON types such as `Map`, `Set`, or `WeakMap` side tables. */
export interface FactCodec<T> {
  pack(value: T): unknown;
  unpack(raw: unknown): T;
}

// ============================================================================
// Per-Run Extraction Cache
// ============================================================================

/** Options for constructing a {@link RunExtractionCache} for one scan run. */
export interface RunExtractionCacheOptions {
  toolKey: string;
  loaded?: SerializedExtractionCache;
  stat?: FileHost["stat"];
  reads: WorkspaceReads;
  /** Wall-clock timestamp (ms since epoch) captured at the start of this run, matching filesystem `mtimeMs`. */
  runStartedAtMs?: number;
}

interface ValidatedFile {
  hit: boolean;
  entry: CachedFileEntry;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidCachedEntry(value: unknown): value is CachedFileEntry {
  if (!isPlainRecord(value)) return false;
  if (typeof value.rawSize !== "number" || !Number.isFinite(value.rawSize) || value.rawSize < 0) return false;
  if (typeof value.contentHash !== "string" || value.contentHash.length === 0) return false;
  if (value.mtimeMs !== undefined && (typeof value.mtimeMs !== "number" || !Number.isFinite(value.mtimeMs))) return false;
  if (value.meta !== undefined) {
    if (!isPlainRecord(value.meta)) return false;
    if (typeof value.meta.binary !== "boolean" || typeof value.meta.fileBytes !== "number" || typeof value.meta.encoding !== "string") {
      return false;
    }
  }
  if (value.facts !== undefined && !isPlainRecord(value.facts)) return false;
  return true;
}

function cloneEntry(entry: CachedFileEntry): CachedFileEntry {
  const facts: Record<string, CachedFactEntry> = Object.create(null) as Record<string, CachedFactEntry>;
  if (entry.facts) {
    for (const [key, fact] of Object.entries(entry.facts)) {
      if (isPlainRecord(fact) && Object.prototype.hasOwnProperty.call(fact, "value")) {
        facts[key] = fact.deep === true ? { value: fact.value, deep: true } : { value: fact.value };
      }
    }
  }
  return {
    rawSize: entry.rawSize,
    ...(entry.mtimeMs !== undefined ? { mtimeMs: entry.mtimeMs } : {}),
    contentHash: entry.contentHash,
    ...(entry.meta !== undefined ? { meta: { ...entry.meta } } : {}),
    facts
  };
}

function metaFromReading(meta: SourceReadingMeta, previous?: CachedFileMeta): CachedFileMeta {
  return {
    binary: meta.binary,
    fileBytes: meta.fileBytes,
    encoding: meta.encoding,
    ...(meta.unreadReason !== undefined ? { unreadReason: meta.unreadReason } : {}),
    ...(previous?.descriptionChecked ? { descriptionChecked: true } : {}),
    ...(previous?.description !== undefined ? { description: previous.description } : {})
  };
}

/**
 * Per-run coordinator over a loaded {@link SerializedExtractionCache}.
 *
 * Validates each workspace-relative path at most once per run, memoizes unpacked extractor values in memory for the run,
 * replays `markProcess("deep")` on cache hits, never caches failed extractions, and serializes cleanly without
 * prototype-key collisions.
 */
export class RunExtractionCache {
  private readonly toolKey: string;
  private readonly statFn: FileHost["stat"];
  private readonly reads: WorkspaceReads;
  private readonly runStartedAtMs: number;
  private readonly loadedSavedAtMs: number;
  private readonly priorEntries = new Map<string, CachedFileEntry>();
  private readonly currentEntries = new Map<string, CachedFileEntry>();
  private readonly validated = new Map<string, Promise<ValidatedFile>>();
  private readonly statResults = new Map<string, Promise<{ size: number; mtimeMs: number } | undefined>>();
  private readonly runFacts = new Map<string, Promise<unknown>>();

  private hitCount = 0;
  private missCount = 0;
  private statHitCount = 0;
  private hashHitCount = 0;

  constructor(options: RunExtractionCacheOptions) {
    this.toolKey = options.toolKey;
    this.statFn = options.stat;
    this.reads = options.reads;
    this.runStartedAtMs = options.runStartedAtMs ?? Date.now();

    const loaded = options.loaded;
    if (
      isPlainRecord(loaded)
      && loaded.formatVersion === EXTRACTION_CACHE_FORMAT_VERSION
      && loaded.toolKey === options.toolKey
      && typeof loaded.savedAtMs === "number"
      && Number.isFinite(loaded.savedAtMs)
      && isPlainRecord(loaded.entries)
    ) {
      this.loadedSavedAtMs = loaded.savedAtMs;
      for (const [relativePath, rawEntry] of Object.entries(loaded.entries)) {
        if (isValidCachedEntry(rawEntry)) {
          const cloned = cloneEntry(rawEntry);
          this.priorEntries.set(relativePath, cloned);
          this.currentEntries.set(relativePath, cloneEntry(cloned));
        }
      }
    } else {
      this.loadedSavedAtMs = 0;
    }
  }

  /**
   * Validates a file once per run by fast `stat` (outside the 2-second racy-mtime window) or by SHA-256 content hash
   * read through the run's shared `WorkspaceReads`.
   */
  private validate(relativePath: string, absolutePath: string): Promise<ValidatedFile> {
    let pending = this.validated.get(relativePath);
    if (pending === undefined) {
      pending = this.validateOnce(relativePath, absolutePath);
      const tracked = pending;
      this.validated.set(relativePath, tracked);
      // Never retain failed validations so readers see the real error and retries behave consistently.
      tracked.then(undefined, () => {
        if (this.validated.get(relativePath) === tracked) {
          this.validated.delete(relativePath);
        }
      });
    }
    return pending;
  }

  private statOnce(absolutePath: string): Promise<{ size: number; mtimeMs: number } | undefined> {
    if (!this.statFn) return Promise.resolve(undefined);
    let pending = this.statResults.get(absolutePath);
    if (pending === undefined) {
      pending = this.statFn(absolutePath).catch(() => undefined);
      this.statResults.set(absolutePath, pending);
    }
    return pending;
  }

  private async validateOnce(relativePath: string, absolutePath: string): Promise<ValidatedFile> {
    const prior = this.priorEntries.get(relativePath);
    const st = await this.statOnce(absolutePath);

    // Fast path: `(rawSize, mtimeMs)` match and mtime lies strictly before the 2-second racy-clean guard.
    if (
      prior !== undefined
      && st !== undefined
      && st.size === prior.rawSize
      && prior.mtimeMs !== undefined
      && st.mtimeMs === prior.mtimeMs
      && st.mtimeMs < this.loadedSavedAtMs - RACY_MTIME_WINDOW_MS
    ) {
      this.statHitCount += 1;
      const entry = this.currentEntries.get(relativePath) ?? cloneEntry(prior);
      this.currentEntries.set(relativePath, entry);
      return { hit: true, entry };
    }

    // Content-hash verification path (racy-mtime window, changed mtime/size, missing stat, or cache miss).
    if (!this.reads.readingMetaOf) {
      throw new Error("RunExtractionCache requires WorkspaceReads.readingMetaOf.");
    }
    const meta = await this.reads.readingMetaOf(absolutePath);
    if (meta.contentHash === undefined) {
      throw new Error("RunExtractionCache requires WorkspaceReads configured with hashBytes.");
    }
    // Only keep `mtimeMs` when the stat size matches the bytes actually read, guarding against mid-scan edits.
    const safeMtimeMs = st !== undefined && st.size === meta.rawSize ? st.mtimeMs : undefined;

    if (prior !== undefined && meta.rawSize === prior.rawSize && meta.contentHash === prior.contentHash) {
      this.hashHitCount += 1;
      const entry = cloneEntry(prior);
      entry.rawSize = meta.rawSize;
      if (safeMtimeMs !== undefined) entry.mtimeMs = safeMtimeMs;
      else delete entry.mtimeMs;
      entry.meta = metaFromReading(meta, prior.meta);
      this.currentEntries.set(relativePath, entry);
      return { hit: true, entry };
    }

    // Content changed or file was not previously cached.
    const freshEntry: CachedFileEntry = {
      rawSize: meta.rawSize,
      ...(safeMtimeMs !== undefined ? { mtimeMs: safeMtimeMs } : {}),
      contentHash: meta.contentHash,
      meta: metaFromReading(meta),
      facts: Object.create(null) as Record<string, CachedFactEntry>
    };
    this.currentEntries.set(relativePath, freshEntry);
    return { hit: false, entry: freshEntry };
  }

  /**
   * Returns validated cached reading metadata for `relativePath` (skipping file reads on fast stat hits).
   * When `maxUnreadRawBytes` is supplied and the file is not a fast stat hit and exceeds the byte limit, returns
   * `undefined` without reading the file so huge non-reader binary assets are never read into memory.
   */
  async getMeta(
    relativePath: string,
    absolutePath: string,
    options?: { maxUnreadRawBytes?: number }
  ): Promise<CachedFileMeta | undefined> {
    if (options?.maxUnreadRawBytes !== undefined && !this.validated.has(relativePath) && this.statFn) {
      const prior = this.priorEntries.get(relativePath);
      const st = await this.statOnce(absolutePath);
      if (st === undefined) {
        return undefined;
      }
      const fastHit =
        prior !== undefined
        && st.size === prior.rawSize
        && prior.mtimeMs !== undefined
        && st.mtimeMs === prior.mtimeMs
        && st.mtimeMs < this.loadedSavedAtMs - RACY_MTIME_WINDOW_MS;
      if (!fastHit && st.size > options.maxUnreadRawBytes) {
        return undefined;
      }
    }
    const result = await this.validate(relativePath, absolutePath);
    return result.entry.meta;
  }

  /** Records or updates cached reading metadata for `relativePath`. */
  async setMeta(relativePath: string, absolutePath: string, meta: CachedFileMeta): Promise<void> {
    const { entry } = await this.validate(relativePath, absolutePath);
    entry.meta = {
      ...(entry.meta ?? {}),
      ...meta
    };
  }

  /** Records the extracted file-level description (or its checked absence) so warm runs skip re-reading for `fileDescription`. */
  async setDescription(relativePath: string, absolutePath: string, description: string | undefined): Promise<void> {
    const { entry } = await this.validate(relativePath, absolutePath);
    if (!entry.meta) return;
    entry.meta.descriptionChecked = true;
    if (description !== undefined) {
      entry.meta.description = description;
    } else {
      delete entry.meta.description;
    }
  }

  /**
   * Returns per-file extracted facts for `(relativePath, extractorId)` from the run cache or validated persistent
   * cache, or invokes `extract()` on miss and stores the packed result (preserving `markProcess("deep")`).
   * Never caches if `extract()` throws.
   */
  getOrExtract<T>(
    relativePath: string,
    absolutePath: string,
    extractorId: string,
    extract: () => Promise<T>,
    codec?: FactCodec<T>
  ): Promise<T> {
    const runKey = `${relativePath}\u0000${extractorId}`;
    const inRun = this.runFacts.get(runKey);
    if (inRun !== undefined) {
      return inRun as Promise<T>;
    }

    const pending = (async (): Promise<T> => {
      const { hit, entry } = await this.validate(relativePath, absolutePath);
      if (hit && entry.facts && Object.prototype.hasOwnProperty.call(entry.facts, extractorId)) {
        const stored = entry.facts[extractorId];
        if (stored !== undefined) {
          try {
            const unpacked = codec ? codec.unpack(stored.value) : (stored.value as T);
            if (stored.deep === true) {
              markProcess("deep");
            }
            this.hitCount += 1;
            return unpacked;
          } catch {
            // Corrupt cached value for this extractor: fall through and re-extract cleanly.
          }
        }
      }

      this.missCount += 1;
      const deepBefore = processMarkCount("deep");
      const value = await extract();
      const triggeredDeep = processMarkCount("deep") > deepBefore;
      const packed = codec ? codec.pack(value) : value;
      if (!entry.facts) {
        entry.facts = Object.create(null) as Record<string, CachedFactEntry>;
      }
      entry.facts[extractorId] = triggeredDeep ? { value: packed, deep: true } : { value: packed };
      return value;
    })();

    this.runFacts.set(runKey, pending);
    pending.then(undefined, () => {
      if (this.runFacts.get(runKey) === pending) {
        this.runFacts.delete(runKey);
      }
    });
    return pending;
  }

  /** Removes one file's cached entry so its raw pre-resolution facts are not persisted (e.g. when left-out paths were withheld). */
  dropEntry(relativePath: string): void {
    this.currentEntries.delete(relativePath);
  }

  /** Removes entries whose workspace-relative paths are no longer in the scanned workspace (call only on full non-partial runs). */
  prune(keptRelativePaths: ReadonlySet<string>): void {
    for (const key of this.currentEntries.keys()) {
      if (!keptRelativePaths.has(key)) {
        this.currentEntries.delete(key);
      }
    }
  }

  /** Serializes the cache into a deterministic, prototype-safe JSON-ready object. */
  serialize(): SerializedExtractionCache {
    const entries: Record<string, CachedFileEntry> = Object.create(null) as Record<string, CachedFileEntry>;
    const sortedKeys = Array.from(this.currentEntries.keys()).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    for (const key of sortedKeys) {
      const entry = this.currentEntries.get(key)!;
      const cleanFacts: Record<string, CachedFactEntry> = Object.create(null) as Record<string, CachedFactEntry>;
      let hasFacts = false;
      if (entry.facts) {
        const factKeys = Object.keys(entry.facts).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
        for (const factKey of factKeys) {
          cleanFacts[factKey] = entry.facts[factKey];
          hasFacts = true;
        }
      }
      entries[key] = {
        rawSize: entry.rawSize,
        ...(entry.mtimeMs !== undefined ? { mtimeMs: entry.mtimeMs } : {}),
        contentHash: entry.contentHash,
        ...(entry.meta !== undefined ? { meta: entry.meta } : {}),
        ...(hasFacts ? { facts: cleanFacts } : {})
      };
    }
    return {
      formatVersion: EXTRACTION_CACHE_FORMAT_VERSION,
      toolKey: this.toolKey,
      savedAtMs: this.runStartedAtMs,
      entries
    };
  }

  /** Returns cache hit/miss and validation counters for this run. */
  stats(): ExtractionCacheStats {
    return {
      hits: this.hitCount,
      misses: this.missCount,
      statHits: this.statHitCount,
      hashHits: this.hashHitCount
    };
  }
}
