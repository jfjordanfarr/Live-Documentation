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
  storedFormPath,
  type LiveDocumentationConfig,
  type LiveDocumentationConfigInput
} from "@live-documentation/engine/config/liveDocumentationConfig";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { realPathWithin } from "@live-documentation/engine/tooling/nodeHost";
import { graphOf, readScan, type Scan } from "@live-documentation/stored-form";

import { invocationFolder, readConfiguration, scanCommand, typedPath, workspaceFolder } from "./cli";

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
 * Lint and export need the stored files themselves. As for the graph reader, only a scan the person
 * names outright may lie outside the workspace. Open the checked real path for an inferred scan.
 */
export async function readCommandScan(options: {
  fromStoredForm?: string;
  workspace?: string;
  configPath?: string;
  root?: string;
}): Promise<LoadedStoredFormFile> {
  if (options.fromStoredForm !== undefined) return readStoredFormFile(options.fromStoredForm);
  const workspaceRoot = workspaceFolder(options.workspace);
  const config = normalizeLiveDocumentationConfig({
    ...DEFAULT_LIVE_DOCUMENTATION_CONFIG,
    ...await readConfiguration(workspaceRoot, options.configPath),
    ...(options.root ? { root: options.root } : {})
  });
  const file = storedFormPath(workspaceRoot, config);
  let real: string | undefined;
  try {
    real = await realPathWithin(workspaceRoot, file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    throw new Error(`No scan found at ${file}. Run \`${scanCommand()}\` first.`, { cause: error });
  }
  if (real === undefined) {
    throw new Error(`The scan at ${file} is reached through a link that leads out of ${workspaceRoot}. To read another folder's scan, name it with --from-stored-form.`);
  }
  return readStoredFormFile(real);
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
  const graph: LiveDocGraph = graphOf(loaded.scan);
  return { ...loaded, graph };
}

/**
 * Resolves workspace root and {@link LiveDocumentationConfig} for commands reading
 * directly from a stored-form scan.
 *
 * Does not fail when run outside a configured workspace: when neither `--workspace`
 * nor `--config` is passed, uses {@link invocationFolder} and the scan's own `root`.
 */
export async function configForStoredForm(
  graph: Pick<LiveDocGraph, "root">,
  options: { workspace?: string; configPath?: string }
): Promise<StoredFormConfigResult> {
  const workspaceRoot = options.workspace === undefined ? invocationFolder() : workspaceFolder(options.workspace);
  const configInput: LiveDocumentationConfigInput = options.workspace !== undefined || options.configPath !== undefined
    ? await readConfiguration(workspaceRoot, options.configPath)
    : {};

  const config = normalizeLiveDocumentationConfig({
    ...DEFAULT_LIVE_DOCUMENTATION_CONFIG,
    ...(graph.root !== "" ? { root: graph.root } : {}),
    ...configInput
  });

  return { workspaceRoot, config };
}
