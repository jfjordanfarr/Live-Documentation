/**
 * The graph on disk: read directly from `<root>/scan.fpk` (the compact binary
 * stored form), and read from the scans a board names, one `.fpk` scan per
 * folder, merged into the estate's graph. Zero Markdown mirror fallback.
 *
 * A folder's scan is read only from inside that folder, and a board's folder
 * only from inside the workspace ({@link realPathWithin}, since 2026-12-16).
 * Until then both were read through any link: a board's `From` that was a link
 * to another project put that project's scan into a published site, and a
 * workspace whose output folder was such a link published the other project's
 * scan as its own (measured on invented folders that day). A scan named
 * outright ({@link readStoredFormGraph}) is the person's own word and is read
 * wherever it lies.
 *
 * @module
 */

import { promises as fs } from "node:fs";
import path from "node:path";

import { graphOf, readScan } from "@live-documentation/stored-form";

import { storedFormPath, type LiveDocumentationConfig } from "../config/liveDocumentationConfig";
import { realPathWithin, registerNodeDiskFallback } from "../tooling/nodeHost";
import { throwIfMachineFailure } from "../tooling/sourceText";
import type { Board } from "./board";
import { folderOf } from "./boardGraph";
import { contains, deriveEstateGraph, type EstateScan } from "./estateGraph";
import { graphFilesByPath, type LiveDocGraph } from "./graph";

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
      throw new Error(`No scan found at ${absoluteFpkPath}. Run \`live-documentation:generate\` first.`, { cause: error });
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
  return graphOf(read.value);
}

export { realPathWithin };

/** How a folder's own scan stands: there, not there, or reached through a link that leads out of the folder. */
async function scanOf(folder: string, config: Pick<LiveDocumentationConfig, "root">): Promise<"stands" | "absent" | "outside"> {
  const scanPath = storedFormPath(folder, config);
  try {
    if ((await realPathWithin(folder, scanPath)) === undefined) return "outside";
    return (await fs.stat(scanPath)).isFile() ? "stands" : "absent";
  } catch (error) {
    // A probe that fails for a cause of the machine's is not a folder without a scan (since 2026-11-20).
    throwIfMachineFailure(error);
    return "absent";
  }
}

/**
 * Reads the workspace's stored-form scan at `<root>/scan.fpk` and derives its
 * graph.
 *
 * Throws for a scan that is reached through a link out of the workspace: that
 * is another folder's scan, and reading it here would show or publish it as
 * this one's.
 */
export async function readLiveDocGraph(args: {
  workspaceRoot: string;
  config: Pick<LiveDocumentationConfig, "root">;
}): Promise<LiveDocGraph> {
  const workspaceRoot = path.resolve(args.workspaceRoot);
  const scanPath = storedFormPath(workspaceRoot, args.config);
  if ((await scanOf(workspaceRoot, args.config)) === "outside") {
    throw new Error(`The scan at ${scanPath} is reached through a link that leads out of ${workspaceRoot}, so it is another folder's scan and is not read as this one's. Scan this folder again, or name that scan outright with --from-stored-form.`);
  }
  return readStoredFormGraph(scanPath);
}

/** What reading an estate found: its graph, the scans it read, and what it found wanting. */
export interface EstateReading {
  graph: LiveDocGraph;
  /** The folders read as scans, from the workspace root with forward slashes; the empty string is the root itself. */
  scans: string[];
  /** How many files each of {@link scans} holds, in their order. */
  files: number[];
  /**
   * What was not read, each in words: a scan that lies inside another (the outer scan carries its files), and a
   * folder or a scan reached through a link that leads out of the workspace.
   */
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
  config: Pick<LiveDocumentationConfig, "root">;
  board: Board;
  boardPath: string;
}): Promise<EstateReading> {
  const workspaceRoot = path.resolve(args.workspaceRoot);
  const issues: string[] = [];
  const asked = new Set<string>();
  // Whether a folder of the workspace holds a scan to read. One that does not is passed over in silence, as a thing
  // without code is; one that cannot be read from inside the workspace is said.
  const hasScan = async (folder: string): Promise<boolean> => {
    if (asked.has(folder)) return false;
    asked.add(folder);
    const absolute = path.join(workspaceRoot, folder);
    const named = folder || "the workspace root";
    try {
      if ((await realPathWithin(workspaceRoot, absolute)) === undefined) {
        issues.push(`the folder ${named} is a link that leads out of the workspace and is not read`);
        return false;
      }
    } catch (error) {
      // A probe that fails for a cause of the machine's is not a folder without a scan: the read stops with it rather
      // than leave a scan out of the estate unsaid (since 2026-11-20).
      throwIfMachineFailure(error);
      return false;
    }
    const scan = await scanOf(absolute, args.config);
    if (scan === "outside") {
      issues.push(`the scan of ${named} is reached through a link that leads out of that folder and is not read`);
    }
    return scan === "stands";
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
        files: graphFilesByPath()
      },
      scans,
      files: [],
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
  return { graph: deriveEstateGraph(read, args.config), scans, files: read.map((scan) => Object.keys(scan.graph.files).length), issues };
}
