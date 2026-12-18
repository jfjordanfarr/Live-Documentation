/**
 * Node-defaulted entry point for the Live Documentation generation pipeline.
 *
 * @remarks
 * Wraps the pure host-driven generator core (`generatorCore.ts`) with Node's disk host (`NODE_FILE_HOST`), grammar
 * loader (`NODE_GRAMMAR_HOST`), git port (`NODE_GIT_HOST`), and ancestor scan probe (`nodeScansAbove`), and atomically
 * persists the verified compact binary stored form (`<root>/scan.fpk` by default). Browser hosts import `runLiveDocs`
 * from `generatorCore.ts` directly and never pull in Node's git, filesystem, or grammar disk loaders.
 *
 * @module
 */
import * as fs from "node:fs/promises";
import path from "node:path";

import { LIVE_DOCUMENTATION_CONFIG_FILENAME, normalizeLiveDocumentationConfig, storedFormPath } from "@live-documentation/engine/config/liveDocumentationConfig";
import { analyzeSourceFile } from "@live-documentation/engine/live-docs/core";
import type { ExtractionCacheStore } from "@live-documentation/engine/tooling/extractionCache";
import { gitIgnored } from "@live-documentation/engine/tooling/gitIgnored";
import { NODE_GIT_HOST } from "@live-documentation/engine/tooling/nodeGitHost";
import { NODE_GRAMMAR_HOST } from "@live-documentation/engine/tooling/nodeGrammars";
import { assertNoSymlinkWithin, NODE_FILE_HOST, registerNodeDiskFallback } from "@live-documentation/engine/tooling/nodeHost";
import { normalizeWorkspacePath } from "@live-documentation/engine/tooling/pathUtils";
import { throwIfMachineFailure } from "@live-documentation/engine/tooling/sourceText";
import type { FileHost } from "@live-documentation/engine/tooling/workspaceFiles";
import { readScan } from "@live-documentation/stored-form";

import {
  runLiveDocs,
  scanMarkers,
  type GenerateLiveDocsOptions,
  type LiveDocGeneratorLogger,
  type LiveDocGeneratorResult,
  type ScanProgressEvent,
  type SourceReadings,
  type StoredFormOutputOptions
} from "./generatorCore";
import { computeExtractionToolKey, createNodeExtractionCacheStore } from "./nodeExtractionCache";

export { computeExtractionToolKey, createNodeExtractionCacheStore };

export type {
  GenerateLiveDocsOptions,
  LiveDocGeneratorLogger,
  LiveDocGeneratorResult,
  ScanProgressEvent,
  SourceReadings,
  StoredFormOutputOptions
};

/**
 * Entry point for the Live Documentation generation pipeline on Node.
 *
 * Discovers all workspace files matching the configured globs, analyses each for
 * public symbols and dependencies, emits compact binary stored-form facts, and
 * (unless `dryRun` or `storedFormPath: false`) atomically writes and verifies
 * `<root>/scan.fpk` (or `options.storedFormPath`).
 *
 * @param options - Generation configuration including workspace root, config overrides, and logger.
 */
export async function generateLiveDocs(
  options: GenerateLiveDocsOptions
): Promise<LiveDocGeneratorResult> {
  registerNodeDiskFallback();
  const workspaceRoot = path.resolve(options.workspaceRoot);
  const normalizedConfig = normalizeLiveDocumentationConfig(options.config);
  const baseHost = options.host ?? NODE_FILE_HOST;

  const targetFpkPath: string | false =
    options.storedFormPath === false
      ? false
      : options.storedFormPath !== undefined
        ? path.resolve(workspaceRoot, options.storedFormPath)
        : path.resolve(storedFormPath(workspaceRoot, normalizedConfig));

  const targetInsideWorkspace = targetFpkPath !== false && isInsideWorkspace(workspaceRoot, targetFpkPath);
  if (targetInsideWorkspace) {
    await assertNoSymlinkWithin(workspaceRoot, targetFpkPath, "the stored form", "so the scan would be written outside the folder it scans");
  }
  const defaultCachePath = path.join(workspaceRoot, normalizedConfig.root, "cache", "extraction-v1.json");
  let cacheStore: ExtractionCacheStore | undefined;
  if (options.cache === false) {
    cacheStore = undefined;
  } else if (typeof options.cache === "object" && options.cache !== null) {
    cacheStore = options.cache;
  } else if (typeof options.cache === "string") {
    const cacheFile = path.resolve(workspaceRoot, options.cache);
    if (isInsideWorkspace(workspaceRoot, cacheFile)) {
      await assertNoSymlinkWithin(workspaceRoot, cacheFile, "the extraction cache");
      cacheStore = createNodeExtractionCacheStore(cacheFile, { workspaceRoot });
    } else {
      cacheStore = createNodeExtractionCacheStore(cacheFile);
    }
  } else if (options.cache === true) {
    if (baseHost.cache) {
      cacheStore = baseHost.cache;
    } else {
      await assertNoSymlinkWithin(workspaceRoot, defaultCachePath, "the extraction cache");
      cacheStore = createNodeExtractionCacheStore(defaultCachePath, { workspaceRoot });
    }
  } else if (baseHost.cache) {
    cacheStore = baseHost.cache;
  } else if (!options.host) {
    // When scanning into an external `.fpk` (or in memory with `storedFormPath: false`), never create a new
    // `<root>/cache/` folder inside an untouched workspace lacking `.live-documentation.config.json` or `<root>`.
    const writeWorkspaceCache = targetInsideWorkspace
      || await pathExists(path.join(workspaceRoot, LIVE_DOCUMENTATION_CONFIG_FILENAME))
      || await pathExists(path.join(workspaceRoot, normalizedConfig.root));
    if (writeWorkspaceCache) {
      await assertNoSymlinkWithin(workspaceRoot, defaultCachePath, "the extraction cache");
      cacheStore = createNodeExtractionCacheStore(defaultCachePath, { workspaceRoot });
    }
  }

  const host: FileHost = {
    ...baseHost,
    grammars: baseHost.grammars ?? NODE_GRAMMAR_HOST,
    git: options.host && "git" in options.host ? options.host.git : NODE_GIT_HOST,
    scansAbove: options.host && "scansAbove" in options.host ? options.host.scansAbove : nodeScansAbove,
    cache: cacheStore
  };

  const result = await runLiveDocs({
    ...options,
    workspaceRoot,
    host,
    cache: cacheStore ?? false,
    analyze: analyzeSourceFile
  });

  if (!options.dryRun && targetFpkPath !== false) {
    const verified = await readScan(result.storedFormBytes);
    if (!verified.ok) {
      throw new Error(`Live Documentation wrote a stored form that its own reader refuses: ${verified.reason}`);
    }
    await writeFileAtomically(targetFpkPath, result.storedFormBytes);
    const readBackRaw = await fs.readFile(targetFpkPath);
    const readBack = await readScan(new Uint8Array(readBackRaw.buffer, readBackRaw.byteOffset, readBackRaw.byteLength));
    if (!readBack.ok) {
      throw new Error(`Stored form written to ${targetFpkPath} failed read-back verification: ${readBack.reason}`);
    }
    return { ...result, storedFormPath: targetFpkPath };
  }

  return result;
}

/** Writes `bytes` to `targetPath` via a sibling temporary file and atomic rename. */
async function writeFileAtomically(targetPath: string, bytes: Uint8Array): Promise<void> {
  const dir = path.dirname(targetPath);
  await fs.mkdir(dir, { recursive: true });
  const tempPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
  try {
    await fs.writeFile(tempPath, bytes, { flag: "wx" });
    await fs.rename(tempPath, targetPath);
  } catch (error) {
    await fs.rm(tempPath, { force: true }).catch(() => undefined);
    throw error;
  }
}

function isInsideWorkspace(workspaceRoot: string, targetPath: string): boolean {
  const relative = path.relative(workspaceRoot, targetPath);
  return relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative);
}

/** The ancestor folders that are scans of their own: a stored-form scan or a configuration file of this tool above the workspace. */
async function nodeScansAbove(
  workspaceRoot: string,
  config: { root: string }
): Promise<string[]> {
  const found: string[] = [];
  // Normalize with Node's native path.resolve so Windows warnings print native `\` separators instead of enginePath's `/`.
  const nativeRoot = path.resolve(workspaceRoot);
  let current = path.dirname(nativeRoot);
  for (let depth = 0; depth < 64 && current !== path.dirname(current); depth += 1) {
    // A folder the scan above has git ignore is no part of that scan's map, so this one does not lie inside it.
    const here = normalizeWorkspacePath(path.relative(current, nativeRoot));
    if (await isScan(current, config) && !gitIgnored(current, [here])?.has(here)) {
      found.push(current);
    }
    current = path.dirname(current);
  }
  return found;
}

/** Whether a file or folder exists on disk; machine failures propagate rather than answering false. */
async function pathExists(candidate: string): Promise<boolean> {
  try {
    await fs.stat(candidate);
    return true;
  } catch (error) {
    throwIfMachineFailure(error);
    return false;
  }
}

/** Whether a folder above the workspace is a scan of its own; a probe that fails for a cause of the machine's stops the run rather than read as no scan (since 2026-11-20). */
async function isScan(folder: string, config: { root: string }): Promise<boolean> {
  const { scanFile, configurationFile } = scanMarkers(config);
  for (const candidate of [path.join(folder, scanFile), path.join(folder, configurationFile)]) {
    try {
      await fs.stat(candidate);
      return true;
    } catch (error) {
      throwIfMachineFailure(error);
    }
  }
  return false;
}
