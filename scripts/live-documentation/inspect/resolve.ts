/**
 * What the inspect CLI accepts: a workspace-relative code path (with forward or
 * backward slashes, case-folded when unique), or a path with a `#Row` suffix,
 * resolved against the graph. The path is taken by the command line's own
 * conveniences; what follows the `#` is read as the row of an address, by the
 * engine's one resolver.
 *
 * @module
 */

import path from "node:path";

import type { LiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import { addressOfRow, formatAddress, resolveAddress, unescapePart } from "@live-documentation/engine/live-docs/address";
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
 * closing slash, and found in any case when not as spelled; its label ends in a slash. `inspect` reads its path's ends
 * by it, and `link` its pins, opened directories and destination (2026-11-29), so that both commands take a typed
 * name the same way. A path copied from an address arrives with its `#`, `'` and `%` escaped, and is read by
 * {@link readings}.
 */
export function resolveEnd(typed: string, workspaceRoot: string, config: LiveDocumentationConfig, graph: LiveDocGraph): PathEndFiles | undefined {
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
 * Parses an input string that may contain a symbol reference.
 * Supported formats:
 * - `path/to/file.ts` → { path: "path/to/file.ts", symbol: undefined }
 * - `path/to/file.ts#SymbolName` → { path: "path/to/file.ts", symbol: "SymbolName" }
 * - `path/to/file.ts:SymbolName` → { path: "path/to/file.ts", symbol: "SymbolName" } (Windows-safe alt)
 */
export function parseSymbolReference(input: string): { path: string; symbol?: string } {
  // Try hash separator first (preferred, markdown-compatible)
  const hashIndex = input.indexOf("#");
  if (hashIndex !== -1) {
    return {
      path: input.slice(0, hashIndex),
      symbol: input.slice(hashIndex + 1) || undefined
    };
  }

  // Fallback: colon separator, but only after the last path separator and not part of a Windows drive
  // e.g., "C:/path/file.ts:Symbol" should parse as file="C:/path/file.ts", symbol="Symbol"
  const lastSlash = Math.max(input.lastIndexOf("/"), input.lastIndexOf("\\"));
  const colonAfterPath = input.indexOf(":", lastSlash + 1);

  // Skip if it looks like a Windows drive letter (e.g., "C:")
  if (colonAfterPath !== -1 && colonAfterPath !== 1) {
    return {
      path: input.slice(0, colonAfterPath),
      symbol: input.slice(colonAfterPath + 1) || undefined
    };
  }

  return { path: input, symbol: undefined };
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

/**
 * Resolves a typed row of a file to the full heading the Explorer's pins hold. The text is the row of an address
 * (`Post`, `Order.OrderId`, `Post(PaymentRequest)`), or the row's exact heading or anchor in this scan; a name typed
 * in another case is taken when one row answers to it. Rows that share what was typed are named back, each by the
 * address that tells it from the others. Never guesses.
 */
export function symbolOf(nodeId: string, typed: string, graph: LiveDocGraph): string {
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
  const headedAlone = (row: GraphSymbol) => !file.symbols.some(other => other !== row && other.name === row.name);
  if (rows.length === 1) {
    if (!headedAlone(rows[0])) {
      throw new UsageError(`${nodeId} has several rows headed ${rows[0].name}. Use the whole file.`);
    }
    return rows[0].name;
  }
  if (rows.length > 1) {
    // Each candidate by the address that names it alone; a row with none is named by its heading, which this scan
    // takes for as long as no other row has the same one.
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

/** A directory, a file, or one of the file's actual rows, by its address, or by its heading or anchor in this scan. */
export function resolvePathEnd(typed: string, workspaceRoot: string, config: LiveDocumentationConfig, graph: LiveDocGraph) {
  const { path, symbol } = parseSymbolReference(typed);
  const end = resolveEnd(path, workspaceRoot, config, graph);
  if (!end) return undefined;
  if (symbol !== undefined && end.directory !== undefined) {
    throw new UsageError(`${path} is a directory and has no symbol ${symbol}; name a file of it.`);
  }
  return { ...end, symbol: symbol === undefined ? undefined : symbolOf(end.label, symbol, graph) };
}
