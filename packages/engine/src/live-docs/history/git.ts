/**
 * The version-control seam's first implementation: git, read through the
 * `git` executable on the local clone.
 *
 * @remarks
 * The executable, never `.git` by hand, since a `.git` can be a file pointing
 * elsewhere and a pack is deltas (the plan's failed ideas); never a remote,
 * never credentials. The mainline is the head's first parents, oldest first
 * (`rev-list --first-parent --reverse`); the renames and the content changes
 * between two changes are git's own word (`diff --name-status -M50%`), with no
 * limit on the renames it may weigh so that a large change is never read as
 * deaths and births for want of time. Each call states the options its
 * reading depends on, so that a person's own configuration of git does not
 * change what the history says.
 *
 * A working tree is a change's tracked files as the repository stores them:
 * each blob's bytes from the object store (`ls-tree` and `cat-file --batch`),
 * written by this module with nothing converted. No attributes apply, the
 * change's own or anyone's, no `core.autocrlf` and no filter, so Git LFS's
 * pointers stay pointers; the bytes depend on the change alone, never on the
 * person's checkout, configuration or version of git. Until 2026-11-19 the
 * files were written by `checkout-index`, which applied the attributes of the
 * person's current checkout rather than the change's: a change without
 * attributes came out with CRLF endings because today's head asked for them.
 * The change's tree is also read into an index of its own beside the
 * directory, registering nothing with the repository, so that a process in
 * the tree can ask git what it tracks ({@link WorkingTree.environment}).
 *
 * Nothing is written outside the tree's folder whatever the commit holds.
 * No symbolic link is ever written: a link to a file of the tree is written as
 * a copy of that file, any other is left out and named (since 2026-11-19).
 * The disk itself is asked, without following a link, once for each folder,
 * so that an entry beneath a file, one whose name the disk already holds by
 * its own rule of names (case, normalization, short names), or one whose name
 * the disk or the platform cannot hold is left out and named, and the summary
 * says it was not read; a third review found that a folding rule of this
 * module's own missed what APFS and NTFS take for one name. Every name of the
 * commit stands; a file the caller says no reader reads is written empty.
 * Blobs are streamed to disk rather than held whole; every failure of the
 * reader ends in one rejection; and every call reads the commit as stored,
 * the repository's replacement objects set aside.
 *
 * @module
 */

import type { ChildProcessWithoutNullStreams } from "node:child_process";
import { randomUUID } from "node:crypto";
import { lstatSync, promises as fs, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { canonicalGitPath, runGit, spawnGit, validateNearestGitEntry } from "../../tooling/gitRunner";
import { NAME_FAILURES } from "../../tooling/pathUtils";
import type { MainlineChange, MainlineEnd, VersionChanges, VersionControl, WorkingTree, WorkingTreeOptions } from "./versionControl";

// A listing of a large repository's history or of a large change runs to many megabytes.
const LARGEST_OUTPUT = 1 << 30;

// One record per change: a separator, then the fields, each after a unit separator.
const RECORD = "\u001e";
const FIELD = "\u001f";
const MAINLINE_FORMAT = ["%x1e%H", "%P", "%cI", "%an", "%s"].join("%x1f");

let emptyGitConfigPath: string | undefined;

/**
 * An empty file that Git accepts for `GIT_CONFIG_GLOBAL` and `core.excludesFile` on every platform.
 * On POSIX this is `/dev/null` (`os.devNull`); on Windows Git rejects `\\.\nul` (`os.devNull`) with
 * `Invalid argument`, so a per-thread empty file in the temporary folder is created once and removed on exit.
 */
export function emptyGitConfigFile(): string {
  if (process.platform !== "win32") {
    return os.devNull;
  }
  if (emptyGitConfigPath === undefined) {
    const file = path.join(os.tmpdir(), `live-docs-empty-gitconfig-${process.pid}-${randomUUID().slice(0, 8)}.tmp`);
    writeFileSync(file, "");
    emptyGitConfigPath = file;
    process.once("exit", () => {
      try {
        rmSync(file, { force: true });
      } catch {
        // Best-effort cleanup at process exit.
      }
    });
  }
  return emptyGitConfigPath;
}

/**
 * The git repository whose top level is `workspaceRoot`, as the history
 * command's version control.
 *
 * @throws When `workspaceRoot` is not in a git repository, or is a folder below its top level: the history of a repository is read whole.
 */
export async function openGitRepository(workspaceRoot: string): Promise<VersionControl> {
  const root = path.resolve(workspaceRoot);
  const nearest = validateNearestGitEntry(root);
  if (nearest.kind === "refused") {
    throw new Error(`${root} has an untrusted .git entry: ${nearest.reason}`);
  }
  let topLevel: string;
  try {
    topLevel = (await historyGit(["-C", root, "rev-parse", "--show-toplevel"], { cwd: root, workspaceRoot: root })).trim();
  } catch (error) {
    throw new Error(`${root} is not in a git repository: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
  }
  const [realRoot, realTop] = await Promise.all([fs.realpath(root), fs.realpath(topLevel)]);
  if (realRoot !== realTop) {
    throw new Error(`${root} lies inside the repository at ${topLevel}; the history of a repository is read whole, so point at its top level`);
  }
  // Found once, here, where git looks for the repository in the person's own environment and so sees their
  // `safe.directory`; every process that writes a tree is handed it and never looks for the repository itself.
  const store = (await historyGit(["-C", root, "rev-parse", "--path-format=absolute", "--git-common-dir"], { cwd: root, workspaceRoot: root })).trim();
  if (nearest.kind === "valid") {
    const canonicalStore = canonicalGitPath(store);
    const canonicalTop = canonicalGitPath(realTop);
    const expectedTop = canonicalGitPath(nearest.topLevel);
    if (canonicalTop !== expectedTop || canonicalStore !== nearest.commonDir) {
      throw new Error(`${root} resolved to git directory ${store}, which does not match its validated .git entry at ${nearest.topLevel}`);
    }
  }
  return new GitRepository(root, new GitTrees(store, root));
}

/**
 * The trees of the repository whose git directory is `store` (its common one, which holds every object), for a process
 * handed it: every call names the repository by `GIT_DIR`, so git never looks for one and never checks a folder's owner,
 * and the process needs none of the person's configuration, whose `safe.directory` a bare environment cannot see. Until
 * 2026-11-20 these calls were `git -C <top level>`, and a worker could not open a repository that needed one.
 */
export function openGitStore(store: string, workspaceRoot?: string): Pick<VersionControl, "store" | "workingTree"> {
  return new GitTrees(store, workspaceRoot);
}

class GitRepository implements VersionControl {
  readonly system = "git";

  constructor(
    private readonly root: string,
    private readonly trees: GitTrees
  ) {}

  get store(): string {
    return this.trees.store;
  }

  workingTree(change: string, directory: string, options?: WorkingTreeOptions): Promise<WorkingTree> {
    return this.trees.workingTree(change, directory, options);
  }

  ignoresCase(): Promise<boolean> {
    return readIgnoresCase(this.trees.store, this.root);
  }

  async mainlineEnd(): Promise<MainlineEnd> {
    const [branch, head, shallow] = await Promise.all([
      this.git(["rev-parse", "--abbrev-ref", "HEAD"]),
      this.git(["rev-parse", "HEAD"]),
      this.git(["rev-parse", "--is-shallow-repository"])
    ]);
    return { branch: branch.trim(), head: head.trim(), truncated: shallow.trim() === "true" };
  }

  async mainline(): Promise<MainlineChange[]> {
    return parseMainline(await this.git(["rev-list", "--first-parent", "--reverse", `--format=${MAINLINE_FORMAT}`, "HEAD"]));
  }

  async tagged(): Promise<Set<string>> {
    return parseTags(await this.git(["for-each-ref", "--format=%(objectname) %(*objectname)", "refs/tags"]));
  }

  async changesBetween(from: string, to: string): Promise<VersionChanges> {
    return parseNameStatus(
      // `diff-tree` compares two stored trees and cannot look at the folder, and as plumbing it reads none of the
      // settings by which a repository shapes `git diff` (`diff.relative`, `diff.external`, `diff.renames`). Until
      // 2026-12-16 this was `git -c diff.relative=false diff`; over this repository's last 300 changes the two wrote
      // the same bytes (the record of that day, the Wave 2 security review).
      await this.git(["diff-tree", "-r", "--no-ext-diff", "--name-status", "-z", "-M50%", "-l0", from, to])
    );
  }

  private git(args: readonly string[]): Promise<string> {
    return historyGit(["-C", this.root, ...args], { cwd: this.root, workspaceRoot: this.root });
  }
}

/** The tree writer's side of the repository: {@link openGitStore}. */
class GitTrees {
  constructor(readonly store: string, private readonly workspaceRoot?: string) {}

  /**
   * The change's tracked files written into `directory` as the repository stores them (see the module's remarks), and
   * the change's tree read into an index beside it, `<directory>.index`, with nothing registered with the repository.
   * The generator asks git what a tree tracks and ignores (`gitIgnored`), so a process in the tree is given the
   * repository, the tree and its index by {@link WorkingTree.environment}; without them a tracked file a `.gitignore`
   * names was left out. The same environment keeps the person's own configuration of git, and the repository's
   * replacement objects, from that process, though git's answer could not depend on them: every file the tree holds
   * is tracked, and a tracked file is never ignored. A tree is brought to another change by {@link WorkingTree.bringTo}.
   */
  async workingTree(change: string, directory: string, options?: WorkingTreeOptions): Promise<WorkingTree> {
    await fs.mkdir(directory);
    return this.treeAt(change, directory, options, async () => ({ ...(await writeTreeAnew(this.store, change, directory, { ...options, ...(this.workspaceRoot !== undefined ? { workspaceRoot: this.workspaceRoot } : {}) })), writtenAnew: NO_EARLIER_TREE }));
  }

  /**
   * The tree `write` leaves at `directory` for the change, with the change's index read beside it, `<directory>.index`.
   *
   * @remarks
   * A tree is brought to its next change in its own folder, under the same name, so that every path in it is as long
   * as in a tree written anew there. Wherever bringing it forward gives up, the disk refusing a name, a removal or a
   * write (as Windows refuses while a scanner holds a file open), or the folder holding what its writer did not write,
   * the change's tree is written anew in a fresh folder beside it, its name as long, and the folder that could not be
   * put right is left as it is, for the removal of the folder above it, which may retry. Until 2026-11-20 the folder was
   * renamed for every change, so that the language adapters' caches, then kept by absolute path for the process's life,
   * never met a path twice; those caches now live for one generation (the record of that day,
   * `Probes/history-rebuild-fast`), and a refused rename had made the fall-back remove the very folder Windows held.
   */
  private async treeAt(change: string, directory: string, options: WorkingTreeOptions | undefined, write: () => Promise<WrittenTree & { writtenAnew?: string }>): Promise<WorkingTree> {
    const index = `${directory}.index`;
    let removal: Promise<void> | undefined;
    // A signal and the worker's finally may both release the same tree. They share one operation and its result.
    const remove = (): Promise<void> => (removal ??= Promise.all([fs.rm(directory, { recursive: true, force: true }), fs.rm(index, { force: true })]).then(() => undefined));
    let tree: WrittenTree & { writtenAnew?: string };
    try {
      await atStore(this.store, ["read-tree", change], { GIT_INDEX_FILE: index }, this.workspaceRoot);
      tree = await write();
    } catch (error) {
      await remove();
      throw error;
    }
    const environment = {
      ...storeEnvironment(this.store),
      ...treeSettings(options?.ignoresCase),
      GIT_WORK_TREE: directory,
      GIT_INDEX_FILE: index,
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_CONFIG_GLOBAL: emptyGitConfigFile()
    };
    return {
      root: directory,
      environment,
      unwritten: tree.unwritten,
      broughtForward: tree.writtenAnew === undefined,
      ...(tree.writtenAnew !== undefined ? { writtenAnew: tree.writtenAnew } : {}),
      remove,
      bringTo: async (next, options) => {
        await fs.rm(index, { force: true });
        const brought = await bringTreeForward(this.store, next, directory, tree.written, { ...options, ...(this.workspaceRoot !== undefined ? { workspaceRoot: this.workspaceRoot } : {}) });
        if (!("writtenAnew" in brought)) return this.treeAt(next, directory, options, () => Promise.resolve(brought));
        const fresh = await freshFolderBeside(directory);
        const anew = await this.treeAt(next, fresh, options, async () => ({ ...(await writeTreeAnew(this.store, next, fresh, { ...options, ...(this.workspaceRoot !== undefined ? { workspaceRoot: this.workspaceRoot } : {}) })), writtenAnew: brought.writtenAnew }));
        // The old tree goes at once where nothing holds it; one the disk will not let go waits for the removal of the folder
        // above it, and nothing reads it meanwhile.
        await fs.rm(directory, { recursive: true, force: true }).catch(() => undefined);
        return anew;
      }
    };
  }
}

/** A new empty folder beside `directory`, its name as long as `directory`'s where that has six characters or more: the last six made anew (`mkdtemp`). */
async function freshFolderBeside(directory: string): Promise<string> {
  const name = path.basename(directory);
  // The separator written out: `path.join` would drop it before an empty prefix, and the folder would be made beside the parent.
  return fs.mkdtemp(`${path.dirname(directory)}${path.sep}${name.slice(0, Math.max(0, name.length - 6))}`);
}

function shieldedRootFor(store: string, workspaceRoot?: string): string | undefined {
  if (workspaceRoot !== undefined) return workspaceRoot;
  return path.basename(store) === ".git" ? path.dirname(store) : undefined;
}

/** Runs git on the repository whose git directory is `store`, named by `GIT_DIR` ({@link openGitStore}), and returns what it writes. */
async function atStore(store: string, args: readonly string[], env?: Record<string, string>, workspaceRoot?: string): Promise<string> {
  return historyGit(args, { cwd: store, workspaceRoot: shieldedRootFor(store, workspaceRoot), env: { ...env, ...storeEnvironment(store) } });
}

/**
 * What every call of the tree's writer sets, and every call of a process in the tree with it (the tree's environment is
 * made from it): the repository by its git directory, what every git call of the history sets, and the repository's
 * own settings that could change a tree's answers set aside ({@link treeSettings}).
 */
function storeEnvironment(store: string): Record<string, string> {
  return { GIT_DIR: store, ...HISTORY_GIT_ENVIRONMENT, ...treeSettings() };
}

/**
 * The settings of the repository's own configuration (its `config`, which `GIT_CONFIG_GLOBAL` and `GIT_CONFIG_NOSYSTEM`
 * do not set aside) that could make a call of the tree run a program or answer otherwise than of the change's tree, each
 * set aside, by name and value, as `-c` would set it on the command line (since 2026-11-20). Given in the environment
 * (`GIT_CONFIG_COUNT`, git's own equivalent of `-c`) rather than on each command line, so that they reach the calls the
 * generator makes in the tree as well, whose command lines are not this module's:
 * - `core.fsmonitor`: a program git runs (or, set to true, a daemon it starts watching the tree) whenever a call reads
 *   the tree's index, as `ls-files` does (`git.test.ts`, red with it let in);
 * - `core.excludesFile`: a file of patterns the repository names, by which `check-ignore` calls the generator's own
 *   writes under the docs root ignored (`git.test.ts`, red with it let in). This is a defence, not a need: those writes
 *   are the only files of a tree git does not track, and no call of the product asks git about them, since sources and
 *   documents are discovered before the generator writes, the search for scans below the workspace skips the docs root,
 *   and pruning asks no git (read in `generator.ts` and `discovery.ts`, 2026-11-20). It is set aside because it costs
 *   nothing and keeps a setting of the person's own from reaching a call that a later change might add.
 * Not set aside, each for its reason: `core.ignorecase`, which the generator reads on purpose, so that `exclude`
 * matches as git matches names in that clone (discovery, 2026-11-19), and which so reaches a summary: it keys the lens
 * (since 2026-11-20), and the tree's environment pins it to the value keyed ({@link treeSettings}); `core.splitIndex`,
 * `core.sparseCheckout` and `index.sparse`, which a test set in the repository and found to change nothing these calls
 * write or answer (`read-tree` without `-u` applies no sparse pattern, and writes no shared index into the repository's
 * git directory); `core.untrackedCache`, a cache of what is untracked that changes no answer; and the repository's
 * `info/exclude`, which no setting turns off: it too can call the generator's writes ignored (a review put `*.mdmd.md`
 * there, and `check-ignore` in a tree said so), and it is harmless for the same reason, since nothing asks git about
 * them. `core.hooksPath` stood in this list until 2026-12-16 in the belief that no call of the tree runs a hook. Measured
 * that day, the belief was false: `read-tree` writing the tree's own index ran the repository's `post-index-change`
 * hook. The product's runner now points every call at an empty hooks folder, and sets `core.fsmonitor` aside for every
 * call as this does for the tree's (`tooling/gitRunner.ts`).
 */
function setAside(): ReadonlyArray<[name: string, value: string]> {
  return [
    ["core.fsmonitor", "false"],
    ["core.excludesFile", emptyGitConfigFile()],
    // `GIT_CONFIG_NOSYSTEM=1` and `GIT_CONFIG_GLOBAL=<empty>` strip Windows' system/global `core.longpaths`,
    // so pin it on Windows so git calls inside deep scratch trees never fail at MAX_PATH.
    ...(process.platform === "win32" ? [["core.longpaths", "true"] as [string, string]] : [])
  ];
}

/**
 * The settings of {@link setAside} as git's environment gives `-c`, and, where the caller names it, `core.ignorecase`
 * pinned to the value the lens keyed ({@link WorkingTreeOptions.ignoresCase}), so that the generator's reading of it in
 * the tree (`gitIgnoresCase`) answers with that value and no other: one source for the key and for the summary.
 */
function treeSettings(ignoresCase?: boolean): Record<string, string> {
  const base = setAside();
  const settings = ignoresCase === undefined ? base : [...base, ["core.ignorecase", String(ignoresCase)] as [string, string]];
  return {
    GIT_CONFIG_COUNT: String(settings.length),
    ...Object.fromEntries(settings.flatMap(([name, value], index) => [[`GIT_CONFIG_KEY_${index}`, name], [`GIT_CONFIG_VALUE_${index}`, value]]))
  };
}

/**
 * Whether the repository whose git directory is `store` has git match names without regard to case, by git's own word
 * (`core.ignorecase` as a boolean, false where it is not set): the value the lens keys ({@link
 * VersionControl.ignoresCase}), and to which every tree's environment then pins the setting ({@link treeSettings}), so
 * that a summary's discovery uses it and no other. Git sets it true on a clone made where the disk does not tell case
 * apart. What is read, exactly: the repository's own configuration, the person's global and system files set aside, in
 * the command's own environment, so that a value the person's environment gives as `git -c` would
 * (`GIT_CONFIG_PARAMETERS`, `GIT_CONFIG_COUNT`) is read too. That environment is not set aside, since the key and every
 * summary agree on whatever value was read: the tree pins that value, and a person who gives another gets another key.
 */
async function readIgnoresCase(store: string, workspaceRoot?: string): Promise<boolean> {
  const answer = await historyGit(["config", "--type=bool", "--default=false", "--get", "core.ignorecase"], { cwd: store, workspaceRoot: shieldedRootFor(store, workspaceRoot), env: { GIT_DIR: store, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: emptyGitConfigFile() } });
  return answer.trim() === "true";
}

/**
 * What every git call of the history command sets, in one place, the command's own (the mainline, the renames, the check
 * at the head, the lens's reading of this tool's checkout), the tree writer's and those of a process in the tree, whose
 * environment is made from it: git stays on the local clone, a partial clone's missing object failing the call rather
 * than being fetched (`GIT_NO_LAZY_FETCH`) and nothing ever asking for credentials at a terminal
 * (`GIT_TERMINAL_PROMPT`); and a commit is read as stored, the repository's replacement objects (`refs/replace`), local
 * state no other clone shares, set aside (`GIT_NO_REPLACE_OBJECTS`). Until 2026-11-20 the command's own calls set only
 * the last, so that rename detection in a partial clone without blobs could fetch them from its remote.
 */
export const HISTORY_GIT_ENVIRONMENT: Readonly<Record<string, string>> = { GIT_NO_REPLACE_OBJECTS: "1", GIT_NO_LAZY_FETCH: "1", GIT_TERMINAL_PROMPT: "0" };

/**
 * Runs git as every call of the history command runs it, with {@link HISTORY_GIT_ENVIRONMENT} over the process's own
 * environment and `env`, and returns what it writes. A guard holds that no module of the history command starts git
 * otherwise (`git.test.ts`, "every git call of the history command").
 *
 * Git itself is started by the product's one runner (`tooling/gitRunner.ts`, since 2026-12-16), which sets aside what
 * a repository can configure to make a question about stored things start a program, and refuses any question that
 * would have git read a file of the folder. The history command asks none: whether the folder stands as committed is
 * worked out by reading its files (`gitUtils.ts`, `filesAgainstLastCommit`), with these same variables.
 */
export async function historyGit(args: readonly string[], options: { cwd: string; workspaceRoot?: string; env?: Record<string, string> }): Promise<string> {
  return (await runGit(args, { cwd: options.cwd, ...(options.workspaceRoot !== undefined ? { workspaceRoot: options.workspaceRoot } : {}), maxBuffer: LARGEST_OUTPUT, env: { ...options.env, ...HISTORY_GIT_ENVIRONMENT } })).stdout;
}

/** Starts `git` with `args` as {@link historyGit} runs it, its three streams piped, for a reader fed through its input. */
export function spawnHistoryGit(args: readonly string[], options: { cwd: string; workspaceRoot?: string; env?: Record<string, string> }): ChildProcessWithoutNullStreams {
  return spawnGit(args, { cwd: options.cwd, ...(options.workspaceRoot !== undefined ? { workspaceRoot: options.workspaceRoot } : {}), env: { ...options.env, ...HISTORY_GIT_ENVIRONMENT } });
}

/** The modes of a tree's entries: a file, an executable file, a symbolic link, and another repository's commit. */
const FILE_MODE = "100644";
const EXECUTABLE_MODE = "100755";
const LINK_MODE = "120000";
const SUBMODULE_MODE = "160000";

/** An entry of a change's tree that was not written into its working tree, and why. */
export interface UnwrittenEntry {
  path: string;
  reason: string;
}

/** What a path under a tree's folder is on the disk, read without following a link. */
export type DiskEntry = "absent" | "folder" | "link" | "other";

/**
 * The disk a tree is written to, as the writer asks it, by paths relative to the tree's folder: the real disk
 * ({@link realDisk}), or in a test a stand-in that treats names as one as APFS or NTFS do, or refuses as Windows does.
 */
export interface TreeDisk {
  /** What stands at the path, read with `lstat`, never through a link. */
  entry(relative: string): Promise<DiskEntry>;
  /** Makes one folder at the path, never through a link; fails where anything stands there, by the disk's own rule of names. */
  makeFolder(relative: string): Promise<void>;
  /**
   * Removes what a tree brought forward no longer holds: a file, an empty folder (failing where it is not empty), or a
   * folder whole with everything in it, nothing failing where it is absent.
   */
  remove(relative: string, what: "file" | "folder" | "whole"): Promise<void>;
}

const REMOVE_RETRY_DELAYS_MS = [15, 35, 75, 125] as const;
const TRANSIENT_REMOVE_CODES = new Set(["EBUSY", "EPERM", "EACCES"]);

/**
 * Retries a file or empty-folder removal over short Windows NTFS transient locks (`EBUSY`/`EPERM`/`EACCES`, plus
 * delete-pending `ENOTEMPTY` on `rmdir` on Windows) while still throwing genuine permanent failures honestly.
 */
async function retryTransientRemove(
  operation: () => Promise<void>,
  alsoRetryCodes?: ReadonlySet<string>
): Promise<void> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      await operation();
      return;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      const retryable = code !== undefined && (TRANSIENT_REMOVE_CODES.has(code) || (alsoRetryCodes?.has(code) ?? false));
      if (!retryable || attempt >= REMOVE_RETRY_DELAYS_MS.length) {
        throw error;
      }
      await new Promise<void>((resolve) => setTimeout(resolve, REMOVE_RETRY_DELAYS_MS[attempt]));
    }
  }
}

/** The real disk under a folder. */
export function realDisk(directory: string, platform: NodeJS.Platform = process.platform): TreeDisk {
  const full = (relative: string): string => path.join(directory, ...relative.split("/"));
  const folderExtraRetryCodes = platform === "win32" ? new Set(["ENOTEMPTY"]) : undefined;
  return {
    async entry(relative) {
      try {
        const stat = await fs.lstat(full(relative));
        return stat.isSymbolicLink() ? "link" : stat.isDirectory() ? "folder" : "other";
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return "absent";
        throw error;
      }
    },
    async makeFolder(relative) {
      await fs.mkdir(full(relative));
    },
    async remove(relative, what) {
      if (what === "file") await retryTransientRemove(() => fs.unlink(full(relative)));
      else if (what === "folder") await retryTransientRemove(() => fs.rmdir(full(relative)), folderExtraRetryCodes);
      else await fs.rm(full(relative), { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    }
  };
}

// Windows's rules for a name, as Git for Windows applies them (`core.protectNTFS`): no separator, drive mark or
// character the file system forbids, no trailing dot or space, and no device name.
// eslint-disable-next-line no-control-regex -- the control characters are what Windows forbids in a name
const WINDOWS_FORBIDDEN = /[\\:<>"|?*\u0000-\u001f]|[. ]$|^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\..*)?$/iu;

/**
 * Classifies a filesystem error raised while creating an entry on disk as a disk-refused name failure, or `undefined`
 * when it is a real operational error (such as a missing parent folder or `EACCES`). On Windows, NTFS rejects path
 * components over 255 UTF-16 code units with Win32 `ERROR_INVALID_NAME`, which libuv translates to `ENOENT`: when the
 * parent directory actually exists on disk, that `ENOENT` means the disk refused the entry's name (`ENAMETOOLONG` when
 * the segment exceeds 255 characters), never that a parent folder vanished.
 */
async function diskNameFailureCode(
  code: string | undefined,
  segment: string,
  platform: NodeJS.Platform,
  parentExists: () => Promise<boolean>
): Promise<string | undefined> {
  if (code === undefined) return undefined;
  if (NAME_FAILURES.has(code)) return code;
  if (code === "ENOENT" && (process.platform === "win32" || platform === "win32")) {
    if (await parentExists().catch(() => false)) {
      return segment.length > 255 ? "ENAMETOOLONG" : code;
    }
  }
  return undefined;
}

/**
 * Prepares the place of one entry on the disk, asking the disk at each step: every folder above it, one level at a
 * time, must be a folder (made where absent) and never a link or a file, and nothing may stand where the entry goes.
 * Whether two names are one is the disk's own rule, case, Unicode normalization and short names included, never a
 * rule of this module's.
 *
 * @returns Why the entry cannot be written, or undefined where it can.
 */
export async function placeEntry(
  parts: readonly string[],
  disk: TreeDisk,
  folders: Set<string> = new Set(),
  platform: NodeJS.Platform = process.platform
): Promise<string | undefined> {
  let failingDepth = 0;
  try {
    for (let depth = 1; depth < parts.length; depth += 1) {
      failingDepth = depth;
      const folder = parts.slice(0, depth).join("/");
      // A folder this writer made or found is one still: it never replaces one, and nothing else writes in the tree meanwhile.
      if (folders.has(folder)) continue;
      const standing = await disk.entry(folder);
      if (standing === "absent") {
        await disk.makeFolder(folder);
      } else if (standing !== "folder") {
        return `it lies beneath ${folder}, which is ${standing === "link" ? "a symbolic link" : "a file"} on this disk, and nothing is written through it`;
      }
      folders.add(folder);
    }
    failingDepth = parts.length;
    const standing = await disk.entry(parts.join("/"));
    if (standing !== "absent") {
      return "another entry already stands at its name on this disk, which takes the two names for one";
    }
    return undefined;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    const segment = parts[Math.max(0, failingDepth - 1)] ?? "";
    const parent = failingDepth <= 1 ? "" : parts.slice(0, failingDepth - 1).join("/");
    const nameCode = await diskNameFailureCode(code, segment, platform, async () => (parent === "" ? true : (await disk.entry(parent)) === "folder"));
    if (nameCode !== undefined) return `this disk cannot hold its name (${nameCode})`;
    throw error;
  }
}

/** One entry of a tree as the writer meets it, in the tree's order. */
interface TreeEntry {
  mode: string;
  id: string;
  relative: string;
  parts: string[];
  /** Written as an empty file: its name stands, and no reader reads its content (`WorkingTreeOptions.contentless`). */
  empty?: true;
  /** What the disk said of the file just after the writer left the tree, by which a later walk tells it was not touched. */
  stamp?: FileStamp;
}

/**
 * A file as `lstat` describes it: its size, its modification and change times, its mode and its identity on the disk.
 *
 * @remarks
 * What a stamp cannot see: a rewrite at the same size, in place, within one tick of the disk's clock, which leaves every
 * field as it was. A tick is coarse on Linux before 6.13 (a few milliseconds, the kernel's timer), on FAT and exFAT (two
 * seconds for the modification time, and no change time), on NTFS within one tick of the system's clock, and on a network
 * share that caches a file's attributes; this machine's (Linux 6.18) is fine, and the independent review of 2026-11-20
 * saw none of 2,000 immediate same-size rewrites go unseen. The trust rests on this: nothing in the product writes a
 * kept file, a file outside the docs root, between the writer leaving the tree and the walk (the generator writes only
 * under the docs root; `history-tree-forward.test.ts` holds that, over every sample workspace, no file outside the docs
 * root has another stamp after the generator ran). The stamps catch what something else does there, a person's
 * scanner say, where the disk's clock lets them.
 */
export interface FileStamp {
  size: number;
  mtimeMs: number;
  /**
   * The change time, which a program cannot set through the ordinary calls that set the modification time (`utimes`):
   * it catches a rewrite whose modification time was put back. On Windows a program can set it too (its ChangeTime,
   * through `SetFileInformationByHandle`), so there it catches only a rewrite that did not.
   */
  ctimeMs: number;
  mode: number;
  ino: number;
}

function stampOf(stat: { size: number; mtimeMs: number; ctimeMs: number; mode: number; ino: number }): FileStamp {
  return { size: stat.size, mtimeMs: stat.mtimeMs, ctimeMs: stat.ctimeMs, mode: stat.mode, ino: stat.ino };
}

/** Whether two stamps describe the same file as it stood: every field the same. */
export function sameStamp(a: FileStamp, b: FileStamp): boolean {
  return a.size === b.size && a.mtimeMs === b.mtimeMs && a.ctimeMs === b.ctimeMs && a.mode === b.mode && a.ino === b.ino;
}

/**
 * The written entries, each file stamped as the disk now describes it ({@link FileStamp}). The `lstat`s here and in
 * {@link holdsOnly} are synchronous: nothing else waits on the process meanwhile, and awaited one at a time they cost
 * about 780 ms for this repository's 8,000 files at its head, where synchronous ones cost a small part of that.
 */
function stamped(directory: string, written: ReadonlyMap<string, TreeEntry>): Map<string, TreeEntry> {
  const result = new Map<string, TreeEntry>();
  for (const [file, entry] of written) {
    result.set(file, entry.mode === SUBMODULE_MODE ? entry : { ...entry, stamp: stampOf(lstatSync(path.join(directory, ...entry.parts))) });
  }
  return result;
}

/** How many symbolic links one is followed through before it is taken for a cycle. */
const LINK_HOPS = 8;

/** Where a symbolic link of a commit's tree leads, read through the tree's own listing and never through the disk. */
export type LinkEnd = { file: { mode: string; id: string } } | { reason: string };

/**
 * Follows a symbolic link of a commit's tree to what it names, through the commit's own listing and as the disk would:
 * one part of the path at a time, a link met on the way followed before the next part, so that a `..` after a link
 * climbs from where the link leads (`l -> a/b/../z.txt` with `a/b -> ../x/y` reads `x/z.txt`). Up to {@link LINK_HOPS}
 * links are followed. A link that reaches a regular file of the tree gives that file's mode and blob; any other gives
 * the reason it is not followed.
 *
 * @param link - The link's repository-relative path.
 * @param listing - Every entry of the commit's tree by its path: its mode and object id.
 * @param targets - Each link's target as its blob holds it, by the link's path.
 */
export function followLink(link: string, listing: ReadonlyMap<string, { mode: string; id: string }>, targets: ReadonlyMap<string, string>): LinkEnd {
  const folders = foldersOf(listing);
  // The parts resolved so far, from the tree's root, and the parts still to take.
  const resolved: string[] = [];
  let remaining = link.split("/");
  let hops = 0;
  while (remaining.length > 0) {
    const part = remaining.shift()!;
    if (part === "" || part === ".") continue;
    if (part === "..") {
      if (resolved.length === 0) return { reason: OUT_OF_TREE };
      resolved.pop();
      continue;
    }
    resolved.push(part);
    const here = resolved.join("/");
    const entry = listing.get(here);
    if (entry?.mode === LINK_MODE) {
      if (hops === LINK_HOPS) return { reason: `it is a symbolic link in a chain that does not end within ${LINK_HOPS} links, a cycle or longer` };
      hops += 1;
      const target = targets.get(here) ?? "";
      if (target === "" || target.includes("\0")) return { reason: NOTHING };
      if (target.startsWith("/") || /^[A-Za-z]:/u.test(target)) return { reason: OUT_OF_TREE };
      // The link's own part gives way to its target, read from the folder the link stands in.
      resolved.pop();
      remaining = [...target.split("/"), ...remaining];
      continue;
    }
    // A file or a submodule with more of the path after it: the path leads nowhere.
    if (entry !== undefined && remaining.some((rest) => rest !== "" && rest !== ".")) return { reason: NOTHING };
  }
  const at = resolved.join("/");
  const entry = listing.get(at);
  if (entry !== undefined && (entry.mode === FILE_MODE || entry.mode === EXECUTABLE_MODE)) return { file: entry };
  if (entry?.mode === SUBMODULE_MODE || folders.has(at) || at === "") return { reason: TO_FOLDER };
  return { reason: NOTHING };
}

const OUT_OF_TREE = "it is a symbolic link out of the tree, which the history does not follow";
const NOTHING = "it is a symbolic link to nothing the commit holds";
const TO_FOLDER =
  "it is a symbolic link to a folder, which the history does not follow: what is read through it reads as gone, an import through it is not resolved, and the check at the head of such a history fails";

const folderCache = new WeakMap<ReadonlyMap<string, unknown>, Set<string>>();

/** Every folder a listing's entries lie in, by its path, made once a listing. */
function foldersOf(listing: ReadonlyMap<string, unknown>): Set<string> {
  let folders = folderCache.get(listing);
  if (folders === undefined) {
    folders = new Set<string>();
    for (const entry of listing.keys()) {
      const parts = entry.split("/");
      for (let depth = 1; depth < parts.length; depth += 1) folders.add(parts.slice(0, depth).join("/"));
    }
    folderCache.set(listing, folders);
  }
  return folders;
}

/** The blobs of the given ids, whole, by id: for the targets of symbolic links, which are short. */
async function readSmallBlobs(store: string, ids: readonly string[], workspaceRoot?: string): Promise<Map<string, Buffer>> {
  const found = new Map<string, Buffer>();
  if (ids.length === 0) return found;
  const reader = spawnHistoryGit(["cat-file", "--batch"], { cwd: store, workspaceRoot: shieldedRootFor(store, workspaceRoot), env: storeEnvironment(store) });
  const chunks: Buffer[] = [];
  let errors = "";
  reader.stdout.on("data", (chunk: Buffer) => chunks.push(chunk));
  reader.stderr.setEncoding("utf8");
  reader.stderr.on("data", (text: string) => {
    errors += text;
  });
  reader.stdin.on("error", () => undefined);
  const code = await new Promise<number | null>((resolve, reject) => {
    reader.on("error", reject);
    reader.on("close", resolve);
    reader.stdin.end(ids.map((id) => `${id}\n`).join(""));
  });
  if (code !== 0) throw new Error(`git cat-file failed reading the targets of symbolic links (exit ${code}): ${errors.trim() || "no word"}`);
  const all = Buffer.concat(chunks);
  let at = 0;
  for (const id of ids) {
    const lineEnd = all.indexOf(0x0a, at);
    const [answered, type, size] = all.subarray(at, lineEnd).toString("utf8").split(" ");
    if (answered !== id || type !== "blob") throw new Error(`git cat-file answered ${answered} ${type} where the blob ${id} was asked for`);
    found.set(id, all.subarray(lineEnd + 1, lineEnd + 1 + Number(size)));
    at = lineEnd + 1 + Number(size) + 1;
  }
  return found;
}

/**
 * Writes every entry of a change's tree under `directory` as the repository stores it: a file's blob bytes, executable
 * where its mode says so, streamed to disk as git gives them; an empty folder where another repository's commit
 * stands, as a checkout leaves a submodule it has not initialized; an empty file where the caller asks for its name
 * without its content (`contentless`); and, for a symbolic link that leads through the commit's own listing to a file
 * of the tree ({@link followLink}), a copy of that file, so that no link is ever on the disk and a reader finds at the
 * link's path what it finds in a checkout.
 *
 * Nothing is ever written outside `directory`, and no entry stops the tree. An entry is left out, and returned with the
 * reason, when it is a symbolic link out of the tree, to a folder or to nothing, in a chain that does not end, or at
 * or above the docs root the caller names (until 2026-11-19 links were written as links, and a link at the
 * docs root carried the generator's writes and pruning outside the scratch folder; for one day after, no link was
 * written at all, and the files and documents links stood for dropped out of the history); when its path would leave
 * the directory or name a `.git`; when the platform cannot hold its name; when the disk, asked once for each folder
 * ({@link placeEntry}), has a file where one of its folders goes, or already holds something at its name, as a disk
 * that takes `A` and `a`, or `s` and `ſ`, for one name may; or when the disk cannot hold its name. Of two entries that
 * clash, the first in the tree's order is written.
 *
 * @param disk - The disk, asked; the real one under `directory` unless a test stands one in.
 * @returns The entries not written, in the tree's order.
 */
export async function writeStoredTree(
  store: string,
  change: string,
  directory: string,
  options?: WorkingTreeOptions & { platform?: NodeJS.Platform; disk?: TreeDisk; workspaceRoot?: string }
): Promise<UnwrittenEntry[]> {
  return (await writeTreeAnew(store, change, directory, options)).unwritten;
}

/** What the writer left on the disk of a change's tree: every entry it wrote, by its repository-relative path. */
export type WrittenEntries = ReadonlyMap<string, Readonly<TreeEntry>>;

/** A tree as the writer left it: the entries left out, in the tree's order, and those written. */
export interface WrittenTree {
  unwritten: UnwrittenEntry[];
  written: WrittenEntries;
}

/** {@link writeStoredTree}, with what it wrote, which {@link bringTreeForward} starts from. */
export async function writeTreeAnew(
  store: string,
  change: string,
  directory: string,
  options?: WorkingTreeOptions & { platform?: NodeJS.Platform; disk?: TreeDisk; workspaceRoot?: string }
): Promise<WrittenTree> {
  const platform = options?.platform ?? process.platform;
  const { unwritten, written } = await writePlan(store, change, directory, await planTree(store, change, options), options?.disk ?? realDisk(directory), new Set(), platform, options?.workspaceRoot);
  return { unwritten, written: stamped(directory, written) };
}

/** A change's tree as the writer means to write it: the entries it writes, in the tree's order, and those its listing refuses, with why. */
interface TreePlan {
  entries: TreeEntry[];
  refused: UnwrittenEntry[];
  /** Each path's place in the tree's order, by which the entries left out are listed. */
  position: Map<string, number>;
}

/**
 * The entries of a change's tree the writer writes, and those it refuses by the listing alone: every rule of {@link
 * writeStoredTree} that does not ask the disk.
 */
async function planTree(store: string, change: string, options?: WorkingTreeOptions & { platform?: NodeJS.Platform; workspaceRoot?: string }): Promise<TreePlan> {
  const platform = options?.platform ?? process.platform;
  const contentless = options?.contentless ?? ((): boolean => false);
  const docsRoot = options?.docsRoot;
  const listing = await atStore(store, ["ls-tree", "-r", "-z", "--full-tree", change], undefined, options?.workspaceRoot);
  const refused: UnwrittenEntry[] = [];
  const entries: TreeEntry[] = [];
  const named = new Set<string>();
  const position = new Map<string, number>();
  const listed: Array<{ mode: string; id: string; relative: string }> = [];
  for (const line of listing.split("\0")) {
    if (line === "") continue;
    // Each entry is `<mode> <type> <id>\t<path>`.
    const tab = line.indexOf("\t");
    const [mode, , id] = line.slice(0, tab).split(" ");
    listed.push({ mode, id, relative: line.slice(tab + 1) });
  }
  // The commit's own listing, which a link is followed through, never the disk.
  const byPath = new Map(listed.map(({ mode, id, relative }) => [relative, { mode, id }]));
  const links = listed.filter((entry) => entry.mode === LINK_MODE);
  const linkBlobs = await readSmallBlobs(store, [...new Set(links.map((entry) => entry.id))], options?.workspaceRoot);
  const targets = new Map(links.map((entry) => [entry.relative, linkBlobs.get(entry.id)?.toString("utf8") ?? ""]));
  // A copy at the docs root or above it would stand where the generator needs a folder; beneath it a copy is a plain file.
  const atOrAboveDocsRoot = (relative: string): boolean => docsRoot !== undefined && (relative === docsRoot || docsRoot.startsWith(`${relative}/`));
  for (const { mode, id, relative } of listed) {
    if (!position.has(relative)) position.set(relative, position.size);
    const parts = relative.split("/");
    if (parts.some((part) => part === "" || part === "." || part === ".." || part.toLowerCase() === ".git")) {
      refused.push({ path: relative, reason: "its path would leave the tree or name a .git, which git refuses to check out" });
    } else if (platform === "win32" && parts.some((part) => WINDOWS_FORBIDDEN.test(part))) {
      refused.push({ path: relative, reason: "its name cannot be written on Windows, where git refuses to check it out" });
    } else if (mode !== FILE_MODE && mode !== EXECUTABLE_MODE && mode !== SUBMODULE_MODE && mode !== LINK_MODE) {
      refused.push({ path: relative, reason: `its mode ${mode} is one no checkout writes` });
    } else if (relative.includes("�")) {
      // Git's listing is read as UTF-8, so a name that is not would be written under another name than its own.
      refused.push({ path: relative, reason: "its name is not valid UTF-8, so it cannot be written under its own name" });
    } else if (named.has(relative)) {
      refused.push({ path: relative, reason: "the tree names it twice" });
    } else if (mode === LINK_MODE && atOrAboveDocsRoot(relative)) {
      refused.push({ path: relative, reason: "it is a symbolic link at or above the docs root, where the generator needs a folder, which the history does not follow" });
    } else if (mode === LINK_MODE) {
      // A link to a file of the tree is written as a copy of that file, so that a reader finds there what it finds in
      // a checkout and nothing is ever written or read through a link; any other is named.
      const end = followLink(relative, byPath, targets);
      if ("reason" in end) {
        refused.push({ path: relative, reason: end.reason });
      } else {
        named.add(relative);
        entries.push({ mode: end.file.mode, id: end.file.id, relative, parts, ...(contentless(relative) ? { empty: true as const } : {}) });
      }
    } else {
      named.add(relative);
      entries.push({ mode, id, relative, parts, ...(mode !== SUBMODULE_MODE && contentless(relative) ? { empty: true as const } : {}) });
    }
  }
  return { entries, refused, position };
}

/**
 * Writes a plan's entries under `directory`, asking the disk before each ({@link placeEntry}), and returns every entry
 * left out, the listing's and the disk's, in the tree's order, and every entry written.
 *
 * @param folders - The folders the writer may take as standing without asking the disk: none for a tree written anew.
 */
async function writePlan(
  store: string,
  change: string,
  directory: string,
  plan: TreePlan,
  disk: TreeDisk,
  folders: Set<string>,
  platform: NodeJS.Platform,
  workspaceRoot?: string
): Promise<{ unwritten: UnwrittenEntry[]; written: Map<string, TreeEntry> }> {
  const unwritten: UnwrittenEntry[] = [...plan.refused];
  const left = new Set<string>();
  const leaveOut = (entry: TreeEntry, reason: string): void => {
    unwritten.push({ path: entry.relative, reason });
    left.add(entry.relative);
  };
  // An entry that becomes no folder or file of its own: one refused, or a submodule's empty folder.
  const place = async (entry: TreeEntry): Promise<boolean> => {
    const reason = await placeEntry(entry.parts, disk, folders, platform);
    if (reason !== undefined) {
      leaveOut(entry, reason);
      return false;
    }
    if (entry.mode === SUBMODULE_MODE) {
      try {
        await disk.makeFolder(entry.relative);
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        const parent = entry.parts.length <= 1 ? "" : entry.parts.slice(0, -1).join("/");
        const nameCode = await diskNameFailureCode(code, entry.parts.at(-1) ?? "", platform, async () => (parent === "" ? true : (await disk.entry(parent)) === "folder"));
        if (nameCode === undefined) throw error;
        leaveOut(entry, `this disk cannot hold its name (${nameCode})`);
      }
      return false;
    }
    return true;
  };
  await writeBlobs(store, change, directory, plan.entries, place, (entry, code) => leaveOut(entry, `this disk cannot hold its name (${code})`), platform, workspaceRoot);
  const written = new Map(plan.entries.filter((entry) => !left.has(entry.relative)).map((entry) => [entry.relative, entry]));
  // In the tree's order, whether an entry was refused by its name or by the disk.
  return { unwritten: unwritten.sort((a, b) => (plan.position.get(a.path) ?? 0) - (plan.position.get(b.path) ?? 0)), written };
}

/**
 * Brings a tree the writer wrote for one change to another change in place, so that it holds what {@link
 * writeStoredTree} writes for that change into an empty folder: file for file, byte for byte, mode for mode, and
 * nothing else. The two changes' plans are compared, not git's word between the commits, so that the tree's own rules
 * stay their single source and a link whose target changed, or a file written empty, is seen as the entry it writes.
 * Every entry the old tree holds otherwise than the new change's plan writes it (another blob, mode or emptiness, or
 * not at all) is removed, and so is every folder no entry of the new change lies in, the deepest first; the docs root,
 * where the generator wrote and pruned, is removed whole; then every entry the plan writes and the old tree does not
 * hold so is written, in the tree's order, the disk asked before each as for a tree written anew.
 *
 * @remarks
 * A tree written anew settles a clash of two names the disk takes for one by the tree's order, the first written; a
 * tree brought forward could settle it otherwise, since the name standing may be the later one. So wherever the disk
 * refuses an entry the listing did not, or a folder that should be empty is not, or something the old tree held is
 * not there, the tree is not brought forward and the caller writes it anew: a tree brought forward never holds an
 * entry the disk refused. The generator writes only under the docs root (the record of 2026-11-20,
 * `Probes/history-rebuild-fast`, and `history-tree-forward.test.ts`, which holds a tree brought forward to the tree
 * written anew with the generator run between).
 *
 * @param previous - What the writer wrote of the old change, as this function or {@link writeTreeAnew} returned it.
 * On Windows a tree holding a name with `~` and a digit is not brought forward (since 2026-11-20, finding 6 of that
 * day's independent review; reasoned from how NTFS gives short names, and not run on Windows). A disk that makes 8.3
 * short names gives `ABCDEF~1.TXT` to whichever long name of that stem it meets first, so which long name holds it, and
 * whether an entry literally named `ABCDEF~1.TXT` is refused as the same name, depends on the order the names were
 * made. A tree written anew makes them in the tree's order; a tree brought forward made its kept names for an earlier
 * change, so the disk could refuse there what it accepts anew, or the reverse, and the two trees differ. Its limits,
 * recorded and not mended: it keys on the platform of the process, not on the disk, so a process on Linux writing its
 * tree onto an NTFS volume that makes short names is not covered; and a short name spelled inside a source file (an
 * import of `ABCDEF~1.TS`, say) is outside it, since it looks only at the tree's names.
 *
 * @returns The new change's tree as written, or why it was not brought forward (`writtenAnew`), the folder then in no
 *   state to be read.
 */
export async function bringTreeForward(
  store: string,
  change: string,
  directory: string,
  previous: WrittenEntries,
  options?: WorkingTreeOptions & { platform?: NodeJS.Platform; disk?: TreeDisk; workspaceRoot?: string }
): Promise<WrittenTree | { writtenAnew: string }> {
  const docsRoot = options?.docsRoot;
  // Without a docs root inside the tree, nothing says where the generator wrote.
  if (docsRoot === undefined) return { writtenAnew: NO_DOCS_ROOT };
  const within = (file: string): boolean => file === docsRoot || file.startsWith(`${docsRoot}/`);
  const plan = await planTree(store, change, options);
  if ((options?.platform ?? process.platform) === "win32" && [...previous.keys(), ...plan.entries.map((entry) => entry.relative)].some((file) => SHORT_NAME_LIKE.test(file))) {
    return { writtenAnew: SHORT_NAMES };
  }
  const next = new Map(plan.entries.map((entry) => [entry.relative, entry]));
  const kept = new Map<string, TreeEntry>();
  const gone: Array<Readonly<TreeEntry>> = [];
  for (const [file, entry] of previous) {
    if (within(file)) continue;
    const wanted = next.get(file);
    // The old stamp goes with the kept entry, so that the walk after can tell the file was not touched meanwhile.
    if (wanted !== undefined && wanted.mode === entry.mode && wanted.id === entry.id && wanted.empty === entry.empty) kept.set(file, { ...wanted, ...(entry.stamp ? { stamp: entry.stamp } : {}) });
    else gone.push(entry);
  }
  const disk = options?.disk ?? realDisk(directory);
  try {
    await disk.remove(docsRoot, "whole");
    for (const entry of gone) await disk.remove(entry.relative, entry.mode === SUBMODULE_MODE ? "folder" : "file");
    // Every folder the old tree made that no entry of the new one lies in goes, the deepest first; one not empty means
    // the tree holds what its writer did not write.
    const needed = foldersOf(next);
    const standing = [...foldersOf(previous)].filter((folder) => !needed.has(folder) && !within(folder));
    for (const folder of standing.sort((a, b) => b.split("/").length - a.split("/").length)) await disk.remove(folder, "folder");
    // The folders above the docs root the generator made, where the change holds none, the deepest first; one the old
    // tree made is gone already.
    const above = docsRoot.split("/").slice(0, -1).map((_part, depth, parts) => parts.slice(0, depth + 1).join("/"));
    for (const folder of above.reverse().filter((folder) => !needed.has(folder))) {
      await disk.remove(folder, "folder").catch((error: NodeJS.ErrnoException) => {
        if (error.code !== "ENOENT") throw error;
      });
    }
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== undefined && GIVE_UP.has(code)) return { writtenAnew: refusal(code) };
    throw error;
  }
  // The folders that stand: every folder a kept entry lies in, outside the docs root.
  const folders = new Set([...foldersOf(kept)].filter((folder) => !within(folder)));
  const toWrite = plan.entries.filter((entry) => !kept.has(entry.relative));
  const platform = options?.platform ?? process.platform;
  let tree: Awaited<ReturnType<typeof writePlan>>;
  try {
    tree = await writePlan(store, change, directory, { entries: toWrite, refused: plan.refused, position: plan.position }, disk, folders, platform, options?.workspaceRoot);
  } catch (error) {
    // A folder taken as standing that is not (a disk that took the docs root and a kept folder for one name removed
    // both), or a file Windows will not yet let be made again: the tree is written anew.
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== undefined && GIVE_UP.has(code)) return { writtenAnew: refusal(code) };
    throw error;
  }
  const { unwritten, written } = tree;
  // An entry the disk refused: a tree written anew settles it by the tree's order.
  const refusedByDisk = unwritten.find((entry) => !plan.refused.includes(entry));
  if (refusedByDisk !== undefined) return { writtenAnew: `the disk left out an entry the listing did not, which a tree written anew settles by the tree's order: ${refusedByDisk.reason}` };
  for (const [file, entry] of kept) written.set(file, entry);
  // A name no writer of the tree made, a leftover outside the docs root say, or a kept file rewritten, re-moded or
  // replaced in place, would enter the next summary unseen.
  const checked = await holdsOnly(directory, written);
  if (!(checked instanceof Map)) return checked;
  return { unwritten, written: checked };
}

/** Why a tree is written anew where no tree stood before it: a worker's first change. */
const NO_EARLIER_TREE = "no earlier tree stood to bring forward";
const NO_DOCS_ROOT = "no docs root inside the tree says where the generator wrote";
const SHORT_NAMES = "a name holds ~ and a digit, which on Windows a short name may take or not by the order the names were made";
/** A name a disk that makes 8.3 short names could have given another entry: `~` followed by a digit. */
const SHORT_NAME_LIKE = /~\d/u;

/** Why bringing a tree forward gave up on a failure of the disk's ({@link GIVE_UP}). */
function refusal(code: string): string {
  if (code === "ENOENT") return "something its writer wrote was gone";
  if (code === "ENOTEMPTY") return "a folder to be removed held what its writer did not write";
  return `the disk refused to put it right in place (${code})`;
}

/**
 * Whether the tree under `directory` is exactly what its writer left: by name, a file for each entry written but a
 * submodule, a folder for each submodule and for each folder an entry lies in, and nothing else; and each file that
 * carries a stamp ({@link FileStamp}) as the disk described it then, so that a file kept from an earlier change and
 * rewritten, re-moded or replaced since is seen. One walk of the folders and an `lstat` of each file, never a file's
 * bytes. Since the review of 2026-11-20; before, names only.
 *
 * @returns The entries, every file stamped as it stands, or why the tree is not as written.
 */
async function holdsOnly(directory: string, written: WrittenEntries): Promise<Map<string, TreeEntry> | { writtenAnew: string }> {
  const folders = new Set(foldersOf(written));
  let files = 0;
  for (const entry of written.values()) {
    if (entry.mode === SUBMODULE_MODE) folders.add(entry.relative);
    else files += 1;
  }
  const checked = new Map<string, TreeEntry>();
  let foundFiles = 0;
  let foundFolders = 0;
  for (const found of await fs.readdir(directory, { recursive: true, withFileTypes: true })) {
    const relative = path.relative(directory, path.join(found.parentPath, found.name)).split(path.sep).join("/");
    if (found.isDirectory()) {
      if (!folders.has(relative)) return { writtenAnew: STRAY };
      foundFolders += 1;
      const entry = written.get(relative);
      if (entry !== undefined) checked.set(relative, entry);
    } else if (found.isFile()) {
      const entry = written.get(relative);
      if (entry === undefined || entry.mode === SUBMODULE_MODE) return { writtenAnew: STRAY };
      const stamp = stampOf(lstatSync(path.join(found.parentPath, found.name)));
      if (entry.stamp !== undefined && !sameStamp(entry.stamp, stamp)) return { writtenAnew: "a file kept from the last change was changed on the disk since it was written" };
      checked.set(relative, { ...entry, stamp });
      foundFiles += 1;
    } else {
      return { writtenAnew: STRAY };
    }
  }
  // Every name found is one written, so with the counts equal every one written was found, a submodule as its folder.
  return foundFiles === files && foundFolders === folders.size ? checked : { writtenAnew: "a file or folder its writer wrote was gone" };
}

const STRAY = "the tree held a name its writer did not write";

/**
 * The failures in bringing a tree forward that mean the tree is not as its writer left it, or the disk will not let it
 * be put right in place (Windows refuses to remove what another process holds open): the tree is written anew.
 */
const GIVE_UP = new Set(["ENOENT", "ENOTEMPTY", "EEXIST", "ENOTDIR", "EISDIR", "EPERM", "EBUSY", "EACCES"]);

/**
 * Writes the entries in the tree's order, asking `place` before each whether and where it may go, and `git cat-file
 * --batch` for each blob, a file's bytes streamed to disk chunk by chunk so that no blob is held whole; a blob whose
 * entry was refused is read and passed over. Every failure, the reader's, its pipes' or a write's, ends the reader and
 * rejects once, with the first failure.
 */
async function writeBlobs(
  store: string,
  change: string,
  directory: string,
  entries: readonly TreeEntry[],
  place: (entry: TreeEntry) => Promise<boolean>,
  cannotHold: (entry: TreeEntry, code: string) => void,
  platform: NodeJS.Platform,
  workspaceRoot?: string
): Promise<void> {
  const blobs = entries.filter((entry) => entry.mode !== SUBMODULE_MODE && entry.empty !== true);
  const open = async (entry: TreeEntry): Promise<fs.FileHandle | undefined> => {
    const target = path.join(directory, ...entry.parts);
    try {
      // `wx` makes the file or fails where anything stands, so nothing is written over another entry.
      return await fs.open(target, "wx", entry.mode === EXECUTABLE_MODE ? 0o777 : 0o666);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      const nameCode = await diskNameFailureCode(code, entry.parts.at(-1) ?? "", platform, async () => (await fs.lstat(path.dirname(target))).isDirectory());
      if (nameCode === undefined) throw error;
      cannotHold(entry, nameCode);
      return undefined;
    }
  };
  let placed = 0;
  // Submodules and empty files stand between blobs in the tree's order; each is placed when the blobs before it are
  // written, and an empty file made there without its blob being asked for.
  const placeUpTo = async (entry: TreeEntry | undefined): Promise<void> => {
    const until = entry === undefined ? entries.length : entries.indexOf(entry, placed);
    for (; placed < until; placed += 1) {
      const between = entries[placed];
      if (between.mode === SUBMODULE_MODE) await place(between);
      else if (between.empty === true && (await place(between))) await (await open(between))?.close();
    }
    if (entry !== undefined) placed = until + 1;
  };
  if (blobs.length === 0) {
    await placeUpTo(undefined);
    return;
  }
  const reader = spawnHistoryGit(["cat-file", "--batch"], { cwd: store, workspaceRoot: shieldedRootFor(store, workspaceRoot), env: storeEnvironment(store) });
  let errors = "";
  let pipeFailure: Error | undefined;
  reader.stderr.setEncoding("utf8");
  reader.stderr.on("data", (text: string) => {
    errors += text;
  });
  // A request still being written when the reader ends fails with EPIPE; it is the reader's end that is reported.
  reader.stdin.on("error", (error: Error) => {
    pipeFailure ??= error;
  });
  const exited = new Promise<number | null>((resolve, reject) => {
    reader.on("error", reject);
    reader.on("close", resolve);
  });
  // Settled at once, so that a reader ending while a write is awaited is never an unhandled rejection.
  const ended = exited.then(
    (code) => ({ code, error: undefined as Error | undefined }),
    (error: Error) => ({ code: null, error })
  );
  // Node writes the request as the pipe drains while the answer is read below, so neither side waits on the other.
  reader.stdin.end(blobs.map((blob) => `${blob.id}\n`).join(""));
  // Each object comes back as `<id> <type> <size>\n`, its bytes and a line break, in the order asked.
  let next = 0;
  let header = Buffer.alloc(0);
  // The object being read: its entry, the bytes still to come, and where they go, if anywhere.
  let body: { entry: TreeEntry; remaining: number; handle?: fs.FileHandle } | undefined;
  // The line break that follows an object's bytes, still to be passed over.
  let separator = false;
  const finish = async (): Promise<void> => {
    if (body === undefined) return;
    const { handle } = body;
    body = undefined;
    if (handle !== undefined) await handle.close();
    next += 1;
    separator = true;
  };
  try {
    for await (const chunk of reader.stdout as AsyncIterable<Buffer>) {
      let at = 0;
      while (at < chunk.length) {
        if (separator) {
          at += 1;
          separator = false;
          continue;
        }
        if (body !== undefined) {
          const piece = chunk.subarray(at, at + body.remaining);
          if (body.handle !== undefined) await body.handle.write(piece);
          body.remaining -= piece.length;
          at += piece.length;
          if (body.remaining === 0) await finish();
          continue;
        }
        const lineEnd = chunk.indexOf(0x0a, at);
        if (lineEnd < 0) {
          header = Buffer.concat([header, chunk.subarray(at)]);
          break;
        }
        const line = Buffer.concat([header, chunk.subarray(at, lineEnd)]).toString("utf8");
        header = Buffer.alloc(0);
        at = lineEnd + 1;
        const [id, type, size] = line.split(" ");
        const entry = blobs.at(next);
        if (entry === undefined || id !== entry.id || type !== "blob") {
          throw new Error(`git cat-file answered ${JSON.stringify(line)} where the blob ${entry?.id ?? "(none)"} of ${change} was asked for`);
        }
        await placeUpTo(entry);
        const wanted = await place(entry);
        body = { entry, remaining: Number(size), ...(wanted ? { handle: await open(entry) } : {}) };
        if (body.remaining === 0) await finish();
      }
    }
    await placeUpTo(undefined);
  } catch (error) {
    await body?.handle?.close().catch(() => undefined);
    await stopChildReader(reader, ended);
    throw error;
  }
  const { code, error } = await ended;
  if (error !== undefined) throw error;
  if (code !== 0) {
    throw new Error(`git cat-file failed for ${change} (exit ${code}): ${errors.trim() || pipeFailure?.message || "no word"}`);
  }
  if (next !== blobs.length) {
    throw new Error(`git cat-file gave ${next} of the ${blobs.length} blobs of ${change}`);
  }
}

/**
 * Stops a spawned reader child process on early error and waits for it to finish.
 *
 * Destroys all three stdio pipes first so a wrapped reader (such as Git for Windows'
 * `cmd\git.exe` -> `mingw64\bin\git.exe` running `git cat-file --batch`) sees EOF / broken pipe,
 * exits cleanly on its own, and lets its parent wrapper wait for it to release `cwd` (`.git`)
 * before `ended` resolves. Only if the process does not exit within `graceMs` does it fall back
 * to `reader.kill()`, and because all stdio streams are already destroyed, Node's `close` event
 * still fires promptly even if an uncooperative grandchild inherited stdio.
 */
export async function stopChildReader(
  reader: ChildProcessWithoutNullStreams,
  ended: Promise<unknown>,
  graceMs = 2_000
): Promise<void> {
  if (reader.stdin.listenerCount("error") === 0) reader.stdin.on("error", () => undefined);
  if (reader.stdout.listenerCount("error") === 0) reader.stdout.on("error", () => undefined);
  if (reader.stderr.listenerCount("error") === 0) reader.stderr.on("error", () => undefined);
  reader.stdin.destroy();
  reader.stdout.destroy();
  reader.stderr.destroy();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const finished = await Promise.race([
      ended.then(() => true, () => true),
      new Promise<boolean>((resolve) => {
        timer = setTimeout(() => resolve(false), graceMs);
      })
    ]);
    if (!finished) {
      reader.kill();
      await ended.catch(() => undefined);
    }
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/** The changes of `git rev-list --format` with the mainline's format, oldest first as listed. */
export function parseMainline(output: string): MainlineChange[] {
  const changes: MainlineChange[] = [];
  // Each record follows the `commit <id>` line rev-list writes; it ends at the next line break.
  for (const chunk of output.split(RECORD).slice(1)) {
    const line = chunk.split("\n", 1)[0];
    const [id, parents, date, author, subject] = line.split(FIELD);
    changes.push({ id, parents: parents.split(" ").filter(Boolean), date, author, subject: subject ?? "" });
  }
  return changes;
}

/** The changes the tags of `git for-each-ref --format='%(objectname) %(*objectname)'` name: an annotated tag's peeled change, a light tag's own. */
export function parseTags(output: string): Set<string> {
  const changes = new Set<string>();
  for (const line of output.split("\n")) {
    const [object, peeled] = line.trim().split(" ");
    if (object) {
      changes.add(peeled || object);
    }
  }
  return changes;
}

/** The renames and content changes of `git diff-tree --name-status -z`. */
export function parseNameStatus(output: string): VersionChanges {
  const changes: VersionChanges = { renamed: [], modified: [] };
  const fields = output.split("\0");
  for (let index = 0; index < fields.length && fields[index] !== ""; ) {
    const status = fields[index];
    if (status.startsWith("R") || status.startsWith("C")) {
      if (status.startsWith("R")) {
        changes.renamed.push([fields[index + 1], fields[index + 2]]);
      }
      index += 3;
      continue;
    }
    if (status === "M" || status === "T") {
      changes.modified.push(fields[index + 1]);
    }
    index += 2;
  }
  return changes;
}
