/**
 * Shared CLI helpers for reading a stored-form (`.fpk`) scan file, deriving its
 * {@link LiveDocGraph}, and resolving workspace configuration without requiring
 * checked-in Markdown Live Docs on disk.
 *
 * @module
 */
import * as fs from "node:fs/promises";

import {
  DEFAULT_LIVE_DOCUMENTATION_CONFIG,
  normalizeLiveDocumentationConfig,
  parseLiveDocumentationConfigBytes,
  type LiveDocumentationConfig,
  type LiveDocumentationConfigInput
} from "@live-documentation/engine/config/liveDocumentationConfig";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { graphOf, readScan, type Scan } from "@live-documentation/stored-form";

import { invocationFolder, readConfiguration, typedPath, workspaceFolder } from "./cli";

/** Verified `.fpk` scan bytes and decoded scan returned by {@link readStoredFormFile}. */
export interface LoadedStoredFormFile {
  /** Absolute path to the `.fpk` file, resolved from the invocation folder. */
  storedFormPath: string;
  /** Raw `.fpk` file bytes as a `Uint8Array`. */
  rawBytes: Uint8Array;
  /** Decoded and hash-verified scan with its canonical content name. */
  scan: Scan & { name: string };
}

/** Verified `.fpk` scan plus its derived {@link LiveDocGraph}, returned by {@link readStoredFormGraph}. */
export interface LoadedStoredFormGraph extends LoadedStoredFormFile {
  /** Graph derived directly from {@link scan}. */
  graph: LiveDocGraph;
}

/** Workspace root and normalized configuration derived for a stored-form graph. */
export interface StoredFormConfigResult {
  /** Explicit `--workspace` folder when given, otherwise {@link invocationFolder}. */
  workspaceRoot: string;
  /** Normalized configuration seeded with the scan's document location. */
  config: LiveDocumentationConfig;
}

/**
 * Reads and verifies a stored-form (`.fpk`) scan file from disk.
 *
 * Resolves `fromStoredForm` relative to {@link invocationFolder}, reads its bytes,
 * and validates every section hash and fact through {@link readScan}.
 */
export async function readStoredFormFile(fromStoredForm: string): Promise<LoadedStoredFormFile> {
  const storedFormPath = typedPath(fromStoredForm);
  let rawBuffer: Buffer;
  try {
    rawBuffer = await fs.readFile(storedFormPath);
  } catch (error) {
    throw new Error(
      `cannot read stored form at ${storedFormPath}: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error }
    );
  }
  const rawBytes = new Uint8Array(rawBuffer.buffer, rawBuffer.byteOffset, rawBuffer.byteLength);
  const read = await readScan(rawBytes);
  if (!read.ok) {
    throw new Error(`cannot read stored form at ${storedFormPath}: ${read.reason}`);
  }
  return { storedFormPath, rawBytes, scan: read.value };
}

/**
 * Reads a stored-form (`.fpk`) scan file and derives its {@link LiveDocGraph}.
 */
export async function readStoredFormGraph(fromStoredForm: string): Promise<LoadedStoredFormGraph> {
  const loaded = await readStoredFormFile(fromStoredForm);
  const graph = graphOf(loaded.scan) as unknown as LiveDocGraph;
  return { ...loaded, graph };
}

/**
 * Resolves workspace root and {@link LiveDocumentationConfig} for commands reading
 * directly from a stored-form scan.
 *
 * Does not fail when run outside a configured workspace: when neither `--workspace`
 * nor `--config` is passed, uses {@link invocationFolder} and the scan's own
 * `root`, `baseLayer`, and `extension`.
 */
export async function configForStoredForm(
  graph: Pick<LiveDocGraph, "root" | "baseLayer" | "extension">,
  options: { workspace?: string; configPath?: string }
): Promise<StoredFormConfigResult> {
  let workspaceRoot: string;
  let configInput: LiveDocumentationConfigInput = {};

  if (options.workspace !== undefined) {
    workspaceRoot = workspaceFolder(options.workspace);
    configInput = await readConfiguration(workspaceRoot, options.configPath);
  } else if (options.configPath !== undefined) {
    workspaceRoot = invocationFolder();
    const configFile = typedPath(options.configPath);
    try {
      configInput = parseLiveDocumentationConfigBytes(await fs.readFile(configFile));
    } catch (error) {
      throw new Error(
        `cannot read the configuration at ${configFile}: ${error instanceof Error ? error.message : String(error)}`,
        { cause: error }
      );
    }
  } else {
    workspaceRoot = invocationFolder();
  }

  const config = normalizeLiveDocumentationConfig({
    ...DEFAULT_LIVE_DOCUMENTATION_CONFIG,
    root: graph.root,
    baseLayer: graph.baseLayer,
    extension: graph.extension,
    ...configInput
  });

  return { workspaceRoot, config };
}
