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

import { graphOf, readScan, type NestedRepository, type ScanHead } from "@live-documentation/stored-form";

import { storedFormPath, type LiveDocumentationConfig } from "../config/liveDocumentationConfig";
import { scanCommand } from "../tooling/cliBundle";
import { realPathWithin, registerNodeDiskFallback } from "../tooling/nodeHost";
import { throwIfMachineFailure } from "../tooling/sourceText";
import type { Board } from "./board";
import { folderOf } from "./boardGraph";
import { contains, deriveEstateGraph, scanTagOf, type EstateGraph, type EstateScan } from "./estateGraph";
import { graphFilesByPath, type LiveDocGraph } from "./graph";

registerNodeDiskFallback();

/**
 * Reads and verifies a compact binary stored-form (`.fpk`) scan from disk and
 * derives its {@link LiveDocGraph}.
 *
 * Throws a clear error when the `.fpk` file is absent or refused by `readScan`.
 */
export async function readStoredFormGraph(absoluteFpkPath: string): Promise<LiveDocGraph> {
  return (await readStoredScan(absoluteFpkPath)).graph;
}

/**
 * A stored scan read from disk and verified: its graph, what its head says of it (what made it, what it left out), and
 * its content's name, which goes into the copy's tag (`scanTagOf`) and is handed on to nothing else.
 */
async function readStoredScan(absoluteFpkPath: string): Promise<{ graph: LiveDocGraph; head: ScanHead; name: string }> {
  let rawBuffer: Buffer;
  try {
    rawBuffer = await fs.readFile(absoluteFpkPath);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new Error(`No scan found at ${absoluteFpkPath}. Run \`${scanCommand()}\` first.`, { cause: error });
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
  return { graph: graphOf(read.value), head: read.value.head, name: read.value.name };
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
  return (await readWorkspaceScan(args)).graph;
}

/**
 * The workspace's own scan as {@link readLiveDocGraph} reads it, with the tag of that one scan (`scanTagOf`): for a
 * copy made of it, and for a command that says which scan a link was made on. The scan's full name is not returned.
 */
export async function readLiveDocScan(args: {
  workspaceRoot: string;
  config: Pick<LiveDocumentationConfig, "root">;
}): Promise<{ graph: LiveDocGraph; scanHash: string | undefined; leftOut: ScanHead["leftOut"]; nestedRepositories?: readonly NestedRepository[] }> {
  const { graph, head, name } = await readWorkspaceScan(args);
  return {
    graph,
    scanHash: scanTagOf([{ folder: "", name }]),
    leftOut: head.leftOut,
    ...(head.nestedRepositories && head.nestedRepositories.length > 0 ? { nestedRepositories: head.nestedRepositories } : {})
  };
}

/** A workspace's own scan, from inside the workspace: its graph, its head and its content's name. */
export async function readWorkspaceScan(args: { workspaceRoot: string; config: Pick<LiveDocumentationConfig, "root"> }): Promise<{ graph: LiveDocGraph; head: ScanHead; name: string }> {
  const workspaceRoot = path.resolve(args.workspaceRoot);
  const scanPath = storedFormPath(workspaceRoot, args.config);
  if ((await scanOf(workspaceRoot, args.config)) === "outside") {
    throw new Error(`The scan at ${scanPath} is reached through a link that leads out of ${workspaceRoot}, so it is another folder's scan and is not read as this one's. Scan this folder again, or name that scan outright with --from-stored-form.`);
  }
  return readStoredScan(scanPath);
}

/**
 * A board file's text, read only from inside the workspace, with its path from the workspace's root.
 *
 * The one reading of a board file from disk, for a published copy and for the `board` command alike. A board that is
 * a link to a file outside the workspace is refused before anything of it is read: a parser's complaint quotes the
 * line it stopped at, which would be a line of that other file (measured on 2026-12-16, when a site build quoted one).
 *
 * @param boardPath - The board file, as a path from the workspace's root or absolute.
 * @throws For a path outside the workspace, for a link that leads out of it, and what the disk throws for no file.
 */
export async function readBoardWithin(workspaceRoot: string, boardPath: string): Promise<{ path: string; text: string }> {
  const root = path.resolve(workspaceRoot);
  const absolute = path.resolve(root, boardPath);
  const relative = path.relative(root, absolute);
  if (relative === "" || relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`Board "${boardPath}" is outside the workspace ${root}. Use --workspace to name the folder containing the board and its files.`);
  }
  const real = await realPathWithin(root, absolute);
  if (real === undefined) {
    throw new Error(`Board "${boardPath}" is a link that leads out of the workspace, and is not read. Copy the board into the workspace, or use --workspace to name the folder that holds it.`);
  }
  return { path: relative.split(path.sep).join("/"), text: await fs.readFile(real, "utf8") };
}

/** What reading an estate found: its joined graph, the scans it read, and what it found wanting. */
export interface EstateReading {
  /** The joined graph, which says of itself what scans it was made of (`scans`), what was joined and what was not. */
  graph: EstateGraph;
  /** The folders read as scans, from the workspace root with forward slashes; the empty string is the root itself. */
  scans: string[];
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
        files: graphFilesByPath(),
        scans: []
      },
      scans,
      issues
    };
  }
  const read: EstateScan[] = [];
  for (const folder of scans) {
    const { graph, head, name } = await readWorkspaceScan({ workspaceRoot: path.join(workspaceRoot, folder), config: args.config });
    read.push({
      folder,
      graph,
      scanner: head.scanner,
      leftOut: head.leftOut,
      ...(head.nestedRepositories !== undefined && head.nestedRepositories.length > 0 ? { nestedRepositories: head.nestedRepositories } : {}),
      name
    });
  }
  return { graph: deriveEstateGraph(read, args.config), scans, issues };
}
