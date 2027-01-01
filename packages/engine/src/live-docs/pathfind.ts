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
import { addressOfRow, type Address } from "./address";
import { NOT_READ, PARTLY_READ, symbolName } from "./document";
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

/**
 * How many paths of the fewest hops lead to a target, for a walk that ended at one. The path a walk returns is the first
 * it met; this counts those as short. Two references between the same two stops are one path, and so are two paths that
 * differ only in targets `end` gives one name: rows of a file, where the file was asked for.
 */
function shortestTo<Id>(
  found: Walk<Id>, neighbours: Neighbours<Id>, targets: Pick<ReadonlySet<Id>, "has">, end: (target: Id) => unknown = target => target
): number {
  if (found.reached === undefined) return 0;
  const length = found.hops.get(found.reached)!;
  const paths = new Map<Id, number>();
  let total = 0;
  // `hops` is in the order of the walk, so every path to a stop has been counted before the walk goes on from it.
  for (const [id, depth] of found.hops) {
    if (depth >= length) break;
    const here = depth === 0 ? 1 : paths.get(id) ?? 0;
    const next = [...new Set(neighbours(id))].filter(stop => found.hops.get(stop) === depth + 1);
    if (depth === length - 1) total += here * new Set(next.filter(stop => targets.has(stop)).map(end)).size;
    else for (const stop of next) paths.set(stop, (paths.get(stop) ?? 0) + here);
  }
  return total;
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

/** How many entries of each list of what was not read are named before the rest are counted. */
export const NOT_READ_LISTED = 10;

/** The files on which something went unread, each once: where a line may be missing. */
export function filesWithGaps(report: NotRead): Set<string> {
  return new Set([...report.partlyRead, ...report.notRead, ...report.unsupported, ...[...report.unanswered, ...report.leftUnlinked, ...report.leftOut].map(({ file }) => file)]);
}

/**
 * What the scan did not read where a path could have run, as bounded lines of text: one line that says nothing was
 * reported, or a heading and one line for each kind of gap with its count, its first entries and how many were cut.
 * A found path prints none. "No path found" beside an empty report is still no proof that nothing connects: a use no
 * reader recognises leaves no line.
 *
 * @param where - Which files were examined, to finish "the N files …".
 * @param clean - What makes a name safe where the lines are shown.
 */
export function notReadWords(report: NotRead, where: string, clean: (text: string) => string = (text) => text): string[] {
  const files = `the ${report.examined} file${report.examined === 1 ? "" : "s"} ${where}`;
  const listed = (entries: string[]): string => {
    const cut = entries.length - NOT_READ_LISTED;
    return `${entries.slice(0, NOT_READ_LISTED).map(clean).join(", ")}${cut > 0 ? `, … and ${cut} more, not listed` : ""}`;
  };
  const count = (n: number, noun: string): string => `${n} ${noun}${n === 1 ? "" : "s"}`;
  const lines: string[] = [];
  if (report.partlyRead.length) lines.push(`  ${PARTLY_READ}: ${count(report.partlyRead.length, "file")} (${listed(report.partlyRead)})`);
  if (report.notRead.length) lines.push(`  ${NOT_READ}: ${count(report.notRead.length, "file")} (${listed(report.notRead)})`);
  if (report.unsupported.length) lines.push(`  Unsupported: ${count(report.unsupported.length, "file")} (${listed(report.unsupported)})`);
  if (report.unanswered.length) {
    lines.push(`  Names nothing in the scan answers: ${report.unanswered.length} (${listed(report.unanswered.map((name) =>
      `${name.label}${name.basis ? ` (${[name.basis, name.opening].filter(Boolean).join(", ")})` : ""} in ${name.file}`))})`);
  }
  if (report.leftUnlinked.length) {
    const names = report.leftUnlinked.reduce((sum, entry) => sum + entry.names, 0);
    const byFile = new Map<string, number>();
    for (const entry of report.leftUnlinked) byFile.set(entry.file, (byFile.get(entry.file) ?? 0) + entry.names);
    lines.push(`  Left unlinked by a reader: ${count(names, "name")} in ${count(byFile.size, "file")} (${listed([...byFile].map(([file, n]) => `${file}: ${n}`))})`);
  }
  if (report.leftOut.length) {
    const connections = report.leftOut.reduce((sum, entry) => sum + entry.connections, 0);
    lines.push(`  Connections to files left out of the scan: ${connections} from ${count(report.leftOut.length, "file")} (${listed(report.leftOut.map((entry) => `${entry.file}: ${entry.connections}`))})`);
  }
  return lines.length ? [`Not read on ${files}:`, ...lines] : [`Nothing reported unread on ${files}.`];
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

/**
 * An end of a walk, already resolved: one file, one row of a file, or the files a folder stands for. A caller resolves
 * what a person named (`resolveAddress`) and refuses where it names several things; the walk never chooses. A row end
 * without `row` is a row asked of a picture that kept only files: the question is still about a row, and files alone
 * can answer it no further than a file path.
 */
export type WalkEnd =
  | { kind: "file"; path: string }
  | { kind: "row"; path: string; row?: GraphSymbol }
  | { kind: "folder"; path: string; files: readonly string[] };

/** One step of a route: a file, and the row of it that the references on the route support, when they support one. */
export interface Step {
  path: string;
  row?: GraphSymbol;
}

/**
 * The address to print or keep for a step. A step with no row is its file. A row that nothing recorded tells from
 * another of its name has no address of its own: it is given its group's, the bare name, with `own` false and how
 * many rows share it, so that a caller can say so.
 */
export function stepAddress(graph: Pick<LiveDocGraph, "files">, step: Step): { address: Address; own: boolean; group?: number } {
  if (!step.row) return { address: { kind: "file", path: step.path }, own: true };
  const file = fileAt(graph.files, step.path);
  const exact = file && addressOfRow(file, step.row);
  if (exact) return { address: exact, own: true };
  const name = symbolName(step.row);
  const group = file?.symbols.filter(row => symbolName(row) === name).length ?? 1;
  return { address: { kind: "row", path: step.path, row: name }, own: false, group };
}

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
  steps: Step[];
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
 * A file end can be reached without a row, but cannot carry a named walk any further. Each named position
 * has one identity in both directions. Two rows of one file are different stops, even if they differ only in case
 * or stand under one heading.
 */
interface Position {
  codePath: string;
  row?: GraphSymbol;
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
  // References name a row by its anchor, which is exact inside one scan and never leaves it. Until 2026-12-16 a step
  // travelled as a heading, so two rows under one heading were both dropped; each is now its own stop. Only an anchor
  // two rows share can stand for neither.
  const shared = new Set<string>();
  for (const row of symbols) {
    if (!row.slug || shared.has(row.slug)) continue;
    if (rows.has(row.slug)) {
      rows.delete(row.slug);
      shared.add(row.slug);
    } else rows.set(row.slug, { codePath, row });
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
    if (from.row !== undefined) (from.outbound ??= []).push(to);
    if (to.row !== undefined) (to.inbound ??= []).push(from);
  }
}

function nextRows(graph: LiveDocGraph, row: Position, direction: OneWay): Position[] {
  if (row.row === undefined) return [];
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

/** The stop a row end stands at: the row the caller resolved, where the scan's references can name it by an anchor. */
function rowPosition(graph: LiveDocGraph, end: WalkEnd): Position | undefined {
  if (end.kind !== "row" || !end.row?.slug) return undefined;
  const file = fileAt(graph.files, end.path);
  return file && positionsOf(graph, file).rows.get(end.row.slug);
}

const isRow = (end: WalkEnd): boolean => end.kind === "row";
const pathsOf = (end: WalkEnd): readonly string[] => end.kind === "folder" ? end.files : [end.path];
const opposite = (direction: OneWay): OneWay => direction === "outbound" ? "inbound" : "outbound";

/**
 * Walk from a named end. With two named ends always follow the references from user to provider, so
 * reversing the question follows the same evidence. A missing anchor ends the walk at its file.
 */
function rowWalk(
  graph: LiveDocGraph, from: WalkEnd, to: WalkEnd, direction: OneWay, maxDepth: number
): { found: Walk<Position>; neighbours: Neighbours<Position>; targets: Pick<ReadonlySet<Position>, "has">; reverse: boolean } | undefined {
  const reverse = !isRow(from) || (isRow(to) && direction === "inbound");
  const start = reverse ? to : from;
  const end = reverse ? from : to;
  const origin = rowPosition(graph, start);
  const target = rowPosition(graph, end);
  if (!origin || (isRow(end) && !target)) return undefined;
  const files = new Set(pathsOf(end));
  files.delete(origin.codePath);
  // Two distinct rows in one file can be joined through a second file. A row or a file is never its own path.
  if (target ? target === origin : !files.size) return undefined;
  const way = reverse ? opposite(direction) : direction;
  const neighbours = (row: Position): Position[] => nextRows(graph, row, way);
  const targets = { has: (row: Position): boolean => target ? row === target : files.has(row.codePath) };
  return { found: walk([origin], neighbours, maxDepth, targets), neighbours, targets, reverse };
}

/** The rows of the first shortest chain between two ends of which one at least is named. */
function rowPath(
  graph: LiveDocGraph, from: WalkEnd, to: WalkEnd, direction: OneWay, maxDepth: number
): Step[] | undefined {
  const walked = rowWalk(graph, from, to, direction, maxDepth);
  if (!walked?.found.reached) return undefined;
  const path = pathTo(walked.found, walked.found.reached).map(({ codePath, row }): Step => ({ path: codePath, ...(row ? { row } : {}) }));
  if (walked.reverse) path.reverse();
  // A file end is not a request to single out one of its rows.
  if (!isRow(from)) delete path[0].row;
  if (!isRow(to)) delete path[path.length - 1].row;
  return path;
}

/** A chain can return to another row of its starting file. That never makes a file its own destination. */
export function symbolReach(graph: LiveDocGraph, from: WalkEnd, direction: OneWay): { files: Map<string, number>; returns: Set<GraphSymbol> } {
  const origin = rowPosition(graph, from);
  const files = new Map<string, number>();
  const returns = new Set<GraphSymbol>();
  if (origin) {
    for (const [stop, hops] of walk([origin], row => nextRows(graph, row, direction)).hops) {
      if (stop.codePath === origin.codePath) {
        if (hops && stop.row !== undefined) returns.add(stop.row);
      } else if (!files.has(stop.codePath)) files.set(stop.codePath, hops);
    }
  }
  return { files, returns };
}

/**
 * The preferred route on both surfaces, given ends already resolved. First seek continuous evidence for each.
 * Only after both permitted directions fail may a file route answer instead. For both kinds of
 * question, try what the start uses before what uses it unless the caller chose one direction.
 */
export function routeBetween(
  graph: PathGraph, from: WalkEnd, to: WalkEnd, direction?: OneWay, maxDepth = Infinity
): Route {
  const ways: OneWay[] = direction ? [direction] : ["outbound", "inbound"];
  if (!pathsOf(from).length || !pathsOf(to).length) {
    return { direction: ways[0], match: "none", verdict: "no-path", steps: [], unproved: [] };
  }
  const named = isRow(from) || isRow(to);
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
    const steps: Step[] = search.path.map(path => ({ path }));
    const unproved: Unproved[] = [];
    if (named) {
      // Only an actual incident edge can support a name. On a single hop the two names might
      // occur on different references of the same file pair. Never splice such a pair together.
      const start = "files" in graph ? rowPosition(graph, from) : undefined;
      const end = "files" in graph ? rowPosition(graph, to) : undefined;
      const atStart = start && "files" in graph && nextRows(graph, start, way).some(row => row.codePath === steps[1].path);
      const atEnd = end && "files" in graph && nextRows(graph, end, opposite(way)).some(row => row.codePath === steps[steps.length - 2].path);
      const separate = steps.length === 2 && atStart && atEnd;
      if (start && atStart && !separate) steps[0].row = start.row;
      else if (isRow(from)) unproved.push("from");
      if (end && atEnd && !separate) steps[steps.length - 1].row = end.row;
      else if (isRow(to)) unproved.push("to");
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

/**
 * How many shortest paths there are where {@link routeBetween} returned one: as long as that route, in its direction,
 * through rows where it runs through rows and through files otherwise. The route is one of them, the first
 * the walk met, so 1 says it is the only one. This walks a second time, and only where somebody reads the answer.
 */
export function shortestPaths(graph: PathGraph, from: WalkEnd, to: WalkEnd, route: Route): number {
  if (route.match === "none") return 0;
  const length = route.steps.length - 1;
  if (route.match === "symbols") {
    const walked = "files" in graph ? rowWalk(graph, from, to, route.direction, length) : undefined;
    const oneRow = isRow(from) && isRow(to);
    return walked ? shortestTo(walked.found, walked.neighbours, walked.targets, stop => oneRow ? stop : stop.codePath) : 0;
  }
  const neighbours = neighboursOf(graph, route.direction);
  const ends = endsApart(pathsOf(from), pathsOf(to));
  return shortestTo(walk(ends.from, neighbours, length, ends.to), neighbours, ends.to);
}
