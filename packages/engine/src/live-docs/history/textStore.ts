/**
 * The lens's text store: every distinct text the summaries name, a doc's
 * authored block or a symbol's description, kept once under the hash of its
 * content, `<lens folder>/texts/<first two hex digits>/<hash>`.
 *
 * @remarks
 * A summary names its texts by hash, so that a text unchanged across a
 * thousand changes is written once and the summaries stay small (the probe of
 * 2026-11-18 found every version of every text in two thirds of this
 * repository's history to be 6 MB). Each text is a file of its own, written
 * under a temporary name and renamed into place, so that the summarizing
 * processes of a pool write into one store at once without a lock, a text two
 * of them write is the same bytes either way, and a run stopped halfway never
 * leaves a text the store would trust. A read checks the content against its
 * name, so a text changed on disk is refused rather than shown as that day's
 * words.
 *
 * @module
 */

import { promises as fs } from "node:fs";
import path from "node:path";

import { assertNoSymlinkWithin } from "../../tooling/nodeHost";
import { textHash } from "./summary";

/** The folder under a lens's cache folder that holds its texts. */
export const TEXT_STORE_DIRECTORY = "texts";

const RENAME_RETRY_DELAYS_MS = [10, 25, 50, 100, 150] as const;
const TRANSIENT_RENAME_CODES = new Set(["EPERM", "EACCES", "EBUSY", "EEXIST"]);
let temporarySequence = 0;

/**
 * True when `file` already holds the exact expected `text` on disk (another worker in the pool published the same
 * content-addressed text concurrently).
 */
async function alreadyStored(file: string, text: string): Promise<boolean> {
  try {
    return (await fs.readFile(file, "utf8")) === text;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT" || (code !== undefined && TRANSIENT_RENAME_CODES.has(code))) {
      return false;
    }
    throw error;
  }
}

/** Where the text of a hash lies in the store. */
export function textPath(store: string, hash: string): string {
  if (!/^[0-9a-f]{64}$/u.test(hash)) {
    throw new Error(`${hash} is not the name of a text`);
  }
  return path.join(store, hash.slice(0, 2), hash);
}

/**
 * Puts the texts in the store, each that it lacks, and returns how many it wrote.
 *
 * @throws When a text is not the text of the hash it is given under.
 */
export async function putTexts(store: string, texts: ReadonlyMap<string, string>): Promise<number> {
  let written = 0;
  const folders = new Set<string>();
  const resolvedStore = path.resolve(store);
  try {
    const storeStat = await fs.lstat(resolvedStore);
    if (storeStat.isSymbolicLink()) {
      throw new Error(`the history text store ${resolvedStore} is reached through a link and will not be written.`);
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  for (const [hash, text] of texts) {
    if (textHash(text) !== hash) {
      throw new Error(`the text given as ${hash} is not the text of that hash`);
    }
    const file = textPath(store, hash);
    try {
      await fs.access(file);
      continue;
    } catch {
      // Absent: written below.
    }
    const folder = path.dirname(file);
    if (!folders.has(folder)) {
      await assertNoSymlinkWithin(resolvedStore, folder, "the history text store");
      await fs.mkdir(folder, { recursive: true });
      folders.add(folder);
    }
    temporarySequence += 1;
    const temporary = `${file}.${process.pid}.${temporarySequence}.partial`;
    await fs.writeFile(temporary, text, { encoding: "utf8", flag: "wx" });
    let published = false;
    try {
      for (let attempt = 0; ; attempt += 1) {
        try {
          await fs.rename(temporary, file);
          published = true;
          written += 1;
          break;
        } catch (error) {
          const code = (error as NodeJS.ErrnoException).code;
          if (!code || !TRANSIENT_RENAME_CODES.has(code)) {
            throw error;
          }
          // On Windows (NTFS), two workers concurrently renaming identical content-addressed texts onto the same
          // destination can fail with EPERM/EACCES/EBUSY/EEXIST instead of atomic POSIX replace. If the destination
          // already holds the exact text, the winner's publish stands.
          if (await alreadyStored(file, text)) {
            break;
          }
          if (attempt >= RENAME_RETRY_DELAYS_MS.length) {
            throw error;
          }
          await new Promise<void>((resolve) => setTimeout(resolve, RENAME_RETRY_DELAYS_MS[attempt]));
        }
      }
    } finally {
      if (!published) {
        await fs.rm(temporary, { force: true }).catch(() => undefined);
      }
    }
  }
  return written;
}

/**
 * The text of a hash.
 *
 * @throws When the store lacks it, or holds under its name a text that is not the text of that hash.
 */
export async function readText(store: string, hash: string): Promise<string> {
  const text = await fs.readFile(textPath(store, hash), "utf8");
  if (textHash(text) !== hash) {
    throw new Error(`the text stored as ${hash} is not the text of that hash; the next run of the history removes it and summarizes again every change that names it`);
  }
  return text;
}
