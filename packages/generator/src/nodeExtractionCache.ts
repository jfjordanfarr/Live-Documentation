/**
 * Node.js disk persistence (atomic temp-file rename, corrupt-file recovery,
 * self-ignoring `cache/.gitignore`) and Git-free tool-identity fingerprinting
 * for the per-file extraction cache.
 *
 * Lives in `packages/generator` rather than `packages/engine` or `generatorCore.ts`
 * so browser bundles never pull in `node:*` modules. The tool fingerprint hashes
 * the cache format version, Node Unicode runtime, engine/generator/stored-form
 * code, and `.wasm` grammars without invoking Git—so invalidation works alike in
 * CI, TFS, extracted tarballs, and local Git checkouts.
 */

import * as crypto from "node:crypto";
import * as fsSync from "node:fs";
import * as fs from "node:fs/promises";
import path from "node:path";

import { bundledReadingCode, isBundledCli } from "@live-documentation/engine/tooling/cliBundle";
import {
  EXTRACTION_CACHE_FORMAT_VERSION,
  type ExtractionCacheStore,
  type SerializedExtractionCache
} from "@live-documentation/engine/tooling/extractionCache";
import { assertNoSymlinkWithin } from "@live-documentation/engine/tooling/nodeHost";
import { throwIfMachineFailure } from "@live-documentation/engine/tooling/sourceText";

const CACHE_GITIGNORE = "# Written by Live Documentation: per-file extraction cache, derived locally and never committed.\n*\n";

let cachedToolKey: string | undefined;

function compareCodepoints(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function shouldSkipToolFile(relativePath: string): boolean {
  const normalized = relativePath.replace(/\\/gu, "/");
  if (normalized === "history" || normalized.startsWith("history/") || normalized.includes("/history/")) {
    return true;
  }
  const base = path.posix.basename(normalized);
  if (
    base.endsWith(".test.ts")
    || base.endsWith(".test.js")
    || base.endsWith(".spec.ts")
    || base.endsWith(".spec.js")
    || base.endsWith(".d.ts")
    || base.endsWith(".map")
    || base.endsWith(".tsbuildinfo")
  ) {
    return true;
  }
  return false;
}

function hashDirectoryFiles(hash: crypto.Hash, label: string, rootDir: string, filter?: (rel: string) => boolean): void {
  const files: string[] = [];
  const walk = (dir: string, prefix: string): void => {
    let entries: fsSync.Dirent[];
    try {
      entries = fsSync.readdirSync(dir, { withFileTypes: true });
    } catch (error) {
      throwIfMachineFailure(error);
      return;
    }
    entries.sort((left, right) => compareCodepoints(left.name, right.name));
    for (const entry of entries) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (shouldSkipToolFile(rel)) continue;
        walk(path.join(dir, entry.name), rel);
      } else if (entry.isFile()) {
        if (shouldSkipToolFile(rel)) continue;
        if (filter && !filter(rel)) continue;
        files.push(rel);
      }
    }
  };
  walk(rootDir, "");
  files.sort(compareCodepoints);
  for (const rel of files) {
    hash.update(`${label}:${rel}\0`);
    hash.update(fsSync.readFileSync(path.join(rootDir, rel)));
    hash.update("\0");
  }
}

function hashSingleFile(hash: crypto.Hash, label: string, filePath: string): void {
  let bytes: Buffer;
  try {
    bytes = fsSync.readFileSync(filePath);
  } catch (error) {
    throwIfMachineFailure(error);
    return;
  }
  hash.update(`${label}\0`);
  hash.update(bytes);
  hash.update("\0");
}

function resolvePackageDir(packageJsonSpecifier: string): string | undefined {
  try {
    return path.dirname(require.resolve(packageJsonSpecifier));
  } catch {
    return undefined;
  }
}

/**
 * Computes a deterministic, Git-free fingerprint of the active Live Documentation extraction code, grammars,
 * cache format version, and Node Unicode runtime. Cached once per process.
 */
export function computeExtractionToolKey(): string {
  if (cachedToolKey !== undefined) {
    return cachedToolKey;
  }

  const hash = crypto.createHash("sha256");
  hash.update(`format:${EXTRACTION_CACHE_FORMAT_VERSION}\0`);
  hash.update(`unicode:${process.versions.unicode ?? "unknown"}\0`);

  if (isBundledCli()) {
    hash.update(`bundle:${bundledReadingCode("summary")}\0`);
    cachedToolKey = hash.digest("hex");
    return cachedToolKey;
  }

  const generatorDir = path.resolve(__dirname, "..");
  const engineDir = resolvePackageDir("@live-documentation/engine/package.json") ?? path.resolve(generatorDir, "../engine");
  const storedFormDir = resolvePackageDir("@live-documentation/stored-form/package.json") ?? path.resolve(generatorDir, "../stored-form");

  const packages: Array<{ name: string; dir: string; includeGrammars?: boolean }> = [
    { name: "engine", dir: engineDir, includeGrammars: true },
    { name: "generator", dir: generatorDir },
    { name: "stored-form", dir: storedFormDir }
  ];

  for (const pkg of packages) {
    hashSingleFile(hash, `${pkg.name}/package.json`, path.join(pkg.dir, "package.json"));
    hashDirectoryFiles(hash, `${pkg.name}/src`, path.join(pkg.dir, "src"));
    hashDirectoryFiles(hash, `${pkg.name}/dist`, path.join(pkg.dir, "dist"));
    if (pkg.includeGrammars) {
      hashDirectoryFiles(hash, `${pkg.name}/grammars`, path.join(pkg.dir, "grammars"), (rel) => rel.endsWith(".wasm"));
    }
  }

  cachedToolKey = hash.digest("hex");
  return cachedToolKey;
}

/** Node.js SHA-256 hex digest over raw bytes using `node:crypto`. */
export function nodeSha256Hex(bytes: Uint8Array): string {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

/** Options for {@link createNodeExtractionCacheStore}. */
export interface NodeExtractionCacheStoreOptions {
  /** Override the computed tool key (useful for deterministic invalidation tests). */
  toolKey?: string;
  /** When set, refuse reading or writing the cache (or its `.gitignore`) through any symlink beneath this workspace root. */
  workspaceRoot?: string;
}

/**
 * Creates a disk-backed {@link ExtractionCacheStore} reading and atomically writing a JSON cache file.
 * Recovers silently from absent, unreadable, or corrupt cache files on `load()`, and writes a self-ignoring
 * `.gitignore` when creating a `cache/` directory.
 */
export function createNodeExtractionCacheStore(
  cacheFilePath: string,
  options?: NodeExtractionCacheStoreOptions
): ExtractionCacheStore {
  const resolvedPath = path.resolve(cacheFilePath);
  const workspaceRoot = options?.workspaceRoot !== undefined ? path.resolve(options.workspaceRoot) : undefined;
  const toolKey = options?.toolKey ?? computeExtractionToolKey();

  return {
    toolKey,
    hashBytes: nodeSha256Hex,

    async load(): Promise<SerializedExtractionCache | undefined> {
      if (workspaceRoot !== undefined) {
        await assertNoSymlinkWithin(workspaceRoot, resolvedPath, "the extraction cache");
      }
      let text: string;
      try {
        text = await fs.readFile(resolvedPath, "utf8");
      } catch (error) {
        throwIfMachineFailure(error);
        return undefined;
      }

      try {
        const parsed: unknown = JSON.parse(text);
        if (
          typeof parsed !== "object"
          || parsed === null
          || Array.isArray(parsed)
        ) {
          return undefined;
        }
        const record = parsed as Record<string, unknown>;
        if (
          record.formatVersion !== EXTRACTION_CACHE_FORMAT_VERSION
          || typeof record.toolKey !== "string"
          || typeof record.savedAtMs !== "number"
          || !Number.isFinite(record.savedAtMs)
          || typeof record.entries !== "object"
          || record.entries === null
          || Array.isArray(record.entries)
        ) {
          return undefined;
        }
        return parsed as SerializedExtractionCache;
      } catch {
        return undefined;
      }
    },

    async save(cache: SerializedExtractionCache): Promise<void> {
      const dir = path.dirname(resolvedPath);
      if (workspaceRoot !== undefined) {
        await assertNoSymlinkWithin(workspaceRoot, resolvedPath, "the extraction cache");
        if (path.basename(dir) === "cache") {
          await assertNoSymlinkWithin(workspaceRoot, path.join(dir, ".gitignore"), "the extraction cache .gitignore");
        }
      }
      await fs.mkdir(dir, { recursive: true });

      if (path.basename(dir) === "cache") {
        await fs.writeFile(path.join(dir, ".gitignore"), CACHE_GITIGNORE, { flag: "wx" }).catch((error: unknown) => {
          const code = (error as NodeJS.ErrnoException).code;
          if (code !== "EEXIST") throw error;
        });
      }

      const tempPath = `${resolvedPath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`;
      try {
        await fs.writeFile(tempPath, JSON.stringify(cache), { encoding: "utf8", flag: "wx" });
        await fs.rename(tempPath, resolvedPath);
      } catch (error) {
        await fs.unlink(tempPath).catch(() => undefined);
        throw error;
      }
    }
  };
}
