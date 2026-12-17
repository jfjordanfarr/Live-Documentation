/**
 * Says which files of a folder differ from its last commit (`filesAgainstLastCommit`, and `detectChangedFiles` for
 * `--changed` generation), and wraps a command's start in a Promise (`execFileAsync`) with configurable buffer size and
 * environment overrides.
 *
 * Git is asked only what it has stored: whether the folder lies in a working tree, the files of the last commit with
 * their ids, the names in its index and of the untracked files no ignore rule covers and, for a file whose bytes
 * differ, the attributes that say git would rewrite it on its way in. The folder's files are read here, as bytes, and
 * each is hashed as git hashes a blob. Git never compares a working file itself.
 *
 * Until 2026-12-16 the product asked `git status`, which has git compare the working files, and that comparison is
 * where a repository's own files can make git start a program: a filter named in `.git/config`, the filter of a nested
 * repository, a `.gitmodules` line that undoes the setting which would have skipped the nested repository. Each was
 * reproduced on an invented folder and set aside, and then the next was found. So no part of the product asks that
 * question now, the history command's checks included, and the one runner refuses it (`../tooling/gitRunner.ts`).
 *
 * A path is **changed** when its bytes differ from the last commit's, when the last commit does not hold it (untracked
 * and not ignored, or added to the index), or when the last commit holds it and the folder no longer does. A rename so
 * names both of its paths. A path is **not compared** when its bytes differ and git stores it in another form than its
 * bytes: through a filter (as Git LFS stores a pointer), in another encoding, or with an `$Id$` line rewritten. Whether
 * such a file stands as committed could only be said by running the filter, which is the folder's program; the answer
 * says it was not compared, and why, and leaves what that means to the asker. For `--changed` it counts as changed,
 * which costs a regeneration and names no file wrongly unchanged.
 *
 * Where the answer differs from `git status`, each by design:
 * - A change staged and then undone in the working file is no change: a scan reads working files.
 * - A change of the executable bit alone is no change: no fact of a scan depends on it.
 * - A nested repository is never looked into. A submodule's outer gitlink (`160000`) is compared between `HEAD` and
 *   the index: a staged commit change, addition, or removal is named in `changed`, while an un-bumped submodule is
 *   named in `notCompared` (its working copy is not inspected).
 * - A file the last commit holds and a sparse checkout leaves off the disk is named, as any file that is gone.
 * - Where git converts line endings for a file (its `text` or `eol` attribute, or `core.autocrlf` where the attributes
 *   say nothing), a text file that differs from its stored form only by CRLF for LF is unchanged, as git holds the
 *   files it wrote out itself. (`git status` names such a file all the same once its size is no longer the size git
 *   recorded, without reading it; git's own comparison of the contents then shows nothing.)
 *
 * The price is time. Git answers `status` from the times and sizes its index remembers; here every committed file
 * asked about is read once. Measured on this repository on 2026-12-16 (14,585 committed files, 1.7 GB, most of them
 * outside what a scan maps): 4.4 s, where `git status` took 0.06 s and named the same 66 paths. An asker that needs
 * only some folders names them (`within`), and only those are read.
 */

import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, promises as fs } from "node:fs";
import path from "node:path";
import process from "node:process";

import { runGit, spawnGit } from "../tooling/gitRunner";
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

/** The attributes that say git would rewrite a file on its way in, asked only for a file whose bytes differ. */
const ATTRIBUTES = ["filter", "text", "eol", "working-tree-encoding", "ident"] as const;

/** How a folder's files stand against its last commit. */
export interface AgainstLastCommit {
  /** Paths, from the folder, whose bytes differ from the last commit's, that it does not hold, or that are gone. */
  changed: Set<string>;
  /** Paths whose bytes differ and that git stores in another form than their bytes, each with why it was not compared. */
  notCompared: Map<string, string>;
}

/** What to compare, and how git is asked. */
export interface AgainstLastCommitOptions {
  /** The folders and files to stay within, as paths from the folder with forward slashes; all of the folder when absent. */
  within?: readonly string[];
  /** Variables for every git call, as the history command sets its own for every call it makes. */
  env?: Readonly<Record<string, string>>;
}

/** Git could not say what the last commit holds: the folder lies in no working tree, or git failed. */
export class GitDidNotAnswer extends Error {}

/**
 * The files of a workspace that differ from its last commit, for `--changed`: those changed and those not compared.
 *
 * @param workspaceRoot - Absolute path to the scanned workspace, which may lie below git's repository root
 * @returns Set of workspace-relative paths that have changes
 * @throws When git cannot say what the last commit holds; an unknown change set is not a clean tree.
 */
export async function detectChangedFiles(workspaceRoot: string): Promise<Set<string>> {
  try {
    const answer = await filesAgainstLastCommit(workspaceRoot);
    return new Set([...answer.changed, ...answer.notCompared.keys()]);
  } catch (error) {
    if (error instanceof GitDidNotAnswer) {
      throw new Error(`Cannot use --changed in ${workspaceRoot}: Git status failed: ${error.message}`, { cause: error });
    }
    throw error;
  }
}

/**
 * How the files of a folder stand against its last commit, with git reading none of them.
 *
 * @param workspaceRoot - Absolute path to the folder, which may lie below git's repository root; paths are named from it
 * @throws {@link GitDidNotAnswer} when git cannot say what the last commit holds.
 */
export async function filesAgainstLastCommit(workspaceRoot: string, options: AgainstLastCommitOptions = {}): Promise<AgainstLastCommit> {
  const ask = async (args: readonly string[]): Promise<string> => {
    try {
      return (await runGit(args, { cwd: workspaceRoot, maxBuffer: 1 << 28, ...(options.env ? { env: options.env } : {}) })).stdout;
    } catch (error) {
      throw new GitDidNotAnswer(error instanceof Error ? error.message : String(error), { cause: error });
    }
  };
  // Both listings are of this folder alone and name paths from it, wherever in its repository it lies.
  const within = options.within?.length ? ["--", ...options.within] : [];
  if ((await ask(["rev-parse", "--is-inside-work-tree"])).trim() !== "true") {
    throw new GitDidNotAnswer("the folder is not inside a working tree");
  }
  const committed = await lastCommit(ask, within);
  const listed = (await ask(["--literal-pathspecs", "ls-files", "-z", "--cached", "--others", "--exclude-standard", ...within])).split("\0").filter((name) => name !== "");
  const staged = await stagedSubmodules(ask, within);

  const changed = new Set<string>();
  const notCompared = new Map<string, string>();
  // What the last commit does not hold: a new file, or a nested repository git names by its folder.
  for (const name of listed) {
    if (!committed.has(name)) changed.add(normalizeWorkspacePath(name));
  }
  // Compare outer `160000` gitlinks between `HEAD` and the index without entering any nested repository.
  const markSubmoduleChanged = (normalized: string): void => {
    changed.delete(`${normalized}/`);
    changed.add(normalized);
  };
  for (const [name, entry] of committed) {
    if (entry.mode !== SUBMODULE_MODE) continue;
    const indexEntry = staged.get(name);
    const normalized = normalizeWorkspacePath(name);
    if (indexEntry === undefined || indexEntry.conflicted || indexEntry.sha !== entry.id) {
      markSubmoduleChanged(normalized);
    } else {
      notCompared.set(normalized, `separate repository (working copy not compared; pinned at ${entry.id.slice(0, 8)})`);
    }
  }
  for (const name of staged.keys()) {
    const headEntry = committed.get(name);
    if (headEntry === undefined || headEntry.mode !== SUBMODULE_MODE) {
      markSubmoduleChanged(normalizeWorkspacePath(name));
    }
  }
  const held = [...committed].filter(([, entry]) => entry.mode !== SUBMODULE_MODE);
  // Files whose bytes differ and that git may hold as committed all the same, by what it stores of them.
  const differing: Array<[name: string, entry: Committed]> = [];
  let next = 0;
  const readers = Array.from({ length: Math.min(READ_AT_ONCE, held.length) }, async () => {
    while (next < held.length) {
      const [name, entry] = held[next];
      next += 1;
      const stands = await standsAsCommitted(path.join(workspaceRoot, name), entry);
      if (stands === "other-bytes") differing.push([name, entry]);
      else if (stands === "no") changed.add(normalizeWorkspacePath(name));
    }
  });
  await Promise.all(readers);

  if (differing.length > 0) {
    const attributes = await attributesOf(workspaceRoot, differing.map(([name]) => name), options.env);
    const convertsByDefault = /^(?:true|yes|on|1|input)$/iu.test((await ask(["config", "--default=false", "--get", "core.autocrlf"])).trim());
    for (const [name, entry] of differing) {
      const of = attributes.get(name) ?? {};
      const said = (attribute: (typeof ATTRIBUTES)[number]): string | undefined => (of[attribute] === undefined || of[attribute] === "unspecified" || of[attribute] === "unset" ? undefined : of[attribute]);
      const why = said("filter") !== undefined ? `git stores it through the filter ${said("filter")}`
        : said("working-tree-encoding") !== undefined ? `git stores it in another encoding than its own (${said("working-tree-encoding")})`
          : said("ident") !== undefined ? "git stores it with its $Id$ line rewritten"
            : undefined;
      if (why !== undefined) {
        notCompared.set(normalizeWorkspacePath(name), why);
        continue;
      }
      // Git converts line endings for a file its attributes call text, and by `core.autocrlf` where they say nothing.
      const converts = of.text !== "unset" && (said("text") !== undefined || said("eol") !== undefined || convertsByDefault);
      if (!converts || !(await standsButForLineEndings(path.join(workspaceRoot, name), entry))) {
        changed.add(normalizeWorkspacePath(name));
      }
    }
  }
  return { changed, notCompared };
}

/** The id git gives bytes as a blob, in the algorithm of `like`, an id of the same repository (SHA-1 where there is none). */
export function gitBlobId(bytes: Uint8Array, like?: string | null): string {
  // An id of 40 hexadecimal digits is SHA-1's; a repository made with SHA-256 gives 64.
  return createHash(like?.length === 64 ? "sha256" : "sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
}

/** The files of the last commit below the folder asked from, by their paths from it; none where nothing is committed yet. */
async function lastCommit(ask: (args: readonly string[]) => Promise<string>, within: readonly string[]): Promise<Map<string, Committed>> {
  const files = new Map<string, Committed>();
  try {
    await ask(["rev-parse", "--quiet", "--verify", "HEAD^{commit}"]);
  } catch {
    // Inside a working tree and no commit to name: nothing is committed, and every file present is new.
    return files;
  }
  // Each entry is `<mode> <type> <id>\t<path>`.
  for (const entry of (await ask(["ls-tree", "-r", "-z", "HEAD", ...within])).split("\0")) {
    const tab = entry.indexOf("\t");
    if (tab < 0) continue;
    const [mode, , id] = entry.slice(0, tab).split(" ");
    files.set(entry.slice(tab + 1), { mode, id });
  }
  return files;
}

/** Submodule gitlinks (`160000`) in the outer index below the folder asked from, flagging any unmerged conflict stage. */
async function stagedSubmodules(
  ask: (args: readonly string[]) => Promise<string>,
  within: readonly string[]
): Promise<Map<string, { sha: string; conflicted: boolean }>> {
  const entries = new Map<string, { sha: string; conflicted: boolean }>();
  for (const line of (await ask(["--literal-pathspecs", "ls-files", "-z", "--stage", ...within])).split("\0")) {
    if (!line.startsWith(`${SUBMODULE_MODE} `)) continue;
    const tab = line.indexOf("\t");
    if (tab < 0) continue;
    const [, sha, stage] = line.slice(0, tab).split(" ");
    if (!sha) continue;
    const name = line.slice(tab + 1);
    const previous = entries.get(name);
    entries.set(name, {
      sha: stage === "0" ? sha : (previous?.sha ?? sha),
      conflicted: (previous?.conflicted ?? false) || stage !== "0"
    });
  }
  return entries;
}

/**
 * Each path's attributes that say git would rewrite it on its way in, by git's own word (`check-attr`, which reads the
 * attribute files and starts nothing). The paths go in through the call's input, so that their number has no limit.
 */
async function attributesOf(workspaceRoot: string, paths: readonly string[], env?: Readonly<Record<string, string>>): Promise<Map<string, Record<string, string>>> {
  const written = await new Promise<string>((resolve, reject) => {
    let child;
    try {
      child = spawnGit(["check-attr", "-z", "--stdin", ...ATTRIBUTES], { cwd: workspaceRoot, ...(env ? { env } : {}) });
    } catch (error) {
      reject(error instanceof Error ? error : new Error(String(error)));
      return;
    }
    const out: Buffer[] = [];
    const complaint: Buffer[] = [];
    child.stdout.on("data", (chunk: Buffer) => out.push(chunk));
    child.stderr.on("data", (chunk: Buffer) => complaint.push(chunk));
    child.on("error", (error) => reject(new GitDidNotAnswer(error.message, { cause: error })));
    child.on("close", (code) => {
      if (code === 0) resolve(Buffer.concat(out).toString("utf8"));
      else reject(new GitDidNotAnswer(Buffer.concat(complaint).toString("utf8").trim() || `git check-attr ended with ${String(code)}`));
    });
    // A git that ends early closes its input; its ending says why.
    child.stdin.on("error", () => undefined);
    child.stdin.end(paths.map((each) => `${each}\0`).join(""));
  });
  // Each answer is `<path> NUL <attribute> NUL <value> NUL`.
  const attributes = new Map<string, Record<string, string>>();
  const fields = written.split("\0");
  for (let index = 0; index + 2 < fields.length; index += 3) {
    const of = attributes.get(fields[index]) ?? {};
    of[fields[index + 1]] = fields[index + 2];
    attributes.set(fields[index], of);
  }
  return attributes;
}

/**
 * Whether a working file holds what the last commit holds at its path: `yes`; `no` (gone, another kind of thing, a
 * link that names another path, or unreadable); or `other-bytes` for a file whose bytes differ, which git may hold as
 * committed all the same where it stores another form of them.
 */
async function standsAsCommitted(file: string, entry: Committed): Promise<"yes" | "no" | "other-bytes"> {
  try {
    const stat = await fs.lstat(file);
    if (stat.isSymbolicLink()) {
      // A link is compared by the path it names and never read through.
      return entry.mode === LINK_MODE && gitBlobId(Buffer.from(await fs.readlink(file), "utf8"), entry.id) === entry.id ? "yes" : "no";
    }
    if (!stat.isFile()) {
      return "no";
    }
    if (entry.mode === LINK_MODE) {
      // A file where a link was committed. Only where git writes a link out as a file of its path (Windows without
      // links) can that be the link unchanged.
      return process.platform === "win32" && gitBlobId(await fs.readFile(file), entry.id) === entry.id ? "yes" : "no";
    }
    if (stat.size > READ_WHOLE_BYTES) {
      const hash = createHash(entry.id.length === 64 ? "sha256" : "sha1").update(`blob ${stat.size}\0`);
      for await (const chunk of createReadStream(file)) {
        hash.update(chunk as Buffer);
      }
      return hash.digest("hex") === entry.id ? "yes" : "other-bytes";
    }
    return gitBlobId(await fs.readFile(file), entry.id) === entry.id ? "yes" : "other-bytes";
  } catch (error) {
    throwIfMachineFailure(error);
    return "no";
  }
}

/** Whether a text file differs from what the last commit holds only by CRLF where LF is stored. A file too large to read whole does not. */
async function standsButForLineEndings(file: string, entry: Committed): Promise<boolean> {
  try {
    if ((await fs.lstat(file)).size > READ_WHOLE_BYTES) return false;
    const stored = withoutCarriageReturns(await fs.readFile(file));
    return stored !== undefined && gitBlobId(stored, entry.id) === entry.id;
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
