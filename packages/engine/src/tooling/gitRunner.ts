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
import os from "node:os";
import process from "node:process";

/** How a call is made: where, with which extra variables. */
export interface GitCallOptions {
  cwd?: string;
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
 * never written; `diff-tree` compares two stored trees and cannot look at the folder; `check-attr` reads the attribute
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
  "rev-list": { options: ["--first-parent", "--reverse"], valued: { "--format": plainFormat }, operands: oneRevision },
  "for-each-ref": { options: [], valued: { "--format": plainFormat }, operands: (operands) => operands.length === 1 && /^refs\/[a-z]+$/u.test(operands[0]) },
  "read-tree": { options: [], operands: oneRevision },
  "diff-tree": { options: ["-r", "--no-ext-diff", "--name-status", "-z", "-M50%", "-l0"], operands: (operands) => operands.length === 2 && operands.every(revision) },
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
  return spawnSync("git", [...args], { cwd: options.cwd, env: gitEnvironment(options.env), encoding: "utf8", ...(options.maxBuffer !== undefined ? { maxBuffer: options.maxBuffer } : {}) });
}

/** Runs git and resolves with what it wrote; rejects with git's own message when it fails, and for a question the product does not ask. */
export function runGit(args: readonly string[], options: GitCallOptions = {}): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    refuseUnlessAsked(args);
    execFile("git", [...args], { cwd: options.cwd, env: gitEnvironment(options.env), maxBuffer: options.maxBuffer }, (error, stdout, stderr) => {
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
  return spawn("git", [...args], { cwd: options.cwd, stdio: ["pipe", "pipe", "pipe"], env: gitEnvironment(options.env) });
}
