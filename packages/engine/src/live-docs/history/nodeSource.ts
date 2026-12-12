/**
 * Node-only random-access `ByteRangeSource` (`pread`) over a `history.fpk` file
 * on disk, with explicit file-descriptor lifecycle helpers so CLI commands and
 * generators never leak open handles.
 *
 * @module
 */

import { promises as fs } from "node:fs";
import type { FileHandle } from "node:fs/promises";

import {
  openHistoryPack,
  type ByteRangeSource,
  type HistoryPackReader
} from "@live-documentation/stored-form/history";

/** A `ByteRangeSource` backed by an open Node `FileHandle` (`pread`). */
export interface NodeByteRangeSource extends ByteRangeSource {
  /** Closes the underlying file descriptor. */
  close(): Promise<void>;
}

/** Opens `filePath` read-only and returns a `pread`-backed {@link NodeByteRangeSource}. */
export async function openNodeByteRangeSource(filePath: string): Promise<NodeByteRangeSource> {
  const handle: FileHandle = await fs.open(filePath, "r");
  let cachedSize: number | undefined;
  let closed = false;
  return {
    async size(): Promise<number> {
      if (closed) throw new Error(`history file handle for ${filePath} is already closed`);
      if (cachedSize !== undefined) return cachedSize;
      const measured = (await handle.stat()).size;
      cachedSize = measured;
      return measured;
    },
    async read(offset: number, length: number): Promise<Uint8Array> {
      if (closed) throw new Error(`history file handle for ${filePath} is already closed`);
      if (length === 0) return new Uint8Array(0);
      const buffer = Buffer.allocUnsafe(length);
      let filled = 0;
      while (filled < length) {
        const { bytesRead } = await handle.read(buffer, filled, length - filled, offset + filled);
        if (bytesRead === 0) {
          throw new Error(`unexpected EOF reading ${length} bytes at offset ${offset} in ${filePath} (read ${filled})`);
        }
        filled += bytesRead;
      }
      return new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
    },
    async close(): Promise<void> {
      if (closed) return;
      closed = true;
      await handle.close();
    }
  };
}

/** An opened `history.fpk` pack on disk with its explicit `close()` handle. */
export interface OpenNodeHistoryPack {
  reader: HistoryPackReader;
  source: NodeByteRangeSource;
  close(): Promise<void>;
}

/**
 * Opens and verifies a `history.fpk` file lazily via `pread` (reads only Header, Footer, `INDEX`, `HEAD`, and `PATHS`).
 * Always close the returned handle when finished, or prefer {@link withNodeHistoryPack}.
 */
export async function openNodeHistoryPack(filePath: string): Promise<OpenNodeHistoryPack> {
  const source = await openNodeByteRangeSource(filePath);
  try {
    const opened = await openHistoryPack(source);
    if (!opened.ok) {
      await source.close();
      throw new Error(`Cannot read ${filePath}: ${opened.reason}`);
    }
    return {
      reader: opened.value,
      source,
      close: () => source.close()
    };
  } catch (error) {
    await source.close();
    throw error;
  }
}

/** Opens a `history.fpk` lazily via `pread`, invokes `work`, and closes the file descriptor on return or throw. */
export async function withNodeHistoryPack<T>(
  filePath: string,
  work: (reader: HistoryPackReader, source: NodeByteRangeSource) => Promise<T>
): Promise<T> {
  const opened = await openNodeHistoryPack(filePath);
  try {
    return await work(opened.reader, opened.source);
  } finally {
    await opened.close();
  }
}
