/**
 * A fixture is read in place and copied before anything runs over it. Build outputs
 * that a compiler or an indexer leaves behind are never part of a fixture, and neither
 * copy nor listing includes them.
 */
import * as fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * What a build, a package manager or an indexer leaves in a working copy, which git ignores and a fresh checkout does
 * not hold. An editor makes some of it unasked: the C# extension's design-time builds keep `obj` beside every project
 * of the C# samples in a checkout it has opened.
 */
export const BUILD_OUTPUT = new Set(["bin", "obj", "target", "node_modules", "__pycache__", "index.scip"]);

/** What is never part of a fixture: build outputs, and its own `expected/` directory. */
export const NOT_FIXTURE = new Set([...BUILD_OUTPUT, "expected"]);

function isUnderWindowsDir(candidate: string, ancestor: string | undefined): boolean {
  if (!ancestor) return false;
  const norm = (value: string): string => value.replace(/\\/gu, "/").replace(/\/+$/u, "").toLowerCase();
  const target = norm(candidate);
  const base = norm(ancestor);
  return target === base || target.startsWith(`${base}/`);
}

/**
 * Whether `candidate` falls inside Windows' `AppData\Local` or `AppData\Roaming` trees, which full Chromium/Edge
 * (`ChromeFileSystemAccessPermissionContext::kBlockedPaths`, `DIR_LOCAL_APP_DATA` / `DIR_APP_DATA` with
 * `BlockType::kBlockAllChildren`) blocks from `DataTransferItem.getAsFileSystemHandle()` with a modal dialog that
 * hangs forever in headless mode.
 */
function isBlockedByWindowsFsa(candidate: string, env: NodeJS.ProcessEnv): boolean {
  if (isUnderWindowsDir(candidate, env.LOCALAPPDATA) || isUnderWindowsDir(candidate, env.APPDATA)) {
    return true;
  }
  return /(?:^|\/)appdata\/(?:local|roaming)(?:\/|$)/iu.test(candidate.replace(/\\/gu, "/"));
}

/**
 * Pure resolution of a temporary root outside Chromium/Edge's File System Access sensitive-directory blocklist.
 *
 * On POSIX returns `tmpdir` unchanged. On Windows, `os.tmpdir()` defaults to `C:\Users\<user>\AppData\Local\Temp`
 * (blocked by `DIR_LOCAL_APP_DATA`), so prefers `RUNNER_TEMP` (e.g. `D:\a\_temp` on GitHub Actions) or a plain
 * subfolder under `os.homedir()` (`DIR_HOME` uses `kDontBlockChildren` and lies outside the git checkout).
 */
export function resolveDropSafeTempRoot(options?: {
  platform?: NodeJS.Platform;
  env?: NodeJS.ProcessEnv;
  tmpdir?: string;
  homedir?: string;
}): string {
  const platform = options?.platform ?? process.platform;
  const env = options?.env ?? process.env;
  const tmpdir = options?.tmpdir ?? os.tmpdir();
  if (platform !== "win32") return tmpdir;
  const runnerTemp = env.RUNNER_TEMP?.trim();
  if (runnerTemp && !isBlockedByWindowsFsa(runnerTemp, env)) return runnerTemp;
  if (!isBlockedByWindowsFsa(tmpdir, env)) return tmpdir;
  const homedir = options?.homedir ?? os.homedir();
  return path.win32.join(homedir, "live-documentation-tmp");
}

/** Ensures and returns a temporary directory outside Chromium/Edge's File System Access sensitive-path blocklist. */
export function dropSafeTempRoot(): string {
  const root = resolveDropSafeTempRoot();
  fs.mkdirSync(root, { recursive: true });
  return root;
}

/** Copies the fixture, minus build outputs and its own `expected/` directory, to a fresh temporary directory. */
export function copyFixture(fixtureDir: string, prefix: string): string {
  const workDir = fs.mkdtempSync(path.join(dropSafeTempRoot(), prefix));
  fs.cpSync(fixtureDir, workDir, {
    recursive: true,
    filter:    (source) => !NOT_FIXTURE.has(path.basename(source))
  });
  return workDir;
}

/** Every file of the fixture as a POSIX path relative to its root, minus build outputs and `expected/`. */
export function listFixtureFiles(fixtureDir: string): string[] {
  const files: string[] = [];
  const walk = (relative: string): void => {
    for (const entry of fs.readdirSync(path.join(fixtureDir, relative), { withFileTypes: true })) {
      if (NOT_FIXTURE.has(entry.name)) continue;
      const entryPath = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(entryPath);
      } else {
        files.push(entryPath);
      }
    }
  };
  walk("");
  return files.sort();
}
