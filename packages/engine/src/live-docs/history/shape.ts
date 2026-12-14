/**
 * The shape of the graph at one change, by path, and what a step does to it.
 *
 * @remarks
 * A shape is what the sequence knows of a change: every file with its
 * archetype, its symbol count, its entry mark and its source byte length,
 * every directed edge between two files with its count, and every link from a
 * file's authored words to a document that stood at the change (since
 * 2026-10-20). A change of shape is one step's delta named by path; the binary
 * history pack encodes it into chunked frames. The functions here are pure and
 * never change a shape they are given.
 *
 * @module
 */

import type { CommitSummary } from "./summary";

/** What the sequence knows of one file at one change. */
export interface FileShape {
  archetype: string;
  /** How many public symbols its doc lists. */
  symbols: number;
  /** Whether its doc carries an Entry line. */
  entry: boolean;
  /** LF-normalized UTF-8 source byte length when recorded. */
  fileBytes?: number;
}

/** The shape of the graph at one change. */
export interface Shape {
  /** Every file, by its workspace-relative path. */
  files: Map<string, FileShape>;
  /** Every directed edge, by {@link edgeKey}, with how many of its source's references land on its target. */
  edges: Map<string, number>;
  /**
   * Every link from a file's authored words to a document that stood at the change, by {@link edgeKey} of the file
   * and the document's path. A document is not a file of the shape: a link names it by path alone.
   */
  docLinks: Set<string>;
}

/** What one step does to a shape, by path, applied in canonical order (renames, removals, births, property edits, additions). */
export interface ShapeChange {
  born: Array<[path: string, file: FileShape]>;
  dead: string[];
  renamed: Array<[from: string, to: string]>;
  resized: Array<[path: string, symbols: number]>;
  rekinded: Array<[path: string, archetype: string]>;
  entries: Array<[path: string, entry: boolean]>;
  /** Surviving files whose source byte length changed (`null` clears a previously recorded byte length). */
  bytesChanged: Array<[path: string, fileBytes: number | null]>;
  edgesAdded: Array<[from: string, to: string, count: number]>;
  edgesRemoved: Array<[from: string, to: string]>;
  edgesChanged: Array<[from: string, to: string, count: number]>;
  docLinksAdded: Array<[from: string, doc: string]>;
  docLinksRemoved: Array<[from: string, doc: string]>;
  directoriesRenamed: Array<[from: string, to: string]>;
  /** Surviving mapped files whose content version control reported modified in place (excluding newly created and renamed files). */
  modified: string[];
}

/** A change that changes nothing, to be filled in. */
export function emptyChange(): ShapeChange {
  return {
    born: [],
    dead: [],
    renamed: [],
    resized: [],
    rekinded: [],
    entries: [],
    bytesChanged: [],
    edgesAdded: [],
    edgesRemoved: [],
    edgesChanged: [],
    docLinksAdded: [],
    docLinksRemoved: [],
    directoriesRenamed: [],
    modified: []
  };
}

/**
 * How the files participating in a single step's delta divide between directly
 * changed files and unchanged neighbours whose wiring shifted:
 * - `directLive`: surviving files at this step that were created, renamed, resized,
 *   rekinded, had their entry flag or byte size changed, or were modified in place by VCS.
 * - `deleted`: files removed by this step (read at their paths before the step).
 * - `affectedNeighbours`: unchanged surviving files connected to an added, removed,
 *   or changed wire, or an added or removed document link.
 * - `allLit`: `directLive ∪ affectedNeighbours` (every live file the map lights at this step).
 */
export interface StepFileRoles {
  directLive: Set<string>;
  deleted: Set<string>;
  affectedNeighbours: Set<string>;
  allLit: Set<string>;
}

/** Classifies a single step's files into directly changed live files, deletions, and unchanged affected neighbours. */
export function stepFileRoles(change: ShapeChange): StepFileRoles {
  const directLive = new Set<string>();
  for (const [path] of change.born) directLive.add(path);
  for (const [, to] of change.renamed) directLive.add(to);
  for (const [path] of change.resized) directLive.add(path);
  for (const [path] of change.rekinded) directLive.add(path);
  for (const [path] of change.entries) directLive.add(path);
  for (const [path] of change.bytesChanged) directLive.add(path);
  for (const path of change.modified) directLive.add(path);

  const deleted = new Set<string>(change.dead);
  const affectedNeighbours = new Set<string>();
  const noteNeighbour = (path: string): void => {
    if (!directLive.has(path) && !deleted.has(path)) affectedNeighbours.add(path);
  };
  for (const [from, to] of change.edgesAdded) {
    noteNeighbour(from);
    noteNeighbour(to);
  }
  for (const [from, to] of change.edgesChanged) {
    noteNeighbour(from);
    noteNeighbour(to);
  }
  for (const [from, to] of change.edgesRemoved) {
    noteNeighbour(from);
    noteNeighbour(to);
  }
  for (const [from] of change.docLinksAdded) noteNeighbour(from);
  for (const [from] of change.docLinksRemoved) noteNeighbour(from);

  const allLit = new Set<string>(directLive);
  for (const path of affectedNeighbours) allLit.add(path);
  return { directLive, deleted, affectedNeighbours, allLit };
}

// A path never holds the NUL character, so it can join the two ends of an edge into one key.
const EDGE_SEPARATOR = "\u0000";

/** The key of the directed edge from one file to another in {@link Shape.edges}. */
export function edgeKey(from: string, to: string): string {
  return `${from}${EDGE_SEPARATOR}${to}`;
}

/** The two ends of an edge's key. */
export function edgeEnds(key: string): [from: string, to: string] {
  const separator = key.indexOf(EDGE_SEPARATOR);
  return [key.slice(0, separator), key.slice(separator + 1)];
}

/**
 * The shape a summary records: each file's symbol count and entry mark, and each directed edge between two different
 * files counted as the summary's rows make it, one per dependency line and one per type reference that resolved to the
 * target (what `summarizeGraph` counted from the graph's edges until the summary kept the rows themselves).
 */
export function shapeOfSummary(summary: CommitSummary): Shape {
  const files = new Map<string, FileShape>();
  const edges = new Map<string, number>();
  for (const file of summary.files) {
    files.set(file.path, {
      archetype: file.archetype,
      symbols: file.symbols.length,
      entry: file.entries.length > 0,
      ...(file.fileBytes !== undefined ? { fileBytes: file.fileBytes } : {})
    });
    const counts = new Map<string, number>();
    const count = (to: string | undefined): void => {
      if (to !== undefined && to !== file.path) {
        counts.set(to, (counts.get(to) ?? 0) + 1);
      }
    };
    for (const dependency of file.dependencies) {
      count(dependency.to);
    }
    for (const symbol of file.symbols) {
      for (const reference of symbol.references ?? []) {
        count(reference.to);
      }
    }
    for (const [to, total] of counts) {
      edges.set(edgeKey(file.path, to), total);
    }
  }
  const docLinks = new Set<string>(summary.docLinks.map(([from, doc]) => edgeKey(from, doc)));
  return { files, edges, docLinks };
}

/** The shape with each renamed file moved to its new path, its shape, its edges and its doc links with it. */
export function renameShape(shape: Shape, renamed: ReadonlyArray<readonly [string, string]>): Shape {
  if (renamed.length === 0) {
    return { files: new Map(shape.files), edges: new Map(shape.edges), docLinks: new Set(shape.docLinks) };
  }
  const newPath = new Map(renamed.map(([from, to]) => [from, to]));
  const moved = (path: string): string => newPath.get(path) ?? path;
  const files = new Map<string, FileShape>();
  for (const [path, file] of shape.files) {
    files.set(moved(path), file);
  }
  const edges = new Map<string, number>();
  for (const [key, count] of shape.edges) {
    const [from, to] = edgeEnds(key);
    edges.set(edgeKey(moved(from), moved(to)), count);
  }
  const docLinks = new Set<string>();
  for (const key of shape.docLinks) {
    const [from, doc] = edgeEnds(key);
    docLinks.add(edgeKey(moved(from), doc));
  }
  return { files, edges, docLinks };
}

/** The shape after a step: the given shape with the change applied in the format's order. */
export function applyChange(shape: Shape, change: ShapeChange): Shape {
  const { files, edges, docLinks } = renameShape(shape, change.renamed);
  for (const [from, to] of change.edgesRemoved) {
    edges.delete(edgeKey(from, to));
  }
  for (const [from, doc] of change.docLinksRemoved) {
    docLinks.delete(edgeKey(from, doc));
  }
  for (const path of change.dead) {
    files.delete(path);
  }
  for (const [path, file] of change.born) {
    files.set(path, { ...file });
  }
  const update = (path: string, edit: Partial<FileShape>): void => {
    const file = files.get(path);
    if (!file) {
      throw new Error(`a step changes ${path}, which the shape does not hold`);
    }
    files.set(path, { ...file, ...edit });
  };
  for (const [path, symbols] of change.resized) {
    update(path, { symbols });
  }
  for (const [path, archetype] of change.rekinded) {
    update(path, { archetype });
  }
  for (const [path, entry] of change.entries) {
    update(path, { entry });
  }
  for (const [path, fileBytes] of change.bytesChanged) {
    const file = files.get(path);
    if (!file) {
      throw new Error(`a step changes ${path}, which the shape does not hold`);
    }
    if (fileBytes === null) {
      const next: FileShape = { ...file };
      delete next.fileBytes;
      files.set(path, next);
    } else {
      files.set(path, { ...file, fileBytes });
    }
  }
  for (const [from, to, count] of [...change.edgesAdded, ...change.edgesChanged]) {
    edges.set(edgeKey(from, to), count);
  }
  for (const [from, doc] of change.docLinksAdded) {
    docLinks.add(edgeKey(from, doc));
  }
  return { files, edges, docLinks };
}

/**
 * Where two shapes differ, in words, at most `limit` of them; empty when they
 * are the same shape.
 */
export function shapeDifferences(expected: Shape, actual: Shape, limit = 5): string[] {
  const differences: string[] = [];
  const say = (line: string): void => {
    if (differences.length < limit) {
      differences.push(line);
    }
  };
  for (const [path, file] of expected.files) {
    const other = actual.files.get(path);
    if (!other) {
      say(`${path} is missing`);
    } else if (
      other.archetype !== file.archetype ||
      other.symbols !== file.symbols ||
      other.entry !== file.entry ||
      other.fileBytes !== file.fileBytes
    ) {
      say(`${path} is ${describe(other)} where ${describe(file)} was expected`);
    }
  }
  for (const path of actual.files.keys()) {
    if (!expected.files.has(path)) {
      say(`${path} is present and was not expected`);
    }
  }
  for (const [key, count] of expected.edges) {
    const other = actual.edges.get(key);
    if (other !== count) {
      say(`the edge ${edgeEnds(key).join(" -> ")} counts ${other ?? "nothing"} where ${count} was expected`);
    }
  }
  for (const key of actual.edges.keys()) {
    if (!expected.edges.has(key)) {
      say(`the edge ${edgeEnds(key).join(" -> ")} is present and was not expected`);
    }
  }
  for (const key of expected.docLinks) {
    if (!actual.docLinks.has(key)) {
      say(`the doc link ${edgeEnds(key).join(" -> ")} is missing`);
    }
  }
  for (const key of actual.docLinks) {
    if (!expected.docLinks.has(key)) {
      say(`the doc link ${edgeEnds(key).join(" -> ")} is present and was not expected`);
    }
  }
  return differences;
}

function describe(file: FileShape): string {
  return `${file.archetype} with ${file.symbols} symbols${file.entry ? ", an entry" : ""}${file.fileBytes !== undefined ? `, ${file.fileBytes} B` : ""}`;
}
