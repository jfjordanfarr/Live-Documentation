/**
 * The files that others name and that are not there, as things a map can draw. Beside a held file that names one, the map
 * shows an empty frame where the file should be, and the line to it broken: the hole is part of what one asked about.
 *
 * They are kept apart from the files of the scan. No count, search, folder or path takes one for a file.
 */

import { fileAt, type GraphFile } from "@live-documentation/engine/live-docs/graph";
import { missingFilesOf } from "@live-documentation/engine/live-docs/missingFiles";

import type { ExplorerGraphPayload, ExplorerLinkPayload, ExplorerNodePayload } from "../shared/types";

/** The kind of a thing on the map that is a file's empty place. */
export const MISSING_KIND = "missing";
const PREFIX = "missing:";

/** Whether this is a file's empty place, and no file. */
export const isMissing = (id: string): boolean => id.startsWith(PREFIX);

/** The empty places of a scan, and what names each of them. */
export interface MissingOnMap {
  byId: ReadonlyMap<string, ExplorerNodePayload>;
  links: readonly ExplorerLinkPayload[];
}

/** The folder a path lies in, of those that are there: a folder that nothing stands in is not drawn as one. */
function folderThere(path: string, folders: ReadonlySet<string>): string {
  const parts = path.split("/").slice(0, -1);
  while (parts.length && !folders.has(parts.join("/"))) parts.pop();
  return parts.join("/");
}

/**
 * Every file that is named and not there. One that several files name is one place. Its name is its path from the nearest
 * folder that is there, so that what is missing with it, such as the whole folder, can be read off it. Where the text
 * does not settle the place, it stands as it was written beside the file that names it.
 */
export function missingOnMap(files: Readonly<Record<string, GraphFile>>): MissingOnMap {
  const byId = new Map<string, ExplorerNodePayload>(), links: ExplorerLinkPayload[] = [];
  let folders: Set<string> | null = null;
  const foldersThere = (): Set<string> => {
    if (folders) return folders;
    folders = new Set([""]);
    for (const path of Object.keys(files)) for (let at = path.lastIndexOf("/"); at > 0 && !folders.has(path.slice(0, at)); at = path.lastIndexOf("/", at - 1)) folders.add(path.slice(0, at));
    return folders;
  };
  for (const source of Object.keys(files)) {
    for (const { written, path } of missingFilesOf(fileAt(files, source)!)) {
      const own = source.split("/").slice(0, -1).join("/"), id = `${PREFIX}${path ?? `${own}/${written}`}`;
      if (!byId.has(id)) {
        const folder = path === undefined ? own : folderThere(path, foldersThere());
        byId.set(id, { id, name: path === undefined ? written : folder ? path.slice(folder.length + 1) : path, codePath: path ?? written, codeRelativePath: path ?? written, standsIn: folder,
          archetype: MISSING_KIND, publicSymbols: [], dependencies: [], dependents: [], missingDependencies: [] });
      }
      byId.get(id)!.dependents.push(source);
      links.push({ source, target: id, kind: "dependency", referenceCount: 1 });
    }
  }
  return { byId, links };
}

const joined = new WeakMap<ExplorerGraphPayload, { missing: MissingOnMap; graph: ExplorerGraphPayload }>();
/** A graph with the empty places in it, for a picture of what is held. */
export function withMissing(graph: ExplorerGraphPayload, missing: MissingOnMap | undefined): ExplorerGraphPayload {
  if (!missing?.byId.size) return graph;
  const kept = joined.get(graph);
  if (kept?.missing === missing) return kept.graph;
  const made = { nodes: [...graph.nodes, ...missing.byId.values()], links: [...graph.links, ...missing.links], stats: graph.stats };
  joined.set(graph, { missing, graph: made });
  return made;
}
