/**
 * Shared CLI helpers for reading a stored-form (`.fpk`) scan file, or the scans
 * inside a saved map, deriving the {@link LiveDocGraph}, and resolving workspace
 * configuration without requiring checked-in Markdown Live Docs on disk.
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
import { deriveEstateGraph, scanTagOf } from "@live-documentation/engine/live-docs/estateGraph";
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

/** The {@link LiveDocGraph} of a scan file or of a saved map, returned by {@link readStoredFormGraph}. */
export interface LoadedStoredFormGraph {
  graph: LiveDocGraph;
  /** The tag that view codes made from this scan, or from these scans together, carry. */
  scanHash?: string;
}

/** A verified scan and the folder a map of several folders shows it under, empty where there is one scan. */
export interface FolderScan {
  folderName: string;
  scan: LoadedStoredFormFile["scan"];
}

/** Workspace root and normalized configuration derived for a stored-form graph. */
export interface StoredFormConfigResult {
  /** Explicit `--workspace` folder when given, otherwise {@link invocationFolder}. */
  workspaceRoot: string;
  /** Normalized configuration seeded with the scan's document location. */
  config: LiveDocumentationConfig;
}

/**
 * Lint and export need the stored files themselves, of one scan. As for the graph reader, only a scan the person
 * names outright may lie outside the workspace. Open the checked real path for an inferred scan.
 */
export async function readCommandScan(options: {
  fromStoredForm?: string;
  workspace?: string;
  configPath?: string;
  root?: string;
}): Promise<LoadedStoredFormFile> {
  if (options.fromStoredForm !== undefined) {
    const { storedFormPath, scans } = await readScansIn(options.fromStoredForm);
    if (scans.length > 1) {
      const folders = scans.map(({ folderName }) => folderName).join(", ");
      throw new Error(`${storedFormPath} holds the scans of ${scans.length} folders (${folders}), and this command reads one scan. \`inspect\` and \`link\` read them together.`);
    }
    return { storedFormPath, rawBytes: scans[0].rawBytes, scan: scans[0].scan };
  }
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
  const { storedFormPath, rawBytes } = await readBytes(fromStoredForm);
  return { storedFormPath, rawBytes, scan: await verified(storedFormPath, rawBytes) };
}

/**
 * The graph of a stored-form (`.fpk`) scan file, or of a saved map: the one file that somebody hands over answers
 * the same questions at the command line as on its page. A map of several folders gives the graph its page shows,
 * every folder's files under the folder's name and joined where the folders name each other.
 */
export async function readStoredFormGraph(fromStoredForm: string): Promise<LoadedStoredFormGraph> {
  const { scans } = await readScansIn(fromStoredForm);
  if (scans.length > 1) return graphOfFolders(scans);
  return { graph: graphOf(scans[0].scan), scanHash: scanTagOf([{ folder: "", name: scans[0].scan.name }]) };
}

/** The graph of several folders' scans read together, as `pack` writes it and as the page reads it. */
export function graphOfFolders(scans: readonly FolderScan[]): LoadedStoredFormGraph {
  const graph = deriveEstateGraph(
    scans.map(({ folderName, scan }) => ({
      folder: folderName,
      graph: graphOf(scan),
      scanner: scan.head.scanner,
      leftOut: scan.head.leftOut,
      ...(scan.head.nestedRepositories?.length ? { nestedRepositories: scan.head.nestedRepositories } : {}),
      name: scan.name
    })),
    { root: scans[0].scan.head.root }
  );
  return { graph, ...(graph.scanHash !== undefined ? { scanHash: graph.scanHash } : {}) };
}

async function readBytes(fromStoredForm: string): Promise<{ storedFormPath: string; rawBytes: Uint8Array }> {
  const storedFormPath = typedPath(fromStoredForm);
  try {
    const file = await fs.readFile(storedFormPath);
    return { storedFormPath, rawBytes: new Uint8Array(file.buffer, file.byteOffset, file.byteLength) };
  } catch (error) {
    throw new Error(
      `cannot read stored form at ${storedFormPath}: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error }
    );
  }
}

async function verified(storedFormPath: string, bytes: Uint8Array): Promise<LoadedStoredFormFile["scan"]> {
  const read = await readScan(bytes);
  if (!read.ok) {
    throw new Error(`cannot read stored form at ${storedFormPath}: ${read.reason}`);
  }
  return read.value;
}

/** The blocks of a saved map that hold its scans, in order, and the one that names their folders. They are data: nothing of a page is run. */
const SCAN_BLOCK = /<script id="live-docs-stored-scan(?:-\d+)?" type="application\/octet-stream">([A-Za-z0-9+/=\s]*)<\/script>/gu;
const META_BLOCK = /<script id="live-docs-scan-meta" type="application\/json">([^<]*)<\/script>/u;

/** Every scan in a file: the one of a `.fpk`, or those of a saved map. */
async function readScansIn(fromStoredForm: string): Promise<{ storedFormPath: string; scans: Array<FolderScan & { rawBytes: Uint8Array }> }> {
  const { storedFormPath, rawBytes } = await readBytes(fromStoredForm);
  // A scan begins with its own mark, which is no text; a page begins with a tag.
  if (rawBytes[0] !== 0x3c) {
    return { storedFormPath, scans: [{ folderName: "", rawBytes, scan: await verified(storedFormPath, rawBytes) }] };
  }
  const page = new TextDecoder().decode(rawBytes);
  const blocks = [...page.matchAll(SCAN_BLOCK)].map(match => match[1].trim()).filter(text => text !== "");
  if (blocks.length === 0) {
    throw new Error(`${storedFormPath} is a page that holds no scan. A map saved as one file holds its own; a site folder does not.`);
  }
  const folders = blocks.length > 1 ? foldersIn(page) : [""];
  if (folders.length !== blocks.length) {
    throw new Error(`${storedFormPath} names ${folders.length} folders and holds ${blocks.length} scans, and was not read.`);
  }
  return {
    storedFormPath,
    scans: await Promise.all(blocks.map(async (text, index) => {
      const bytes = new Uint8Array(Buffer.from(text, "base64"));
      return { folderName: folders[index], rawBytes: bytes, scan: await verified(storedFormPath, bytes) };
    }))
  };
}

function foldersIn(page: string): string[] {
  try {
    const { folders } = JSON.parse(META_BLOCK.exec(page)?.[1] ?? "{}") as { folders?: unknown };
    return Array.isArray(folders) ? folders.filter((name): name is string => typeof name === "string" && name !== "") : [];
  } catch {
    return [];
  }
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
