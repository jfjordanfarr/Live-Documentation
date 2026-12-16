/**
 * The questions a sequence answers headlessly, as the plan's C9 asks them of
 * `inspect --at` and `inspect --between`: which step a change is, what a file
 * was at a change, the graph of a change for the pathfinder, and what changed
 * between two changes.
 *
 * @remarks
 * The walk and the changes between two changes answer from the shape:
 * files, their archetypes, symbol counts and entry marks, the edges between
 * them with their counts, and the documents their authored words linked to.
 * One file's details and the links between two files or two symbols come
 * from the recorded rows (`rows.ts`).
 *
 * @module
 */

import type { LiveDocumentationConfig } from "../../config/liveDocumentationConfig";
import { resolveAddress } from "../address";
import { symbolName } from "../document";
import { type GraphFile, graphFilesByPath, type LiveDocGraph } from "../graph";
import { directoryRenames } from "./directories";
import type { CommitInfo } from "./format";
import { linksOf, type FileRows, type RowLink, type Rows, type RowSymbol } from "./rows";
import { changeAt, commitAt, commitCount, seek, type Moment, type TimelineInput } from "./sequence";
import { edgeEnds, edgeKey, type FileShape, type Shape, type ShapeChange } from "./shape";

/** The steps whose change id begins with `reference`, ignoring case; more than one when the reference is ambiguous. */
export function stepsMatching(sequence: TimelineInput, reference: string): number[] {
  const prefix = reference.trim().toLowerCase();
  if (prefix.length === 0) {
    return [];
  }
  const steps: number[] = [];
  const total = commitCount(sequence);
  for (let step = 0; step < total; step += 1) {
    if (commitAt(sequence, step).id.toLowerCase().startsWith(prefix)) {
      steps.push(step);
    }
  }
  return steps;
}

/**
 * The graph a shape describes, for the pathfinder: every file with its
 * archetype and its edges' ends. `symbols`, `entries`, `dependencies` and
 * `edges` are empty, since the shape does not carry them, and a file's entry
 * mark is read with {@link entryMarked}.
 */
export function graphOfShape(shape: Shape, config: Pick<LiveDocumentationConfig, "root"> = { root: "" }): LiveDocGraph {
  const files = graphFilesByPath();
  for (const path of [...shape.files.keys()].sort(compare)) {
    const file = shape.files.get(path)!;
    files[path] = {
      codePath: path,
      archetype: file.archetype,
      ...(file.fileBytes !== undefined ? { fileBytes: file.fileBytes } : {}),
      entries: [],
      authored: "",
      symbols: [],
      dependencies: [],
      edges: [],
      outbound: [],
      inbound: []
    };
  }
  for (const key of shape.edges.keys()) {
    const [from, to] = edgeEnds(key);
    files[from].outbound.push(to);
    files[to].inbound.push(from);
  }
  for (const file of Object.values(files)) {
    file.outbound.sort(compare);
    file.inbound.sort(compare);
  }
  return { root: config.root, files };
}

/**
 * Whether a file of a graph made by {@link graphOfShape} is an entry, as the
 * pathfinder's walk from the entries asks: its doc carried an Entry line at
 * that change, or it is a test, which a runner starts.
 */
export function entryMarked(shape: Shape): (file: GraphFile) => boolean {
  return (file) => shape.files.get(file.codePath)?.entry === true || file.archetype === "test";
}

/** A file's neighbour at a change, with the edge's count. */
export interface Neighbour {
  codePath: string;
  count: number;
}

/** What a file was at a change. */
export interface FileAtChange {
  codePath: string;
  /** Whether the file existed then; the rest is present only when it did. */
  exists: boolean;
  archetype?: string;
  symbols?: number;
  entry?: boolean;
  fileBytes?: number;
  /** The files it had edges to, with their counts. */
  outbound?: Neighbour[];
  /** The files that had edges to it, with their counts. */
  inbound?: Neighbour[];
  /** The documents its authored words linked to that stood then, by path. */
  documents?: string[];
}

/** What a file was in a shape: whether it existed, its shape, and its neighbours either way. */
export function fileOfShape(shape: Shape, codePath: string): FileAtChange {
  const file: FileShape | undefined = shape.files.get(codePath);
  if (!file) {
    return { codePath, exists: false };
  }
  const outbound: Neighbour[] = [];
  const inbound: Neighbour[] = [];
  for (const [key, count] of shape.edges) {
    const [from, to] = edgeEnds(key);
    if (from === codePath) {
      outbound.push({ codePath: to, count });
    }
    if (to === codePath) {
      inbound.push({ codePath: from, count });
    }
  }
  outbound.sort((a, b) => compare(a.codePath, b.codePath));
  inbound.sort((a, b) => compare(a.codePath, b.codePath));
  const documents = [...shape.docLinks].map(edgeEnds).filter(([from]) => from === codePath).map(([, doc]) => doc).sort(compare);
  return {
    codePath,
    exists: true,
    archetype: file.archetype,
    symbols: file.symbols,
    entry: file.entry,
    ...(file.fileBytes !== undefined ? { fileBytes: file.fileBytes } : {}),
    outbound,
    inbound,
    documents
  };
}

/** A file's rows at a change, with the links that leave and reach it. */
export interface RowsAtChange {
  codePath: string;
  /** Whether the file existed then. */
  exists: boolean;
  /** Whether the sequence carries the file's rows; false for a sequence made without them. */
  carried: boolean;
  rows?: FileRows;
  /** The links from its lines and its symbols to other files. */
  outbound?: RowLink[];
  /** The links from other files to it or its symbols. */
  inbound?: RowLink[];
}

/** What a file's rows were at a moment: whether it existed and its rows were carried, and its links either way. */
export function rowsOfFile(moment: Moment, codePath: string): RowsAtChange {
  const exists = moment.shape.files.has(codePath);
  const rows = moment.rows.get(codePath);
  if (!exists || !rows) {
    return { codePath, exists, carried: rows !== undefined };
  }
  const links = linksOf(moment.rows);
  return { codePath, exists, carried: true, rows, outbound: links.filter((link) => link.from === codePath), inbound: links.filter((link) => link.to === codePath) };
}

/** One end of a link at a moment, already resolved: a file, and one row of it by its anchor in that moment's rows, or the file whole. */
export interface MomentEnd {
  codePath: string;
  symbol?: string;
}

/**
 * What a row's address names among a file's rows at a past moment. A moment keeps each row's name, anchor and kind,
 * and neither the type that holds it nor its parameter types, so an address that needs those cannot be read there:
 *
 * - `one`, `by: "address"`: the address, or the heading or anchor that moment gave a row, names one row of it.
 * - `one`, `by: "name"`: the address names a row of today's scan, and one row of that name and kind stood then. It is
 *   taken by its name, and the caller says so: the moment cannot say it is the same overload.
 * - `several`: the address names several rows of that moment.
 * - `not known at this precision`: several rows of that name and kind stood then, and nothing kept tells them apart.
 * - `not at this moment`: no row answers.
 */
export type MomentRow =
  | { outcome: "one"; row: RowSymbol; by: "address" | "name" }
  | { outcome: "several"; candidates: RowSymbol[] }
  | { outcome: "not known at this precision"; candidates: RowSymbol[] }
  | { outcome: "not at this moment" };

/**
 * Resolves the row part of an address against a file's rows at a moment, by the resolver every scan uses
 * (`resolveAddress`), at the precision the moment keeps.
 *
 * @param codePath - The file, as the moment holds it.
 * @param rows - The file's rows at the moment.
 * @param row - The row part of the address, as written after the `#`.
 * @param today - The name and kind of the row this address names in today's scan, when it names one there.
 */
export function rowAtMoment(codePath: string, rows: FileRows, row: string, today?: { name: string; kind: string }): MomentRow {
  const resolved = resolveAddress({ files: { [codePath]: { codePath, symbols: rows.symbols } } }, { kind: "row", path: codePath, row });
  if (resolved.outcome === "one" && resolved.thing.kind === "row") return { outcome: "one", row: resolved.thing.row, by: "address" };
  if (resolved.outcome === "several") {
    return { outcome: "several", candidates: resolved.candidates.flatMap((thing) => (thing.kind === "row" ? [thing.row] : [])) };
  }
  if (today) {
    const named = rows.symbols.filter((symbol) => symbolName(symbol) === today.name && symbol.kind === today.kind);
    if (named.length === 1) return { outcome: "one", row: named[0], by: "name" };
    if (named.length > 1) return { outcome: "not known at this precision", candidates: named };
  }
  return { outcome: "not at this moment" };
}

/**
 * The links at a moment from one end to another, in both directions: from a file or a symbol of it to a file or a
 * symbol of it. Each named end must match the recorded anchor of the reference or dependency.
 */
export function linksBetween(rows: Rows, one: MomentEnd, other: MomentEnd): RowLink[] {
  const touches = (link: RowLink, from: MomentEnd, to: MomentEnd): boolean =>
    link.from === from.codePath && link.to === to.codePath && (from.symbol === undefined || link.fromSymbol === from.symbol) && (to.symbol === undefined || link.toSymbol === to.symbol);
  return linksOf(rows, new Set([one.codePath, other.codePath])).filter((link) => touches(link, one, other) || touches(link, other, one));
}

/** What changed from one change of a sequence to a later one, every list sorted. */
export interface ChangesBetween {
  from: CommitInfo;
  to: CommitInfo;
  /** Files at the later change that did not descend from a file at the earlier one. */
  born: string[];
  /** Files at the earlier change with no descendant at the later one, by their earlier paths. */
  dead: string[];
  /** Files that stand at the later change under another path, through every rename between. */
  renamed: Array<{ from: string; to: string }>;
  /** Directories renamed whole across the span, by the rule each step's renames are read by, over the files' composed renames. */
  directoriesRenamed: Array<{ from: string; to: string }>;
  /** Files whose symbol count differs, by their later paths. */
  resized: Array<{ codePath: string; before: number; after: number }>;
  /** Files whose archetype differs, by their later paths. */
  rekinded: Array<{ codePath: string; before: string; after: string }>;
  /** Files whose entry mark differs, by their later paths. */
  entries: Array<{ codePath: string; before: boolean; after: boolean }>;
  /** Surviving files modified in place across the span and not already listed under created, renamed, resized, kind changed, or entry changed. */
  edited: string[];
  /** Edges at the later change that were not at the earlier one, followed through the renames, by their later paths. */
  edgesAdded: Array<{ from: string; to: string }>;
  /** Edges at the earlier change that are not at the later one, by their earlier paths. */
  edgesRemoved: Array<{ from: string; to: string }>;
  /** Edges standing at both ends whose reference count changed, by their later paths. */
  edgesChanged: Array<{ from: string; to: string; before: number; after: number }>;
  /** Links from a file's authored words to a document at the later change that were not at the earlier one, the file followed through the renames, by its later path. */
  docLinksAdded: Array<{ from: string; doc: string }>;
  /** Doc links at the earlier change that are not at the later one, by the file's earlier path. */
  docLinksRemoved: Array<{ from: string; doc: string }>;
  /** Unchanged surviving files at the later change connected to an edge or document-link change across the span. */
  affectedNeighbours: string[];
}

/**
 * What changed from step `from` to the later step `to`, a file followed
 * through every rename between, so that a file renamed twice is one rename
 * and a file born and dead between them is neither.
 */
export function changesBetween(sequence: TimelineInput, from: number, to: number): ChangesBetween {
  if (to < from) {
    throw new RangeError(`step ${to} comes before step ${from}; give the earlier change first`);
  }
  const before = seek(sequence, from);
  const changes: ShapeChange[] = [];
  for (let step = from + 1; step <= to; step += 1) {
    changes.push(changeAt(sequence, step));
  }
  const { origins: origin, dead, born: bornSince, modified: modifiedSince } = followChanges(changes, before.files.keys());

  const after = seek(sequence, to);
  const later = new Map<string, string>([...origin].map(([current, earlier]) => [earlier, current]));
  const renamed: ChangesBetween["renamed"] = [];
  const resized: ChangesBetween["resized"] = [];
  const rekinded: ChangesBetween["rekinded"] = [];
  const entries: ChangesBetween["entries"] = [];
  for (const [current, earlier] of origin) {
    const fileBefore = before.files.get(earlier)!;
    const fileAfter = after.files.get(current)!;
    if (current !== earlier) {
      renamed.push({ from: earlier, to: current });
    }
    if (fileBefore.symbols !== fileAfter.symbols) {
      resized.push({ codePath: current, before: fileBefore.symbols, after: fileAfter.symbols });
    }
    if (fileBefore.archetype !== fileAfter.archetype) {
      rekinded.push({ codePath: current, before: fileBefore.archetype, after: fileAfter.archetype });
    }
    if (fileBefore.entry !== fileAfter.entry) {
      entries.push({ codePath: current, before: fileBefore.entry, after: fileAfter.entry });
    }
  }

  const edgesRemoved: ChangesBetween["edgesRemoved"] = [];
  const edgesChanged: ChangesBetween["edgesChanged"] = [];
  const followed = new Set<string>();
  for (const [key, countBefore] of before.edges) {
    const [source, target] = edgeEnds(key);
    const laterSource = later.get(source);
    const laterTarget = later.get(target);
    if (laterSource !== undefined && laterTarget !== undefined) {
      const laterKey = edgeKey(laterSource, laterTarget);
      const countAfter = after.edges.get(laterKey);
      if (countAfter !== undefined) {
        followed.add(laterKey);
        if (countAfter !== countBefore) {
          edgesChanged.push({ from: laterSource, to: laterTarget, before: countBefore, after: countAfter });
        }
        continue;
      }
    }
    edgesRemoved.push({ from: source, to: target });
  }
  const edgesAdded = [...after.edges.keys()].filter((key) => !followed.has(key)).map((key) => {
    const [source, target] = edgeEnds(key);
    return { from: source, to: target };
  });

  const docLinksRemoved: ChangesBetween["docLinksRemoved"] = [];
  const followedLinks = new Set<string>();
  for (const key of before.docLinks) {
    const [source, doc] = edgeEnds(key);
    const laterSource = later.get(source);
    if (laterSource !== undefined && after.docLinks.has(edgeKey(laterSource, doc))) {
      followedLinks.add(edgeKey(laterSource, doc));
    } else {
      docLinksRemoved.push({ from: source, doc });
    }
  }
  const docLinksAdded = [...after.docLinks].filter((key) => !followedLinks.has(key)).map((key) => {
    const [source, doc] = edgeEnds(key);
    return { from: source, doc };
  });

  const alreadyNamed = new Set<string>([
    ...bornSince,
    ...renamed.map((rename) => rename.to),
    ...resized.map((file) => file.codePath),
    ...rekinded.map((file) => file.codePath),
    ...entries.map((file) => file.codePath)
  ]);
  const edited = [...modifiedSince].filter((path) => after.files.has(path) && !alreadyNamed.has(path)).sort(compare);
  const directLive = new Set<string>([...alreadyNamed, ...edited]);
  const affected = new Set<string>();
  const noteNeighbour = (path: string | undefined): void => {
    if (path !== undefined && after.files.has(path) && !directLive.has(path)) affected.add(path);
  };
  for (const edge of edgesAdded) {
    noteNeighbour(edge.from);
    noteNeighbour(edge.to);
  }
  for (const edge of edgesChanged) {
    noteNeighbour(edge.from);
    noteNeighbour(edge.to);
  }
  for (const edge of edgesRemoved) {
    noteNeighbour(later.get(edge.from));
    noteNeighbour(later.get(edge.to));
  }
  for (const link of docLinksAdded) noteNeighbour(link.from);
  for (const link of docLinksRemoved) noteNeighbour(later.get(link.from));

  const byPair = (a: { from: string; to: string }, b: { from: string; to: string }): number => compare(a.from, b.from) || compare(a.to, b.to);
  const byLink = (a: { from: string; doc: string }, b: { from: string; doc: string }): number => compare(a.from, b.from) || compare(a.doc, b.doc);
  return {
    from: commitAt(sequence, from),
    to: commitAt(sequence, to),
    born: [...bornSince].sort(compare),
    dead: dead.sort(compare),
    renamed: renamed.sort(byPair),
    directoriesRenamed: directoryRenames(before.files.keys(), after.files.keys(), renamed.map((rename) => [rename.from, rename.to])).map(([from, to]) => ({ from, to })),
    resized: resized.sort((a, b) => compare(a.codePath, b.codePath)),
    rekinded: rekinded.sort((a, b) => compare(a.codePath, b.codePath)),
    entries: entries.sort((a, b) => compare(a.codePath, b.codePath)),
    edited,
    edgesAdded: edgesAdded.sort(byPair),
    edgesRemoved: edgesRemoved.sort(byPair),
    edgesChanged: edgesChanged.sort(byPair),
    docLinksAdded: docLinksAdded.sort(byLink),
    docLinksRemoved: docLinksRemoved.sort(byLink),
    affectedNeighbours: [...affected].sort(compare)
  };
}

/** What a run of consecutive changes does to the files that stood before the first of them, and the files it bears. */
export interface FollowedChanges {
  /** Each file that stood before the first change and stands after the last, by its later path, with its earlier path. */
  origins: Map<string, string>;
  /** Files that stood before the first change and not after the last, by their earlier paths, in the order they died. */
  dead: string[];
  /** Files born between that stand after the last change, by their later paths. */
  born: Set<string>;
  /** Surviving files that stood before the first change and were modified in place or changed in bytes along the run, by their later paths. */
  modified: Set<string>;
}

/**
 * Follows a run of consecutive changes, oldest first, from the files that
 * stood before the first of them (`standing`): a file renamed twice is one
 * move, a file born and dead between is neither, and a file dead on the way
 * is dead whatever happened to its path after.
 */
export function followChanges(changes: Iterable<ShapeChange>, standing: Iterable<string>): FollowedChanges {
  // The earlier path of every file now standing that stood before; a file born since has none.
  const origins = new Map<string, string>([...standing].map((path) => [path, path]));
  const dead: string[] = [];
  const born = new Set<string>();
  const modified = new Set<string>();
  for (const change of changes) {
    const renamedOrigins = change.renamed.map(([old, current]): [string, string | undefined] => [current, origins.get(old)]);
    const renamedModified = change.renamed.filter(([old]) => modified.has(old)).map(([, current]) => current);
    for (const [old, current] of change.renamed) {
      origins.delete(old);
      modified.delete(old);
      if (born.delete(old)) {
        born.add(current);
      }
    }
    for (const [current, earlier] of renamedOrigins) {
      if (earlier !== undefined) {
        origins.set(current, earlier);
      }
    }
    for (const current of renamedModified) {
      modified.add(current);
    }
    for (const path of change.dead) {
      const earlier = origins.get(path);
      if (earlier !== undefined) {
        dead.push(earlier);
        origins.delete(path);
      }
      born.delete(path);
      modified.delete(path);
    }
    for (const [path] of change.born) {
      born.add(path);
    }
    for (const path of change.modified) {
      if (!born.has(path)) modified.add(path);
    }
    for (const [path] of change.bytesChanged) {
      if (!born.has(path)) modified.add(path);
    }
  }
  return { origins, dead, born, modified };
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
