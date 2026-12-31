/**
 * What a repository stood on at each change: the lock files that lie beside its manifests, as git stored them, or as they lie
 * in the folder now. Only the folders that are asked for are looked into, which are those whose manifest is on the map, so a
 * folder that a person left out names nothing. A file that git does not hold here, as in a clone that fetched only part, is
 * counted and not fetched.
 */
import { promises as fs } from "node:fs";
import path from "node:path";

import { throwIfMachineFailure } from "../../tooling/sourceText";
import { joinLocks, type LockFile } from "../lockFiles";
import { LOCK_FILES, readLock } from "../lockReaders";
import { historyGit, spawnHistoryGit } from "./git";

/** At a change, the folders whose lock files count; the scanned folder itself is the empty name. */
export interface LocksAsked { commit: string; folders: readonly string[] }
/** What stood at each change that was asked for, or null where no lock file did; and how many were there and could not be read. */
export interface LocksRead { locks: (LockFile | null)[]; unread: string[] }
type Found = { folder: string; kind: number; lock: LockFile };
const under = (folder: string, name: string): string => folder ? `${folder}/${name}` : name;
/** Of one kind in one folder the first counts, for whoever changes from one tool to another may leave the old file lying. */
const oneOfEach = (found: readonly Found[]): LockFile | null => joinLocks(found.filter(({ folder, kind }, i) => found.findIndex(other => other.folder === folder && other.kind === kind) === i));

/** Reads what git stored at each of these changes. */
export async function locksAt(root: string, asked: readonly LocksAsked[]): Promise<LocksRead> {
  const inside = (await historyGit(["rev-parse", "--show-prefix"], { cwd: root })).trim(), wants = asked.flatMap(({ commit, folders }, which) => folders.filter(folder => !/[\n\r]/u.test(folder)).flatMap(folder => LOCK_FILES.flatMap((names, kind) => names.map(name => ({ which, folder, kind, name, query: `${commit}:${inside}${under(folder, name)}` })))));
  const found: Found[][] = asked.map(() => []), unread = new Set<string>(), known = new Map<string, LockFile | null>(); if (!wants.length) return { locks: asked.map(() => null), unread: [] };
  const git = spawnHistoryGit(["cat-file", "--batch"], { cwd: root }), said: Buffer[] = []; git.stderr.on("data", (part: Buffer) => said.push(part)); git.stdin.on("error", () => undefined); const ended = new Promise<number | null>((done, fail) => { git.on("error", fail); git.on("close", done); }); git.stdin.end(wants.map(({ query }) => `${query}\n`).join(""));
  // An answer is a line, and after it so many bytes where there is such a file. Most of them stay the same from change to change and are read once.
  let next = 0, held: Buffer[] = [], size = 0, needs = 0, open: { id: string; long: number } | null = null; const whole = (): Buffer => { const all = held.length === 1 ? held[0] : Buffer.concat(held); held = [all]; return all; };
  const work = (): void => {
    while (size >= needs) {
      const all = whole(); if (open) { if (size < open.long + 1) { needs = open.long + 1; return; } const { which, folder, kind, name } = wants[next++]; let lock = known.get(open.id); if (lock === undefined) known.set(open.id, lock = readLock(name, all.toString("utf8", 0, open.long))); if (lock) found[which].push({ folder, kind, lock }); else unread.add(under(folder, name)); held = [all.subarray(open.long + 1)]; size -= open.long + 1; open = null; needs = 1; continue; }
      const end = all.indexOf(10); if (end < 0) { needs = size + 1; return; } const line = all.toString("utf8", 0, end), blob = /^([0-9a-f]{40,64}) (\w+) (\d+)$/u.exec(line); held = [all.subarray(end + 1)]; size -= end + 1; needs = 1;
      if (!blob) { next++; continue; } open = { id: blob[1], long: Number(blob[3]) };
    }
  };
  git.stdout.on("data", (part: Buffer) => { held.push(part); size += part.length; work(); });
  const code = await ended; if (code !== 0 || next < wants.length) for (const { folder, name } of wants.slice(next)) unread.add(under(folder, name));
  if (code !== 0 && !next) throw new Error(`git cat-file ended with ${code}: ${Buffer.concat(said).toString("utf8").trim()}`);
  return { locks: found.map(oneOfEach), unread: [...unread] };
}
/** Whether a file lies there itself, and no link. */
async function isFile(at: string): Promise<boolean> { try { return (await fs.lstat(at)).isFile(); } catch (error) { throwIfMachineFailure(error); return false; } }
/** Reads what lies in the folder now. A link is not followed, since it may lead out of the folder. */
export async function locksIn(root: string, folders: readonly string[]): Promise<{ lock: LockFile | null; unread: string[] }> {
  const found: Found[] = [], unread: string[] = []; for (const folder of folders) for (const [kind, names] of LOCK_FILES.entries()) for (const name of names) { const at = path.join(root, folder, name); if (!await isFile(at)) continue; const lock = readLock(name, await fs.readFile(at, "utf8")); if (lock) found.push({ folder, kind, lock }); else unread.push(under(folder, name)); }
  return { lock: oneOfEach(found), unread };
}
