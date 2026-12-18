/**
 * What every Live Documentation command shares at its edge: the version it prints, read
 * from the manifest of the package that does its work; the folder a person ran
 * it from, which every path they type is taken from; the configuration it
 * reads; how it ends, with a refused argument said on one line and a pointer to
 * its help; and a quiet end when the reader closes the pipe.
 *
 * @module
 */
import { realpathSync, statSync } from "node:fs";
import fs from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { LIVE_DOCUMENTATION_CONFIG_FILENAME, type LiveDocumentationConfigInput, parseLiveDocumentationConfigBytes } from "@live-documentation/engine/config/liveDocumentationConfig";
import { embeddedPackageVersion, isBundledCli } from "@live-documentation/engine/tooling/cliBundle";
import { gitIgnores, type GitUnanswered, liesInNoRepository } from "@live-documentation/engine/tooling/gitIgnored";

const WINDOWS_ABSOLUTE = /^(?:[A-Za-z]:[\\/]|\\\\)/u;
// Control bytes < 0x20 except newline (\n), DEL/C1 controls (0x7f-0x9f), Unicode line/paragraph separators, and bidi overrides/isolates/marks.
// eslint-disable-next-line no-control-regex
const UNSAFE_TERMINAL_CHARS = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069]/gu;
// All ASCII controls (< 0x20 including \r and \n), DEL/C1 controls (0x7f-0x9f), Unicode line/paragraph separators, and bidi marks.
// eslint-disable-next-line no-control-regex
const UNSAFE_SINGLE_LINE_CHARS = /[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069]/gu;
// C1/DEL controls, line/paragraph separators, and bidi marks left unescaped by JSON.stringify.
const UNSAFE_JSON_TEXT_CHARS = /[\u007f-\u009f\u061c\u200e\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069]/gu;

/**
 * Escapes terminal control bytes (`< 0x20` except `\n`, DEL/C1) and Unicode bidi overrides before printing any
 * repository-derived path, symbol, label, or error to a terminal. Preserves valid UTF-8 and ordinary punctuation.
 */
export function sanitizeTerminalText(text: string): string {
  return text.replace(UNSAFE_TERMINAL_CHARS, (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, "0")}`);
}

/**
 * Escapes every control byte (`< 0x20` including `\r` and `\n`, DEL/C1 `0x7f-0x9f`), Unicode line/paragraph
 * separator (`U+2028`, `U+2029`), and bidi override/isolate/mark so a single-line path, extension, or link label
 * never injects newlines, fake lines, or terminal escape sequences.
 */
export function sanitizeSingleLineTerminalText(text: string): string {
  return text.replace(UNSAFE_SINGLE_LINE_CHARS, (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, "0")}`);
}

/**
 * Serializes JSON with standard `\uXXXX` escapes for DEL/C1 controls (`0x7f-0x9f`), Unicode line/paragraph
 * separators, and bidi marks so raw terminal output never carries unsafe control or bidi bytes while
 * `JSON.parse` recovers the exact original strings losslessly.
 */
/** Pass `space = 0` for compact single-line output (for example JSONL). */
export function stringifyTerminalSafeJson(value: unknown, space = 2): string {
  return JSON.stringify(value, null, space).replace(
    UNSAFE_JSON_TEXT_CHARS,
    (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, "0")}`
  );
}

/** Reads an explicit `--leave-out <file>` list specified on the command line (resolved from {@link invocationFolder}). */
export async function readLeaveOutFile(leaveOutFile: string): Promise<string> {
  const leaveOutPath = typedPath(leaveOutFile);
  try {
    return await fs.readFile(leaveOutPath, "utf8");
  } catch (error) {
    throw new Error(
      `cannot read leave-out list at ${leaveOutPath}: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error }
    );
  }
}

function envValue(env: NodeJS.ProcessEnv, name: string): string | undefined {
  if (env[name] !== undefined) {
    return env[name];
  }
  const lower = name.toLowerCase();
  for (const [key, value] of Object.entries(env)) {
    if (key.toLowerCase() === lower) {
      return value;
    }
  }
  return undefined;
}

function commandWords(command: string): string[] {
  const words: string[] = [];
  for (const match of command.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/gu)) {
    const word = match[1] ?? match[2] ?? match[3];
    if (word) {
      words.push(word);
    }
  }
  return words;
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

function filePathOf(entry: string): string {
  if (!entry.startsWith("file:")) {
    return entry;
  }
  try {
    const decoded = fileURLToPath(entry);
    return /^\/[A-Za-z]:\//u.test(decoded) ? decoded.slice(1) : decoded;
  } catch {
    return entry;
  }
}

/**
 * The folder the person ran the command from: the workspace when they name
 * none, and where every path they type is taken from. `npm run` starts a
 * script in this checkout's own folder, wherever the person stands, and says
 * where they stood in `INIT_CWD`; that folder is the one meant, when npm
 * started this very script. A process started otherwise, by a test, by
 * another command or by a person running the script directly, inherits npm's
 * variables without having been started by it, and its own working directory
 * is the one meant.
 *
 * @param env - The environment, for `INIT_CWD` and the script npm ran (`npm_lifecycle_script`).
 * @param cwd - The process's working directory, where npm's script line is read from.
 * @param script - The script this process runs, as Node names it.
 */
export function invocationFolder(env: NodeJS.ProcessEnv = process.env, cwd: string = process.cwd(), script: string | undefined = process.argv[1]): string {
  const stoodIn = envValue(env, "INIT_CWD");
  const ranByNpm = envValue(env, "npm_lifecycle_script");
  if (!stoodIn || !ranByNpm || !script) {
    return cwd;
  }
  const normalizedScript = filePathOf(script);
  const windowsStyle = process.platform === "win32" || WINDOWS_ABSOLUTE.test(cwd) || WINDOWS_ABSOLUTE.test(normalizedScript) || WINDOWS_ABSOLUTE.test(stoodIn);
  const pathOps = windowsStyle ? path.win32 : path.posix;
  // Compare canonical paths so drive-letter casing, slashes, Windows extended-length prefixes (\\?\),
  // 8.3 short names, junctions, and symlinks between npm's working directory and Node's argv[1] still match.
  const canonical = (base: string, target: string): string => {
    const cleanedBase = stripWindowsExtendedPrefix(base);
    const cleanedTarget = stripWindowsExtendedPrefix(target);
    let resolved = pathOps.resolve(cleanedBase, cleanedTarget);
    if ((process.platform === "win32") === windowsStyle) {
      try {
        resolved = stripWindowsExtendedPrefix(realpathSync.native(resolved));
      } catch {
        // Keep the resolved path when the entry is not on disk (for example, synthetic paths in unit tests).
      }
    }
    return windowsStyle ? resolved.replace(/\//gu, "\\").toLowerCase() : resolved;
  };
  const running = canonical(cwd, normalizedScript);
  const bases = [cwd];
  const manifest = envValue(env, "npm_package_json");
  if (manifest) {
    const manifestDir = pathOps.dirname(stripWindowsExtendedPrefix(manifest));
    if (manifestDir) {
      bases.push(manifestDir);
    }
  }
  const words = commandWords(ranByNpm);
  return words.some((word) => bases.some((base) => canonical(base, word) === running))
    ? pathOps.resolve(stripWindowsExtendedPrefix(stoodIn))
    : cwd;
}

/** A path the person typed, made absolute from the folder they ran the command from ({@link invocationFolder}). */
export function typedPath(typed: string): string {
  return path.resolve(invocationFolder(), typed);
}

/**
 * The nearest folder that holds a `.live-documentation.config.json`, from `start` up to
 * the file system's root, as git finds the repository a folder lies in;
 * `undefined` when none does.
 */
export function nearestConfiguredFolder(start: string): string | undefined {
  for (let folder = path.resolve(start); ; folder = path.dirname(folder)) {
    if (statSync(path.join(folder, LIVE_DOCUMENTATION_CONFIG_FILENAME), { throwIfNoEntry: false })?.isFile()) {
      return folder;
    }
    if (path.dirname(folder) === folder) {
      return undefined;
    }
  }
}

/**
 * The folder a command works on: the one `--workspace` names, from where the
 * person ran the command; else the nearest folder at or above where they ran
 * it that holds a `.live-documentation.config.json` ({@link nearestConfiguredFolder}),
 * so that a command run from `scripts/` of this checkout, or from any folder
 * inside a mapped repository, works on the repository and not on a new map of
 * the folder; else the folder they ran it from. A name that is no folder is
 * refused with the path looked for, since a mistyped one would otherwise map
 * nothing and say so as success, and `generate` would make the folder.
 */
export function workspaceFolder(given: string | undefined): string {
  const here = invocationFolder();
  const folder = given === undefined ? nearestConfiguredFolder(here) ?? here : typedPath(given);
  const found = statSync(folder, { throwIfNoEntry: false });
  if (found === undefined) {
    throw new UsageError(`There is no folder at ${folder}; --workspace names the folder to work on.`);
  }
  if (!found.isDirectory()) {
    throw new UsageError(`${folder} is a file; --workspace names the folder to work on.`);
  }
  return folder;
}

/**
 * What a person must be told of how the files git ignores are found in a
 * folder, when it is not by git's own word: discovery then reads plain-text
 * `.gitignore` files across the folder hierarchy (`keptByGitAndConfiguration`
 * in the engine's discovery), so a file a repository tracks may be left out and
 * what `.git/info/exclude` or global excludes hide is still scanned. Git is never
 * invoked inside a nested repository (since 2026-12-17): a nested repository's
 * files are judged by the same plain-text `.gitignore` hierarchy. A warning when
 * the folder lies in a repository git cannot be asked about (such as when git
 * is not on the path or does not trust the folder's owner); a note when no
 * repository holds it; nothing when git answers. Whether a repository holds the
 * folder is the engine's one answer ({@link liesInNoRepository}), discovery's
 * own (2026-11-20).
 */
export function gitIgnoresUnasked(workspaceRoot: string): { warning: string } | { note: string } | undefined {
  if (liesInNoRepository(workspaceRoot)) {
    return { note: "Not in a git repository, so plain-text .gitignore files across the folder hierarchy and the configuration's exclude are read. Nested repositories are judged by those same plain-text .gitignore files without invoking git inside them." };
  }
  let unanswered: GitUnanswered | undefined;
  if (gitIgnores(workspaceRoot, (why) => { unanswered = why; }) !== null) {
    return undefined;
  }
  const safeRoot = sanitizeSingleLineTerminalText(workspaceRoot);
  const safeReason = sanitizeSingleLineTerminalText(unanswered?.reason ?? "git gave no reason");
  return { warning: `git could not be asked what it ignores in ${safeRoot}, though it lies in a repository (${safeReason}): git may not be on the path, or may not trust the folder's owner, which "git status" there will say. Plain-text .gitignore files across the folder hierarchy are read instead (without invoking git inside nested repositories), by which a file a repository tracks may be left out, and what .git/info/exclude or global excludes hide is still scanned; name it in the configuration's exclude, or mend git.` };
}

export { isBundledCli };

/**
 * The version of one of this repository's packages, from its manifest: a command prints its package's version,
 * never a constant of its own. Inside the compiled standalone CLI bundle, reads the version injected at build
 * time so `--version` needs no `node_modules/` or checkout layout; otherwise resolves through Node's package
 * loader and the checkout's `packages/` directory.
 */
export async function packageVersion(packageName: "engine" | "generator" | "explorer" | "stored-form"): Promise<string> {
  if (isBundledCli()) {
    const embedded = embeddedPackageVersion(packageName);
    if (embedded !== undefined) {
      return embedded;
    }
    throw new Error(`Compiled CLI bundle is missing its embedded ${packageName} version.`);
  }
  try {
    const req = createRequire(typeof __filename === "string" ? __filename : path.join(process.cwd(), "package.json"));
    const manifestPath = req.resolve(`@live-documentation/${packageName}/package.json`);
    const { version } = JSON.parse(await fs.readFile(manifestPath, "utf8")) as { version: string };
    return version;
  } catch {
    try {
      const manifest = path.resolve(__dirname, "..", "..", "packages", packageName, "package.json");
      const { version } = JSON.parse(await fs.readFile(manifest, "utf8")) as { version: string };
      return version;
    } catch (error) {
      const embedded = embeddedPackageVersion(packageName);
      if (embedded !== undefined) {
        return embedded;
      }
      throw error;
    }
  }
}

/**
 * Whether `scriptBasename` (for example `"lint.ts"`) is the directly executed CLI entry point.
 * Always returns `false` inside the compiled CLI bundle (where `bin.ts` dispatches via `require.main === module`),
 * so renaming the bundle (for example to `inspect.cjs`) can never fire a subcommand module instead of the router.
 * Outside the bundle, compares the normalized script stem against `process.argv[1]`.
 */
export function isDirectEntry(scriptBasename: string, argv1: string | undefined = process.argv[1]): boolean {
  if (isBundledCli() || !argv1) return false;
  const stem = scriptBasename.replace(/\.(?:[cm]?[jt]s)$/u, "").toLowerCase();
  const runningStem = path.basename(filePathOf(argv1)).replace(/\.(?:[cm]?[jt]s)$/u, "").toLowerCase();
  return runningStem === stem;
}

let activeInvocation: string | null = null;

/** Sets the active standalone CLI invocation label (for example `"live-documentation inspect"`), or `null` for `npm run`. */
export function setCommandInvocation(invocation: string | null): void {
  activeInvocation = invocation;
}

/** Returns the active standalone CLI invocation label, or `null` when running via checkout `npm run` scripts. */
export function getCommandInvocation(): string | null {
  return activeInvocation;
}

/** Formats the `--help` hint matching how the user actually invoked this command. */
export function formatHelpCommand(scriptName: string): string {
  return activeInvocation ? `${activeInvocation} --help` : `npm run ${scriptName} -- --help`;
}

/** Ends the process quietly when the reader closes the pipe before the listing is done, as `head` does, instead of dying with a stack trace. */
export function endQuietlyWhenThePipeCloses(): void {
  process.stdout.on("error", (error: NodeJS.ErrnoException) => {
    if (error.code === "EPIPE") {
      process.exit(0);
    }
    throw error;
  });
}

/** A command line the command refuses: one plain sentence, printed with where its options are listed and never with a stack. */
export class UsageError extends Error {}

/** The value after an option, refused when it is missing or is itself an option. */
export function optionValue(argv: string[], index: number, flag: string): string {
  const value = argv[index];
  if (value === undefined || value.startsWith("-")) {
    throw new UsageError(`${flag} takes a value.`);
  }
  return value;
}

/** The option every command takes, and none lists among its own: on a failure, print where it failed. */
const STACK_OPTION = "--stack";

/**
 * Runs a command to its end, by the name of the npm script that runs it: a
 * refused command line prints one line, naming what was refused and how to list
 * the options; any other failure prints its message, with how to see where it
 * failed, and with `--stack` on the command line, the stack of the failure and
 * of each failure that caused it; both exit 1.
 */
export function runCommand(name: string, main: () => Promise<void>): void {
  // Taken off the command line before the command reads it, so that every command takes it without a word of its own.
  const at = process.argv.indexOf(STACK_OPTION, 2);
  const withStack = at !== -1;
  if (withStack) {
    process.argv.splice(at, 1);
  }
  stackAsked = withStack;
  main().catch((error: unknown) => {
    const label = activeInvocation ?? name;
    if (error instanceof UsageError) {
      console.error(`${label}: ${sanitizeTerminalText(error.message)} Run "${formatHelpCommand(name)}" to list the options.`);
    } else if (withStack) {
      console.error(`${label} failed: ${sanitizeTerminalText(stackOf(error))}`);
    } else {
      console.error(`${label} failed: ${sanitizeTerminalText(error instanceof Error ? error.message : String(error))}`);
      console.error(`To see where it failed, run the command again with ${STACK_OPTION}.`);
    }
    process.exitCode = 1;
  });
}

let stackAsked = false;

/** Whether the command line asked for `--stack`, which {@link runCommand} takes off it: a command prints the stacks of the failures it goes on past. */
export function stackWanted(): boolean {
  return stackAsked;
}

/** A failure's stack, then each cause's under "Caused by", as far as the chain goes. */
export function stackOf(error: unknown): string {
  const lines: string[] = [];
  for (let current: unknown = error, depth = 0; current !== undefined && depth < 16; depth += 1) {
    lines.push(`${depth > 0 ? "Caused by: " : ""}${current instanceof Error ? (current.stack ?? current.message) : String(current)}`);
    current = current instanceof Error ? current.cause : undefined;
  }
  return lines.join("\n");
}

/**
 * The configuration a command reads: the file given, from the folder the
 * command was run from ({@link typedPath}), else the workspace's own
 * `.live-documentation.config.json` when it has one, else nothing, which leaves the
 * shipped defaults. The history command reads its lens by the same rule.
 * Saved by Windows PowerShell 5.1 with a byte-order mark, or as UTF-16, it is
 * read all the same, by the engine's one parser of the file
 * (`parseLiveDocumentationConfigBytes`).
 */
export async function readConfiguration(workspaceRoot: string, configPath: string | undefined): Promise<LiveDocumentationConfigInput> {
  const file = configPath === undefined ? path.join(workspaceRoot, LIVE_DOCUMENTATION_CONFIG_FILENAME) : typedPath(configPath);
  try {
    return parseLiveDocumentationConfigBytes(await fs.readFile(file));
  } catch (error) {
    if (configPath === undefined && (error as NodeJS.ErrnoException).code === "ENOENT") {
      return {};
    }
    throw new Error(`cannot read the configuration at ${file}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
  }
}
