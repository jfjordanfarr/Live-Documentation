/**
 * The one place the product starts the `git` program, and the short list of questions it will put to it, so that a
 * scanned folder can never make git start a program of the folder's own choosing, reach a network, or write into the
 * folder while it answers.
 *
 * @remarks
 * Live Documentation reads a folder as text and never builds or runs it. Git does not make that promise: a
 * repository's own files can name programs, and ordinary read-only questions run them. Two things hold that here.
 *
 * **Only questions about what git has stored are asked** ({@link refusalOf}). Git is asked for its stored objects,
 * its index, its configuration, the attributes of a path and the names in its folders. It is never asked to compare a
 * working file with what is stored, as `status`, `hash-object`, `ls-files --modified` and a `diff` against the folder
 * do, because that comparison is where a repository's own files start a program: a filter named in `.git/config`, the
 * filter of a nested repository, one line of `.gitmodules` that undoes the setting which would have skipped the nested
 * repository. Each was reproduced on an invented folder on 2026-12-16 and set aside, and then the next was found, so
 * the guard by a list of known ways was given up for this one: a question not on the list is refused before git is
 * started, a new one among them. Where the product needs to know whether a working file stands as committed, it reads
 * the file itself (`live-docs/gitUtils.ts`).
 *
 * **Every question is asked the same way**, since two ways remain by which a question about stored things starts a
 * program, and each is closed by a setting that holds whatever the repository says:
 *
 * - `core.fsmonitor` in `.git/config` names a program git runs whenever a call reads the index. Set to `false`.
 * - `.git/hooks/post-index-change` runs when git writes an index, as `read-tree` writes one of the history command's
 *   own. Every call is pointed at an empty hooks folder.
 *
 * Besides those: a partial clone fetches a missing object from its remote, which can start the transport the
 * repository names, so every call refuses to fetch, allows no transport, and never asks for credentials. The settings
 * travel in the environment (`GIT_CONFIG_COUNT`, git's own form of `-c`), after any the caller or the person already
 * gave there, so that they also reach a git that git itself starts. An option `-c` on the command would win over them
 * (measured), so no question may carry one.
 *
 * Each way found is kept as a test with the planted program shown running under plain git (`gitRunner.test.ts`), and
 * a guard holds that no other module of the product starts git ("every start of git").
 *
 * @module
 */
import { execFile, spawn, spawnSync, type ChildProcessWithoutNullStreams, type SpawnSyncReturns } from "node:child_process";
import { accessSync, constants as fsConstants, lstatSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";

import { failedCall } from "../live-docs/processMark";
import { throwIfMachineFailure } from "./sourceText";

/** How a call is made: where, with which extra variables. */
export interface GitCallOptions {
  cwd?: string;
  /** The scanned workspace folder, whose path (and descendants) are never used when resolving `git` on `PATH`. */
  workspaceRoot?: string;
  /** Additional folders (and descendants) excluded when resolving `git` on `PATH`. */
  excludeRoots?: readonly string[];
  /** Variables set over the process's own for this call; the runner's own are set over both. */
  env?: Readonly<Record<string, string | undefined>>;
  /** The largest output accepted (Node's default is 1 MiB, which a listing of a large repository exceeds). */
  maxBuffer?: number;
}

/** What every call sets in its environment: git stays local, asks nobody, and rewrites nothing it was not asked to. */
export const GIT_ENVIRONMENT: Readonly<Record<string, string>> = {
  // No index is rewritten for a refresh nobody asked for.
  GIT_OPTIONAL_LOCKS: "0",
  // A partial clone's missing object fails the call rather than being fetched from the remote the repository names.
  GIT_NO_LAZY_FETCH: "1",
  // No transport at all, whatever the repository's configuration allows: the list names none that exists.
  GIT_ALLOW_PROTOCOL: "none",
  // Never a question at a terminal.
  GIT_TERMINAL_PROMPT: "0"
};

/** The settings every call sets aside, as `-c` would: the programs a repository can name for a question about stored things. */
export function settingsSetAside(): ReadonlyArray<readonly [name: string, value: string]> {
  return [
    ["core.fsmonitor", "false"],
    // A folder that holds no hook: no file of the repository's `hooks` folder is ever started.
    ["core.hooksPath", os.devNull]
  ];
}

/** A commit or a blob by its whole id (SHA-1's 40 digits or SHA-256's 64), so that no value can be read as an option or a path. */
const WHOLE_ID = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/u;

/** A revision a question may name: the last commit, or a whole id. */
const revision = (value: string): boolean => value === "HEAD" || WHOLE_ID.test(value);

/** A format of the product's own, which names nothing that makes git check a signature (that starts the signing program the repository names). */
const plainFormat = (value: string): boolean => !/%G|signature/iu.test(value);

/** The form one command may take. */
interface Form {
  /** The options it may carry, each exactly as written. */
  options: readonly string[];
  /** Options that carry a value after `=`, by the part before it, and what the value may be. */
  valued?: Readonly<Record<string, (value: string) => boolean>>;
  /** What may stand between the options and any `--`. */
  operands: (operands: readonly string[], options: ReadonlySet<string>) => boolean;
  /** Whether paths may follow a `--`, and whether git must then be told to read them as written (no pathspec magic). */
  paths?: "as-written" | "plain";
}

const none = (operands: readonly string[]): boolean => operands.length === 0;
const oneRevision = (operands: readonly string[]): boolean => operands.length === 1 && revision(operands[0]);

/** The attributes of a path the product asks for: those that say git would rewrite the file on its way in. */
const ATTRIBUTES: ReadonlySet<string> = new Set(["filter", "text", "eol", "working-tree-encoding", "ident"]);

/**
 * Every question the product puts to git, by command. None has git read a working file's contents: `ls-files` without
 * `--modified` reads the index and the names in the folders; `read-tree` without `-u`, `-m` or `--reset` writes an
 * index and no file; `cat-file` without `--textconv` or `--filters` prints an object as stored; `config` is read and
 * never written; `diff-tree` compares stored trees and cannot look at the folder; `check-attr` reads the attribute
 * files and starts nothing.
 */
const QUESTIONS: Readonly<Record<string, Form>> = {
  "rev-parse": {
    options: ["--show-toplevel", "--path-format=absolute", "--git-common-dir", "--abbrev-ref", "--is-shallow-repository", "--local-env-vars", "--is-inside-work-tree", "--show-cdup", "--show-prefix", "--quiet", "--verify"],
    operands: (operands) => operands.length <= 1 && operands.every((operand) => revision(operand) || operand === "HEAD^{commit}")
  },
  "config": {
    options: ["--type=bool", "--default=false", "--get"],
    // Read, never written: without `--get`, a name and a value would set it.
    operands: (operands, options) => options.has("--get") && operands.length === 1 && /^[a-z][a-z0-9]*(?:\.[A-Za-z0-9-]+)+$/u.test(operands[0])
  },
  "ls-tree": { options: ["-r", "-z", "--full-tree"], operands: oneRevision, paths: "plain" },
  "ls-files": { options: ["-z", "--stage", "--cached", "--others", "--ignored", "--exclude-standard", "--directory"], operands: none, paths: "as-written" },
  "cat-file": {
    options: ["--batch"],
    operands: (operands, options) => (options.has("--batch") ? operands.length === 0 : operands.length === 2 && operands[0] === "blob" && WHOLE_ID.test(operands[1]))
  },
  "rev-list": { options: ["--first-parent", "--reverse", "--no-merges"], valued: { "--format": plainFormat }, operands: oneRevision },
  "for-each-ref": { options: [], valued: { "--format": plainFormat }, operands: (operands) => operands.length === 1 && /^refs\/[a-z]+$/u.test(operands[0]) },
  "read-tree": { options: [], operands: oneRevision },
  "diff-tree": {
    options: ["-r", "--no-ext-diff", "--name-status", "-z", "-M50%", "-l0", "--stdin", "--root", "--raw", "--numstat", "--no-renames", "--no-textconv"],
    valued: { "--format": plainFormat },
    // Counting lines reads what git stored, and an attribute could name a program to read it through: both ways are shut.
    operands: (operands, options) => options.has("--numstat") && !(options.has("--no-ext-diff") && options.has("--no-textconv")) ? false
      : options.has("--stdin") ? operands.length === 0 : operands.length === 2 && operands.every(revision)
  },
  "check-attr": { options: ["-z", "--stdin"], operands: (operands, options) => options.has("--stdin") && operands.length > 0 && operands.every((operand) => ATTRIBUTES.has(operand)) }
};

/**
 * Why a question is not one the product asks, or `undefined` for one it does. Before the command, only `-C <folder>`
 * and `--literal-pathspecs` may stand: `-c` would override what every call sets aside. `git --version` is the one
 * question without a command.
 */
export function refusalOf(args: readonly string[]): string | undefined {
  let at = 0;
  let asWritten = false;
  for (; at < args.length && args[at].startsWith("-"); at += 1) {
    if (args[at] === "-C" && at + 1 < args.length) at += 1;
    else if (args[at] === "--literal-pathspecs") asWritten = true;
    else if (args[at] === "--version" && at === args.length - 1) return undefined;
    else return `the option ${args[at]} before the command`;
  }
  if (at >= args.length) return "no command";
  const command = args[at];
  if (!Object.hasOwn(QUESTIONS, command)) return `the command ${command}`;
  const form = QUESTIONS[command];
  const rest = args.slice(at + 1);
  const dashes = rest.indexOf("--");
  const before = dashes < 0 ? rest : rest.slice(0, dashes);
  const options = new Set<string>();
  const operands: string[] = [];
  for (const arg of before) {
    if (!arg.startsWith("-")) {
      operands.push(arg);
      continue;
    }
    const equals = arg.indexOf("=");
    const valued = equals > 0 ? form.valued?.[arg.slice(0, equals)] : undefined;
    if (!form.options.includes(arg) && !valued?.(arg.slice(equals + 1))) return `the option ${arg} of ${command}`;
    options.add(arg);
  }
  if (!form.operands(operands, options)) return `what ${command} is asked about (${operands.join(" ") || "nothing"})`;
  if (dashes >= 0) {
    if (form.paths === undefined) return `paths given to ${command}`;
    if (form.paths === "as-written" && !asWritten) return `paths given to ${command} without --literal-pathspecs`;
  }
  return undefined;
}

/** Throws for a question the product does not ask, before git is started. */
function refuseUnlessAsked(args: readonly string[]): void {
  const why = refusalOf(args);
  if (why !== undefined) {
    throw new Error(`Live Documentation does not ask git this: git ${args.join(" ")} (${why}). The questions it asks are those of packages/engine/src/tooling/gitRunner.ts, none of which has git read a file of the folder.`);
  }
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

const MAX_GITFILE_BYTES = 8192;
const MAX_GIT_REF_ENTRIES = 50_000;
const WINDOWS_ABSOLUTE_PATH = /^(?:[A-Za-z]:[\\/]|\\\\[^\\/]+[\\/][^\\/]+)/u;
// On Windows, Node refuses `.cmd`/`.bat` without `shell: true` (CVE-2024-27980), and we never enable a shell.
const WINDOWS_DIRECT_GIT_EXTENSIONS = new Set([".exe", ".com"]);
// Reference-counted workspace roots registered by long-lived operations (such as history runs and their worker
// processes, whose nested calls run inside a scratch tree or `.git` directory rather than the original workspace).
const activeExcludedGitRoots = new Map<string, number>();

/**
 * Excludes `root` (and all of its descendants) from `resolveGitExecutable` lookups in this process until the returned
 * release callback is called. Used so nested git calls inside `.git` directories or scratch history trees cannot pick
 * up a `git` executable placed inside the original scanned workspace (for example via `PATH=<ws>/bin:...`).
 */
export function excludeGitRoot(root: string): () => void {
  const resolved = path.resolve(root);
  activeExcludedGitRoots.set(resolved, (activeExcludedGitRoots.get(resolved) ?? 0) + 1);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const count = (activeExcludedGitRoots.get(resolved) ?? 0) - 1;
    if (count <= 0) activeExcludedGitRoots.delete(resolved);
    else activeExcludedGitRoots.set(resolved, count);
  };
}

function stripWindowsExtendedPrefix(file: string): string {
  if (file.startsWith("\\\\?\\UNC\\") || file.startsWith("\\\\?\\unc\\")) {
    return `\\\\${file.slice(8)}`;
  }
  if (file.startsWith("\\\\?\\")) {
    return file.slice(4);
  }
  return file;
}

function normalizePathForCompare(file: string, platform: NodeJS.Platform): string {
  const cleaned = platform === "win32" ? stripWindowsExtendedPrefix(file) : file;
  return platform === "win32" ? cleaned.replace(/\//gu, "\\").toLowerCase() : cleaned;
}

/**
 * Canonical absolute path for an existing filesystem entry (resolving symlinks and Windows 8.3/extended prefixes),
 * or `undefined` when it cannot be resolved. Used to compare `.git` stores, worktree pointers, and `PATH` directories.
 */
export function canonicalGitPath(target: string, platform: NodeJS.Platform = process.platform): string | undefined {
  try {
    const resolved = platform === process.platform
      ? realpathSync.native(path.resolve(target))
      : (platform === "win32" ? path.win32 : path.posix).resolve(target);
    return normalizePathForCompare(resolved, platform);
  } catch {
    return undefined;
  }
}

function canonicalOrResolved(target: string, platform: NodeJS.Platform): string {
  const existing = canonicalGitPath(target, platform);
  if (existing !== undefined) return existing;
  const resolved = (platform === "win32" ? path.win32 : path.posix).resolve(target);
  return normalizePathForCompare(resolved, platform);
}

function isSameOrWithin(candidate: string, parent: string, platform: NodeJS.Platform): boolean {
  const sep = platform === "win32" ? "\\" : "/";
  return candidate === parent || candidate.startsWith(parent.endsWith(sep) ? parent : `${parent}${sep}`);
}

function lookupEnv(
  env: Readonly<Record<string, string | undefined>> | undefined,
  name: string,
  caseInsensitive: boolean
): { found: boolean; value: string | undefined } {
  if (!env) return { found: false, value: undefined };
  if (Object.hasOwn(env, name)) return { found: true, value: env[name] };
  if (caseInsensitive) {
    const lower = name.toLowerCase();
    for (const key of Object.keys(env)) {
      if (key.toLowerCase() === lower) return { found: true, value: env[key] };
    }
  }
  return { found: false, value: undefined };
}

function effectiveEnvValue(
  extra: Readonly<Record<string, string | undefined>> | undefined,
  base: NodeJS.ProcessEnv,
  name: string,
  platform: NodeJS.Platform
): string | undefined {
  const caseInsensitive = platform === "win32";
  const overridden = lookupEnv(extra, name, caseInsensitive);
  if (overridden.found) return overridden.value;
  return lookupEnv(base, name, caseInsensitive).value;
}

function leadingGitDirs(args: readonly string[] | undefined, startCwd: string): string[] {
  if (!args) return [];
  const dirs: string[] = [];
  let current = startCwd;
  for (let i = 0; i < args.length && args[i].startsWith("-"); i += 1) {
    if (args[i] === "-C" && i + 1 < args.length) {
      current = path.resolve(current, args[i + 1]);
      dirs.push(current);
      i += 1;
    }
  }
  return dirs;
}

function windowsGitNames(pathExtRaw: string | undefined): string[] {
  const extensions: string[] = [];
  if (pathExtRaw) {
    for (const part of pathExtRaw.split(";")) {
      const ext = part.trim().toLowerCase();
      if (WINDOWS_DIRECT_GIT_EXTENSIONS.has(ext) && !extensions.includes(ext)) {
        extensions.push(ext);
      }
    }
  }
  if (extensions.length === 0) extensions.push(".exe", ".com");
  return extensions.map((ext) => `git${ext}`);
}

/**
 * Resolves `git` to an absolute executable path from `PATH` entries only, never relying on bare-name lookup (which on
 * Windows searches `cwd` before `PATH`). Skips empty entries, relative/drive-relative entries, and any directory (or
 * symlink target) inside `cwd`, `workspaceRoot`, or leading `-C` directories so a scanned folder can never supply its
 * own `git` binary. Returns `undefined` when no qualifying executable exists.
 */
export function resolveGitExecutable(options: {
  cwd?: string;
  workspaceRoot?: string;
  excludeRoots?: readonly string[];
  args?: readonly string[];
  env?: Readonly<Record<string, string | undefined>>;
  baseEnv?: NodeJS.ProcessEnv;
  platform?: NodeJS.Platform;
} = {}): string | undefined {
  const platform = options.platform ?? process.platform;
  const baseEnv = options.baseEnv ?? process.env;
  const rawPath = effectiveEnvValue(options.env, baseEnv, "PATH", platform);
  if (!rawPath) return undefined;

  const excludedSubtrees: string[] = [];
  const excludedExact: string[] = [];
  if (options.cwd !== undefined) {
    excludedSubtrees.push(canonicalOrResolved(options.cwd, platform));
  }
  if (options.workspaceRoot !== undefined) {
    excludedSubtrees.push(canonicalOrResolved(options.workspaceRoot, platform));
  }
  if (options.excludeRoots !== undefined) {
    for (const root of options.excludeRoots) {
      excludedSubtrees.push(canonicalOrResolved(root, platform));
    }
  }
  for (const root of activeExcludedGitRoots.keys()) {
    excludedSubtrees.push(canonicalOrResolved(root, platform));
  }
  for (const dir of leadingGitDirs(options.args, options.cwd ?? process.cwd())) {
    excludedSubtrees.push(canonicalOrResolved(dir, platform));
  }
  if (options.cwd === undefined) {
    const callerCwd = canonicalOrResolved(process.cwd(), platform);
    if (excludedSubtrees.length === 0) excludedSubtrees.push(callerCwd);
    else excludedExact.push(callerCwd);
  }

  const pathOps = platform === "win32" ? path.win32 : path.posix;
  const isExcludedEntry = (entryCanonical: string): boolean =>
    excludedSubtrees.some((root) => isSameOrWithin(entryCanonical, root, platform))
    || excludedExact.includes(entryCanonical);
  const isExcludedBinary = (binaryCanonical: string): boolean =>
    excludedSubtrees.some((root) => isSameOrWithin(binaryCanonical, root, platform))
    || excludedExact.includes(normalizePathForCompare(pathOps.dirname(binaryCanonical), platform));
  const delimiter = platform === "win32" ? ";" : ":";
  const names = platform === "win32"
    ? windowsGitNames(effectiveEnvValue(options.env, baseEnv, "PATHEXT", platform))
    : ["git"];

  for (const rawEntry of rawPath.split(delimiter)) {
    const entry = platform === "win32" && rawEntry.length >= 2 && rawEntry.startsWith("\"") && rawEntry.endsWith("\"")
      ? rawEntry.slice(1, -1)
      : rawEntry;
    if (entry === "") continue;
    const isAbsolute = platform === "win32" ? WINDOWS_ABSOLUTE_PATH.test(entry) : entry.startsWith("/");
    if (!isAbsolute) continue;
    const entryLexical = normalizePathForCompare(pathOps.resolve(entry), platform);
    if (isExcludedEntry(entryLexical)) continue;
    let entryCanonical: string | undefined;
    for (const name of names) {
      const candidate = pathOps.join(entry, name);
      let stat;
      try {
        stat = statSync(candidate, { throwIfNoEntry: false });
      } catch (error) {
        const code = failedCall(error);
        if (code !== "EACCES" && code !== "EPERM") throwIfMachineFailure(error);
        continue;
      }
      if (!stat?.isFile()) continue;
      if (platform !== "win32" && process.platform !== "win32") {
        try {
          accessSync(candidate, fsConstants.X_OK);
        } catch (error) {
          const code = failedCall(error);
          if (code !== "EACCES" && code !== "EPERM") throwIfMachineFailure(error);
          continue;
        }
      }
      // Resolve symlinks only once a matching executable file is found, avoiding needless `realpath` on unrelated PATH
      // folders (such as `node_modules/.bin` injected by npm/npx) while still catching symlinked-into-workspace entries.
      entryCanonical ??= canonicalOrResolved(entry, platform);
      if (isExcludedEntry(entryCanonical)) break;
      const realCandidate = canonicalGitPath(candidate, platform);
      if (realCandidate === undefined || isExcludedBinary(realCandidate)) continue;
      return candidate;
    }
  }
  return undefined;
}

function missingGitError(): NodeJS.ErrnoException {
  const error = new Error("spawn git ENOENT: no git executable found on PATH outside the scanned folder") as NodeJS.ErrnoException;
  error.code = "ENOENT";
  error.syscall = "spawn git";
  error.path = "git";
  return error;
}

function readSingleLinePointer(file: string): string | undefined {
  let raw: string;
  try {
    const stat = lstatSync(file, { throwIfNoEntry: false });
    if (!stat || !stat.isFile() || stat.size > MAX_GITFILE_BYTES) return undefined;
    raw = readFileSync(file, "utf8");
  } catch (error) {
    throwIfMachineFailure(error);
    return undefined;
  }
  const line = raw.replace(/\r?\n$/u, "");
  if (line === "" || /[\r\n\0]/u.test(line)) return undefined;
  return line;
}

const GIT_STORE_NO_SYMLINK_PATHS = [
  "HEAD",
  "config",
  "index",
  "packed-refs",
  "commondir",
  "hooks",
  "info",
  "info/exclude",
  "objects",
  "objects/pack",
  "objects/info",
  "objects/info/alternates",
  "objects/info/http-alternates",
  "refs",
  "refs/heads",
  "refs/tags",
  "refs/remotes"
] as const;

function safeLstat(target: string): ReturnType<typeof lstatSync> | undefined {
  try {
    return lstatSync(target, { throwIfNoEntry: false });
  } catch (error) {
    throwIfMachineFailure(error);
    return undefined;
  }
}

function findSymlinkInDirectory(dir: string, recursive: boolean, maxEntries: number): string | undefined {
  const rootStat = safeLstat(dir);
  if (!rootStat) return undefined;
  if (rootStat.isSymbolicLink()) return `${dir} is a symbolic link and will not be followed`;
  if (!rootStat.isDirectory()) return undefined;

  const stack = [dir];
  let visited = 0;
  while (stack.length > 0) {
    const current = stack.pop()!;
    let entries;
    try {
      entries = readdirSync(current, { withFileTypes: true });
    } catch (error) {
      throwIfMachineFailure(error);
      return `could not inspect ${current}`;
    }
    for (const entry of entries) {
      visited += 1;
      if (visited > maxEntries) {
        return `${dir} exceeds the maximum inspected entry count (${maxEntries})`;
      }
      const full = path.join(current, entry.name);
      if (entry.isSymbolicLink()) {
        return `${full} is a symbolic link and will not be followed`;
      }
      if (recursive && entry.isDirectory()) {
        stack.push(full);
      }
    }
  }
  return undefined;
}

function validateAlternatesFile(dir: string, fileName: "alternates" | "http-alternates", realCommonObjects: string | undefined): string | undefined {
  const file = path.join(dir, "objects", "info", fileName);
  const stat = safeLstat(file);
  if (!stat) return undefined;
  if (stat.isSymbolicLink()) return `${file} is a symbolic link and will not be followed`;
  if (!stat.isFile()) return `${file} is not a regular file`;
  if (stat.size > MAX_GITFILE_BYTES) return `${file} exceeds the maximum allowed size`;
  let raw: string;
  try {
    raw = readFileSync(file, "utf8");
  } catch (error) {
    throwIfMachineFailure(error);
    return `${file} could not be read`;
  }
  const ownObjects = path.join(dir, "objects");
  const realOwnObjects = canonicalGitPath(ownObjects);
  for (const rawLine of raw.split(/\r?\n/u)) {
    const trimmed = rawLine.trim();
    if (trimmed === "" || trimmed.startsWith("#")) continue;
    if (fileName === "http-alternates") {
      return `${file} declares an external HTTP object alternate`;
    }
    let entry = trimmed;
    if (entry.startsWith("\"")) {
      if (!entry.endsWith("\"") || entry.length < 2 || entry.includes("\\")) {
        return `${file} declares an unsupported quoted object alternate`;
      }
      entry = entry.slice(1, -1);
      if (entry === "") continue;
    }
    const resolved = canonicalGitPath(path.resolve(ownObjects, entry));
    const withinOwn = resolved !== undefined && realOwnObjects !== undefined && isSameOrWithin(resolved, realOwnObjects, process.platform);
    const withinCommon = resolved !== undefined && realCommonObjects !== undefined && isSameOrWithin(resolved, realCommonObjects, process.platform);
    if (!withinOwn && !withinCommon) {
      return `${file} points to an object directory outside the repository`;
    }
  }
  return undefined;
}

/**
 * Verifies that a `.git` store (and its common directory for a linked worktree) does not redirect Git into another
 * repository through internal symbolic links (`objects`, `refs`, `HEAD`, `config`, `packed-refs`, `info`, etc.) or
 * `objects/info/{alternates,http-alternates}` files.
 */
function validateGitStoreContents(storeDir: string, commonDir: string): string | undefined {
  const dirs = storeDir === commonDir ? [storeDir] : [storeDir, commonDir];
  const realCommonObjects = canonicalGitPath(path.join(commonDir, "objects"));
  for (const dir of dirs) {
    for (const rel of GIT_STORE_NO_SYMLINK_PATHS) {
      const target = path.join(dir, ...rel.split("/"));
      const stat = safeLstat(target);
      if (stat?.isSymbolicLink()) {
        return `${rel} inside ${dir} is a symbolic link and will not be followed`;
      }
    }
    const refsIssue = findSymlinkInDirectory(path.join(dir, "refs"), true, MAX_GIT_REF_ENTRIES);
    if (refsIssue !== undefined) return refsIssue;
    const objectsIssue = findSymlinkInDirectory(path.join(dir, "objects"), false, MAX_GIT_REF_ENTRIES);
    if (objectsIssue !== undefined) return objectsIssue;
    const packIssue = findSymlinkInDirectory(path.join(dir, "objects", "pack"), false, MAX_GIT_REF_ENTRIES);
    if (packIssue !== undefined) return packIssue;
    const infoIssue = findSymlinkInDirectory(path.join(dir, "objects", "info"), false, MAX_GIT_REF_ENTRIES);
    if (infoIssue !== undefined) return infoIssue;
    const altIssue = validateAlternatesFile(dir, "alternates", realCommonObjects);
    if (altIssue !== undefined) return altIssue;
    const httpAltIssue = validateAlternatesFile(dir, "http-alternates", realCommonObjects);
    if (httpAltIssue !== undefined) return httpAltIssue;
  }
  return undefined;
}

/** Result of inspecting the nearest `.git` entry at or above a folder before invoking `git`. */
export type NearestGitEntry =
  | { kind: "none" }
  | { kind: "env" }
  | { kind: "valid"; topLevel: string; gitDir: string; commonDir: string }
  | { kind: "refused"; dotGit: string; reason: string };

/**
 * Validates the nearest `.git` entry at or above `folder` before invoking `git`. Accepts an ordinary `.git` directory
 * (without a redirecting `commondir` file) or a linked-worktree `.git` file whose target store lies under
 * `<commonDir>/worktrees/` and whose own `gitdir` back-pointer resolves back to that exact `.git` file. Refuses
 * symlinked `.git` entries and planted `gitdir:` pointers so a hostile folder cannot direct `git` at another
 * repository on the machine.
 */
export function validateNearestGitEntry(
  folder: string,
  env: Readonly<Record<string, string | undefined>> = process.env
): NearestGitEntry {
  const gitDirEnv = lookupEnv(env, "GIT_DIR", process.platform === "win32").value;
  if (gitDirEnv !== undefined && gitDirEnv !== "") {
    return { kind: "env" };
  }
  for (let at = path.resolve(folder); ; at = path.dirname(at)) {
    const dotGit = path.join(at, ".git");
    const stat = lstatSync(dotGit, { throwIfNoEntry: false });
    if (stat !== undefined) {
      if (stat.isSymbolicLink()) {
        return { kind: "refused", dotGit, reason: `${dotGit} is a symbolic link and will not be followed` };
      }
      if (stat.isDirectory()) {
        const realDotGit = canonicalGitPath(dotGit);
        if (realDotGit === undefined) {
          return { kind: "refused", dotGit, reason: `${dotGit} could not be resolved` };
        }
        const commonFile = path.join(dotGit, "commondir");
        const commonStat = lstatSync(commonFile, { throwIfNoEntry: false });
        if (commonStat !== undefined) {
          const commonLine = readSingleLinePointer(commonFile);
          const resolvedCommon = commonLine === undefined ? undefined : canonicalGitPath(path.resolve(dotGit, commonLine));
          if (resolvedCommon !== realDotGit) {
            return { kind: "refused", dotGit, reason: `${dotGit} contains a commondir pointing outside itself` };
          }
        }
        const contentsIssue = validateGitStoreContents(dotGit, dotGit);
        if (contentsIssue !== undefined) {
          return { kind: "refused", dotGit, reason: contentsIssue };
        }
        return { kind: "valid", topLevel: at, gitDir: realDotGit, commonDir: realDotGit };
      }
      if (stat.isFile()) {
        const line = readSingleLinePointer(dotGit);
        const match = line === undefined ? null : /^gitdir:\s*(.+)$/u.exec(line);
        const rawTarget = match?.[1].trim();
        if (!rawTarget) {
          return { kind: "refused", dotGit, reason: `gitfile ${dotGit} does not contain a valid gitdir pointer` };
        }
        const resolvedTarget = path.resolve(at, rawTarget);
        const targetLinkStat = safeLstat(resolvedTarget);
        if (targetLinkStat?.isSymbolicLink()) {
          return { kind: "refused", dotGit, reason: `gitfile ${dotGit} points to a symbolic link and will not be followed` };
        }
        let targetStat;
        try {
          targetStat = statSync(resolvedTarget, { throwIfNoEntry: false });
        } catch (error) {
          throwIfMachineFailure(error);
          targetStat = undefined;
        }
        if (!targetStat?.isDirectory()) {
          return { kind: "refused", dotGit, reason: `gitfile ${dotGit} does not point to a git directory` };
        }
        const realGitDir = canonicalGitPath(resolvedTarget);
        const realDotGit = canonicalGitPath(dotGit);
        if (realGitDir === undefined || realDotGit === undefined) {
          return { kind: "refused", dotGit, reason: `gitfile ${dotGit} could not be resolved` };
        }
        const backLine = readSingleLinePointer(path.join(resolvedTarget, "gitdir"));
        const realBack = backLine === undefined ? undefined : canonicalGitPath(path.resolve(resolvedTarget, backLine));
        if (realBack !== realDotGit) {
          return { kind: "refused", dotGit, reason: `gitfile ${dotGit} does not belong to a linked worktree of ${at}` };
        }
        const commonLine = readSingleLinePointer(path.join(resolvedTarget, "commondir"));
        if (commonLine === undefined) {
          return { kind: "refused", dotGit, reason: `gitfile ${dotGit} points to a directory without a valid worktree commondir` };
        }
        const resolvedCommon = path.resolve(resolvedTarget, commonLine);
        let commonDirStat;
        try {
          commonDirStat = statSync(resolvedCommon, { throwIfNoEntry: false });
        } catch (error) {
          throwIfMachineFailure(error);
          commonDirStat = undefined;
        }
        const worktreesDir = path.join(resolvedCommon, "worktrees");
        if (safeLstat(worktreesDir)?.isSymbolicLink() || safeLstat(resolvedCommon)?.isSymbolicLink()) {
          return { kind: "refused", dotGit, reason: `gitfile ${dotGit} points through a symbolic link in its common git directory` };
        }
        const realCommonDir = commonDirStat?.isDirectory() ? canonicalGitPath(resolvedCommon) : undefined;
        const expectedWorktrees = realCommonDir === undefined ? undefined : canonicalGitPath(worktreesDir);
        if (realCommonDir === undefined || expectedWorktrees === undefined || canonicalOrResolved(path.dirname(realGitDir), process.platform) !== expectedWorktrees) {
          return { kind: "refused", dotGit, reason: `gitfile ${dotGit} points outside the worktrees folder of its common git directory` };
        }
        const contentsIssue = validateGitStoreContents(resolvedTarget, resolvedCommon);
        if (contentsIssue !== undefined) {
          return { kind: "refused", dotGit, reason: contentsIssue };
        }
        return { kind: "valid", topLevel: at, gitDir: realGitDir, commonDir: realCommonDir };
      }
      return { kind: "refused", dotGit, reason: `${dotGit} is neither a directory nor a regular file` };
    }
    if (path.dirname(at) === at) return { kind: "none" };
  }
}

/**
 * The environment of a call: the process's own, the caller's variables over it, and over both what every call sets
 * ({@link GIT_ENVIRONMENT}, {@link settingsSetAside}). The settings are added after any the environment already
 * carries, so a later one of the same name wins, as git reads them.
 */
export function gitEnvironment(extra?: Readonly<Record<string, string | undefined>>, base: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  return withSettings({ ...base, ...extra, ...GIT_ENVIRONMENT }, settingsSetAside());
}

/** Runs git and waits, returning what it wrote and how it ended, as `spawnSync` does. Throws for a question the product does not ask. */
export function runGitSync(args: readonly string[], options: GitCallOptions = {}): SpawnSyncReturns<string> {
  refuseUnlessAsked(args);
  const gitBinary = resolveGitExecutable({ cwd: options.cwd, workspaceRoot: options.workspaceRoot, excludeRoots: options.excludeRoots, args, env: options.env });
  if (gitBinary === undefined) {
    return { pid: 0, output: [null, "", ""], stdout: "", stderr: "", status: null, signal: null, error: missingGitError() };
  }
  return spawnSync(gitBinary, [...args], { cwd: options.cwd, env: gitEnvironment(options.env), encoding: "utf8", ...(options.maxBuffer !== undefined ? { maxBuffer: options.maxBuffer } : {}) });
}

/** Runs git and resolves with what it wrote; rejects with git's own message when it fails, and for a question the product does not ask. */
export function runGit(args: readonly string[], options: GitCallOptions = {}): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    refuseUnlessAsked(args);
    const gitBinary = resolveGitExecutable({ cwd: options.cwd, workspaceRoot: options.workspaceRoot, excludeRoots: options.excludeRoots, args, env: options.env });
    if (gitBinary === undefined) {
      reject(missingGitError());
      return;
    }
    execFile(gitBinary, [...args], { cwd: options.cwd, env: gitEnvironment(options.env), maxBuffer: options.maxBuffer }, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(error.message));
        return;
      }
      resolve({ stdout: stdout.toString(), stderr: stderr.toString() });
    });
  });
}

/** Starts git with its three streams piped, for a reader fed through its input. Throws for a question the product does not ask. */
export function spawnGit(args: readonly string[], options: GitCallOptions = {}): ChildProcessWithoutNullStreams {
  refuseUnlessAsked(args);
  const gitBinary = resolveGitExecutable({ cwd: options.cwd, workspaceRoot: options.workspaceRoot, excludeRoots: options.excludeRoots, args, env: options.env });
  if (gitBinary === undefined) {
    throw missingGitError();
  }
  return spawn(gitBinary, [...args], { cwd: options.cwd, stdio: ["pipe", "pipe", "pipe"], env: gitEnvironment(options.env) });
}
