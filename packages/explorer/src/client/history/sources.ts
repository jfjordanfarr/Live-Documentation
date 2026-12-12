/**
 * Browser-side `ByteRangeSource` adapters for reading a chunked `history.fpk` companion over HTTP `Range`
 * (with automatic `200 OK` fallback when a static host does not serve byte ranges), local `File.slice` /
 * `FileSystemDirectoryHandle` on `file://` with zero web server, or embedded base64 inside a single-file HTML.
 *
 * Enforces same-origin HTTP requests and never imports Node builtins.
 *
 * @module history/sources
 */

import {
  base64ByteRangeSource,
  blobByteRangeSource,
  HISTORY_HEADER_BYTES,
  memoryByteRangeSource,
  type ByteRangeSource
} from "@live-documentation/stored-form/history";

import { ExplorerRefusal } from "../errors";

export { base64ByteRangeSource, blobByteRangeSource, memoryByteRangeSource, type ByteRangeSource };

/** Minimal File System Access directory handle subset needed to open `history.fpk` directly from a chosen folder. */
export interface DirectoryHandleLike {
  getFileHandle(name: string): Promise<{ getFile(): Promise<Blob> }>;
}

/**
 * Opens `history.fpk` (or another named file) inside a browser `FileSystemDirectoryHandle` via `File.slice`.
 * Returns `null` when the file is absent in that directory.
 */
export async function directoryHandleHistorySource(
  directory: DirectoryHandleLike,
  filename = "history.fpk"
): Promise<ByteRangeSource | null> {
  try {
    const fileHandle = await directory.getFileHandle(filename);
    const file = await fileHandle.getFile();
    return blobByteRangeSource(file);
  } catch (error) {
    if (error && typeof error === "object" && (error as { name?: string }).name === "NotFoundError") {
      return null;
    }
    throw error;
  }
}

/** Parses `Content-Range: bytes <start>-<end>/<total>` or `bytes *\/<total>`, returning total byte length or null. */
function parseContentRangeTotal(header: string | null): number | null {
  if (!header) return null;
  const match = /^bytes\s+(?:(\d+)-(\d+)|\*)\/(\d+)$/iu.exec(header.trim());
  if (!match) return null;
  const total = Number(match[3]);
  return Number.isSafeInteger(total) && total >= 0 ? total : null;
}

/** Parses `Content-Range: bytes <start>-<end>/<total>` and verifies it covers `[offset, offset + length - 1]`. */
function parseContentRangeSpan(header: string | null): { start: number; end: number; total: number } | null {
  if (!header) return null;
  const match = /^bytes\s+(\d+)-(\d+)\/(\d+)$/iu.exec(header.trim());
  if (!match) return null;
  const start = Number(match[1]);
  const end = Number(match[2]);
  const total = Number(match[3]);
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || !Number.isSafeInteger(total)) return null;
  return { start, end, total };
}

/** Optional overrides for {@link httpRangeByteRangeSource}, primarily for unit testing. */
export interface HttpRangeSourceOptions {
  /** Custom `fetch` implementation for unit tests; defaults to `globalThis.fetch`. */
  fetch?: typeof globalThis.fetch;
  /** Expected same-origin string; defaults to `window.location.origin` when running in a browser window. */
  origin?: string;
}

/**
 * Random-access HTTP `ByteRangeSource` over a same-origin `history.fpk` URL.
 *
 * Probes with a single 12-byte `Range: bytes=0-11` request (matching the pack header, so the header read costs zero
 * extra round-trips):
 * - On `206 Partial Content`, reads subsequent chunks with exact `Range` headers.
 * - On `200 OK` (servers or proxies without Range support), buffers the body once in memory and serves all reads
 *   locally without issuing duplicate fetches.
 */
export function httpRangeByteRangeSource(url: URL, options: HttpRangeSourceOptions = {}): ByteRangeSource {
  const expectedOrigin = options.origin ?? (typeof window !== "undefined" ? window.location.origin : undefined);
  if (expectedOrigin !== undefined && url.origin !== expectedOrigin) {
    throw new ExplorerRefusal(`The Explorer reads only from its own site, and ${url.origin} is not it.`);
  }
  const doFetch = options.fetch ?? globalThis.fetch.bind(globalThis);

  let knownSize: number | null = null;
  let fullBytes: Uint8Array | null = null;
  let cachedPrefix: Uint8Array | null = null;
  let probePromise: Promise<number> | null = null;

  const probe = async (): Promise<number> => {
    if (knownSize !== null) return knownSize;
    const response = await doFetch(url.href, {
      cache: "no-store",
      headers: { Range: `bytes=0-${HISTORY_HEADER_BYTES - 1}` }
    });
    if (response.status === 206) {
      const total = parseContentRangeTotal(response.headers.get("content-range"));
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (total !== null) {
        knownSize = total;
        if (bytes.length > 0) cachedPrefix = bytes;
        return total;
      }
      // Server returned 206 without Content-Range: fall back cleanly to a plain GET.
    } else if (response.status === 200) {
      const bytes = new Uint8Array(await response.arrayBuffer());
      fullBytes = bytes;
      knownSize = bytes.byteLength;
      return knownSize;
    } else if (response.status === 416) {
      const total = parseContentRangeTotal(response.headers.get("content-range"));
      if (total !== null) {
        knownSize = total;
        return total;
      }
      throw new ExplorerRefusal(`No history at ${url.pathname} (416).`);
    } else if (!response.ok) {
      throw new ExplorerRefusal(`No history at ${url.pathname} (${response.status}).`);
    }

    const fallback = await doFetch(url.href, { cache: "no-store" });
    if (!fallback.ok) {
      throw new ExplorerRefusal(`No history at ${url.pathname} (${fallback.status}).`);
    }
    const all = new Uint8Array(await fallback.arrayBuffer());
    fullBytes = all;
    knownSize = all.byteLength;
    return knownSize;
  };

  const ensureSize = (): Promise<number> => {
    if (knownSize !== null) return Promise.resolve(knownSize);
    probePromise ??= probe().catch((error: unknown) => {
      probePromise = null;
      throw error;
    });
    return probePromise;
  };

  return {
    size: ensureSize,
    async read(offset: number, length: number): Promise<Uint8Array> {
      const total = await ensureSize();
      if (!Number.isSafeInteger(offset) || offset < 0) {
        throw new ExplorerRefusal(`Invalid byte offset ${offset} reading ${url.pathname}.`);
      }
      if (!Number.isSafeInteger(length) || length < 0 || offset + length > total) {
        throw new ExplorerRefusal(`Byte range [${offset}, ${offset + length}) exceeds ${url.pathname} (${total} bytes).`);
      }
      if (length === 0) return new Uint8Array(0);
      if (fullBytes !== null) {
        return fullBytes.subarray(offset, offset + length);
      }
      if (cachedPrefix !== null && offset + length <= cachedPrefix.length) {
        return cachedPrefix.subarray(offset, offset + length);
      }
      const end = offset + length - 1;
      const response = await doFetch(url.href, {
        cache: "no-store",
        headers: { Range: `bytes=${offset}-${end}` }
      });
      if (response.status === 206) {
        const span = parseContentRangeSpan(response.headers.get("content-range"));
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (span && (span.start !== offset || span.end !== end || span.total !== total)) {
          throw new ExplorerRefusal(`Unexpected Content-Range for ${url.pathname}: expected ${offset}-${end}/${total}.`);
        }
        if (bytes.byteLength !== length) {
          throw new ExplorerRefusal(`Short range read from ${url.pathname}: expected ${length} bytes, got ${bytes.byteLength}.`);
        }
        return bytes;
      }
      if (response.status === 200) {
        const bytes = new Uint8Array(await response.arrayBuffer());
        fullBytes = bytes;
        knownSize = bytes.byteLength;
        if (offset + length > bytes.byteLength) {
          throw new ExplorerRefusal(`Byte range [${offset}, ${offset + length}) exceeds ${url.pathname} (${bytes.byteLength} bytes).`);
        }
        return bytes.subarray(offset, offset + length);
      }
      throw new ExplorerRefusal(`Failed to read history range from ${url.pathname} (${response.status}).`);
    }
  };
}
