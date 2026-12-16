/**
 * Says which files of a folder differ from its last commit (`detectChangedFiles`), for `--changed` generation, and
 * wraps a command's start in a Promise (`execFileAsync`) with configurable buffer size and environment overrides.
 *
 * Git is asked only what it has stored: whether the folder lies in a working tree, the files of the last commit with
 * their ids, the names in its index and of the untracked files no ignore rule covers, and whether it converts line
 * endings. The folder's files are read here, as bytes, and each is hashed as git hashes a blob. Git never compares a
 * working file itself.
 *
 * Until 2026-12-16 this asked `git status`, which has git compare the working files, and that comparison is where a
 * repository's own files can make git start a program: a filter named in `.git/config`, the filter of a nested
 * repository, a `.gitmodules` line that undoes the setting which would have skipped the nested repository. Each was
 * reproduced on an invented folder and set aside, and then the next was found, so the scan stopped asking the question
 * that needs the guard (`../tooling/gitRunner.ts` still guards it for the history command's check at the head).
 *
 * A path is named when its bytes differ from the last commit's, when the last commit does not hold it (untracked and
 * not ignored, or added to the index), or when the last commit holds it and the folder no longer does. A rename so
 * names both of its paths, and the stale Live Doc of the old one is removed. Fails loudly when git cannot answer
 * instead of treating an error as a clean tree.
 *
 * Where the answer differs from `git status`, each by design:
 * - A change staged and then undone in the working file is no change: a scan reads working files.
 * - A change of the executable bit alone is no change: no fact of a scan depends on it.
 * - A nested repository is never looked into, and a submodule's path is never named.
 * - A file the last commit holds and a sparse checkout leaves off the disk is named, as any file that is gone.
 * - With `core.autocrlf` on, a text file that differs from its stored form only by CRLF for LF is unchanged, as git
 *   holds the files it wrote out itself. (`git status` names such a file all the same once its size is no longer the
 *   size git recorded, without reading it; git's own comparison of the contents then shows nothing.) The other
 *   conversions git can be configured to make between a working file and its stored form (the `eol`, `ident` and
 *   `working-tree-encoding` attributes, a filter such as Git LFS) are not repeated here: such a file is named whenever
 *   its bytes differ from the stored ones. That costs a regeneration and names no file wrongly unchanged.
 *
 * The price is time. Git answers `status` from the times and sizes its index remembers; here every committed file below
 * the folder is read once. Measured on this repository on 2026-12-16 (14,585 committed files, 1.7 GB, most of them
 * outside what a scan maps): 4.4 s, where `git status` took 0.06 s and named the same 66 paths.
 */

import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, promises as fs } from "node:fs";
import path from "node:path";
import process from "node:process";

import { runGit } from "../tooling/gitRunner";
import { normalizeWorkspacePath } from "../tooling/pathUtils";
import { throwIfMachineFailure } from "../tooling/sourceText";

/** A file of the last commit: git's mode for it and the id of its contents. */
interface Committed {
  mode: string;
  id: string;
}

/** Git's mode of a symbolic link, whose stored contents are the path it names. */
const LINK_MODE = "120000";

/** Git's mode of a nested repository recorded as a submodule: a commit of another repository, never read here. */
const SUBMODULE_MODE = "160000";

/** The largest working file read whole into memory; a larger one is hashed as it streams. */
const READ_WHOLE_BYTES = 1 << 26;

/** How many working files are read at once. */
const READ_AT_ONCE = 16;

/**
 * Detects the files of a workspace that differ from its last commit, as workspace-relative paths.
 *
 * @param workspaceRoot - Absolute path to the scanned workspace, which may lie below git's repository root
 * @returns Set of workspace-relative paths that have changes
 * @throws When git cannot say what the last commit holds; an unknown change set is not a clean tree.
 */
export async function detectChangedFiles(workspaceRoot: string): Promise<Set<string>> {
  const ask = async (args: readonly string[]): Promise<string> => (await runGit(args, { cwd: workspaceRoot, maxBuffer: 1 << 28 })).stdout;
  let committed: Map<string, Committed>;
  let listed: string[];
  let convertsLineEndings: boolean;
  try {
    if ((await ask(["rev-parse", "--is-inside-work-tree"])).trim() !== "true") {
      throw new Error("the folder is not inside a working tree");
    }
    // Both listings are of this folder alone and name paths from it, wherever in its repository it lies.
    committed = await lastCommit(ask);
    listed = (await ask(["ls-files", "-z", "--cached", "--others", "--exclude-standard"])).split("\0").filter((name) => name !== "");
    convertsLineEndings = /^(?:true|yes|on|1|input)$/iu.test((await ask(["config", "--default=false", "--get", "core.autocrlf"])).trim());
  } catch (error) {
    throw new Error(`Cannot use --changed in ${workspaceRoot}: Git status failed: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
  }

  const changed = new Set<string>();
  // What the last commit does not hold: a new file, or a nested repository git names by its folder.
  for (const name of listed) {
    if (!committed.has(name)) changed.add(normalizeWorkspacePath(name));
  }
  const held = [...committed].filter(([, entry]) => entry.mode !== SUBMODULE_MODE);
  let next = 0;
  const readers = Array.from({ length: Math.min(READ_AT_ONCE, held.length) }, async () => {
    while (next < held.length) {
      const [name, entry] = held[next];
      next += 1;
      if (!(await standsAsCommitted(path.join(workspaceRoot, name), entry, convertsLineEndings))) {
        changed.add(normalizeWorkspacePath(name));
      }
    }
  });
  await Promise.all(readers);
  return changed;
}

/** The files of the last commit below the folder asked from, by their paths from it; none where nothing is committed yet. */
async function lastCommit(ask: (args: readonly string[]) => Promise<string>): Promise<Map<string, Committed>> {
  const files = new Map<string, Committed>();
  try {
    await ask(["rev-parse", "--quiet", "--verify", "HEAD^{commit}"]);
  } catch {
    // Inside a working tree and no commit to name: nothing is committed, and every file present is new.
    return files;
  }
  // Each entry is `<mode> <type> <id>\t<path>`.
  for (const entry of (await ask(["ls-tree", "-r", "-z", "HEAD"])).split("\0")) {
    const tab = entry.indexOf("\t");
    if (tab < 0) continue;
    const [mode, , id] = entry.slice(0, tab).split(" ");
    files.set(entry.slice(tab + 1), { mode, id });
  }
  return files;
}

/** Whether a working file holds what the last commit holds at its path. A file that cannot be read does not. */
async function standsAsCommitted(file: string, entry: Committed, convertsLineEndings: boolean): Promise<boolean> {
  // An id of 40 hexadecimal digits is SHA-1's; a repository made with SHA-256 gives 64.
  const algorithm = entry.id.length === 64 ? "sha256" : "sha1";
  const idOf = (bytes: Uint8Array): string => createHash(algorithm).update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
  try {
    const stat = await fs.lstat(file);
    if (stat.isSymbolicLink()) {
      // A link is compared by the path it names and never read through.
      return entry.mode === LINK_MODE && idOf(Buffer.from(await fs.readlink(file), "utf8")) === entry.id;
    }
    if (!stat.isFile()) {
      return false;
    }
    if (stat.size > READ_WHOLE_BYTES) {
      const hash = createHash(algorithm).update(`blob ${stat.size}\0`);
      for await (const chunk of createReadStream(file)) {
        hash.update(chunk as Buffer);
      }
      return hash.digest("hex") === entry.id;
    }
    if (entry.mode === LINK_MODE && process.platform !== "win32") {
      // A file where a link was committed. Only where git writes a link out as a file of its path (Windows without
      // links) can that be the link unchanged.
      return false;
    }
    const bytes = await fs.readFile(file);
    if (idOf(bytes) === entry.id) {
      return true;
    }
    if (!convertsLineEndings || entry.mode === LINK_MODE) {
      return false;
    }
    const stored = withoutCarriageReturns(bytes);
    return stored !== undefined && idOf(stored) === entry.id;
  } catch (error) {
    throwIfMachineFailure(error);
    return false;
  }
}

/**
 * A text file's bytes with every CRLF made LF, as git stores a text file where `core.autocrlf` is on, or `undefined`
 * where git would convert nothing: the file holds no CRLF, or it is not text by git's own first tests (a NUL byte, or
 * a carriage return that no line feed follows).
 */
function withoutCarriageReturns(bytes: Uint8Array): Uint8Array | undefined {
  const out = new Uint8Array(bytes.length);
  let length = 0;
  for (let index = 0; index < bytes.length; index += 1) {
    const byte = bytes[index];
    if (byte === 0) return undefined;
    if (byte === 13) {
      if (bytes[index + 1] !== 10) return undefined;
      continue;
    }
    out[length] = byte;
    length += 1;
  }
  return length === bytes.length ? undefined : out.subarray(0, length);
}

/**
 * Promise wrapper for starting a command. Git is started through the product's one runner, with everything every git
 * call sets ({@link runGit}); any other command through Node's `execFile`.
 *
 * @param command - The command to execute
 * @param args - Command arguments
 * @param options - Execution options: the working directory, the largest output accepted (Node's default is 1 MiB, which a listing of a large repository exceeds), and variables to set in the environment the command inherits
 * @returns Promise resolving to stdout/stderr
 */
export function execFileAsync(
  command: string,
  args: readonly string[],
  options: { cwd: string; maxBuffer?: number; env?: Record<string, string> }
): Promise<{ stdout: string; stderr: string }> {
  if (command === "git") {
    return runGit(args, options);
  }
  const env = options.env ? { ...process.env, ...options.env } : undefined;
  return new Promise((resolve, reject) => {
    execFile(command, args, { cwd: options.cwd, maxBuffer: options.maxBuffer, env }, (error, stdout, stderr) => {
      if (error) {
        let message: string;
        if (error instanceof Error) {
          message = error.message;
        } else if (typeof error === "string") {
          message = error;
        } else {
          try {
            message = JSON.stringify(error);
          } catch {
            message = "Unknown error";
          }
        }

        reject(new Error(message));
        return;
      }

      resolve({ stdout: stdout.toString(), stderr: stderr.toString() });
    });
  });
}
