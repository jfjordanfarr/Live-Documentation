/**
 * Fetches one pinned corpus: an anonymous, shallow fetch of exactly its commit into a cache folder of its own.
 *
 * Git is run with none of this machine's configuration (no user, no credential helper, no extra header, no rewritten
 * address), with a home of its own that holds nothing (so that curl finds no `.netrc` to send credentials from), with
 * no terminal to prompt on and with the environment cut to what a fetch needs, so that a request carries git's own
 * user agent and nothing of this project or its owner. The checkout is the same bytes on every
 * platform: line endings as stored, unless the repository's own attributes ask otherwise; symbolic links written as
 * plain files, so that nothing a corpus holds points the scan outside it; no hooks. Nothing of a corpus is built or run.
 *
 * @module
 */
import { spawn } from "node:child_process";
import * as fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";

/** What became of a fetch: the folder holding the checkout, or why there is none. */
export type FetchOutcome =
  | { ok: true; folder: string; fromCache: boolean; seconds: number }
  | { ok: false; reason: string };

/** The settings every git command of the fetch is given, whatever this machine's configuration says. */
const GIT_SETTINGS = [
  "-c", "core.autocrlf=false",
  "-c", "core.eol=lf",
  "-c", "core.symlinks=false",
  "-c", "core.longpaths=true",
  "-c", "advice.detachedHead=false",
  "-c", "init.defaultBranch=fetched"
];

/**
 * The environment variables a fetch keeps: where programs and temporary files are, and a proxy the machine needs.
 * Not the home folders, which git and curl read configuration and credentials from, and no locale variable, from
 * which git names the machine's language in every request ({@link gitEnvironment}).
 */
const KEPT_ENVIRONMENT = /^(?:PATH|PATHEXT|SYSTEMROOT|SYSTEMDRIVE|WINDIR|COMSPEC|TEMP|TMP|TMPDIR|(?:HTTPS?|ALL|NO)_PROXY)$/iu;

/**
 * Makes sure `<cache>/<name>` holds the corpus's commit exactly as fetched: kept as it is when it already does, with
 * nothing changed or added, and otherwise removed and fetched again.
 */
export async function fetchCorpus(corpus: { name: string; url: string; commit: string }, cache: string): Promise<FetchOutcome> {
  const started = performance.now();
  const folder = path.join(cache, corpus.name);
  const seconds = (): number => (performance.now() - started) / 1000;

  if (await asFetched(folder, corpus.commit, cache)) {
    return { ok: true, folder, fromCache: true, seconds: seconds() };
  }

  await fs.rm(folder, { recursive: true, force: true });
  await fs.mkdir(folder, { recursive: true });
  const steps: Array<[string, string[]]> = [
    ["init", ["init", "--quiet", "--template=", folder]],
    ["fetch", ["-C", folder, "fetch", "--quiet", "--depth", "1", "--no-tags", "--no-write-fetch-head", corpus.url, corpus.commit]],
    ["checkout", ["-C", folder, "checkout", "--quiet", "--detach", corpus.commit]]
  ];
  for (const [step, args] of steps) {
    const result = await git(args, cache);
    if (result.code !== 0) {
      return { ok: false, reason: `git ${step} failed: ${firstLine(result.stderr) || `exit code ${result.code}`}` };
    }
  }
  if (!(await asFetched(folder, corpus.commit, cache))) {
    return { ok: false, reason: `the checkout at ${folder} is not ${corpus.commit} after the fetch` };
  }
  return { ok: true, folder, fromCache: false, seconds: seconds() };
}

/**
 * The paths of a checkout that differ from its commit, the untracked among them and, unless asked otherwise, the
 * ignored: empty when a scan wrote nothing into it. `undefined` when git cannot say.
 */
export async function pathsChanged(folder: string, cache: string, withIgnored = true): Promise<string[] | undefined> {
  const result = await git(["-C", folder, "status", "--porcelain", ...(withIgnored ? ["--ignored"] : []), "--untracked-files=all"], cache);
  if (result.code !== 0) return undefined;
  return result.stdout.split("\n").filter((line) => line.trim() !== "").map((line) => line.slice(3));
}

/** The commit a checkout is at, or `undefined` when git cannot say. */
export async function headOf(folder: string, cache: string): Promise<string | undefined> {
  const result = await git(["-C", folder, "rev-parse", "HEAD"], cache);
  return result.code === 0 ? result.stdout.trim() : undefined;
}

/** The version git gives of itself, or `undefined` when git cannot be run. */
export async function gitVersion(cache: string): Promise<string | undefined> {
  const result = await git(["--version"], cache);
  return result.code === 0 ? result.stdout.trim() : undefined;
}

/** True when the folder is a checkout of exactly `commit` with nothing changed or added. */
async function asFetched(folder: string, commit: string, cache: string): Promise<boolean> {
  try {
    await fs.stat(path.join(folder, ".git"));
  } catch {
    return false;
  }
  if (await headOf(folder, cache) !== commit) return false;
  const changed = await pathsChanged(folder, cache);
  return changed !== undefined && changed.length === 0;
}

/**
 * The environment every git command of the fetch runs with, from this process's and the cache folder alone: the
 * kept variables of {@link KEPT_ENVIRONMENT}, an empty global configuration, no system configuration, no prompt, no
 * askpass, and a home of its own that holds nothing (`<cache>/git-home`, as `HOME`, `USERPROFILE` and
 * `XDG_CONFIG_HOME`). The home is given rather than dropped: without one, curl would look for a `.netrc` in the
 * account's own home and send the credentials it holds for the host (the root's review of 2026-11-27).
 *
 * And the C locale, `LC_ALL=C`, with none of the machine's locale variables. Git sends `Accept-Language` from
 * `LANGUAGE` as written, else from the locale of its messages, which `LC_ALL`, then `LC_MESSAGES`, then `LANG` set,
 * and sends none when that locale is C. `LC_ALL` overrides the other two; `LANGUAGE` it does not, so it is never
 * passed. Git's messages are then English too, so the table's reasons read the same on every machine.
 */
export function gitEnvironment(machine: NodeJS.ProcessEnv, cache: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const [key, value] of Object.entries(machine)) {
    if (KEPT_ENVIRONMENT.test(key)) env[key] = value;
  }
  const home = path.join(cache, GIT_HOME);
  return {
    ...env,
    HOME: home,
    USERPROFILE: home,
    XDG_CONFIG_HOME: home,
    LC_ALL: "C",
    GIT_CONFIG_GLOBAL: path.join(cache, EMPTY_CONFIGURATION),
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_TERMINAL_PROMPT: "0",
    GIT_ASKPASS: "",
    SSH_ASKPASS: "",
    GCM_INTERACTIVE: "never"
  };
}

/** The folder of the cache that is git's home, kept empty. */
const GIT_HOME = "git-home";
/** The file of the cache that is git's global configuration, kept empty. */
const EMPTY_CONFIGURATION = "empty.gitconfig";

/** Runs git with no configuration of this machine's, no prompt, an empty home, and only the environment a fetch needs. */
async function git(args: string[], cache: string): Promise<{ code: number; stdout: string; stderr: string }> {
  await fs.mkdir(cache, { recursive: true });
  await fs.writeFile(path.join(cache, EMPTY_CONFIGURATION), "");
  // Emptied before every command, so that nothing written there, by git or anyone, is read by the next.
  await fs.rm(path.join(cache, GIT_HOME), { recursive: true, force: true });
  await fs.mkdir(path.join(cache, GIT_HOME));
  const env = gitEnvironment(process.env, cache);
  return new Promise((resolve) => {
    const child = spawn("git", [...GIT_SETTINGS, ...args], { env, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8").on("data", (chunk: string) => { stdout += chunk; });
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => { stderr += chunk; });
    child.on("error", (error) => resolve({ code: -1, stdout, stderr: error.message }));
    child.on("close", (code) => resolve({ code: code ?? -1, stdout, stderr }));
  });
}

function firstLine(text: string): string {
  return text.split(/\r?\n/u).find((line) => line.trim() !== "")?.trim() ?? "";
}
