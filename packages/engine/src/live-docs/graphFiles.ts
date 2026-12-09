/**
 * The graph on disk: read directly from `<root>/scan.fpk` (the compact binary
 * stored form), and read from the scans a board names, one `.fpk` scan per
 * folder, merged into the estate's graph. Zero Markdown mirror fallback.
 *
 * @module
 */

import { promises as fs } from "node:fs";
import path from "node:path";

import { graphOf, readScan } from "@live-documentation/stored-form";

import { storedFormPath, type LiveDocumentationConfig } from "../config/liveDocumentationConfig";
import { registerNodeDiskFallback } from "../tooling/nodeHost";
import { throwIfMachineFailure } from "../tooling/sourceText";
import type { Board } from "./board";
import { folderOf } from "./boardGraph";
import { contains, deriveEstateGraph, type EstateScan } from "./estateGraph";
import { graphFilesByPath, type DocLocation, type LiveDocGraph } from "./graph";

registerNodeDiskFallback();

/**
 * Reads and verifies a compact binary stored-form (`.fpk`) scan from disk and
 * derives its {@link LiveDocGraph}.
 *
 * Throws a clear error when the `.fpk` file is absent or refused by `readScan`.
 */
export async function readStoredFormGraph(absoluteFpkPath: string): Promise<LiveDocGraph> {
  let rawBuffer: Buffer;
  try {
    rawBuffer = await fs.readFile(absoluteFpkPath);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new Error(`No scan found at ${absoluteFpkPath}. Run \`live-docs:generate\` first.`, { cause: error });
    }
    throw new Error(
      `Cannot read scan at ${absoluteFpkPath}: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error }
    );
  }
  const rawBytes = new Uint8Array(rawBuffer.buffer, rawBuffer.byteOffset, rawBuffer.byteLength);
  const read = await readScan(rawBytes);
  if (!read.ok) {
    throw new Error(`Invalid scan at ${absoluteFpkPath}: ${read.reason}`);
  }
  return graphOf(read.value) as unknown as LiveDocGraph;
}

/**
 * Reads the workspace's stored-form scan at `<root>/scan.fpk` and derives its
 * graph. Never falls back to a `<root>/<baseLayer>` Markdown mirror.
 */
export async function readLiveDocGraph(args: {
  workspaceRoot: string;
  config: Pick<LiveDocumentationConfig, "root">;
}): Promise<LiveDocGraph> {
  const scanPath = storedFormPath(path.resolve(args.workspaceRoot), args.config);
  return readStoredFormGraph(scanPath);
}

/** What reading an estate found: its graph, the scans it read, and what it found wanting. */
export interface EstateReading {
  graph: LiveDocGraph;
  /** The folders read as scans, from the workspace root with forward slashes; the empty string is the root itself. */
  scans: string[];
  /** A scan that lies inside another, which is not read: the outer scan carries its files. */
  issues: string[];
}

/**
 * Reads the graph of the estate a board describes.
 *
 * @remarks
 * A scan is a folder with `<root>/scan.fpk`: the workspace root when it has
 * one, and the folder of every thing whose `From` has one. A scan never lies
 * inside another scan, so a folder with a scan inside another scan is reported
 * and not read, the outer scan standing for it. The scans are merged into one
 * graph by {@link deriveEstateGraph}, which links across them what each left
 * unlinked. One scan at the root is a single graph.
 */
export async function readEstateGraph(args: {
  workspaceRoot: string;
  config: DocLocation;
  board: Board;
  boardPath: string;
}): Promise<EstateReading> {
  const workspaceRoot = path.resolve(args.workspaceRoot);
  // A probe that fails for a cause of the machine's is not a folder without a scan: the read stops with it rather than
  // leave a scan out of the estate unsaid (since 2026-11-20).
  const hasScan = async (folder: string): Promise<boolean> => {
    try {
      return (await fs.stat(storedFormPath(path.join(workspaceRoot, folder), args.config))).isFile();
    } catch (error) {
      throwIfMachineFailure(error);
      return false;
    }
  };
  const candidates = new Set<string>();
  if (await hasScan("")) {
    candidates.add("");
  }
  for (const thing of args.board.things) {
    const folder = thing.from === undefined ? undefined : folderOf(thing.from, args.boardPath);
    if (folder !== undefined && !candidates.has(folder) && (await hasScan(folder))) {
      candidates.add(folder);
    }
  }
  const sorted = [...candidates].sort((a, b) => a.length - b.length || (a < b ? -1 : a > b ? 1 : 0));
  const scans: string[] = [];
  const issues: string[] = [];
  for (const folder of sorted) {
    const outer = scans.find((candidate) => contains(candidate, folder));
    if (outer !== undefined) {
      issues.push(`the scan at ${folder} lies inside the scan at ${outer || "the workspace root"} and is not read; a scan never lies inside another scan`);
    } else {
      scans.push(folder);
    }
  }
  if (scans.length === 0) {
    return {
      graph: {
        root: args.config.root,
        baseLayer: args.config.baseLayer,
        extension: args.config.extension,
        files: graphFilesByPath()
      },
      scans,
      issues
    };
  }
  const read: EstateScan[] = [];
  for (const folder of scans) {
    read.push({
      folder,
      graph: await readLiveDocGraph({ workspaceRoot: path.join(workspaceRoot, folder), config: args.config })
    });
  }
  return { graph: deriveEstateGraph(read, args.config), scans, issues };
}
