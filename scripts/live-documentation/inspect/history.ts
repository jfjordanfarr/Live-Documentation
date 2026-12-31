/**
 * What the inspect CLI answers from the history: a file at a commit, the walk
 * from the entries of a commit, a file's prose words, and what changed between
 * two commits, in text and JSON, read lazily from `<docsRoot>/history/history.fpk`
 * via `pread` (the plan's C9).
 *
 * @remarks
 * Only the frames needed to answer the question are read from `history.fpk`:
 * `--reachable` reads one `SHAPE_CHUNK`; `--from` and `--from/--to` read one
 * `SHAPE_CHUNK` plus one `ROWS_CHUNK`; `--words` adds one `WORDS_PART` for the
 * file's directory; `--between` reads only the `SHAPE_CHUNK`s spanning the two
 * commits.
 *
 * @module
 */

import path from "node:path";

import type { LiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import { addressOfRow, formatAddress, type AddressFile } from "@live-documentation/engine/live-docs/address";
import { symbolName } from "@live-documentation/engine/live-docs/document";
import { HISTORY_DIRECTORY, HISTORY_FILE, type CommitInfo } from "@live-documentation/engine/live-docs/history/format";
import { folderMovesOf, pathInTheEnd } from "@live-documentation/engine/live-docs/history/lineage";
import { openNodeHistoryPack, type OpenNodeHistoryPack } from "@live-documentation/engine/live-docs/history/nodeSource";
import { changesBetween, entryMarked, fileOfShape, graphOfShape, linksBetween, rowAtMoment, rowsOfFile, stepsMatching } from "@live-documentation/engine/live-docs/history/queries";
import type { FileRows, RowLink, Rows, RowSymbol } from "@live-documentation/engine/live-docs/history/rows";
import { changeAt, commitCount, timelineOfReader, type Moment } from "@live-documentation/engine/live-docs/history/sequence";
import { landmarksOf, sizeReferenceOf, Stirring, stirOf } from "@live-documentation/engine/live-docs/history/stir";
import { sectionsOfDescription } from "@live-documentation/engine/live-docs/history/summary";
import { wordsDirectory, wordsOfFile } from "@live-documentation/engine/live-docs/history/words";
import { askedFor, namedThen } from "@live-documentation/engine/live-docs/packageNames";
import { reachability } from "@live-documentation/engine/live-docs/pathfind";
import { realPathWithin } from "@live-documentation/engine/tooling/nodeHost";
import type { HistoryPackReader } from "@live-documentation/stored-form/history";

import { sanitizeSingleLineTerminalText, scanCommand, stringifyTerminalSafeJson } from "../cli";

const clean = sanitizeSingleLineTerminalText;

const SHAPE_ALONE = "from the shape alone: files, their wires, entry marks and linked documents";
const ROWS = "from the rows that day's docs listed: symbols, their type references, dependency lines and the links they make; the docs' words are not printed";

/** A question the history cannot answer as asked, said plainly. */
export class HistoryRefusal extends Error {}

/**
 * A file as a history question names it: its workspace-relative path with forward slashes.
 */
export function codePathOf(given: string, _config?: LiveDocumentationConfig): string {
  return given.replace(/\\/gu, "/").replace(/^(?:\.\/)+/u, "");
}

/**
 * The file a question names, as the moment holds it: the name as written when the moment holds that file, else the
 * one file it holds whose path differs by case alone, since on Windows a path's case is not the person's to get
 * right; the name as written when none does, so that the answer says the file did not exist. Two files that differ
 * by case alone, as a repository made on Linux may hold, are named back.
 */
export function fileNamedAt(moment: Moment, given: string): string {
  if (moment.shape.files.has(given)) {
    return given;
  }
  const folded = given.toLowerCase();
  const matches = [...moment.shape.files.keys()].filter((codePath) => codePath.toLowerCase() === folded).sort();
  if (matches.length > 1) {
    throw new HistoryRefusal(`${given} names ${matches.length} files that differ only in case at that commit: ${matches.join(", ")}; give one as it is spelled.`);
  }
  return matches[0] ?? given;
}

/** Opens the workspace's `history.fpk` lazily via `pread`; refuses naming the command when absent or unreadable. */
export async function openHistory(workspaceRoot: string, config: LiveDocumentationConfig): Promise<OpenNodeHistoryPack> {
  const relative = path.posix.join(config.root, HISTORY_DIRECTORY, HISTORY_FILE);
  try {
    const real = await realPathWithin(workspaceRoot, path.join(workspaceRoot, relative));
    if (real === undefined) {
      throw new HistoryRefusal(`The history at ${relative} is reached through a link that leads out of ${workspaceRoot}. Remove that link before computing history here.`);
    }
    return await openNodeHistoryPack(real);
  } catch (error) {
    if (error instanceof HistoryRefusal) throw error;
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new HistoryRefusal(`No history at ${relative}. Compute it with \`${scanCommand("history")}\`, then ask again.`);
    }
    throw new HistoryRefusal(`${relative} cannot be read: ${error instanceof Error ? error.message : String(error)}. Run \`${scanCommand("history")}\` again.`);
  }
}

/** The step of the commit a reference names: a prefix of its id. */
export function resolveStep(reader: HistoryPackReader, reference: string): number {
  const timeline = timelineOfReader(reader);
  const steps = stepsMatching(timeline, reference);
  if (steps.length === 1) {
    return steps[0];
  }
  if (steps.length > 1) {
    throw new HistoryRefusal(`${reference} names ${steps.length} commits of the history: ${steps.map((step) => reader.commits[step].id.slice(0, 12)).join(", ")}. Give more of the id.`);
  }
  const first = reader.commits[0];
  const last = reader.commits[reader.stepCount];
  throw new HistoryRefusal(
    `no step of the history is at ${reference}; it holds ${reader.commits.length} commits from ${first.id.slice(0, 8)} (${day(first)}) to ${last.id.slice(0, 8)} (${day(last)}), sampled ${samplingWords(reader)}, and a commit between two samples is not in it.`
  );
}

/**
 * What a file was at a commit: whether it existed, its shape, and its wires either way; and, where the history carries
 * them, its rows as its card drew them, each symbol with its kind and type references, its dependency lines, and the
 * links from and to its symbols.
 */
export async function emitFileAt(reader: HistoryPackReader, step: number, named: string, json: boolean): Promise<void> {
  const [shape, rowsMap] = await Promise.all([reader.shapeAt(step), reader.rowsAt(step)]);
  const moment: Moment = { shape, rows: rowsMap };
  const codePath = fileNamedAt(moment, named);
  const file = fileOfShape(moment.shape, codePath);
  const rows = rowsOfFile(moment, codePath);
  const commit = reader.commits[step];
  const fromRows = file.exists ? rows.carried : moment.rows.size > 0;
  const naming = namingAt(moment.rows);
  if (json) {
    // The rows as the history keeps them, each symbol with the address that names it at this commit, and each link with the address of each end that names a row.
    const addressed = rows.rows ? { ...rows.rows, symbols: rows.rows.symbols.map((symbol) => ({ ...symbol, address: naming.end(codePath, symbol.slug) })) } : undefined;
    const linked = (links: readonly RowLink[] = []) => links.map((link) => ({
      ...link,
      ...(link.fromSymbol !== undefined ? { fromAddress: naming.end(link.from, link.fromSymbol) } : {}),
      ...(link.toSymbol !== undefined ? { toAddress: naming.end(link.to, link.toSymbol) } : {})
    }));
    console.log(stringifyTerminalSafeJson({ kind: "at", answeredFrom: fromRows ? "rows" : "shape", step, commit, file, ...(addressed ? { rows: addressed, links: { outbound: linked(rows.outbound), inbound: linked(rows.inbound) } } : {}) }));
    return;
  }
  console.log(`At ${clean(where(reader, step, commit))}, ${fromRows ? ROWS : SHAPE_ALONE}.`);
  if (!file.exists) {
    console.log(`${clean(codePath)} does not exist at ${clean(commit.id.slice(0, 8))}.`);
    return;
  }
  console.log(`${clean(codePath)}: ${clean(file.archetype ?? "")}, ${count(file.symbols ?? 0, "symbol")}${file.entry ? ", an entry" : ""}`);
  if (rows.rows) {
    const own = rows.rows;
    for (const entry of own.entries) {
      console.log(`Entry: ${clean(entry.reason)}${entry.command ? ` ${clean(entry.command)}` : ""}${entry.symbol ? ` ${clean(entry.symbol)}` : ""}${entry.declarer ? `, named in ${clean(entry.declarer)}` : ""}`);
    }
    console.log(`Symbols: ${count(own.symbols.length, "symbol")}, in the doc's order`);
    for (const symbol of own.symbols) {
      const flags = symbol.flags.length > 0 ? ` (${symbol.flags.map(clean).join(", ")})` : "";
      // By the row part of its address at this commit: `Get(int)`, never its place among the symbols of its name.
      console.log(`  ${clean(naming.row(codePath, symbol))}  ${clean(symbol.kind)}${flags}`);
      for (const reference of symbol.references) {
        const type = `${reference.type}${reference.array ? "[]" : ""}${reference.promise ? " (promise)" : ""}`;
        console.log(`    ${clean(reference.role)}${reference.parameter ? ` ${clean(reference.parameter)}` : ""}: ${clean(type)}${reference.to ? ` -> ${clean(naming.end(reference.to, reference.toSymbol))}` : ""}`);
      }
    }
    console.log(`Dependencies: ${count(own.dependencies.length, "line")}`);
    for (const line of own.dependencies) {
      const marks = [line.kind === "re-export" ? "re-export" : "", line.typeOnly ? "type-only" : "", line.basis ?? ""].filter(Boolean);
      const user = line.from === undefined ? undefined : own.symbols.find((symbol) => symbol.slug === line.from);
      const source = line.from === undefined ? "" : `#${clean(user ? naming.row(codePath, user) : line.from)} `;
      console.log(`  ${source}${clean(line.label)}${marks.length > 0 ? ` (${marks.map(clean).join(", ")})` : ""}${line.to ? ` -> ${clean(naming.end(line.to, line.toSymbol))}` : ""}${line.symbols ? `: ${line.symbols.map(clean).join(", ")}` : ""}`);
    }
    if (own.reExports.length > 0) {
      console.log(`Re-exports: ${count(own.reExports.length, "anchor")}`);
      for (const entry of own.reExports) console.log(`  ${clean(entry.name)}${entry.from ? ` from ${clean(entry.from)}` : entry.fromLabel ? ` from ${clean(entry.fromLabel)}` : ""}`);
    }
    for (const [heading, links] of [["Links out", rows.outbound ?? []], ["Links in", rows.inbound ?? []]] as const) {
      console.log(`${heading}: ${count(links.length, "link")}`);
      for (const link of links) console.log(`  ${clean(linkWords(link, naming))}`);
    }
  } else {
    for (const [heading, neighbours] of [["Outbound", file.outbound ?? []], ["Inbound", file.inbound ?? []]] as const) {
      console.log(`${heading}: ${count(neighbours.length, "file")}`);
      for (const neighbour of neighbours) {
        console.log(`  ${clean(neighbour.codePath)}  ${count(neighbour.count, "reference")}`);
      }
    }
  }
  const documents = file.documents ?? [];
  console.log(`Linked documents: ${count(documents.length, "document")}`);
  for (const document of documents) {
    console.log(`  ${clean(document)}`);
  }
  const cited = rows.rows?.citedBy ?? [];
  if (cited.length > 0) {
    console.log(`Cited by: ${count(cited.length, "document")}`);
    for (const document of cited) console.log(`  ${clean(document)}`);
  }
}

/**
 * The links at a commit between two files, or two rows named `path#Row`, in both directions, from the rows the
 * history carries.
 *
 * A row is named by its address and resolved against that commit's own rows by the resolver every scan uses. A
 * commit keeps what a scan keeps of a row that shares its name, so `#Get(int)` names there the overload it names
 * today. An address that names several rows of the commit is refused with each one's own; none is chosen.
 */
export async function emitLinksAt(
  reader: HistoryPackReader,
  step: number,
  from: { codePath: string; row?: string },
  to: { codePath: string; row?: string },
  json: boolean
): Promise<void> {
  const [shape, rowsMap] = await Promise.all([reader.shapeAt(step), reader.rowsAt(step)]);
  const moment: Moment = { shape, rows: rowsMap };
  const commit = reader.commits[step];
  const at = commit.id.slice(0, 8);
  const naming = namingAt(moment.rows);
  const ends: Array<{ codePath: string; symbol?: string; address: string }> = [];
  for (const named of [from, to]) {
    const codePath = fileNamedAt(moment, named.codePath);
    const rows = moment.rows.get(codePath);
    if (!moment.shape.files.has(codePath)) {
      throw new HistoryRefusal(`${codePath} does not exist at ${at} (${day(commit)}).`);
    }
    if (!rows) {
      throw new HistoryRefusal(`the history does not carry the rows of ${codePath}; run \`${scanCommand("history")}\` again.`);
    }
    if (named.row === undefined) {
      ends.push({ codePath, address: naming.end(codePath) });
      continue;
    }
    const found = rowAtMoment(codePath, rows, named.row);
    if (found.outcome === "several") {
      throw new HistoryRefusal(`${codePath} lists ${found.candidates.length} symbols named ${named.row} at ${at}: ${found.candidates.map((row) => naming.row(codePath, row)).join(", ")}; give one.`);
    }
    if (found.outcome === "not at this moment") {
      throw new HistoryRefusal(`${codePath} lists no one symbol ${named.row} at ${at}; it lists ${rows.symbols.map((row) => naming.row(codePath, row)).join(", ") || "none"}.`);
    }
    ends.push({ codePath, symbol: found.row.slug, address: naming.end(codePath, found.row.slug) });
  }
  const links = linksBetween(moment.rows, ends[0], ends[1]);
  if (json) {
    console.log(stringifyTerminalSafeJson({ kind: "at-links", answeredFrom: "rows", step, commit, from: ends[0], to: ends[1], links }));
    return;
  }
  console.log(`At ${clean(where(reader, step, commit))}, ${ROWS}.`);
  console.log(`Links between ${clean(ends[0].address)} and ${clean(ends[1].address)}: ${count(links.length, "link")}`);
  for (const link of links) console.log(`  ${clean(linkWords(link, naming))}`);
}

/** How an answer names things at a commit. */
interface NamingAt {
  /** The row part of a symbol's address among its file's rows at the commit; its heading where nothing tells it from another of its name. */
  row(codePath: string, symbol: RowSymbol): string;
  /** An end of a link: the file, or the address of the row an anchor names there. An anchor the commit's rows do not hold is said beside the file. */
  end(codePath: string, slug?: string): string;
}

/** The naming of one commit's rows, each file's addresses worked out once. */
function namingAt(rows: Rows): NamingAt {
  const files = new Map<string, AddressFile<RowSymbol>>();
  const fileAt = (codePath: string): AddressFile<RowSymbol> | undefined => {
    const known = files.get(codePath);
    if (known) return known;
    const held = rows.get(codePath);
    if (!held) return undefined;
    const file = { codePath, symbols: held.symbols };
    files.set(codePath, file);
    return file;
  };
  const row = (codePath: string, symbol: RowSymbol): string => {
    const file = fileAt(codePath);
    const address = file && addressOfRow(file, symbol);
    return address?.kind === "row" ? address.row : symbol.name;
  };
  return {
    row,
    end(codePath, slug) {
      const whole = formatAddress({ kind: "file", path: codePath });
      if (slug === undefined) return whole;
      const symbol = fileAt(codePath)?.symbols.find((candidate) => candidate.slug === slug);
      if (!symbol) return `${whole} (at ${slug}, which names no symbol of it at this commit)`;
      const file = fileAt(codePath)!;
      return formatAddress(addressOfRow(file, symbol) ?? { kind: "row", path: codePath, row: symbolName(symbol) });
    }
  };
}

/**
 * A file's words at a commit: its authored block and each symbol's description as that day's docs held them, read
 * lazily from the `WORDS_PART` frame for the file's directory inside `history.fpk`.
 */
export async function emitWordsAt(reader: HistoryPackReader, step: number, named: string, json: boolean): Promise<void> {
  const commit = reader.commits[step];
  const [shape, rowsMap] = await Promise.all([reader.shapeAt(step), reader.rowsAt(step)]);
  const moment: Moment = { shape, rows: rowsMap };
  const codePath = fileNamedAt(moment, named);
  const words = wordsOfFile(moment.rows, codePath);
  if (!words.exists) {
    throw new HistoryRefusal(`${codePath} does not exist at ${commit.id.slice(0, 8)} (${day(commit)}), or the history carries no rows of it.`);
  }
  const part = await reader.wordsForDirectory(wordsDirectory(codePath));
  const text = (id: number): string => {
    const found = part.get(id);
    if (found === undefined) {
      throw new HistoryRefusal(`the history pack lacks the text ${id} of ${codePath}; run \`${scanCommand("history")}\` again.`);
    }
    return found;
  };
  const authored = typeof words.authored === "number" ? { state: "read" as const, text: text(words.authored) } : { state: words.authored === "unread" ? ("unread" as const) : ("none" as const) };
  const descriptions = (words.descriptions ?? []).map((description) => ({ slug: description.slug, name: description.name, sections: sectionsOfDescription(text(description.text)) }));
  if (json) {
    console.log(stringifyTerminalSafeJson({ kind: "at-words", answeredFrom: "words", step, commit, codePath, authored, descriptions }));
    return;
  }
  console.log(`At ${clean(where(reader, step, commit))}, the words of ${clean(codePath)} as that day's docs held them.`);
  console.log("Authored:");
  if (authored.state === "read") {
    for (const line of authored.text.split("\n")) console.log(`  ${clean(line)}`);
  } else if (authored.state === "unread") {
    console.log(`  Not readable: the doc that stood at ${clean(commit.id.slice(0, 8))} is in a form today's reader finds no authored block in.`);
  } else {
    console.log(`  None: no doc of ${clean(codePath)} stood at ${clean(commit.id.slice(0, 8))} where the lens reads the docs.`);
  }
  console.log(`Descriptions: ${count(descriptions.length, "symbol")}`);
  for (const description of descriptions) {
    console.log(`  ${clean(description.name)}`);
    for (const section of description.sections) {
      console.log(`    ${clean(section.title)}:`);
      for (const line of section.body) console.log(`      ${clean(line)}`);
    }
  }
}

function linkWords(link: RowLink, naming: NamingAt): string {
  return `${naming.end(link.from, link.fromSymbol)} -> ${naming.end(link.to, link.toSymbol)}  ${link.kind}${link.count > 1 ? ` x${link.count}` : ""}`;
}

/** What the entries of a commit reach, by the pathfinder over the graph the commit's shape makes. */
export async function emitReachableAt(reader: HistoryPackReader, step: number, config: LiveDocumentationConfig, maxDepth: number, json: boolean): Promise<void> {
  const shape = await reader.shapeAt(step);
  const result = reachability(graphOfShape(shape, config), undefined, maxDepth, entryMarked(shape));
  const commit = reader.commits[step];
  const starts = result.starts.map((start) => ({ codePath: start.codePath, entry: shape.files.get(start.codePath)?.entry === true, test: start.test }));
  if (json) {
    console.log(stringifyTerminalSafeJson({ kind: "at-reachable", answeredFrom: "shape", step, commit, maxDepth, from: result.from, starts, reached: result.reached, unreachable: result.unreachable, unsupported: result.unsupported, testsOnly: result.testsOnly }));
    return;
  }
  console.log(`At ${clean(where(reader, step, commit))}, ${SHAPE_ALONE}.`);
  console.log(`Files a path reaches from the entry points (max depth ${maxDepth}), nearest first.`);
  console.log(`Entry points: ${count(starts.length, "file")}`);
  for (const start of starts) {
    console.log(`  ${clean(start.codePath)}  ${[start.entry ? "entry" : "", start.test ? "test" : ""].filter(Boolean).join("; ")}`);
  }
  console.log(`Reached: ${count(result.reached.length, "file")}`);
  for (const file of result.reached) {
    console.log(`  ${file.hops} ${file.hops === 1 ? "hop " : "hops"}  ${clean(file.codePath)}`);
  }
  console.log(`Unreachable from any entry: ${count(result.unreachable.length, "file")}`);
  for (const codePath of result.unreachable) {
    console.log(`  ${clean(codePath)}  ${clean(shape.files.get(codePath)?.archetype ?? "")}`);
  }
  console.log(`Unsupported, so neither reached nor unreachable (no reader read them): ${count(result.unsupported.length, "file")}`);
  for (const codePath of result.unsupported) {
    console.log(`  ${clean(codePath)}`);
  }
  console.log(`Reached only from tests: ${count(result.testsOnly.length, "file")}`);
  for (const codePath of result.testsOnly) {
    console.log(`  ${clean(codePath)}`);
  }
}

/** What changed from one commit to a later one, loading only the shape chunks spanning `[from..to]`. */
export async function emitBetween(reader: HistoryPackReader, from: number, to: number, json: boolean): Promise<void> {
  if (to < from) {
    throw new HistoryRefusal(`${reader.commits[to].id.slice(0, 8)} comes before ${reader.commits[from].id.slice(0, 8)} in the history; give the earlier commit first.`);
  }
  const firstChunk = reader.chunkIndexOf(from);
  const lastChunk = reader.chunkIndexOf(to);
  await Promise.all(Array.from({ length: lastChunk - firstChunk + 1 }, (_, offset) => reader.shapeChunk(firstChunk + offset)));
  const changes = changesBetween(timelineOfReader(reader), from, to);
  if (json) {
    console.log(stringifyTerminalSafeJson({ kind: "between", answeredFrom: "shape", fromStep: from, toStep: to, ...changes }));
    return;
  }
  console.log(`From ${clean(where(reader, from, changes.from))} to ${clean(where(reader, to, changes.to))}, ${SHAPE_ALONE}.`);
  const list = (heading: string, lines: string[], noun: string, plural?: string): void => {
    console.log(`${heading}: ${count(lines.length, noun, plural)}`);
    for (const line of lines) {
      console.log(`  ${clean(line)}`);
    }
  };
  list("Created", changes.born, "file");
  list("Deleted", changes.dead, "file");
  list("Renamed", changes.renamed.map((rename) => `${rename.from} -> ${rename.to}`), "file");
  list("Renamed whole", changes.directoriesRenamed.map((rename) => `${rename.from} -> ${rename.to}`), "directory", "directories");
  list("Resized", changes.resized.map((file) => `${file.codePath}  ${file.before} -> ${file.after} symbols`), "file");
  list("Kind changed", changes.rekinded.map((file) => `${file.codePath}  ${file.before} -> ${file.after}`), "file");
  list("Entry changed", changes.entries.map((file) => `${file.codePath}  ${file.after ? "marked as entry" : "no longer an entry"}`), "file");
  list("Edited", changes.edited, "file");
  list("Wires added", changes.edgesAdded.map((edge) => `${edge.from} -> ${edge.to}`), "wire");
  list("Wires removed", changes.edgesRemoved.map((edge) => `${edge.from} -> ${edge.to}`), "wire");
  list("Wires changed", changes.edgesChanged.map((edge) => `${edge.from} -> ${edge.to}  ${edge.before} -> ${edge.after}`), "wire");
  list("Documents linked", changes.docLinksAdded.map((link) => `${link.from} -> ${link.doc}`), "link");
  list("Documents unlinked", changes.docLinksRemoved.map((link) => `${link.from} -> ${link.doc}`), "link");
  list("Affected neighbours", changes.affectedNeighbours, "file");
}

/**
 * The landmarks of the history: its first step and its largest, by how much moved on the map (`stir.ts`), as the Explorer's bar
 * of time marks them. `under` asks for those of one folder or file, wherever that stood before its folders got their names of today.
 */
export async function emitLandmarks(reader: HistoryPackReader, under: string | undefined, json: boolean): Promise<void> {
  await reader.ensureAllShapeChunks();
  const line = timelineOfReader(reader), steps = commitCount(line), moves = folderMovesOf(line);
  const last = await reader.shapeAt(reader.stepCount), first = await reader.shapeAt(0);
  const within = (codePath: string, step: number): boolean => under === undefined || under === "." || [codePath, pathInTheEnd(moves, codePath, step)].some((at) => at === under || at.startsWith(`${under}/`));
  const walk = new Stirring(first, sizeReferenceOf(last.files.values()));
  const there = new Set([...first.files.keys()].filter((codePath) => within(codePath, 0)));
  const some = (much: ReadonlyMap<string, number>, step: number, gone: readonly string[] = []): number => {
    const dead = new Set(gone);
    return stirOf([...much].flatMap(([codePath, each]) => within(codePath, dead.has(codePath) ? step - 1 : step) ? [each] : []), there.size);
  };
  const much = [some(walk.begin(first.edges), 0)], counts = [{ created: there.size, deleted: 0, renamed: 0, edited: 0 }];
  for (let step = 1; step < steps; step += 1) {
    const change = changeAt(line, step), created = change.born.filter(([codePath]) => within(codePath, step)), deleted = change.dead.filter((codePath) => within(codePath, step - 1)), renamed = change.renamed.filter(([, to]) => within(to, step));
    for (const codePath of deleted) there.delete(codePath);
    for (const [from] of change.renamed) there.delete(from);
    for (const [, to] of renamed) there.add(to);
    for (const [codePath] of created) there.add(codePath);
    much.push(some(walk.by(change), step, change.dead));
    counts.push({ created: created.length, deleted: deleted.length, renamed: renamed.length, edited: change.modified.filter((codePath) => within(codePath, step)).length });
  }
  if (under !== undefined && much.every((each) => each === 0)) throw new HistoryRefusal(`Nothing in this history lay under ${under}.`);
  // A folder that came later begins on the day it came.
  const begun = much.findIndex((each) => each > 0), found = landmarksOf(much.slice(begun)).map((step) => step + begun);
  if (json) {
    console.log(stringifyTerminalSafeJson({ kind: "landmarks", answeredFrom: "shape", ...(under === undefined ? {} : { under }), steps, landmarks: found.map((step) => ({ step, commit: reader.commits[step], much: Number(much[step].toFixed(3)), ...counts[step] })) }));
    return;
  }
  console.log(`${under === undefined ? "Landmarks" : `Landmarks of ${clean(under)}`}: where it begins and its largest steps, ${found.length} of ${steps} (${samplingWords(reader)}).`);
  for (const step of found) {
    const commit = reader.commits[step], { created, deleted, renamed, edited } = counts[step];
    console.log(`  ${day(commit)}  ${commit.id.slice(0, 8)}  ${much[step].toFixed(1).padStart(6)}  +${created} -${deleted} >${renamed} ~${edited}  ${clean(commit.subject)}`);
  }
  console.log("The number says how much moved on the map; + created, - deleted, > renamed, ~ edited.");
}

function where(reader: HistoryPackReader, step: number, commit: CommitInfo): string {
  return `${commit.id.slice(0, 8)} (${day(commit)}, step ${step} of ${reader.stepCount})`;
}

function day(commit: CommitInfo): string {
  return commit.date.slice(0, 10);
}

function samplingWords(reader: HistoryPackReader): string {
  const { rule, n, since } = reader.head.source.sampling;
  const words = { "every-commit": "every commit", "every-nth": `one commit in ${n}`, daily: "the last commit of each day", weekly: "the last commit of each week", monthly: "the last commit of each month", tags: "at its tags" }[rule];
  return since ? `${words} since ${since}` : words;
}

/** A count with its noun, the plural given where adding an s does not make it ("directories"). */
export function count(n: number, noun: string, plural = `${noun}s`): string {
  return `${n} ${n === 1 ? noun : plural}`;
}

/**
 * What the manifests ask for, step by step: the packages that came, those that left and those that are asked for at another
 * version, in the whole scan or under a folder or file by any name it had. What came along with another package stands only
 * in lock files, which no history holds; `pack --scene` reads those.
 */
export async function emitPackages(reader: HistoryPackReader, under: string | undefined, json: boolean): Promise<void> {
  await reader.ensureAllShapeChunks();
  const line = timelineOfReader(reader), moves = folderMovesOf(line), inside = under === undefined || under === "." ? undefined : under;
  const within = (codePath: string, step: number): boolean => inside === undefined || [codePath, pathInTheEnd(moves, codePath, step)].some((at) => at === inside || at.startsWith(`${inside}/`));
  type Turn = { name: string; from: string; to: string };
  const told: { step: number; all: number; came: { name: string; version: string }[]; left: string[]; other: Turn[] }[] = [];
  let before = new Map<string, string>();
  for (let step = 0; step < commitCount(line); step += 1) {
    const now = askedFor([...await reader.rowsAt(step)].flatMap(([codePath, rows]) => within(codePath, step) ? [[codePath, namedThen(rows as FileRows)] as const] : []));
    const came = [...now].filter(([name]) => !before.has(name)).map(([name, version]) => ({ name, version })), left = [...before.keys()].filter((name) => !now.has(name)).sort();
    const other = [...now].flatMap(([name, to]): Turn[] => { const from = before.get(name); return from === undefined || from === to ? [] : [{ name, from, to }]; });
    came.sort((a, b) => a.name < b.name ? -1 : 1); other.sort((a, b) => a.name < b.name ? -1 : 1);
    if (came.length + left.length + other.length) told.push({ step, all: now.size, came, left, other });
    before = now;
  }
  if (!told.length) throw new HistoryRefusal(`No manifest in this history asked for a package${inside === undefined ? "" : ` under ${inside}`}.`);
  if (json) {
    console.log(stringifyTerminalSafeJson({ kind: "packages", answeredFrom: "rows", ...(inside === undefined ? {} : { under: inside }), steps: commitCount(line), changes: told.map(({ step, ...rest }) => ({ step, commit: reader.commits[step], ...rest })) }));
    return;
  }
  console.log(`${inside === undefined ? "Packages" : `Packages under ${clean(inside)}`}: what the manifests ask for, on the ${told.length} of ${commitCount(line)} steps on which that changed (${samplingWords(reader)}).`);
  const say = (words: readonly string[]): string => words.map(clean).join(", ");
  for (const { step, all, came, left, other } of told) {
    const commit = reader.commits[step];
    console.log(`  ${day(commit)}  ${commit.id.slice(0, 8)}  ${String(all).padStart(4)} in all  ${clean(commit.subject)}`);
    if (came.length) console.log(`      + ${say(came.map(({ name, version }) => version ? `${name} ${version}` : name))}`);
    if (left.length) console.log(`      - ${say(left)}`);
    if (other.length) console.log(`      ~ ${say(other.map(({ name, from, to }) => `${name} ${from || "any"} -> ${to || "any"}`))}`);
  }
  console.log("+ came, - left, ~ is asked for at another version.");
}
