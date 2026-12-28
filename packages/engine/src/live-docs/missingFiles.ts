/**
 * The files that other files name and that are not there. A reader says so in its notices, one sentence for each way of
 * naming a file; this puts them together and says where each file would stand, so that the command line, the map and the
 * Knowledge Center speak of the same holes.
 *
 * "Not there" is what the scan can see: no file stands at the path as it is written. What makes the file later, such as
 * a build, is not known here. A path that the scan leaves out is never among these (`leftOutPaths.ts`).
 *
 * @module missingFiles
 */
import { compareText } from "../tooling/compareText";
import path from "../tooling/enginePath";
import type { LeftUnlinked } from "./document";

/** The readers' sentences that say a file is named by its path and is not there (`stops.ts` lists every sentence). */
export const MISSING_FILE_REASONS: ReadonlySet<string> = new Set([
  "imports of a path where the scan finds no file, left unread and labelled as written",
  "re-exports of everything a path offers where the scan finds no file, their names unknown",
  "paths no file in the workspace holds, left unlinked",
  "loads whose path the text fixes but no file of the workspace holds, left unlinked"
]);

/** What ASP.NET answers with a handler of its own (`WebResource.axd`): an address that looks like a file's and never is one. */
const HANDLER = /\.axd$/iu;

/** A file that is named and not there. */
export interface MissingFile {
  /** Its path as it is written. */
  written: string;
  /** Where it would stand in the scanned folder; absent where the text does not settle that (`~/`, the root of a site). */
  path?: string;
}

/** Where a path written in a file leads, from that file's own folder. */
function placeOf(written: string, folder: string): string | undefined {
  const plain = written.replace(/\\/gu, "/").replace(/^\$\{?PSScriptRoot\}?(?=\/)/iu, ".");
  if (/^[/~$]/u.test(plain) || /^[a-z]:/iu.test(plain)) return undefined;
  let spelled = plain;
  try {
    spelled = decodeURIComponent(plain);
  } catch {
    // A per cent sign that escapes nothing is the file's own.
  }
  const place = path.posix.normalize(path.posix.join(folder, spelled));
  return place.startsWith("../") ? undefined : place;
}

/** The files that one file names and that are not there, each once, in the order its readers said them. */
export function missingFilesOf(file: { codePath: string; leftUnlinked?: readonly LeftUnlinked[] }): MissingFile[] {
  const found = new Map<string, MissingFile>(), folder = path.posix.dirname(file.codePath);
  for (const { reason, names } of file.leftUnlinked ?? []) {
    if (!MISSING_FILE_REASONS.has(reason)) continue;
    for (const written of names) {
      if (HANDLER.test(written)) continue;
      const place = placeOf(written, folder), key = place ?? written;
      if (!found.has(key)) found.set(key, { written, ...(place !== undefined ? { path: place } : {}) });
    }
  }
  return [...found.values()];
}

/** Every file of a scan that is named and not there, by where it would stand, or as it is written where that is not settled; and the files that name it. Those that most files name come first. */
export function missingFilesIn(files: Iterable<{ codePath: string; leftUnlinked?: readonly LeftUnlinked[] }>): Array<{ missing: string; namedBy: string[] }> {
  const all = new Map<string, string[]>();
  for (const file of files) for (const { written, path: place } of missingFilesOf(file)) {
    const missing = place ?? written, by = all.get(missing);
    if (by) by.push(file.codePath);
    else all.set(missing, [file.codePath]);
  }
  return [...all].map(([missing, namedBy]) => ({ missing, namedBy: namedBy.sort(compareText) })).sort((a, b) => b.namedBy.length - a.namedBy.length || compareText(a.missing, b.missing));
}
