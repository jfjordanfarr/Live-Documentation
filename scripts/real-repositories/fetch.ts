/**
 * Fetches one pinned corpus: an anonymous, shallow fetch of exactly its commit into a cache folder of its own.
 *
 * Git is run with none of this machine's configuration (no user, no credential helper, no extra header, no rewritten
 * address), with no terminal to prompt on and with the environment cut to what a fetch needs, so that a request
 * carries git's own user agent and nothing of this project or its owner. The checkout is the same bytes on every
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

/** The environment variables a fetch keeps: where programs and temporary files are, and a proxy the machine needs. */
const KEPT_ENVIRONMENT = /^(?:PATH|PATHEXT|SYSTEMROOT|SYSTEMDRIVE|WINDIR|COMSPEC|TEMP|TMP|TMPDIR|HOME|USERPROFILE|LANG|LC_ALL|(?:HTTPS?|ALL|NO)_PROXY)$/iu;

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

/** Runs git with no configuration of this machine's, no prompt, and only the environment a fetch needs. */
async function git(args: string[], cache: string): Promise<{ code: number; stdout: string; stderr: string }> {
  const emptyConfiguration = path.join(cache, "empty.gitconfig");
  await fs.mkdir(cache, { recursive: true });
  await fs.writeFile(emptyConfiguration, "", { flag: "a" });
  const env: NodeJS.ProcessEnv = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (KEPT_ENVIRONMENT.test(key)) env[key] = value;
  }
  Object.assign(env, {
    GIT_CONFIG_GLOBAL: emptyConfiguration,
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_TERMINAL_PROMPT: "0",
    GIT_ASKPASS: "",
    SSH_ASKPASS: "",
    GCM_INTERACTIVE: "never"
  });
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
