/**
 * A scan's facts in one stored form: a binary layout, a text form of one fact a line, and the graph both describe.
 *
 * @remarks
 * A proposal of 2026-11-22. The specification is `.mdmd/layer-3/stored-form.mdmd.md`; where this code and that text
 * disagree, the text is meant and the code is wrong. The layout's name, its extension and its leading bytes are
 * provisional ({@link SIGNATURE}).
 *
 * This module imports nothing and uses only what Node and a browser both offer: `DecompressionStream`,
 * `CompressionStream`, `crypto.subtle`, `TextEncoder` and `TextDecoder`. Nothing in it reads a file, a clock, the
 * network or the environment, and no string it holds is ever interpreted: a name is carried, never run, parsed as
 * markup or used as a path.
 *
 * - {@link createWriter} takes a scan's files one at a time, in path order, and sets each section down as it fills.
 *   {@link resumeFrom} finds what a stopped write left whole, and a writer given it goes on to the same bytes.
 * - {@link openScan} answers the wiring questions after reading only the paths and the wires; {@link readScan} reads
 *   and checks everything. For any bytes at all both return facts or a refusal that says why.
 * - {@link textOf}, {@link writeTextLines} and {@link scanOfText} turn the binary into the text form and back, without loss.
 * - {@link graphOf} gives the graph the facts describe: every file's edges and its wires both ways.
 *
 * @module
 */

// ============================================================================
// The model
// ============================================================================

/** Where a scan's documents are, relative to the scanned folder, and what they are named. */
export interface Location {
  root: string;
  baseLayer: string;
  extension: string;
}

/** One kind of thing the scan left out: why, how many, and a detail such as the patterns that left them out. */
export interface LeftOut {
  reason: string;
  count: number;
  detail: string;
}

/** What a scan says of itself: where its documents are, what made it, and what it left out. */
export interface ScanHead {
  location: Location;
  /** The tool that made the scan, as that tool names itself, for example `live-documentation 0.0.0`. */
  scanner: string;
  leftOut: LeftOut[];
}

/** Why something outside the code starts a file. */
export type EntryReason = "program" | "command" | "module" | "opening" | "tooling" | "declared";

/** One reason a file is an entry, with its evidence. */
export interface StoredEntry {
  reason: EntryReason;
  symbol?: { name: string; link?: string };
  command?: string;
  declarer?: { label: string; link: string };
}

/**
 * One type named on a symbol, with the canonical workspace path of the file that declares it (and optional symbol
 * anchor slug) where the scanner resolved one. Relative Markdown links are derived deterministically by {@link docLinkOf}.
 */
export interface StoredType {
  name: string;
  to?: string;
  toSymbol?: string;
  array?: true;
  promise?: true;
}

/** The roles of a reference line that list types directly. */
export type ReferenceRole = "Returns" | "Extends" | "Implements" | "Constraints";

/** A line of type references on a symbol. */
export type StoredReference =
  | { role: ReferenceRole; types: StoredType[] }
  | { role: "Parameters"; parameters: { name: string; types: StoredType[] }[] };

/** A public symbol, its references and its documentation sections. */
export interface StoredSymbol {
  name: string;
  slug?: string;
  kind: string;
  flags: string[];
  source?: { path: string; line: number };
  /**
   * The names a caller outside the scan reaches the symbol by, each served here (a route an action answers, the SOAP
   * contract a hosted service answers): the doc's `Opening:` lines. Present only when there is one (since 2026-12-06).
   */
  openings?: StoredBinding[];
  /** The contracts the symbol declares without serving them (a WCF `[ServiceContract]`): the doc's `Contract:` lines. Present only when there is one. */
  contracts?: StoredBinding[];
  references: StoredReference[];
  sections: { title: string; body: string[] }[];
  /**
   * The references the symbol's documentation makes, as the scanner read them from its documentation's lines: the
   * name as the author wrote it, the element that carries it where that is not a `see` (`exception`, `inheritdoc`),
   * and, where the scanner resolved it, the target file's canonical workspace path and optional anchor slug. Empty when
   * it makes none.
   */
  documentation: StoredDocumentation[];
}

/** A name a symbol answers to outside its language, and its kind (`route`, `service-contract`). */
export interface StoredBinding {
  name: string;
  kind: string;
}

/** One reference a symbol's documentation makes, as the scanner read it. */
export interface StoredDocumentation {
  name: string;
  element?: string;
  to?: string;
  toSymbol?: string;
}

/** One dependency line: a label, and for a workspace file its canonical target path and optional anchor slug. */
export interface StoredDependency {
  label: string;
  to?: string;
  toSymbol?: string;
  symbols?: string[];
  qualifiers: string[];
}

/** One re-exported symbol. */
export interface StoredReExport {
  name: string;
  slug?: string;
  from?: { label: string; link: string };
  flags: string[];
}

/** One scanned file's facts. */
export interface StoredFile {
  /** The path of the file in the scanned folder, with forward slashes. */
  codePath: string;
  layer: number;
  archetype?: string;
  entries: StoredEntry[];
  generatedAt?: string;
  /** The words a person wrote about the file, verbatim. */
  authored: string;
  symbols: StoredSymbol[];
  dependencies: StoredDependency[];
  citedBy?: { label: string; link: string }[];
  reExports?: StoredReExport[];
  /**
   * The lines of the file its reader could not read, as runs of line numbers counted from 1, in order and apart;
   * present only when there is one. The rest of the file's facts hold for its other lines only.
   */
  unreadLines?: { from: number; to: number }[];
  /**
   * Present when the unread lines are every line of the file that holds anything: its reader read none of it. Never
   * without the unread lines (since 2026-12-04).
   */
  unreadWhole?: true;
  /**
   * What the file's reader drew no line for, each reason in the run's own words with the names it holds, as the doc's
   * `Left Unlinked` section says it; present only when there is one, and no reason without a name (2026-12-04).
   */
  leftUnlinked?: { reason: string; names: string[] }[];
  /** Size of the source file in bytes (unsigned 53-bit integer, 0 to 2^53 - 1); absent when unknown (2026-12-07). */
  fileBytes?: number;
  /** Top-level file comment or docstring extracted from source, in normalized Markdown prose; absent when the file carries none (2026-12-08). */
  description?: string;
}

/** A whole scan: its head and its files in path order. */
export interface Scan {
  head: ScanHead;
  files: StoredFile[];
}

/** The answer of a reader: facts, or a refusal that says why. */
export type Result<T> = { ok: true; value: T } | { ok: false; reason: string };

// ============================================================================
// Limits and the layout's constants
// ============================================================================

/**
 * The file's first eight bytes. Provisional: a door that closes at a first release, the owner's to settle. Shaped as
 * PNG's is, so that a transfer that changes line endings or drops the high bit is caught at the first byte.
 */
export const SIGNATURE = new Uint8Array([0x89, 0x46, 0x50, 0x4b, 0x0d, 0x0a, 0x1a, 0x0a]);

/** The layout's version, written in the head; a reader refuses any other. */
export const LAYOUT_VERSION = 2;

/** Files per section of records. */
export const CHUNK = 256;

/** The most raw bytes a reader inflates ahead of the section it is checking: 8 MiB, the smaller constant, owed to a
 * weak machine. A file refused by a section has cost at most this much inflation past that section.
 */
export const READ_AHEAD = 8 * 1024 * 1024;

/** The most bytes one section may inflate to. A writer refuses facts that would need more. */
export const MAX_SECTION = 64 * 1024 * 1024;

/**
 * The longest single JS string {@link textOf} will build (in UTF-16 code units), kept safely below V8's 536,870,888
 * ceiling so {@link textOf} refuses cleanly rather than throwing a RangeError; callers needing longer valid exports
 * stream line by line with {@link writeTextLines}.
 */
const MAX_TEXT_STRING = 500_000_000;

/** The most a raw deflate stream can grow, per stored byte, with slack for the smallest streams. */
const MAX_RATIO = 1032;
const RATIO_SLACK = 1024;

/**
 * The most bytes a whole file's sections may inflate to, by the file's size: 64 times it, and a mebibyte. Every fact a
 * reader builds takes at least one of those bytes, so this bounds what reading costs by the file's size. Real scans
 * inflate about four times (the measurements beside the specification).
 */
export function inflationBound(fileBytes: number): number {
  return 64 * fileBytes + 1024 * 1024;
}

const HEAD = 1;
const STRINGS = 2;
const RECORDS = 3;
const PATHS = 4;
const WIRES = 5;
const END = 6;
const FRAME_HEADER = 1 + 4 + 4 + 4 + 32;
/** The fewest bytes a record takes: its path, layer and mark, and the counts of its entries, symbols and dependencies, and its authored words. */
const MIN_RECORD = 7;
const MAX_U32 = 0xffffffff;

const ENTRY_REASONS: readonly EntryReason[] = ["program", "command", "module", "opening", "tooling", "declared"];
const ROLES = ["Returns", "Extends", "Implements", "Constraints", "Parameters"] as const;

// ============================================================================
// Refusals
// ============================================================================

/** Why bytes or text were refused, or facts could not be stored. Thrown inside; returned as a {@link Result}. */
export class Refusal extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = "Refusal";
  }
}

function refuse(reason: string): never {
  throw new Refusal(reason);
}

async function settle<T>(work: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, value: await work() };
  } catch (error) {
    if (error instanceof Refusal) return { ok: false, reason: error.message };
    throw error;
  }
}

// ============================================================================
// Bytes
// ============================================================================

const encoder = new TextEncoder();
const strictDecoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

class Out {
  private buf = new Uint8Array(1 << 12);
  length = 0;

  private room(n: number): void {
    if (this.length + n <= this.buf.length) return;
    let size = this.buf.length * 2;
    while (size < this.length + n) size *= 2;
    const next = new Uint8Array(size);
    next.set(this.buf.subarray(0, this.length));
    this.buf = next;
  }

  byte(b: number): void {
    this.room(1);
    this.buf[this.length++] = b;
  }

  varint(n: number): void {
    if (!Number.isInteger(n) || n < 0 || n > MAX_U32) refuse(`a number the layout cannot hold: ${n}`);
    this.room(5);
    while (n >= 0x80) {
      this.buf[this.length++] = (n & 0x7f) | 0x80;
      n = Math.floor(n / 128);
    }
    this.buf[this.length++] = n;
  }

  /** Unsigned 53-bit LEB128 varint (0 to 2^53 - 1, at most eight bytes) for file byte sizes. */
  varint53(n: number): void {
    if (!Number.isSafeInteger(n) || n < 0) refuse(`a size the layout cannot hold: ${n}`);
    this.room(8);
    while (n >= 0x80) {
      this.buf[this.length++] = (n % 128) | 0x80;
      n = Math.floor(n / 128);
    }
    this.buf[this.length++] = n;
  }

  u32(n: number): void {
    this.room(4);
    new DataView(this.buf.buffer).setUint32(this.length, n, true);
    this.length += 4;
  }

  bytes(b: Uint8Array): void {
    this.room(b.length);
    this.buf.set(b, this.length);
    this.length += b.length;
  }

  text(s: string): void {
    const b = encoder.encode(s);
    this.varint(b.length);
    this.bytes(b);
  }

  done(): Uint8Array {
    return this.buf.slice(0, this.length);
  }
}

class In {
  at = 0;
  private readonly b: Uint8Array;

  /** The bytes read from. */
  get bytes(): Uint8Array {
    return this.b;
  }
  private readonly what: string;

  constructor(b: Uint8Array, what: string) {
    this.b = b;
    this.what = what;
  }

  get left(): number {
    return this.b.length - this.at;
  }

  byte(): number {
    if (this.at >= this.b.length) refuse(`${this.what} ends early`);
    return this.b[this.at++];
  }

  /** A varint of at most five bytes, at most 2^32 - 1, in its shortest form. */
  varint(): number {
    let n = 0;
    let scale = 1;
    for (let i = 0; i < 5; i += 1) {
      const b = this.byte();
      n += (b & 0x7f) * scale;
      if (b < 0x80) {
        if (b === 0 && i > 0) refuse(`${this.what} holds a number written longer than it needs`);
        if (n > MAX_U32) refuse(`${this.what} holds a number past 2^32 - 1`);
        return n;
      }
      scale *= 128;
    }
    return refuse(`${this.what} holds a number longer than five bytes`);
  }

  /** A varint of at most eight bytes, at most 2^53 - 1, in its shortest form. */
  varint53(): number {
    let n = 0;
    let scale = 1;
    for (let i = 0; i < 8; i += 1) {
      const b = this.byte();
      if (i === 7) {
        if (b >= 0x80) refuse(`${this.what} holds a size longer than eight bytes`);
        if (b === 0) refuse(`${this.what} holds a number written longer than it needs`);
        if (b > 0x0f) refuse(`${this.what} holds a size past 2^53 - 1`);
        return n + b * scale;
      }
      n += (b & 0x7f) * scale;
      if (b < 0x80) {
        if (b === 0 && i > 0) refuse(`${this.what} holds a number written longer than it needs`);
        return n;
      }
      scale *= 128;
    }
    return refuse(`${this.what} holds a size longer than eight bytes`);
  }

  /** A count of things each at least `each` bytes long, checked against what is left before anything is allocated. */
  count(each = 1): number {
    const n = this.varint();
    if (n * each > this.left) refuse(`${this.what} claims ${n} items in ${this.left} bytes`);
    return n;
  }

  slice(n: number): Uint8Array {
    if (n > this.left) refuse(`${this.what} claims ${n} bytes where ${this.left} are left`);
    const out = this.b.subarray(this.at, this.at + n);
    this.at += n;
    return out;
  }

  text(): string {
    return decodeText(this.slice(this.varint()), this.what);
  }

  end(): void {
    if (this.left !== 0) refuse(`${this.what} has ${this.left} bytes after its last fact`);
  }
}

function decodeText(bytes: Uint8Array, what: string): string {
  try {
    return strictDecoder.decode(bytes);
  } catch {
    return refuse(`${what} holds text that is not UTF-8`);
  }
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

function u32At(bytes: Uint8Array, at: number): number {
  return new DataView(bytes.buffer, bytes.byteOffset + at, 4).getUint32(0, true);
}

function equalBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return false;
  return true;
}

async function sha256(bytes: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes as Uint8Array<ArrayBuffer>));
}

function hex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function drain(readable: ReadableStream<Uint8Array>, limit: number, what: string): Promise<Uint8Array> {
  const reader = readable.getReader();
  const parts: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > limit) {
      await reader.cancel().catch(() => undefined);
      refuse(`${what} inflates past the ${limit} bytes it declares`);
    }
    parts.push(value);
  }
  return concat(parts);
}

async function deflate(raw: Uint8Array): Promise<Uint8Array> {
  const stream = new CompressionStream("deflate-raw");
  const writer = stream.writable.getWriter();
  const written = writer.write(raw as Uint8Array<ArrayBuffer>).then(() => writer.close());
  const out = await drain(stream.readable, Number.MAX_SAFE_INTEGER, "a section");
  await written;
  return out;
}

/** Inflates a raw deflate stream that must give exactly `rawLength` bytes, stopping the moment it would give more. */
async function inflateExact(stored: Uint8Array, rawLength: number, what: string): Promise<Uint8Array> {
  const stream = new DecompressionStream("deflate-raw");
  const writer = stream.writable.getWriter();
  const written = writer.write(stored as Uint8Array<ArrayBuffer>).then(() => writer.close());
  written.catch(() => undefined);
  let out: Uint8Array;
  try {
    out = await drain(stream.readable, rawLength, what);
  } catch (error) {
    await writer.abort().catch(() => undefined);
    if (error instanceof Refusal) throw error;
    return refuse(`${what} is not a whole raw deflate stream`);
  }
  try {
    await written;
  } catch {
    return refuse(`${what} is not a whole raw deflate stream`);
  }
  if (out.length !== rawLength) refuse(`${what} inflates to ${out.length} bytes, not the ${rawLength} it declares`);
  return out;
}

// ============================================================================
// Strings and paths: the checks every string and path meets
// ============================================================================

function checkText(s: unknown, what: string): string {
  if (typeof s !== "string") refuse(`${what} is not text`);
  if (!s.isWellFormed()) refuse(`${what} holds a lone surrogate, which UTF-8 cannot carry`);
  return s;
}

function isAsciiLetter(c: number): boolean {
  return (c >= 0x41 && c <= 0x5a) || (c >= 0x61 && c <= 0x7a);
}

/** True when a code unit is a Unicode bidirectional control (U+061C, U+200E, U+200F, U+202A..U+202E, U+2066..U+2069). */
function isBidiControl(c: number): boolean {
  return c === 0x061c || c === 0x200e || c === 0x200f || (c >= 0x202a && c <= 0x202e) || (c >= 0x2066 && c <= 0x2069);
}

/** True when a string begins with a URI scheme or Windows drive: an ASCII letter, then ASCII letters, digits, `+`, `-`, `.`, then `:`. */
function hasScheme(s: string): boolean {
  if (s.length < 2 || !isAsciiLetter(s.charCodeAt(0))) return false;
  for (let i = 1; i < s.length; i += 1) {
    const c = s.charCodeAt(i);
    if (c === 0x3a) return true;
    if (isAsciiLetter(c) || (c >= 0x30 && c <= 0x39) || c === 0x2b || c === 0x2d || c === 0x2e) continue;
    return false;
  }
  return false;
}

/** True when a string names a place outside the scanned folder: an absolute path, a drive, a share or a file URL. */
function isAbsolute(s: string): boolean {
  const c0 = s.charCodeAt(0);
  if (c0 === 0x2f || c0 === 0x5c) return true;
  if (s.charCodeAt(1) === 0x3a && isAsciiLetter(c0)) return true;
  // `x | 0x20` folds only the ASCII capital to its small letter for these letters, and leaves `:` as it is.
  return s.length >= 5 && (c0 | 0x20) === 0x66 && (s.charCodeAt(1) | 0x20) === 0x69 && (s.charCodeAt(2) | 0x20) === 0x6c && (s.charCodeAt(3) | 0x20) === 0x65 && s.charCodeAt(4) === 0x3a;
}

function checkPath(s: unknown, what: string): string {
  const path = checkText(s, what);
  if (path === "" || isAbsolute(path)) refuse(`${what} ${JSON.stringify(path)} is not a relative path`);
  // One pass: no NUL, backslash or bidirectional control, and each segment must be neither empty, `.` nor `..`.
  let start = 0;
  for (let i = 0; i <= path.length; i += 1) {
    const c = i < path.length ? path.charCodeAt(i) : 0x2f;
    if (c === 0 || c === 0x5c || isBidiControl(c)) refuse(`${what} ${JSON.stringify(path)} is not a relative path`);
    if (c !== 0x2f) continue;
    const n = i - start;
    if (n === 0 || (n === 1 && path.charCodeAt(start) === 0x2e) || (n === 2 && path.charCodeAt(start) === 0x2e && path.charCodeAt(start + 1) === 0x2e)) {
      refuse(`${what} ${JSON.stringify(path)} is not a plain relative path`);
    }
    start = i + 1;
  }
  return path;
}

function checkLink(s: unknown, what: string): string {
  const link = checkText(s, what);
  if (link === "") refuse(`${what} is empty`);
  if (link.charCodeAt(0) === 0x20 || link.charCodeAt(link.length - 1) === 0x20) {
    refuse(`${what} ${JSON.stringify(link)} has leading or trailing space`);
  }
  const c0 = link.charCodeAt(0);
  if (c0 === 0x2f || c0 === 0x5c || hasScheme(link)) refuse(`${what} ${JSON.stringify(link)} names an absolute place or scheme`);
  for (let i = 0; i < link.length; i += 1) {
    const c = link.charCodeAt(i);
    if (c <= 0x1f || c === 0x7f || c === 0x5c || isBidiControl(c)) {
      refuse(`${what} ${JSON.stringify(link)} holds a control character, a backslash, or a bidirectional control`);
    }
  }
  return link;
}

/** A symbol anchor slug: non-empty well-formed text with no ASCII C0 control, DEL, `#`, or bidirectional control. */
function checkAnchor(s: unknown, what: string): string {
  const anchor = checkText(s, what);
  if (anchor === "") refuse(`${what} is empty`);
  for (let i = 0; i < anchor.length; i += 1) {
    const c = anchor.charCodeAt(i);
    if (c <= 0x1f || c === 0x7f || c === 0x23 || isBidiControl(c)) {
      refuse(`${what} ${JSON.stringify(anchor)} holds a control character, a #, or a bidirectional control`);
    }
  }
  return anchor;
}

/** Byte length of an unsigned 32-bit LEB128 varint. */
function varintLength(n: number): number {
  if (n < 0x80) return 1;
  if (n < 0x4000) return 2;
  if (n < 0x200000) return 3;
  if (n < 0x10000000) return 4;
  return 5;
}

function locationAffixes(location: Location): { prefixSlash: string; ext: string } {
  const prefix = [location.root, location.baseLayer].filter((s) => s !== "").join("/");
  return { prefixSlash: prefix === "" ? "" : `${prefix}/`, ext: location.extension };
}

/** If `p` has the shape of a document path under `location`, returns the inner source path; otherwise undefined. */
function innerPathOf(location: Location, p: string): string | undefined {
  const { prefixSlash, ext } = locationAffixes(location);
  if (p.length <= prefixSlash.length + ext.length) return undefined;
  if (prefixSlash !== "" && !p.startsWith(prefixSlash)) return undefined;
  if (ext !== "" && !p.endsWith(ext)) return undefined;
  return ext === "" ? p.slice(prefixSlash.length) : p.slice(prefixSlash.length, p.length - ext.length);
}

/** Binary search for `target` in paths sorted strictly by {@link comparePaths}. */
function hasSortedPath(sortedPaths: readonly string[], target: string): boolean {
  let lo = 0;
  let hi = sortedPaths.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    const cmp = comparePaths(sortedPaths[mid], target);
    if (cmp === 0) return true;
    if (cmp < 0) lo = mid + 1;
    else hi = mid - 1;
  }
  return false;
}

/** Refuses when any scanned file's path equals the document path of another scanned file under `location`. */
function checkDocPathCollisions(location: Location, paths: readonly string[], index: Map<string, number>): void {
  const { prefixSlash, ext } = locationAffixes(location);
  const minLen = prefixSlash.length + ext.length;
  for (const p of paths) {
    if (p.length <= minLen) continue;
    if (prefixSlash !== "" && !p.startsWith(prefixSlash)) continue;
    if (ext !== "" && !p.endsWith(ext)) continue;
    const inner = ext === "" ? p.slice(prefixSlash.length) : p.slice(prefixSlash.length, p.length - ext.length);
    if (index.has(inner)) {
      refuse(`the document path ${JSON.stringify(p)} of ${JSON.stringify(inner)} collides with a scanned file`);
    }
  }
}

/** A location's folder: empty, or a plain relative path. */
function checkFolder(s: unknown, what: string): string {
  const folder = checkText(s, what);
  return folder === "" ? folder : checkPath(folder, what);
}

function checkCount(n: unknown, what: string): number {
  if (typeof n !== "number" || !Number.isInteger(n) || n < 0 || n > MAX_U32) refuse(`${what} is not a whole number from 0 to 2^32 - 1`);
  return n;
}

function checkSize(n: unknown, what: string): number {
  if (typeof n !== "number" || !Number.isSafeInteger(n) || n < 0) refuse(`${what} is not a whole number from 0 to 2^53 - 1`);
  return n;
}

/**
 * The order paths are kept in: by their UTF-8 bytes, which is the order of their code points, and the order a reader in
 * any language gets by comparing bytes (as git orders a tree). Computed on UTF-16 units without encoding: at the first
 * unit that differs, a surrogate (a code point above U+FFFF) sorts after every other unit, which it does not by value
 * alone against U+E000 to U+FFFF. Strings are well formed, so a surrogate here is always half of a pair.
 */
export function comparePaths(a: string, b: string): number {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i += 1) {
    const x = a.charCodeAt(i);
    const y = b.charCodeAt(i);
    if (x === y) continue;
    const xs = x >= 0xd800 && x <= 0xdfff;
    const ys = y >= 0xd800 && y <= 0xdfff;
    if (xs !== ys) return xs ? 1 : -1;
    return x < y ? -1 : 1;
  }
  return a.length === b.length ? 0 : a.length < b.length ? -1 : 1;
}

// ============================================================================
// The record: one file's facts in the layout, and the walk both directions share
// ============================================================================

/**
 * The one walk over a file's facts, in the layout's order. Writing and reading share it, so that the order strings are
 * first met in, which numbers them, is the same in both by construction.
 */
interface Codec {
  str(value: string | undefined, what: string): string;
  /** A string that must be a path (section 2.4 of the specification). */
  path(value: string | undefined, what: string): string;
  /** A string that must be a link. */
  link(value: string | undefined, what: string): string;
  /** A string that must be a symbol anchor slug. */
  anchor(value: string | undefined, what: string): string;
  num(value: number | undefined, what: string): number;
  size(value: number | undefined, what: string): number;
  bits(value: number | undefined, defined: number, what: string): number;
  list<T>(items: T[] | undefined, what: string, each: (item: T | undefined) => T): T[];
  /**
   * A file's own list (its entries, symbols or dependencies): `each` is given the codec to walk the item with, so that
   * a decoding after the walk can decode an item when it is read, from where it begins.
   */
  items<T>(items: T[] | undefined, what: string, each: (c: Codec, item: T | undefined) => T): T[];
}

function walkFile(c: Codec, f: StoredFile | undefined): StoredFile {
  const codePath = c.path(f?.codePath, "a path");
  // A refusal says what it found and where; the file's path is put before it here, once, rather than built into every
  // field's words as the walk goes, which cost the whole read more than its decoding did.
  try {
    return walkFacts(c, f, codePath);
  } catch (error) {
    if (error instanceof Refusal) throw new Refusal(`the facts of ${JSON.stringify(codePath)}: ${error.message}`);
    throw error;
  }
}

function walkFacts(c: Codec, f: StoredFile | undefined, codePath: string): StoredFile {
  const layer = c.num(f?.layer, `its layer`);
  const presence = c.bits(f && (+(f.archetype !== undefined) | (+(f.generatedAt !== undefined) << 1) | (+(f.citedBy !== undefined) << 2) | (+(f.reExports !== undefined) << 3) | (+(f.unreadLines !== undefined) << 4) | (+(f.unreadWhole === true) << 5) | (+(f.leftUnlinked !== undefined) << 6) | (+(f.fileBytes !== undefined) << 7) | (+(f.description !== undefined) << 8)), 0b1_1111_1111, `its marks`);
  const file: StoredFile = { codePath, layer, entries: [], authored: "", symbols: [], dependencies: [] };
  if (presence & 1) file.archetype = c.str(f?.archetype, `its archetype`);
  file.entries = c.items(f?.entries, `its entries`, (cc, e) => walkEntry(cc, e));
  if (presence & 2) file.generatedAt = c.str(f?.generatedAt, `when it was generated`);
  file.authored = c.str(f?.authored, `its authored words`);
  file.symbols = c.items(f?.symbols, `its symbols`, (cc, s) => walkSymbol(cc, s));
  file.dependencies = c.items(f?.dependencies, `its dependencies`, (cc, d) => walkDependency(cc, d));
  if (presence & 4) {
    file.citedBy = c.list(f?.citedBy, `what cites it`, (x) => ({ label: c.str(x?.label, `a citing label`), link: c.link(x?.link, `a citing link`) }));
  }
  if (presence & 8) file.reExports = c.list(f?.reExports, `its re-exports`, (r) => walkReExport(c, r));
  if (presence & 16) {
    // A run is its first line and how many lines follow it, so that a run cannot end before it begins; each run begins
    // after the line that follows the last, so that the runs are in order and apart, and none is empty.
    let after = 0;
    file.unreadLines = c.list(f?.unreadLines, `its unread lines`, (r) => {
      const gap = c.num(r && r.from - after - (after === 0 ? 1 : 2), `where a run of unread lines begins`);
      const more = c.num(r && r.to - r.from, `how long a run of unread lines is`);
      const from = after + gap + (after === 0 ? 1 : 2);
      after = from + more;
      if (!Number.isSafeInteger(after)) refuse(`a run of unread lines ends past the largest line number`);
      return { from, to: after };
    });
    if (file.unreadLines.length === 0) refuse(`its unread lines are marked and there are none`);
  }
  if (presence & 32) {
    if (!(presence & 16)) refuse(`it is marked unread whole and has no unread lines`);
    file.unreadWhole = true;
  }
  if (presence & 64) {
    // A reason is a string of the scan's table, so that one said of many files is held once.
    file.leftUnlinked = c.list(f?.leftUnlinked, `what it left unlinked`, (g) => {
      const reason = c.str(g?.reason, `why it left names unlinked`);
      // As the doc writes a reason: words on one line, beginning and ending with neither a space nor a line break, with no
      // control character and no half of a surrogate pair.
      if (!/^[^\s\p{Cc}\p{Cs}](?:[^\p{Cc}\p{Zl}\p{Zp}\p{Cs}]*[^\s\p{Cc}\p{Cs}])?$/u.test(reason)) refuse(`a reason it left names unlinked for is not words on one line`);
      const names = c.list(g?.names, `the names it left unlinked`, (n) => c.str(n, `a name it left unlinked`));
      if (names.length === 0) refuse(`a reason it left names unlinked for holds no name`);
      return { reason, names };
    });
    if (file.leftUnlinked.length === 0) refuse(`what it left unlinked is marked and there is nothing`);
  }
  if (presence & 128) {
    file.fileBytes = c.size(f?.fileBytes, `its file size in bytes`);
  }
  if (presence & 256) {
    const description = c.str(f?.description, `its description`);
    if (description === "") refuse(`its description is marked and empty`);
    file.description = description;
  }
  return file;
}

function walkEntry(c: Codec, e: StoredEntry | undefined): StoredEntry {
  const reasonIndex = c.num(e && ENTRY_REASONS.indexOf(e.reason), `an entry's reason`);
  if (reasonIndex < 0 || reasonIndex >= ENTRY_REASONS.length) refuse(`an entry's reason is not one the layout names`);
  const bits = c.bits(e && (+(e.symbol !== undefined) | (+(e.symbol?.link !== undefined) << 1) | (+(e.command !== undefined) << 2) | (+(e.declarer !== undefined) << 3)), 0b1111, `an entry`);
  if ((bits & 2) && !(bits & 1)) refuse(`an entry's symbol link without its symbol`);
  const entry: StoredEntry = { reason: ENTRY_REASONS[reasonIndex] };
  if (bits & 1) {
    entry.symbol = { name: c.str(e?.symbol?.name, `an entry's symbol`) };
    if (bits & 2) entry.symbol.link = c.link(e?.symbol?.link, `an entry's link`);
  }
  if (bits & 4) entry.command = c.str(e?.command, `an entry's command`);
  if (bits & 8) entry.declarer = { label: c.str(e?.declarer?.label, `an entry's declarer`), link: c.link(e?.declarer?.link, `an entry's declarer link`) };
  return entry;
}

/** Direct canonical target path (bit 0) and optional symbol anchor slug (bit 1, only with bit 0). */
function walkTarget(c: Codec, bits: number, v: { to?: string; toSymbol?: string } | undefined, into: { to?: string; toSymbol?: string }, what: string): void {
  if ((bits & 2) && !(bits & 1)) refuse(`${what} names a symbol without a target path`);
  if (bits & 1) into.to = c.path(v?.to, `${what}'s target`);
  if (bits & 2) into.toSymbol = c.anchor(v?.toSymbol, `${what}'s target symbol`);
}

function targetBits(v: { to?: string; toSymbol?: string }): number {
  return +(v.to !== undefined) | (+(v.toSymbol !== undefined) << 1);
}

function walkType(c: Codec, t: StoredType | undefined): StoredType {
  const type: StoredType = { name: c.str(t?.name, `a type`) };
  const bits = c.bits(t && (targetBits(t) | (+(t.array === true) << 2) | (+(t.promise === true) << 3)), 0b1111, `a type`);
  walkTarget(c, bits, t, type, `a type`);
  if (bits & 4) type.array = true;
  if (bits & 8) type.promise = true;
  return type;
}

function walkSymbol(c: Codec, s: StoredSymbol | undefined): StoredSymbol {
  const name = c.str(s?.name, `a symbol's name`);
  const bits = c.bits(s && (+(s.slug !== undefined) | (+(s.source !== undefined) << 1) | (+(s.openings !== undefined) << 2) | (+(s.contracts !== undefined) << 3)), 0b1111, `a symbol`);
  const symbol: StoredSymbol = { name, kind: "", flags: [], references: [], sections: [], documentation: [] };
  if (bits & 1) symbol.slug = c.str(s?.slug, `a symbol's slug`);
  symbol.kind = c.str(s?.kind, `a symbol's kind`);
  symbol.flags = c.list(s?.flags, `a symbol's flags`, (x) => c.str(x, `a flag`));
  if (bits & 2) symbol.source = { path: c.link(s?.source?.path, `a source`), line: c.num(s?.source?.line, `a source line`) };
  const binding = (b: StoredBinding | undefined, what: string): StoredBinding => ({ name: c.str(b?.name, `${what}'s name`), kind: c.str(b?.kind, `${what}'s kind`) });
  if (bits & 4) symbol.openings = c.list(s?.openings, `a symbol's openings`, (b) => binding(b, `an opening`));
  if (bits & 8) symbol.contracts = c.list(s?.contracts, `a symbol's contracts`, (b) => binding(b, `a contract`));
  symbol.references = c.list(s?.references, `a symbol's references`, (r) => {
    const role = c.num(r && ROLES.indexOf(r.role), `a reference's role`);
    if (role < 0 || role >= ROLES.length) refuse(`a reference's role is not one the layout names`);
    if (role === 4) {
      const parameters = c.list((r as { parameters?: { name: string; types: StoredType[] }[] } | undefined)?.parameters, `parameters`, (p) => ({
        name: c.str(p?.name, `a parameter`),
        types: c.list(p?.types, `a parameter's types`, (t) => walkType(c, t))
      }));
      return { role: "Parameters", parameters };
    }
    return { role: ROLES[role] as ReferenceRole, types: c.list((r as { types?: StoredType[] } | undefined)?.types, `types`, (t) => walkType(c, t)) };
  });
  symbol.sections = c.list(s?.sections, `a symbol's sections`, (x) => ({
    title: c.str(x?.title, `a section's title`),
    body: c.list(x?.body, `a section's lines`, (line) => c.str(line, `a section's line`))
  }));
  symbol.documentation = c.list(s?.documentation, `a symbol's documentation`, (d) => {
    const reference = { name: c.str(d?.name, `a documentation reference`) } as StoredDocumentation;
    const bits = c.bits(d && (targetBits(d) | (+(d.element !== undefined) << 2)), 0b111, `a documentation reference`);
    if ((bits & 2) && !(bits & 1)) refuse(`a documentation reference names a symbol without a target path`);
    if (bits & 4) reference.element = c.str(d?.element, `a documentation reference's element`);
    walkTarget(c, bits, d, reference, `a documentation reference`);
    return reference;
  });
  return symbol;
}

function walkDependency(c: Codec, d: StoredDependency | undefined): StoredDependency {
  const dependency: StoredDependency = { label: c.str(d?.label, `a dependency`), qualifiers: [] };
  const bits = c.bits(d && (targetBits(d) | (+(d.symbols !== undefined) << 2)), 0b111, `a dependency`);
  walkTarget(c, bits, d, dependency, `a dependency`);
  if (bits & 4) dependency.symbols = c.list(d?.symbols, `a dependency's symbols`, (x) => c.str(x, `a dependency's symbol`));
  dependency.qualifiers = c.list(d?.qualifiers, `a dependency's qualifiers`, (x) => c.str(x, `a qualifier`));
  return dependency;
}

function walkReExport(c: Codec, r: StoredReExport | undefined): StoredReExport {
  // Built in the key order the docs' reader gives, so that a graph made from it prints as today's index does.
  const reExport = { name: c.str(r?.name, `a re-export`) } as StoredReExport;
  const bits = c.bits(r && (+(r.slug !== undefined) | (+(r.from !== undefined) << 1)), 0b11, `a re-export`);
  if (bits & 1) reExport.slug = c.str(r?.slug, `a re-export's slug`);
  if (bits & 2) reExport.from = { label: c.str(r?.from?.label, `a re-export's origin`), link: c.link(r?.from?.link, `a re-export's link`) };
  reExport.flags = c.list(r?.flags, `a re-export's flags`, (x) => c.str(x, `a flag`));
  return reExport;
}

/** Writes through the walk: every string interned as it is first met, in the walk's order. */
class Encoding implements Codec {
  readonly out = new Out();
  private readonly ids: Map<string, number>;
  private readonly fresh: string[];

  constructor(ids: Map<string, number>, fresh: string[]) {
    this.ids = ids;
    this.fresh = fresh;
  }

  str(value: string | undefined, what: string): string {
    const s = checkText(value, what);
    let id = this.ids.get(s);
    if (id === undefined) {
      id = this.ids.size;
      this.ids.set(s, id);
      this.fresh.push(s);
    }
    this.out.varint(id);
    return s;
  }

  path(value: string | undefined, what: string): string {
    return checkPath(this.str(value, what), what);
  }

  link(value: string | undefined, what: string): string {
    return checkLink(this.str(value, what), what);
  }

  anchor(value: string | undefined, what: string): string {
    return checkAnchor(this.str(value, what), what);
  }

  num(value: number | undefined, what: string): number {
    const n = checkCount(value, what);
    this.out.varint(n);
    return n;
  }

  size(value: number | undefined, what: string): number {
    const n = checkSize(value, what);
    this.out.varint53(n);
    return n;
  }

  bits(value: number | undefined, _defined: number, what: string): number {
    const n = checkCount(value, what);
    this.out.varint(n);
    return n;
  }

  list<T>(items: T[] | undefined, what: string, each: (item: T | undefined) => T): T[] {
    if (!Array.isArray(items)) refuse(`${what} is not a list`);
    this.out.varint(items.length);
    return items.map((item) => each(item));
  }

  items<T>(items: T[] | undefined, what: string, each: (c: Codec, item: T | undefined) => T): T[] {
    return this.list(items, what, (item) => each(this, item));
  }
}

/** The length of a well-formed string's UTF-8, counted from its UTF-16 units without encoding it. */
function utf8Length(s: string): number {
  let n = 0;
  for (let i = 0; i < s.length; i += 1) {
    const u = s.charCodeAt(i);
    // A surrogate is half of a pair, whose code point takes four bytes: two for each half.
    n += u < 0x80 ? 1 : u < 0x800 || (u >= 0xd800 && u <= 0xdfff) ? 2 : 3;
  }
  return n;
}

/** Counts, through the walk, the UTF-8 bytes of every string as often as it is named. */
class Measuring implements Codec {
  total = 0;

  str(value: string | undefined): string {
    this.total += utf8Length(value ?? "");
    return value ?? "";
  }

  path(value: string | undefined): string {
    return this.str(value);
  }

  link(value: string | undefined): string {
    return this.str(value);
  }

  anchor(value: string | undefined): string {
    return this.str(value);
  }

  num(value: number | undefined): number {
    return value ?? 0;
  }

  size(value: number | undefined): number {
    return value ?? 0;
  }

  bits(value: number | undefined): number {
    return value ?? 0;
  }

  list<T>(items: T[] | undefined, _what: string, each: (item: T | undefined) => T): T[] {
    return (items ?? []).map((item) => each(item));
  }

  items<T>(items: T[] | undefined, what: string, each: (c: Codec, item: T | undefined) => T): T[] {
    return this.list(items, what, (item) => each(this, item));
  }
}

/**
 * Reads through the walk. A string's number must be one already met, or the next one: so the strings are numbered in
 * the order first met, and every string set down before a section of records is met in it.
 */
class Decoding implements Codec {
  met: number;
  private readonly input: In;
  private readonly strings: string[];
  private readonly checked: number[];

  private readonly lazy: boolean;

  /**
   * `checked` marks, by a string's number, that it was found a path (1) or a link (2): each is checked once a scan.
   * `lazy`, after the walk, makes a file's own lists decode an item only when it is read.
   */
  constructor(input: In, strings: string[], met: number, checked: number[], lazy = false) {
    this.input = input;
    this.strings = strings;
    this.met = met;
    this.checked = checked;
    this.lazy = lazy;
  }

  private id(): number {
    const id = this.input.varint();
    if (id > this.met || id >= this.strings.length) refuse(`a string numbered ${id} where the next new one is ${this.met}`);
    if (id === this.met) this.met += 1;
    return id;
  }

  str(): string {
    return this.strings[this.id()];
  }

  path(_value: string | undefined, what: string): string {
    const id = this.id();
    if (!((this.checked[id] ?? 0) & 1)) {
      checkPath(this.strings[id], what);
      this.checked[id] = (this.checked[id] ?? 0) | 1;
    }
    return this.strings[id];
  }

  link(_value: string | undefined, what: string): string {
    const id = this.id();
    if (!((this.checked[id] ?? 0) & 2)) {
      checkLink(this.strings[id], what);
      this.checked[id] = (this.checked[id] ?? 0) | 2;
    }
    return this.strings[id];
  }

  anchor(_value: string | undefined, what: string): string {
    const id = this.id();
    if (!((this.checked[id] ?? 0) & 4)) {
      checkAnchor(this.strings[id], what);
      this.checked[id] = (this.checked[id] ?? 0) | 4;
    }
    return this.strings[id];
  }

  num(): number {
    return this.input.varint();
  }

  size(): number {
    return this.input.varint53();
  }

  bits(_value: number | undefined, defined: number, what: string): number {
    const n = this.input.varint();
    if ((n & ~defined) !== 0) refuse(`${what} sets a mark the layout does not define`);
    return n;
  }

  list<T>(_items: T[] | undefined, _what: string, each: (item: T | undefined) => T): T[] {
    const n = this.input.count();
    const out: T[] = [];
    for (let i = 0; i < n; i += 1) out.push(each(undefined));
    return out;
  }

  items<T>(items: T[] | undefined, what: string, each: (c: Codec, item: T | undefined) => T): T[] {
    if (!this.lazy) return this.list(items, what, () => each(this, undefined));
    // After the walk: where each item begins is found by walking it once, and nothing of it is kept; an item is then
    // decoded from where it begins when it is read. Every string is met, and every check was made in the walk.
    const n = this.input.count();
    const starts = new Uint32Array(n);
    for (let i = 0; i < n; i += 1) {
      starts[i] = this.input.at;
      each(this, undefined);
    }
    const bytes = this.input.bytes;
    const { strings, checked } = this;
    return lazyList(n, (i) => {
      const input = new In(bytes, what);
      input.at = starts[i];
      return each(new Decoding(input, strings, strings.length, checked, true), undefined);
    });
  }
}

/** The canonical target paths a file's edges name, in the order the graph lists its edges: its dependencies, then its symbols' types. */
function linkedTargets(file: StoredFile): string[] {
  const out: string[] = [];
  for (const d of file.dependencies) if (d.to !== undefined) out.push(d.to);
  for (const s of file.symbols) {
    for (const r of s.references) {
      if (r.role === "Parameters") {
        for (const p of r.parameters) for (const t of p.types) if (t.to !== undefined) out.push(t.to);
      } else {
        for (const t of r.types) if (t.to !== undefined) out.push(t.to);
      }
    }
  }
  return out;
}

/** The scanned files a file's targets name, other than itself, in path order: its outbound wires. */
function outboundOf(file: StoredFile, index: Map<string, number>): number[] {
  const self = index.get(file.codePath);
  const set = new Set<number>();
  for (const target of linkedTargets(file)) {
    const j = index.get(target);
    if (j !== undefined && j !== self) set.add(j);
  }
  return [...set].sort((a, b) => a - b);
}

// ============================================================================
// Sections
// ============================================================================

/**
 * The extension ends every document path, so it holds nothing that could put the document in another folder,
 * name an NTFS alternate data stream, carry a NUL, or spoof display order with bidirectional controls.
 */
function checkExtension(extension: string): void {
  for (let i = 0; i < extension.length; i += 1) {
    const c = extension.charCodeAt(i);
    if (c === 0x2f || c === 0x5c || c === 0x3a || c === 0 || isBidiControl(c)) {
      refuse("the location's extension holds a slash, a backslash, a colon, a NUL or a bidirectional control");
    }
  }
}

function checkLocation(location: Location | undefined): Location {
  const root = checkFolder(location?.root, "the location's root");
  const baseLayer = checkFolder(location?.baseLayer, "the location's base layer");
  const extension = checkText(location?.extension, "the location's extension");
  checkExtension(extension);
  if (root === "" && baseLayer === "" && extension === "") {
    refuse("the location is empty: its documents would land on the scanned files");
  }
  return { root, baseLayer, extension };
}

function headBytes(head: ScanHead): Uint8Array {
  const out = new Out();
  out.byte(LAYOUT_VERSION);
  const location = checkLocation(head.location);
  out.text(location.root);
  out.text(location.baseLayer);
  out.text(location.extension);
  out.text(checkText(head.scanner, "the scanner"));
  if (!Array.isArray(head.leftOut)) refuse("what was left out is not a list");
  out.varint(head.leftOut.length);
  for (const l of head.leftOut) {
    out.text(checkText(l?.reason, "a reason something was left out"));
    out.varint(checkCount(l?.count, "how many were left out"));
    out.text(checkText(l?.detail, "the detail of what was left out"));
  }
  return out.done();
}

function readHead(raw: Uint8Array): ScanHead {
  const input = new In(raw, "the head");
  const version = input.byte();
  if (version !== LAYOUT_VERSION) refuse(`the layout's version is ${version}; this reader reads ${LAYOUT_VERSION}`);
  const root = input.text();
  const baseLayer = input.text();
  const extension = input.text();
  const location = checkLocation({ root, baseLayer, extension });
  const scanner = checkText(input.text(), "the scanner");
  const leftOut: LeftOut[] = [];
  const n = input.count(3);
  for (let i = 0; i < n; i += 1) {
    leftOut.push({ reason: checkText(input.text(), "a reason"), count: input.varint(), detail: checkText(input.text(), "a detail") });
  }
  input.end();
  return { location, scanner, leftOut };
}

function stringsBytes(strings: string[]): Uint8Array {
  const out = new Out();
  for (const s of strings) out.text(s);
  return out.done();
}

function pathsBytes(paths: string[]): Uint8Array {
  const out = new Out();
  let previous: Uint8Array = new Uint8Array(0);
  for (const p of paths) {
    const b = encoder.encode(p);
    let shared = 0;
    while (shared < previous.length && shared < b.length && previous[shared] === b[shared]) shared += 1;
    out.varint(shared);
    out.varint(b.length - shared);
    out.bytes(b.subarray(shared));
    previous = b;
  }
  return out.done();
}

/**
 * The paths, front-coded. Every path is also a string of the file, so together they are no longer than the strings
 * (`budget`, the strings' declared bytes): a beginning shared over and over cannot make them grow past the file.
 */
function readPaths(raw: Uint8Array, count: number, budget: number): string[] {
  const input = new In(raw, "the paths");
  if (count * 2 > raw.length) refuse(`the paths claim ${count} paths in ${raw.length} bytes`);
  const paths: string[] = [];
  let buffer = new Uint8Array(256);
  let previous = 0;
  let spent = 0;
  for (let i = 0; i < count; i += 1) {
    const shared = input.varint();
    const rest = input.slice(input.varint());
    spent += shared + rest.length;
    if (spent > budget) refuse("the paths are longer than the strings that hold them");
    if (shared > previous) refuse("a path shares more with the one before it than that one holds");
    if (shared < previous && rest.length > 0 && buffer[shared] === rest[0]) refuse("a path's shared beginning is written shorter than it is");
    const length = shared + rest.length;
    if (length > buffer.length) {
      const grown = new Uint8Array(Math.max(length, buffer.length * 2));
      grown.set(buffer.subarray(0, shared));
      buffer = grown;
    }
    buffer.set(rest, shared);
    const p = checkPath(decodeText(buffer.subarray(0, length), "the paths"), "a path");
    if (paths.length > 0 && comparePaths(paths[paths.length - 1], p) >= 0) refuse(`the paths are not in order at ${JSON.stringify(p)}`);
    paths.push(p);
    previous = length;
  }
  input.end();
  return paths;
}

function wiresBytes(outbound: number[][]): Uint8Array {
  const out = new Out();
  for (const list of outbound) {
    out.varint(list.length);
    list.forEach((j, k) => out.varint(k === 0 ? j : j - list[k - 1] - 1));
  }
  return out.done();
}

function readWires(raw: Uint8Array, count: number): number[][] {
  const input = new In(raw, "the wires");
  if (count > raw.length) refuse(`the wires claim ${count} files in ${raw.length} bytes`);
  const outbound: number[][] = [];
  for (let i = 0; i < count; i += 1) {
    const n = input.count();
    const list: number[] = [];
    for (let k = 0; k < n; k += 1) {
      const j = k === 0 ? input.varint() : list[k - 1] + 1 + input.varint();
      if (j >= count || j === i) refuse(`a wire of file ${i} names file ${j}`);
      list.push(j);
    }
    outbound.push(list);
  }
  input.end();
  return outbound;
}

// ============================================================================
// Frames
// ============================================================================

interface Frame {
  kind: number;
  count: number;
  rawLength: number;
  storedAt: number;
  storedLength: number;
  hash: Uint8Array;
  end: number;
}

async function frameOf(kind: number, count: number, raw: Uint8Array): Promise<{ bytes: Uint8Array; hash: Uint8Array }> {
  if (raw.length > MAX_SECTION) refuse(`a section of ${raw.length} bytes is past the layout's ${MAX_SECTION}`);
  const stored = await deflate(raw);
  const hash = await sha256(raw);
  const header = new Out();
  header.byte(kind);
  header.u32(count);
  header.u32(raw.length);
  header.u32(stored.length);
  header.bytes(hash);
  return { bytes: concat([header.done(), stored]), hash };
}

/**
 * Hops the frames' headers from the signature on, checking each declared length against the bytes there are before
 * reading on. Stops at the end frame, or where the bytes run out; `cut` says the last frame ran past the end.
 */
function hop(bytes: Uint8Array): { frames: Frame[]; cut: boolean } {
  if (bytes.length < SIGNATURE.length || !equalBytes(bytes.subarray(0, SIGNATURE.length), SIGNATURE)) refuse("these bytes do not begin with the layout's signature");
  const frames: Frame[] = [];
  let at = SIGNATURE.length;
  let raw = 0;
  while (at < bytes.length) {
    if (at + FRAME_HEADER > bytes.length) return { frames, cut: true };
    const kind = bytes[at];
    if (kind < HEAD || kind > END) refuse(`a section of kind ${kind} at byte ${at}, which the layout does not define`);
    const count = u32At(bytes, at + 1);
    const rawLength = u32At(bytes, at + 5);
    const storedLength = u32At(bytes, at + 9);
    const storedAt = at + FRAME_HEADER;
    if (rawLength > MAX_SECTION) refuse(`a section at byte ${at} declares ${rawLength} bytes, past the layout's ${MAX_SECTION}`);
    if (rawLength > storedLength * MAX_RATIO + RATIO_SLACK) refuse(`a section at byte ${at} declares ${rawLength} bytes from ${storedLength}, more than deflate can give`);
    if (storedAt + storedLength > bytes.length) return { frames, cut: true };
    raw += rawLength;
    if (raw > inflationBound(bytes.length)) refuse(`the sections declare ${raw} bytes in all from a file of ${bytes.length}, past ${inflationBound(bytes.length)}`);
    const frame = { kind, count, rawLength, storedAt, storedLength, hash: bytes.subarray(at + 13, at + 45), end: storedAt + storedLength };
    frames.push(frame);
    at = frame.end;
    if (kind === END) {
      if (at !== bytes.length) refuse(`${bytes.length - at} bytes after the end`);
      break;
    }
  }
  return { frames, cut: false };
}

async function rawOf(bytes: Uint8Array, f: Frame, what: string): Promise<Uint8Array> {
  const raw = await inflateExact(bytes.subarray(f.storedAt, f.end), f.rawLength, what);
  if (!equalBytes(await sha256(raw), f.hash)) refuse(`${what} does not match its hash`);
  return raw;
}

const KIND_NAMES = ["", "the head", "strings", "records", "the paths", "the wires", "the end"];

/** Checks the frames' order: head, then strings only just before records, then the paths, the wires and the end. */
function checkOrder(frames: Frame[], complete: boolean): void {
  if (frames.length === 0) {
    if (complete) refuse("there is no head");
    return;
  }
  if (frames[0].kind !== HEAD || frames[0].count !== 0) refuse("the first section is not the head");
  let i = 1;
  let files = 0;
  let last = CHUNK;
  while (i < frames.length && (frames[i].kind === STRINGS || frames[i].kind === RECORDS)) {
    const f = frames[i];
    if (f.kind === STRINGS) {
      if (f.count === 0) refuse("a section of no strings");
      if (f.count > f.rawLength) refuse(`a section of strings claims ${f.count} strings in ${f.rawLength} bytes`);
      if (frames[i + 1] !== undefined && frames[i + 1].kind !== RECORDS) refuse("strings not followed by records");
    } else {
      if (last !== CHUNK) refuse(`a section of ${last} records before the last`);
      if (f.count === 0 || f.count > CHUNK) refuse(`a section of ${f.count} records`);
      if (f.count * MIN_RECORD > f.rawLength) refuse(`a section of records claims ${f.count} files in ${f.rawLength} bytes`);
      last = f.count;
      files += f.count;
    }
    i += 1;
  }
  if (!complete) {
    if (i < frames.length && frames[i].kind !== PATHS && frames[i].kind !== WIRES) refuse(`${KIND_NAMES[frames[i].kind]} where records or the paths belong`);
    return;
  }
  const rest = frames.slice(i).map((f) => f.kind);
  if (rest.length !== 3 || rest[0] !== PATHS || rest[1] !== WIRES || rest[2] !== END) refuse("the sections after the records are not the paths, the wires and the end");
  if (frames[i].count !== files || frames[i + 1].count !== files) refuse(`the paths or wires count other than the ${files} files recorded`);
  if (files * 2 > frames[i].rawLength) refuse(`the paths claim ${files} paths in ${frames[i].rawLength} bytes`);
  if (files > frames[i + 1].rawLength) refuse(`the wires claim ${files} files in ${frames[i + 1].rawLength} bytes`);
  if (frames[i + 2].count !== frames.length - 1 || frames[i + 2].rawLength !== 32) refuse("the end does not count the sections before it");
}

async function nameOfFrames(frames: Frame[]): Promise<Uint8Array> {
  return sha256(concat(frames.map((f) => f.hash)));
}

// ============================================================================
// The writer
// ============================================================================

/** What a writer needs to go on from a stopped write: found by {@link resumeFrom}. */
export interface ResumeState {
  head: ScanHead;
  /** The bytes kept: the signature and every frame up to the last whole section of records. */
  kept: Uint8Array;
  frames: Uint8Array[];
  hashes: Uint8Array[];
  strings: string[];
  paths: string[];
  targets: string[][];
}

/** A writer of one scan, handed its files one at a time in path order. */
export interface Writer {
  /** Takes one file's facts. Refuses a file out of path order, or facts the layout cannot hold as they are. */
  add(file: StoredFile): Promise<void>;
  /** Sets down the last records, the paths, the wires and the end; returns the whole file. */
  finish(): Promise<Uint8Array>;
  /** How many files it holds. */
  files(): number;
}

/**
 * A writer of one scan. `onBytes` is handed every piece of the file as it is set down, the signature first, so that
 * a host can keep it as it goes (a file appended to, a store in the page); the pieces in order are the file. Given
 * `resume`, it goes on from what a stopped write left, and hands on only what it adds.
 */
export function createWriter(head: ScanHead, options: { onBytes?: (bytes: Uint8Array) => void | Promise<void>; resume?: ResumeState } = {}): Writer {
  const resume = options.resume;
  const theHead = resume ? resume.head : head;
  const frames: Uint8Array[] = resume ? [...resume.frames] : [];
  const hashes: Uint8Array[] = resume ? [...resume.hashes] : [];
  const ids = new Map<string, number>();
  (resume?.strings ?? []).forEach((s, i) => ids.set(s, i));
  const paths: string[] = resume ? [...resume.paths] : [];
  const targets: string[][] = resume ? [...resume.targets] : [];
  let chunk: Uint8Array[] = [];
  let fresh: string[] = [];
  let chunkStringBytes = 0;
  let chunkRecordBytes = 0;
  let pathsByteLen = 0;
  let prevPathBytes = new Uint8Array(0);
  for (const p of paths) {
    const b = encoder.encode(p);
    let shared = 0;
    while (shared < prevPathBytes.length && shared < b.length && prevPathBytes[shared] === b[shared]) shared += 1;
    pathsByteLen += varintLength(shared) + varintLength(b.length - shared) + (b.length - shared);
    prevPathBytes = b;
  }
  let finished = false;
  const headRaw = headBytes(theHead);
  if (headRaw.length > MAX_SECTION) refuse(`the head of ${headRaw.length} bytes is past the layout's ${MAX_SECTION}`);
  const emit = async (bytes: Uint8Array): Promise<void> => {
    if (options.onBytes) await options.onBytes(bytes);
  };
  const set = async (kind: number, count: number, raw: Uint8Array): Promise<void> => {
    const frame = await frameOf(kind, count, raw);
    frames.push(frame.bytes);
    hashes.push(frame.hash);
    await emit(frame.bytes);
  };
  // The signature and the head are set down first; a host's failure to keep them fails every call after.
  const ready: Promise<void> = resume ? Promise.resolve() : emit(SIGNATURE.slice()).then(() => set(HEAD, 0, headRaw));
  ready.catch(() => undefined);
  let queue: Promise<void> = Promise.resolve();
  const flush = async (): Promise<void> => {
    if (chunk.length === 0) return;
    if (fresh.length > 0) await set(STRINGS, fresh.length, stringsBytes(fresh));
    await set(RECORDS, chunk.length, concat(chunk));
    chunk = [];
    fresh = [];
    chunkStringBytes = 0;
    chunkRecordBytes = 0;
  };
  // One call at a time, in the order made. A refused file leaves the writer as it was, so a host may leave it out and
  // go on; any other failure is the host's or the machine's and is passed up as it is.
  const serially = (work: () => Promise<void>): Promise<void> => {
    const run = queue.then(async () => {
      await ready;
      if (finished) refuse("the writer has finished");
      await work();
    });
    queue = run.catch(() => undefined);
    return run;
  };
  return {
    files: () => paths.length,
    add: (file) =>
      serially(async () => {
        const path = checkPath(file?.codePath, "a path");
        if (paths.length > 0 && comparePaths(paths[paths.length - 1], path) >= 0) refuse(`facts out of path order at ${JSON.stringify(path)}, after ${JSON.stringify(paths[paths.length - 1])}`);
        const doc = docPathOf(theHead.location, path);
        if (hasSortedPath(paths, doc)) refuse(`the document path ${JSON.stringify(doc)} of ${JSON.stringify(path)} collides with a scanned file`);
        const inner = innerPathOf(theHead.location, path);
        if (inner !== undefined && hasSortedPath(paths, inner)) refuse(`the document path ${JSON.stringify(path)} of ${JSON.stringify(inner)} collides with a scanned file`);
        const freshBefore = fresh.length;
        const encoding = new Encoding(ids, fresh);
        let stored: StoredFile;
        try {
          stored = walkFile(encoding, file);
          let addedStringBytes = 0;
          for (let i = freshBefore; i < fresh.length; i += 1) {
            const len = utf8Length(fresh[i]);
            addedStringBytes += varintLength(len) + len;
          }
          if (chunkStringBytes + addedStringBytes > MAX_SECTION) {
            refuse(`a section of strings of ${chunkStringBytes + addedStringBytes} bytes is past the layout's ${MAX_SECTION}`);
          }
          if (chunkRecordBytes + encoding.out.length > MAX_SECTION) {
            refuse(`a section of records of ${chunkRecordBytes + encoding.out.length} bytes is past the layout's ${MAX_SECTION}`);
          }
          const pathBytes = encoder.encode(path);
          let shared = 0;
          while (shared < prevPathBytes.length && shared < pathBytes.length && prevPathBytes[shared] === pathBytes[shared]) shared += 1;
          const addedPathBytes = varintLength(shared) + varintLength(pathBytes.length - shared) + (pathBytes.length - shared);
          if (pathsByteLen + addedPathBytes > MAX_SECTION) {
            refuse(`the paths of ${pathsByteLen + addedPathBytes} bytes are past the layout's ${MAX_SECTION}`);
          }
          chunkStringBytes += addedStringBytes;
          chunkRecordBytes += encoding.out.length;
          pathsByteLen += addedPathBytes;
          prevPathBytes = pathBytes;
        } catch (error) {
          // Strings first met in a file refused are forgotten, so that the next file numbers them as if it were first.
          for (const s of fresh.splice(freshBefore)) ids.delete(s);
          throw error;
        }
        paths.push(path);
        targets.push(linkedTargets(stored));
        chunk.push(encoding.out.done());
        if (chunk.length === CHUNK) await flush();
      }),
    finish: async () => {
      await serially(async () => {
        await flush();
        const index = new Map(paths.map((p, i) => [p, i]));
        const outbound = targets.map((list, i) => {
          const set = new Set<number>();
          for (const t of list) {
            const j = index.get(t);
            if (j !== undefined && j !== i) set.add(j);
          }
          return [...set].sort((a, b) => a - b);
        });
        await set(PATHS, paths.length, pathsBytes(paths));
        await set(WIRES, paths.length, wiresBytes(outbound));
        await set(END, frames.length, await sha256(concat(hashes)));
        finished = true;
      });
      const bytes = concat([SIGNATURE, ...frames]);
      const raw = frames.reduce((n, f) => n + u32At(f, 5), 0);
      if (raw > inflationBound(bytes.length)) refuse(`these facts inflate to ${raw} bytes from ${bytes.length}, past what a reader accepts`);
      return bytes;
    }
  };
}

/** Writes a whole scan at once: the same bytes as its files handed to {@link createWriter} one by one. */
export async function writeScan(scan: Scan): Promise<Result<Uint8Array>> {
  return settle(async () => {
    const writer = createWriter(scan.head);
    for (const file of scan.files) await writer.add(file);
    return writer.finish();
  });
}

/**
 * What a stopped write left whole: every frame up to the last full section of records, the strings, paths and targets
 * it holds, and so where a writer goes on. A file already finished is refused, as is anything not a prefix of one.
 */
export async function resumeFrom(bytes: Uint8Array): Promise<Result<ResumeState & { lastPath?: string }>> {
  return settle(async () => {
    const { frames } = hop(bytes);
    if (frames.some((f) => f.kind === END)) refuse("the write finished; there is nothing to go on from");
    checkOrder(frames, false);
    if (frames.length === 0) refuse("not even the head was set down");
    let last = 0;
    frames.forEach((f, i) => {
      if (f.kind === RECORDS && f.count === CHUNK) last = i;
    });
    const kept = frames.slice(0, last + 1);
    const head = readHead(await rawOf(bytes, kept[0], "the head"));
    const strings: string[] = [];
    const seen = new Set<string>();
    const paths: string[] = [];
    const targets: string[][] = [];
    const checked: number[] = [];
    let met = 0;
    for (const f of kept.slice(1)) {
      const raw = await rawOf(bytes, f, KIND_NAMES[f.kind]);
      if (f.kind === STRINGS) {
        loadStrings(raw, f.count, strings, seen);
      } else {
        const files = decodeChunk(raw, f.count, strings, met, paths.length ? paths[paths.length - 1] : undefined, checked);
        met = files.met;
        for (const file of files.files) {
          paths.push(file.codePath);
          targets.push(linkedTargets(file));
        }
      }
    }
    checkDocPathCollisions(head.location, paths, new Map(paths.map((p, i) => [p, i])));
    const end = kept[kept.length - 1].end;
    return { head, kept: bytes.slice(0, end), frames: kept.map((f) => bytes.slice(f.storedAt - FRAME_HEADER, f.end)), hashes: kept.map((f) => f.hash.slice()), strings, paths, targets, lastPath: paths[paths.length - 1] };
  });
}

// ============================================================================
// The readers
// ============================================================================

/**
 * A section of strings, decoded at once: their bytes joined and decoded strictly in one call, which costs far less
 * than a call for each. Joined, a sequence cut at one string's end could be finished by the next string's beginning;
 * so a string that begins with a continuation byte (0x80 to 0xBF) is refused, and then no sequence can cross from one
 * string into the next, and the whole decoding strictly means each string does. Each string is then cut from the
 * whole by its length in UTF-16 units, counted from its bytes: one for each byte below 0x80 or lead byte below 0xF0,
 * two for a lead byte of four (a pair), none for a continuation byte.
 */
function loadStrings(raw: Uint8Array, count: number, strings: string[], seen: Set<string>): void {
  const input = new In(raw, "a section of strings");
  if (count > raw.length) refuse(`a section of strings claims ${count} strings in ${raw.length} bytes`);
  const at = new Uint32Array(count);
  const length = new Uint32Array(count);
  let total = 0;
  for (let i = 0; i < count; i += 1) {
    length[i] = input.varint();
    at[i] = input.at;
    input.slice(length[i]);
    if (length[i] > 0 && (raw[at[i]] & 0xc0) === 0x80) refuse("a string begins in the middle of a character");
    total += length[i];
  }
  input.end();
  const joined = new Uint8Array(total);
  let to = 0;
  for (let i = 0; i < count; i += 1) {
    joined.set(raw.subarray(at[i], at[i] + length[i]), to);
    to += length[i];
  }
  const whole = decodeText(joined, "a section of strings");
  let unit = 0;
  let byte = 0;
  for (let i = 0; i < count; i += 1) {
    const first = unit;
    for (const stop = byte + length[i]; byte < stop; byte += 1) {
      const b = joined[byte];
      unit += b < 0x80 || (b >= 0xc0 && b < 0xf0) ? 1 : b >= 0xf0 ? 2 : 0;
    }
    const s = whole.slice(first, unit);
    if (seen.has(s)) refuse(`the string ${JSON.stringify(s.slice(0, 80))} is set down twice`);
    seen.add(s);
    strings.push(s);
  }
}

function decodeChunk(raw: Uint8Array, count: number, strings: string[], met: number, previous: string | undefined, checked: number[], lazy = false): { files: StoredFile[]; met: number } {
  const input = new In(raw, "a section of records");
  if (count > raw.length) refuse(`a section of records claims ${count} files in ${raw.length} bytes`);
  const decoding = new Decoding(input, strings, met, checked, lazy);
  const files: StoredFile[] = [];
  for (let i = 0; i < count; i += 1) {
    const file = walkFile(decoding, undefined);
    if (previous !== undefined && comparePaths(previous, file.codePath) >= 0) refuse(`the files are not in path order at ${JSON.stringify(file.codePath)}`);
    previous = file.codePath;
    files.push(file);
  }
  input.end();
  if (decoding.met !== strings.length) refuse(`${strings.length - decoding.met} strings set down before a section of records are not met in it`);
  return { files, met: decoding.met };
}

/** A scan opened for questions: the paths and the wires read, each file's facts read when asked for. */
export interface OpenedScan {
  head: ScanHead;
  /** The content's name: a hash of every section's uncompressed bytes, the same however the sections were compressed. */
  name: string;
  paths: readonly string[];
  /** The index of a path, or -1. */
  indexOf(path: string): number;
  /** The files a file's links name, by index, in path order. */
  outbound(index: number): readonly number[];
  /** The files whose links name a file, by index, in path order. */
  inbound(index: number): readonly number[];
  /** One file's facts: the section that holds it read and checked, and every section of strings before it. */
  file(index: number): Promise<Result<StoredFile>>;
}

/**
 * Opens a finished scan by reading its head, its paths and its wires, each checked against its hash, and every
 * section's header. What it has not read it has not checked: {@link readScan} reads and checks the whole.
 */
export async function openScan(bytes: Uint8Array): Promise<Result<OpenedScan>> {
  return settle(async () => opening(bytes));
}

/**
 * The reading both readers share: the quick open's checks, then each section inflated only when it is read, after the
 * checks on every section before it.
 */
async function opening(bytes: Uint8Array): Promise<OpenedScan & { chunks: number; readChunk(k: number): Promise<StoredFile[]>; fileAt(i: number): StoredFile; forget(): void; graphIndex(): { paths: readonly string[]; inbound: number[][]; documentedBy: Map<number, number[]> } }> {
  {
    const { frames, cut } = hop(bytes);
    if (cut || frames[frames.length - 1]?.kind !== END) refuse("the file stops before its end: a stopped write, which `resumeFrom` can go on from");
    checkOrder(frames, true);
    // Sections are inflated in order, and ahead of the one being read only within READ_AHEAD raw bytes, of sections
    // whose headers every header-only check has passed (they all have, by here). So a file refused by one section has
    // cost at most READ_AHEAD bytes of inflation past it, whatever follows; and the platform inflates the next sections
    // on its own threads while this one is checked. Measured on DNN and five times DNN, inflating strictly one at a time
    // was 6 to 30 % slower.
    // The window runs over the strings and records, which are read in order after the head, the paths and the wires.
    const pending = new Map<Frame, Promise<Uint8Array>>();
    const recordsEnd = frames.length - 3;
    let ahead = 1;
    let inFlight = 0;
    const topUp = (): void => {
      while (ahead < recordsEnd && (inFlight === 0 || inFlight + frames[ahead].rawLength <= READ_AHEAD)) {
        const f = frames[ahead++];
        const p = rawOf(bytes, f, KIND_NAMES[f.kind]);
        // Marked as seen, so that a refusal found in one while another is read is not taken for an unhandled one.
        p.catch(() => undefined);
        pending.set(f, p);
        inFlight += f.rawLength;
      }
    };
    const rawOf_ = async (f: Frame, what: string): Promise<Uint8Array> => {
      if (!pending.has(f) && (f.kind === STRINGS || f.kind === RECORDS)) topUp();
      const p = pending.get(f);
      if (p === undefined) return rawOf(bytes, f, what);
      pending.delete(f);
      try {
        return await p;
      } finally {
        inFlight -= f.rawLength;
        topUp();
      }
    };
    const endRaw = await rawOf_(frames[frames.length - 1], "the end");
    const name = await nameOfFrames(frames.slice(0, -1));
    if (!equalBytes(endRaw, name)) refuse("the end does not name the sections before it");
    const head = readHead(await rawOf_(frames[0], "the head"));
    const count = frames[frames.length - 3].count;
    const stringBytes = frames.reduce((n, f) => n + (f.kind === STRINGS ? f.rawLength : 0), 0);
    const paths = readPaths(await rawOf_(frames[frames.length - 3], "the paths"), count, stringBytes);
    const outbound = readWires(await rawOf_(frames[frames.length - 2], "the wires"), count);
    const inboundLists: number[][] = paths.map(() => []);
    const documentedBy = new Map<number, number[]>();
    outbound.forEach((list, i) => list.forEach((j) => inboundLists[j].push(i)));
    const index = new Map(paths.map((p, i) => [p, i]));
    checkDocPathCollisions(head.location, paths, index);
    const chunkFrames = frames.filter((f) => f.kind === RECORDS);
    const strings: string[] = [];
    const seen = new Set<string>();
    const checked: number[] = [];
    let stringsRead = 0;
    let met = 0;
    // The walk's state: each records section's inflated bytes, kept once checked, and the one section last decoded.
    const kept: Uint8Array[] = [];
    let last: { k: number; files: StoredFile[] } | undefined;
    let chunksRead = 0;
    const decodeKept = (k: number): StoredFile[] => {
      if (last?.k === k) return last.files;
      const target = chunkFrames[k];
      const first = k * CHUNK;
      // Checked in the walk; decoded again here with every string already met.
      const files = decodeChunk(kept[k], target.count, strings, strings.length, first > 0 ? paths[first - 1] : undefined, checked, true).files;
      last = { k, files };
      return files;
    };
    const readChunk = async (k: number): Promise<StoredFile[]> => {
      // Every earlier section is read in order too, so that the strings' first-met numbering is checked as written.
      while (chunksRead <= k) {
        const target = chunkFrames[chunksRead];
        for (; stringsRead < frames.length && frames[stringsRead].storedAt <= target.storedAt; stringsRead += 1) {
          const f = frames[stringsRead];
          if (f.kind === STRINGS) {
            loadStrings(await rawOf_(f, "a section of strings"), f.count, strings, seen);
          }
        }
        const first = chunksRead * CHUNK;
        const raw = await rawOf_(target, "a section of records");
        const decoded = decodeChunk(raw, target.count, strings, met, first > 0 ? paths[first - 1] : undefined, checked);
        met = decoded.met;
        decoded.files.forEach((file, i) => {
          if (file.codePath !== paths[first + i]) refuse(`the paths name ${JSON.stringify(paths[first + i])} where the records hold ${JSON.stringify(file.codePath)}`);
          const wires = outboundOf(file, index);
          for (const to of numbered(documentedTargets(file), file.codePath, index)) pushTo(documentedBy, to, first + i);
          if (!equalLists(wires, outbound[first + i])) refuse(`the wires of ${JSON.stringify(file.codePath)} are not those its links name`);
        });
        kept.push(raw);
        last = { k: chunksRead, files: decoded.files };
        chunksRead += 1;
      }
      return decodeKept(k);
    };
    return {
      chunks: chunkFrames.length,
      readChunk,
      // After the walk, nothing decoded is kept: what is held is the strings, the paths, the wires and the sections'
      // inflated bytes.
      graphIndex: () => ({ paths, inbound: inboundLists, documentedBy }),
      forget: (): void => {
        last = undefined;
      },
      fileAt: (i: number): StoredFile => {
        if (Math.floor(i / CHUNK) >= chunksRead) throw new Error("a file asked before the walk reached it");
        return decodeKept(Math.floor(i / CHUNK))[i % CHUNK];
      },
      head,
      name: hex(name),
      paths,
      indexOf: (path) => index.get(path) ?? -1,
      outbound: (i) => outbound[i] ?? [],
      inbound: (i) => inboundLists[i] ?? [],
      file: (i) =>
        settle(async () => {
          if (!Number.isInteger(i) || i < 0 || i >= paths.length) refuse(`there is no file ${i}`);
          return (await readChunk(Math.floor(i / CHUNK)))[i % CHUNK];
        })
    };
  }
}

function equalLists(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

/** Reads and checks a whole scan: every section against its hash, every fact, and every derived section against what it derives from. */
export async function readScan(bytes: Uint8Array, options: { step?: (done: number, total: number) => Promise<void> } = {}): Promise<Result<Scan & { name: string }>> {
  return settle(async () => {
    const scan = await opening(bytes);
    // The walk: every section read and checked in order, nothing of its facts kept. A caller may take a turn after each
    // section (`step`), as a page does to keep answering: the sections ahead are inflated before they are asked for, so
    // that the walk's awaits alone never let the page's thread go (2026-12-04: a single task of 16.7 s, with the graph,
    // on WebsitePanel's whole export).
    for (let k = 0; k < scan.chunks; k += 1) {
      await scan.readChunk(k);
      await options.step?.(k + 1, scan.chunks);
    }
    scan.forget();
    const files = lazyList(scan.paths.length, (i) => scan.fileAt(i));
    graphIndexes.set(files, scan.graphIndex());
    return { head: scan.head, files, name: scan.name };
  });
}

/**
 * A read-only list of `length` items, each made by `at` when it is read and not kept: an array to every reader of it
 * (its length, its indexes, iteration, `map`, JSON), whose items are built only as they are asked for. An item read
 * twice may be two equal objects, not one.
 */
function lazyList<T>(length: number, at: (i: number) => T): T[] {
  const isIndex = (p: string | symbol): p is string => typeof p === "string" && /^(?:0|[1-9][0-9]*)$/u.test(p) && Number(p) < length;
  const refuseWrite = (): boolean => {
    throw new TypeError("a scan read back cannot be changed");
  };
  return new Proxy(new Array<T>(length), {
    get: (target, p, receiver): unknown => (isIndex(p) ? at(Number(p)) : (Reflect.get(target, p, receiver) as unknown)),
    has: (target, p) => isIndex(p) || Reflect.has(target, p),
    ownKeys: () => [...Array.from({ length }, (_, i) => String(i)), "length"],
    getOwnPropertyDescriptor: (target, p) => (isIndex(p) ? { value: at(Number(p)), writable: false, enumerable: true, configurable: true } : Reflect.getOwnPropertyDescriptor(target, p)),
    set: refuseWrite,
    defineProperty: refuseWrite,
    deleteProperty: refuseWrite
  });
}

// ============================================================================
// The text form
// ============================================================================

/** The text form's first line names the layout: provisional, as {@link SIGNATURE} is. */
export const TEXT_FORMAT = "fact-pack";

function line(values: unknown[]): string {
  return JSON.stringify(values);
}

/** A type in the text form: its keys in the layout's order. */
function typeText(t: StoredType): unknown {
  return { name: t.name, to: t.to, toSymbol: t.toSymbol, array: t.array, promise: t.promise };
}

function entryText(e: StoredEntry): unknown {
  return { reason: e.reason, symbol: e.symbol && { name: e.symbol.name, link: e.symbol.link }, command: e.command, declarer: e.declarer && { label: e.declarer.label, link: e.declarer.link } };
}

function symbolText(s: StoredSymbol): unknown {
  return {
    name: s.name,
    slug: s.slug,
    kind: s.kind,
    flags: s.flags,
    source: s.source && { path: s.source.path, line: s.source.line },
    openings: s.openings?.map((b) => ({ name: b.name, kind: b.kind })),
    contracts: s.contracts?.map((b) => ({ name: b.name, kind: b.kind })),
    references: s.references.map((r) => (r.role === "Parameters" ? { role: r.role, parameters: r.parameters.map((x) => ({ name: x.name, types: x.types.map(typeText) })) } : { role: r.role, types: r.types.map(typeText) })),
    sections: s.sections.map((x) => ({ title: x.title, body: x.body })),
    documentation: s.documentation.map((d) => ({ name: d.name, element: d.element, to: d.to, toSymbol: d.toSymbol }))
  };
}

/** The text form's word, after a file's unread lines, that its reader read none of it (`StoredFile.unreadWhole`). */
const WHOLE = "whole";

/**
 * A file's lines, each with the least it can take, in UTF-8 bytes, counted before it is built: its path and every
 * name it writes. A writer that keeps a bound checks the least before building a line, so that no line is built past
 * the bound, then counts the line it built.
 */
function* fileLineMakers(f: StoredFile): Generator<{ least: number; make: () => string }> {
  const p = f.codePath;
  const pathBytes = utf8Length(p);
  const names = (walk: (c: Codec) => unknown): number => {
    const measuring = new Measuring();
    walk(measuring);
    return pathBytes + measuring.total;
  };
  yield { least: pathBytes + utf8Length(f.archetype ?? "") + utf8Length(f.generatedAt ?? ""), make: () => line([p, "file", f.layer, f.archetype ?? null, f.generatedAt ?? null]) };
  yield { least: pathBytes + utf8Length(f.authored), make: () => line([p, "authored", f.authored]) };
  for (const e of f.entries) yield { least: names((c) => walkEntry(c, e)), make: () => line([p, "entry", entryText(e)]) };
  for (const sym of f.symbols) yield { least: names((c) => walkSymbol(c, sym)), make: () => line([p, "symbol", symbolText(sym)]) };
  for (const d of f.dependencies) yield { least: names((c) => walkDependency(c, d)), make: () => line([p, "dependency", { label: d.label, to: d.to, toSymbol: d.toSymbol, symbols: d.symbols, qualifiers: d.qualifiers }]) };
  const cited = f.citedBy;
  if (cited) yield { least: names((c) => cited.forEach((x) => [c.str(x.label, ""), c.str(x.link, "")])), make: () => line([p, "cited-by", cited.map((x) => ({ label: x.label, link: x.link }))]) };
  const reExports = f.reExports;
  if (reExports) yield { least: names((c) => reExports.forEach((r) => walkReExport(c, r))), make: () => line([p, "re-exports", reExports.map((r) => ({ name: r.name, slug: r.slug, from: r.from && { label: r.from.label, link: r.from.link }, flags: r.flags }))]) };
  const unread = f.unreadLines;
  // A file its reader read none of says so after its runs: `["a.ps1","unread-lines",[[1,128]],"whole"]`.
  if (unread) yield { least: pathBytes, make: () => line([p, "unread-lines", unread.map((r) => [r.from, r.to]), ...(f.unreadWhole ? [WHOLE] : [])]) };
  const unlinked = f.leftUnlinked;
  if (unlinked) yield { least: names((c) => unlinked.forEach((g) => [c.str(g.reason, ""), g.names.forEach((n) => c.str(n, ""))])), make: () => line([p, "left-unlinked", unlinked.map((g) => ({ reason: g.reason, names: g.names }))]) };
  if (f.fileBytes !== undefined) yield { least: pathBytes, make: () => line([p, "file-bytes", f.fileBytes]) };
  if (f.description !== undefined) yield { least: pathBytes + utf8Length(f.description), make: () => line([p, "description", f.description]) };
}

function fileLines(f: StoredFile): string[] {
  const out: string[] = [];
  for (const l of fileLineMakers(f)) out.push(l.make());
  return out;
}

function headLines(head: ScanHead): string[] {
  const { location, scanner, leftOut } = head;
  const out = [line([null, "format", TEXT_FORMAT, LAYOUT_VERSION]), line([null, "location", location.root, location.baseLayer, location.extension]), line([null, "scanner", scanner])];
  for (const l of leftOut) out.push(line([null, "left-out", l.reason, l.count, l.detail]));
  return out;
}

const endLine = (files: number): string => line([null, "end", files]);

/**
 * Writes the text, line by line. With a `limit`, counts every UTF-8 byte as it is written, line breaks included, and
 * refuses the text the moment it would pass the limit; each line's least is checked before the line is built. With
 * `maxUnits`, also enforces a runtime-safe UTF-16 length ceiling and catches RangeError on joining.
 */
function writeText(scan: Scan, limit?: number, maxUnits?: number): string {
  const parts: string[] = [];
  let written = 0;
  let units = 0;
  const past = (): never => refuse(`the text of this file is longer than ${limit} bytes, the most a reader writes for a file of its size; the file itself is valid`);
  const tooLongString = (): never => refuse("the text of this file exceeds the longest string this runtime can hold; use writeTextLines to stream it; the file itself is valid");
  const add = (text: string): void => {
    written += utf8Length(text) + 1;
    if (limit !== undefined && written > limit) past();
    units += text.length + 1;
    if (maxUnits !== undefined && units > maxUnits) tooLongString();
    parts.push(text);
  };
  for (const l of headLines(scan.head)) add(l);
  for (const f of scan.files) {
    for (const l of fileLineMakers(f)) {
      if (limit !== undefined && written + l.least > limit) past();
      if (maxUnits !== undefined && units + Math.floor(l.least / 3) > maxUnits) tooLongString();
      let built: string;
      if (maxUnits !== undefined) {
        try {
          built = l.make();
        } catch (error) {
          if (error instanceof RangeError) tooLongString();
          throw error;
        }
      } else {
        built = l.make();
      }
      add(built);
    }
  }
  add(endLine(scan.files.length));
  if (maxUnits !== undefined) {
    try {
      return `${parts.join("\n")}\n`;
    } catch (error) {
      if (error instanceof RangeError) tooLongString();
      throw error;
    }
  }
  return `${parts.join("\n")}\n`;
}

/** The text form of a scan: one fact a line, each line a JSON array, the head first and the end last. */
export function textOfScan(scan: Scan): string {
  return writeText(scan);
}

/** Streams a scan's text form one line at a time (each line without its trailing LF). */
export function* textLinesOfScan(scan: Scan): Generator<string> {
  for (const l of headLines(scan.head)) yield l;
  for (const f of scan.files) {
    for (const l of fileLineMakers(f)) yield l.make();
  }
  yield endLine(scan.files.length);
}

/**
 * The text form of a stored scan's bytes: read and checked whole first, then written line by line and counted as it is
 * written. A text longer than the file's inflation bound or the runtime's string limit is refused (section 3.5);
 * callers needing longer valid exports stream them with {@link writeTextLines}.
 */
export async function textOf(bytes: Uint8Array): Promise<Result<string>> {
  return settle(async () => {
    const scan = await readScan(bytes);
    if (!scan.ok) refuse(scan.reason);
    return writeText(scan.value, inflationBound(bytes.length), MAX_TEXT_STRING);
  });
}

/**
 * Streams the text form of a stored scan's bytes one line at a time (each line without its trailing LF) to `onLine`,
 * enforcing section 3.5's UTF-8 byte bound without concatenating the whole text into one string.
 */
export async function writeTextLines(bytes: Uint8Array, onLine: (line: string) => void | Promise<void>): Promise<Result<{ lines: number; bytes: number }>> {
  return settle(async () => {
    const scan = await readScan(bytes);
    if (!scan.ok) refuse(scan.reason);
    const limit = inflationBound(bytes.length);
    const past = (): never => refuse(`the text of this file is longer than ${limit} bytes, the most a reader writes for a file of its size; the file itself is valid`);
    let written = 0;
    let lines = 0;
    for (const l of headLines(scan.value.head)) {
      written += utf8Length(l) + 1;
      if (written > limit) past();
      const r = onLine(l);
      if (r !== undefined) await r;
      lines += 1;
    }
    for (const f of scan.value.files) {
      for (const l of fileLineMakers(f)) {
        if (written + l.least > limit) past();
        const text = l.make();
        written += utf8Length(text) + 1;
        if (written > limit) past();
        const r = onLine(text);
        if (r !== undefined) await r;
        lines += 1;
      }
    }
    const end = endLine(scan.value.files.length);
    written += utf8Length(end) + 1;
    if (written > limit) past();
    const r = onLine(end);
    if (r !== undefined) await r;
    lines += 1;
    return { lines, bytes: written };
  });
}

/**
 * Reads the text form back into a scan. Each line must be exactly the line {@link textOfScan} writes for what it
 * says, so that one set of facts has one text, as it has one layout. Given bytes, they must be UTF-8 without a
 * byte-order mark, decoded strictly; given a string, it is taken as those bytes decoded.
 */
export function scanOfText(text: string | Uint8Array): Result<Scan> {
  try {
    return { ok: true, value: parseText(typeof text === "string" ? text : decodeText(text, "the text")) };
  } catch (error) {
    if (error instanceof Refusal) return { ok: false, reason: error.message };
    throw error;
  }
}

function parseText(text: string): Scan {
  if (typeof text !== "string" || !text.endsWith("\n")) refuse("the text does not end with a line break");
  const lines = text.slice(0, -1).split("\n");
  let n = 0;
  const next = (): unknown[] => {
    if (n >= lines.length) refuse("the text stops before its end line");
    const raw = lines[n++];
    let value: unknown;
    try {
      value = JSON.parse(raw);
    } catch {
      return refuse(`line ${n} is not JSON`);
    }
    if (!Array.isArray(value)) refuse(`line ${n} is not a JSON array`);
    return value;
  };
  // The lines from `first` (counted from 0) must be exactly `written`; a refusal names the first line that differs.
  const expectSame = (first: number, written: string[]): void => {
    written.forEach((w, k) => {
      if (lines[first + k] !== w) refuse(`line ${first + k + 1} is not written as the text form writes it: ${JSON.stringify((lines[first + k] ?? "").slice(0, 120))}`);
    });
  };
  next();
  expectSame(0, [line([null, "format", TEXT_FORMAT, LAYOUT_VERSION])]);
  const location = next();
  if (location[0] !== null || location[1] !== "location" || location.length !== 5) refuse("the second line is not the location");
  const scanner = next();
  if (scanner[0] !== null || scanner[1] !== "scanner" || scanner.length !== 3) refuse("the third line is not the scanner");
  const head: ScanHead = { location: { root: location[2] as string, baseLayer: location[3] as string, extension: location[4] as string }, scanner: scanner[2] as string, leftOut: [] };
  let row = next();
  while (row[0] === null && row[1] === "left-out") {
    if (row.length !== 5) refuse(`line ${n} is not a left-out line`);
    head.leftOut.push({ reason: row[2] as string, count: row[3] as number, detail: row[4] as string });
    row = next();
  }
  headBytes(head);
  expectSame(0, headLines(head));
  const files: StoredFile[] = [];
  while (!(row[0] === null && row[1] === "end")) {
    const start = n - 1;
    const path = row[0];
    if (typeof path !== "string" || row[1] !== "file" || row.length !== 5) refuse(`line ${n} is not a file's first line`);
    const file: StoredFile = { codePath: path, layer: row[2] as number, entries: [], authored: "", symbols: [], dependencies: [] };
    if (row[3] !== null) file.archetype = row[3] as string;
    if (row[4] !== null) file.generatedAt = row[4] as string;
    row = next();
    if (row[0] !== path || row[1] !== "authored" || row.length !== 3) refuse(`line ${n} is not ${JSON.stringify(path)}'s authored words`);
    file.authored = row[2] as string;
    row = next();
    const take = (kind: string): unknown[] => {
      const items: unknown[] = [];
      while (row[0] === path && row[1] === kind) {
        if (row.length !== 3) refuse(`line ${n} is not one ${kind}`);
        items.push(row[2]);
        row = next();
      }
      return items;
    };
    file.entries = take("entry").map((e) => fromJson(e) as StoredEntry);
    file.symbols = take("symbol").map((s) => fromJson(s) as StoredSymbol);
    file.dependencies = take("dependency").map((d) => fromJson(d) as StoredDependency);
    const cited = take("cited-by");
    if (cited.length > 1) refuse(`${JSON.stringify(path)} has two cited-by lines`);
    if (cited.length === 1) file.citedBy = fromJson(cited[0]) as StoredFile["citedBy"];
    const reExports = take("re-exports");
    if (reExports.length > 1) refuse(`${JSON.stringify(path)} has two re-exports lines`);
    if (reExports.length === 1) file.reExports = fromJson(reExports[0]) as StoredFile["reExports"];
    // The unread lines' line alone may hold a fourth value, the word that the file's reader read none of it.
    const unread: unknown[] = [];
    while (row[0] === path && row[1] === "unread-lines") {
      if (row.length === 4 && row[3] === WHOLE) file.unreadWhole = true;
      else if (row.length !== 3) refuse(`line ${n} is not one unread-lines`);
      unread.push(row[2]);
      row = next();
    }
    if (unread.length > 1) refuse(`${JSON.stringify(path)} has two unread-lines lines`);
    if (unread.length === 1) {
      const runs = unread[0];
      if (!Array.isArray(runs) || !runs.every((run) => Array.isArray(run) && run.length === 2)) refuse(`${JSON.stringify(path)}'s unread lines are not pairs of line numbers`);
      file.unreadLines = (runs as unknown[][]).map(([from, to]) => ({ from: from as number, to: to as number }));
    }
    const unlinked = take("left-unlinked");
    if (unlinked.length > 1) refuse(`${JSON.stringify(path)} has two left-unlinked lines`);
    if (unlinked.length === 1) file.leftUnlinked = fromJson(unlinked[0]) as StoredFile["leftUnlinked"];
    const fileBytesLines = take("file-bytes");
    if (fileBytesLines.length > 1) refuse(`${JSON.stringify(path)} has two file-bytes lines`);
    if (fileBytesLines.length === 1) file.fileBytes = fromJson(fileBytesLines[0]) as number;
    const descLines = take("description");
    if (descLines.length > 1) refuse(`${JSON.stringify(path)} has two description lines`);
    if (descLines.length === 1) file.description = fromJson(descLines[0]) as string;
    // The file's facts must be what the layout can hold, and its lines exactly those the text form writes for them.
    const held = walkFile(new Encoding(new Map(), []), file);
    expectSame(start, fileLines(held));
    if (files.length > 0 && comparePaths(files[files.length - 1].codePath, path) >= 0) refuse(`the files are not in path order at ${JSON.stringify(path)}`);
    files.push(held);
  }
  if (row.length !== 3 || row[2] !== files.length) refuse(`line ${n}, the end line, does not count the ${files.length} files`);
  expectSame(n - 1, [endLine(files.length)]);
  if (n !== lines.length) refuse(`line ${n + 1} comes after the end line`);
  const scan = { head, files };
  checkSections(scan);
  return scan;
}

/**
 * Refuses facts whose layout would hold a section past {@link MAX_SECTION}: the head, the strings first met in each group of
 * files, the group's records, the paths and the wires, each sized as the writer sets it down. Their sizes depend on the
 * facts alone, not on any compressor, so a text holding such facts is no valid file's text.
 */
function checkSections(scan: Scan): void {
  const ids = new Map<string, number>();
  const paths = scan.files.map((f) => f.codePath);
  const index = new Map(paths.map((p, i) => [p, i]));
  checkDocPathCollisions(scan.head.location, paths, index);
  const tooLarge = (what: string, size: number): void => {
    if (size > MAX_SECTION) refuse(`these facts would set down ${what} of ${size} bytes, past the layout's ${MAX_SECTION}`);
  };
  tooLarge("the head", headBytes(scan.head).length);
  let fresh: string[] = [];
  let records = 0;
  let files = 0;
  const outbound: number[][] = [];
  scan.files.forEach((f, i) => {
    const encoding = new Encoding(ids, fresh);
    walkFile(encoding, f);
    records += encoding.out.length;
    files += 1;
    outbound.push(outboundOf(f, index));
    if (files === CHUNK || i === scan.files.length - 1) {
      tooLarge("a section of strings", stringsBytes(fresh).length);
      tooLarge("a section of records", records);
      fresh = [];
      records = 0;
      files = 0;
    }
  });
  tooLarge("the paths", pathsBytes(paths).length);
  tooLarge("the wires", wiresBytes(outbound).length);
}

/** A parsed JSON value with its members' absence kept: `null` never stands for a fact, so it is refused. */
function fromJson(value: unknown): unknown {
  if (value === null) refuse("a null where a fact belongs");
  return value;
}

/** Reads the text form and writes its layout: the bytes {@link textOf} came from, when it came from bytes. */
export async function bytesOfText(text: string | Uint8Array): Promise<Result<Uint8Array>> {
  const scan = scanOfText(text);
  return scan.ok ? writeScan(scan.value) : scan;
}

// ============================================================================
// The graph
// ============================================================================

/** How an edge arose. */
export type EdgeKind = "import" | "re-export" | "returns" | "parameter" | "extends" | "implements" | "constraint";

/** One reference a file makes, with the scanned file it lands on, if any. */
export interface GraphEdge {
  kind: EdgeKind;
  label: string;
  link?: string;
  to?: string;
  toSymbol?: string;
  from?: string;
  parameter?: string;
  typeOnly?: boolean;
  basis?: "contract" | "configuration";
  /** For a name kept without a link, the kind of opening it names, as its line says. */
  opening?: string;
}

/**
 * The words a dependency line may give after its basis to say what kind of opening a name kept without a link names: the
 * same as the engine's `KEPT_NAME_KINDS` (`openings.ts`), which this package does not depend on; an integration test,
 * `kept-name-kinds.test.ts`, holds the two equal.
 */
export const KEPT_NAME_KINDS: ReadonlySet<string> = new Set(["route", "address", "service-contract", "procedure", "table", "view", "sql-function", "sequence", "sql-type", "database-object"]);

/** One file of the graph: its facts without what its links name, and its edges and wires. */
export interface GraphFile {
  codePath: string;
  docPath: string;
  layer: number;
  archetype?: string;
  entries: StoredEntry[];
  fileBytes?: number;
  generatedAt?: string;
  authored: string;
  description?: string;
  symbols: unknown[];
  dependencies: unknown[];
  citedBy?: { label: string; link: string }[];
  reExports?: StoredReExport[];
  unreadLines?: { from: number; to: number }[];
  unreadWhole?: true;
  /** What the file's reader drew no line for, as its doc says; held apart from the edges, never a line. */
  leftUnlinked?: { reason: string; names: string[] }[];
  edges: GraphEdge[];
  outbound: string[];
  inbound: string[];
  /** The declarations this file's documentation names on scanned files; present only when there is one. */
  documentation?: DocumentationEdge[];
  /** The files, other than this one, whose documentation names a declaration of this one, in path order; present only when there is one. */
  documentedBy?: string[];
}

/**
 * One reference a symbol's documentation makes to a scanned file: the author's word that the two are related, which
 * is not a use, so that nothing that follows the edges or the wires follows it.
 */
export interface DocumentationEdge {
  label: string;
  link: string;
  to: string;
  element?: string;
  toSymbol?: string;
  from?: string;
}

/** The graph of a scan: its location and every file keyed by path, in path order. */
export interface Graph extends Location {
  files: Record<string, GraphFile>;
}

const REFERENCE_KIND = { Returns: "returns", Extends: "extends", Implements: "implements", Constraints: "constraint" } as const;

/** Where a file's document is: the location's root, its base layer, and the path with the extension. */
export function docPathOf(location: Location, codePath: string): string {
  return [location.root, location.baseLayer, `${codePath}${location.extension}`].filter((s) => s !== "").join("/");
}

// eslint-disable-next-line no-control-regex -- the control characters are what a link cannot hold
const LINK_UNSAFE = /[%&#?()<>\\\x00-\x20\x7f\u2028\u2029]/gu;

function encodeLinkPath(p: string): string {
  return p.replace(LINK_UNSAFE, (ch) => Array.from(encoder.encode(ch), (b) => `%${b.toString(16).toUpperCase().padStart(2, "0")}`).join(""));
}

/**
 * Derives the deterministic relative Markdown link from `fromCodePath`'s document to `toCodePath`'s document
 * (and optional symbol anchor `toSymbol`) under `location`.
 *
 * When `bareSelf` is true and `toCodePath === fromCodePath` with `toSymbol` present (as for intra-file type and
 * documentation references), returns `#${toSymbol}`. Otherwise returns a POSIX relative path always starting with
 * `./` or `../`, percent-encoded for Markdown link safety, followed by `#${toSymbol}` when present.
 */
export function docLinkOf(location: Location, fromCodePath: string, toCodePath: string, toSymbol?: string, bareSelf = false): string {
  if (bareSelf && toCodePath === fromCodePath && toSymbol !== undefined) return `#${toSymbol}`;
  const fromSlash = fromCodePath.lastIndexOf("/");
  const fromParts = fromSlash === -1 ? [] : fromCodePath.slice(0, fromSlash).split("/");
  const toParts = `${toCodePath}${location.extension}`.split("/");
  let common = 0;
  while (common < fromParts.length && common < toParts.length - 1 && fromParts[common] === toParts[common]) common += 1;
  const up = fromParts.length - common;
  const tail = toParts.slice(common).join("/");
  const relative = up > 0 ? `${"../".repeat(up)}${tail}` : `./${tail}`;
  const encoded = encodeLinkPath(relative);
  return toSymbol !== undefined ? `${encoded}#${toSymbol}` : encoded;
}

type LinkDeriver = (fromIndex: number, fromCodePath: string, toCodePath: string, toSymbol: string | undefined, bareSelf: boolean) => string;

/**
 * Derives relative Markdown links for a scan's graph in O(1) for same-folder targets and O(directory depth)
 * integer segment comparisons across folders, avoiding O(path length × edges) repeated prefix walks and allocations
 * while keeping cache memory bounded.
 */
function createLinkDeriver(location: Location, paths: readonly string[], index: Map<string, number>): LinkDeriver {
  const dirMap = new Map<string, number>();
  const segMap = new Map<string, number>();
  const dirSegIds: number[][] = [];
  const encodedSegs: string[] = [];
  const fileDir = new Int32Array(paths.length).fill(-1);
  const fileBase = new Array<string | undefined>(paths.length);
  const relDirCache = new Map<string, string>();
  const ext = location.extension;

  const internDir = (dir: string): number => {
    let id = dirMap.get(dir);
    if (id !== undefined) return id;
    id = dirSegIds.length;
    dirMap.set(dir, id);
    if (dir === "") {
      dirSegIds.push([]);
      return id;
    }
    const ids: number[] = [];
    for (const seg of dir.split("/")) {
      let sid = segMap.get(seg);
      if (sid === undefined) {
        sid = encodedSegs.length;
        segMap.set(seg, sid);
        encodedSegs.push(encodeLinkPath(seg));
      }
      ids.push(sid);
    }
    dirSegIds.push(ids);
    return id;
  };

  const ensureFile = (i: number): void => {
    if (fileDir[i] !== -1) return;
    const p = paths[i];
    const slash = p.lastIndexOf("/");
    const dir = slash === -1 ? "" : p.slice(0, slash);
    const base = slash === -1 ? p : p.slice(slash + 1);
    fileDir[i] = internDir(dir);
    fileBase[i] = encodeLinkPath(`${base}${ext}`);
  };

  const relPrefix = (fromDirId: number, toDirId: number): string => {
    if (fromDirId === toDirId) return "./";
    const key = `${fromDirId}\0${toDirId}`;
    const cached = relDirCache.get(key);
    if (cached !== undefined) return cached;
    const a = dirSegIds[fromDirId];
    const b = dirSegIds[toDirId];
    let common = 0;
    const limit = Math.min(a.length, b.length);
    while (common < limit && a[common] === b[common]) common += 1;
    const up = a.length - common;
    let out = up > 0 ? "../".repeat(up) : "./";
    for (let k = common; k < b.length; k += 1) out += `${encodedSegs[b[k]]}/`;
    if (relDirCache.size < 4096) relDirCache.set(key, out);
    return out;
  };

  return (fromIndex, fromCodePath, toCodePath, toSymbol, bareSelf) => {
    if (bareSelf && toCodePath === fromCodePath && toSymbol !== undefined) return `#${toSymbol}`;
    const toIndex = index.get(toCodePath);
    if (toIndex === undefined) return docLinkOf(location, fromCodePath, toCodePath, toSymbol, bareSelf);
    ensureFile(fromIndex);
    ensureFile(toIndex);
    const baseLink = `${relPrefix(fileDir[fromIndex], fileDir[toIndex])}${fileBase[toIndex]!}`;
    return toSymbol !== undefined ? `${baseLink}#${toSymbol}` : baseLink;
  };
}

function plainType(t: StoredType, link: string | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = { name: t.name };
  if (link !== undefined) out.link = link;
  if (t.array) out.array = true;
  if (t.promise) out.promise = true;
  return out;
}

/** The graph of a scan, each file's part built only when it is asked for. */
export interface GraphView extends Location {
  /** Every file's path, in path order. */
  paths: readonly string[];
  /** A file's part of the graph, built the first time it is asked for and kept; undefined for a path not scanned. */
  file(path: string): GraphFile | undefined;
}

/**
 * The graph the facts describe, by section 5 of the specification, each file's part built only when a consumer asks
 * for it. What every file's part needs of the others, the files that land on it and the files whose documentation
 * names it, is gathered first, in one pass over the targets alone; a file's edges, its symbols written plainly and the
 * rest wait until it is asked for. A target lands on a file when that target path was scanned.
 */
export function graphViewOf(scan: Scan): GraphView {
  // A scan read back carries its index from the walk: who lands on each file, and whose documentation names it, as
  // file numbers. A scan made in memory has it gathered here, in one pass over the targets.
  const given = graphIndexes.get(scan.files);
  const paths: readonly string[] = given?.paths ?? scan.files.map((f) => f.codePath);
  const index = new Map(paths.map((path, i) => [path, i]));
  let inbound: number[][];
  let documentedBy: Map<number, number[]>;
  if (given) {
    ({ inbound, documentedBy } = given);
  } else {
    inbound = paths.map(() => []);
    documentedBy = new Map();
    scan.files.forEach((f, i) => {
      for (const to of numbered(linkedTargets(f), f.codePath, index)) inbound[to].push(i);
      for (const to of numbered(documentedTargets(f), f.codePath, index)) pushTo(documentedBy, to, i);
    });
  }
  const built = new Map<string, GraphFile>();
  const deriveLink = createLinkDeriver(scan.head.location, paths, index);
  const { root, baseLayer, extension } = scan.head.location;
  return {
    root,
    baseLayer,
    extension,
    paths,
    file: (path) => {
      const i = index.get(path);
      if (i === undefined) return undefined;
      let file = built.get(path);
      if (file === undefined) {
        const named = documentedBy.get(i);
        file = graphFileOf(scan.files[i], i, scan.head.location, index, paths, deriveLink, inbound[i].map((j) => paths[j]), named && named.map((j) => paths[j]));
        built.set(path, file);
      }
      return file;
    }
  };
}

/** What a scan read back gathered in its walk for its graph, kept apart and found by the scan's list of files. */
const graphIndexes = new WeakMap<object, { paths: readonly string[]; inbound: number[][]; documentedBy: Map<number, number[]> }>();

/** The canonical target paths a file's documentation references name, where resolved. */
function documentedTargets(f: StoredFile): string[] {
  const out: string[] = [];
  for (const sym of f.symbols) for (const d of sym.documentation) if (d.to !== undefined) out.push(d.to);
  return out;
}

function pushTo(lists: Map<number, number[]>, key: number, value: number): void {
  const list = lists.get(key);
  if (list) list.push(value);
  else lists.set(key, [value]);
}

/**
 * The scanned files the targets name, other than `self`, each once, as numbers in path order: each target is looked
 * up once by its path, and only numbers are compared, so that a long shared beginning is never walked twice.
 */
function numbered(targets: (string | undefined)[], self: string, index: Map<string, number>): number[] {
  const own = index.get(self);
  const set = new Set<number>();
  for (const t of targets) {
    const i = t === undefined ? undefined : index.get(t);
    if (i !== undefined && i !== own) set.add(i);
  }
  return [...set].sort((a, b) => a - b);
}

/** One file's part of the graph, given the scan's paths by number and what the other files say of it. */
function graphFileOf(f: StoredFile, fileIndex: number, location: Location, index: Map<string, number>, paths: readonly string[], deriveLink: LinkDeriver, inbound: string[], documentedBy: string[] | undefined): GraphFile {
  const edges: GraphEdge[] = [];
  const dependencies: unknown[] = [];
  for (const d of f.dependencies) {
    const edge: GraphEdge = { kind: d.qualifiers.includes("re-export") ? "re-export" : "import", label: d.label };
    let link: string | undefined;
    if (d.to !== undefined) {
      link = deriveLink(fileIndex, f.codePath, d.to, d.toSymbol, false);
      edge.link = link;
      if (index.has(d.to)) {
        edge.to = d.to;
        if (d.toSymbol !== undefined) edge.toSymbol = d.toSymbol;
      }
    }
    if (d.qualifiers.includes("type-only")) edge.typeOnly = true;
    const basis = d.qualifiers.find((q): q is "contract" | "configuration" => q === "contract" || q === "configuration");
    if (basis) edge.basis = basis;
    const opening = d.to === undefined ? d.qualifiers.find((q) => KEPT_NAME_KINDS.has(q)) : undefined;
    if (opening) edge.opening = opening;
    edges.push(edge);
    dependencies.push(
      link !== undefined
        ? { label: d.label, link, qualifiers: d.qualifiers, ...(d.symbols ? { symbols: d.symbols } : {}) }
        : { label: d.label, qualifiers: d.qualifiers, ...(d.symbols ? { symbols: d.symbols } : {}) }
    );
  }
  const symbols: unknown[] = [];
  const documentation: DocumentationEdge[] = [];
  for (const s of f.symbols) {
    const mapType = (t: StoredType, kind: EdgeKind, parameter?: string): Record<string, unknown> => {
      if (t.to === undefined) return plainType(t, undefined);
      const link = deriveLink(fileIndex, f.codePath, t.to, t.toSymbol, true);
      const edge: GraphEdge = { kind, label: t.name, link };
      if (index.has(t.to)) {
        edge.to = t.to;
        if (t.toSymbol !== undefined) edge.toSymbol = t.toSymbol;
      }
      if (s.slug !== undefined) edge.from = s.slug;
      if (parameter !== undefined) edge.parameter = parameter;
      edges.push(edge);
      return plainType(t, link);
    };
    const references = s.references.map((r) =>
      r.role === "Parameters"
        ? { role: r.role, parameters: r.parameters.map((p) => ({ name: p.name, types: p.types.map((t) => mapType(t, "parameter", p.name)) })) }
        : { role: r.role, types: r.types.map((t) => mapType(t, REFERENCE_KIND[r.role])) }
    );
    symbols.push({
      name: s.name,
      slug: s.slug,
      kind: s.kind,
      flags: s.flags,
      references,
      sections: s.sections,
      source: s.source,
      ...(s.openings !== undefined ? { openings: s.openings } : {}),
      ...(s.contracts !== undefined ? { contracts: s.contracts } : {})
    });
    // The documentation's references that land on a scanned file: a relation of its own, never an edge or a wire.
    for (const d of s.documentation) {
      if (d.to === undefined || !index.has(d.to)) continue;
      const reference: DocumentationEdge = { label: d.name, link: deriveLink(fileIndex, f.codePath, d.to, d.toSymbol, true), to: d.to };
      if (d.element !== undefined) reference.element = d.element;
      if (d.toSymbol !== undefined) reference.toSymbol = d.toSymbol;
      if (s.slug !== undefined) reference.from = s.slug;
      documentation.push(reference);
    }
  }
  const outbound = numbered(edges.map((e) => e.to), f.codePath, index).map((i) => paths[i]);
  const file: GraphFile = {
    codePath: f.codePath,
    docPath: docPathOf(location, f.codePath),
    layer: f.layer,
    archetype: f.archetype,
    entries: f.entries,
    ...(f.fileBytes !== undefined ? { fileBytes: f.fileBytes } : {}),
    generatedAt: f.generatedAt,
    authored: f.authored,
    ...(f.description !== undefined ? { description: f.description } : {}),
    symbols,
    dependencies,
    citedBy: f.citedBy,
    reExports: f.reExports,
    ...(f.unreadLines !== undefined ? { unreadLines: f.unreadLines } : {}),
    ...(f.unreadWhole ? { unreadWhole: true as const } : {}),
    ...(f.leftUnlinked !== undefined ? { leftUnlinked: f.leftUnlinked } : {}),
    edges,
    outbound,
    inbound
  };
  if (documentation.length > 0) file.documentation = documentation;
  if (documentedBy !== undefined) file.documentedBy = documentedBy;
  return file;
}

/** The whole graph the facts describe, every file's part built: {@link graphViewOf} asked for each file in turn. */
export function graphOf(scan: Scan): Graph {
  const view = graphViewOf(scan);
  // No prototype, so that a file named `__proto__`, `constructor` or `toString` is a file like any other, and a path
  // no file has answers nothing.
  const files = Object.create(null) as Record<string, GraphFile>;
  for (const path of view.paths) files[path] = view.file(path)!;
  const { root, baseLayer, extension } = view;
  return { root, baseLayer, extension, files };
}
