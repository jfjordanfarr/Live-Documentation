/**
 * What the inspect CLI prints: node descriptors, and the text or JSON of a
 * path, a symbol path, a fan-out, the files a path reaches from a file or from
 * the entry points, the disconnected groups of the files, a dual-direction
 * search, or a miss with what the scan did not read where a path could have run.
 *
 * @module
 */

import { addressOfRow, formatAddress } from "@live-documentation/engine/live-docs/address";
import { type GraphCommunitiesResult } from "@live-documentation/engine/live-docs/communities";
import { entryWords, lineSpansWords, NOT_READ, PARTLY_READ, symbolName } from "@live-documentation/engine/live-docs/document";
import type { GraphEdge, GraphFile, GraphSymbol, LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import {
  shortestPaths,
  stepAddress,
  type Direction,
  type FileGroups,
  type NotRead,
  type OneWay,
  type PathSearchResult,
  type Reachability,
  type Route,
  type RouteVerdict,
  type Step,
  type WalkEnd
} from "@live-documentation/engine/live-docs/pathfind";
import { leftUnlinkedByReason, type StopsReport } from "@live-documentation/engine/live-docs/stops";

import { getCommandInvocation, sanitizeSingleLineTerminalText, sanitizeTerminalText, stringifyTerminalSafeJson } from "../cli";

export { sanitizeSingleLineTerminalText, sanitizeTerminalText, stringifyTerminalSafeJson };

/** Exit code when a path is found at the precision asked (or for non-path inspect queries). */
export const EXIT_FOUND = 0;
/** Exit code when a question could not be asked (unknown or ambiguous name, invalid flags, same ends, unreadable scan). */
export const EXIT_COULD_NOT_ASK = 1;
/** Exit code when a named symbol query finds a file-level path only without confirming row-to-row evidence. */
export const EXIT_FILES_ONLY = 2;
/** Exit code when a path walk finishes with no path found (3 is reserved by `history --stop-after`). */
export const EXIT_NO_PATH = 4;
/** Exit code when `inspect --view` decoded a valid link whose names are partly missing or ambiguous in this scan. */
export const EXIT_VIEW_INCOMPLETE = 5;

const clean = sanitizeSingleLineTerminalText;

/** Descriptor for a node in path output. */
export interface NodeDescriptor {
  codePath: string;
  description?: string;
  symbols?: SymbolDescriptor[];
}

/**
 * Descriptor for a public symbol: one for each row of the file. `address` is the text that names this row and no
 * other. A row that nothing recorded tells from another of its name has none of its own: it carries its group's, with
 * how many rows share it (`group`) and the heading this scan gave it.
 */
export interface SymbolDescriptor {
  name: string;
  address: string;
  group?: number;
  heading?: string;
  summary?: string;
  remarks?: string;
  parameters?: SymbolParameterDescriptor[];
}

/** Descriptor for a symbol parameter. */
export interface SymbolParameterDescriptor {
  name: string;
  description?: string;
}

// ============================================================================
// Descriptors
// ============================================================================

/**
 * Creates a descriptor for a node in the graph.
 *
 * @param graph - The Live Doc graph
 * @param codePath - The code path of the node
 * @param verbose - If true, includes full symbol lists
 * @returns Node descriptor with optional symbol information
 */
export function describeNode(graph: LiveDocGraph, codePath: string, verbose: boolean = false): NodeDescriptor {
  const file = graph.files[codePath];
  if (!file) {
    return { codePath };
  }

  // In slim mode (default), omit symbol lists for compact output
  if (!verbose) {
    return {
      codePath: file.codePath,
      ...(file.description !== undefined ? { description: file.description } : {})
    };
  }

  const symbols = buildSymbolDescriptors(file);
  return {
    codePath: file.codePath,
    ...(file.description !== undefined ? { description: file.description } : {}),
    symbols: symbols.length > 0 ? symbols : undefined
  };
}

/**
 * Builds symbol descriptors from a file's public symbols: one for each row, with its own Summary, Remarks and
 * Parameters sections. Until 2026-12-16 there was one per name, with the sections of the first row that carried it, so
 * two overloads read as one symbol with the first one's words.
 *
 * @param file - The file of the graph
 * @returns Array of symbol descriptors with documentation
 */
export function buildSymbolDescriptors(file: GraphFile): SymbolDescriptor[] {
  const descriptors: SymbolDescriptor[] = [];

  for (const symbol of file.symbols) {
    const name = symbolName(symbol);
    const own = addressOfRow(file, symbol);
    const descriptor: SymbolDescriptor = own
      ? { name, address: formatAddress(own) }
      : {
        name,
        address: formatAddress({ kind: "row", path: file.codePath, row: name }),
        group: file.symbols.filter((other) => symbolName(other) === name).length,
        heading: symbol.name
      };
    for (const section of symbol.sections) {
      if (section.title === "Summary") {
        descriptor.summary = section.body.join("\n");
      } else if (section.title === "Remarks") {
        descriptor.remarks = section.body.join("\n");
      } else if (section.title === "Parameters") {
        const parameters = parametersOf(section.body);
        if (parameters.length > 0) {
          descriptor.parameters = parameters;
        }
      }
    }
    descriptors.push(descriptor);
  }

  return descriptors;
}

/** Reads the `- \`name\`: description` bullets of a Parameters section. */
function parametersOf(body: string[]): SymbolParameterDescriptor[] {
  const parameters: SymbolParameterDescriptor[] = [];
  for (const line of body) {
    const bullet = /^\s*-\s+`([^`]+)`:\s*(.*)$/u.exec(line);
    if (bullet) {
      parameters.push({ name: bullet[1], description: bullet[2] ? bullet[2] : undefined });
    } else if (parameters.length > 0 && line.trim()) {
      const last = parameters[parameters.length - 1];
      last.description = last.description ? `${last.description}\n${line.trim()}` : line.trim();
    }
  }
  return parameters;
}

// ============================================================================
// File-level results
// ============================================================================

/**
 * Emits a successful path result.
 *
 * @param pathNodes - Array of node IDs in the path
 * @param direction - Traversal direction used
 * @param graph - The Live Doc graph
 * @param json - If true, emit JSON format
 * @param verbose - If true, include symbol details
 * @param paths - How many paths are as short as this one, itself included
 */
export function emitPathResult(
  pathNodes: string[],
  direction: OneWay,
  graph: LiveDocGraph,
  json: boolean,
  verbose: boolean,
  asked?: AskedEnds,
  paths = 1
): void {
  if (json) {
    const payload = {
      kind: "path" as const,
      verdict: "found-files" as const,
      ...(asked ? { asked: askedOf(asked) } : {}),
      shortestPaths: paths,
      ...filePath(graph, pathNodes, direction, verbose)
    };
    console.log(stringifyTerminalSafeJson(payload));
    return;
  }
  const each = direction === "inbound" ? "is used by" : "uses";
  console.log(`Path from ${clean(pathNodes[0])} to ${clean(pathNodes[pathNodes.length - 1])}, ${pathNodes.length - 1} hop(s): each file ${each} the next${askedClause(asked, pathNodes[0], pathNodes[pathNodes.length - 1])}.${oneOf(paths)}`);
  for (const line of stepLines(graph, direction, pathNodes)) console.log(`  ${line}`);
}

/** Where several paths are equally short, the answer shows the first of them and says how many there are. */
function oneOf(paths: number): string {
  return paths > 1 ? ` One of ${paths.toLocaleString("en-US")} equally short paths.` : "";
}

/** The steps of a file path, one line each. */
function stepLines(graph: LiveDocGraph, direction: OneWay, path: string[]): string[] {
  const each = direction === "inbound" ? "is used by" : "uses";
  return path.slice(1).map((to, i) => `${i + 1}. ${clean(path[i])} ${each} ${clean(to)}${joinedBy(graph, direction, path[i], to)}`);
}

/** The most names a step of a path lists before it counts the rest. */
const NAMES_A_STEP = 6;

/**
 * What joins one step of a path: the names of the used file that its user refers to, in that file's order. Two true paths
 * can run between the same two files, and only this tells a person which one they were given: whether a script reached a
 * setting through the value on its page, or through the request it sends. Nothing, where no reference names a symbol.
 */
function joinedBy(graph: LiveDocGraph, direction: OneWay, from: string, to: string): string {
  const provider = graph.files[direction === "outbound" ? to : from];
  const used = new Set(references(graph, direction, { path: from }, { path: to }).map(edge => edge.toSymbol));
  const names = [...new Set(provider.symbols.filter(symbol => used.has(symbol.slug)).map(symbol => clean(symbolName(symbol))))];
  if (!names.length) return "";
  const more = names.length - NAMES_A_STEP;
  return `: ${names.slice(0, NAMES_A_STEP).join(", ")}${more > 0 ? ` and ${more.toLocaleString("en-US")} more` : ""}`;
}

/** File routes always carry their scan references in JSON, including when both directions were requested. */
function filePath(graph: LiveDocGraph, path: string[], direction: OneWay, verbose: boolean) {
  const nodes = path.map(id => describeNode(graph, id, verbose));
  const hops = nodes.slice(1).map((to, i) => ({
    from: nodes[i], to, references: references(graph, direction, { path: nodes[i].codePath }, { path: to.codePath })
  }));
  const each = direction === "inbound" ? "is used by" : "uses";
  return { direction, each, length: hops.length, from: nodes[0], to: nodes[nodes.length - 1], nodes, hops };
}

/**
 * Emits a "path not found" result: one line that says no path runs this way and, when one runs the other way, the
 * exact command that asks for it, as the Explorer offers the reverse question as a link (the owner, 2025-12-18: "we
 * should show no results and offer the reverse (via hyperlink)"). The JSON keeps the walk's frontier as well.
 *
 * @param reverse - The hops of the path from `to` to `from` the same way, when one runs.
 */
export function emitNotFound(
  from: string,
  to: string,
  direction: Direction,
  graph: LiveDocGraph,
  result: PathSearchResult,
  json: boolean,
  verbose: boolean,
  reverse?: { hops: number },
  eitherWay = false,
  asked?: AskedEnds,
  maxDepth?: number,
  notRead?: NotRead
): void {
  const command = reverseCommand(labelAddress(from), labelAddress(to), direction, maxDepth);
  const limit = depthLimit(maxDepth);
  const payload = {
    kind: "not-found" as const,
    verdict: "no-path" as const,
    maxDepth,
    direction: eitherWay ? ("both" as const) : direction,
    from: describeNode(graph, from, verbose),
    to: describeNode(graph, to, verbose),
    reverse: reverse ? { hops: reverse.hops, command } : null,
    ...(asked ? { asked: askedOf(asked) } : {}),
    visited: Array.from(result.visited).map((node) => describeNode(graph, node, verbose)),
    frontier: result.frontier.map((entry) => ({
      node: describeNode(graph, entry.node, verbose),
      reason: entry.reason,
      missingDependency: entry.missingDependency
    })),
    ...(notRead ? { notRead } : {})
  };

  if (json) {
    console.log(stringifyTerminalSafeJson(payload));
    return;
  }

  console.log(asked?.narrowed === "same"
    ? `No path found between ${clean(from)} and ${clean(to)}: the two ends are the same.`
    : eitherWay
    ? `No path found between ${clean(from)} and ${clean(to)}, either way${limit}${narrowedClause(asked)}.`
    : reverse
    ? `No path found from ${clean(from)} to ${clean(to)} (${direction})${limit}${narrowedClause(asked)}; one runs the other way, ${reverse.hops} hop(s): ${clean(command)}`
    : `No path found from ${clean(from)} to ${clean(to)} (${direction}), nor the other way${limit}${narrowedClause(asked)}.`);
  for (const line of notReadLines(notRead, "a path could pass through")) console.log(line);
}

/** How many entries of each list a not-read report prints before the rest are counted. */
export const NOT_READ_LISTED = 10;

/**
 * What the scan did not read where a path could have run, as bounded lines of text: one line that says nothing was
 * reported, or a heading and one line for each kind of gap with its count, its first entries and how many were cut.
 * A found path prints none. "No path found" beside an empty report is still no proof that nothing connects: a use no
 * reader recognises leaves no line.
 *
 * @param where - Which files were examined, to finish "the N files …".
 */
export function notReadLines(report: NotRead | undefined, where: string, indent = ""): string[] {
  if (!report) return [];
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
  return (lines.length
    ? [`Not read on ${files}:`, ...lines]
    : [`Nothing reported unread on ${files}.`]).map((line) => `${indent}${line}`);
}

/** The two ends of a path as asked, and which gave way when one held the other (see the engine's `endsApart`). */
export interface AskedEnds {
  from: string;
  to: string;
  narrowed?: "from" | "to" | "same";
}

/** The ends as asked, for the JSON: each as typed and resolved, and the end taken without the other, or null. */
function askedOf(asked: AskedEnds): { from: string; to: string; narrowed: "from" | "to" | "same" | null } {
  return { from: asked.from, to: asked.to, narrowed: asked.narrowed ?? null };
}

/**
 * The clause that names the ends as asked where they are not the files that answered (a directory), and an outer end
 * taken without the inner: "; asked from src/ without src/b.ts", "; asked to PaymentService/". Empty for two files.
 */
function askedClause(asked: AskedEnds | undefined, first: string, last: string): string {
  if (!asked) return "";
  const parts: string[] = [];
  if (asked.from !== first) parts.push(`from ${clean(asked.from)}${asked.narrowed === "from" ? ` without ${clean(asked.to)}` : ""}`);
  if (asked.to !== last) parts.push(`to ${clean(asked.to)}${asked.narrowed === "to" ? ` without ${clean(asked.from)}` : ""}`);
  return parts.length ? `; asked ${parts.join(" ")}` : "";
}

/** The clause that says an outer end was taken without the inner one; empty when the ends were apart. */
function narrowedClause(asked: AskedEnds | undefined): string {
  if (asked?.narrowed === "from") return `; ${clean(asked.from)} taken without ${clean(asked.to)}`;
  if (asked?.narrowed === "to") return `; ${clean(asked.to)} taken without ${clean(asked.from)}`;
  return "";
}

/**
 * A file or a directory as the answers label it (`src/a.ts`, `src/`, `./`), written as the address that reads back
 * to it: a `#`, a `'` and a `%` in its path are written `%23`, `%27` and `%25`.
 */
export function labelAddress(label: string): string {
  if (label === "./" || label === ".") return ".";
  return label.endsWith("/") ? formatAddress({ kind: "folder", path: label.slice(0, -1) }) : formatAddress({ kind: "file", path: label });
}

/**
 * The command that asks the reverse question: from the end back to the start, the same way. Each end is an address
 * as text. One that a shell would split or read is put in single quotes, which bash and PowerShell both take whole;
 * an address never holds a single quote itself (it is written `%27`), so nothing inside needs escaping.
 */
export function reverseCommand(from: string, to: string, direction: Direction, maxDepth?: number): string {
  const quoted = (value: string): string => (/^[\w./#:@+-]+$/u.test(value) ? value : `'${value}'`);
  const prefix = getCommandInvocation() ?? "npm run live-documentation:inspect --";
  return `${prefix} --from ${quoted(to)} --to ${quoted(from)}${direction === "outbound" ? "" : ` --direction ${direction}`}${maxDepth ? ` --max-depth ${maxDepth}` : ""}`;
}

/** How many of a file's neighbours one way are listed before the rest are counted. */
export const NEIGHBOURS_LISTED = 200;

/**
 * Emits a file's direct neighbours each way asked: what it depends on (outbound) and what depends on it (inbound),
 * each list counted, sorted by path, and cut at {@link NEIGHBOURS_LISTED} with the number cut said. Until 2026-11-22
 * this printed every terminal path whole, up to 200 of them, each repeating the file, so that the users of a file
 * were only the second name of each line (the parity probe of that day).
 */
export function emitNeighbourResult(
  from: string,
  ways: Array<{ direction: OneWay; files: string[] }>,
  graph: LiveDocGraph,
  json: boolean,
  verbose: boolean,
  documents?: FileDocuments
): void {
  const listed = ways.map(({ direction, files }) => ({
    direction,
    count: files.length,
    files: files.slice(0, NEIGHBOURS_LISTED).map((node) => describeNode(graph, node, verbose)),
    cut: Math.max(0, files.length - NEIGHBOURS_LISTED)
  }));
  // The author's word, apart from the neighbours and never counted as a use (the owner, 2026-11-21: "we should honor
  // their word"; root's ruling of 2026-11-22): the declarations this file's documentation names, and the files whose
  // documentation names it. Reach, paths and the unreachable list do not read it.
  const file = graph.files[from];
  const named = (file?.documentation ?? []).map((reference) => ({ label: reference.label, ...(reference.element ? { element: reference.element } : {}), to: reference.to }));
  const namedBy = file?.documentedBy ?? [];
  const word = {
    names: { count: named.length, references: named.slice(0, NEIGHBOURS_LISTED), cut: Math.max(0, named.length - NEIGHBOURS_LISTED) },
    namedBy: { count: namedBy.length, files: namedBy.slice(0, NEIGHBOURS_LISTED), cut: Math.max(0, namedBy.length - NEIGHBOURS_LISTED) }
  };
  // What its doc says it left unlinked, and why, apart from the neighbours: never a line, so never walked (2026-12-04).
  const leftUnlinked = file?.leftUnlinked ?? [];
  if (json) {
    console.log(stringifyTerminalSafeJson({ kind: "neighbours" as const, from: describeNode(graph, from, verbose), ...(documents ? { documents } : {}), neighbours: listed, documentation: word, ...(leftUnlinked.length > 0 ? { leftUnlinked } : {}) }));
    return;
  }
  for (const way of listed) {
    const heading = way.direction === "inbound" ? "is used by" : "uses";
    console.log(`${clean(from)} ${heading} ${way.count} file${way.count === 1 ? "" : "s"} directly (${way.direction}).`);
    for (const file of way.files) {
      console.log(`  ${clean(file.codePath)}`);
    }
    if (way.cut > 0) {
      console.log(`  … and ${way.cut} more, not listed`);
    }
  }
  if (word.names.count > 0) {
    const files = new Set(named.map((reference) => reference.to)).size;
    console.log(`${clean(from)}'s documentation names ${word.names.count} declaration${word.names.count === 1 ? "" : "s"} in ${files} file${files === 1 ? "" : "s"} (the author's word, not a use).`);
    for (const reference of word.names.references) {
      console.log(`  ${clean(reference.label)}${reference.element ? ` (${clean(reference.element)})` : ""} in ${clean(reference.to)}`);
    }
    if (word.names.cut > 0) {
      console.log(`  … and ${word.names.cut} more, not listed`);
    }
  }
  if (leftUnlinked.length > 0) {
    const names = leftUnlinked.reduce((sum, group) => sum + group.names.length, 0);
    console.log(`${clean(from)} left ${names} name${names === 1 ? "" : "s"} unlinked, as its doc says why:`);
    for (const group of leftUnlinked) {
      console.log(`  ${clean(group.reason)}`);
      for (const name of group.names.slice(0, NEIGHBOURS_LISTED)) console.log(`    ${clean(name)}`);
      if (group.names.length > NEIGHBOURS_LISTED) console.log(`    … and ${group.names.length - NEIGHBOURS_LISTED} more, not listed`);
    }
  }
  if (word.namedBy.count > 0) {
    console.log(`${clean(from)} is named by the documentation of ${word.namedBy.count} file${word.namedBy.count === 1 ? "" : "s"} (the author's word, not a use).`);
    for (const by of word.namedBy.files) {
      console.log(`  ${clean(by)}`);
    }
    if (word.namedBy.cut > 0) {
      console.log(`  … and ${word.namedBy.cut} more, not listed`);
    }
  }
  if (documents?.cites.length) {
    console.log(`Cites: ${documents.cites.map(clean).join(", ")}`);
  }
  if (documents?.citedBy.length) {
    console.log(`Cited by: ${documents.citedBy.map(clean).join(", ")}`);
  }
  if (verbose && file?.description) {
    console.log(`Description:\n${sanitizeTerminalText(file.description).split("\n").map((line) => `  ${line}`).join("\n")}`);
  }
}

/** The answer for a file that is not there: the files that name it. */
export function emitMissing(missing: string, namedBy: readonly string[], json: boolean): void {
  if (json) {
    console.log(stringifyTerminalSafeJson({ kind: "missing" as const, path: missing, namedBy }));
    return;
  }
  console.log(`No file at ${clean(missing)}. ${namedBy.length} file${namedBy.length === 1 ? " names" : "s name"} it:`);
  for (const file of namedBy) console.log(`  ${clean(file)}`);
}

/**
 * A file's related documents, both ways, by their workspace-relative paths: the documents its authored words cite, and
 * the documents whose links cite it, as its doc's `Cited By` section lists them (2026-10-22).
 */
export interface FileDocuments {
  cites: string[];
  citedBy: string[];
}

/** The files a path reaches one way from a file, nearest first, each with the hops to it. */
export interface ReachedFiles {
  direction: OneWay;
  files: Array<{ node: string; hops: number }>;
}

/**
 * Emits every file a path reaches from a file, one list per direction asked:
 * the headless form of the Explorer's destination field, which offers the
 * same files with the same distances.
 *
 * @param from - Source node code path
 * @param reached - The files reached, per direction, nearest first
 * @param graph - The Live Doc graph
 * @param maxDepth - Maximum depth used
 * @param json - If true, emit JSON format
 * @param verbose - If true, include symbol details
 */
export function emitReachableResult(
  from: string,
  reached: ReachedFiles[],
  graph: LiveDocGraph,
  maxDepth: number,
  json: boolean,
  verbose: boolean
): void {
  const payload = {
    kind: "reachable" as const,
    from: describeNode(graph, from, verbose),
    maxDepth,
    reached: reached.map((entry) => ({
      direction: entry.direction,
      files: entry.files.map((file) => ({ hops: file.hops, node: describeNode(graph, file.node, verbose) }))
    }))
  };

  if (json) {
    console.log(stringifyTerminalSafeJson(payload));
    return;
  }

  console.log(`Files a path reaches from ${clean(from)} (max depth ${maxDepth}), nearest first.`);
  for (const entry of reached) {
    const way = entry.direction === "outbound" ? "what it depends on" : "what depends on it";
    console.log(`${entry.direction} (${way}): ${entry.files.length} ${entry.files.length === 1 ? "file" : "files"}`);
    for (const file of entry.files) {
      const descriptor = describeNode(graph, file.node, verbose);
      console.log(`  ${file.hops} ${file.hops === 1 ? "hop " : "hops"}  ${clean(descriptor.codePath)}`);
    }
  }
}

/**
 * Emits what the entry points reach: the headless form of the Knowledge Sources
 * panel, whose JSON export carries the same object. The text names every entry
 * with its reasons, then the files reached nearest first, the files no entry
 * reaches with their archetypes, and the files only a test reaches.
 *
 * @param result - The engine's reachability from the graph's entry points
 * @param graph - The Live Doc graph
 * @param maxDepth - Maximum depth used
 * @param json - If true, emit JSON format
 */
export function emitReachableFromEntries(result: Reachability, graph: LiveDocGraph, maxDepth: number, json: boolean): void {
  // What the scan's files left unlinked, by reason, as their docs say: beside the walk and never part of it, since a
  // name left unlinked is no line (2026-12-04). Knowledge Sources counts the same, by the same function.
  const leftUnlinked = leftUnlinkedByReason(Object.values(graph.files));
  if (json) {
    console.log(stringifyTerminalSafeJson({ kind: "reachable" as const, maxDepth, ...result, leftUnlinked }));
    return;
  }

  const count = (n: number, noun: string): string => `${n} ${noun}${n === 1 ? "" : "s"}`;

  console.log(`Files a path reaches from the entry points (max depth ${maxDepth}), nearest first.`);
  console.log(`Entry points: ${count(result.starts.length, "file")}`);
  for (const start of result.starts) {
    const reasons = [...start.entries.map(entryWords), ...(start.test ? ["test"] : [])].join("; ");
    console.log(`  ${clean(start.codePath)}  ${clean(reasons)}`);
  }
  console.log(`Reached: ${count(result.reached.length, "file")}`);
  for (const file of result.reached) {
    console.log(`  ${file.hops} ${file.hops === 1 ? "hop " : "hops"}  ${clean(file.codePath)}`);
  }
  console.log(`Unreachable from any entry: ${count(result.unreachable.length, "file")}`);
  for (const codePath of result.unreachable) {
    console.log(`  ${clean(codePath)}  ${clean(graph.files[codePath]?.archetype ?? "implementation")}`);
  }
  console.log(`Unsupported, so neither reached nor unreachable (no reader read them): ${count(result.unsupported.length, "file")}`);
  for (const codePath of result.unsupported) {
    console.log(`  ${clean(codePath)}`);
  }
  console.log(`${PARTLY_READ}, so neither reached nor unreachable (lines their reader could not read): ${count(result.partlyRead.length, "file")}`);
  for (const codePath of result.partlyRead) {
    console.log(`  ${clean(codePath)}  lines ${lineSpansWords(graph.files[codePath]?.unreadLines ?? [])}`);
  }
  console.log(`${NOT_READ}, so neither reached nor unreachable (their reader read none of their lines): ${count(result.notRead.length, "file")}`);
  for (const codePath of result.notRead) {
    console.log(`  ${clean(codePath)}  lines ${lineSpansWords(graph.files[codePath]?.unreadLines ?? [])}`);
  }
  console.log(`Reached only from tests: ${count(result.testsOnly.length, "file")}`);
  for (const codePath of result.testsOnly) {
    console.log(`  ${clean(codePath)}`);
  }
  const names = leftUnlinked.reduce((sum, entry) => sum + entry.names, 0);
  console.log(`Left unlinked, so no line is drawn (by reason, as the docs say): ${count(names, "name")}`);
  for (const entry of leftUnlinked) {
    console.log(`  ${clean(entry.reason)}: ${count(entry.names, "name")} in ${count(entry.files.length, "file")}`);
  }
}

/**
 * Emits the disconnected groups of the files: the headless form of the
 * Knowledge Sources panel's Groups section, whose JSON export carries the same
 * object. A group is two or more files joined by dependencies, whichever way
 * they run; a file joined to none stands alone. The text says how many of
 * each, then each group, largest first, by its seed (its most connected file)
 * and its size, then the lone files; the JSON lists every group's members.
 *
 * @param result - The engine's groups of the graph's files
 * @param graph - The Live Doc graph
 * @param json - If true, emit JSON format
 */
export function emitGroups(result: FileGroups, graph: LiveDocGraph, json: boolean): void {
  const { groups, alone } = result;
  const files = Object.keys(graph.files).length;

  if (json) {
    console.log(stringifyTerminalSafeJson({ kind: "groups" as const, files, ...result }));
    return;
  }

  const count = (n: number, noun: string): string => `${n} ${noun}${n === 1 ? "" : "s"}`;
  const width = String(groups[0]?.size ?? 0).length;

  console.log(`${count(files - alone.length, "file")} in ${count(groups.length, "group")}; ${count(alone.length, "file")} alone.`);
  console.log("Groups, largest first, each by its most connected file:");
  for (const group of groups) {
    console.log(`  ${String(group.size).padStart(width)} files  ${clean(group.seed)}`);
  }
  console.log(`Alone: ${count(alone.length, "file")}`);
  for (const codePath of alone) {
    console.log(`  ${clean(codePath)}`);
  }
}

/**
 * Emits the unified eight-reason stop inventory across a scan or a subset of files.
 * Left-out entries print counts only and never name excluded paths.
 */
export function emitStops(report: StopsReport, json: boolean): void {
  if (json) {
    console.log(stringifyTerminalSafeJson({ kind: "stops" as const, ...report }));
    return;
  }
  const files = `${report.examined} file${report.examined === 1 ? "" : "s"}`;
  if (report.total === 0) {
    console.log(`No reading stops reported across ${files}.`);
    return;
  }
  console.log(`Where reading stopped across ${files}: ${report.total} stop${report.total === 1 ? "" : "s"}.`);
  for (const group of report.groups) {
    console.log(`  ${clean(group.label)} (${group.count}): ${clean(group.detail)}`);
    for (const item of group.items.slice(0, NOT_READ_LISTED)) {
      if (group.reason === "left-out") {
        const n = item.count ?? 0;
        console.log(`    ${clean(item.file)}: ${n} connection${n === 1 ? "" : "s"}`);
      } else {
        const namePart = item.name ? ` · ${clean(item.name)}` : "";
        const detailPart = item.detail ? ` (${clean(item.detail)})` : "";
        console.log(`    ${clean(item.file)}${namePart}${detailPart}`);
      }
    }
    const cut = group.items.length - NOT_READ_LISTED;
    if (cut > 0) console.log(`    … and ${cut} more, not listed`);
  }
}

/**
 * Emits the emergent Leiden communities of the graph's main connected component:
 * the headless CLI counterpart of 3D Local Map Flow at the scanned folder,
 * powered by the exact same shared engine (`@live-documentation/engine/live-docs/communities`).
 */
export function emitCommunities(
  result: GraphCommunitiesResult,
  graph: LiveDocGraph,
  json: boolean,
  verbose: boolean = false
): void {
  if (json) {
    console.log(stringifyTerminalSafeJson({ kind: "communities" as const, ...result }));
    return;
  }

  const count = (n: number, singular: string, plural = `${singular}s`): string => `${n} ${n === 1 ? singular : plural}`;
  const { mainComponent, crossLinks, otherGroups, alone } = result;
  const qText = mainComponent.modularity.toFixed(4);

  if (!mainComponent.partitioned) {
    console.log(
      `Main component (${count(mainComponent.memberCount, "file")}) kept unsplit (modularity Q = ${qText}, reason: ${clean(mainComponent.reason ?? "unsplit")}); ` +
      `${count(otherGroups.length, "other group")}, ${count(alone.length, "file")} alone.`
    );
    return;
  }

  const comms = mainComponent.communities;
  console.log(
    `Main component: ${count(mainComponent.memberCount, "file")} in ${count(comms.length, "emergent community", "emergent communities")} ` +
    `(Leiden modularity Q = ${qText}); ${count(otherGroups.length, "other group")}, ${count(alone.length, "file")} alone.`
  );
  console.log("Communities, largest first, each named by its internal-centrality hub:");
  const width = String(comms[0]?.files.length ?? 0).length;
  for (const comm of comms) {
    const subsNote = comm.subCommunities.length > 0
      ? `, ${count(comm.subCommunities.length, "sub-community", "sub-communities")}`
      : "";
    console.log(`  ${String(comm.files.length).padStart(width)} files  ${clean(comm.name)}  (${clean(comm.hub)}${subsNote})`);
    if (verbose && comm.subCommunities.length > 0) {
      for (const sub of comm.subCommunities) {
        console.log(`      ${String(sub.files.length).padStart(width)} files  ${clean(sub.name)}  (${clean(sub.hub)})`);
      }
    }
  }
  if (crossLinks.length > 0) {
    const limit = verbose ? crossLinks.length : Math.min(15, crossLinks.length);
    console.log(`Cross-community reference bundles (${crossLinks.length}):`);
    for (const link of crossLinks.slice(0, limit)) {
      console.log(`  ${clean(link.sourceName)} <-> ${clean(link.targetName)}: ${count(link.references, "reference")}`);
    }
    if (crossLinks.length > limit) {
      console.log(`  … and ${crossLinks.length - limit} more, pass --verbose to list all`);
    }
  }
}

/**
 * Emits results for a dual-direction (both forward and reverse) file-level search.
 * Reports both paths if found, clearly labeling the direction of each.
 *
 * @param from - Source node code path
 * @param to - Target node code path
 * @param outboundResult - Result of outbound search
 * @param inboundResult - Result of inbound search
 * @param graph - The Live Doc graph
 * @param json - If true, emit JSON format
 * @param verbose - If true, include symbol details
 */
export function emitDualDirectionResult(
  from: string,
  to: string,
  outboundResult: PathSearchResult,
  inboundResult: PathSearchResult,
  graph: LiveDocGraph,
  json: boolean,
  verbose: boolean,
  asked?: AskedEnds,
  maxDepth?: number,
  notRead: { forward?: NotRead; reverse?: NotRead } = {},
  paths: { forward?: number; reverse?: number } = {}
): void {
  // One answer shape with a path's: what was asked, and for each way the files that answered (the engine review's
  // second pass, 2026-11-22). A way that finds nothing says what that walk tested, and no more.
  const ends = asked ?? { from, to };
  const verdict: RouteVerdict = outboundResult.path || inboundResult.path ? "found-files" : "no-path";
  const way = (result: PathSearchResult, direction: OneWay, unread?: NotRead, shortestPaths?: number) => result.path
    ? { found: true, verdict: "found-files" as const, shortestPaths, ...filePath(graph, result.path, direction, verbose) }
    : { found: false, verdict: "no-path" as const, direction, maxDepth, ...(unread ? { notRead: unread } : {}) };
  if (json) {
    console.log(stringifyTerminalSafeJson({ kind: "dual-direction" as const, verdict, asked: askedOf(ends), forward: way(outboundResult, "outbound", notRead.forward, paths.forward), reverse: way(inboundResult, "inbound", notRead.reverse, paths.reverse) }));
    return;
  }

  console.log(`Dual-direction search from ${clean(from)} to ${clean(to)}${narrowedClause(asked)}:\n`);

  // Each end as the walk took it: an outer end taken without the inner is named so (the review's fourth pass).
  const taken = (end: string): string => ((asked?.narrowed === "from" && end === from) || (asked?.narrowed === "to" && end === to) ? `${end} outside ${end === from ? to : from}` : end);

  if (outboundResult.path) {
    const pathNodes = outboundResult.path;
    console.log(`  FORWARD PATH (outbound, ${pathNodes.length - 1} hop(s)): each file uses the next.${oneOf(paths.forward ?? 1)}`);
    for (const line of stepLines(graph, "outbound", pathNodes)) console.log(`    ${line}`);
    console.log();
  } else {
    // The walk ran from --from along scanned references and did not meet --to.
    console.log(`  FORWARD PATH (outbound): No path found${depthLimit(maxDepth)}.`);
    if (maxDepth === undefined) console.log(`    No scanned reference leads from ${clean(taken(from))} to ${clean(taken(to))}.`);
    for (const line of notReadLines(notRead.forward, "a path could pass through", "    ")) console.log(line);
    console.log();
  }

  if (inboundResult.path) {
    const pathNodes = inboundResult.path;
    console.log(`  REVERSE PATH (inbound, ${pathNodes.length - 1} hop(s)): each file is used by the next.${oneOf(paths.reverse ?? 1)}`);
    for (const line of stepLines(graph, "inbound", pathNodes)) console.log(`    ${line}`);
    console.log();
  } else {
    // The walk ran from --from along scanned inbound references and did not meet --to.
    console.log(`  REVERSE PATH (inbound): No path found${depthLimit(maxDepth)}.`);
    if (maxDepth === undefined) console.log(`    No scanned reference leads from ${clean(taken(to))} to ${clean(taken(from))}.`);
    for (const line of notReadLines(notRead.reverse, "a path could pass through", "    ")) console.log(line);
    console.log();
  }

  if (!outboundResult.path && !inboundResult.path) {
    console.log(`  No path found either way${depthLimit(maxDepth)}.`);
  }
}

// ============================================================================
// Symbol-level results
// ============================================================================

/** A thing an answer names: its address as text, what kind of thing it is, and the file or directory it is in. */
export interface Named {
  address: string;
  kind: "file" | "row" | "folder" | "internals";
  path: string;
  /** For a row with no address of its own: how many rows of its file share the name the address spells. */
  group?: number;
  /** For such a row: the heading this scan gave it, which this scan alone takes. */
  heading?: string;
}

/** A step of a route, or an end of a reference, as an answer names it. */
export function namedStep(graph: LiveDocGraph, step: Step): Named {
  const { address, own, group } = stepAddress(graph, step);
  return {
    address: formatAddress(address),
    kind: step.row ? "row" : "file",
    path: step.path,
    ...(own ? {} : { group, heading: step.row!.name })
  };
}

/** An end of a question as an answer names it. A row that was asked and could not be told is named by its file. */
function namedEnd(graph: LiveDocGraph, end: WalkEnd): Named {
  if (end.kind === "folder") return { address: formatAddress({ kind: "folder", path: end.path }), kind: "folder", path: end.path };
  return namedStep(graph, { path: end.path, ...(end.kind === "row" && end.row ? { row: end.row } : {}) });
}

/** A named thing as a line of text says it: its address, and for a row with none of its own, that it is one of several. */
export function said(named: Named): string {
  return named.group === undefined ? clean(named.address) : `${clean(named.address)} (one of ${named.group} rows of that name: "${clean(named.heading ?? "")}")`;
}

function depthLimit(maxDepth?: number): string {
  return maxDepth ? ` within ${maxDepth} ${maxDepth === 1 ? "hop" : "hops"}` : "";
}

/** Original scan references, always user to provider even when the command is reading the path backwards. */
function references(graph: LiveDocGraph, direction: OneWay, from: { path: string; row?: GraphSymbol }, to: { path: string; row?: GraphSymbol }): GraphEdge[] {
  const [user, provider] = direction === "outbound" ? [from, to] : [to, from];
  const source = user.row?.slug;
  const target = provider.row?.slug;
  return graph.files[user.path].edges.filter(edge => edge.to === provider.path
    && (source === undefined || edge.from === source) && (target === undefined || edge.toSymbol === target));
}

/**
 * Answer the named question first. A file connection on its own is useful evidence,
 * but it belongs under filePath, never in the hops of a successful symbol path.
 */
export function emitSymbolRoutes(
  from: WalkEnd,
  to: WalkEnd,
  routes: Route[],
  graph: LiveDocGraph,
  json: boolean,
  direction: Direction,
  reverse?: { hops: number },
  maxDepth?: number
): void {
  const asked = { from: namedEnd(graph, from), to: namedEnd(graph, to) };
  const first = said(asked.from);
  const last = said(asked.to);
  const back = reverse ? { ...reverse, command: reverseCommand(asked.from.address, asked.to.address, direction, maxDepth) } : undefined;
  const dual = routes.length > 1;
  const answer = (route: Route) => {
    const { steps, match, verdict, unproved: unconfirmed } = route;
    const each = route.direction === "inbound" ? "is used by" : "uses";
    const hops = steps.slice(1).map((step, i) => ({
      from: namedStep(graph, steps[i]), to: namedStep(graph, step), references: json ? references(graph, route.direction, steps[i], step) : undefined
    }));
    const shortest = match === "none" ? 0 : shortestPaths(graph, from, to, route);
    const path = { direction: route.direction, each, length: hops.length, shortestPaths: shortest, hops };
    const found = match === "symbols";
    const result = found ? { found, verdict, ...path }
      : { found, verdict, direction: dual ? route.direction : direction, maxDepth, unconfirmed, filePath: match === "files" ? path : undefined,
        ...(route.notRead ? { notRead: route.notRead } : {}) };
    if (!json) {
      if (found) {
        console.log(`Symbol path from ${first} to ${last} (${hops.length} hop(s), ${route.direction}).${oneOf(shortest)}`);
      } else if (match === "files") {
        console.log(`File path only from ${first} to ${last} (${hops.length} hop(s), ${route.direction}).${oneOf(shortest)}`);
        console.log(`The files connect in ${hops.length} hop(s). ${unconfirmed.includes("through")
          ? "The references do not follow one row through every file."
          : "The references do not identify the requested " + (unconfirmed.length > 1 ? "pair of rows." : unconfirmed[0] === "from" ? "starting row." : "destination row.")}`);
      } else {
        console.log(`No path found from ${first} to ${last} (${result.direction})${depthLimit(maxDepth)}.`);
      }
      hops.forEach((hop, i) => {
        const names = steps[route.direction === "outbound" ? i + 1 : i].row ? "" : joinedBy(graph, route.direction, steps[i].path, steps[i + 1].path);
        console.log(`  ${i + 1}. ${said(hop.from)} ${each} ${said(hop.to)}${names}`);
      });
      if (!found) for (const line of notReadLines(route.notRead, match === "files" ? "of this route" : "a path could pass through")) console.log(line);
      if (back) console.log(`The requested rows connect in reverse. ${clean(back.command)}`);
    }
    return result;
  };
  const [forward, backward] = routes.map(answer);
  const topVerdict: RouteVerdict = routes.some((r) => r.verdict === "found-rows")
    ? "found-rows"
    : routes.some((r) => r.verdict === "found-files")
      ? "found-files"
      : "no-path";
  if (json) {
    console.log(stringifyTerminalSafeJson(dual
      ? { kind: "dual-direction-symbol", verdict: topVerdict, from: asked.from, to: asked.to, forward, reverse: backward }
      : { kind: forward.found ? "symbol-path" : "symbol-not-found", from: asked.from, to: asked.to, ...forward, reverse: back }));
  }
}
