/**
 * Append-only chunked binary stored form for repository history (`history.fpk`).
 *
 * @remarks
 * A single derived companion file carrying all three history rungs — file-level
 * shape (`SHAPE_CHUNK`), symbol rows & links (`ROWS_CHUNK`), and per-directory
 * prose (`WORDS_PART`) — behind one lazy random-access {@link ByteRangeSource}
 * seam (`File.slice`, single-file HTML O(1) base64 slicing, HTTP `Range` with
 * `200` fallback, and Node `pread`).
 *
 * Imports only `./framing.ts` (zero external dependencies, zero Node builtins,
 * zero browser globals) and applies the same untrusted-byte bounds and
 * refusals as `docs/architecture/stored-form.md`: 45-byte SHA-256 + raw-deflate
 * frames, streaming exact-length inflation bounds, canonical LEB128 varints,
 * strict UTF-8 and path checks, non-overlapping frame verification, and strict
 * refusal of reserved mark bits.
 *
 * @module
 */

import {
  checkAnchor,
  checkCount,
  checkFolder,
  checkPath,
  checkSize,
  checkText,
  comparePaths,
  concat,
  decodeText,
  deflate,
  encoder,
  equalBytes,
  FRAME_HEADER,
  hex,
  In,
  inflateExact,
  inflationBound,
  MAX_RATIO,
  MAX_SECTION,
  Out,
  RATIO_SLACK,
  Refusal,
  refuse,
  settle,
  sha256,
  u32At,
  u64At,
  type Result
} from "./framing.ts";

// ============================================================================
// Constants & binary header/footer layout
// ============================================================================

/**
 * First eight bytes of every `history.fpk` file (`\x89HPK\r\n\x1a\n`), shaped
 * as PNG's signature so high-bit stripping or newline conversion fails at byte 0.
 */
export const HISTORY_SIGNATURE = new Uint8Array([0x89, 0x48, 0x50, 0x4b, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Signature of `scan.fpk` (`\x89FPK\r\n\x1a\n`), used only to give a clear refusal on wrong-file drops. */
const SCAN_SIGNATURE = new Uint8Array([0x89, 0x46, 0x50, 0x4b, 0x0d, 0x0a, 0x1a, 0x0a]);

/** First eight bytes of the fixed 56-byte footer at the end of `history.fpk` (`\x89HEN\r\n\x1a\n`). */
export const HISTORY_FOOTER_SIGNATURE = new Uint8Array([0x89, 0x48, 0x45, 0x4e, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * Current binary layout version; a reader refuses any other. Version 4 (2026-12-16) lets a row of a `ROWS_CHUNK` keep
 * what holds its symbol and the symbol's reduced parameter types, behind two more bits of the symbol's mark.
 */
export const HISTORY_PACK_VERSION = 4;

/** Fixed leading header length: 8-byte signature + 4-byte little-endian version. */
export const HISTORY_HEADER_BYTES = 12;

/** Fixed trailing footer length: 8-byte signature + u32 version + u64 indexOffset + u32 indexFrameBytes + 32-byte indexSha256. */
export const HISTORY_FOOTER_BYTES = 8 + 4 + 8 + 4 + 32;

/** Default number of steps per `SHAPE_CHUNK` / `ROWS_CHUNK` keyframe span. */
export const HISTORY_CHUNK_STEPS = 256;

/** Upper bound on steps covered by a single chunk, preventing quadratic replay CPU DoS from untrusted packs. */
export const MAX_HISTORY_CHUNK_STEPS = 1024;

const FRAME_HEAD = 1;
const FRAME_PATHS = 2;
const FRAME_SHAPE_CHUNK = 3;
const FRAME_ROWS_CHUNK = 4;
const FRAME_WORDS_PART = 5;
const FRAME_INDEX = 6;

const FLAG_RAW = 0;
const FLAG_DEFLATE_RAW = 1;

// The reader refuses bits outside these masks.
const FILE_MARK_ENTRY = 1 << 0;
const FILE_MARK_BYTES = 1 << 1;
const FILE_MARK_KNOWN = FILE_MARK_ENTRY | FILE_MARK_BYTES;

const SOURCE_FLAG_SHALLOW = 1 << 0;
const SOURCE_FLAG_AUTHORS = 1 << 1;
const SOURCE_FLAG_KNOWN = SOURCE_FLAG_SHALLOW | SOURCE_FLAG_AUTHORS;

const FILE_ROWS_AUTHORED_MASK = 0b11;
const FILE_ROWS_AUTHORED_NONE = 0;
const FILE_ROWS_AUTHORED_UNREAD = 1;
const FILE_ROWS_AUTHORED_TEXT = 2;
const FILE_ROWS_HAS_SYMBOLS = 1 << 2;
const FILE_ROWS_HAS_DEPS = 1 << 3;
const FILE_ROWS_HAS_ENTRIES = 1 << 4;
const FILE_ROWS_HAS_REEXPORTS = 1 << 5;
const FILE_ROWS_HAS_CITED_BY = 1 << 6;
const FILE_ROWS_MARK_KNOWN =
  FILE_ROWS_AUTHORED_MASK |
  FILE_ROWS_HAS_SYMBOLS |
  FILE_ROWS_HAS_DEPS |
  FILE_ROWS_HAS_ENTRIES |
  FILE_ROWS_HAS_REEXPORTS |
  FILE_ROWS_HAS_CITED_BY;

const SYMBOL_MARK_TEXT = 1 << 0;
const SYMBOL_MARK_FLAGS = 1 << 1;
const SYMBOL_MARK_REFS = 1 << 2;
/** The symbol's owner follows its flags, as a name id (layout version 4). */
const SYMBOL_MARK_OWNER = 1 << 3;
/** The symbol's reduced parameter types follow its owner, as a name id (layout version 4). */
const SYMBOL_MARK_PARAMETERS = 1 << 4;
const SYMBOL_MARK_KNOWN = SYMBOL_MARK_TEXT | SYMBOL_MARK_FLAGS | SYMBOL_MARK_REFS | SYMBOL_MARK_OWNER | SYMBOL_MARK_PARAMETERS;

const REF_MARK_PARAM = 1 << 0;
const REF_MARK_ARRAY = 1 << 1;
const REF_MARK_PROMISE = 1 << 2;
const REF_MARK_TO = 1 << 3;
const REF_MARK_TO_SYMBOL = 1 << 4;
const REF_MARK_KNOWN = REF_MARK_PARAM | REF_MARK_ARRAY | REF_MARK_PROMISE | REF_MARK_TO | REF_MARK_TO_SYMBOL;

const DEP_MARK_REEXPORT = 1 << 0;
const DEP_MARK_TYPE_ONLY = 1 << 1;
const DEP_MARK_BASIS = 1 << 2;
const DEP_MARK_TO = 1 << 3;
const DEP_MARK_TO_SYMBOL = 1 << 4;
const DEP_MARK_SYMBOLS = 1 << 5;
const DEP_MARK_FROM = 1 << 6;
const DEP_MARK_KNOWN =
  DEP_MARK_REEXPORT | DEP_MARK_TYPE_ONLY | DEP_MARK_BASIS | DEP_MARK_TO | DEP_MARK_TO_SYMBOL | DEP_MARK_SYMBOLS | DEP_MARK_FROM;

const ENTRY_MARK_SYMBOL = 1 << 0;
const ENTRY_MARK_COMMAND = 1 << 1;
const ENTRY_MARK_DECLARER = 1 << 2;
const ENTRY_MARK_KNOWN = ENTRY_MARK_SYMBOL | ENTRY_MARK_COMMAND | ENTRY_MARK_DECLARER;

const REEXPORT_MARK_SLUG = 1 << 0;
const REEXPORT_MARK_FROM = 1 << 1;
const REEXPORT_MARK_FROM_LABEL = 1 << 2;
const REEXPORT_MARK_FLAGS = 1 << 3;
const REEXPORT_MARK_KNOWN = REEXPORT_MARK_SLUG | REEXPORT_MARK_FROM | REEXPORT_MARK_FROM_LABEL | REEXPORT_MARK_FLAGS;

const EDGE_SEPARATOR = "\u0000";

const SAMPLING_RULES = ["every-commit", "every-nth", "daily", "weekly", "tags", "monthly"] as const;
const REFERENCE_ROLES = ["returns", "parameter", "extends", "implements", "constraint"] as const;
const EDGE_BASES = ["contract", "configuration"] as const;

// ============================================================================
// Public model types (structurally compatible with engine history types)
// ============================================================================

/** Mainline sampling rule recorded in a history pack header. */
export type PackSamplingRule = (typeof SAMPLING_RULES)[number];
/** Type-reference role recorded on a symbol row. */
export type PackReferenceRole = (typeof REFERENCE_ROLES)[number];
/** Cross-system dependency basis recorded on a dependency row. */
export type PackEdgeBasis = (typeof EDGE_BASES)[number];

/** One sampled commit in the history timeline. */
export interface HistoryCommitInfo {
  id: string;
  parents: string[];
  date: string;
  author?: string;
  subject: string;
}

/** Sampling specification applied to mainline history. */
export interface HistorySampling {
  rule: PackSamplingRule;
  n?: number;
  since?: string;
}

/** Version-control provenance of a history pack. */
export interface HistorySourceInfo {
  system: "git";
  root: string;
  branch: string;
  head: string;
  shallow: boolean;
  knowledgeBegins: string;
  sampling: HistorySampling;
  authors: boolean;
}

/** Export window applied when slicing a history pack. */
export type HistoryWindowInfo = { rule: "since"; since: string } | { rule: "last"; count: number };

/** Identity of the generator build that produced commit summaries. */
export interface HistoryGeneratorIdentity {
  version: string;
  code: string | null;
  commit: string | null;
  modified: string | null;
  unicode?: string | null;
}

/** Lens (generator + normalized configuration) applied across all sampled commits. */
export interface HistoryLensInfo {
  key: string;
  generator: HistoryGeneratorIdentity;
  configuration: Record<string, unknown>;
  ignoresCase?: true;
  keepWorkers?: true;
}

/** Compact header metadata describing a history pack without its body. */
export interface HistoryPackHead {
  version: typeof HISTORY_PACK_VERSION;
  lens: HistoryLensInfo;
  source: HistorySourceInfo;
  window?: HistoryWindowInfo;
  commits: number;
  first: HistoryCommitInfo;
  last: HistoryCommitInfo;
}

/** Per-file shape facts stored in a historical snapshot. */
export interface PackFileShape {
  archetype: string;
  symbols: number;
  entry: boolean;
  fileBytes?: number;
}

/** File-level graph shape at a single historical step. */
export interface PackShape {
  files: Map<string, PackFileShape>;
  edges: Map<string, number>;
  docLinks: Set<string>;
}

/** Shape delta applied between step `k - 1` and step `k`. */
export interface PackShapeChange {
  born: Array<[path: string, file: PackFileShape]>;
  dead: string[];
  renamed: Array<[from: string, to: string]>;
  resized: Array<[path: string, symbols: number]>;
  rekinded: Array<[path: string, archetype: string]>;
  entries: Array<[path: string, entry: boolean]>;
  bytesChanged: Array<[path: string, fileBytes: number | null]>;
  edgesAdded: Array<[from: string, to: string, count: number]>;
  edgesRemoved: Array<[from: string, to: string]>;
  edgesChanged: Array<[from: string, to: string, count: number]>;
  docLinksAdded: Array<[from: string, doc: string]>;
  docLinksRemoved: Array<[from: string, doc: string]>;
  directoriesRenamed: Array<[from: string, to: string]>;
  /** Surviving mapped files reported modified in place by version control (excluding newly born and renamed files). */
  modified: string[];
}

/** One resolved or unresolved type reference on a symbol row. */
export interface PackRowReference {
  role: PackReferenceRole;
  parameter?: string;
  type: string;
  array?: true;
  promise?: true;
  to?: string;
  toSymbol?: string;
}

/** One public symbol row recorded for a file at a historical step. */
export interface PackRowSymbol {
  name: string;
  slug: string;
  kind: string;
  flags: string[];
  /**
   * What holds the symbol inside its file, and its reduced parameter types: what a scan's row keeps for a symbol that
   * shares its name (`StoredSymbol.owner`, `StoredSymbol.reducedParameters`). Never empty: none is said by absence.
   */
  owner?: string;
  reducedParameters?: string;
  references: PackRowReference[];
  text?: number;
}

/** One dependency row recorded for a file at a historical step. */
export interface PackDependencyRow {
  label: string;
  kind: "import" | "re-export";
  typeOnly?: true;
  basis?: PackEdgeBasis;
  /** Slug in the containing file, independent of whether the target is in the scan. */
  from?: string;
  symbols?: string[];
  to?: string;
  toSymbol?: string;
}

/** One entry-point declaration recorded for a file at a historical step. */
export interface PackEntryRow {
  reason: string;
  symbol?: string;
  command?: string;
  declarer?: string;
}

/** One re-exported symbol anchor recorded for a file at a historical step. */
export interface PackReExportRow {
  name: string;
  slug?: string;
  from?: string;
  fromLabel?: string;
  flags?: string[];
}

/** Authored prose reference for a file at a historical step: text id, `"unread"`, or `"none"`. */
export type PackAuthoredWords = number | "unread" | "none";

/** Complete symbol/dependency/entry/prose row state of one file at a historical step. */
export interface PackFileRows {
  entries: PackEntryRow[];
  symbols: PackRowSymbol[];
  dependencies: PackDependencyRow[];
  reExports: PackReExportRow[];
  citedBy: string[];
  authored: PackAuthoredWords;
}

/** Map of canonical file paths to their historical row state. */
export type PackRows = Map<string, PackFileRows>;

/** Row-level delta applied after a step's {@link PackShapeChange}. */
export interface PackRowsChange {
  symbolsGone: Array<[path: string, slug: string]>;
  symbolsChanged: Array<[path: string, slug: string, symbol: PackRowSymbol]>;
  symbolsBorn: Array<[path: string, index: number, symbol: PackRowSymbol]>;
  symbolsOrdered: Array<[path: string, slugs: string[]]>;
  entryLines: Array<[path: string, entries: PackEntryRow[]]>;
  dependencyLines: Array<[path: string, removed: number[], added: Array<[index: number, line: PackDependencyRow]>]>;
  reExports: Array<[path: string, reExports: PackReExportRow[]]>;
  citedBy: Array<[path: string, citedBy: string[]]>;
  authored: Array<[path: string, authored: PackAuthoredWords]>;
}

/** Prose texts grouped under one directory for a `WORDS_PART` frame. */
export interface PackWordsDirectory {
  directory: string;
  entries: Array<[id: number, text: string]>;
}

/** One historical step's commit metadata, shape delta, and rows delta. */
export interface HistoryPackStepInput {
  commit: HistoryCommitInfo;
  shapeDelta: PackShapeChange;
  rowsDelta: PackRowsChange;
}

/** Complete input handed to {@link writeHistoryPack}. */
export interface HistoryPackInput {
  lens: HistoryLensInfo;
  source: HistorySourceInfo;
  window?: HistoryWindowInfo;
  base: {
    commit: HistoryCommitInfo;
    shape: PackShape;
    rows: PackRows;
  };
  steps: readonly HistoryPackStepInput[];
  words: readonly PackWordsDirectory[];
}

/** Incremental tail input handed to {@link appendHistoryPack}. */
export interface HistoryPackAppendInput {
  lens: HistoryLensInfo;
  source: HistorySourceInfo;
  window?: HistoryWindowInfo;
  /** New commits and deltas starting at `existing.commits.length` (`prevLast + 1 .. newLast`). */
  steps: readonly HistoryPackStepInput[];
  /** Directories whose prose table changed or was added; untouched directories stay at their existing offsets. */
  modifiedWords: readonly PackWordsDirectory[];
}

/** Byte location, lengths, compression flags, and SHA-256 of one frame inside `history.fpk`. */
export interface HistoryPackFrameDescriptor {
  offset: number;
  storedLength: number;
  rawLength: number;
  flags: number;
  sha256: Uint8Array;
}

/** Step span and frame descriptor of one `SHAPE_CHUNK` or `ROWS_CHUNK`. */
export interface HistoryPackChunkDescriptor {
  startStep: number;
  endStep: number;
  frame: HistoryPackFrameDescriptor;
}

/** Directory path, text count, and frame descriptor of one `WORDS_PART`. */
export interface HistoryPackWordsDescriptor {
  directory: string;
  textCount: number;
  frame: HistoryPackFrameDescriptor;
}

/** Decoded 56-byte trailing footer locating and authenticating the active `INDEX` frame. */
export interface HistoryPackFooter {
  version: number;
  indexOffset: number;
  indexFrameBytes: number;
  indexSha256: Uint8Array;
}

/** Active frame directory decoded from the `INDEX` frame. */
export interface HistoryPackIndex {
  head: HistoryPackFrameDescriptor;
  paths: HistoryPackFrameDescriptor[];
  shapeChunks: HistoryPackChunkDescriptor[];
  rowsChunks: HistoryPackChunkDescriptor[];
  wordsParts: HistoryPackWordsDescriptor[];
}

/** Decoded `SHAPE_CHUNK`: keyframe at `startStep` plus deltas for `max(1, startStep)..endStep`. */
export interface DecodedShapeChunk {
  startStep: number;
  endStep: number;
  keyframe: PackShape;
  /** Deltas for steps `max(1, startStep) .. endStep`. */
  deltas: PackShapeChange[];
}

/** Decoded `ROWS_CHUNK`: keyframe at `startStep` plus deltas for `max(1, startStep)..endStep`. */
export interface DecodedRowsChunk {
  startStep: number;
  endStep: number;
  keyframe: PackRows;
  /** Deltas for steps `max(1, startStep) .. endStep`. */
  deltas: PackRowsChange[];
}

/** Unified random-access byte source shared across `File.slice`, HTML base64 slicing, HTTP `Range`, and Node `pread`. */
export interface ByteRangeSource {
  /** Total byte length of the underlying `history.fpk` artifact. */
  size(): Promise<number>;
  /** Reads exactly `length` bytes starting at `offset` (`0 <= offset`, `offset + length <= size`). */
  read(offset: number, length: number): Promise<Uint8Array>;
}

/** Lazy random-access reader over a verified `history.fpk`. */
export interface HistoryPackReader {
  readonly head: HistoryPackHead;
  readonly commits: readonly HistoryCommitInfo[];
  readonly paths: readonly string[];
  readonly archetypes: readonly string[];
  readonly index: HistoryPackIndex;
  readonly footer: HistoryPackFooter;
  readonly fileBytesSize: number;
  readonly wordsDirectories: readonly string[];
  readonly stepCount: number;
  /** Chunk index owning `step` (`0 <= step <= stepCount`). */
  chunkIndexOf(step: number): number;
  /** Whether the `SHAPE_CHUNK` owning `step` is already decoded in memory. */
  hasShapeChunkFor(step: number): boolean;
  /** Loads and caches the `SHAPE_CHUNK` at `chunkIndex`. */
  shapeChunk(chunkIndex: number): Promise<DecodedShapeChunk>;
  /** Loads and caches the `ROWS_CHUNK` at `chunkIndex`. */
  rowsChunk(chunkIndex: number): Promise<DecodedRowsChunk>;
  /** Loads and caches the `WORDS_PART` for `directory` (empty map if directory has no stored prose). */
  wordsForDirectory(directory: string): Promise<ReadonlyMap<number, string>>;
  /** Ensures the `SHAPE_CHUNK` owning `step` is loaded and cached. */
  ensureShapeChunk(step: number): Promise<void>;
  /** Ensures every `SHAPE_CHUNK` is loaded (still reads zero `ROWS_CHUNK` or `WORDS_PART` frames). */
  ensureAllShapeChunks(): Promise<void>;
  /** Replays and returns the shape at `step` (`0..stepCount`), loading at most one `SHAPE_CHUNK`. */
  shapeAt(step: number): Promise<PackShape>;
  /** Returns the `PackShapeChange` for `step` (`0` returns an empty change), loading at most one `SHAPE_CHUNK`. */
  changeAt(step: number): Promise<PackShapeChange>;
  /** Replays and returns the symbol rows at `step` (`0..stepCount`), loading at most one `SHAPE_CHUNK` + one `ROWS_CHUNK`. */
  rowsAt(step: number): Promise<PackRows>;
  /** Synchronous shape change lookup when `hasShapeChunkFor(step)` is true; throws if chunk not loaded. */
  loadedChangeAt(step: number): PackShapeChange;
  /** Synchronous shape replay when `hasShapeChunkFor(step)` is true; throws if chunk not loaded. */
  loadedShapeAt(step: number): PackShape;
  /** Counts of frames read from the backing source (useful for tests & telemetry). */
  stats(): { rangeReads: number; bytesRead: number; inflatedBytes: number; shapeChunksLoaded: number; rowsChunksLoaded: number; wordsPartsLoaded: number };
}

// ============================================================================
// Built-in zero-Node ByteRangeSource adapters
// ============================================================================

function rejectError(error: unknown): Promise<never> {
  return Promise.reject(error instanceof Error ? error : new Error(String(error)));
}

/** ByteRangeSource backed by an in-memory `Uint8Array`. */
export function memoryByteRangeSource(bytes: Uint8Array): ByteRangeSource {
  return {
    size() {
      return Promise.resolve(bytes.byteLength);
    },
    read(offset: number, length: number) {
      try {
        checkRangeArgs(offset, length, bytes.byteLength);
        return Promise.resolve(bytes.subarray(offset, offset + length));
      } catch (error) {
        return rejectError(error);
      }
    }
  };
}

/** ByteRangeSource backed by a browser `Blob` or `File` via `File.slice` (works on `file://` with zero web server). */
export function blobByteRangeSource(blob: Pick<Blob, "size" | "slice">): ByteRangeSource {
  return {
    size() {
      return Promise.resolve(blob.size);
    },
    async read(offset: number, length: number) {
      checkRangeArgs(offset, length, blob.size);
      if (length === 0) return new Uint8Array(0);
      const buffer = await blob.slice(offset, offset + length).arrayBuffer();
      const out = new Uint8Array(buffer);
      if (out.byteLength !== length) refuse(`expected ${length} bytes from file slice at ${offset}, got ${out.byteLength}`);
      return out;
    }
  };
}

// Strict RFC 4648 base64 decode lookup table (0..63 valid, 0xff invalid).
const B64_LUT = new Uint8Array(128).fill(0xff);
for (let i = 0; i < 26; i += 1) B64_LUT[65 + i] = i; // A-Z
for (let i = 0; i < 26; i += 1) B64_LUT[97 + i] = 26 + i; // a-z
for (let i = 0; i < 10; i += 1) B64_LUT[48 + i] = 52 + i; // 0-9
B64_LUT[43] = 62; // +
B64_LUT[47] = 63; // /

function decodeBase64Group(text: string, at: number, isFinal: boolean): [number, number, number, number] {
  const c0 = text.charCodeAt(at);
  const c1 = text.charCodeAt(at + 1);
  const c2 = text.charCodeAt(at + 2);
  const c3 = text.charCodeAt(at + 3);
  const v0 = c0 < 128 ? B64_LUT[c0] : 0xff;
  const v1 = c1 < 128 ? B64_LUT[c1] : 0xff;
  if (v0 === 0xff || v1 === 0xff) refuse("embedded history is not valid base64");
  if (c2 === 61) {
    if (!isFinal || c3 !== 61) refuse("embedded history holds invalid base64 padding");
    if ((v1 & 0x0f) !== 0) refuse("embedded history holds non-canonical base64 padding bits");
    return [(v0 << 2) | (v1 >> 4), 0, 0, 1];
  }
  const v2 = c2 < 128 ? B64_LUT[c2] : 0xff;
  if (v2 === 0xff) refuse("embedded history is not valid base64");
  if (c3 === 61) {
    if (!isFinal) refuse("embedded history holds invalid base64 padding");
    if ((v2 & 0x03) !== 0) refuse("embedded history holds non-canonical base64 padding bits");
    return [(v0 << 2) | (v1 >> 4), ((v1 & 0x0f) << 4) | (v2 >> 2), 0, 2];
  }
  const v3 = c3 < 128 ? B64_LUT[c3] : 0xff;
  if (v3 === 0xff) refuse("embedded history is not valid base64");
  return [(v0 << 2) | (v1 >> 4), ((v1 & 0x0f) << 4) | (v2 >> 2), ((v2 & 0x03) << 6) | v3, 3];
}

/**
 * O(1) lazy `ByteRangeSource` over a base64-encoded `<script id="live-docs-history" type="application/octet-stream">`
 * block: decodes only the 3-byte-aligned slice covering `[offset, offset + length)` without decoding the full buffer.
 */
export function base64ByteRangeSource(raw: string): ByteRangeSource {
  let prepared: { clean: string; byteLength: number } | null = null;
  const ensure = (): { clean: string; byteLength: number } => {
    if (prepared) return prepared;
    if (typeof raw !== "string") refuse("embedded history is not text");
    // Fast path: strip only ASCII horizontal/newline whitespace (rejecting NBSP, BOM, \v, \f as invalid base64).
    const trimmed = raw.replace(/^[\t\n\r ]+|[\t\n\r ]+$/gu, "");
    const clean = /[\t\n\r ]/u.test(trimmed) ? trimmed.replace(/[\t\n\r ]+/gu, "") : trimmed;
    if (clean.length === 0) {
      prepared = { clean: "", byteLength: 0 };
      return prepared;
    }
    if (clean.length % 4 !== 0) refuse("embedded history is not valid base64");
    const lastGroupAt = clean.length - 4;
    const [, , , finalBytes] = decodeBase64Group(clean, lastGroupAt, true);
    const byteLength = (clean.length / 4 - 1) * 3 + finalBytes;
    prepared = { clean, byteLength };
    return prepared;
  };
  return {
    size() {
      try {
        return Promise.resolve(ensure().byteLength);
      } catch (error) {
        return rejectError(error);
      }
    },
    read(offset: number, length: number) {
      try {
        const { clean, byteLength } = ensure();
        checkRangeArgs(offset, length, byteLength);
        if (length === 0) return Promise.resolve(new Uint8Array(0));
        const end = offset + length;
        const startGroup = Math.floor(offset / 3);
        const endGroup = Math.ceil(end / 3);
        const totalGroups = clean.length / 4;
        const decoded = new Uint8Array((endGroup - startGroup) * 3);
        let outAt = 0;
        for (let g = startGroup; g < endGroup; g += 1) {
          const [b0, b1, b2, count] = decodeBase64Group(clean, g * 4, g === totalGroups - 1);
          decoded[outAt++] = b0;
          if (count >= 2) decoded[outAt++] = b1;
          if (count >= 3) decoded[outAt++] = b2;
        }
        const localStart = offset - startGroup * 3;
        if (localStart + length > outAt) refuse("embedded history base64 range ends early");
        return Promise.resolve(decoded.subarray(localStart, localStart + length));
      } catch (error) {
        return rejectError(error);
      }
    }
  };
}

function checkRangeArgs(offset: number, length: number, totalSize: number): void {
  if (!Number.isSafeInteger(offset) || offset < 0) refuse(`invalid byte offset ${offset}`);
  if (!Number.isSafeInteger(length) || length < 0) refuse(`invalid byte length ${length}`);
  if (offset + length > totalSize) refuse(`byte range [${offset}, ${offset + length}) exceeds pack size ${totalSize}`);
}

// ============================================================================
// Edge keys & pure shape / rows replay (single source for reader/append/window)
// ============================================================================

/** Joins two canonical paths into one NUL-separated edge key. */
export function packEdgeKey(from: string, to: string): string {
  return `${from}${EDGE_SEPARATOR}${to}`;
}

/** Splits an edge key produced by {@link packEdgeKey} back into `[from, to]`. */
export function packEdgeEnds(key: string): [from: string, to: string] {
  const at = key.indexOf(EDGE_SEPARATOR);
  if (at < 0 || key.indexOf(EDGE_SEPARATOR, at + 1) !== -1) {
    refuse(`malformed edge key ${JSON.stringify(key)}`);
  }
  return [key.slice(0, at), key.slice(at + 1)];
}

/** Creates an empty {@link PackShapeChange}. */
export function emptyPackShapeChange(): PackShapeChange {
  return {
    born: [],
    dead: [],
    renamed: [],
    resized: [],
    rekinded: [],
    entries: [],
    bytesChanged: [],
    edgesAdded: [],
    edgesRemoved: [],
    edgesChanged: [],
    docLinksAdded: [],
    docLinksRemoved: [],
    directoriesRenamed: [],
    modified: []
  };
}

/** Creates an empty {@link PackFileRows}. */
export function emptyPackFileRows(): PackFileRows {
  return { entries: [], symbols: [], dependencies: [], reExports: [], citedBy: [], authored: "none" };
}

/** Creates an empty {@link PackRowsChange}. */
export function emptyPackRowsChange(): PackRowsChange {
  return {
    symbolsGone: [],
    symbolsChanged: [],
    symbolsBorn: [],
    symbolsOrdered: [],
    entryLines: [],
    dependencyLines: [],
    reExports: [],
    citedBy: [],
    authored: []
  };
}

function cloneShape(shape: PackShape): PackShape {
  const files = new Map<string, PackFileShape>();
  for (const [p, f] of shape.files) files.set(p, { ...f });
  return { files, edges: new Map(shape.edges), docLinks: new Set(shape.docLinks) };
}

/** Applies `change` directly onto a fresh working `shape` in place (avoiding O(steps * files) full-Map cloning). */
function applyPackShapeChangeInPlace(shape: PackShape, change: PackShapeChange): void {
  if (change.renamed.length > 0) {
    const newPath = new Map<string, string>();
    const targets = new Set<string>();
    for (const [from, to] of change.renamed) {
      if (!shape.files.has(from)) refuse(`a step renames ${JSON.stringify(from)}, which the shape does not hold`);
      if (newPath.has(from)) refuse(`a step renames ${JSON.stringify(from)} more than once`);
      if (targets.has(to)) refuse(`a step renames two files onto ${JSON.stringify(to)}`);
      newPath.set(from, to);
      targets.add(to);
    }
    const moved = (p: string): string => newPath.get(p) ?? p;
    const files = new Map<string, PackFileShape>();
    for (const [p, f] of shape.files) {
      const dst = moved(p);
      if (files.has(dst)) refuse(`a step renames onto surviving file ${JSON.stringify(dst)}`);
      files.set(dst, f);
    }
    const edges = new Map<string, number>();
    for (const [k, count] of shape.edges) {
      const [from, to] = packEdgeEnds(k);
      edges.set(packEdgeKey(moved(from), moved(to)), count);
    }
    const docLinks = new Set<string>();
    for (const k of shape.docLinks) {
      const [from, doc] = packEdgeEnds(k);
      docLinks.add(packEdgeKey(moved(from), doc));
    }
    shape.files = files;
    shape.edges = edges;
    shape.docLinks = docLinks;
  }
  const { files, edges, docLinks } = shape;
  for (const [from, to] of change.edgesRemoved) edges.delete(packEdgeKey(from, to));
  for (const [from, doc] of change.docLinksRemoved) docLinks.delete(packEdgeKey(from, doc));
  for (const p of change.dead) {
    if (!files.delete(p)) refuse(`a step removes ${JSON.stringify(p)}, which the shape does not hold`);
  }
  for (const [p, f] of change.born) {
    if (files.has(p)) refuse(`a step adds ${JSON.stringify(p)}, which the shape already holds`);
    files.set(p, { ...f });
  }
  const update = (p: string, edit: Partial<PackFileShape>, clearBytes = false): void => {
    const existing = files.get(p);
    if (!existing) refuse(`a step changes ${JSON.stringify(p)}, which the shape does not hold`);
    const next: PackFileShape = { ...existing, ...edit };
    if (clearBytes) delete next.fileBytes;
    files.set(p, next);
  };
  for (const [p, symbols] of change.resized) update(p, { symbols });
  for (const [p, archetype] of change.rekinded) update(p, { archetype });
  for (const [p, entry] of change.entries) update(p, { entry });
  for (const [p, fileBytes] of change.bytesChanged) {
    if (fileBytes === null) update(p, {}, true);
    else update(p, { fileBytes });
  }
  for (const [from, to, count] of change.edgesAdded) {
    const k = packEdgeKey(from, to);
    if (edges.has(k)) refuse(`a step adds edge ${JSON.stringify(from)} -> ${JSON.stringify(to)}, which already exists`);
    edges.set(k, count);
  }
  for (const [from, to, count] of change.edgesChanged) {
    const k = packEdgeKey(from, to);
    if (!edges.has(k)) refuse(`a step changes edge ${JSON.stringify(from)} -> ${JSON.stringify(to)}, which the shape does not hold`);
    edges.set(k, count);
  }
  for (const [from, doc] of change.docLinksAdded) docLinks.add(packEdgeKey(from, doc));
}

function copyPackSymbol(symbol: PackRowSymbol): PackRowSymbol {
  return {
    ...symbol,
    flags: [...symbol.flags],
    references: symbol.references.map((r) => ({ ...r }))
  };
}

function renamePackRows(rows: PackRows, renamed: ReadonlyArray<readonly [string, string]>): PackRows {
  if (renamed.length === 0) return new Map(rows);
  const newPath = new Map(renamed);
  const names = (p: string | undefined): boolean => p !== undefined && newPath.has(p);
  const moved = <T extends object, K extends keyof T>(value: T, key: K): T => {
    const p = value[key] as unknown as string | undefined;
    const to = p === undefined ? undefined : newPath.get(p);
    return to === undefined ? value : { ...value, [key]: to };
  };
  const next: PackRows = new Map();
  for (const [p, file] of rows) {
    const touched =
      file.entries.some((e) => names(e.declarer)) ||
      file.dependencies.some((d) => names(d.to)) ||
      file.reExports.some((r) => names(r.from)) ||
      file.symbols.some((s) => s.references.some((r) => names(r.to)));
    const targetPath = newPath.get(p) ?? p;
    if (!touched) {
      next.set(targetPath, file);
    } else {
      next.set(targetPath, {
        ...file,
        entries: file.entries.map((e) => moved(e, "declarer")),
        symbols: file.symbols.map((s) =>
          s.references.some((r) => names(r.to)) ? { ...s, references: s.references.map((r) => moved(r, "to")) } : s
        ),
        dependencies: file.dependencies.map((d) => moved(d, "to")),
        reExports: file.reExports.map((r) => moved(r, "from"))
      });
    }
  }
  return next;
}

/** Mutates a working `rows` map in place (rebuilding only on non-empty renames) with O(1) slug maps when needed. */
function applyPackRowsChangeInPlace(rows: PackRows, shapeChange: PackShapeChange, rowsChange: PackRowsChange, own: Set<string>): PackRows {
  let next = rows;
  if (shapeChange.renamed.length > 0) {
    next = renamePackRows(rows, shapeChange.renamed);
    own.clear();
  }
  for (const p of shapeChange.dead) {
    next.delete(p);
    own.delete(p);
  }
  for (const [p] of shapeChange.born) {
    next.set(p, emptyPackFileRows());
    own.add(p);
  }
  const file = (p: string): PackFileRows => {
    const found = next.get(p);
    if (!found) refuse(`a step changes the rows of ${JSON.stringify(p)}, which the rows do not hold`);
    if (own.has(p)) return found;
    const copy: PackFileRows = { ...found, symbols: [...found.symbols] };
    next.set(p, copy);
    own.add(p);
    return copy;
  };
  if (rowsChange.symbolsGone.length > 0) {
    const goneByFile = new Map<string, Set<string>>();
    for (const [p, slug] of rowsChange.symbolsGone) {
      let set = goneByFile.get(p);
      if (!set) {
        set = new Set();
        goneByFile.set(p, set);
      }
      if (set.has(slug)) refuse(`a step removes symbol ${JSON.stringify(slug)} of ${JSON.stringify(p)} more than once`);
      set.add(slug);
    }
    for (const [p, gone] of goneByFile) {
      const f = file(p);
      const beforeLen = f.symbols.length;
      f.symbols = f.symbols.filter((s) => !gone.has(s.slug));
      if (beforeLen - f.symbols.length !== gone.size) {
        refuse(`a step removes a symbol of ${JSON.stringify(p)} which its rows do not hold`);
      }
    }
  }
  if (rowsChange.symbolsChanged.length > 0) {
    const slugMaps = new Map<string, Map<string, number>>();
    const mapFor = (p: string): Map<string, number> => {
      let m = slugMaps.get(p);
      if (!m) {
        m = new Map<string, number>();
        const list = file(p).symbols;
        for (let i = 0; i < list.length; i += 1) m.set(list[i].slug, i);
        slugMaps.set(p, m);
      }
      return m;
    };
    for (const [p, slug, sym] of rowsChange.symbolsChanged) {
      const m = mapFor(p);
      const idx = m.get(slug);
      if (idx === undefined) refuse(`a step changes symbol ${JSON.stringify(slug)} of ${JSON.stringify(p)}, which its rows do not hold`);
      if (sym.slug !== slug && m.has(sym.slug)) {
        refuse(`a step renames symbol ${JSON.stringify(slug)} to duplicate slug ${JSON.stringify(sym.slug)} in ${JSON.stringify(p)}`);
      }
      file(p).symbols[idx] = copyPackSymbol(sym);
      if (sym.slug !== slug) {
        m.delete(slug);
        m.set(sym.slug, idx);
      }
    }
  }
  if (rowsChange.symbolsBorn.length > 0) {
    const slugSets = new Map<string, Set<string>>();
    const setFor = (p: string): Set<string> => {
      let s = slugSets.get(p);
      if (!s) {
        s = new Set(file(p).symbols.map((sym) => sym.slug));
        slugSets.set(p, s);
      }
      return s;
    };
    for (const [p, index, sym] of rowsChange.symbolsBorn) {
      const list = file(p).symbols;
      if (!Number.isInteger(index) || index < 0 || index > list.length) {
        refuse(`a step inserts symbol at ${index} past ${list.length} in ${JSON.stringify(p)}`);
      }
      const slugs = setFor(p);
      if (slugs.has(sym.slug)) refuse(`a step inserts duplicate symbol slug ${JSON.stringify(sym.slug)} in ${JSON.stringify(p)}`);
      slugs.add(sym.slug);
      list.splice(index, 0, copyPackSymbol(sym));
    }
  }
  for (const [p, slugs] of rowsChange.symbolsOrdered) {
    const f = file(p);
    const bySlug = new Map<string, PackRowSymbol>();
    for (const s of f.symbols) bySlug.set(s.slug, s);
    if (bySlug.size !== f.symbols.length || slugs.length !== f.symbols.length) {
      refuse(`a step reorders symbols of ${JSON.stringify(p)} to an unmatched set`);
    }
    const seen = new Set<string>();
    const ordered: PackRowSymbol[] = [];
    for (const slug of slugs) {
      if (seen.has(slug) || !bySlug.has(slug)) {
        refuse(`a step reorders symbols of ${JSON.stringify(p)} to an unmatched set`);
      }
      seen.add(slug);
      ordered.push(bySlug.get(slug)!);
    }
    f.symbols = ordered;
  }
  for (const [p, entries] of rowsChange.entryLines) file(p).entries = entries.map((e) => ({ ...e }));
  for (const [p, removed, added] of rowsChange.dependencyLines) {
    const f = file(p);
    const gone = new Set<number>();
    for (const index of removed) {
      if (!Number.isInteger(index) || index < 0 || index >= f.dependencies.length || gone.has(index)) {
        refuse(`a step removes dependency ${index} of ${JSON.stringify(p)}, which its rows do not hold`);
      }
      gone.add(index);
    }
    const lines = f.dependencies.filter((_line, idx) => !gone.has(idx));
    for (const [index, line] of added) {
      if (!Number.isInteger(index) || index < 0 || index > lines.length) {
        refuse(`a step inserts dependency at ${index} past ${lines.length} in ${JSON.stringify(p)}`);
      }
      lines.splice(index, 0, { ...line, ...(line.symbols ? { symbols: [...line.symbols] } : {}) });
    }
    f.dependencies = lines;
  }
  for (const [p, reExports] of rowsChange.reExports) {
    file(p).reExports = reExports.map((r) => ({ ...r, ...(r.flags ? { flags: [...r.flags] } : {}) }));
  }
  for (const [p, docs] of rowsChange.citedBy) file(p).citedBy = [...docs];
  for (const [p, authored] of rowsChange.authored) file(p).authored = authored;
  return next;
}

// ============================================================================
// Frame encoding / decoding (45-byte header + SHA-256 + deflate-raw or raw)
// ============================================================================

async function encodeFrame(
  kind: number,
  raw: Uint8Array,
  offset: number
): Promise<{ bytes: Uint8Array; descriptor: HistoryPackFrameDescriptor }> {
  if (raw.length > MAX_SECTION) refuse(`a history section of ${raw.length} bytes is past the layout's ${MAX_SECTION}`);
  const hash = await sha256(raw);
  const deflated = await deflate(raw);
  const useDeflate = deflated.length < raw.length;
  const stored = useDeflate ? deflated : raw;
  const flags = useDeflate ? FLAG_DEFLATE_RAW : FLAG_RAW;
  if (stored.length > MAX_SECTION) refuse(`a stored history section of ${stored.length} bytes is past the layout's ${MAX_SECTION}`);
  const header = new Out();
  header.byte(kind);
  header.u32(flags);
  header.u32(raw.length);
  header.u32(stored.length);
  header.bytes(hash);
  const bytes = concat([header.done(), stored]);
  return {
    bytes,
    descriptor: {
      offset,
      storedLength: stored.length,
      rawLength: raw.length,
      flags,
      sha256: hash
    }
  };
}

function validateFrameDescriptor(
  desc: HistoryPackFrameDescriptor,
  indexOffset: number,
  what: string
): void {
  if (!Number.isSafeInteger(desc.offset) || desc.offset < HISTORY_HEADER_BYTES) {
    refuse(`${what} offset ${desc.offset} lies before the history header`);
  }
  if (desc.flags !== FLAG_RAW && desc.flags !== FLAG_DEFLATE_RAW) {
    refuse(`${what} sets unknown frame flags ${desc.flags}`);
  }
  if (desc.rawLength > MAX_SECTION) refuse(`${what} declares ${desc.rawLength} raw bytes, past ${MAX_SECTION}`);
  if (desc.storedLength > MAX_SECTION) refuse(`${what} declares ${desc.storedLength} stored bytes, past ${MAX_SECTION}`);
  if (desc.flags === FLAG_RAW) {
    if (desc.rawLength !== desc.storedLength) refuse(`${what} is uncompressed but rawLength (${desc.rawLength}) !== storedLength (${desc.storedLength})`);
  } else if (desc.rawLength > desc.storedLength * MAX_RATIO + RATIO_SLACK) {
    refuse(`${what} declares ${desc.rawLength} bytes from ${desc.storedLength}, more than deflate can give`);
  }
  const end = desc.offset + FRAME_HEADER + desc.storedLength;
  if (!Number.isSafeInteger(end) || end > indexOffset) {
    refuse(`${what} ends at byte ${end}, past the history index at ${indexOffset}`);
  }
  if (desc.sha256.length !== 32) refuse(`${what} hash is not 32 bytes`);
}

async function decodeFrameBytes(
  frameBytes: Uint8Array,
  expectedKind: number,
  expected: HistoryPackFrameDescriptor | null,
  what: string,
  constraints?: { expectedSha256?: Uint8Array; maxRawLength?: number }
): Promise<{ raw: Uint8Array; sha256: Uint8Array; flags: number; rawLength: number; storedLength: number }> {
  if (frameBytes.length < FRAME_HEADER) refuse(`${what} is shorter than a frame header`);
  const kind = frameBytes[0];
  if (kind !== expectedKind) refuse(`${what} has frame kind ${kind}, expected ${expectedKind}`);
  const flags = u32At(frameBytes, 1);
  if (flags !== FLAG_RAW && flags !== FLAG_DEFLATE_RAW) refuse(`${what} sets unknown frame flags ${flags}`);
  const rawLength = u32At(frameBytes, 5);
  const storedLength = u32At(frameBytes, 9);
  const hash = frameBytes.subarray(13, 45);
  if (rawLength > MAX_SECTION) refuse(`${what} declares ${rawLength} raw bytes, past ${MAX_SECTION}`);
  if (constraints?.maxRawLength !== undefined && rawLength > constraints.maxRawLength) {
    refuse(`${what} declares ${rawLength} raw bytes, past the inflation bound ${constraints.maxRawLength}`);
  }
  if (storedLength > MAX_SECTION) refuse(`${what} declares ${storedLength} stored bytes, past ${MAX_SECTION}`);
  if (FRAME_HEADER + storedLength !== frameBytes.length) {
    refuse(`${what} frame length ${frameBytes.length} does not match header storedLength ${storedLength}`);
  }
  if (flags === FLAG_RAW) {
    if (rawLength !== storedLength) refuse(`${what} is uncompressed but rawLength !== storedLength`);
  } else if (rawLength > storedLength * MAX_RATIO + RATIO_SLACK) {
    refuse(`${what} declares ${rawLength} bytes from ${storedLength}, more than deflate can give`);
  }
  if (constraints?.expectedSha256 !== undefined && !equalBytes(hash, constraints.expectedSha256)) {
    refuse(`${what} SHA-256 does not match the footer`);
  }
  if (expected !== null) {
    if (
      flags !== expected.flags ||
      rawLength !== expected.rawLength ||
      storedLength !== expected.storedLength ||
      !equalBytes(hash, expected.sha256)
    ) {
      refuse(`${what} frame header does not match the history index`);
    }
  }
  const payload = frameBytes.subarray(FRAME_HEADER);
  const raw = flags === FLAG_RAW ? payload : await inflateExact(payload, rawLength, what);
  if (raw.length !== rawLength) refuse(`${what} length ${raw.length} does not match declared ${rawLength}`);
  if (!equalBytes(await sha256(raw), hash)) refuse(`${what} does not match its SHA-256 hash`);
  return { raw, sha256: hash, flags, rawLength, storedLength };
}

// ============================================================================
// Safe JSON sanitization for lens configuration (forbids prototype pollution)
// ============================================================================

const ALLOWED_LENS_KEYS = new Set(["key", "generator", "configuration", "ignoresCase", "keepWorkers"]);
const ALLOWED_GENERATOR_KEYS = new Set(["version", "code", "commit", "modified", "unicode"]);

function checkSourceRoot(value: unknown, what: string): string {
  const text = checkText(value, what);
  if (text === "" || text === ".") return text;
  return checkPath(text, what);
}

function sanitizeJsonValue(value: unknown, what: string, depth = 0): unknown {
  if (depth > 32) refuse(`${what} nests deeper than 32 levels`);
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) refuse(`${what} holds a non-finite number`);
    return value;
  }
  if (typeof value === "string") return checkText(value, what);
  if (Array.isArray(value)) return value.map((item) => sanitizeJsonValue(item, what, depth + 1));
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      checkText(k, what);
      if (k === "__proto__" || k === "constructor" || k === "prototype" || Object.prototype.hasOwnProperty.call(Object.prototype, k)) {
        refuse(`${what} holds forbidden key ${JSON.stringify(k)}`);
      }
      Object.defineProperty(out, k, {
        value: sanitizeJsonValue(v, what, depth + 1),
        enumerable: true,
        writable: true,
        configurable: true
      });
    }
    return out;
  }
  refuse(`${what} holds an unsupported value`);
}

function validateLens(raw: unknown): HistoryLensInfo {
  const clean = sanitizeJsonValue(raw, "the history lens");
  if (!clean || typeof clean !== "object" || Array.isArray(clean)) refuse("the history lens is not an object");
  const obj = clean as Record<string, unknown>;
  for (const k of Object.keys(obj)) {
    if (!ALLOWED_LENS_KEYS.has(k)) refuse(`the history lens carries unknown field ${JSON.stringify(k)}`);
  }
  const key = checkText(obj.key, "the lens key");
  if (key === "") refuse("the lens key is empty");
  if (!obj.generator || typeof obj.generator !== "object" || Array.isArray(obj.generator)) refuse("the lens generator is not an object");
  const gen = obj.generator as Record<string, unknown>;
  for (const k of Object.keys(gen)) {
    if (!ALLOWED_GENERATOR_KEYS.has(k)) refuse(`the lens generator carries unknown field ${JSON.stringify(k)}`);
  }
  const version = checkText(gen.version, "the generator version");
  const nullableText = (val: unknown, what: string): string | null => (val === null ? null : checkText(val, what));
  const generator: HistoryGeneratorIdentity = {
    version,
    code: nullableText(gen.code, "the generator code hash"),
    commit: nullableText(gen.commit, "the generator commit"),
    modified: nullableText(gen.modified, "the generator modified hash"),
    ...(gen.unicode !== undefined ? { unicode: nullableText(gen.unicode, "the unicode version") } : {})
  };
  if (!obj.configuration || typeof obj.configuration !== "object" || Array.isArray(obj.configuration)) {
    refuse("the lens configuration is not an object");
  }
  const lens: HistoryLensInfo = {
    key,
    generator,
    configuration: obj.configuration as Record<string, unknown>
  };
  if (obj.ignoresCase !== undefined) {
    if (obj.ignoresCase !== true) refuse("the lens ignoresCase mark must be true when present");
    lens.ignoresCase = true;
  }
  if (obj.keepWorkers !== undefined) {
    if (obj.keepWorkers !== true) refuse("the lens keepWorkers mark must be true when present");
    lens.keepWorkers = true;
  }
  return lens;
}

// ============================================================================
// HEAD frame codec
// ============================================================================

function encodeHeadFramePayload(
  lens: HistoryLensInfo,
  source: HistorySourceInfo,
  windowSpec: HistoryWindowInfo | undefined,
  commits: readonly HistoryCommitInfo[]
): Uint8Array {
  const validLens = validateLens(lens);
  if (source.system !== "git") refuse(`unsupported history source system ${JSON.stringify(source.system)}`);
  if (commits.length === 0) refuse("a history pack must hold at least one commit");
  const out = new Out();
  out.text(JSON.stringify(validLens));
  out.text(source.system);
  out.text(checkSourceRoot(source.root, "the source root"));
  out.text(checkText(source.branch, "the source branch"));
  out.text(checkText(source.head, "the source head"));
  const sourceFlags = (source.shallow ? SOURCE_FLAG_SHALLOW : 0) | (source.authors ? SOURCE_FLAG_AUTHORS : 0);
  out.varint(sourceFlags);
  out.text(checkText(source.knowledgeBegins, "where knowledge begins"));
  const samplingIndex = SAMPLING_RULES.indexOf(source.sampling.rule);
  if (samplingIndex < 0) refuse(`unknown sampling rule ${JSON.stringify(source.sampling.rule)}`);
  out.byte(samplingIndex);
  const samplingBits = (source.sampling.n !== undefined ? 1 : 0) | (source.sampling.since !== undefined ? 2 : 0);
  out.byte(samplingBits);
  if (source.sampling.n !== undefined) {
    const n = checkCount(source.sampling.n, "sampling.n");
    if (n < 1) refuse("sampling.n must be at least 1");
    out.varint(n);
  }
  if (source.sampling.since !== undefined) out.text(checkText(source.sampling.since, "sampling.since"));
  if (!windowSpec) {
    out.byte(0);
  } else if (windowSpec.rule === "since") {
    out.byte(1);
    out.text(checkText(windowSpec.since, "the history window start date"));
  } else if (windowSpec.rule === "last") {
    const count = checkCount(windowSpec.count, "the history window commit count");
    if (count < 1) refuse("the history window commit count must be at least 1");
    out.byte(2);
    out.varint(count);
  } else {
    refuse("unknown history window rule");
  }
  out.varint(commits.length);
  for (const commit of commits) {
    const id = checkText(commit.id, "a commit id");
    if (id === "") refuse("a commit id is empty");
    out.text(id);
    if (!Array.isArray(commit.parents)) refuse("a commit's parents is not a list");
    out.varint(commit.parents.length);
    for (const parent of commit.parents) {
      const p = checkText(parent, "a commit parent");
      if (p === "") refuse("a commit parent id is empty");
      out.text(p);
    }
    out.text(checkText(commit.date, "a commit date"));
    if (commit.author !== undefined) {
      if (!source.authors) refuse("a commit carries an author when source.authors is false");
      out.byte(1);
      out.text(checkText(commit.author, "a commit author"));
    } else {
      out.byte(0);
    }
    out.text(checkText(commit.subject, "a commit subject"));
  }
  return out.done();
}

function decodeHeadFramePayload(
  raw: Uint8Array,
  expectedCommitCount: number
): { lens: HistoryLensInfo; source: HistorySourceInfo; window?: HistoryWindowInfo; commits: HistoryCommitInfo[] } {
  const input = new In(raw, "the history head");
  const rawLensText = input.text();
  let parsedLens: unknown;
  try {
    parsedLens = JSON.parse(rawLensText);
  } catch {
    refuse("the history lens is not valid JSON");
  }
  const lens = validateLens(parsedLens);
  if (JSON.stringify(lens) !== rawLensText) {
    refuse("the history lens JSON is not canonical");
  }
  const system = input.text();
  if (system !== "git") refuse(`unsupported history source system ${JSON.stringify(system)}`);
  const root = checkSourceRoot(input.text(), "the source root");
  const branch = input.text();
  const head = input.text();
  const sourceFlags = input.varint();
  if ((sourceFlags & ~SOURCE_FLAG_KNOWN) !== 0) refuse("the history source sets an unknown flag bit");
  const shallow = (sourceFlags & SOURCE_FLAG_SHALLOW) !== 0;
  const authors = (sourceFlags & SOURCE_FLAG_AUTHORS) !== 0;
  const knowledgeBegins = input.text();
  const samplingIndex = input.byte();
  if (samplingIndex >= SAMPLING_RULES.length) refuse(`unknown sampling rule code ${samplingIndex}`);
  const samplingBits = input.byte();
  if ((samplingBits & ~0b11) !== 0) refuse(`unknown sampling flags ${samplingBits}`);
  const sampling: HistorySampling = { rule: SAMPLING_RULES[samplingIndex] };
  if (samplingBits & 1) {
    const n = input.varint();
    if (n < 1) refuse("sampling.n must be at least 1");
    sampling.n = n;
  }
  if (samplingBits & 2) sampling.since = input.text();
  const source: HistorySourceInfo = { system: "git", root, branch, head, shallow, knowledgeBegins, sampling, authors };

  const windowKind = input.byte();
  let window: HistoryWindowInfo | undefined;
  if (windowKind === 0) {
    window = undefined;
  } else if (windowKind === 1) {
    window = { rule: "since", since: input.text() };
  } else if (windowKind === 2) {
    const count = input.varint();
    if (count < 1) refuse("the history window commit count must be at least 1");
    window = { rule: "last", count };
  } else {
    refuse(`unknown history window code ${windowKind}`);
  }

  const commitCount = input.count(4);
  if (commitCount === 0) refuse("the history head holds zero commits");
  if (commitCount !== expectedCommitCount) {
    refuse(`the history head holds ${commitCount} commits, but the index spans ${expectedCommitCount}`);
  }
  const commits: HistoryCommitInfo[] = [];
  for (let i = 0; i < commitCount; i += 1) {
    const id = input.text();
    if (id === "") refuse("a commit id is empty");
    const parentCount = input.count(1);
    const parents: string[] = [];
    for (let p = 0; p < parentCount; p += 1) {
      const parent = input.text();
      if (parent === "") refuse("a commit parent id is empty");
      parents.push(parent);
    }
    const date = input.text();
    const authorFlag = input.byte();
    if (authorFlag > 1) refuse(`invalid author flag ${authorFlag}`);
    let author: string | undefined;
    if (authorFlag === 1) {
      if (!authors) refuse("a commit carries an author when source.authors is false");
      author = input.text();
    }
    const subject = input.text();
    commits.push({ id, parents, date, ...(author !== undefined ? { author } : {}), subject });
  }
  input.end();
  return { lens, source, ...(window ? { window } : {}), commits };
}

// ============================================================================
// PATHS segment frame codec (append-only front-coded path & archetype tables)
// ============================================================================

function encodePathsSegmentPayload(paths: readonly string[], archetypes: readonly string[]): Uint8Array {
  const out = new Out();
  out.varint(paths.length);
  let previous: Uint8Array = new Uint8Array(0);
  for (const p of paths) {
    checkPath(p, "a history path");
    const b = encoder.encode(p);
    let shared = 0;
    while (shared < previous.length && shared < b.length && previous[shared] === b[shared]) shared += 1;
    out.varint(shared);
    out.varint(b.length - shared);
    out.bytes(b.subarray(shared));
    previous = b;
  }
  out.varint(archetypes.length);
  for (const a of archetypes) out.text(checkText(a, "an archetype"));
  return out.done();
}

function decodePathsSegmentPayload(
  raw: Uint8Array,
  existingPaths: Set<string>,
  existingArchetypes: Set<string>,
  remainingPathBudget: { left: number }
): { paths: string[]; archetypes: string[] } {
  const input = new In(raw, "a history paths segment");
  const pathCount = input.count(2);
  const paths: string[] = [];
  let buffer = new Uint8Array(256);
  let previous = 0;
  for (let i = 0; i < pathCount; i += 1) {
    const shared = input.varint();
    const rest = input.slice(input.varint());
    if (shared > previous) refuse("a history path shares more prefix bytes than the previous path holds");
    if (shared < previous && rest.length > 0 && buffer[shared] === rest[0]) {
      refuse("a history path's shared prefix is written shorter than it is");
    }
    const length = shared + rest.length;
    if (length > MAX_SECTION) refuse("a history path exceeds the section size limit");
    remainingPathBudget.left -= length;
    if (remainingPathBudget.left < 0) refuse("decoded history paths exceed the file's inflation bound");
    if (length > buffer.length) {
      const grown = new Uint8Array(Math.max(length, buffer.length * 2));
      grown.set(buffer.subarray(0, shared));
      buffer = grown;
    }
    buffer.set(rest, shared);
    const p = checkPath(decodeText(buffer.subarray(0, length), "a history path"), "a history path");
    if (existingPaths.has(p)) refuse(`duplicate path ${JSON.stringify(p)} in history paths table`);
    existingPaths.add(p);
    paths.push(p);
    previous = length;
  }
  const archetypeCount = input.count(1);
  const archetypes: string[] = [];
  for (let i = 0; i < archetypeCount; i += 1) {
    const a = input.text();
    if (existingArchetypes.has(a)) refuse(`duplicate archetype ${JSON.stringify(a)} in history archetypes table`);
    existingArchetypes.add(a);
    archetypes.push(a);
  }
  input.end();
  return { paths, archetypes };
}

// ============================================================================
// String interner for global paths & archetypes, and chunk-local names
// ============================================================================

class TableBuilder {
  private readonly ids = new Map<string, number>();
  readonly items: string[] = [];

  constructor(existing: readonly string[] = []) {
    for (const value of existing) {
      this.ids.set(value, this.items.length);
      this.items.push(value);
    }
  }

  idOf(value: string): number {
    let id = this.ids.get(value);
    if (id === undefined) {
      id = this.items.length;
      this.ids.set(value, id);
      this.items.push(value);
    }
    return id;
  }
}

// ============================================================================
// SHAPE_CHUNK codec
// ============================================================================

function writeFileShape(
  out: Out,
  path: string,
  file: PackFileShape,
  pathTable: TableBuilder,
  archetypeTable: TableBuilder
): void {
  out.varint(pathTable.idOf(checkPath(path, "a file path")));
  out.varint(archetypeTable.idOf(checkText(file.archetype, "a file archetype")));
  out.varint(checkCount(file.symbols, "a file symbol count"));
  const mark = (file.entry ? FILE_MARK_ENTRY : 0) | (file.fileBytes !== undefined ? FILE_MARK_BYTES : 0);
  out.varint(mark);
  if (file.fileBytes !== undefined) out.varint53(checkSize(file.fileBytes, "a file byte size"));
}

function readPathId(input: In, paths: readonly string[], what: string): string {
  const id = input.varint();
  if (id >= paths.length) refuse(`${what} path id ${id} exceeds path table length ${paths.length}`);
  return paths[id];
}

function readArchetypeId(input: In, archetypes: readonly string[], what: string): string {
  const id = input.varint();
  if (id >= archetypes.length) refuse(`${what} archetype id ${id} exceeds archetype table length ${archetypes.length}`);
  return archetypes[id];
}

function readFileShape(
  input: In,
  paths: readonly string[],
  archetypes: readonly string[],
  what: string
): [string, PackFileShape] {
  const path = readPathId(input, paths, what);
  const archetype = readArchetypeId(input, archetypes, what);
  const symbols = input.varint();
  const mark = input.varint();
  if ((mark & ~FILE_MARK_KNOWN) !== 0) refuse(`${what} sets reserved fileMark bits (${mark})`);
  const entry = (mark & FILE_MARK_ENTRY) !== 0;
  const fileBytes = (mark & FILE_MARK_BYTES) !== 0 ? input.varint53() : undefined;
  return [path, { archetype, symbols, entry, ...(fileBytes !== undefined ? { fileBytes } : {}) }];
}

function encodeShapeChunkPayload(
  startStep: number,
  endStep: number,
  keyframe: PackShape,
  deltas: readonly PackShapeChange[],
  pathTable: TableBuilder,
  archetypeTable: TableBuilder
): Uint8Array {
  const expectedDeltas = startStep === 0 ? endStep : endStep - startStep + 1;
  if (deltas.length !== expectedDeltas) {
    refuse(`shape chunk [${startStep}..${endStep}] expected ${expectedDeltas} deltas, got ${deltas.length}`);
  }
  const out = new Out();
  out.varint(startStep);
  out.varint(endStep);

  // Keyframe at startStep
  const sortedFiles = [...keyframe.files.entries()].sort(([a], [b]) => comparePaths(a, b));
  out.varint(sortedFiles.length);
  for (const [p, f] of sortedFiles) writeFileShape(out, p, f, pathTable, archetypeTable);

  const sortedEdges = [...keyframe.edges.entries()].sort(([a], [b]) => comparePaths(a, b));
  out.varint(sortedEdges.length);
  for (const [k, count] of sortedEdges) {
    const [from, to] = packEdgeEnds(k);
    if (from === to) refuse(`self-edge on ${JSON.stringify(from)} in shape keyframe`);
    const n = checkCount(count, "an edge count");
    if (n < 1) refuse("an edge count must be at least 1");
    out.varint(pathTable.idOf(checkPath(from, "an edge source")));
    out.varint(pathTable.idOf(checkPath(to, "an edge target")));
    out.varint(n);
  }

  const sortedDocLinks = [...keyframe.docLinks].sort(comparePaths);
  out.varint(sortedDocLinks.length);
  for (const k of sortedDocLinks) {
    const [from, doc] = packEdgeEnds(k);
    out.varint(pathTable.idOf(checkPath(from, "a doc link source")));
    out.varint(pathTable.idOf(checkPath(doc, "a doc link target")));
  }

  // Deltas for max(1, startStep)..endStep
  out.varint(deltas.length);
  for (const delta of deltas) {
    out.varint(delta.renamed.length);
    for (const [from, to] of delta.renamed) {
      if (from === to) refuse(`no-op rename on ${JSON.stringify(from)}`);
      out.varint(pathTable.idOf(checkPath(from, "a renamed source")));
      out.varint(pathTable.idOf(checkPath(to, "a renamed target")));
    }
    out.varint(delta.edgesRemoved.length);
    for (const [from, to] of delta.edgesRemoved) {
      out.varint(pathTable.idOf(checkPath(from, "a removed edge source")));
      out.varint(pathTable.idOf(checkPath(to, "a removed edge target")));
    }
    out.varint(delta.docLinksRemoved.length);
    for (const [from, doc] of delta.docLinksRemoved) {
      out.varint(pathTable.idOf(checkPath(from, "a removed doc link source")));
      out.varint(pathTable.idOf(checkPath(doc, "a removed doc link target")));
    }
    out.varint(delta.dead.length);
    for (const p of delta.dead) out.varint(pathTable.idOf(checkPath(p, "a dead file")));
    out.varint(delta.born.length);
    for (const [p, f] of delta.born) writeFileShape(out, p, f, pathTable, archetypeTable);
    out.varint(delta.resized.length);
    for (const [p, symbols] of delta.resized) {
      out.varint(pathTable.idOf(checkPath(p, "a resized file")));
      out.varint(checkCount(symbols, "resized symbol count"));
    }
    out.varint(delta.rekinded.length);
    for (const [p, archetype] of delta.rekinded) {
      out.varint(pathTable.idOf(checkPath(p, "a rekinded file")));
      out.varint(archetypeTable.idOf(checkText(archetype, "a rekinded archetype")));
    }
    out.varint(delta.entries.length);
    for (const [p, entry] of delta.entries) {
      out.varint(pathTable.idOf(checkPath(p, "an entry change")));
      out.byte(entry ? 1 : 0);
    }
    out.varint(delta.bytesChanged.length);
    for (const [p, fileBytes] of delta.bytesChanged) {
      out.varint(pathTable.idOf(checkPath(p, "a bytesChanged file")));
      if (fileBytes === null) {
        out.byte(0);
      } else {
        out.byte(1);
        out.varint53(checkSize(fileBytes, "bytesChanged size"));
      }
    }
    out.varint(delta.edgesAdded.length);
    for (const [from, to, count] of delta.edgesAdded) {
      const n = checkCount(count, "an added edge count");
      if (n < 1) refuse("an added edge count must be at least 1");
      const validFrom = checkPath(from, "an added edge source");
      const validTo = checkPath(to, "an added edge target");
      if (validFrom === validTo) refuse(`self-edge on ${JSON.stringify(validFrom)} in edgesAdded`);
      out.varint(pathTable.idOf(validFrom));
      out.varint(pathTable.idOf(validTo));
      out.varint(n);
    }
    out.varint(delta.edgesChanged.length);
    for (const [from, to, count] of delta.edgesChanged) {
      const n = checkCount(count, "a changed edge count");
      if (n < 1) refuse("a changed edge count must be at least 1");
      const validFrom = checkPath(from, "a changed edge source");
      const validTo = checkPath(to, "a changed edge target");
      if (validFrom === validTo) refuse(`self-edge on ${JSON.stringify(validFrom)} in edgesChanged`);
      out.varint(pathTable.idOf(validFrom));
      out.varint(pathTable.idOf(validTo));
      out.varint(n);
    }
    out.varint(delta.docLinksAdded.length);
    for (const [from, doc] of delta.docLinksAdded) {
      out.varint(pathTable.idOf(checkPath(from, "an added doc link source")));
      out.varint(pathTable.idOf(checkPath(doc, "an added doc link target")));
    }
    out.varint(delta.directoriesRenamed.length);
    for (const [from, to] of delta.directoriesRenamed) {
      const validFrom = checkPath(from, "a renamed directory source");
      const validTo = checkPath(to, "a renamed directory target");
      if (validFrom === validTo) refuse(`no-op directory rename on ${JSON.stringify(validFrom)}`);
      out.text(validFrom);
      out.text(validTo);
    }
    out.varint(delta.modified.length);
    for (const p of delta.modified) out.varint(pathTable.idOf(checkPath(p, "a modified file")));
  }
  return out.done();
}

function decodeShapeChunkPayload(
  raw: Uint8Array,
  expectedStart: number,
  expectedEnd: number,
  paths: readonly string[],
  archetypes: readonly string[]
): DecodedShapeChunk {
  const input = new In(raw, `shape chunk [${expectedStart}..${expectedEnd}]`);
  const startStep = input.varint();
  const endStep = input.varint();
  if (startStep !== expectedStart || endStep !== expectedEnd) {
    refuse(`shape chunk header [${startStep}..${endStep}] does not match index [${expectedStart}..${expectedEnd}]`);
  }

  const fileCount = input.count(4);
  const files = new Map<string, PackFileShape>();
  let prevFile = "";
  for (let i = 0; i < fileCount; i += 1) {
    const [p, f] = readFileShape(input, paths, archetypes, "shape keyframe file");
    if (i > 0 && comparePaths(prevFile, p) >= 0) refuse(`shape keyframe files are out of strict path order at ${JSON.stringify(p)}`);
    prevFile = p;
    files.set(p, f);
  }

  const edgeCount = input.count(3);
  const edges = new Map<string, number>();
  let prevEdgeFrom = "";
  let prevEdgeTo = "";
  for (let i = 0; i < edgeCount; i += 1) {
    const from = readPathId(input, paths, "shape keyframe edge source");
    const to = readPathId(input, paths, "shape keyframe edge target");
    const count = input.varint();
    if (from === to) refuse(`self-edge on ${JSON.stringify(from)} in shape keyframe`);
    if (count < 1) refuse("edge count must be at least 1");
    if (i > 0 && (comparePaths(prevEdgeFrom, from) || comparePaths(prevEdgeTo, to)) >= 0) {
      refuse(`shape keyframe edges are out of strict order at ${JSON.stringify(from)} -> ${JSON.stringify(to)}`);
    }
    prevEdgeFrom = from;
    prevEdgeTo = to;
    edges.set(packEdgeKey(from, to), count);
  }

  const docLinkCount = input.count(2);
  const docLinks = new Set<string>();
  let prevDocFrom = "";
  let prevDocTarget = "";
  for (let i = 0; i < docLinkCount; i += 1) {
    const from = readPathId(input, paths, "shape keyframe docLink source");
    const doc = readPathId(input, paths, "shape keyframe docLink target");
    if (i > 0 && (comparePaths(prevDocFrom, from) || comparePaths(prevDocTarget, doc)) >= 0) {
      refuse(`shape keyframe docLinks are out of strict order at ${JSON.stringify(from)} -> ${JSON.stringify(doc)}`);
    }
    prevDocFrom = from;
    prevDocTarget = doc;
    docLinks.add(packEdgeKey(from, doc));
  }

  const expectedDeltas = startStep === 0 ? endStep : endStep - startStep + 1;
  const deltaCount = input.count(14);
  if (deltaCount !== expectedDeltas) {
    refuse(`shape chunk [${startStep}..${endStep}] carries ${deltaCount} deltas, expected ${expectedDeltas}`);
  }
  const deltas: PackShapeChange[] = [];
  for (let d = 0; d < deltaCount; d += 1) {
    const renamedCount = input.count(2);
    const renamed: Array<[string, string]> = [];
    for (let i = 0; i < renamedCount; i += 1) {
      const from = readPathId(input, paths, "renamed source");
      const to = readPathId(input, paths, "renamed target");
      if (from === to) refuse(`no-op rename on ${JSON.stringify(from)}`);
      renamed.push([from, to]);
    }
    const edgesRemovedCount = input.count(2);
    const edgesRemoved: Array<[string, string]> = [];
    for (let i = 0; i < edgesRemovedCount; i += 1) {
      edgesRemoved.push([readPathId(input, paths, "edgesRemoved source"), readPathId(input, paths, "edgesRemoved target")]);
    }
    const docLinksRemovedCount = input.count(2);
    const docLinksRemoved: Array<[string, string]> = [];
    for (let i = 0; i < docLinksRemovedCount; i += 1) {
      docLinksRemoved.push([readPathId(input, paths, "docLinksRemoved source"), readPathId(input, paths, "docLinksRemoved target")]);
    }
    const deadCount = input.count(1);
    const dead: string[] = [];
    for (let i = 0; i < deadCount; i += 1) dead.push(readPathId(input, paths, "dead file"));
    const bornCount = input.count(4);
    const born: Array<[string, PackFileShape]> = [];
    for (let i = 0; i < bornCount; i += 1) born.push(readFileShape(input, paths, archetypes, "born file"));
    const resizedCount = input.count(2);
    const resized: Array<[string, number]> = [];
    for (let i = 0; i < resizedCount; i += 1) resized.push([readPathId(input, paths, "resized file"), input.varint()]);
    const rekindedCount = input.count(2);
    const rekinded: Array<[string, string]> = [];
    for (let i = 0; i < rekindedCount; i += 1) {
      rekinded.push([readPathId(input, paths, "rekinded file"), readArchetypeId(input, archetypes, "rekinded archetype")]);
    }
    const entriesCount = input.count(2);
    const entries: Array<[string, boolean]> = [];
    for (let i = 0; i < entriesCount; i += 1) {
      const p = readPathId(input, paths, "entry change");
      const flag = input.byte();
      if (flag > 1) refuse(`invalid entry change flag ${flag}`);
      entries.push([p, flag === 1]);
    }
    const bytesChangedCount = input.count(2);
    const bytesChanged: Array<[string, number | null]> = [];
    for (let i = 0; i < bytesChangedCount; i += 1) {
      const p = readPathId(input, paths, "bytesChanged file");
      const hasBytes = input.byte();
      if (hasBytes > 1) refuse(`invalid bytesChanged flag ${hasBytes}`);
      bytesChanged.push([p, hasBytes === 1 ? input.varint53() : null]);
    }
    const edgesAddedCount = input.count(3);
    const edgesAdded: Array<[string, string, number]> = [];
    for (let i = 0; i < edgesAddedCount; i += 1) {
      const from = readPathId(input, paths, "edgesAdded source");
      const to = readPathId(input, paths, "edgesAdded target");
      const count = input.varint();
      if (from === to) refuse(`self-edge on ${JSON.stringify(from)} in edgesAdded`);
      if (count < 1) refuse("edgesAdded count must be at least 1");
      edgesAdded.push([from, to, count]);
    }
    const edgesChangedCount = input.count(3);
    const edgesChanged: Array<[string, string, number]> = [];
    for (let i = 0; i < edgesChangedCount; i += 1) {
      const from = readPathId(input, paths, "edgesChanged source");
      const to = readPathId(input, paths, "edgesChanged target");
      const count = input.varint();
      if (from === to) refuse(`self-edge on ${JSON.stringify(from)} in edgesChanged`);
      if (count < 1) refuse("edgesChanged count must be at least 1");
      edgesChanged.push([from, to, count]);
    }
    const docLinksAddedCount = input.count(2);
    const docLinksAdded: Array<[string, string]> = [];
    for (let i = 0; i < docLinksAddedCount; i += 1) {
      docLinksAdded.push([readPathId(input, paths, "docLinksAdded source"), readPathId(input, paths, "docLinksAdded target")]);
    }
    const dirsRenamedCount = input.count(2);
    const directoriesRenamed: Array<[string, string]> = [];
    for (let i = 0; i < dirsRenamedCount; i += 1) {
      const from = checkPath(input.text(), "renamed directory source");
      const to = checkPath(input.text(), "renamed directory target");
      if (from === to) refuse(`no-op directory rename on ${JSON.stringify(from)}`);
      directoriesRenamed.push([from, to]);
    }
    const modifiedCount = input.count(1);
    const modified: string[] = [];
    for (let i = 0; i < modifiedCount; i += 1) modified.push(readPathId(input, paths, "modified file"));
    deltas.push({
      born,
      dead,
      renamed,
      resized,
      rekinded,
      entries,
      bytesChanged,
      edgesAdded,
      edgesRemoved,
      edgesChanged,
      docLinksAdded,
      docLinksRemoved,
      directoriesRenamed,
      modified
    });
  }
  input.end();
  return { startStep, endStep, keyframe: { files, edges, docLinks }, deltas };
}

// ============================================================================
// ROWS_CHUNK codec (chunk-local symbol-name dictionary)
// ============================================================================

function writeRowReference(out: Out, ref: PackRowReference, pathTable: TableBuilder, nameTable: TableBuilder): void {
  const roleIdx = REFERENCE_ROLES.indexOf(ref.role);
  if (roleIdx < 0) refuse(`unknown reference role ${JSON.stringify(ref.role)}`);
  if (ref.toSymbol !== undefined && ref.to === undefined) refuse("a reference names toSymbol without to");
  if (ref.parameter !== undefined && ref.role !== "parameter") refuse("a non-parameter reference carries a parameter name");
  const mark =
    (ref.parameter !== undefined ? REF_MARK_PARAM : 0) |
    (ref.array === true ? REF_MARK_ARRAY : 0) |
    (ref.promise === true ? REF_MARK_PROMISE : 0) |
    (ref.to !== undefined ? REF_MARK_TO : 0) |
    (ref.toSymbol !== undefined ? REF_MARK_TO_SYMBOL : 0);
  out.byte(roleIdx);
  out.varint(mark);
  out.varint(nameTable.idOf(checkText(ref.type, "a reference type")));
  if (ref.parameter !== undefined) out.varint(nameTable.idOf(checkText(ref.parameter, "a parameter name")));
  if (ref.to !== undefined) out.varint(pathTable.idOf(checkPath(ref.to, "a reference target")));
  if (ref.toSymbol !== undefined) out.varint(nameTable.idOf(checkAnchor(ref.toSymbol, "a reference target symbol")));
}

function readRowReference(input: In, paths: readonly string[], names: readonly string[], tracker: NameTracker): PackRowReference {
  const roleIdx = input.byte();
  if (roleIdx >= REFERENCE_ROLES.length) refuse(`unknown reference role code ${roleIdx}`);
  const role = REFERENCE_ROLES[roleIdx];
  const mark = input.varint();
  if ((mark & ~REF_MARK_KNOWN) !== 0) refuse(`reference sets reserved mark bits (${mark})`);
  if ((mark & REF_MARK_TO_SYMBOL) !== 0 && (mark & REF_MARK_TO) === 0) refuse("reference names toSymbol without to");
  if ((mark & REF_MARK_PARAM) !== 0 && role !== "parameter") refuse("non-parameter reference carries a parameter name");
  const type = readNameId(input, names, "reference type", tracker);
  const ref: PackRowReference = { role, type };
  if (mark & REF_MARK_PARAM) ref.parameter = readNameId(input, names, "reference parameter", tracker);
  if (mark & REF_MARK_ARRAY) ref.array = true;
  if (mark & REF_MARK_PROMISE) ref.promise = true;
  if (mark & REF_MARK_TO) ref.to = readPathId(input, paths, "reference target");
  if (mark & REF_MARK_TO_SYMBOL) ref.toSymbol = checkAnchor(readNameId(input, names, "reference target symbol", tracker), "reference target symbol");
  return ref;
}

function writeRowSymbol(out: Out, sym: PackRowSymbol, pathTable: TableBuilder, nameTable: TableBuilder): void {
  if (sym.owner === "") refuse("a symbol's owner is marked and empty");
  if (sym.reducedParameters === "") refuse("a symbol's reduced parameters are marked and empty");
  const mark =
    (sym.text !== undefined ? SYMBOL_MARK_TEXT : 0) |
    (sym.flags.length > 0 ? SYMBOL_MARK_FLAGS : 0) |
    (sym.references.length > 0 ? SYMBOL_MARK_REFS : 0) |
    (sym.owner !== undefined ? SYMBOL_MARK_OWNER : 0) |
    (sym.reducedParameters !== undefined ? SYMBOL_MARK_PARAMETERS : 0);
  out.varint(nameTable.idOf(checkText(sym.name, "a symbol name")));
  out.varint(nameTable.idOf(checkAnchor(sym.slug, "a symbol slug")));
  out.varint(nameTable.idOf(checkText(sym.kind, "a symbol kind")));
  out.varint(mark);
  if (sym.text !== undefined) out.varint(checkCount(sym.text, "a symbol text id"));
  if (sym.flags.length > 0) {
    out.varint(sym.flags.length);
    for (const f of sym.flags) out.varint(nameTable.idOf(checkText(f, "a symbol flag")));
  }
  if (sym.owner !== undefined) out.varint(nameTable.idOf(checkText(sym.owner, "a symbol's owner")));
  if (sym.reducedParameters !== undefined) out.varint(nameTable.idOf(checkText(sym.reducedParameters, "a symbol's reduced parameters")));
  if (sym.references.length > 0) {
    out.varint(sym.references.length);
    for (const r of sym.references) writeRowReference(out, r, pathTable, nameTable);
  }
}

function readRowSymbol(input: In, paths: readonly string[], names: readonly string[], tracker: NameTracker): PackRowSymbol {
  const name = readNameId(input, names, "symbol name", tracker);
  const slug = checkAnchor(readNameId(input, names, "symbol slug", tracker), "symbol slug");
  const kind = readNameId(input, names, "symbol kind", tracker);
  const mark = input.varint();
  if ((mark & ~SYMBOL_MARK_KNOWN) !== 0) refuse(`symbol sets reserved symbolMark bits (${mark})`);
  const text = (mark & SYMBOL_MARK_TEXT) !== 0 ? input.varint() : undefined;
  const flags: string[] = [];
  if (mark & SYMBOL_MARK_FLAGS) {
    const n = input.count(1);
    if (n === 0) refuse("symbol marks flags present with zero flags");
    for (let i = 0; i < n; i += 1) flags.push(readNameId(input, names, "symbol flag", tracker));
  }
  const owner = (mark & SYMBOL_MARK_OWNER) !== 0 ? readNameId(input, names, "symbol owner", tracker) : undefined;
  if (owner === "") refuse("a symbol's owner is marked and empty");
  const reducedParameters = (mark & SYMBOL_MARK_PARAMETERS) !== 0 ? readNameId(input, names, "symbol reduced parameters", tracker) : undefined;
  if (reducedParameters === "") refuse("a symbol's reduced parameters are marked and empty");
  const references: PackRowReference[] = [];
  if (mark & SYMBOL_MARK_REFS) {
    const n = input.count(3);
    if (n === 0) refuse("symbol marks references present with zero references");
    for (let i = 0; i < n; i += 1) references.push(readRowReference(input, paths, names, tracker));
  }
  return {
    name, slug, kind, flags,
    ...(owner !== undefined ? { owner } : {}),
    ...(reducedParameters !== undefined ? { reducedParameters } : {}),
    references,
    ...(text !== undefined ? { text } : {})
  };
}

function writeDependencyRow(out: Out, dep: PackDependencyRow, pathTable: TableBuilder, nameTable: TableBuilder): void {
  if (dep.kind !== "import" && dep.kind !== "re-export") refuse(`unknown dependency kind ${JSON.stringify(dep.kind)}`);
  if (dep.toSymbol !== undefined && dep.to === undefined) refuse("a dependency names toSymbol without to");
  if (dep.symbols !== undefined && !Array.isArray(dep.symbols)) refuse("dependency symbols must be an array");
  const hasSymbols = dep.symbols !== undefined && dep.symbols.length > 0;
  const mark =
    (dep.kind === "re-export" ? DEP_MARK_REEXPORT : 0) |
    (dep.typeOnly === true ? DEP_MARK_TYPE_ONLY : 0) |
    (dep.basis !== undefined ? DEP_MARK_BASIS : 0) |
    (dep.from !== undefined ? DEP_MARK_FROM : 0) |
    (dep.to !== undefined ? DEP_MARK_TO : 0) |
    (dep.toSymbol !== undefined ? DEP_MARK_TO_SYMBOL : 0) |
    (hasSymbols ? DEP_MARK_SYMBOLS : 0);
  out.varint(nameTable.idOf(checkText(dep.label, "a dependency label")));
  out.varint(mark);
  if (dep.basis !== undefined) {
    const basisIdx = EDGE_BASES.indexOf(dep.basis);
    if (basisIdx < 0) refuse(`unknown dependency basis ${JSON.stringify(dep.basis)}`);
    out.byte(basisIdx);
  }
  if (dep.from !== undefined) out.varint(nameTable.idOf(checkAnchor(dep.from, "a dependency source symbol")));
  if (dep.to !== undefined) out.varint(pathTable.idOf(checkPath(dep.to, "a dependency target")));
  if (dep.toSymbol !== undefined) out.varint(nameTable.idOf(checkAnchor(dep.toSymbol, "a dependency target symbol")));
  if (hasSymbols) {
    out.varint(dep.symbols!.length);
    for (const s of dep.symbols!) out.varint(nameTable.idOf(checkText(s, "a dependency symbol")));
  }
}

function readDependencyRow(input: In, paths: readonly string[], names: readonly string[], tracker: NameTracker): PackDependencyRow {
  const label = readNameId(input, names, "dependency label", tracker);
  const mark = input.varint();
  if ((mark & ~DEP_MARK_KNOWN) !== 0) refuse(`dependency sets reserved mark bits (${mark})`);
  if ((mark & DEP_MARK_TO_SYMBOL) !== 0 && (mark & DEP_MARK_TO) === 0) refuse("dependency names toSymbol without to");
  const dep: PackDependencyRow = { label, kind: (mark & DEP_MARK_REEXPORT) !== 0 ? "re-export" : "import" };
  if (mark & DEP_MARK_TYPE_ONLY) dep.typeOnly = true;
  if (mark & DEP_MARK_BASIS) {
    const basisIdx = input.byte();
    if (basisIdx >= EDGE_BASES.length) refuse(`unknown dependency basis code ${basisIdx}`);
    dep.basis = EDGE_BASES[basisIdx];
  }
  if (mark & DEP_MARK_FROM) dep.from = checkAnchor(readNameId(input, names, "dependency source symbol", tracker), "dependency source symbol");
  if (mark & DEP_MARK_TO) dep.to = readPathId(input, paths, "dependency target");
  if (mark & DEP_MARK_TO_SYMBOL) dep.toSymbol = checkAnchor(readNameId(input, names, "dependency target symbol", tracker), "dependency target symbol");
  if (mark & DEP_MARK_SYMBOLS) {
    const n = input.count(1);
    if (n === 0) refuse("dependency marks symbols present with zero symbols");
    const symbols: string[] = [];
    for (let i = 0; i < n; i += 1) symbols.push(readNameId(input, names, "dependency symbol", tracker));
    dep.symbols = symbols;
  }
  return dep;
}

function writeEntryRow(out: Out, entry: PackEntryRow, pathTable: TableBuilder, nameTable: TableBuilder): void {
  const mark =
    (entry.symbol !== undefined ? ENTRY_MARK_SYMBOL : 0) |
    (entry.command !== undefined ? ENTRY_MARK_COMMAND : 0) |
    (entry.declarer !== undefined ? ENTRY_MARK_DECLARER : 0);
  out.varint(nameTable.idOf(checkText(entry.reason, "an entry reason")));
  out.varint(mark);
  if (entry.symbol !== undefined) out.varint(nameTable.idOf(checkText(entry.symbol, "an entry symbol")));
  if (entry.command !== undefined) out.varint(nameTable.idOf(checkText(entry.command, "an entry command")));
  if (entry.declarer !== undefined) out.varint(pathTable.idOf(checkPath(entry.declarer, "an entry declarer")));
}

function readEntryRow(input: In, paths: readonly string[], names: readonly string[], tracker: NameTracker): PackEntryRow {
  const reason = readNameId(input, names, "entry reason", tracker);
  const mark = input.varint();
  if ((mark & ~ENTRY_MARK_KNOWN) !== 0) refuse(`entry sets reserved mark bits (${mark})`);
  const entry: PackEntryRow = { reason };
  if (mark & ENTRY_MARK_SYMBOL) entry.symbol = readNameId(input, names, "entry symbol", tracker);
  if (mark & ENTRY_MARK_COMMAND) entry.command = readNameId(input, names, "entry command", tracker);
  if (mark & ENTRY_MARK_DECLARER) entry.declarer = readPathId(input, paths, "entry declarer");
  return entry;
}

function writeReExportRow(out: Out, reExport: PackReExportRow, pathTable: TableBuilder, nameTable: TableBuilder): void {
  const hasFlags = reExport.flags !== undefined && reExport.flags.length > 0;
  const mark =
    (reExport.slug !== undefined ? REEXPORT_MARK_SLUG : 0) |
    (reExport.from !== undefined ? REEXPORT_MARK_FROM : 0) |
    (reExport.fromLabel !== undefined ? REEXPORT_MARK_FROM_LABEL : 0) |
    (hasFlags ? REEXPORT_MARK_FLAGS : 0);
  out.varint(nameTable.idOf(checkText(reExport.name, "a re-export name")));
  out.varint(mark);
  if (reExport.slug !== undefined) out.varint(nameTable.idOf(checkAnchor(reExport.slug, "a re-export slug")));
  if (reExport.from !== undefined) out.varint(pathTable.idOf(checkPath(reExport.from, "a re-export origin")));
  if (reExport.fromLabel !== undefined) out.varint(nameTable.idOf(checkText(reExport.fromLabel, "a re-export label")));
  if (hasFlags) {
    out.varint(reExport.flags!.length);
    for (const f of reExport.flags!) out.varint(nameTable.idOf(checkText(f, "a re-export flag")));
  }
}

function readReExportRow(input: In, paths: readonly string[], names: readonly string[], tracker: NameTracker): PackReExportRow {
  const name = readNameId(input, names, "re-export name", tracker);
  const mark = input.varint();
  if ((mark & ~REEXPORT_MARK_KNOWN) !== 0) refuse(`re-export sets reserved mark bits (${mark})`);
  const reExport: PackReExportRow = { name };
  if (mark & REEXPORT_MARK_SLUG) reExport.slug = checkAnchor(readNameId(input, names, "re-export slug", tracker), "re-export slug");
  if (mark & REEXPORT_MARK_FROM) reExport.from = readPathId(input, paths, "re-export origin");
  if (mark & REEXPORT_MARK_FROM_LABEL) reExport.fromLabel = readNameId(input, names, "re-export label", tracker);
  if (mark & REEXPORT_MARK_FLAGS) {
    const n = input.count(1);
    if (n === 0) refuse("re-export marks flags present with zero flags");
    const flags: string[] = [];
    for (let i = 0; i < n; i += 1) flags.push(readNameId(input, names, "re-export flag", tracker));
    reExport.flags = flags;
  }
  return reExport;
}

interface NameTracker {
  nextNewId: number;
}

function readNameId(input: In, names: readonly string[], what: string, tracker: NameTracker): string {
  const id = input.varint();
  if (id >= names.length) refuse(`${what} name id ${id} exceeds chunk name table length ${names.length}`);
  if (id > tracker.nextNewId) refuse(`${what} name id ${id} is out of canonical first-met order (expected <= ${tracker.nextNewId})`);
  if (id === tracker.nextNewId) tracker.nextNewId += 1;
  return names[id];
}

function encodeRowsChunkPayload(
  startStep: number,
  endStep: number,
  keyframe: PackRows,
  deltas: readonly PackRowsChange[],
  pathTable: TableBuilder
): Uint8Array {
  const expectedDeltas = startStep === 0 ? endStep : endStep - startStep + 1;
  if (deltas.length !== expectedDeltas) {
    refuse(`rows chunk [${startStep}..${endStep}] expected ${expectedDeltas} deltas, got ${deltas.length}`);
  }
  const nameTable = new TableBuilder();
  const body = new Out();

  const sortedFiles = [...keyframe.entries()].sort(([a], [b]) => comparePaths(a, b));
  body.varint(sortedFiles.length);
  for (const [p, file] of sortedFiles) {
    body.varint(pathTable.idOf(checkPath(p, "a rows file path")));
    const authoredKind =
      file.authored === "none" ? FILE_ROWS_AUTHORED_NONE : file.authored === "unread" ? FILE_ROWS_AUTHORED_UNREAD : FILE_ROWS_AUTHORED_TEXT;
    const authoredTextId = authoredKind === FILE_ROWS_AUTHORED_TEXT ? checkCount(file.authored, "authored text id") : undefined;
    const mark =
      authoredKind |
      (file.symbols.length > 0 ? FILE_ROWS_HAS_SYMBOLS : 0) |
      (file.dependencies.length > 0 ? FILE_ROWS_HAS_DEPS : 0) |
      (file.entries.length > 0 ? FILE_ROWS_HAS_ENTRIES : 0) |
      (file.reExports.length > 0 ? FILE_ROWS_HAS_REEXPORTS : 0) |
      (file.citedBy.length > 0 ? FILE_ROWS_HAS_CITED_BY : 0);
    body.varint(mark);
    if (authoredTextId !== undefined) body.varint(authoredTextId);
    if (file.symbols.length > 0) {
      body.varint(file.symbols.length);
      for (const s of file.symbols) writeRowSymbol(body, s, pathTable, nameTable);
    }
    if (file.dependencies.length > 0) {
      body.varint(file.dependencies.length);
      for (const d of file.dependencies) writeDependencyRow(body, d, pathTable, nameTable);
    }
    if (file.entries.length > 0) {
      body.varint(file.entries.length);
      for (const e of file.entries) writeEntryRow(body, e, pathTable, nameTable);
    }
    if (file.reExports.length > 0) {
      body.varint(file.reExports.length);
      for (const r of file.reExports) writeReExportRow(body, r, pathTable, nameTable);
    }
    if (file.citedBy.length > 0) {
      body.varint(file.citedBy.length);
      for (const doc of file.citedBy) body.varint(pathTable.idOf(checkPath(doc, "a citing document")));
    }
  }

  body.varint(deltas.length);
  for (const delta of deltas) {
    body.varint(delta.symbolsGone.length);
    for (const [p, slug] of delta.symbolsGone) {
      body.varint(pathTable.idOf(checkPath(p, "symbolsGone path")));
      body.varint(nameTable.idOf(checkAnchor(slug, "symbolsGone slug")));
    }
    body.varint(delta.symbolsChanged.length);
    for (const [p, slug, sym] of delta.symbolsChanged) {
      body.varint(pathTable.idOf(checkPath(p, "symbolsChanged path")));
      body.varint(nameTable.idOf(checkAnchor(slug, "symbolsChanged slug")));
      writeRowSymbol(body, sym, pathTable, nameTable);
    }
    body.varint(delta.symbolsBorn.length);
    for (const [p, index, sym] of delta.symbolsBorn) {
      body.varint(pathTable.idOf(checkPath(p, "symbolsBorn path")));
      body.varint(checkCount(index, "symbolsBorn index"));
      writeRowSymbol(body, sym, pathTable, nameTable);
    }
    body.varint(delta.symbolsOrdered.length);
    for (const [p, slugs] of delta.symbolsOrdered) {
      body.varint(pathTable.idOf(checkPath(p, "symbolsOrdered path")));
      body.varint(slugs.length);
      for (const slug of slugs) body.varint(nameTable.idOf(checkAnchor(slug, "symbolsOrdered slug")));
    }
    body.varint(delta.entryLines.length);
    for (const [p, entries] of delta.entryLines) {
      body.varint(pathTable.idOf(checkPath(p, "entryLines path")));
      body.varint(entries.length);
      for (const e of entries) writeEntryRow(body, e, pathTable, nameTable);
    }
    body.varint(delta.dependencyLines.length);
    for (const [p, removed, added] of delta.dependencyLines) {
      body.varint(pathTable.idOf(checkPath(p, "dependencyLines path")));
      body.varint(removed.length);
      for (const idx of removed) body.varint(checkCount(idx, "dependencyLines removed index"));
      body.varint(added.length);
      for (const [idx, dep] of added) {
        body.varint(checkCount(idx, "dependencyLines added index"));
        writeDependencyRow(body, dep, pathTable, nameTable);
      }
    }
    body.varint(delta.reExports.length);
    for (const [p, reExports] of delta.reExports) {
      body.varint(pathTable.idOf(checkPath(p, "reExports path")));
      body.varint(reExports.length);
      for (const r of reExports) writeReExportRow(body, r, pathTable, nameTable);
    }
    body.varint(delta.citedBy.length);
    for (const [p, docs] of delta.citedBy) {
      body.varint(pathTable.idOf(checkPath(p, "citedBy path")));
      body.varint(docs.length);
      for (const doc of docs) body.varint(pathTable.idOf(checkPath(doc, "citedBy document")));
    }
    body.varint(delta.authored.length);
    for (const [p, words] of delta.authored) {
      body.varint(pathTable.idOf(checkPath(p, "authored path")));
      if (words === "none") {
        body.byte(FILE_ROWS_AUTHORED_NONE);
      } else if (words === "unread") {
        body.byte(FILE_ROWS_AUTHORED_UNREAD);
      } else {
        body.byte(FILE_ROWS_AUTHORED_TEXT);
        body.varint(checkCount(words, "authored text id"));
      }
    }
  }

  const out = new Out();
  out.varint(startStep);
  out.varint(endStep);
  out.varint(nameTable.items.length);
  for (const name of nameTable.items) out.text(name);
  out.bytes(body.done());
  return out.done();
}

function decodeRowsChunkPayload(
  raw: Uint8Array,
  expectedStart: number,
  expectedEnd: number,
  paths: readonly string[]
): DecodedRowsChunk {
  const input = new In(raw, `rows chunk [${expectedStart}..${expectedEnd}]`);
  const startStep = input.varint();
  const endStep = input.varint();
  if (startStep !== expectedStart || endStep !== expectedEnd) {
    refuse(`rows chunk header [${startStep}..${endStep}] does not match index [${expectedStart}..${expectedEnd}]`);
  }
  const nameCount = input.count(1);
  const names: string[] = [];
  const seenNames = new Set<string>();
  for (let i = 0; i < nameCount; i += 1) {
    const text = input.text();
    if (seenNames.has(text)) refuse(`duplicate chunk name ${JSON.stringify(text)}`);
    seenNames.add(text);
    names.push(text);
  }
  const tracker: NameTracker = { nextNewId: 0 };

  const fileCount = input.count(2);
  const keyframe: PackRows = new Map();
  let prevFile = "";
  for (let i = 0; i < fileCount; i += 1) {
    const p = readPathId(input, paths, "rows keyframe path");
    if (i > 0 && comparePaths(prevFile, p) >= 0) refuse(`rows keyframe files are out of strict path order at ${JSON.stringify(p)}`);
    prevFile = p;
    const mark = input.varint();
    if ((mark & ~FILE_ROWS_MARK_KNOWN) !== 0) refuse(`file rows sets reserved mark bits (${mark})`);
    const authoredKind = mark & FILE_ROWS_AUTHORED_MASK;
    let authored: PackAuthoredWords;
    if (authoredKind === FILE_ROWS_AUTHORED_NONE) authored = "none";
    else if (authoredKind === FILE_ROWS_AUTHORED_UNREAD) authored = "unread";
    else if (authoredKind === FILE_ROWS_AUTHORED_TEXT) authored = input.varint();
    else refuse(`invalid authored words kind ${authoredKind}`);
    const symbols: PackRowSymbol[] = [];
    if (mark & FILE_ROWS_HAS_SYMBOLS) {
      const n = input.count(4);
      if (n === 0) refuse("file rows marks symbols present with zero symbols");
      const seenSlugs = new Set<string>();
      for (let k = 0; k < n; k += 1) {
        const sym = readRowSymbol(input, paths, names, tracker);
        if (seenSlugs.has(sym.slug)) refuse(`duplicate symbol slug ${JSON.stringify(sym.slug)} in rows keyframe of ${JSON.stringify(p)}`);
        seenSlugs.add(sym.slug);
        symbols.push(sym);
      }
    }
    const dependencies: PackDependencyRow[] = [];
    if (mark & FILE_ROWS_HAS_DEPS) {
      const n = input.count(2);
      if (n === 0) refuse("file rows marks dependencies present with zero dependencies");
      for (let k = 0; k < n; k += 1) dependencies.push(readDependencyRow(input, paths, names, tracker));
    }
    const entries: PackEntryRow[] = [];
    if (mark & FILE_ROWS_HAS_ENTRIES) {
      const n = input.count(2);
      if (n === 0) refuse("file rows marks entries present with zero entries");
      for (let k = 0; k < n; k += 1) entries.push(readEntryRow(input, paths, names, tracker));
    }
    const reExports: PackReExportRow[] = [];
    if (mark & FILE_ROWS_HAS_REEXPORTS) {
      const n = input.count(2);
      if (n === 0) refuse("file rows marks reExports present with zero reExports");
      for (let k = 0; k < n; k += 1) reExports.push(readReExportRow(input, paths, names, tracker));
    }
    const citedBy: string[] = [];
    if (mark & FILE_ROWS_HAS_CITED_BY) {
      const n = input.count(1);
      if (n === 0) refuse("file rows marks citedBy present with zero documents");
      for (let k = 0; k < n; k += 1) citedBy.push(readPathId(input, paths, "rows keyframe citedBy"));
    }
    keyframe.set(p, { entries, symbols, dependencies, reExports, citedBy, authored });
  }

  const expectedDeltas = startStep === 0 ? endStep : endStep - startStep + 1;
  const deltaCount = input.count(9);
  if (deltaCount !== expectedDeltas) {
    refuse(`rows chunk [${startStep}..${endStep}] carries ${deltaCount} deltas, expected ${expectedDeltas}`);
  }
  const deltas: PackRowsChange[] = [];
  for (let d = 0; d < deltaCount; d += 1) {
    const goneCount = input.count(2);
    const symbolsGone: Array<[string, string]> = [];
    for (let i = 0; i < goneCount; i += 1) {
      symbolsGone.push([readPathId(input, paths, "symbolsGone path"), checkAnchor(readNameId(input, names, "symbolsGone slug", tracker), "symbolsGone slug")]);
    }
    const changedCount = input.count(6);
    const symbolsChanged: Array<[string, string, PackRowSymbol]> = [];
    for (let i = 0; i < changedCount; i += 1) {
      symbolsChanged.push([
        readPathId(input, paths, "symbolsChanged path"),
        checkAnchor(readNameId(input, names, "symbolsChanged slug", tracker), "symbolsChanged slug"),
        readRowSymbol(input, paths, names, tracker)
      ]);
    }
    const bornCount = input.count(6);
    const symbolsBorn: Array<[string, number, PackRowSymbol]> = [];
    for (let i = 0; i < bornCount; i += 1) {
      symbolsBorn.push([readPathId(input, paths, "symbolsBorn path"), input.varint(), readRowSymbol(input, paths, names, tracker)]);
    }
    const orderedCount = input.count(2);
    const symbolsOrdered: Array<[string, string[]]> = [];
    for (let i = 0; i < orderedCount; i += 1) {
      const p = readPathId(input, paths, "symbolsOrdered path");
      const n = input.count(1);
      const slugs: string[] = [];
      for (let k = 0; k < n; k += 1) slugs.push(checkAnchor(readNameId(input, names, "symbolsOrdered slug", tracker), "symbolsOrdered slug"));
      symbolsOrdered.push([p, slugs]);
    }
    const entryLinesCount = input.count(2);
    const entryLines: Array<[string, PackEntryRow[]]> = [];
    for (let i = 0; i < entryLinesCount; i += 1) {
      const p = readPathId(input, paths, "entryLines path");
      const n = input.count(2);
      const entries: PackEntryRow[] = [];
      for (let k = 0; k < n; k += 1) entries.push(readEntryRow(input, paths, names, tracker));
      entryLines.push([p, entries]);
    }
    const depLinesCount = input.count(3);
    const dependencyLines: Array<[string, number[], Array<[number, PackDependencyRow]>]> = [];
    for (let i = 0; i < depLinesCount; i += 1) {
      const p = readPathId(input, paths, "dependencyLines path");
      const remCount = input.count(1);
      const removed: number[] = [];
      for (let k = 0; k < remCount; k += 1) removed.push(input.varint());
      const addCount = input.count(3);
      const added: Array<[number, PackDependencyRow]> = [];
      for (let k = 0; k < addCount; k += 1) added.push([input.varint(), readDependencyRow(input, paths, names, tracker)]);
      dependencyLines.push([p, removed, added]);
    }
    const reExportsCount = input.count(2);
    const reExports: Array<[string, PackReExportRow[]]> = [];
    for (let i = 0; i < reExportsCount; i += 1) {
      const p = readPathId(input, paths, "reExports path");
      const n = input.count(2);
      const items: PackReExportRow[] = [];
      for (let k = 0; k < n; k += 1) items.push(readReExportRow(input, paths, names, tracker));
      reExports.push([p, items]);
    }
    const citedByCount = input.count(2);
    const citedBy: Array<[string, string[]]> = [];
    for (let i = 0; i < citedByCount; i += 1) {
      const p = readPathId(input, paths, "citedBy path");
      const n = input.count(1);
      const docs: string[] = [];
      for (let k = 0; k < n; k += 1) docs.push(readPathId(input, paths, "citedBy document"));
      citedBy.push([p, docs]);
    }
    const authoredCount = input.count(2);
    const authored: Array<[string, PackAuthoredWords]> = [];
    for (let i = 0; i < authoredCount; i += 1) {
      const p = readPathId(input, paths, "authored path");
      const kind = input.byte();
      if (kind === FILE_ROWS_AUTHORED_NONE) authored.push([p, "none"]);
      else if (kind === FILE_ROWS_AUTHORED_UNREAD) authored.push([p, "unread"]);
      else if (kind === FILE_ROWS_AUTHORED_TEXT) authored.push([p, input.varint()]);
      else refuse(`invalid authored words delta kind ${kind}`);
    }
    deltas.push({ symbolsGone, symbolsChanged, symbolsBorn, symbolsOrdered, entryLines, dependencyLines, reExports, citedBy, authored });
  }
  input.end();
  if (tracker.nextNewId !== names.length) {
    refuse(`rows chunk [${startStep}..${endStep}] carries ${names.length - tracker.nextNewId} unused chunk names`);
  }
  return { startStep, endStep, keyframe, deltas };
}

// ============================================================================
// WORDS_PART codec
// ============================================================================

function encodeWordsPartPayload(part: PackWordsDirectory): Uint8Array {
  const dir = checkFolder(part.directory, "a words directory");
  if (part.entries.length === 0) refuse(`words part ${JSON.stringify(dir)} must hold at least one text`);
  const sorted = part.entries
    .map(([id, text]): [number, string] => [checkCount(id, "a words text id"), checkText(text, "a words text")])
    .sort(([a], [b]) => a - b);
  const out = new Out();
  out.text(dir);
  out.varint(sorted.length);
  for (let i = 0; i < sorted.length; i += 1) {
    const [validId, text] = sorted[i];
    if (i > 0 && sorted[i - 1][0] === validId) refuse(`duplicate text id ${validId} in words part ${JSON.stringify(dir)}`);
    out.varint(validId);
    out.text(text);
  }
  return out.done();
}

function decodeWordsPartPayload(
  raw: Uint8Array,
  expectedDirectory: string,
  expectedCount: number
): Map<number, string> {
  const input = new In(raw, `words part ${JSON.stringify(expectedDirectory)}`);
  const dir = checkFolder(input.text(), "a words directory");
  if (dir !== expectedDirectory) refuse(`words part directory ${JSON.stringify(dir)} does not match index ${JSON.stringify(expectedDirectory)}`);
  const count = input.count(2);
  if (count === 0) refuse(`words part ${JSON.stringify(dir)} holds zero entries`);
  if (count !== expectedCount) refuse(`words part ${JSON.stringify(dir)} holds ${count} entries, index declares ${expectedCount}`);
  const out = new Map<number, string>();
  let prevId = -1;
  for (let i = 0; i < count; i += 1) {
    const id = input.varint();
    if (id <= prevId) refuse(`words part ${JSON.stringify(dir)} text ids are not in strict ascending order at ${id}`);
    prevId = id;
    out.set(id, input.text());
  }
  input.end();
  return out;
}

// ============================================================================
// INDEX frame & Footer codec
// ============================================================================

function writeFrameDesc(out: Out, desc: HistoryPackFrameDescriptor): void {
  out.varint53(desc.offset);
  out.varint(desc.storedLength);
  out.varint(desc.rawLength);
  out.varint(desc.flags);
  out.bytes(desc.sha256);
}

function readFrameDesc(input: In, indexOffset: number, what: string): HistoryPackFrameDescriptor {
  const offset = input.varint53();
  const storedLength = input.varint();
  const rawLength = input.varint();
  const flags = input.varint();
  // Copy the 32-byte digest out of the INDEX payload so the full INDEX buffer can be garbage-collected.
  const hash = input.slice(32).slice();
  const desc: HistoryPackFrameDescriptor = { offset, storedLength, rawLength, flags, sha256: hash };
  validateFrameDescriptor(desc, indexOffset, what);
  return desc;
}

function encodeIndexPayload(index: HistoryPackIndex): Uint8Array {
  const out = new Out();
  writeFrameDesc(out, index.head);
  out.varint(index.paths.length);
  for (const seg of index.paths) writeFrameDesc(out, seg);
  out.varint(index.shapeChunks.length);
  for (const chunk of index.shapeChunks) {
    out.varint(chunk.startStep);
    out.varint(chunk.endStep);
    writeFrameDesc(out, chunk.frame);
  }
  out.varint(index.rowsChunks.length);
  for (const chunk of index.rowsChunks) {
    out.varint(chunk.startStep);
    out.varint(chunk.endStep);
    writeFrameDesc(out, chunk.frame);
  }
  out.varint(index.wordsParts.length);
  for (const part of index.wordsParts) {
    out.text(checkFolder(part.directory, "a words directory"));
    const count = checkCount(part.textCount, "a words part textCount");
    if (count < 1) refuse(`words part ${JSON.stringify(part.directory)} declares zero entries`);
    out.varint(count);
    writeFrameDesc(out, part.frame);
  }
  return out.done();
}

function decodeIndexPayload(raw: Uint8Array, indexOffset: number, indexRawLength: number, fileBytes: number): HistoryPackIndex {
  const input = new In(raw, "the history index");
  const head = readFrameDesc(input, indexOffset, "the history head frame");

  const pathSegCount = input.count(36);
  if (pathSegCount === 0) refuse("the history index names zero path segments");
  const paths: HistoryPackFrameDescriptor[] = [];
  for (let i = 0; i < pathSegCount; i += 1) paths.push(readFrameDesc(input, indexOffset, `paths segment ${i}`));

  const shapeCount = input.count(38);
  if (shapeCount === 0) refuse("the history index names zero shape chunks");
  const shapeChunks: HistoryPackChunkDescriptor[] = [];
  for (let i = 0; i < shapeCount; i += 1) {
    const startStep = input.varint();
    const endStep = input.varint();
    if (endStep < startStep) refuse(`shape chunk ${i} ends (${endStep}) before it starts (${startStep})`);
    if (endStep - startStep + 1 > MAX_HISTORY_CHUNK_STEPS) {
      refuse(`shape chunk ${i} spans ${endStep - startStep + 1} steps, past the limit ${MAX_HISTORY_CHUNK_STEPS}`);
    }
    if (i === 0) {
      if (startStep !== 0) refuse(`first shape chunk starts at step ${startStep}, expected 0`);
    } else if (startStep !== shapeChunks[i - 1].endStep + 1) {
      refuse(`shape chunk ${i} starts at step ${startStep}, expected ${shapeChunks[i - 1].endStep + 1}`);
    }
    shapeChunks.push({ startStep, endStep, frame: readFrameDesc(input, indexOffset, `shape chunk ${i}`) });
  }

  const rowsCount = input.count(38);
  if (rowsCount !== shapeCount) refuse(`history index names ${rowsCount} rows chunks, expected ${shapeCount}`);
  const rowsChunks: HistoryPackChunkDescriptor[] = [];
  for (let i = 0; i < rowsCount; i += 1) {
    const startStep = input.varint();
    const endStep = input.varint();
    if (startStep !== shapeChunks[i].startStep || endStep !== shapeChunks[i].endStep) {
      refuse(`rows chunk ${i} span [${startStep}..${endStep}] does not match shape chunk [${shapeChunks[i].startStep}..${shapeChunks[i].endStep}]`);
    }
    rowsChunks.push({ startStep, endStep, frame: readFrameDesc(input, indexOffset, `rows chunk ${i}`) });
  }

  const wordsCount = input.count(38);
  const wordsParts: HistoryPackWordsDescriptor[] = [];
  for (let i = 0; i < wordsCount; i += 1) {
    const directory = checkFolder(input.text(), "a words directory");
    if (i > 0 && comparePaths(wordsParts[i - 1].directory, directory) >= 0) {
      refuse(`words directories are not in strict order at ${JSON.stringify(directory)}`);
    }
    const textCount = input.varint();
    const frame = readFrameDesc(input, indexOffset, `words part ${JSON.stringify(directory)}`);
    if (textCount < 1) refuse(`words part ${JSON.stringify(directory)} declares zero entries`);
    if (textCount * 2 > frame.rawLength) {
      refuse(`words part ${JSON.stringify(directory)} declares ${textCount} entries in ${frame.rawLength} raw bytes`);
    }
    wordsParts.push({ directory, textCount, frame });
  }
  input.end();

  // Verify non-overlapping active frames and global inflation bound across all active frames.
  const active: HistoryPackFrameDescriptor[] = [
    head,
    ...paths,
    ...shapeChunks.map((c) => c.frame),
    ...rowsChunks.map((c) => c.frame),
    ...wordsParts.map((w) => w.frame)
  ];
  let totalRaw = indexRawLength;
  const maxTotalRaw = inflationBound(fileBytes);
  const intervals: Array<[start: number, end: number]> = [];
  for (const frame of active) {
    totalRaw += frame.rawLength;
    if (totalRaw > maxTotalRaw) {
      refuse(`the history pack's active frames declare ${totalRaw} uncompressed bytes, past the bound ${maxTotalRaw} for a ${fileBytes}-byte file`);
    }
    intervals.push([frame.offset, frame.offset + FRAME_HEADER + frame.storedLength]);
  }
  intervals.sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < intervals.length; i += 1) {
    if (intervals[i][0] < intervals[i - 1][1]) {
      refuse(`overlapping active frames in history index at byte ${intervals[i][0]}`);
    }
  }
  return { head, paths, shapeChunks, rowsChunks, wordsParts };
}

function encodeHeader(): Uint8Array {
  const out = new Out();
  out.bytes(HISTORY_SIGNATURE);
  out.u32(HISTORY_PACK_VERSION);
  return out.done();
}

function encodeFooter(indexOffset: number, indexFrameBytes: number, indexSha256: Uint8Array): Uint8Array {
  const out = new Out();
  out.bytes(HISTORY_FOOTER_SIGNATURE);
  out.u32(HISTORY_PACK_VERSION);
  out.u64(indexOffset);
  out.u32(indexFrameBytes);
  out.bytes(indexSha256);
  return out.done();
}

function parseHeader(header: Uint8Array): void {
  if (header.length !== HISTORY_HEADER_BYTES) refuse("the history file is shorter than its header");
  if (equalBytes(header.subarray(0, 8), SCAN_SIGNATURE)) {
    refuse("these bytes are a Live Documentation scan, not a history");
  }
  if (!equalBytes(header.subarray(0, 8), HISTORY_SIGNATURE)) {
    refuse("these bytes do not begin with the history pack signature");
  }
  const version = u32At(header, 8);
  if (version !== HISTORY_PACK_VERSION) {
    refuse(`history pack version is ${version}; this reader reads ${HISTORY_PACK_VERSION}`);
  }
}

function parseFooter(footer: Uint8Array, fileBytes: number): HistoryPackFooter {
  if (footer.length !== HISTORY_FOOTER_BYTES) refuse("the history file is shorter than its footer");
  if (!equalBytes(footer.subarray(0, 8), HISTORY_FOOTER_SIGNATURE)) {
    refuse("the history file does not end with a valid history footer");
  }
  const version = u32At(footer, 8);
  if (version !== HISTORY_PACK_VERSION) {
    refuse(`history footer version is ${version}; this reader reads ${HISTORY_PACK_VERSION}`);
  }
  const indexOffset = u64At(footer, 12, "the history footer");
  const indexFrameBytes = u32At(footer, 20);
  const indexSha256 = footer.slice(24, 56);
  if (indexOffset < HISTORY_HEADER_BYTES) refuse("the history footer indexOffset lies inside the file header");
  if (indexFrameBytes < FRAME_HEADER || indexFrameBytes > FRAME_HEADER + MAX_SECTION) {
    refuse(`the history footer indexFrameBytes (${indexFrameBytes}) is out of bounds`);
  }
  if (indexOffset + indexFrameBytes !== fileBytes - HISTORY_FOOTER_BYTES) {
    refuse("the history footer index span does not meet the footer (file truncated or trailing bytes present)");
  }
  return { version, indexOffset, indexFrameBytes, indexSha256 };
}

// ============================================================================
// Writing, appending, and windowing
// ============================================================================

function checkActiveInflationBound(index: HistoryPackIndex, indexRawLength: number, totalBytes: number): void {
  const maxTotalRaw = inflationBound(totalBytes);
  let totalRaw = indexRawLength + index.head.rawLength;
  for (const seg of index.paths) totalRaw += seg.rawLength;
  for (const chunk of index.shapeChunks) totalRaw += chunk.frame.rawLength;
  for (const chunk of index.rowsChunks) totalRaw += chunk.frame.rawLength;
  for (const part of index.wordsParts) totalRaw += part.frame.rawLength;
  if (totalRaw > maxTotalRaw) {
    refuse(`the history pack's active frames declare ${totalRaw} uncompressed bytes, past the bound ${maxTotalRaw} for a ${totalBytes}-byte file`);
  }
}

/** Writes a complete, self-contained `history.fpk` binary from base + steps + words. */
export async function writeHistoryPack(
  input: HistoryPackInput,
  options: { chunkSteps?: number } = {}
): Promise<Result<Uint8Array>> {
  return settle(async () => {
    const chunkSteps = options.chunkSteps ?? HISTORY_CHUNK_STEPS;
    if (!Number.isInteger(chunkSteps) || chunkSteps < 1 || chunkSteps > MAX_HISTORY_CHUNK_STEPS) {
      refuse(`chunkSteps must be an integer between 1 and ${MAX_HISTORY_CHUNK_STEPS}, got ${chunkSteps}`);
    }

    const pathTable = new TableBuilder();
    const archetypeTable = new TableBuilder();
    const commits: HistoryCommitInfo[] = [input.base.commit, ...input.steps.map((s) => s.commit)];

    const headerBytes = encodeHeader();
    const parts: Uint8Array[] = [headerBytes];
    let offset = headerBytes.length;

    const pushFrame = async (kind: number, raw: Uint8Array): Promise<HistoryPackFrameDescriptor> => {
      const encoded = await encodeFrame(kind, raw, offset);
      parts.push(encoded.bytes);
      offset += encoded.bytes.length;
      return encoded.descriptor;
    };

    // Build chunks in step order, advancing shape & rows to emit keyframes every chunkSteps.
    const shapeChunks: HistoryPackChunkDescriptor[] = [];
    const rowsChunks: HistoryPackChunkDescriptor[] = [];

    const currentShape = cloneShape(input.base.shape);
    let currentRows: PackRows = new Map(input.base.rows);
    const currentOwn = new Set<string>();
    const totalSteps = input.steps.length;

    for (let startStep = 0; startStep <= totalSteps; startStep += chunkSteps) {
      const endStep = Math.min(totalSteps, startStep + chunkSteps - 1);
      const chunkShapeDeltas: PackShapeChange[] = [];
      const chunkRowsDeltas: PackRowsChange[] = [];

      if (startStep > 0) {
        const boundary = input.steps[startStep - 1];
        applyPackShapeChangeInPlace(currentShape, boundary.shapeDelta);
        currentRows = applyPackRowsChangeInPlace(currentRows, boundary.shapeDelta, boundary.rowsDelta, currentOwn);
        chunkShapeDeltas.push(boundary.shapeDelta);
        chunkRowsDeltas.push(boundary.rowsDelta);
      }

      const keyframeShape = cloneShape(currentShape);
      const keyframeRows: PackRows = new Map(currentRows);
      currentOwn.clear();

      for (let step = startStep + 1; step <= endStep; step += 1) {
        const entry = input.steps[step - 1];
        applyPackShapeChangeInPlace(currentShape, entry.shapeDelta);
        currentRows = applyPackRowsChangeInPlace(currentRows, entry.shapeDelta, entry.rowsDelta, currentOwn);
        chunkShapeDeltas.push(entry.shapeDelta);
        chunkRowsDeltas.push(entry.rowsDelta);
      }

      const shapeDesc = await pushFrame(
        FRAME_SHAPE_CHUNK,
        encodeShapeChunkPayload(startStep, endStep, keyframeShape, chunkShapeDeltas, pathTable, archetypeTable)
      );
      shapeChunks.push({ startStep, endStep, frame: shapeDesc });

      const rowsDesc = await pushFrame(
        FRAME_ROWS_CHUNK,
        encodeRowsChunkPayload(startStep, endStep, keyframeRows, chunkRowsDeltas, pathTable)
      );
      rowsChunks.push({ startStep, endStep, frame: rowsDesc });
    }

    // Words parts sorted strictly by directory.
    const sortedWords = [...input.words].sort((a, b) => comparePaths(a.directory, b.directory));
    const wordsParts: HistoryPackWordsDescriptor[] = [];
    for (let i = 0; i < sortedWords.length; i += 1) {
      const w = sortedWords[i];
      if (i > 0 && sortedWords[i - 1].directory === w.directory) {
        refuse(`duplicate words directory ${JSON.stringify(w.directory)}`);
      }
      if (w.entries.length === 0) continue;
      const desc = await pushFrame(FRAME_WORDS_PART, encodeWordsPartPayload(w));
      wordsParts.push({ directory: w.directory, textCount: w.entries.length, frame: desc });
    }

    // PATHS segment (written after chunks so all interned paths/archetypes are populated).
    const pathsDesc = await pushFrame(FRAME_PATHS, encodePathsSegmentPayload(pathTable.items, archetypeTable.items));

    // HEAD frame
    const headDesc = await pushFrame(FRAME_HEAD, encodeHeadFramePayload(input.lens, input.source, input.window, commits));

    // INDEX frame + Footer
    const index: HistoryPackIndex = { head: headDesc, paths: [pathsDesc], shapeChunks, rowsChunks, wordsParts };
    const indexOffset = offset;
    const indexEncoded = await encodeFrame(FRAME_INDEX, encodeIndexPayload(index), indexOffset);
    parts.push(indexEncoded.bytes);
    parts.push(encodeFooter(indexOffset, indexEncoded.bytes.length, indexEncoded.descriptor.sha256));
    const result = concat(parts);
    checkActiveInflationBound(index, indexEncoded.descriptor.rawLength, result.byteLength);
    return result;
  });
}

/**
 * Pure append-only continuation of an existing `history.fpk`: verifies the existing pack, leaves all bytes
 * `[0..existingSize)` untouched, and produces `tailBytes` to append at `existingSize` carrying only the new path
 * segment, new tail chunks, modified words parts, updated `HEAD`, updated `INDEX`, and updated 56-byte footer.
 */
export async function appendHistoryPack(
  existing: ByteRangeSource,
  addition: HistoryPackAppendInput,
  options: { chunkSteps?: number } = {}
): Promise<
  Result<{
    appendedOffset: number;
    tailBytes: Uint8Array;
    totalBytes: number;
    footer: HistoryPackFooter;
    shouldCompact: boolean;
  }>
> {
  return settle(async () => {
    const chunkSteps = options.chunkSteps ?? HISTORY_CHUNK_STEPS;
    if (!Number.isInteger(chunkSteps) || chunkSteps < 1 || chunkSteps > MAX_HISTORY_CHUNK_STEPS) {
      refuse(`chunkSteps must be an integer between 1 and ${MAX_HISTORY_CHUNK_STEPS}, got ${chunkSteps}`);
    }

    const opened = await openHistoryPack(existing);
    if (!opened.ok) refuse(opened.reason);
    const reader = opened.value;

    const validAdditionLens = validateLens(addition.lens);
    if (validAdditionLens.key !== reader.head.lens.key) {
      refuse(`cannot append history under lens ${JSON.stringify(validAdditionLens.key)} onto existing lens ${JSON.stringify(reader.head.lens.key)}`);
    }

    const existingSize = reader.fileBytesSize;
    const prevLastStep = reader.stepCount;
    const commits: HistoryCommitInfo[] = [...reader.commits, ...addition.steps.map((s) => s.commit)];

    const pathTable = new TableBuilder(reader.paths);
    const archetypeTable = new TableBuilder(reader.archetypes);
    const existingPathCount = reader.paths.length;
    const existingArchetypeCount = reader.archetypes.length;

    const parts: Uint8Array[] = [];
    let offset = existingSize;

    const pushFrame = async (kind: number, raw: Uint8Array): Promise<HistoryPackFrameDescriptor> => {
      const encoded = await encodeFrame(kind, raw, offset);
      parts.push(encoded.bytes);
      offset += encoded.bytes.length;
      return encoded.descriptor;
    };

    const shapeChunks = [...reader.index.shapeChunks];
    const rowsChunks = [...reader.index.rowsChunks];

    if (addition.steps.length > 0) {
      const currentShape = cloneShape(await reader.shapeAt(prevLastStep));
      let currentRows: PackRows = new Map(await reader.rowsAt(prevLastStep));
      const currentOwn = new Set<string>();
      const newFirst = prevLastStep + 1;
      const newLast = prevLastStep + addition.steps.length;

      for (let startStep = newFirst; startStep <= newLast; startStep += chunkSteps) {
        const endStep = Math.min(newLast, startStep + chunkSteps - 1);
        const chunkShapeDeltas: PackShapeChange[] = [];
        const chunkRowsDeltas: PackRowsChange[] = [];

        const boundary = addition.steps[startStep - newFirst];
        applyPackShapeChangeInPlace(currentShape, boundary.shapeDelta);
        currentRows = applyPackRowsChangeInPlace(currentRows, boundary.shapeDelta, boundary.rowsDelta, currentOwn);
        chunkShapeDeltas.push(boundary.shapeDelta);
        chunkRowsDeltas.push(boundary.rowsDelta);

        const keyframeShape = cloneShape(currentShape);
        const keyframeRows: PackRows = new Map(currentRows);
        currentOwn.clear();

        for (let step = startStep + 1; step <= endStep; step += 1) {
          const entry = addition.steps[step - newFirst];
          applyPackShapeChangeInPlace(currentShape, entry.shapeDelta);
          currentRows = applyPackRowsChangeInPlace(currentRows, entry.shapeDelta, entry.rowsDelta, currentOwn);
          chunkShapeDeltas.push(entry.shapeDelta);
          chunkRowsDeltas.push(entry.rowsDelta);
        }

        const shapeDesc = await pushFrame(
          FRAME_SHAPE_CHUNK,
          encodeShapeChunkPayload(startStep, endStep, keyframeShape, chunkShapeDeltas, pathTable, archetypeTable)
        );
        shapeChunks.push({ startStep, endStep, frame: shapeDesc });

        const rowsDesc = await pushFrame(
          FRAME_ROWS_CHUNK,
          encodeRowsChunkPayload(startStep, endStep, keyframeRows, chunkRowsDeltas, pathTable)
        );
        rowsChunks.push({ startStep, endStep, frame: rowsDesc });
      }
    }

    // Merge modified words directories while preserving untouched directory frames at their existing byte offsets.
    const wordsMap = new Map<string, HistoryPackWordsDescriptor>(
      reader.index.wordsParts.map((part) => [part.directory, part])
    );
    const seenModified = new Set<string>();
    for (const mod of addition.modifiedWords) {
      const dir = checkFolder(mod.directory, "a modified words directory");
      if (seenModified.has(dir)) refuse(`duplicate modified words directory ${JSON.stringify(dir)}`);
      seenModified.add(dir);
      if (mod.entries.length === 0) {
        wordsMap.delete(dir);
      } else {
        const desc = await pushFrame(FRAME_WORDS_PART, encodeWordsPartPayload({ directory: dir, entries: mod.entries }));
        wordsMap.set(dir, { directory: dir, textCount: mod.entries.length, frame: desc });
      }
    }
    const wordsParts = [...wordsMap.values()].sort((a, b) => comparePaths(a.directory, b.directory));

    // Append a PATHS segment only if new paths or archetypes were interned.
    const pathSegments = [...reader.index.paths];
    const newPaths = pathTable.items.slice(existingPathCount);
    const newArchetypes = archetypeTable.items.slice(existingArchetypeCount);
    if (newPaths.length > 0 || newArchetypes.length > 0) {
      const segDesc = await pushFrame(FRAME_PATHS, encodePathsSegmentPayload(newPaths, newArchetypes));
      pathSegments.push(segDesc);
    }

    const headDesc = await pushFrame(FRAME_HEAD, encodeHeadFramePayload(addition.lens, addition.source, addition.window, commits));
    const index: HistoryPackIndex = { head: headDesc, paths: pathSegments, shapeChunks, rowsChunks, wordsParts };
    const indexOffset = offset;
    const indexEncoded = await encodeFrame(FRAME_INDEX, encodeIndexPayload(index), indexOffset);
    parts.push(indexEncoded.bytes);
    const footerBytes = encodeFooter(indexOffset, indexEncoded.bytes.length, indexEncoded.descriptor.sha256);
    parts.push(footerBytes);

    const tailBytes = concat(parts);
    const totalBytes = existingSize + tailBytes.length;
    checkActiveInflationBound(index, indexEncoded.descriptor.rawLength, totalBytes);

    // Signal compaction when unreachable superseded bytes exceed 25% of file size or > 16 small tail chunks accumulate.
    const liveBytes =
      HISTORY_HEADER_BYTES +
      HISTORY_FOOTER_BYTES +
      indexEncoded.bytes.length +
      FRAME_HEADER +
      headDesc.storedLength +
      pathSegments.reduce((s, d) => s + FRAME_HEADER + d.storedLength, 0) +
      shapeChunks.reduce((s, c) => s + FRAME_HEADER + c.frame.storedLength, 0) +
      rowsChunks.reduce((s, c) => s + FRAME_HEADER + c.frame.storedLength, 0) +
      wordsParts.reduce((s, w) => s + FRAME_HEADER + w.frame.storedLength, 0);
    const smallChunks = shapeChunks.filter((c) => c.endStep - c.startStep + 1 < Math.floor(chunkSteps / 2)).length;
    const shouldCompact = totalBytes - liveBytes > totalBytes * 0.25 || smallChunks > 16;

    return {
      appendedOffset: existingSize,
      tailBytes,
      totalBytes,
      footer: {
        version: HISTORY_PACK_VERSION,
        indexOffset,
        indexFrameBytes: indexEncoded.bytes.length,
        indexSha256: indexEncoded.descriptor.sha256
      },
      shouldCompact
    };
  });
}

function directoryOfPath(filePath: string): string {
  const slash = filePath.lastIndexOf("/");
  return slash < 0 ? "" : filePath.slice(0, slash);
}

/**
 * Re-packs a suffix `[startStep..stepCount]` of an open `history.fpk` into a standalone re-based `history.fpk`
 * containing only the windowed commits, re-keyframed chunks, and only the prose texts referenced inside that slice.
 */
export async function windowHistoryPack(
  reader: HistoryPackReader,
  startStep: number,
  window?: HistoryWindowInfo,
  options: { chunkSteps?: number } = {}
): Promise<Result<Uint8Array>> {
  return settle(async () => {
    if (!Number.isInteger(startStep) || startStep < 0 || startStep > reader.stepCount) {
      refuse(`window startStep ${startStep} is out of range [0..${reader.stepCount}]`);
    }
    const baseShape = await reader.shapeAt(startStep);
    const baseRows = await reader.rowsAt(startStep);
    const steps: HistoryPackStepInput[] = [];

    // Track every (directory, textId) referenced by rows within the exported slice.
    const referencedByDir = new Map<string, Set<number>>();
    const recordFileRows = (filePath: string, file: PackFileRows): void => {
      const dir = directoryOfPath(filePath);
      const add = (id: number): void => {
        let set = referencedByDir.get(dir);
        if (!set) {
          set = new Set();
          referencedByDir.set(dir, set);
        }
        set.add(id);
      };
      if (typeof file.authored === "number") add(file.authored);
      for (const sym of file.symbols) {
        if (sym.text !== undefined) add(sym.text);
      }
    };
    for (const [p, f] of baseRows) recordFileRows(p, f);

    let rollingRows: PackRows = new Map(baseRows);
    const rollingOwn = new Set<string>();
    const recordId = (filePath: string, id: number): void => {
      const dir = directoryOfPath(filePath);
      let set = referencedByDir.get(dir);
      if (!set) {
        set = new Set();
        referencedByDir.set(dir, set);
      }
      set.add(id);
    };
    for (let step = startStep + 1; step <= reader.stepCount; step += 1) {
      const chunkIdx = reader.chunkIndexOf(step);
      const [sChunk, rChunk] = await Promise.all([reader.shapeChunk(chunkIdx), reader.rowsChunk(chunkIdx)]);
      const deltaIdx = step - Math.max(1, sChunk.startStep);
      const shapeDelta = sChunk.deltas[deltaIdx];
      const rowsDelta = rChunk.deltas[deltaIdx];
      rollingRows = applyPackRowsChangeInPlace(rollingRows, shapeDelta, rowsDelta, rollingOwn);
      for (const [from, to] of shapeDelta.renamed) {
        if (directoryOfPath(from) === directoryOfPath(to)) continue;
        const moved = rollingRows.get(to);
        if (moved) recordFileRows(to, moved);
      }
      for (const [p, words] of rowsDelta.authored) {
        if (typeof words === "number") recordId(p, words);
      }
      for (const [p, , sym] of rowsDelta.symbolsChanged) {
        if (sym.text !== undefined) recordId(p, sym.text);
      }
      for (const [p, , sym] of rowsDelta.symbolsBorn) {
        if (sym.text !== undefined) recordId(p, sym.text);
      }
      steps.push({ commit: reader.commits[step], shapeDelta, rowsDelta });
    }

    const words: PackWordsDirectory[] = [];
    for (const dir of [...referencedByDir.keys()].sort(comparePaths)) {
      const neededIds = referencedByDir.get(dir)!;
      const available = await reader.wordsForDirectory(dir);
      const entries: Array<[number, string]> = [];
      for (const id of [...neededIds].sort((a, b) => a - b)) {
        const text = available.get(id);
        if (text !== undefined) entries.push([id, text]);
      }
      if (entries.length > 0) words.push({ directory: dir, entries });
    }

    const built = await writeHistoryPack(
      {
        lens: reader.head.lens,
        source: reader.head.source,
        window: window ?? reader.head.window,
        base: { commit: reader.commits[startStep], shape: baseShape, rows: baseRows },
        steps,
        words
      },
      options
    );
    if (!built.ok) refuse(built.reason);
    return built.value;
  });
}

// ============================================================================
// Reading (lazy random-access reader)
// ============================================================================

/** Reads and validates only the 12-byte header and 56-byte footer (used for O(1) continuation checks). */
export async function readHistoryPackFooter(
  source: ByteRangeSource
): Promise<Result<{ fileBytes: number; footer: HistoryPackFooter }>> {
  return settle(async () => {
    const fileBytes = await source.size();
    if (!Number.isSafeInteger(fileBytes) || fileBytes < HISTORY_HEADER_BYTES + HISTORY_FOOTER_BYTES) {
      refuse(`the history file (${fileBytes} bytes) is too short to hold a header and footer`);
    }
    const [header, footerBytes] = await Promise.all([
      source.read(0, HISTORY_HEADER_BYTES),
      source.read(fileBytes - HISTORY_FOOTER_BYTES, HISTORY_FOOTER_BYTES)
    ]);
    parseHeader(header);
    const footer = parseFooter(footerBytes, fileBytes);
    return { fileBytes, footer };
  });
}

/**
 * Opens a `history.fpk` lazily over `source`: reads and verifies only the Header, Footer, `INDEX`, `HEAD`, and `PATHS`
 * frames (zero `SHAPE_CHUNK`, `ROWS_CHUNK`, or `WORDS_PART` reads until asked).
 */
export async function openHistoryPack(source: ByteRangeSource): Promise<Result<HistoryPackReader>> {
  return settle(async () => {
    const fileBytes = await source.size();
    if (!Number.isSafeInteger(fileBytes) || fileBytes < HISTORY_HEADER_BYTES + HISTORY_FOOTER_BYTES) {
      refuse(`the history file (${fileBytes} bytes) is too short to hold a header and footer`);
    }

    let rangeReads = 0;
    let bytesRead = 0;
    let inflatedBytes = 0;
    const maxInflated = inflationBound(fileBytes);

    const readSlice = async (offset: number, length: number, what: string): Promise<Uint8Array> => {
      checkRangeArgs(offset, length, fileBytes);
      rangeReads += 1;
      const chunk = await source.read(offset, length);
      if (chunk.byteLength !== length) refuse(`${what}: source returned ${chunk.byteLength} bytes, expected ${length}`);
      bytesRead += chunk.byteLength;
      return chunk;
    };

    const [header, footerBytes] = await Promise.all([
      readSlice(0, HISTORY_HEADER_BYTES, "the history header"),
      readSlice(fileBytes - HISTORY_FOOTER_BYTES, HISTORY_FOOTER_BYTES, "the history footer")
    ]);
    parseHeader(header);
    const footer = parseFooter(footerBytes, fileBytes);

    const indexFrameBytes = await readSlice(footer.indexOffset, footer.indexFrameBytes, "the history index");
    const indexDecoded = await decodeFrameBytes(indexFrameBytes, FRAME_INDEX, null, "the history index", {
      expectedSha256: footer.indexSha256,
      maxRawLength: Math.min(MAX_SECTION, maxInflated)
    });
    inflatedBytes += indexDecoded.rawLength;
    if (inflatedBytes > maxInflated) refuse("the history index exceeds the file's inflation bound");

    const index = decodeIndexPayload(indexDecoded.raw, footer.indexOffset, indexDecoded.rawLength, fileBytes);
    const totalCommits = index.shapeChunks[index.shapeChunks.length - 1].endStep + 1;

    const readDescriptorFrame = async (
      desc: HistoryPackFrameDescriptor,
      kind: number,
      what: string
    ): Promise<Uint8Array> => {
      const frameBytes = await readSlice(desc.offset, FRAME_HEADER + desc.storedLength, what);
      const decoded = await decodeFrameBytes(frameBytes, kind, desc, what);
      inflatedBytes += decoded.rawLength;
      if (inflatedBytes > maxInflated) refuse(`inflated history bytes (${inflatedBytes}) exceed bound ${maxInflated}`);
      return decoded.raw;
    };

    const [headRaw, ...pathRaws] = await Promise.all([
      readDescriptorFrame(index.head, FRAME_HEAD, "the history head"),
      ...index.paths.map((desc, i) => readDescriptorFrame(desc, FRAME_PATHS, `paths segment ${i}`))
    ]);
    const { lens, source: sourceInfo, window, commits } = decodeHeadFramePayload(headRaw, totalCommits);

    const paths: string[] = [];
    const archetypes: string[] = [];
    const seenPaths = new Set<string>();
    const seenArchetypes = new Set<string>();
    const pathBudget = { left: maxInflated };
    for (let i = 0; i < pathRaws.length; i += 1) {
      const seg = decodePathsSegmentPayload(pathRaws[i], seenPaths, seenArchetypes, pathBudget);
      for (const p of seg.paths) paths.push(p);
      for (const a of seg.archetypes) archetypes.push(a);
    }

    const head: HistoryPackHead = {
      version: HISTORY_PACK_VERSION,
      lens,
      source: sourceInfo,
      ...(window ? { window } : {}),
      commits: commits.length,
      first: commits[0],
      last: commits[commits.length - 1]
    };

    const stepCount = commits.length - 1;
    const wordsByDir = new Map<string, HistoryPackWordsDescriptor>(
      index.wordsParts.map((part) => [part.directory, part])
    );
    const wordsDirectories = index.wordsParts.map((part) => part.directory);

    const shapeCache = new Map<number, DecodedShapeChunk>();
    const shapeInFlight = new Map<number, Promise<DecodedShapeChunk>>();
    const rowsCache = new Map<number, DecodedRowsChunk>();
    const rowsInFlight = new Map<number, Promise<DecodedRowsChunk>>();
    const wordsCache = new Map<string, ReadonlyMap<number, string>>();
    const wordsInFlight = new Map<string, Promise<ReadonlyMap<number, string>>>();

    const checkStepRange = (step: number): void => {
      if (!Number.isInteger(step) || step < 0 || step > stepCount) {
        throw new RangeError(`the history has steps 0 to ${stepCount}; requested ${step}`);
      }
    };

    const chunkIndexOf = (step: number): number => {
      checkStepRange(step);
      let lo = 0;
      let hi = index.shapeChunks.length - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >>> 1;
        const c = index.shapeChunks[mid];
        if (step < c.startStep) hi = mid - 1;
        else if (step > c.endStep) lo = mid + 1;
        else return mid;
      }
      refuse(`no chunk covers step ${step}`);
    };

    const loadShapeChunk = (chunkIndex: number): Promise<DecodedShapeChunk> => {
      const cached = shapeCache.get(chunkIndex);
      if (cached) return Promise.resolve(cached);
      const pending = shapeInFlight.get(chunkIndex);
      if (pending) return pending;
      const desc = index.shapeChunks[chunkIndex];
      if (!desc) throw new RangeError(`shape chunk index ${chunkIndex} out of range`);
      const promise = readDescriptorFrame(desc.frame, FRAME_SHAPE_CHUNK, `shape chunk ${chunkIndex}`)
        .then((raw) => {
          const decoded = decodeShapeChunkPayload(raw, desc.startStep, desc.endStep, paths, archetypes);
          shapeCache.set(chunkIndex, decoded);
          shapeInFlight.delete(chunkIndex);
          return decoded;
        })
        .catch((error: unknown) => {
          shapeInFlight.delete(chunkIndex);
          throw error;
        });
      shapeInFlight.set(chunkIndex, promise);
      return promise;
    };

    const loadRowsChunk = (chunkIndex: number): Promise<DecodedRowsChunk> => {
      const cached = rowsCache.get(chunkIndex);
      if (cached) return Promise.resolve(cached);
      const pending = rowsInFlight.get(chunkIndex);
      if (pending) return pending;
      const desc = index.rowsChunks[chunkIndex];
      if (!desc) throw new RangeError(`rows chunk index ${chunkIndex} out of range`);
      const promise = readDescriptorFrame(desc.frame, FRAME_ROWS_CHUNK, `rows chunk ${chunkIndex}`)
        .then((raw) => {
          const decoded = decodeRowsChunkPayload(raw, desc.startStep, desc.endStep, paths);
          rowsCache.set(chunkIndex, decoded);
          rowsInFlight.delete(chunkIndex);
          return decoded;
        })
        .catch((error: unknown) => {
          rowsInFlight.delete(chunkIndex);
          throw error;
        });
      rowsInFlight.set(chunkIndex, promise);
      return promise;
    };

    const emptyWords: ReadonlyMap<number, string> = new Map();
    const loadWordsForDirectory = (directory: string): Promise<ReadonlyMap<number, string>> => {
      const cached = wordsCache.get(directory);
      if (cached) return Promise.resolve(cached);
      const desc = wordsByDir.get(directory);
      if (!desc) return Promise.resolve(emptyWords);
      const pending = wordsInFlight.get(directory);
      if (pending) return pending;
      const promise = readDescriptorFrame(desc.frame, FRAME_WORDS_PART, `words part ${JSON.stringify(directory)}`)
        .then((raw) => {
          const decoded = decodeWordsPartPayload(raw, desc.directory, desc.textCount);
          wordsCache.set(directory, decoded);
          wordsInFlight.delete(directory);
          return decoded;
        })
        .catch((error: unknown) => {
          wordsInFlight.delete(directory);
          throw error;
        });
      wordsInFlight.set(directory, promise);
      return promise;
    };

    const replayShapeFromChunk = (chunk: DecodedShapeChunk, step: number): PackShape => {
      const shape = cloneShape(chunk.keyframe);
      const firstDeltaStep = Math.max(1, chunk.startStep);
      for (let s = chunk.startStep + 1; s <= step; s += 1) {
        applyPackShapeChangeInPlace(shape, chunk.deltas[s - firstDeltaStep]);
      }
      return shape;
    };

    const changeFromChunk = (chunk: DecodedShapeChunk, step: number): PackShapeChange => {
      if (step === 0) return emptyPackShapeChange();
      return chunk.deltas[step - Math.max(1, chunk.startStep)];
    };

    return {
      head,
      commits,
      paths,
      archetypes,
      index,
      footer,
      fileBytesSize: fileBytes,
      wordsDirectories,
      stepCount,
      chunkIndexOf,
      hasShapeChunkFor(step: number): boolean {
        return shapeCache.has(chunkIndexOf(step));
      },
      shapeChunk: loadShapeChunk,
      rowsChunk: loadRowsChunk,
      wordsForDirectory: loadWordsForDirectory,
      async ensureShapeChunk(step: number): Promise<void> {
        await loadShapeChunk(chunkIndexOf(step));
      },
      async ensureAllShapeChunks(): Promise<void> {
        await Promise.all(index.shapeChunks.map((_c, idx) => loadShapeChunk(idx)));
      },
      async shapeAt(step: number): Promise<PackShape> {
        const chunk = await loadShapeChunk(chunkIndexOf(step));
        return replayShapeFromChunk(chunk, step);
      },
      async changeAt(step: number): Promise<PackShapeChange> {
        if (step === 0) {
          checkStepRange(0);
          return emptyPackShapeChange();
        }
        const chunk = await loadShapeChunk(chunkIndexOf(step));
        return changeFromChunk(chunk, step);
      },
      async rowsAt(step: number): Promise<PackRows> {
        const chunkIdx = chunkIndexOf(step);
        const [sChunk, rChunk] = await Promise.all([loadShapeChunk(chunkIdx), loadRowsChunk(chunkIdx)]);
        let rows: PackRows = new Map(rChunk.keyframe);
        const own = new Set<string>();
        const firstDeltaStep = Math.max(1, rChunk.startStep);
        for (let s = rChunk.startStep + 1; s <= step; s += 1) {
          const idx = s - firstDeltaStep;
          rows = applyPackRowsChangeInPlace(rows, sChunk.deltas[idx], rChunk.deltas[idx], own);
        }
        return rows;
      },
      loadedChangeAt(step: number): PackShapeChange {
        if (step === 0) {
          checkStepRange(0);
          return emptyPackShapeChange();
        }
        const chunk = shapeCache.get(chunkIndexOf(step));
        if (!chunk) throw new Error(`shape chunk for step ${step} is not loaded`);
        return changeFromChunk(chunk, step);
      },
      loadedShapeAt(step: number): PackShape {
        const chunk = shapeCache.get(chunkIndexOf(step));
        if (!chunk) throw new Error(`shape chunk for step ${step} is not loaded`);
        return replayShapeFromChunk(chunk, step);
      },
      stats() {
        return {
          rangeReads,
          bytesRead,
          inflatedBytes,
          shapeChunksLoaded: shapeCache.size,
          rowsChunksLoaded: rowsCache.size,
          wordsPartsLoaded: wordsCache.size
        };
      }
    };
  });
}

/** Hex-encoded SHA-256 of the footer's index hash (convenience for continuation checks). */
export function footerHashHex(footer: HistoryPackFooter): string {
  return hex(footer.indexSha256);
}

export { Refusal, type Result };
