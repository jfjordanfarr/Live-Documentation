/**
 * Streams canonical `StoredFile` records from the generator directly into
 * `@live-documentation/stored-form`'s writer in strict UTF-8 path order.
 *
 * Imports no `node:*` modules so browser scanning pages bundle it without Node
 * stand-ins.
 */

import {
  comparePaths,
  createWriter,
  type ScanHead,
  type StoredFile
} from "@live-documentation/stored-form";

/** Options accepted by {@link createStoredFormCollector}. */
export interface StoredFormCollectorOptions {
  /**
   * Every path the collector will be given, as a file or as one passed over ({@link StoredFormCollector.pass}). With
   * them it writes each file as soon as every path before it in the stored order has come, and holds only those that
   * came early; without them it holds every file until {@link StoredFormCollector.finish}.
   */
  paths?: Iterable<string>;
  /** Called with each framed chunk of stored-form bytes as the writer sets it down. */
  onBytes?: (bytes: Uint8Array) => void | Promise<void>;
}

/** Output returned by {@link StoredFormCollector.finish}. */
export interface StoredFormCollectorResult {
  bytes: Uint8Array;
  head: ScanHead;
}

/**
 * Collects canonical {@link StoredFile} records in any order and writes them in strict UTF-8
 * {@link comparePaths} order through `@live-documentation/stored-form`'s streaming writer.
 */
export interface StoredFormCollector {
  /** Adds a canonical {@link StoredFile}. */
  add(file: StoredFile): Promise<void>;
  /** Says that a path among the expected ones will not come as a file: one the run could not map. Nothing if it came. */
  pass(codePath: string): Promise<void>;
  /** Number of files collected, written or held. */
  size(): number;
  /**
   * Writes every file still held, in UTF-8 {@link comparePaths} order, and returns the finished bytes and head. A file
   * the writer refused, or one the collector could not place (a path given twice, or one it was not told to expect),
   * whenever it was met, fails the finish, as it did when every file waited for it.
   */
  finish(onProgress?: (done: number, total: number) => void): Promise<StoredFormCollectorResult>;
}

/** Half of a surrogate pair standing alone, which a JSON key or a script's string can spell by an escape (`"\ud800"`) and UTF-8 cannot carry. */
const LONE_SURROGATE = /\p{Cs}/gu;

/** A file's facts with each half of a surrogate pair replaced by U+FFFD, as any reader of text does, so that one odd name never stops a scan; the same object where there is none. */
function carried<Fact>(fact: Fact): Fact {
  if (typeof fact === "string") return (fact.search(LONE_SURROGATE) === -1 ? fact : fact.replace(LONE_SURROGATE, "\ufffd")) as Fact;
  if (fact === null || typeof fact !== "object") return fact;
  let changed: Fact | undefined;
  for (const [key, value] of Object.entries(fact)) {
    const now: unknown = carried(value);
    if (now === value) continue;
    changed ??= (Array.isArray(fact) ? [...fact] : { ...fact }) as Fact;
    (changed as Record<string, unknown>)[key] = now;
  }
  return changed ?? fact;
}

/**
 * Creates a {@link StoredFormCollector} for the given {@link ScanHead}.
 *
 * The writer takes files in canonical UTF-8 path order, and a run meets them in UTF-16 `inWorkspaceOrder`, which differs
 * only for code points above `U+FFFF` against `U+E000..U+FFFF`. Told every path it will be given, the collector writes a
 * file once every path before it has come, so that it holds only the few that came early.
 */
export function createStoredFormCollector(head: ScanHead, options: StoredFormCollectorOptions = {}): StoredFormCollector {
  const writer = createWriter(head, options.onBytes ? { onBytes: options.onBytes } : undefined);
  const expected = options.paths ? [...new Set(options.paths)].sort(comparePaths) : [];
  const isExpected = new Set(expected);
  const held = new Map<string, StoredFile>();
  const came = new Set<string>();
  let next = 0;
  let written = 0;
  let collected = 0;
  let refusal: { error: unknown } | undefined;
  // One write at a time, in the order the files are handed over; a refusal is kept for `finish` to throw.
  let queue: Promise<void> = Promise.resolve();
  const write = (file: StoredFile): Promise<void> => {
    queue = queue.then(async () => {
      if (refusal) return;
      try {
        await writer.add(file);
        written += 1;
      } catch (error) {
        refusal = { error };
      }
    });
    return queue;
  };
  const writeReady = (): Promise<void> => {
    while (next < expected.length && came.has(expected[next])) {
      const file = held.get(expected[next]);
      held.delete(expected[next]);
      next += 1;
      if (file) void write(file);
    }
    return queue;
  };
  const refuse = (message: string): Promise<void> => {
    refusal ??= { error: new Error(message) };
    return queue;
  };
  const arrive = (codePath: string, file: StoredFile | undefined): Promise<void> => {
    if (options.paths && !isExpected.has(codePath)) return refuse(`The stored form was not told to expect ${JSON.stringify(codePath)}.`);
    if (came.has(codePath)) return file ? refuse(`The stored form was given ${JSON.stringify(codePath)} twice.`) : queue;
    came.add(codePath);
    if (file) {
      held.set(codePath, file);
      collected += 1;
    }
    return writeReady();
  };

  return {
    add: async (file) => arrive(file.codePath, carried(file)),
    pass: async (codePath) => arrive(codePath, undefined),
    size: () => collected,
    async finish(onProgress) {
      const rest = [...held.values()].sort((a, b) => comparePaths(a.codePath, b.codePath));
      held.clear();
      await queue;
      const total = written + rest.length;
      if (total === 0) onProgress?.(0, 0);
      else if (written > 0) onProgress?.(written, total);
      for (const file of rest) {
        await write(file);
        if (!refusal) onProgress?.(written, total);
      }
      if (refusal) throw refusal.error;
      return { bytes: await writer.finish(), head };
    }
  };
}
