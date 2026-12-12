/**
 * Shared zero-dependency binary framing, compression, hashing, varint, and
 * path/string validation primitives for Live Documentation stored forms
 * (`scan.fpk` and `history.fpk`).
 *
 * @remarks
 * Imports nothing and uses only Web Standard APIs available in both Node and
 * browsers (`CompressionStream`, `DecompressionStream`, `crypto.subtle`,
 * `TextEncoder`, `TextDecoder`). Every untrusted-byte bound and refusal follows
 * `docs/architecture/stored-form.md`.
 *
 * @module
 */

/** The answer of a reader: facts, or a refusal that says why. */
export type Result<T> = { ok: true; value: T } | { ok: false; reason: string };

/** The most bytes one section may inflate to. A writer refuses facts that would need more. */
export const MAX_SECTION = 64 * 1024 * 1024;

/** The most a raw deflate stream can grow, per stored byte, with slack for the smallest streams. */
export const MAX_RATIO = 1032;
/** Small-stream slack added to {@link MAX_RATIO} when checking deflate expansion bounds. */
export const RATIO_SLACK = 1024;

/** Fixed byte length of a section frame header: kind (1) + u32 (4) + rawLength (4) + storedLength (4) + sha256 (32). */
export const FRAME_HEADER = 1 + 4 + 4 + 4 + 32;

/** Largest unsigned 32-bit integer. */
export const MAX_U32 = 0xffffffff;

/**
 * The most bytes a whole file's sections may inflate to, by the file's size: 64 times it, and a mebibyte. Every fact a
 * reader builds takes at least one of those bytes, so this bounds what reading costs by the file's size. Real scans
 * inflate about four times (the measurements beside the specification).
 */
export function inflationBound(fileBytes: number): number {
  return 64 * fileBytes + 1024 * 1024;
}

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

/** Throws a {@link Refusal} with the given human-readable reason. */
export function refuse(reason: string): never {
  throw new Refusal(reason);
}

/** Runs `work`, turning any thrown {@link Refusal} into `{ ok: false, reason }`. */
export async function settle<T>(work: () => Promise<T>): Promise<Result<T>> {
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

/** Shared UTF-8 text encoder. */
export const encoder = new TextEncoder();
/** Shared strict UTF-8 text decoder (refuses invalid byte sequences, ignores BOM). */
export const strictDecoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

/** Growable little-endian binary writer with canonical LEB128 varint encoding. */
export class Out {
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

  /** Appends one unsigned byte. */
  byte(b: number): void {
    this.room(1);
    this.buf[this.length++] = b;
  }

  /** Appends an unsigned 32-bit canonical LEB128 varint. */
  varint(n: number): void {
    if (!Number.isInteger(n) || n < 0 || n > MAX_U32) refuse(`a number the layout cannot hold: ${n}`);
    this.room(5);
    while (n >= 0x80) {
      this.buf[this.length++] = (n & 0x7f) | 0x80;
      n = Math.floor(n / 128);
    }
    this.buf[this.length++] = n;
  }

  /** Unsigned 53-bit LEB128 varint (0 to 2^53 - 1, at most eight bytes) for file byte sizes and offsets. */
  varint53(n: number): void {
    if (!Number.isSafeInteger(n) || n < 0) refuse(`a size the layout cannot hold: ${n}`);
    this.room(8);
    while (n >= 0x80) {
      this.buf[this.length++] = (n % 128) | 0x80;
      n = Math.floor(n / 128);
    }
    this.buf[this.length++] = n;
  }

  /** Appends an unsigned 32-bit little-endian integer. */
  u32(n: number): void {
    if (!Number.isInteger(n) || n < 0 || n > MAX_U32) refuse(`a 32-bit number the layout cannot hold: ${n}`);
    this.room(4);
    new DataView(this.buf.buffer).setUint32(this.length, n, true);
    this.length += 4;
  }

  /** Unsigned 64-bit little-endian integer restricted to JavaScript's exact safe integer range (0 to 2^53 - 1). */
  u64(n: number): void {
    if (!Number.isSafeInteger(n) || n < 0) refuse(`a 64-bit offset the layout cannot hold: ${n}`);
    const low = n >>> 0;
    const high = Math.floor(n / 0x100000000);
    this.room(8);
    const view = new DataView(this.buf.buffer);
    view.setUint32(this.length, low, true);
    view.setUint32(this.length + 4, high, true);
    this.length += 8;
  }

  /** Appends raw bytes verbatim. */
  bytes(b: Uint8Array): void {
    this.room(b.length);
    this.buf.set(b, this.length);
    this.length += b.length;
  }

  /** Appends a varint UTF-8 byte length followed by UTF-8 bytes. */
  text(s: string): void {
    const b = encoder.encode(s);
    this.varint(b.length);
    this.bytes(b);
  }

  /** Returns a trimmed copy of all bytes written so far. */
  done(): Uint8Array {
    return this.buf.slice(0, this.length);
  }
}

/** Bounds-checked binary reader refusing early EOF, overlong varints, and trailing bytes. */
export class In {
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

  /** Remaining unread byte count. */
  get left(): number {
    return this.b.length - this.at;
  }

  /** Reads one unsigned byte. */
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

  /** Reads a contiguous view of `n` bytes, refusing if fewer remain. */
  slice(n: number): Uint8Array {
    if (n > this.left) refuse(`${this.what} claims ${n} bytes where ${this.left} are left`);
    const out = this.b.subarray(this.at, this.at + n);
    this.at += n;
    return out;
  }

  /** Reads a varint-prefixed strict UTF-8 string. */
  text(): string {
    return decodeText(this.slice(this.varint()), this.what);
  }

  /** Asserts that no unread trailing bytes remain. */
  end(): void {
    if (this.left !== 0) refuse(`${this.what} has ${this.left} bytes after its last fact`);
  }
}

/** Decodes strict UTF-8 bytes, refusing malformed byte sequences. */
export function decodeText(bytes: Uint8Array, what: string): string {
  try {
    return strictDecoder.decode(bytes);
  } catch {
    return refuse(`${what} holds text that is not UTF-8`);
  }
}

/** Concatenates byte slices into one contiguous `Uint8Array`. */
export function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** Reads an unsigned 32-bit little-endian integer at byte offset `at`. */
export function u32At(bytes: Uint8Array, at: number): number {
  return new DataView(bytes.buffer, bytes.byteOffset + at, 4).getUint32(0, true);
}

/** Reads an unsigned 64-bit little-endian integer, refusing values beyond JavaScript's exact 53-bit range. */
export function u64At(bytes: Uint8Array, at: number, what: string): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset + at, 8);
  const low = view.getUint32(0, true);
  const high = view.getUint32(4, true);
  if (high > 0x001fffff) refuse(`${what} holds a 64-bit offset past 2^53 - 1`);
  return high * 0x100000000 + low;
}

/** Byte-for-byte equality check (fails fast on length mismatch or first differing byte). */
export function equalBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return false;
  return true;
}

/** Computes a SHA-256 digest via WebCrypto `crypto.subtle`. */
export async function sha256(bytes: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes as Uint8Array<ArrayBuffer>));
}

/** Formats bytes as lowercase hexadecimal. */
export function hex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Drains a byte stream up to `limit` bytes, cancelling and refusing the moment output exceeds `limit`. */
export async function drain(readable: ReadableStream<Uint8Array>, limit: number, what: string): Promise<Uint8Array> {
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

/** Compresses raw bytes with raw deflate (`CompressionStream("deflate-raw")`). */
export async function deflate(raw: Uint8Array): Promise<Uint8Array> {
  const stream = new CompressionStream("deflate-raw");
  const writer = stream.writable.getWriter();
  const written = writer.write(raw as Uint8Array<ArrayBuffer>).then(() => writer.close());
  const out = await drain(stream.readable, Number.MAX_SAFE_INTEGER, "a section");
  await written;
  return out;
}

/** Inflates a raw deflate stream that must give exactly `rawLength` bytes, stopping the moment it would give more. */
export async function inflateExact(stored: Uint8Array, rawLength: number, what: string): Promise<Uint8Array> {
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

/** Validates that `s` is a well-formed UTF-16 string without lone surrogates. */
export function checkText(s: unknown, what: string): string {
  if (typeof s !== "string") refuse(`${what} is not text`);
  if (!s.isWellFormed()) refuse(`${what} holds a lone surrogate, which UTF-8 cannot carry`);
  return s;
}

/** True when `c` is an ASCII Latin letter (`A-Z` or `a-z`). */
export function isAsciiLetter(c: number): boolean {
  return (c >= 0x41 && c <= 0x5a) || (c >= 0x61 && c <= 0x7a);
}

/** True when a code unit is a Unicode bidirectional control (U+061C, U+200E, U+200F, U+202A..U+202E, U+2066..U+2069). */
export function isBidiControl(c: number): boolean {
  return c === 0x061c || c === 0x200e || c === 0x200f || (c >= 0x202a && c <= 0x202e) || (c >= 0x2066 && c <= 0x2069);
}

/** True when a string names a place outside the scanned folder: an absolute path, a drive, a share or a file URL. */
export function isAbsolute(s: string): boolean {
  const c0 = s.charCodeAt(0);
  if (c0 === 0x2f || c0 === 0x5c) return true;
  if (s.charCodeAt(1) === 0x3a && isAsciiLetter(c0)) return true;
  // `x | 0x20` folds only the ASCII capital to its small letter for these letters, and leaves `:` as it is.
  return s.length >= 5 && (c0 | 0x20) === 0x66 && (s.charCodeAt(1) | 0x20) === 0x69 && (s.charCodeAt(2) | 0x20) === 0x6c && (s.charCodeAt(3) | 0x20) === 0x65 && s.charCodeAt(4) === 0x3a;
}

/** Validates a plain canonical workspace-relative path (no traversal, drive, backslash, NUL, or bidi controls). */
export function checkPath(s: unknown, what: string): string {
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

/** A symbol anchor slug: non-empty well-formed text with no ASCII C0 control, DEL, `#`, or bidirectional control. */
export function checkAnchor(s: unknown, what: string): string {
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
export function varintLength(n: number): number {
  if (n < 0x80) return 1;
  if (n < 0x4000) return 2;
  if (n < 0x200000) return 3;
  if (n < 0x10000000) return 4;
  return 5;
}

/** A head folder: empty, or a plain relative path. */
export function checkFolder(s: unknown, what: string): string {
  const folder = checkText(s, what);
  return folder === "" ? folder : checkPath(folder, what);
}

/** Validates an unsigned 32-bit integer count (0 to 2^32 - 1). */
export function checkCount(n: unknown, what: string): number {
  if (typeof n !== "number" || !Number.isInteger(n) || n < 0 || n > MAX_U32) refuse(`${what} is not a whole number from 0 to 2^32 - 1`);
  return n;
}

/** Validates an unsigned 53-bit integer size (0 to 2^53 - 1). */
export function checkSize(n: unknown, what: string): number {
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
