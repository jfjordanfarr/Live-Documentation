/**
 * Find paths, reach and disconnected groups over the scan.
 *
 * @remarks
 * The Explorer and inspect use the same breadth-first walk. A file step can
 * follow any dependency. A symbol step can continue only from the row where
 * the preceding reference landed. A file answer keeps those limits visible.
 * An answer that falls short of the question also says what the scan did not
 * read on the files a path could have passed through, so that "no path found"
 * is never read as "no connection".
 *
 * @module
 */

import type { StoredEntry } from "@live-documentation/stored-form";

import { isDocumentArchetype, isUnsupported } from "../config/liveDocumentationConfig";
import { symbolName } from "./document";
import { fileAt, type EdgeBasis, type GraphFile, type GraphSymbol, type LiveDocGraph } from "./graph";

/** Traversal direction for graph searches. */
export type Direction = "outbound" | "inbound" | "both";

/** One way through the graph: outbound follows what a file depends on, inbound what depends on it. */
export type OneWay = Exclude<Direction, "both">;

/** The files or rows one step from a position, in the direction of a walk. */
export type Neighbours<Id = string> = (id: Id) => Iterable<Id>;

/** A file the walk did not go on from: nothing new lay beyond it, or it stood at the depth limit. */
export interface WalkStop<Id = string> {
  id: Id;
  reason: "terminal" | "max-depth";
}

/** What one breadth-first walk from a set of files found. */
export interface Walk<Id = string> {
  /** Every file reached, by the fewest hops from a start; the starts at 0. */
  hops: Map<Id, number>;
  /** The file each reached file was first reached from; a start has none. */
  parents: Map<Id, Id>;
  /** The first target met, when targets were given; the walk ends there. */
  reached?: Id;
  /** Where the walk stopped, in the order it met them. */
  stops: WalkStop<Id>[];
}

/**
 * Walks breadth-first from a set of files along the neighbours given: every
 * start at depth 0, each file visited once. A target is recognised as it is
 * taken from the queue, a start among the targets at once, and the walk ends
 * at the first. A file at the depth limit is not expanded and is a `max-depth`
 * stop; a file with nothing new beyond it is a `terminal` stop.
 */
export function walk<Id = string>(
  starts: Iterable<Id>,
  neighbours: Neighbours<Id>,
  maxDepth: number = Infinity,
  targets?: Pick<ReadonlySet<Id>, "has">
): Walk<Id> {
  const hops = new Map<Id, number>();
  const parents = new Map<Id, Id>();
  const stops: WalkStop<Id>[] = [];
  const queue: Id[] = [];
  for (const start of starts) {
    if (!hops.has(start)) {
      hops.set(start, 0);
      queue.push(start);
    }
  }

  // Each file is enqueued once; the cursor avoids repeated array shifting.
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const id = queue[cursor];
    const depth = hops.get(id)!;
    if (targets?.has(id)) {
      return { hops, parents, reached: id, stops };
    }
    if (depth >= maxDepth) {
      stops.push({ id, reason: "max-depth" });
      continue;
    }
    let expanded = false;
    for (const next of neighbours(id)) {
      if (hops.has(next)) {
        continue;
      }
      hops.set(next, depth + 1);
      parents.set(next, id);
      queue.push(next);
      expanded = true;
    }
    if (!expanded) {
      stops.push({ id, reason: "terminal" });
    }
  }

  return { hops, parents, stops };
}

/** Two ends of a path made apart, and which end gave way: the outer of two nested ends, or both when they are one. */
export interface EndsApart {
  from: Set<string>;
  to: Set<string>;
  /** `from` or `to` when that end held the other and was taken without it; `same` when the two are one end. */
  narrowed?: "from" | "to" | "same";
}

/**
 * The files each end of a path stands for, made apart. An end is a file or a directory, so two ends are apart or one
 * holds the other (root's rule, 2026-11-22, after the engine review found a path between nested ends lost): when one
 * holds the other, the path runs between the inner end and the rest of the outer; when the two are the same, there is
 * no path, as one file is never a path to itself. Ends that overlap otherwise keep the starts and lose the shared files
 * from the targets.
 */
export function endsApart(starts: Iterable<string>, targets: Iterable<string>): EndsApart {
  const from = new Set(starts);
  const to = new Set(targets);
  if (from.size === 0 || to.size === 0) {
    return { from, to };
  }
  const toInFrom = [...to].every((id) => from.has(id));
  const fromInTo = [...from].every((id) => to.has(id));
  if (toInFrom && fromInTo) {
    return { from: new Set(), to: new Set(), narrowed: "same" };
  }
  if (toInFrom) {
    return { from: new Set([...from].filter((id) => !to.has(id))), to, narrowed: "from" };
  }
  if (fromInTo) {
    return { from, to: new Set([...to].filter((id) => !from.has(id))), narrowed: "to" };
  }
  return { from, to: new Set([...to].filter((id) => !from.has(id))) };
}

/**
 * The walk from one set of files to another, as a path between two ends is asked on either surface: an end is one
 * file or every file under a directory (see {@link under}), made apart by {@link endsApart}. The Explorer's path and
 * the command line's both walk through here (2026-11-22).
 */
export function walkBetween(starts: Iterable<string>, targets: Iterable<string>, neighbours: Neighbours, maxDepth: number = Infinity): Walk {
  const { from, to } = endsApart(starts, targets);
  return walk(from, neighbours, maxDepth, to);
}

/**
 * Whether a path is the directory or stands under it; the scan root, "", holds everything. The files a directory
 * stands for as the end of a path, on the page and at the command line (moved here from the Explorer on 2026-11-22,
 * so that both read one rule).
 */
export const under = (path: string, directory: string): boolean =>
  directory === "" || path === directory || path.startsWith(`${directory}/`);

/** The files from a start of the walk to a file it reached, the start first. */
export function pathTo<Id>(found: Walk<Id>, id: Id): Id[] {
  const path: Id[] = [];
  for (let cursor: Id | undefined = id; cursor !== undefined; cursor = found.parents.get(cursor)) {
    path.push(cursor);
  }
  return path.reverse();
}

/** Every file a path reaches from the starts, with the fewest hops to it; the starts themselves are not listed. */
export function reachFrom(starts: Iterable<string>, neighbours: Neighbours, maxDepth: number = Infinity): Map<string, number> {
  const from = [...starts];
  const reached = walk(from, neighbours, maxDepth).hops;
  for (const start of from) {
    reached.delete(start);
  }
  return reached;
}

// ============================================================================
// Reachability from the entry points
// ============================================================================

/** True when something outside the code starts the file: its doc carries an Entry line, or it is a test, which a runner starts. */
export function isEntry(file: GraphFile): boolean {
  return file.entries.length > 0 || file.archetype === "test";
}

/** A file a reachability walk starts from: an entry of the scan with its lines, or a file asked for. */
export interface Start {
  codePath: string;
  entries: StoredEntry[];
  /** The file is a test, an entry by its archetype. */
  test: boolean;
}

/** What is reachable along dependencies from the graph's entry points, or from the files asked for. */
export interface Reachability {
  /** `entries` when the starts are the graph's entry points; `asked` when they were given. */
  from: "entries" | "asked";
  /** The files walked from, in path order. */
  starts: Start[];
  /** Every file a path reaches from a start, nearest first and then by path; the starts themselves are not listed. */
  reached: { codePath: string; hops: number }[];
  /** The files of the graph that no path from a start reaches, in path order, but for those not read whole. */
  unreachable: string[];
  /**
   * The files no path from a start reaches that no reader read (their docs'
   * archetype `unsupported` via {@link isUnsupported} with no `unreadLines`),
   * in path order: whatever wires them is unknown, so they are neither reached
   * nor unreachable. Mutually exclusive with `partlyRead` and `notRead`.
   */
  unsupported: string[];
  /**
   * The files no path from a start reaches whose reader could not read some of
   * their lines (`unreadLines` without `unreadWhole`), in path order: an unread
   * line may declare what another file uses, so they too are neither reached nor
   * unreachable (since 2026-12-04). Checked before `isUnsupported` so partly-read
   * files carrying `archetype: "unsupported"` partition cleanly without double-counting.
   */
  partlyRead: string[];
  /**
   * The files no path from a start reaches whose reader read none of their lines
   * (`unreadLines` with `unreadWhole`), in path order: checked before `isUnsupported`
   * so whole-file parse failures partition apart from `partlyRead` and `unsupported`.
   */
  notRead: string[];
  /** The files that only a path from a test reaches, in path order; empty when the starts were given. */
  testsOnly: string[];
}

/**
 * Walks from the graph's entry points, or from the files asked for, along what
 * each depends on: one walk from every start, and, from the entries, a second
 * from the entries that are not tests, so that what only a test reaches is told
 * apart. A file asked for that the graph does not hold is left out. A file no
 * path reaches that no reader read is listed as unsupported, and one some
 * of whose lines its reader could not read as partly read, each apart from the
 * unreachable: a workflow or a shell script is not dead code because nothing yet
 * reads its wires, nor a C# file whose declarations the grammar could not read.
 *
 * @param graph - The graph to walk.
 * @param asked - The files to walk from; the graph's entry points when absent.
 * @param maxDepth - The most hops a path takes.
 * @param entry - Which files are entry points: by default {@link isEntry}; a graph that carries entry marks without their Entry lines, as a past change's shape does, names its own.
 */
export function reachability(
  graph: LiveDocGraph,
  asked?: readonly string[],
  maxDepth: number = Infinity,
  entry: (file: GraphFile) => boolean = isEntry
): Reachability {
  const files = Object.keys(graph.files).sort(compare);
  const startPaths = asked ? [...new Set(asked)].filter((id) => fileAt(graph.files, id)).sort(compare) : files.filter((id) => entry(graph.files[id]));
  const starts: Start[] = startPaths.map((codePath) => ({ codePath, entries: graph.files[codePath].entries, test: graph.files[codePath].archetype === "test" }));
  const neighbours = (id: string): Iterable<string> =>
    !asked && isDocumentArchetype(graph.files[id]) ? [] : getNeighbors(graph, id, "outbound");
  const fromAll = reachFrom(startPaths, neighbours, maxDepth);
  const reached = [...fromAll].map(([codePath, hops]) => ({ codePath, hops })).sort((a, b) => a.hops - b.hops || compare(a.codePath, b.codePath));
  const startSet = new Set(startPaths);
  const unreached = files.filter((id) => !startSet.has(id) && !fromAll.has(id));
  const read = (reading: Reading): string[] => unreached.filter((id) => readingOf(graph.files[id]) === reading);
  const notRead = read("none");
  const partlyRead = read("partly");
  const unsupported = read("unsupported");
  const apart = new Set([...unsupported, ...partlyRead, ...notRead]);
  const unreachable = unreached.filter((id) => !apart.has(id) && !isDocumentArchetype(graph.files[id]));
  let testsOnly: string[] = [];
  if (!asked) {
    const fromCode = reachFrom(starts.filter((start) => !start.test).map((start) => start.codePath), neighbours, maxDepth);
    testsOnly = files.filter((id) => fromAll.has(id) && !fromCode.has(id));
  }
  return { from: asked ? "asked" : "entries", starts, reached, unreachable, unsupported, partlyRead, notRead, testsOnly };
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * How much of a file its reader read. Unread lines are asked first, so a file whose reader failed keeps its own word
 * (`partly`, or `none` when every line went unread) although its archetype also says unsupported.
 */
type Reading = "read" | "partly" | "none" | "unsupported";

function readingOf(file: GraphFile): Reading {
  if ((file.unreadLines?.length ?? 0) > 0) return file.unreadWhole === true ? "none" : "partly";
  return isUnsupported(file) ? "unsupported" : "read";
}

// ============================================================================
// What a walk could not see
// ============================================================================

/** A name a file uses that the scan joins to no file: a call nothing here answers, or a path where the scan holds no file. */
export interface UnansweredName {
  file: string;
  /** The name as the file's dependency line writes it. */
  label: string;
  /** How the name was observed, where the reader said: a contract both sides would share, or configuration. */
  basis?: EdgeBasis;
  /** The kind of opening the name says, where it says one: a route, a procedure, a service contract, a database object. */
  opening?: string;
}

/**
 * What the scan did not read on a set of files. A walk follows only the lines the readers drew. Each list here is a
 * place where a line may be missing, so a walk that found no path through these files has not shown there is none.
 * An empty report is no proof either: a use no reader recognises leaves no line and no mark.
 */
export interface NotRead {
  /** How many files were examined. */
  examined: number;
  /** Files whose reader could not read some of their lines, in path order. */
  partlyRead: string[];
  /** Files whose reader read none of their lines, in path order. */
  notRead: string[];
  /** Files of a kind no reader reads, in path order. */
  unsupported: string[];
  /** Names the files use that the scan joins to no file, in path order then by name. Packages and builtins are not listed. */
  unanswered: UnansweredName[];
  /** Names a reader read and drew no line for, counted by file and by the reader's reason. */
  leftUnlinked: Array<{ file: string; reason: string; names: number }>;
  /** Connections to files the scan was told to leave out, counted by file. The left-out files are never named. */
  leftOut: Array<{ file: string; connections: number }>;
}

/** What the scan did not read on the files given. A path the graph does not hold is skipped. */
export function notReadOn(graph: LiveDocGraph, files: Iterable<string>): NotRead {
  const report: NotRead = { examined: 0, partlyRead: [], notRead: [], unsupported: [], unanswered: [], leftUnlinked: [], leftOut: [] };
  for (const id of [...new Set(files)].sort(compare)) {
    const file = fileAt(graph.files, id);
    if (!file) continue;
    report.examined += 1;
    const reading = readingOf(file);
    if (reading === "partly") report.partlyRead.push(id);
    else if (reading === "none") report.notRead.push(id);
    else if (reading === "unsupported") report.unsupported.push(id);
    let leftOut = 0;
    const named = new Map<string, UnansweredName>();
    for (const edge of file.edges) {
      if (edge.to !== undefined) continue;
      if (edge.leftOut) leftOut += 1;
      // A package or a builtin lies outside every scan. Only a name observed under a basis, or a path of the scan's
      // own that leads to no file, marks a place where a line within the scan may be missing.
      else if (edge.basis !== undefined || edge.unresolved) {
        named.set(`${edge.label}\0${edge.basis ?? ""}\0${edge.opening ?? ""}`, {
          file: id, label: edge.label, ...(edge.basis ? { basis: edge.basis } : {}), ...(edge.opening ? { opening: edge.opening } : {})
        });
      }
    }
    report.unanswered.push(...[...named.values()].sort((a, b) => compare(a.label, b.label) || compare(a.opening ?? "", b.opening ?? "")));
    for (const group of file.leftUnlinked ?? []) report.leftUnlinked.push({ file: id, reason: group.reason, names: group.names.length });
    if (leftOut > 0) report.leftOut.push({ file: id, connections: leftOut });
  }
  return report;
}

/** The files a path could pass through from the files that use: themselves, and all they use within the depth. */
function usedFrom(graph: LiveDocGraph, users: readonly string[], maxDepth: number): string[] {
  const present = users.filter((id) => fileAt(graph.files, id) !== undefined);
  return [...walk(present, (id) => getNeighbors(graph, id, "outbound"), maxDepth).hops.keys()];
}

// ============================================================================
// Disconnected groups
// ============================================================================

/** One connected component: files each joined to every other by some chain of links, whichever way each link runs. */
export interface Component {
  /** The most connected member: the most distinct neighbours among the ids, ties by id ascending. */
  seed: string;
  /** Every member, by id ascending. */
  members: string[];
}

/**
 * Partitions ids into connected components over the neighbours given. A link
 * joins its two ends whichever end names it, so a one-way neighbour function
 * gives the same groups as one that runs both ways, and the result does not
 * depend on the order of the ids. A neighbour outside the ids, or an id named
 * as its own neighbour, is ignored; a file with no link is a component of one.
 * The components come largest first, then by seed; the seed is chosen by
 * {@link Component.seed}'s rule, so that it is the same on every machine.
 */
export function components(ids: Iterable<string>, neighbours: Neighbours): Component[] {
  const beside = new Map<string, Set<string>>();
  for (const id of ids) {
    beside.set(id, new Set());
  }
  for (const [id, near] of beside) {
    for (const next of neighbours(id)) {
      if (next !== id && beside.has(next)) {
        near.add(next);
        beside.get(next)!.add(id);
      }
    }
  }

  const found: Component[] = [];
  const unseen = new Set([...beside.keys()].sort(compare));
  for (const start of unseen) {
    const members = [...walk([start], (id) => beside.get(id)!).hops.keys()].sort(compare);
    let seed = members[0];
    for (const id of members) {
      unseen.delete(id);
      if (beside.get(id)!.size > beside.get(seed)!.size) {
        seed = id;
      }
    }
    found.push({ seed, members });
  }
  return found.sort((a, b) => b.members.length - a.members.length || compare(a.seed, b.seed));
}

/** A graph's files as its disconnected groups: the groups of two or more, and the files joined to none. */
export interface FileGroups {
  /** Every group of two or more files, largest first, then by seed; each with its size and its members in path order. */
  groups: { seed: string; size: number; members: string[] }[];
  /** The files no dependency joins to another, either way, in path order. */
  alone: string[];
}

/**
 * The disconnected groups of a graph's files over their dependencies, either
 * way: what `inspect --groups` prints and the Knowledge Sources panel lists,
 * so that the two give one answer.
 */
export function fileGroups(graph: LiveDocGraph): FileGroups {
  const found = components(Object.keys(graph.files), (id) => getNeighbors(graph, id, "outbound"));
  return {
    groups: found.filter((group) => group.members.length > 1).map((group) => ({ seed: group.seed, size: group.members.length, members: group.members })),
    alone: found.filter((group) => group.members.length === 1).map((group) => group.seed)
  };
}

/** Entry in the search frontier, representing a node that couldn't be explored further. */
export interface FrontierEntry {
  node: string;
  reason: "terminal" | "max-depth" | "missing-doc";
  missingDependency?: string;
}

/** Result of a file-level path search. */
export interface PathSearchResult {
  path?: string[];
  visited: Set<string>;
  frontier: FrontierEntry[];
}

/** A reference that may include a symbol (e.g., "file.ts#SymbolName"). */
export interface SymbolReference {
  codePath: string;
  symbol?: string;
}

/** One file (optionally one row) or the files a directory stands for. */
export type PathEnd = SymbolReference | { files: readonly string[]; symbol?: never };

/** A scan, or just the file neighbours available in a historical picture. */
export type PathGraph = LiveDocGraph | Record<OneWay, Neighbours>;

/** Which parts of a named question a file path leaves unconfirmed, in the order asked. */
export type Unproved = "from" | "to" | "through";

/** Structured verdict of a path search: continuous row evidence, file-level connection only, or no path found. */
export type RouteVerdict = "found-rows" | "found-files" | "no-path";

/** A route in the order asked. Only rows supported by the references on this route are named. */
export interface Route {
  match: "symbols" | "files" | "none";
  /** Structured verdict matching `match` (`found-rows`, `found-files`, or `no-path`). */
  verdict: RouteVerdict;
  direction: OneWay;
  steps: SymbolReference[];
  unproved: Unproved[];
  /** The file search, for reporting how far an unsuccessful walk got. */
  search?: PathSearchResult;
  /**
   * Present when the answer falls short of the question, on a scan (a past moment's picture carries no such facts).
   * When no path was found: every file a path each way tried could have passed through, which is whatever the using
   * end uses within the depth. When files answered a question about rows: the files of the route shown.
   */
  notRead?: NotRead;
}

// ============================================================================
// File-level search
// ============================================================================

/**
 * The shortest path from one file to another, by the walk, with the frontier
 * the CLI reports when there is none: where the walk stopped and why, and, on
 * an outbound search, the dependencies that resolved to no file.
 *
 * @param graph - The Live Doc graph
 * @param from - Source node code path, or the files of a directory
 * @param to - Target node code path, or the files of a directory
 * @param direction - "outbound" follows dependencies, "inbound" follows dependents
 * @param maxDepth - Maximum traversal depth
 * @returns Search result with path (if found), visited nodes, and frontier
 */
export function searchGraph(
  graph: PathGraph,
  from: string | readonly string[],
  to: string | readonly string[],
  direction: OneWay,
  maxDepth: number
): PathSearchResult {
  const found = walkBetween(typeof from === "string" ? [from] : from, typeof to === "string" ? [to] : to, neighboursOf(graph, direction), maxDepth);
  const visited = new Set(found.hops.keys());
  if (found.reached !== undefined) {
    return { path: pathTo(found, found.reached), visited, frontier: [] };
  }

  const frontier: FrontierEntry[] = found.stops.map((stop) => ({
    node: stop.id,
    reason: stop.reason
  }));

  // An outbound search also reports what could not be followed: dependencies that resolved to no file.
  if (direction === "outbound" && "files" in graph) {
    const missing = new Map<string, FrontierEntry>();
    for (const node of visited) {
      const file = graph.files[node];
      if (!file) {
        continue;
      }
      for (const edge of file.edges) {
        if (!edge.to) {
          missing.set(`${node}|${edge.label}`, {
            node,
            reason: "missing-doc",
            missingDependency: edge.label
          });
        }
      }
    }
    frontier.push(...missing.values());
  }

  return { path: undefined, visited, frontier };
}

/**
 * Gets the neighbors of a node based on traversal direction.
 *
 * @param graph - The Live Doc graph
 * @param node - The node to get neighbors for
 * @param direction - "outbound" for dependencies, "inbound" for dependents
 * @returns The neighbouring code paths
 */
export function getNeighbors(graph: LiveDocGraph, node: string, direction: OneWay): readonly string[] {
  const file = fileAt(graph.files, node);
  if (!file) {
    return [];
  }
  return direction === "outbound" ? file.outbound : file.inbound;
}

/** File neighbours on a scan or a picture carrying only the file-level connections. */
export function neighboursOf(graph: PathGraph, direction: OneWay): Neighbours {
  return "files" in graph ? id => getNeighbors(graph, id, direction) : graph[direction];
}

// ============================================================================
// Symbol-level search
// ============================================================================

/**
 * Look a typed name up in the rows a file actually holds. A heading and a slug are both valid exact answers.
 * A shortened spelling comes next (walk and Walk), a different case last. Callers must reject ties.
 */
export function matchingSymbols(file: GraphFile, typed: string): GraphSymbol[] {
  const exact = file.symbols.filter(row => row.name === typed || row.slug === typed);
  if (exact.length) return exact;
  const bare = file.symbols.filter(row => symbolName(row) === typed);
  if (bare.length) return bare;
  const folded = typed.toLowerCase();
  return file.symbols.filter(row => row.name.toLowerCase() === folded || symbolName(row).toLowerCase() === folded);
}

/**
 * A file end can be reached without a row, but cannot carry a named walk any further. Each named position
 * has one identity in both directions. Two rows of one file are different stops, even if they differ only in case.
 */
interface Position extends SymbolReference {
  outbound?: Position[];
  inbound?: Position[];
}

interface Positions {
  whole: Position;
  rows: Map<string, Position>;
  outbound?: boolean;
  inbound?: boolean;
}

/** The scan is immutable. A question indexes only the files it touches, once for the lifetime of the scan. */
const byScan = new WeakMap<LiveDocGraph, Map<string, Positions>>();

function positionsOf(graph: LiveDocGraph, file: GraphFile): Positions {
  let files = byScan.get(graph);
  if (!files) {
    files = new Map();
    byScan.set(graph, files);
  }
  const { codePath, symbols } = file;
  const existing = files.get(codePath);
  if (existing) return existing;
  const rows = new Map<string, Position>();
  // A pin and a path step carry a heading. If two rows share a heading, neither can stand for it.
  const names = new Map<string, string>();
  for (const { slug, name } of symbols) {
    if (!slug) continue;
    const previous = names.get(name);
    if (previous) rows.delete(previous);
    else {
      rows.set(slug, { codePath, symbol: name });
      names.set(name, slug);
    }
  }
  const positions = { whole: { codePath }, rows };
  files.set(codePath, positions);
  return positions;
}

/** Read each source once, even on a walk through a hub with many rows and many users. */
function indexSource(graph: LiveDocGraph, file: GraphFile): void {
  const source = positionsOf(graph, file);
  if (source.outbound) return;
  source.outbound = true;
  for (const edge of file.edges) {
    if (!edge.to || edge.to === file.codePath || (!edge.from && !edge.toSymbol)) continue;
    const provider = fileAt(graph.files, edge.to);
    if (!provider) continue;
    const target = positionsOf(graph, provider);
    const from = (edge.from && source.rows.get(edge.from)) || source.whole;
    const to = (edge.toSymbol && target.rows.get(edge.toSymbol)) || target.whole;
    if (from.symbol !== undefined) (from.outbound ??= []).push(to);
    if (to.symbol !== undefined) (to.inbound ??= []).push(from);
  }
}

function nextRows(graph: LiveDocGraph, row: Position, direction: OneWay): Position[] {
  if (row.symbol === undefined) return [];
  const file = graph.files[row.codePath];
  if (direction === "outbound") indexSource(graph, file);
  else {
    const target = positionsOf(graph, file);
    if (!target.inbound) {
      target.inbound = true;
      for (const user of file.inbound) indexSource(graph, graph.files[user]);
      // Some users may have been indexed by earlier questions. Preserve scan order for equal-length paths.
      for (const pos of target.rows.values()) pos.inbound?.sort((a, b) => compare(a.codePath, b.codePath));
    }
  }
  return row[direction] ?? [];
}

/** A saved pin names the exact heading it was made on. Only typed input may use aliases or ignore case. */
function rowPosition(graph: LiveDocGraph, end: PathEnd, typed = false): Position | undefined {
  if (end.symbol === undefined) return undefined;
  const file = fileAt(graph.files, end.codePath);
  if (!file) return undefined;
  const matches = typed ? matchingSymbols(file, end.symbol) : file.symbols.filter(row => row.name === end.symbol);
  const slug = matches.length === 1 ? matches[0].slug : undefined;
  return slug ? positionsOf(graph, file).rows.get(slug) : undefined;
}

const pathsOf = (end: PathEnd): readonly string[] => "files" in end ? end.files : [end.codePath];
const opposite = (direction: OneWay): OneWay => direction === "outbound" ? "inbound" : "outbound";

/** A single directed question using typed names or slugs, with no fallback to a file route. */
export function searchSymbolPath(
  graph: LiveDocGraph, from: PathEnd, to: PathEnd, direction: OneWay, maxDepth = Infinity
): { found: boolean; path?: SymbolReference[] } {
  const path = rowPath(graph, from, to, direction, maxDepth, true);
  return path ? { found: true, path } : { found: false };
}

/**
 * Walk from a named end. With two named ends always follow the references from user to provider, so
 * reversing the question follows the same evidence. A missing anchor ends the walk at its file.
 */
function rowPath(
  graph: LiveDocGraph, from: PathEnd, to: PathEnd, direction: OneWay, maxDepth: number, typed = false
): SymbolReference[] | undefined {
  const reverse = from.symbol === undefined || (to.symbol !== undefined && direction === "inbound");
  const start = reverse ? to : from;
  const end = reverse ? from : to;
  const origin = rowPosition(graph, start, typed);
  const target = rowPosition(graph, end, typed);
  if (!origin || (end.symbol !== undefined && !target)) return undefined;
  const targets = new Set(pathsOf(end));
  targets.delete(origin.codePath);
  // Two distinct rows in one file can be joined through a second file. A row or a file is never its own path.
  if (target ? target === origin : !targets.size) return undefined;
  const way = reverse ? opposite(direction) : direction;
  const found = walk([origin], row => nextRows(graph, row, way), maxDepth, {
    has: row => target ? row === target : targets.has(row.codePath)
  });
  if (!found.reached) return undefined;
  const path = pathTo(found, found.reached).map(({ codePath, symbol }) => ({ codePath, symbol }));
  if (reverse) path.reverse();
  // A file end is not a request to single out one of its rows.
  if (from.symbol === undefined) delete path[0].symbol;
  if (to.symbol === undefined) delete path[path.length - 1].symbol;
  return path;
}

/** A chain can return to another row of its starting file. That never makes a file its own destination. */
export function symbolReach(graph: LiveDocGraph, from: SymbolReference, direction: OneWay) {
  const origin = rowPosition(graph, from);
  const files = new Map<string, number>();
  const returns = new Set<string>();
  if (origin) {
    for (const [row, hops] of walk([origin], row => nextRows(graph, row, direction)).hops) {
      if (row.codePath === origin.codePath) {
        if (hops && row.symbol !== undefined) returns.add(row.symbol);
      } else if (!files.has(row.codePath)) files.set(row.codePath, hops);
    }
  }
  return { files, returns };
}

/**
 * The preferred route on both surfaces, given canonical row headings. First seek continuous evidence for each.
 * Only after both permitted directions fail may a file route answer instead. For both kinds of
 * question, try what the start uses before what uses it unless the caller chose one direction.
 */
export function routeBetween(
  graph: PathGraph, from: PathEnd, to: PathEnd, direction?: OneWay, maxDepth = Infinity
): Route {
  const ways: OneWay[] = direction ? [direction] : ["outbound", "inbound"];
  if (!pathsOf(from).length || !pathsOf(to).length) {
    return { direction: ways[0], match: "none", verdict: "no-path", steps: [], unproved: [] };
  }
  const named = from.symbol !== undefined || to.symbol !== undefined;
  if (named && "files" in graph) {
    for (const way of ways) {
      const steps = rowPath(graph, from, to, way, maxDepth);
      if (steps) return { direction: way, match: "symbols", verdict: "found-rows", steps, unproved: [] };
    }
  }

  let missed: PathSearchResult | undefined;
  for (const way of ways) {
    const search = searchGraph(graph, pathsOf(from), pathsOf(to), way, maxDepth);
    if (!search.path) {
      if (!missed) missed = search;
      else {
        for (const id of search.visited) missed.visited.add(id);
        for (const stop of search.frontier) missed.frontier.push(stop);
      }
      continue;
    }
    const steps: SymbolReference[] = search.path.map(codePath => ({ codePath }));
    const unproved: Unproved[] = [];
    if (named) {
      // Only an actual incident edge can support a name. On a single hop the two names might
      // occur on different references of the same file pair. Never splice such a pair together.
      const start = "files" in graph ? rowPosition(graph, from) : undefined;
      const end = "files" in graph ? rowPosition(graph, to) : undefined;
      const atStart = start && "files" in graph && nextRows(graph, start, way).some(row => row.codePath === steps[1].codePath);
      const atEnd = end && "files" in graph && nextRows(graph, end, opposite(way)).some(row => row.codePath === steps[steps.length - 2].codePath);
      const separate = steps.length === 2 && atStart && atEnd;
      if (start && atStart && !separate) steps[0].symbol = start.symbol;
      else if (from.symbol !== undefined) unproved.push("from");
      if (end && atEnd && !separate) steps[steps.length - 1].symbol = end.symbol;
      else if (to.symbol !== undefined) unproved.push("to");
      if (!unproved.length) unproved.push("through");
    }
    const notRead = named && "files" in graph ? notReadOn(graph, search.path) : undefined;
    return { direction: way, match: "files", verdict: "found-files", steps, unproved, search, ...(notRead ? { notRead } : {}) };
  }
  // Two ends that are the same files are no walk (`endsApart`), so there is no step an unread line could be hiding.
  if (!("files" in graph) || endsApart(pathsOf(from), pathsOf(to)).narrowed === "same") {
    return { direction: ways[0], match: "none", verdict: "no-path", steps: [], unproved: [], search: missed };
  }
  // A path that follows what files use starts at the using end: the start for an outbound way, the destination for
  // an inbound one. A missing line on any file that end reaches could be the missing step.
  const passable = ways.flatMap(way => usedFrom(graph, pathsOf(way === "outbound" ? from : to), maxDepth));
  return { direction: ways[0], match: "none", verdict: "no-path", steps: [], unproved: [], search: missed, notRead: notReadOn(graph, passable) };
}
