/**
 * The one place the product starts the `git` program, so that a scanned folder can never make git start a program of
 * the folder's own choosing, reach a network, or write into the folder while it answers.
 *
 * @remarks
 * Live Documentation reads a folder as text and never builds or runs it. Git does not make that promise: a
 * repository's own files can name programs, and ordinary read-only questions run them. Each was reproduced on an
 * invented folder on 2026-12-16 before it was set aside here, and each is held by a test (`gitRunner.test.ts`):
 *
 * - `core.fsmonitor` in `.git/config` names a program git runs whenever a call reads the index, as `ls-files` and
 *   `status` do. Set to `false` for every call.
 * - `.git/hooks/post-index-change` runs when `status` rewrites the index it refreshed, and when `read-tree` writes an
 *   index of the history command's own. Every call is told to take no optional locks (so `status` rewrites nothing)
 *   and is pointed at an empty hooks folder (so no hook runs for an index that must be written).
 * - `filter.<name>.clean` or `.process` in `.git/config`, switched on by one `.gitattributes` line, runs when git
 *   compares a working file with what is committed. For a call that reads working files, every filter the
 *   repository's own configuration defines is blanked and made optional. A filter the person set up for themselves
 *   (their global or system configuration, as Git LFS installs it) is left alone: the folder did not name it.
 * - A nested repository recorded as a submodule is asked by a second git that reads the nested repository's own
 *   configuration. A call that reads working files leaves submodules unexamined, and is told so on the command itself:
 *   the setting of the same meaning (`diff.ignoreSubmodules`) is only a default, which one line of the folder's
 *   `.gitmodules` (`ignore = none`) undoes.
 * - A partial clone fetches a missing object from its remote, which can start the transport the repository names.
 *   Every call refuses to fetch, allows no transport, and never asks for credentials.
 *
 * The settings travel in the environment (`GIT_CONFIG_COUNT`, git's own form of `-c`), after any the caller or the
 * person already gave there, so that they also reach a git that git itself starts.
 *
 * For a call that reads working files this is a guard by enumeration: it covers the ways found, and three were found
 * after the first was thought to be the only one. So the scan asks no such question. Its git questions, those of
 * `--changed` among them since 2026-12-16 (`live-docs/gitUtils.ts`), read what git has stored and the names in the
 * folder, never a working file's contents. What still asks one is the history command's check at the head
 * (`git status`, `packages/generator/src/history/headCheck.ts`) and its reading of this tool's own checkout, which is
 * why the enumeration stays and why it is said aloud (`SECURITY.md`).
 *
 * A guard holds that no other module of the product starts git (`gitRunner.test.ts`, "every start of git").
 *
 * @module
 */
import { execFile, spawn, spawnSync, type ChildProcessWithoutNullStreams, type SpawnSyncReturns } from "node:child_process";
import os from "node:os";
import process from "node:process";

/**
 * What a call asks git to read. `objects`: the repository's stored objects, its index, its configuration and the names
 * in its folders, never the contents of a working file. `working-files`: anything that makes git compare a working
 * file with what is stored, as `status` does.
 */
export type GitReads = "objects" | "working-files";

/** How a call is made: where, with which extra variables, and what it reads when the command alone does not say. */
export interface GitCallOptions {
  cwd?: string;
  /** Variables set over the process's own for this call; the runner's own are set over both. */
  env?: Readonly<Record<string, string | undefined>>;
  /** The largest output accepted (Node's default is 1 MiB, which a listing of a large repository exceeds). */
  maxBuffer?: number;
  /** What the call reads; by default, read from the command ({@link gitReads}). */
  reads?: GitReads;
}

/** What every call sets in its environment: git stays local, asks nobody, and rewrites nothing it was not asked to. */
export const GIT_ENVIRONMENT: Readonly<Record<string, string>> = {
  // `status` refreshes the index and rewrites it when it can; rewriting it runs the repository's `post-index-change` hook.
  GIT_OPTIONAL_LOCKS: "0",
  // A partial clone's missing object fails the call rather than being fetched from the remote the repository names.
  GIT_NO_LAZY_FETCH: "1",
  // No transport at all, whatever the repository's configuration allows: the list names none that exists.
  GIT_ALLOW_PROTOCOL: "none",
  // Never a question at a terminal.
  GIT_TERMINAL_PROMPT: "0"
};

/** The settings every call sets aside, as `-c` would: the programs a repository can name for a read-only question. */
export function settingsSetAside(): ReadonlyArray<readonly [name: string, value: string]> {
  return [
    ["core.fsmonitor", "false"],
    // A folder that holds no hook: no file of the repository's `hooks` folder is ever started.
    ["core.hooksPath", os.devNull]
  ];
}

/** Git's options that stand before the command and take the next argument as their value. */
const OPTIONS_WITH_A_VALUE: ReadonlySet<string> = new Set(["-C", "-c", "--git-dir", "--work-tree", "--namespace", "--exec-path", "--super-prefix", "--config-env", "--attr-source"]);

/** The commands that never read a working file's contents, whatever the repository configures. */
const READS_OBJECTS_ONLY: ReadonlySet<string> = new Set(["rev-parse", "config", "ls-tree", "cat-file", "rev-list", "for-each-ref", "version"]);

/** Where the command stands among git's arguments, after the options that come before it; `-1` when there is none (`git --version`). */
function commandIndex(args: readonly string[]): number {
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (!arg.startsWith("-")) return index;
    if (OPTIONS_WITH_A_VALUE.has(arg)) index += 1;
  }
  return -1;
}

/**
 * What a call reads, by its command: a short list of commands known to read stored objects, the index, configuration
 * and folder listings only; every other command, a new one among them, is taken to read working files. `ls-files`
 * reads none unless asked which are modified; `read-tree` reads none unless asked to update the working tree.
 */
export function gitReads(args: readonly string[]): GitReads {
  const at = commandIndex(args);
  if (at < 0) return "objects";
  const command = args[at];
  const rest = args.slice(at + 1);
  if (READS_OBJECTS_ONLY.has(command)) return "objects";
  if (command === "ls-files") return rest.some((arg) => arg === "-m" || arg === "--modified") ? "working-files" : "objects";
  if (command === "read-tree") return rest.some((arg) => arg === "-u" || arg === "--reset" || arg === "-m") ? "working-files" : "objects";
  return "working-files";
}

/** The commands of git's diff family, which look into a nested repository's working files unless the command itself says not to. */
const EXAMINES_SUBMODULES: ReadonlySet<string> = new Set(["status", "diff", "diff-files", "diff-index"]);

/**
 * The arguments of one call. A call that reads working files with a command that would look into a nested repository
 * is told, on the command, to leave every submodule unexamined; an option the caller gives after it still wins.
 */
function callArguments(args: readonly string[], reads: GitReads): string[] {
  const at = commandIndex(args);
  if (reads === "objects" || at < 0 || !EXAMINES_SUBMODULES.has(args[at])) return [...args];
  return [...args.slice(0, at + 1), "--ignore-submodules=all", ...args.slice(at + 1)];
}

/** The settings as git's environment gives `-c`, written after any the environment already holds. */
function withSettings(env: NodeJS.ProcessEnv, settings: ReadonlyArray<readonly [string, string]>): NodeJS.ProcessEnv {
  const held = Number.parseInt(env.GIT_CONFIG_COUNT ?? "0", 10);
  const start = Number.isInteger(held) && held > 0 ? held : 0;
  const out: NodeJS.ProcessEnv = { ...env, GIT_CONFIG_COUNT: String(start + settings.length) };
  settings.forEach(([name, value], index) => {
    out[`GIT_CONFIG_KEY_${start + index}`] = name;
    out[`GIT_CONFIG_VALUE_${start + index}`] = value;
  });
  return out;
}

/**
 * The environment of a call that reads no working file: the process's own, the caller's variables over it, and over
 * both what every call sets ({@link GIT_ENVIRONMENT}, {@link settingsSetAside}). The settings are added after any the
 * environment already carries, so a later one of the same name wins, as git reads them.
 */
export function gitEnvironment(extra?: Readonly<Record<string, string | undefined>>, base: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  return withSettings({ ...base, ...extra, ...GIT_ENVIRONMENT }, settingsSetAside());
}

/**
 * The filters the repository's own configuration defines (its `config`, a file that includes, and a work tree's own),
 * by name, read with the call's own leading options and environment so that git finds the same repository. A filter
 * from the person's global or system configuration is not among them. Where this git cannot say which file a setting
 * came from, every filter is taken for the repository's.
 */
function repositoryFilters(leading: readonly string[], cwd: string | undefined, env: NodeJS.ProcessEnv): string[] {
  const names = new Set<string>();
  const nameOf = (key: string): string | undefined => {
    const end = key.lastIndexOf(".");
    return key.startsWith("filter.") && end > "filter.".length ? key.slice("filter.".length, end) : undefined;
  };
  const scoped = spawnSync("git", [...leading, "config", "--show-scope", "-z", "--name-only", "--includes", "--get-regexp", "^filter\\."], { cwd, env, encoding: "utf8", maxBuffer: 1 << 24 });
  if (!scoped.error && (scoped.status === 0 || scoped.status === 1)) {
    const fields = scoped.stdout.split("\0");
    for (let index = 0; index + 1 < fields.length; index += 2) {
      const scope = fields[index];
      const name = nameOf(fields[index + 1]);
      if (name !== undefined && scope !== "global" && scope !== "system" && scope !== "command") names.add(name);
    }
    return [...names];
  }
  const plain = spawnSync("git", [...leading, "config", "-z", "--name-only", "--includes", "--get-regexp", "^filter\\."], { cwd, env, encoding: "utf8", maxBuffer: 1 << 24 });
  if (!plain.error && plain.status === 0) {
    for (const key of plain.stdout.split("\0")) {
      const name = nameOf(key);
      if (name !== undefined) names.add(name);
    }
  }
  return [...names];
}

/** The environment of one call: {@link gitEnvironment}, and for a call that reads working files, the rest of what such a call sets aside. */
function callEnvironment(args: readonly string[], options: GitCallOptions, reads: GitReads): NodeJS.ProcessEnv {
  const env = gitEnvironment(options.env);
  if (reads === "objects") return env;
  const at = commandIndex(args);
  const leading = at < 0 ? [] : args.slice(0, at);
  const blanked = repositoryFilters(leading, options.cwd, env).flatMap((name): Array<readonly [string, string]> => [
    [`filter.${name}.clean`, ""],
    [`filter.${name}.smudge`, ""],
    [`filter.${name}.process`, ""],
    // A required filter that does nothing would fail the call.
    [`filter.${name}.required`, "false"]
  ]);
  // The default for a command that reads working files and is not of the diff family; those are told on the command.
  return withSettings(env, [["diff.ignoreSubmodules", "all"], ...blanked]);
}

/** Runs git and waits, returning what it wrote and how it ended, as `spawnSync` does. */
export function runGitSync(args: readonly string[], options: GitCallOptions = {}): SpawnSyncReturns<string> {
  const reads = options.reads ?? gitReads(args);
  return spawnSync("git", callArguments(args, reads), { cwd: options.cwd, env: callEnvironment(args, options, reads), encoding: "utf8", ...(options.maxBuffer !== undefined ? { maxBuffer: options.maxBuffer } : {}) });
}

/** Runs git and resolves with what it wrote; rejects with git's own message when it fails. */
export function runGit(args: readonly string[], options: GitCallOptions = {}): Promise<{ stdout: string; stderr: string }> {
  const reads = options.reads ?? gitReads(args);
  return new Promise((resolve, reject) => {
    execFile("git", callArguments(args, reads), { cwd: options.cwd, env: callEnvironment(args, options, reads), maxBuffer: options.maxBuffer }, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(error.message));
        return;
      }
      resolve({ stdout: stdout.toString(), stderr: stderr.toString() });
    });
  });
}

/** Starts git with its three streams piped, for a reader fed through its input. */
export function spawnGit(args: readonly string[], options: GitCallOptions = {}): ChildProcessWithoutNullStreams {
  const reads = options.reads ?? gitReads(args);
  return spawn("git", callArguments(args, reads), { cwd: options.cwd, stdio: ["pipe", "pipe", "pipe"], env: callEnvironment(args, options, reads) });
}
