/**
 * Runtime helpers shared by Node modules that run both unbundled (from the checkout
 * under `tsx` or Vitest) and inside the compiled standalone CLI (`dist/cli/live-documentation.cjs`
 * built by `scripts/build-cli.mjs`).
 *
 * Keeps `__LIVE_DOCS_CLI_BUNDLE__` detection, symlink-safe `realpathSync(__filename)`
 * lookup of the sibling `assets/` directory, embedded package versions, and bundled
 * code fingerprinting in one Node-only place. Never import this module from browser-bound
 * engine or generator core modules.
 *
 * @module
 */
import { createHash } from "node:crypto";
import { readFileSync, realpathSync, statSync } from "node:fs";
import path from "node:path";

import { throwIfMachineFailure } from "./sourceText";

declare const __LIVE_DOCS_CLI_BUNDLE__: boolean | undefined;
declare const __LIVE_DOCS_PACKAGE_VERSIONS__: Readonly<Record<string, string>> | undefined;
declare const __LIVE_DOCS_READING_CODE__: Readonly<Record<"summary" | "sequence", string>> | undefined;

/** The 8 language grammars bundled beside the `web-tree-sitter` runtime inside `assets/grammars/`. */
export const BUNDLED_GRAMMAR_LANGUAGES: readonly string[] = [
  "powershell",
  "c-sharp",
  "cpp",
  "go",
  "java",
  "python",
  "ruby",
  "rust"
];

/**
 * Whether this module is executing inside the compiled standalone CLI bundle (`scripts/build-cli.mjs`).
 * Returns `false` when running unbundled source or compiled package files via `tsx`, Node, or Vitest.
 */
export function isBundledCli(): boolean {
  return typeof __LIVE_DOCS_CLI_BUNDLE__ !== "undefined" && __LIVE_DOCS_CLI_BUNDLE__ === true;
}

/** The command to make a scan or its history, as run from an installed CLI or a checkout. */
export function scanCommand(task: "generate" | "history" = "generate"): string {
  if (!isBundledCli()) return `npm run live-documentation:${task}`;
  return task === "history" ? "live-documentation scan history" : "live-documentation scan";
}

/**
 * Returns the canonical real path of the executing CLI bundle (`realpathSync(__filename)`),
 * following symlinks such as `node_modules/.bin/live-documentation` or global install links.
 */
export function bundledCliFile(): string {
  if (!isBundledCli()) {
    throw new Error("bundledCliFile() was called outside the compiled CLI bundle.");
  }
  return realpathSync(__filename);
}

/**
 * Returns the sibling `assets/` directory next to the executing CLI bundle, throwing one plain-English
 * error when `assets/` (or its `manifest.json`) is missing (for example when `live-documentation.cjs`
 * was copied without its sibling `assets/` folder).
 */
export function bundledAssetsDir(commandLabel?: string): string {
  const cliFile = bundledCliFile();
  const assetsDir = path.join(path.dirname(cliFile), "assets");
  const manifestFile = path.join(assetsDir, "manifest.json");
  let manifestPresent = false;
  try {
    manifestPresent = statSync(manifestFile).isFile();
  } catch (error) {
    throwIfMachineFailure(error);
  }
  if (!manifestPresent) {
    const prefix = commandLabel ? `Cannot run ${commandLabel}: ` : "";
    throw new Error(
      `${prefix}missing required sibling "assets" directory at ${assetsDir} (expected beside ${cliFile}). Copy the entire dist/cli/ folder (both ${path.basename(cliFile)} and assets/) together.`
    );
  }
  return assetsDir;
}

/**
 * Reads the package version injected into the compiled CLI bundle for one of the workspace packages
 * (`engine`, `generator`, `explorer`, `stored-form`), or `undefined` when running unbundled.
 */
export function embeddedPackageVersion(packageName: string): string | undefined {
  if (typeof __LIVE_DOCS_PACKAGE_VERSIONS__ === "object" && __LIVE_DOCS_PACKAGE_VERSIONS__ !== null) {
    return __LIVE_DOCS_PACKAGE_VERSIONS__[packageName];
  }
  return undefined;
}

let cachedBundleHash: string | undefined;

/**
 * Computes a deterministic 64-character SHA-256 hex digest covering the compiled CLI bundle bytes
 * and its sibling `assets/manifest.json` bytes. Cached once per process so the extraction cache and
 * history identity both invalidate whenever the bundle or its pre-built assets change.
 */
export function bundledCliCodeHash(commandLabel?: string): string {
  if (cachedBundleHash !== undefined) {
    return cachedBundleHash;
  }
  const cliFile = bundledCliFile();
  const assetsDir = bundledAssetsDir(commandLabel);
  const hash = createHash("sha256");
  hash.update("cli\0");
  hash.update(readFileSync(cliFile));
  hash.update("\0manifest\0");
  hash.update(readFileSync(path.join(assetsDir, "manifest.json")));
  hash.update("\0");
  cachedBundleHash = hash.digest("hex");
  return cachedBundleHash;
}

/**
 * A digest of that part of the bundle which reads a folder: `summary` of the code that makes a file's facts and a change's
 * summary, `sequence` of that and of what puts summaries in a row. `scripts/build-cli.mjs` works both out and writes them in.
 *
 * What was read of a folder and of its past is kept under this and not under the whole bundle's hash. Until 2026-12-31 it was
 * kept under that, and a button moved in the Explorer made the tool read every history anew, which takes hours.
 */
export function bundledReadingCode(part: "summary" | "sequence"): string {
  const code = typeof __LIVE_DOCS_READING_CODE__ === "undefined" ? undefined : __LIVE_DOCS_READING_CODE__[part];
  if (code === undefined || !/^[0-9a-f]{64}$/u.test(code)) throw new Error("Compiled CLI bundle is missing the digest of the code that reads a folder.");
  return code;
}
