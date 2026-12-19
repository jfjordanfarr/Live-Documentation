/**
 * The Node host's answer to the engine's one question of a file (`FileHost` in `workspaceFiles.ts`): its bytes, and its
 * first bytes, read from the disk by Node. The only module of a scan's path that reads a source file from a disk.
 *
 * @remarks
 * Written 2026-11-22 for the third step of the road to one engine for a page and a command line
 * (`docs/architecture/engine-and-hosts.md`): the reads every reader and the generator made of Node for themselves,
 * gathered into the one host that answers them. The generator reads through it unless it is handed another host, as
 * the check that the engine runs in a page hands it one; a reader called with no run's reads (as a reader's own tests
 * call it) reads through it directly (`readSourceReading` in `sourceText.ts`).
 *
 * A symbolic link is followed only to a place inside the folder being scanned (since 2026-12-16). Until then a link in
 * a scanned folder to a file anywhere on the machine was listed as a file of the folder and read: its headings, first
 * paragraph, setting names and service addresses were recorded under the link's own name, with nothing to say they
 * came from elsewhere. Such a link is now left unlisted and remembered ({@link linksNotFollowed}) for the command to
 * say. The history's trees have held to the same rule since 2026-11-19 (`history/git.ts`).
 *
 * @module
 */
import { randomUUID } from "node:crypto";
import { promises as fs, readdirSync, statSync } from "node:fs";
import path from "node:path";

import { throwIfMachineFailure } from "./sourceText";
import { setDiskFallback, type DiskFallback, type FileHost, type FolderChildren, type FolderEntries, type PathKind } from "./workspaceFiles";

const byCodeUnit = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** A file's bytes, from the disk. */
export async function readFileBytes(absolutePath: string): Promise<Uint8Array> {
  return fs.readFile(absolutePath);
}

/** The first `bytes` of a file, for the content's say on what the file is; fewer when the file is shorter. */
export async function readFileHead(absolutePath: string, bytes: number): Promise<Uint8Array> {
  const handle = await fs.open(absolutePath, "r");
  try {
    const buffer = new Uint8Array(bytes);
    const { bytesRead } = await handle.read(buffer, 0, bytes, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
}

/** A file's size in bytes, from `fs.stat`, without reading its contents. */
export async function readFileSize(absolutePath: string): Promise<number> {
  const stats = await fs.stat(absolutePath);
  return stats.size;
}

/** A file's raw byte size and modification time (ms since epoch), from `fs.stat`, without reading its contents. */
export async function readFileStat(absolutePath: string): Promise<{ size: number; mtimeMs: number }> {
  const stats = await fs.stat(absolutePath);
  return { size: stats.size, mtimeMs: stats.mtimeMs };
}

/**
 * Where each walk of the disk began, by real path: every folder listed that lay inside no folder listed before it. A
 * walk lists its top folder first and only folders beneath it afterwards, so the outermost of these that holds a folder
 * is the folder being scanned. The host is handed folders one at a time and is never told which is the top; this is how
 * it knows. Its limit: a process that scans a folder and later, on its own, a folder inside it judges the second scan's
 * links by the first folder.
 */
const walkStarts = new Set<string>();

/** Whether `inner` is `outer` or lies beneath it, both real absolute paths. */
function liesWithin(inner: string, outer: string): boolean {
  return inner === outer || inner.startsWith(outer.endsWith(path.sep) ? outer : `${outer}${path.sep}`);
}

/**
 * Where a path really is, every link on the way followed, when that is inside the folder `within` really is;
 * `undefined` when it is anywhere else. Throws what the disk throws for a path that leads nowhere.
 */
export async function realPathWithin(within: string, target: string): Promise<string | undefined> {
  const [outer, inner] = await Promise.all([fs.realpath(within), fs.realpath(target)]);
  return liesWithin(inner, outer) ? inner : undefined;
}

/**
 * Verifies that `target` lies lexically inside `workspaceRoot`, that no existing path segment below `workspaceRoot`
 * down through `target` is a symbolic link, and that the deepest existing segment resolves inside `workspaceRoot`.
 * Missing trailing segments (`ENOENT`) are allowed so callers may create them afterwards; machine failures propagate.
 */
export async function assertNoSymlinkWithin(
  workspaceRoot: string,
  target: string,
  label: string,
  consequence = "so nothing is written outside the folder being scanned"
): Promise<void> {
  const resolvedRoot = path.resolve(workspaceRoot);
  const resolvedTarget = path.resolve(resolvedRoot, target);
  const relative = path.relative(resolvedRoot, resolvedTarget);
  if (relative === "") return;
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`${label} ${target} lies outside ${resolvedRoot}.`);
  }
  const displayTarget = relative.split(path.sep).join("/");
  let current = resolvedRoot;
  let deepestExisting = resolvedRoot;
  const segments = relative.split(path.sep).filter(Boolean);
  for (let i = 0; i < segments.length; i += 1) {
    current = path.join(current, segments[i]);
    let stat;
    try {
      stat = await fs.lstat(current);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") break;
      throw error;
    }
    if (stat.isSymbolicLink()) {
      const displayAt = path.relative(resolvedRoot, current).split(path.sep).join("/");
      throw new Error(
        `${label} ${displayTarget} is reached through a link (${displayAt}), ${consequence}. Remove the link or choose a different output location.`
      );
    }
    if (i < segments.length - 1 && !stat.isDirectory()) {
      const displayAt = path.relative(resolvedRoot, current).split(path.sep).join("/");
      throw new Error(`${label} ${displayTarget} cannot be used because ${displayAt} is not a folder.`);
    }
    deepestExisting = current;
  }
  if (deepestExisting !== resolvedRoot) {
    const real = await realPathWithin(resolvedRoot, deepestExisting);
    if (real === undefined) {
      const displayAt = path.relative(resolvedRoot, deepestExisting).split(path.sep).join("/");
      throw new Error(
        `${label} ${displayTarget} resolves outside the workspace at ${displayAt}, ${consequence}. Remove the link or choose a different output location.`
      );
    }
  }
}

/**
 * Publish a complete file by renaming a new sibling. Writing into an existing file would also overwrite
 * any earlier copy hard-linked to it. A large history can supply an exclusive copy instead of buffering it.
 * The caller creates the destination folder and checks any inferred path with {@link assertNoSymlinkWithin}.
 */
export async function writeFileAtomically(
  target: string,
  content: string | Uint8Array | ((temporary: string) => Promise<void>)
): Promise<void> {
  const temporary = path.join(path.dirname(target), `.live-documentation-${randomUUID()}.partial`);
  let written = false;
  try {
    if (typeof content === "function") await content(temporary);
    else await fs.writeFile(temporary, content, { flag: "wx" });
    written = true;
    await fs.rename(temporary, target);
  } catch (error) {
    if (written || (error as NodeJS.ErrnoException).code !== "EEXIST") {
      await fs.rm(temporary, { force: true }).catch(() => undefined);
    }
    throw error;
  }
}

/** The folder being scanned, for a folder a walk lists: the outermost walk start that holds it, or the folder itself as a new one. */
async function scannedFolderOf(absoluteFolder: string): Promise<string> {
  const real = await fs.realpath(absoluteFolder);
  let start: string | undefined;
  for (const candidate of walkStarts) {
    if (liesWithin(real, candidate) && (start === undefined || candidate.length < start.length)) start = candidate;
  }
  if (start === undefined) {
    walkStarts.add(real);
    start = real;
  }
  return start;
}

/** The links met that lead out of the folder being scanned, by absolute path, in the order met. */
const notFollowed: string[] = [];

/**
 * The symbolic links this process has met that lead to a place outside the folder being scanned, by their own absolute
 * paths: none was followed, listed or read. For the command to say how many, so that what a scan did not read is said.
 */
export function linksNotFollowed(): readonly string[] {
  return notFollowed;
}

/**
 * A folder's immediate files and subfolders on the disk, sorted by name. Symbolic links are inspected with `stat`: a
 * link to a file joins `files`, a link to a folder joins `linkedFolders`, a link whose target is absent, loops or
 * passes through a file is skipped, and a failure of the machine's (permission denied, too many open files) is thrown.
 * A link whose target lies outside the folder being scanned is neither: it is left unlisted and remembered
 * ({@link linksNotFollowed}).
 */
export async function listFolderEntries(absoluteFolder: string): Promise<FolderEntries> {
  const dirents = await fs.readdir(absoluteFolder, { withFileTypes: true });
  const files: string[] = [];
  const folders: string[] = [];
  const linkedFolders: string[] = [];
  let linkTargets: Record<string, string> | undefined;
  // Every folder a walk lists counts towards where the walk began, whether or not it holds a link.
  const scanned = await scannedFolderOf(absoluteFolder);
  for (const entry of dirents) {
    if (entry.isFile()) {
      files.push(entry.name);
    } else if (entry.isDirectory()) {
      folders.push(entry.name);
    } else if (entry.isSymbolicLink()) {
      // Never follow a symlinked `.git` entry (file or directory) so it cannot pose as a repository boundary.
      if (entry.name === ".git") continue;
      const link = path.join(absoluteFolder, entry.name);
      try {
        const stats = await fs.stat(link);
        if (!stats.isFile() && !stats.isDirectory()) continue;
        const real = await fs.realpath(link);
        if (!liesWithin(real, scanned)) {
          if (!notFollowed.includes(link)) notFollowed.push(link);
          continue;
        }
        linkTargets ??= Object.create(null) as Record<string, string>;
        linkTargets[entry.name] = real;
        if (stats.isFile()) files.push(entry.name);
        else linkedFolders.push(entry.name);
      } catch (error) {
        throwIfMachineFailure(error);
      }
    }
  }
  files.sort(byCodeUnit);
  folders.sort(byCodeUnit);
  const result: FolderEntries = { files, folders };
  if (linkedFolders.length > 0) {
    linkedFolders.sort(byCodeUnit);
    result.linkedFolders = linkedFolders;
  }
  if (linkTargets !== undefined) {
    result.linkTargets = linkTargets;
  }
  return result;
}

/**
 * Workspace-relative paths of files matching `extension` on the disk, skipping `.git` and `ignoredFolders` by folder
 * name, sorted. Used only when a language reader is called standalone without a run's `WorkspaceFileIndex`.
 */
export async function listFilesOnDisk(
  workspaceRoot: string,
  extension: string,
  ignoredFolders: ReadonlySet<string>,
  caseInsensitive = false
): Promise<string[]> {
  const target = caseInsensitive ? extension.toLowerCase() : extension;
  const matches = (name: string): boolean => (caseInsensitive ? name.toLowerCase() : name).endsWith(target);
  const found: string[] = [];
  const visit = async (relative: string): Promise<void> => {
    const absolute = relative === "" ? workspaceRoot : path.join(workspaceRoot, relative);
    let entries: FolderEntries;
    try {
      entries = await listFolderEntries(absolute);
    } catch (error) {
      throwIfMachineFailure(error);
      return;
    }
    for (const file of entries.files) {
      if (matches(file)) found.push(relative === "" ? file : `${relative}/${file}`);
    }
    for (const folder of entries.folders) {
      if (folder === ".git" || ignoredFolders.has(folder)) continue;
      await visit(relative === "" ? folder : `${relative}/${folder}`);
    }
  };
  await visit("");
  return found.sort(byCodeUnit);
}

/**
 * What lies at a path on the disk, links followed: a file, a folder, or nothing. A failure of the machine's is thrown;
 * any other (no such file, a name the disk cannot hold) is nothing there. For a reader called with no run's listing,
 * as a reader's own tests call it (`pathKind` in `workspaceProbes.ts`).
 */
export function kindOnDisk(absolutePath: string): PathKind | undefined {
  try {
    const stats = statSync(absolutePath);
    return stats.isFile() ? "file" : stats.isDirectory() ? "folder" : undefined;
  } catch (error) {
    throwIfMachineFailure(error);
    return undefined;
  }
}

/** A folder's files and folders on the disk, by name, links followed; nothing when it is no folder (`folderChildren`). */
export function childrenOnDisk(absoluteFolder: string): FolderChildren | undefined {
  if (kindOnDisk(absoluteFolder) !== "folder") return undefined;
  const files = new Set<string>();
  const folders = new Set<string>();
  for (const entry of readdirSync(absoluteFolder, { withFileTypes: true })) {
    const kind = entry.isSymbolicLink() ? kindOnDisk(path.join(absoluteFolder, entry.name)) : entry.isDirectory() ? "folder" : entry.isFile() ? "file" : undefined;
    if (kind === "file") files.add(entry.name);
    else if (kind === "folder") folders.add(entry.name);
  }
  return { files, folders };
}

/** The canonical absolute path of `absolutePath` with symbolic links resolved. */
export async function realPathOf(absolutePath: string): Promise<string> {
  return fs.realpath(absolutePath);
}

/** The disk, as Node reads it. */
export const NODE_FILE_HOST: FileHost = { read: readFileBytes, head: readFileHead, size: readFileSize, stat: readFileStat, entries: listFolderEntries, realPath: realPathOf };

/** Node's standalone disk fallback for readers called outside a run (Step 9 of `docs/architecture/engine-and-hosts.md`). */
export const NODE_DISK_FALLBACK: DiskFallback = {
  readFileBytes,
  kindOnDisk,
  childrenOnDisk,
  listFilesOnDisk
};

/** Registers {@link NODE_DISK_FALLBACK} for the process so standalone Node callers and tests can invoke readers without a run's `fileIndex`. */
export function registerNodeDiskFallback(): void {
  setDiskFallback(NODE_DISK_FALLBACK);
}
