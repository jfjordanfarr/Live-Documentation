/**
 * How the command line reads a thing a person names: a file, a folder, a row of a file (`file#Row`) or a file's
 * internals (`internals:file`). The path is taken by the command line's own conveniences (backslashes, another case
 * when one file answers, an absolute path); what follows the `#` is the row of an address, resolved by the engine's
 * one resolver. `inspect` and `link` both read through {@link readThing}, so that a name means the same in each.
 *
 * @module
 */

import path from "node:path";

import type { LiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import { addressOfRow, BOARD_KINDS, formatAddress, INTERNALS_WORD, resolveAddress, unescapePart, type Address, type AddressedThing } from "@live-documentation/engine/live-docs/address";
import { symbolName } from "@live-documentation/engine/live-docs/document";
import type { GraphSymbol, LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { under } from "@live-documentation/engine/live-docs/pathfind";
import { normalizeWorkspacePath } from "@live-documentation/engine/tooling/pathUtils";

import { UsageError } from "../cli";

/**
 * Resolves an artifact identifier (workspace-relative or absolute path) to a
 * canonical code path in the graph.
 *
 * @param input - The user-provided identifier
 * @param workspaceRoot - Absolute path to workspace root
 * @param _config - Live Documentation configuration
 * @param graph - The Live Doc graph
 * @returns The resolved code path, or undefined if not found
 */
export function resolveArtifactIdentifier(
  input: string,
  workspaceRoot: string,
  _config: LiveDocumentationConfig,
  graph: LiveDocGraph
): string | undefined {
  const normalizedInput = normalizeInputIdentifier(input, workspaceRoot);
  if (graph.files[normalizedInput]) {
    return normalizedInput;
  }
  // On Windows a path's case is not the person's to get right: a name that one file answers to in another case is that
  // file. Two files that differ only in case, as a repository made on Linux may hold, are named back to the person.
  const folded = normalizedInput.toLowerCase();
  const matches = Object.values(graph.files).filter((file) => file.codePath.toLowerCase() === folded);
  if (matches.length === 1) {
    return matches[0].codePath;
  }
  if (matches.length > 1) {
    throw new UsageError(`${input} names ${matches.length} files that differ only in case: ${matches.map((file) => file.codePath).sort().join(", ")}; give one as it is spelled.`);
  }
  return undefined;
}

/**
 * An end of a path or a reach: a file the docs know, or else a directory holding some, standing for every file under
 * it by the engine's `under`, the rule the Explorer's path ends use. A directory is named as typed, with or without a
 * closing slash, and found in any case when not as spelled; its label ends in a slash. A path copied from an address
 * arrives with its `#`, `'` and `%` escaped, and is read by {@link readings}.
 */
function resolveEnd(typed: string, workspaceRoot: string, config: LiveDocumentationConfig, graph: LiveDocGraph): PathEndFiles | undefined {
  for (const reading of readings(typed)) {
    const end = endAsWritten(reading, workspaceRoot, config, graph);
    if (end) return end;
  }
  return undefined;
}

/** The files a typed end stands for: one file, or every file under a directory. */
interface PathEndFiles { label: string; files: string[]; directory?: string }

function endAsWritten(typed: string, workspaceRoot: string, config: LiveDocumentationConfig, graph: LiveDocGraph): PathEndFiles | undefined {
  const file = resolveArtifactIdentifier(typed, workspaceRoot, config, graph);
  if (file) {
    return { label: file, files: [file] };
  }
  const directory = typed.replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+$/, "");
  // The scan root, typed as "." or "./", is an end like any directory: every file (the page takes it so).
  if (directory === "" || directory === ".") {
    const all = Object.keys(graph.files).sort();
    return all.length > 0 ? { label: "./", files: all, directory: "" } : undefined;
  }
  const ids = Object.keys(graph.files).sort();
  let files = ids.filter((id) => under(id, directory));
  let spelled = directory;
  if (files.length === 0) {
    // In another case: one directory answering to the name is that directory, named back as it is spelled; two or
    // more are named back to the person, as two files that differ by case are (the engine review of 2026-11-22).
    const folded = directory.toLowerCase();
    const spellings = [...new Set(ids.filter((id) => under(id.toLowerCase(), folded)).map((id) => id.slice(0, directory.length)))].sort();
    if (spellings.length > 1) {
      throw new UsageError(`${typed} names ${spellings.length} directories that differ only in case: ${spellings.join(", ")}; give one as it is spelled.`);
    }
    if (spellings.length === 1) {
      spelled = spellings[0];
      files = ids.filter((id) => under(id, spelled));
    }
  }
  return files.length > 0 ? { label: `${spelled}/`, files, directory: spelled } : undefined;
}

/**
 * Normalizes a user-provided identifier to a workspace-relative path.
 *
 * @param input - The raw user input
 * @param workspaceRoot - Absolute path to workspace root
 * @returns Normalized workspace-relative path
 */
export function normalizeInputIdentifier(input: string, workspaceRoot: string): string {
  const trimmed = input.trim();
  if (!trimmed) {
    return trimmed;
  }

  const withoutQuotes = trimmed.replace(/^"|"$/g, "").replace(/^'|'$/g, "");
  const normalizedSeparators = withoutQuotes.replace(/\\/g, "/");

  const candidate = path.isAbsolute(normalizedSeparators)
    ? path.relative(workspaceRoot, normalizedSeparators)
    : normalizedSeparators;

  const normalized = normalizeWorkspacePath(candidate);
  return normalized.startsWith("./") ? normalized.slice(2) : normalized;
}

/**
 * The readings of a typed text, in the order asked: as an address writes it, with its `%XX` escapes read back, and
 * then exactly as typed. The address comes first so that a copied one always means what it says (`%23` is a `#`); a
 * name typed as a person sees it, with a `%` that begins no escape or that names nothing when read as one, is still
 * found as typed.
 */
function readings(typed: string): string[] {
  const read = unescapePart(typed);
  return read.ok && read.value !== typed ? [read.value, typed] : [typed];
}

/** A thing the command line takes: a file, a folder with its files, a row of a file, or a file's internals. */
export type Thing = Extract<AddressedThing, { kind: "file" | "folder" | "row" | "internals" }>;

/** The files a thing stands for: its one file, or every file under a folder. */
export const filesOf = (thing: Thing): readonly string[] => thing.kind === "folder" ? thing.files : [thing.path];

/**
 * A thing's address. A row that nothing recorded tells from another of its name has none of its own: it is given its
 * group's, the bare name, which names them all.
 */
export function addressOf(thing: Thing): Address {
  if (thing.kind !== "row") return thing.kind === "folder" ? { kind: "folder", path: thing.path } : { kind: thing.kind, path: thing.path };
  return thing.address ?? { kind: "row", path: thing.path, row: symbolName(thing.row) };
}

/** A thing's address as text: what a person can paste back, in single quotes where it holds a space. */
export const addressText = (thing: Thing): string => formatAddress(addressOf(thing));

/**
 * Reads what a person typed as one thing of the scan.
 *
 * - A file or a folder is found by its path, with the command line's conveniences.
 * - The first `#` begins a row, and nothing else does. Until 2026-12-16 a colon did too (`file:Row`). It was a second
 *   spelling of one thing, and it read `door:x` as a file named `door`. A text that would have been read so is refused
 *   with the spelling to use.
 * - `internals:` and a file's path is for references the scan cannot assign to a named row in that file.
 *
 * Returns nothing when the path names no file or folder of the scan, for the caller to say so in its own words.
 * Refuses, in one line that names the candidates, a row its file does not expose, a name several rows share, a folder
 * given a row, and a thing of a board, which no command here takes yet.
 */
export function readThing(typed: string, workspaceRoot: string, config: LiveDocumentationConfig, graph: LiveDocGraph): Thing | undefined {
  const word = `${INTERNALS_WORD}:`;
  if (typed.startsWith(word) && !typed.includes("#")) {
    const end = resolveEnd(typed.slice(word.length), workspaceRoot, config, graph);
    if (end && end.directory === undefined) return { kind: "internals", path: end.label };
    if (end) throw new UsageError(`${end.label} is a directory; ${word} names references the scan cannot assign to a named row in a single file.`);
  }
  const hash = typed.indexOf("#");
  const pathText = hash === -1 ? typed : typed.slice(0, hash);
  const end = resolveEnd(pathText, workspaceRoot, config, graph);
  if (!end) {
    const mended = hash === -1 ? colonSpelling(typed, workspaceRoot, config, graph) : undefined;
    if (mended) throw new UsageError(`Use # to name a symbol: '${mended}'.`);
    const board = BOARD_KINDS.find(kind => typed.startsWith(`${kind}:`));
    if (board) throw new UsageError(`${typed} names a ${board} of a board; name a file, a directory or a file's symbol.`);
    return undefined;
  }
  if (hash === -1) {
    return end.directory === undefined ? { kind: "file", path: end.label } : { kind: "folder", path: end.directory, files: end.files };
  }
  const rowText = typed.slice(hash + 1);
  if (end.directory !== undefined) {
    throw new UsageError(`${pathText} is a directory and has no symbol ${rowText}; name a file of it.`);
  }
  if (rowText === "") {
    throw new UsageError(`${typed} names no symbol after its #. Use the whole file, ${formatAddress({ kind: "file", path: end.label })}, or ${formatAddress({ kind: "internals", path: end.label })} for references the scan cannot assign to a named row in this file.`);
  }
  const row = rowOf(end.label, rowText, graph);
  const address = addressOfRow(graph.files[end.label], row);
  return { kind: "row", path: end.label, row, ...(address ? { address } : {}) };
}

/**
 * The address a text spelled the retired way would have meant: `file:Row`, where the part before the colon (the first
 * after the last slash, and not a drive's) is a file of the scan. Nothing when the text is no such spelling.
 */
function colonSpelling(typed: string, workspaceRoot: string, config: LiveDocumentationConfig, graph: LiveDocGraph): string | undefined {
  const lastSlash = Math.max(typed.lastIndexOf("/"), typed.lastIndexOf("\\"));
  const colon = typed.indexOf(":", lastSlash + 1);
  if (colon <= 0 || colon === 1 || colon === typed.length - 1) return undefined;
  const end = resolveEnd(typed.slice(0, colon), workspaceRoot, config, graph);
  if (!end || end.directory !== undefined) return undefined;
  return formatAddress({ kind: "row", path: end.label, row: typed.slice(colon + 1) });
}

/**
 * The row of a file a typed text names. The text is the row of an address (`Post`, `Order.OrderId`,
 * `Post(PaymentRequest)`), or the row's exact heading or anchor in this scan; a name typed in another case is taken
 * when one row answers to it. Rows that share what was typed are named back, each by the address that tells it from
 * the others. Never guesses.
 */
function rowOf(nodeId: string, typed: string, graph: LiveDocGraph): GraphSymbol {
  const file = graph.files[nodeId];
  let rows: GraphSymbol[] = [];
  for (const row of readings(typed)) {
    const resolved = resolveAddress({ files: graph.files }, { kind: "row", path: nodeId, row });
    const things = resolved.outcome === "one" ? [resolved.thing] : resolved.outcome === "several" ? resolved.candidates : [];
    rows = things.flatMap(thing => thing.kind === "row" ? [thing.row] : []);
    if (rows.length > 0) break;
  }
  if (rows.length === 0) {
    const folded = typed.toLowerCase();
    rows = file.symbols.filter(row => row.name.toLowerCase() === folded || symbolName(row).toLowerCase() === folded);
  }
  if (rows.length === 1) return rows[0];
  if (rows.length > 1) {
    // Each candidate by the address that names it alone; a row with none is named by its heading, which this scan
    // takes for as long as no other row has the same one.
    const headedAlone = (row: GraphSymbol) => !file.symbols.some(other => other !== row && other.name === row.name);
    const spelled = rows.map(row => ({ row, address: addressOfRow(file, row) }));
    const names = spelled.map(({ row, address }) => address?.kind === "row" ? address.row : row.name);
    const example = spelled.find(({ address }) => address !== undefined) ?? spelled.find(({ row }) => headedAlone(row));
    if (!example) throw new UsageError(`${nodeId} has several rows matching ${typed}. Use the whole file.`);
    const text = formatAddress(example.address ?? { kind: "row", path: nodeId, row: example.row.name });
    throw new UsageError(`${nodeId} exposes ${rows.length} symbols named ${typed}: ${names.join(", ")}; give one in full, as ${text}.`);
  }
  if (file.symbols.length === 0) {
    throw new UsageError(`${nodeId} exposes no symbols. Use the whole file without #${typed}.`);
  }
  const limit = 12;
  const listed = file.symbols.slice(0, limit).map(row => row.name).join(", ");
  const more = file.symbols.length > limit ? `, and ${file.symbols.length - limit} more` : "";
  throw new UsageError(`${nodeId} exposes no symbol ${typed}; it exposes ${listed}${more}.`);
}
