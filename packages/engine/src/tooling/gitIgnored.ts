/**
 * What git ignores, read from git itself, so that discovery and the audits read
 * the files the repository holds and nothing a checkout happens to carry beside
 * them.
 *
 * @remarks
 * Files are collected by glob, dot folders included, which also finds what no
 * pattern of the root `.gitignore` names: a nested worktree another agent
 * works in, a probe's log, a tool's cache. Git already knows which of these
 * are the repository's: a tracked file always is, whatever ignores it, and an
 * untracked file is not when `.gitignore` at any level, `.git/info/exclude`
 * or the global excludes file names it. Where git cannot answer in the
 * repository that holds the workspace, the caller keeps every file or reads
 * `.gitignore` itself, as discovery did alone before 2026-10-16. Git is never
 * invoked inside a nested repository or through a symbolic link (since
 * 2026-12-17): a workspace that lies in no repository marks every path
 * `outside`, and a nested `.git` folder or symbolic link marks its descendants
 * `unjudged`, so the caller evaluates them with plain-text `.gitignore` rules.
 *
 * Since 2026-11-20 (the third form of that day) git is asked one question,
 * `git ls-files --others --ignored --exclude-standard --directory`, and its
 * listing is what the walk leaves unread and what it judges ignored
 * ({@link gitIgnores}): a walk asks once before it and reads each folder the
 * listing names whole as empty ({@link foldersReadAsEmpty}), so that a
 * checkout's ignored copies of the repository, builds and caches are never
 * read file by file (in the main checkout, with its builders' worktrees,
 * discovery's walk of the files took 64 s where a clean worktree took 1.4 s),
 * and asks again after it to judge what it found, so that a folder a build
 * makes during the walk is judged as git judges it then. A path is ignored
 * when it, or a folder above it, is in the listing. The two forms before it
 * re-made git's classification with `git check-ignore`, and differed from git
 * where a `.gitignore` is kept off the disk, where case folds, and where a
 * file took a tracked folder's place. The measurements and the cases: the
 * probe of 2026-11-20 under
 * `AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/walk-prune/`.
 *
 * Every question is put through the product's one way of starting git
 * (`gitRunner.ts`), so that nothing a repository configures can make these
 * read-only questions start a program (since 2026-12-16; until then a
 * `core.fsmonitor` in a scanned folder's `.git/config` was run by the listing,
 * in the folder itself and in every repository nested in it). None of the
 * questions reads a working file's contents.
 *
 * @module
 */
import type { SpawnSyncReturns } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";

import { runGitSync, validateNearestGitEntry } from "./gitRunner";
import { fromGitignores, leaveOut } from "./leaveOut";
import { throwIfMachineFailure } from "./sourceText";
import type { GitIgnoreAnswer, GitIgnores, GitUnanswered } from "./workspaceFiles";

export type { GitIgnoreAnswer, GitIgnores, GitUnanswered };

/** Minimal `fs` subset accepted by `glob`'s `fs` option so {@link foldersReadAsEmpty} needs no dependency on `glob`. */
export interface EmptyFoldersFs {
  readdir: (
    folder: string,
    options: { withFileTypes: true },
    callback: (error: NodeJS.ErrnoException | null, entries?: fs.Dirent[]) => void
  ) => void;
  readdirSync: (folder: string, options: { withFileTypes: true }) => fs.Dirent[];
}

/** A repository the judging has met: the folder at its top, workspace-relative, and its listing. */
interface Repository {
  readonly root: string;
  readonly entries: Set<string>;
}

/**
 * Git's word on what it ignores in the workspace at `workspaceRoot`, or `null`
 * when git cannot answer in the repository that holds it: it is not installed,
 * does not trust the owner, or its listing fails in any other way, which
 * `unanswered` is told of. A caller that gets `null` walks the whole workspace
 * and uses its rule for no git, so that a failed answer is never applied to a
 * shortened walk. Where the workspace lies in no repository
 * ({@link liesInNoRepository}) there is no listing of its own, no folder is
 * left unread, and every path is {@link GitIgnoreAnswer.outside}.
 *
 * @remarks
 * The listing names each untracked path git ignores: a folder it ignores whole
 * once, with a trailing slash and none of its contents, and an ignored file in
 * a folder that is not ignored whole by itself. It never names a tracked path,
 * and it is git's own classification, so it reads a `.gitignore` that sparse
 * checkout or skip-worktree keeps off the disk from the index, folds case
 * where `core.ignorecase` says so (a tracked `Build/a.ts` is the file
 * `build/a.ts` on the disk), and names a file that took the place of a
 * tracked folder. Asked from the very folder git ignores whole, git prints it
 * as `./`; asked from a folder anywhere inside one, git fails ("directory
 * entry not superset of prefix", and so too from the repository's top limited
 * to the workspace's folder). It is then asked from the top with no limit,
 * and the folder above the workspace that it names means that the workspace
 * is ignored whole.
 *
 * Git never runs inside a nested repository or beyond a symbolic link: only the outer repository holding
 * `workspaceRoot` is queried (since 2026-12-17; previously git was invoked inside each nested `.git` folder via
 * `-C <nested>`). Nested `.git` folders are probed with `lstatSync` (never following symlinks or `gitdir:` pointers),
 * and paths beneath a nested `.git` or a symbolic link are returned as {@link GitIgnoreAnswer.unjudged} (after first
 * checking whether the outer repository ignored the folder itself) so callers evaluate them with plain-text
 * `.gitignore` rules (`leaveOut.ts`). Where the workspace lies in no repository ({@link liesInNoRepository}), every
 * path is {@link GitIgnoreAnswer.outside}.
 */
export function gitIgnores(workspaceRoot: string, unanswered?: (why: GitUnanswered) => void): GitIgnores | null {
  let outer: Repository | null = null;
  let folders = new Set<string>();
  if (!liesInNoRepository(workspaceRoot)) {
    const own = listing(workspaceRoot);
    if ("reason" in own) {
      unanswered?.(own);
      return null;
    }
    outer = { root: "", entries: own.entries };
    folders = own.folders;
  }
  const lstatEntry = (target: string): fs.Stats | undefined => {
    try {
      return fs.lstatSync(target, { throwIfNoEntry: false });
    } catch (error) {
      throwIfMachineFailure(error);
      return undefined;
    }
  };
  const outsideOuter = new Map<string, boolean>();
  const isOutsideOuterGit = (folder: string): boolean => {
    let outside = outsideOuter.get(folder);
    if (outside === undefined) {
      const at = path.join(workspaceRoot, folder);
      const entryStat = lstatEntry(at);
      if (entryStat?.isSymbolicLink() === true) {
        outside = true;
      } else if (entryStat?.isDirectory() !== true) {
        outside = false;
      } else {
        // Use `lstatSync` so a symlinked `.git` is never followed; treat a directory, file, or symlink `.git` as a
        // boundary outer git does not enter or vouch for (never spawning git inside the child folder).
        const gitStat = lstatEntry(path.join(at, ".git"));
        outside = gitStat !== undefined && (gitStat.isDirectory() || gitStat.isFile() || gitStat.isSymbolicLink());
      }
      outsideOuter.set(folder, outside);
    }
    return outside;
  };
  let lowered: Set<string> | undefined;
  const holds = (repository: Repository, entry: string, foldCase: boolean): boolean => {
    if (!foldCase) return repository.entries.has(entry);
    lowered ??= new Set([...repository.entries].map((each) => each.toLowerCase()));
    return lowered.has(entry.toLowerCase());
  };
  // What holds for everything in a folder, kept for the folder: a scan asks of many paths in each. `crossed` is what git
  // cannot judge because a nested repository or a link lies above it.
  const within = [new Map<string, "ignored" | "crossed" | "inside">(), new Map<string, "ignored" | "crossed" | "inside">()];
  const inFolder = (repository: Repository, folder: string, foldCase: boolean): "ignored" | "crossed" | "inside" => {
    const known = within[foldCase ? 1 : 0], had = known.get(folder);
    if (had) return had;
    let state: "ignored" | "crossed" | "inside" = "inside";
    if (folder !== "") state = inFolder(repository, folder.slice(0, Math.max(0, folder.lastIndexOf("/"))), foldCase);
    if (state !== "ignored") {
      if (holds(repository, folder, foldCase)) state = "ignored";
      else if (state === "inside" && folder !== "" && isOutsideOuterGit(folder)) state = "crossed";
    }
    known.set(folder, state);
    return state;
  };
  const judged = (relative: string, foldCase: boolean): "ignored" | "kept" | "unjudged" | "outside" => {
    if (outer === null) return "outside";
    const top = relative === "" || relative === ".", around = inFolder(outer, top ? "" : relative.slice(0, Math.max(0, relative.lastIndexOf("/"))), foldCase);
    if (around === "ignored" || (!top && holds(outer, relative, foldCase))) return "ignored";
    return around === "crossed" ? "unjudged" : "kept";
  };
  return {
    folders,
    answer: (relativePaths, foldCase = false) => {
      const answer: GitIgnoreAnswer = { ignored: new Set(), unjudged: new Set(), outside: new Set() };
      for (const relative of relativePaths) {
        const verdict = judged(relative, foldCase);
        if (verdict !== "kept") answer[verdict].add(relative);
      }
      return answer;
    }
  };
}

/**
 * The paths among `relativePaths` (relative to `workspaceRoot`, forward
 * slashes) that git ignores ({@link gitIgnores}); `null` when git cannot
 * answer in the repository that holds the workspace. A path git cannot judge,
 * or one that lies in no repository, is not among them.
 */
export function gitIgnored(workspaceRoot: string, relativePaths: readonly string[]): Set<string> | null {
  return gitIgnores(workspaceRoot)?.answer(relativePaths).ignored ?? null;
}

const GIT_SHA = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/u;

/**
 * Submodule gitlinks (`160000`) recorded in the outer repository's index beneath `workspaceRoot`, mapping
 * workspace-relative forward-slash folder paths to their 40- or 64-character lower-case hex commit SHA; `null` when
 * `workspaceRoot` lies in no repository or git cannot answer. Never spawns git inside a child folder.
 */
export function gitSubmodules(workspaceRoot: string): ReadonlyMap<string, string> | null {
  if (liesInNoRepository(workspaceRoot)) return null;
  if (validateNearestGitEntry(workspaceRoot, process.env).kind === "refused") return null;
  const result = runGitSync(["--literal-pathspecs", "-C", workspaceRoot, "ls-files", "-z", "--stage"], { workspaceRoot, maxBuffer: 1 << 28 });
  if (result.error || result.status !== 0) return null;
  const submodules = new Map<string, string>();
  for (const entry of result.stdout.split("\0")) {
    if (!entry.startsWith("160000 ")) continue;
    const tab = entry.indexOf("\t");
    if (tab < 0) continue;
    const [, sha, stage] = entry.slice(0, tab).split(" ");
    if (!sha || !GIT_SHA.test(sha)) continue;
    const relative = entry.slice(tab + 1).replace(/\\/gu, "/");
    if (relative !== "" && (stage === "0" || !submodules.has(relative))) submodules.set(relative, sha);
  }
  return submodules;
}

/**
 * The paths among `relativePaths` (relative to `workspaceRoot`, forward slashes) that the workspace's ignore rules
 * leave out, judged as a scan with no leave-out list of its own judges them: by outer git's word where git answers
 * for the path ({@link gitIgnores}), and by plain-text `.gitignore` files across the folder hierarchy where git has
 * none (the workspace lies in no repository, git cannot be asked, or the path lies inside a nested repository or
 * beyond a link git does not follow).
 *
 * For a step that runs after a scan and reads the disk again, as the static site's bundling of linked documents does:
 * it must never read a file the scan's ignore rules left out (2026-12-16; until then a document under an ignored
 * folder was bundled whole when a kept file's comment linked to it). A leave-out list given to one scan is not known
 * here; a caller that cannot rule one out reads only what the scan itself holds.
 */
export function leftOutByIgnoreRules(
  workspaceRoot: string,
  relativePaths: readonly string[],
  options?: { folders?: boolean }
): Set<string> {
  const leftOut = new Set<string>();
  if (relativePaths.length === 0) return leftOut;
  const isFolder = options?.folders === true;
  const git = gitIgnores(workspaceRoot);
  const foldCase = git !== null && gitIgnoresCase(workspaceRoot);
  const ignoreFiles = new Map<string, string | null>();
  let rootReal: string | null | undefined;
  const realWorkspaceRoot = (): string | undefined => {
    if (rootReal !== undefined) return rootReal ?? undefined;
    try {
      rootReal = fs.realpathSync(workspaceRoot);
    } catch (error) {
      throwIfMachineFailure(error);
      rootReal = null;
    }
    return rootReal ?? undefined;
  };
  const realRelativeTarget = (relative: string): string | undefined => {
    if (relative === "" || relative === ".") return undefined;
    const outer = realWorkspaceRoot();
    if (outer === undefined) return undefined;
    let targetReal: string;
    try {
      targetReal = fs.realpathSync(path.join(workspaceRoot, relative));
    } catch (error) {
      throwIfMachineFailure(error);
      return undefined;
    }
    const prefix = outer.endsWith(path.sep) ? outer : `${outer}${path.sep}`;
    if (targetReal === outer || !targetReal.startsWith(prefix)) return undefined;
    const resolved = targetReal.slice(prefix.length).split(path.sep).join("/");
    return resolved !== relative ? resolved : undefined;
  };
  // Judge every symbolic link by both its own workspace path and the real target it leads to inside the workspace.
  const realTargets = new Map<string, string>();
  for (const relative of relativePaths) {
    const target = realRelativeTarget(relative);
    if (target !== undefined) realTargets.set(relative, target);
  }
  const allPaths = realTargets.size > 0 ? [...new Set([...relativePaths, ...realTargets.values()])] : relativePaths;
  const answer = git?.answer(allPaths, foldCase) ?? null;
  const readIgnoreIn = (folder: string): void => {
    if (ignoreFiles.has(folder)) return;
    const file = folder === "" ? path.join(workspaceRoot, ".gitignore") : path.join(workspaceRoot, folder, ".gitignore");
    try {
      const stat = fs.lstatSync(file, { throwIfNoEntry: false });
      if (stat === undefined) {
        ignoreFiles.set(folder, null);
        return;
      }
      if (stat.isSymbolicLink()) {
        const outer = realWorkspaceRoot();
        const targetReal = fs.realpathSync(file);
        const prefix = outer !== undefined ? (outer.endsWith(path.sep) ? outer : `${outer}${path.sep}`) : "";
        if (outer === undefined || (targetReal !== outer && !targetReal.startsWith(prefix))) {
          ignoreFiles.set(folder, null);
          return;
        }
      } else if (!stat.isFile()) {
        ignoreFiles.set(folder, null);
        return;
      }
      ignoreFiles.set(folder, fs.readFileSync(file, "utf8"));
    } catch (error) {
      // A failure of the machine's must not read as "nothing is left out".
      throwIfMachineFailure(error);
      ignoreFiles.set(folder, null);
    }
  };
  let compiled: ReturnType<typeof leaveOut> | null = null;
  let compiledCount = -1;
  const byPlainIgnoreFiles = (relative: string): boolean => {
    readIgnoreIn("");
    for (let slash = relative.indexOf("/"); slash !== -1; slash = relative.indexOf("/", slash + 1)) {
      readIgnoreIn(relative.slice(0, slash));
    }
    if (compiledCount !== ignoreFiles.size) {
      compiledCount = ignoreFiles.size;
      const collected = [...ignoreFiles.entries()]
        .filter((entry): entry is [string, string] => entry[1] !== null)
        .map(([folder, text]) => ({ path: folder === "" ? ".gitignore" : `${folder}/.gitignore`, text }));
      compiled = collected.length > 0 ? leaveOut({ list: fromGitignores(collected).lines.join("\n"), ignoreCase: foldCase }) : null;
    }
    return compiled !== null && !(isFolder ? compiled.folder(relative).kept : compiled.file(relative).kept);
  };
  const isPathLeftOut = (relative: string): boolean => {
    const byGit = answer !== null && !answer.unjudged.has(relative) && !answer.outside.has(relative) ? answer.ignored.has(relative) : undefined;
    return byGit ?? byPlainIgnoreFiles(relative);
  };
  for (const relative of relativePaths) {
    const target = realTargets.get(relative);
    if (isPathLeftOut(relative) || (target !== undefined && isPathLeftOut(target))) leftOut.add(relative);
  }
  return leftOut;
}

/**
 * Whether git matches names without regard to case in the repository that
 * holds `workspaceRoot`: its `core.ignorecase`, which git sets true on a clone
 * made where the file system does not tell case apart, as on Windows. False
 * when the setting is false or absent, or git cannot answer.
 */
export function gitIgnoresCase(workspaceRoot: string): boolean {
  if (validateNearestGitEntry(workspaceRoot, process.env).kind === "refused") return false;
  const result = runGitSync(["-C", workspaceRoot, "config", "--type=bool", "--get", "core.ignorecase"], { workspaceRoot });
  return !result.error && result.status === 0 && result.stdout.trim() === "true";
}

/**
 * A file system for glob (its `fs` option) in which each of `folders`
 * (workspace-relative, forward slashes) reads as empty, and every other folder
 * as it is. Glob takes ignore patterns or an object in their place, not both,
 * and its callers already pass patterns: reading the folders as empty leaves
 * those patterns as they are. Glob 14 walks with `readdir` and `readdirSync`
 * alone; a glob that stopped calling these would walk the folders again, and
 * lose no file.
 *
 * Glob reads a folder whose read fails as empty, whatever the failure, so each
 * failed read of another folder is also told to `failed`, for the walk to judge
 * once glob is done: a folder that could not be read for a cause of the
 * machine's (too many open files) must stop the walk, not lose its files in
 * silence (2026-11-20).
 */
export function foldersReadAsEmpty(workspaceRoot: string, folders: ReadonlySet<string>, failed?: (error: NodeJS.ErrnoException) => void): EmptyFoldersFs {
  const empty = (folder: string): boolean => folders.has(toWorkspacePath(workspaceRoot, folder));
  return {
    readdir: (folder, options, callback) => {
      if (empty(folder)) {
        process.nextTick(callback, null, []);
        return;
      }
      fs.readdir(folder, options, (error, entries) => {
        if (error) failed?.(error);
        callback(error, entries);
      });
    },
    readdirSync: (folder, options) => {
      if (empty(folder)) return [];
      try {
        return fs.readdirSync(folder, options);
      } catch (error) {
        failed?.(error as NodeJS.ErrnoException);
        throw error;
      }
    }
  };
}

/**
 * Whether `folder` lies in no repository by its own structure: no `.git` in it or in any folder above it, and none
 * named to git by `GIT_DIR`. Only there is the rule for no git the rule, and no fall-back from git's word; a stale
 * `GIT_DIR`, a `GIT_CEILING_DIRECTORIES` that hides the top, a file system's boundary and a `.git` above that names no
 * repository all make git say "not a git repository" too, where a repository is meant. The one answer to the question
 * for discovery, the audits and the command line's note (2026-11-20; until then the command line kept a copy of its
 * own that followed links and read no `GIT_DIR`, and with a stale one said both that the folder lay in no repository
 * and that git could not be asked).
 */
export function liesInNoRepository(folder: string): boolean {
  if (process.env.GIT_DIR) return false;
  for (let at = path.resolve(folder); ; at = path.dirname(at)) {
    if (fs.lstatSync(path.join(at, ".git"), { throwIfNoEntry: false }) !== undefined) return false;
    if (path.dirname(at) === at) return true;
  }
}

/**
 * Git's listing of what it ignores under the outer workspace `folder` ({@link gitIgnores}), as paths relative to
 * `folder` with no trailing slash (`""` for `folder` itself), and the folders among them; or why git gave none.
 */
function listing(folder: string): { entries: Set<string>; folders: Set<string> } | GitUnanswered {
  const nearest = validateNearestGitEntry(folder, process.env);
  if (nearest.kind === "refused") return { reason: nearest.reason };
  const failure = (result: SpawnSyncReturns<string>): GitUnanswered => ({
    reason: !result.error
      ? String(result.stderr ?? "").split("\n")[0].trim() || `git exited with ${result.status ?? result.signal}`
      : Reflect.get(result.error, "code") === "ENOBUFS" ? `git's answer was longer than the buffer that reads it (${result.error.message})` : `git could not be started (${result.error.message})`
  });
  // Where git stands in `folder`: inside a work tree or not, the way up to its top, and the folder's place below it. A
  // repository whose work tree is elsewhere, or that has none, answers for no file of the folder, the workspace's own
  // among them (2026-11-20).
  const where = runGitSync(["-C", folder, "rev-parse", "--is-inside-work-tree", "--show-cdup", "--show-prefix"], { workspaceRoot: folder });
  if (where.error || where.status !== 0) return failure(where);
  const [inside, cdup = "", above = ""] = where.stdout.split("\n");
  if (inside !== "true") return { reason: `${folder} lies outside the work tree of the repository git finds there` };
  let failed: GitUnanswered | undefined;
  const listed = (at: readonly string[]): string[] | null => {
    const result = runGitSync([...at, "ls-files", "-z", "--others", "--ignored", "--exclude-standard", "--directory"], { workspaceRoot: folder, maxBuffer: 1 << 28 });
    if (!result.error && result.status === 0) return result.stdout.split("\0").filter((entry) => entry.length > 0);
    failed = failure(result);
    return null;
  };
  // The paths git prints are relative to the folder it is asked from: `folder`, or the repository's top above it.
  let prefix = "";
  let printed = listed(["-C", folder]);
  if (!printed) {
    // Asked from a folder inside one it ignores whole, git fails ("directory entry not superset of prefix"), as it does
    // when it cannot answer at all; asked from the repository's top, it names that folder.
    prefix = above;
    printed = prefix === "" ? null : listed(["-C", folder, "-C", cdup || "."]);
    if (!printed) return failed ?? { reason: "git's listing failed" };
  }
  const entries = new Set<string>();
  const folders = new Set<string>();
  for (const entry of printed) {
    const name = entry.replace(/\/$/u, "");
    // `folder` itself (printed `./`), or a folder above it, is ignored whole.
    let relative: string;
    if (name === "." || prefix.startsWith(`${name}/`)) relative = "";
    else if (name.startsWith(prefix)) relative = name.slice(prefix.length);
    else continue;
    entries.add(relative);
    if (entry.endsWith("/")) folders.add(relative);
  }
  return { entries, folders };
}

/** A path as workspace-relative with forward slashes, whether given absolute or relative. */
function toWorkspacePath(workspaceRoot: string, file: string): string {
  return path.relative(workspaceRoot, path.resolve(workspaceRoot, file)).split(path.sep).join("/");
}
