/**
 * The three copies of a sample folder that the proof on a Windows machine scans, so that each way Windows hands the
 * tool a folder is met on purpose rather than by luck:
 *
 * - `lf`: the folder as this repository checks it out on every machine (`.gitattributes` holds every text file to LF,
 *   whatever `core.autocrlf` says, so a Windows checkout of this repository is LF too);
 * - `crlf`: every text file's line endings made CRLF, as git with `core.autocrlf=true` (Git for Windows' default)
 *   checks out a repository that does not hold them to LF, and as Visual Studio and SSMS save a file;
 * - `long`: the `lf` copy under a folder whose absolute path is past Windows' old 260-character limit, with spaces in
 *   its names, as a solution deep in a team's file share is.
 *
 * A file is text, for the CRLF copy, by git's own first test: no zero byte in its first 8,000 bytes.
 *
 * @module
 */
import * as fs from "node:fs";
import path from "node:path";

import { dropSafeTempRoot, NOT_FIXTURE } from "../oracle/fixture";

/** Which of the three copies: as checked out, with CRLF line endings, or under a long path. */
export type CopyKind = "lf" | "crlf" | "long";

/** How long the long copy's absolute path is at least, past Windows' 260 (`MAX_PATH`) with room for its files' names. */
export const LONG_PATH_LENGTH = 300;

/** The name of each folder the long copy nests, spaces and all. */
const LONG_SEGMENT = "a folder with spaces in a long name";

/** How many bytes git reads to decide whether a file is binary, and so whether `core.autocrlf` converts it. */
const GIT_BINARY_PROBE = 8000;

/** The bytes with every line ending CRLF, as git's checkout with `core.autocrlf=true` writes a text file; a binary unchanged. */
export function withCrlf(bytes: Uint8Array): Uint8Array {
  if (bytes.subarray(0, GIT_BINARY_PROBE).includes(0)) return bytes;
  let lone = 0;
  for (let index = 0; index < bytes.length; index += 1) {
    if (bytes[index] === 0x0a && (index === 0 || bytes[index - 1] !== 0x0d)) lone += 1;
  }
  if (lone === 0) return bytes;
  const out = new Uint8Array(bytes.length + lone);
  let at = 0;
  for (let index = 0; index < bytes.length; index += 1) {
    if (bytes[index] === 0x0a && (index === 0 || bytes[index - 1] !== 0x0d)) out[at++] = 0x0d;
    out[at++] = bytes[index];
  }
  return out;
}

/** A copy of a sample folder, and the folder to remove when done with it (which holds the copy). */
export interface SampleCopy {
  kind: CopyKind;
  folder: string;
  /** How many files the CRLF copy changed; 0 for the others. */
  converted: number;
  remove(): void;
}

/**
 * Copies `sample` (build outputs and its `expected/` folder left out, as every fixture copy is) into a new folder
 * under the system's temporary folder, made as `kind` says. The copy lies outside every git repository, so that a
 * scan of it takes the road a folder with no git takes, as the owner's folders do.
 */
export function copySample(sample: string, kind: CopyKind, temporary: string = dropSafeTempRoot()): SampleCopy {
  fs.mkdirSync(temporary, { recursive: true });
  const holder = fs.mkdtempSync(path.join(temporary, `windows-proof-${kind}-`));
  let folder = path.join(holder, path.basename(sample));
  if (kind === "long") {
    let deep = holder;
    let index = 0;
    while (path.join(deep, path.basename(sample)).length < LONG_PATH_LENGTH) deep = path.join(deep, `${LONG_SEGMENT} ${index++}`);
    folder = path.join(deep, path.basename(sample));
  }
  let converted = 0;
  // Copied a file at a time through Node's plain calls, which reach a path past 260 characters on Windows, rather than
  // `fs.cpSync`, whose native copy is not known to; a harness that failed there would read as a fault of the tool's.
  const copyFolder = (from: string, to: string): void => {
    fs.mkdirSync(to, { recursive: true });
    for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
      if (NOT_FIXTURE.has(entry.name)) continue;
      if (entry.isDirectory()) {
        copyFolder(path.join(from, entry.name), path.join(to, entry.name));
      } else if (entry.isFile()) {
        const bytes = fs.readFileSync(path.join(from, entry.name));
        const made = kind === "crlf" ? withCrlf(bytes) : bytes;
        if (made !== bytes) converted += 1;
        fs.writeFileSync(path.join(to, entry.name), made);
      }
    }
  };
  copyFolder(sample, folder);
  return { kind, folder, converted, remove: () => fs.rmSync(holder, { recursive: true, force: true }) };
}
