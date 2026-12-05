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
import { randomUUID } from "node:crypto";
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
  return withFetchLock(cache, () => fetchUnlocked(corpus, cache));
}

/** The file of the cache that one fetch at a time holds, naming its process: {@link withFetchLock}. */
const FETCH_LOCK = "fetch.lock";
/** How long a lock may stand before it is taken for one its holder left behind, whatever process it names. */
const STALE_LOCK_MS = 2 * 60 * 60 * 1000;

/**
 * Runs a fetch while holding the cache's lock, so that no two processes (or two calls of one) fetch into one cache at
 * once: until 2026-12-04 two standing runs of one cache, started minutes apart, each found the other's half-made
 * checkout "not as fetched" and removed it under the other's git (ENOTEMPTY, then "unable to get current working
 * directory"), and both shared the cache's git home. The lock is a file made only if it is not there (`wx`), holding
 * the process's id; a lock whose process no longer runs on this machine, or older than {@link STALE_LOCK_MS}, is taken
 * as left behind and removed. Another fetch waits for it, a second at a time.
 */
export async function withFetchLock<T>(cache: string, fetch: () => Promise<T>): Promise<T> {
  await fs.mkdir(cache, { recursive: true });
  const lock = path.join(cache, FETCH_LOCK);
  const stamp = `${process.pid} ${randomUUID()}\n`;
  for (;;) {
    try {
      const handle = await fs.open(lock, "wx");
      try {
        await handle.writeFile(stamp);
      } catch (writeError) {
        await handle.close().catch(() => undefined);
        await fs.rm(lock, { force: true }).catch(() => undefined);
        throw writeError;
      }
      await handle.close();
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      if (await lockLeftBehind(lock)) {
        await fs.rm(lock, { force: true });
        continue;
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
  try {
    return await fetch();
  } finally {
    // Only remove the lock if it still carries our stamp, so a lock reclaimed after a long stall is never removed under its new holder.
    try {
      if (await fs.readFile(lock, "utf8") === stamp) await fs.rm(lock, { force: true });
    } catch {
      // Already gone or unreadable; nothing left to release.
    }
  }
}

/** True for a lock whose process no longer runs, or that has stood longer than {@link STALE_LOCK_MS}. */
async function lockLeftBehind(lock: string): Promise<boolean> {
  let text: string;
  let modified: number;
  try {
    text = await fs.readFile(lock, "utf8");
    modified = (await fs.stat(lock)).mtimeMs;
  } catch {
    return false;
  }
  if (Date.now() - modified > STALE_LOCK_MS) return true;
  const pid = Number.parseInt(text.trim().split(/\s+/u)[0] ?? "", 10);
  if (!Number.isInteger(pid) || pid <= 0) return Date.now() - modified > 5000;
  try {
    process.kill(pid, 0);
    return false;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "ESRCH";
  }
}

async function fetchUnlocked(corpus: { name: string; url: string; commit: string }, cache: string): Promise<FetchOutcome> {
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
  return withFetchLock(cache, () => pathsChangedUnlocked(folder, cache, withIgnored));
}

async function pathsChangedUnlocked(folder: string, cache: string, withIgnored = true): Promise<string[] | undefined> {
  const result = await git(["-C", folder, "status", "--porcelain", ...(withIgnored ? ["--ignored"] : []), "--untracked-files=all"], cache);
  if (result.code !== 0) return undefined;
  return result.stdout.split("\n").filter((line) => line.trim() !== "").map((line) => line.slice(3));
}

/** The commit a checkout is at, or `undefined` when git cannot say. */
export async function headOf(folder: string, cache: string): Promise<string | undefined> {
  return withFetchLock(cache, () => headOfUnlocked(folder, cache));
}

async function headOfUnlocked(folder: string, cache: string): Promise<string | undefined> {
  const result = await git(["-C", folder, "rev-parse", "HEAD"], cache);
  return result.code === 0 ? result.stdout.trim() : undefined;
}

/** The version git gives of itself, or `undefined` when git cannot be run. */
export async function gitVersion(cache: string): Promise<string | undefined> {
  return withFetchLock(cache, async () => {
    const result = await git(["--version"], cache);
    return result.code === 0 ? result.stdout.trim() : undefined;
  });
}

/** True when the folder is a checkout of exactly `commit` with nothing changed or added. */
async function asFetched(folder: string, commit: string, cache: string): Promise<boolean> {
  try {
    await fs.stat(path.join(folder, ".git"));
  } catch {
    return false;
  }
  if (await headOfUnlocked(folder, cache) !== commit) return false;
  const changed = await pathsChangedUnlocked(folder, cache);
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
  await fs.mkdir(path.join(cache, GIT_HOME), { recursive: true });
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
