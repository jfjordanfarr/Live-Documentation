/**
 * The check at the head: the history's last step, replayed through every
 * step from its base, held to the graph read afresh from the workspace's
 * `<root>/scan.fpk`.
 *
 * @remarks
 * The two sides are read apart. The replayed side is the sequence's own: its
 * shape, its rows and the texts its rows name. The scan side is read here
 * straight from `<root>/scan.fpk` via `readLiveDocGraph`, field by field:
 * a symbol's heading, anchor, kind, flags, type names and description; a
 * dependency line's label, its qualifiers and the symbols taken; the entries,
 * re-exported anchors, citing documents and authored block; and every link
 * from the graph's resolved edges. None of it passes through the summary or
 * the rows' reading of a summary (`summarizeGraph`, `rowsOfSummary`), nor
 * through the hashes the texts are stored under.
 *
 * @module
 */

import { promises as fs } from "node:fs";

import {
  isDocumentArchetype,
  storedFormPath,
  type LiveDocumentationConfig
} from "@live-documentation/engine/config/liveDocumentationConfig";
import { docsRootWithin } from "@live-documentation/engine/live-docs/discovery";
import { DEFAULT_AUTHORED_BLOCK, UNSUPPORTED_AUTHORED_BLOCK } from "@live-documentation/engine/live-docs/document";
import { fileAt, type GraphFile, type LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { readLiveDocGraph } from "@live-documentation/engine/live-docs/graphFiles";
import { historyGit } from "@live-documentation/engine/live-docs/history/git";
import { compareLinks, linksOf, type FileRows, type RowLink, type Rows } from "@live-documentation/engine/live-docs/history/rows";
import type { Shape } from "@live-documentation/engine/live-docs/history/shape";
import { excluded } from "@live-documentation/engine/live-docs/relatedDocs";
import { throwIfMachineFailure } from "@live-documentation/engine/tooling/sourceText";

/**
 * Reads the workspace's `<root>/scan.fpk` afresh via `readLiveDocGraph`, or returns `undefined` when no scan file
 * exists there. Any read or decode error propagates so corrupt or outdated scans fail loudly.
 */
export async function workspaceScanGraph(
  workspaceRoot: string,
  config: Pick<LiveDocumentationConfig, "root">
): Promise<LiveDocGraph | undefined> {
  const fpkPath = storedFormPath(workspaceRoot, config);
  try {
    await fs.access(fpkPath);
  } catch (error) {
    throwIfMachineFailure(error);
    return undefined;
  }
  return readLiveDocGraph({ workspaceRoot, config });
}

/**
 * True when the workspace's working tree has no uncommitted or untracked changes relative to `HEAD` outside
 * Live Documentation's own derived outputs (`<root>/scan.fpk`, `<root>/cache/`, `<root>/history/`).
 */
export async function workingTreeCleanAtHead(
  workspaceRoot: string,
  config: Pick<LiveDocumentationConfig, "root">
): Promise<boolean> {
  const status = await historyGit(["-C", workspaceRoot, "status", "--porcelain=v1", "-z", "--untracked-files=all"], { cwd: workspaceRoot });
  const docsRoot = docsRootWithin(workspaceRoot, config);
  const derivedScan = docsRoot !== undefined ? `${docsRoot}/scan.fpk` : undefined;
  const derivedCache = docsRoot !== undefined ? `${docsRoot}/cache/` : undefined;
  const derivedHistory = docsRoot !== undefined ? `${docsRoot}/history/` : undefined;
  const isDerivedOutput = (file: string): boolean =>
    file === derivedScan
    || (derivedCache !== undefined && (file === derivedCache.slice(0, -1) || file.startsWith(derivedCache)))
    || (derivedHistory !== undefined && (file === derivedHistory.slice(0, -1) || file.startsWith(derivedHistory)));

  const fields = status.split("\0");
  for (let index = 0; index < fields.length; index += 1) {
    const entry = fields[index];
    if (entry === "") continue;
    const file = entry.slice(3);
    if (!isDerivedOutput(file)) return false;
    if (/^[RC]|^.[RC]/u.test(entry)) {
      index += 1;
      if (fields[index] && !isDerivedOutput(fields[index])) return false;
    }
  }
  return true;
}

/** A moment of the history, as replayed: its shape and its rows. */
export interface ReplayedMoment {
  shape: Shape;
  rows: Rows;
}

/**
 * The scanned files the check at the head does not compare, each with why: those whose source the history did not read
 * at the head, by one of the head summary's own lists (`unwritten` or `unmapped`).
 *
 * @param leftOut - Each file of one list the history did not read at the head, by its path, with why.
 */
export function leftOutAtHead(scanGraph: LiveDocGraph, leftOut: ReadonlyMap<string, string>): Map<string, string> {
  const notCompared = new Map<string, string>();
  for (const file of Object.values(scanGraph.files).sort((a, b) => compare(a.codePath, b.codePath))) {
    const reason = leftOut.get(file.codePath);
    if (reason !== undefined) notCompared.set(file.codePath, reason);
  }
  return notCompared;
}

/**
 * Where a replayed moment differs from a graph read from `<root>/scan.fpk`, in words.
 *
 * @param textOf - The text the replayed rows name by an id.
 * @param notCompared - The files left out of the comparison ({@link leftOutAtHead}), with every link to or from them.
 */
export function headDifferences(
  replayed: ReplayedMoment,
  scanGraph: LiveDocGraph,
  textOf: (id: number) => string,
  notCompared: ReadonlySet<string> = new Set(),
  bundleExclude: readonly string[] = []
): string[] {
  const bundleExcludedDocs = new Set<string>();
  if (bundleExclude.length > 0) {
    for (const file of Object.values(scanGraph.files)) {
      if (isDocumentArchetype(file) && excluded(file.codePath, bundleExclude)) {
        bundleExcludedDocs.add(file.codePath);
      }
    }
  }
  const skipped = new Set([...notCompared, ...bundleExcludedDocs]);
  const differences: string[] = [];
  const paths = new Set([...Object.keys(scanGraph.files), ...replayed.rows.keys()].filter((file) => !skipped.has(file)));
  for (const path of [...paths].sort(compare)) {
    const file = fileAt(scanGraph.files, path);
    const rows = replayed.rows.get(path);
    if (file === undefined) {
      differences.push(`${path} is in the history's last step and not in the current scan`);
      continue;
    }
    if (rows === undefined) {
      differences.push(`${path} is in the current scan and is not in the history's last step`);
      continue;
    }
    const expected = wordsOfFile(file, scanGraph, bundleExcludedDocs, bundleExclude);
    const actual = wordsOfRows(path, rows, replayed.shape, textOf);
    for (const field of Object.keys(expected) as Array<keyof FileWords>) {
      if (expected[field] !== actual[field]) {
        differences.push(`the ${field} of ${path} differ: scan ${expected[field]}, replayed ${actual[field]}`);
      }
    }
  }
  const compared = (link: RowLink): boolean => !skipped.has(link.from) && !skipped.has(link.to);
  differences.push(...linkDifferences(linksOfGraph(scanGraph).filter(compared), linksOf(replayed.rows).filter(compared)));
  return differences;
}

/** What is compared of a file, each field written out as JSON. */
interface FileWords {
  archetype: string;
  fileBytes: string;
  entries: string;
  symbols: string;
  dependencies: string;
  reExports: string;
  citedBy: string;
  authored: string;
}

/** Each symbol: its heading, anchor, kind, flags, the types its signature names, and its description's sections. */
type SymbolWords = [name: string, slug: string, kind: string, flags: string[], references: ReferenceWords[], sections: Array<{ title: string; body: string[] }>];
/** One type a signature names: its role, its parameter, its name, and whether it is an array or a promise of it. */
type ReferenceWords = [role: string, parameter: string, type: string, array: boolean, promise: boolean];

// A file's reference lines by the role each of their types plays.
const ROLE = { Returns: "returns", Parameters: "parameter", Extends: "extends", Implements: "implements", Constraints: "constraint" } as const;

/** A scanned file's fields, read directly from `GraphFile`. */
function wordsOfFile(
  file: GraphFile,
  graph: LiveDocGraph,
  bundleExcludedDocs: ReadonlySet<string>,
  bundleExclude: readonly string[]
): FileWords {
  const symbols = file.symbols.map((symbol): SymbolWords => {
    const references: ReferenceWords[] = [];
    for (const line of symbol.references) {
      if (line.role === "Parameters") {
        for (const parameter of line.parameters) {
          for (const type of parameter.types) references.push([ROLE.Parameters, parameter.name, type.name, type.array === true, type.promise === true]);
        }
      } else {
        for (const type of line.types) references.push([ROLE[line.role], "", type.name, type.array === true, type.promise === true]);
      }
    }
    return [symbol.name, symbol.slug ?? "", symbol.kind, [...symbol.flags], references, symbol.sections.map((section) => ({ title: section.title, body: [...section.body] }))];
  });
  const dependencies = file.dependencies
    .filter((line) => !(bundleExcludedDocs.size > 0 && line.to !== undefined && bundleExcludedDocs.has(line.to)))
    .map((line) => [
      line.label,
      line.from ?? "",
      line.qualifiers.includes("re-export") ? "re-export" : "import",
      line.qualifiers.includes("type-only"),
      line.qualifiers.find((qualifier) => qualifier === "contract" || qualifier === "configuration") ?? "",
      line.symbols ?? []
    ]);
  const reExports = (file.reExports ?? []).map((entry) => {
    const origin = entry.from?.to;
    return [entry.name, entry.slug ?? "", origin && fileAt(graph.files, origin) ? origin : "", entry.from?.label ?? "", [...entry.flags]];
  });
  const isPlaceholderAuthored = file.authored === DEFAULT_AUTHORED_BLOCK || file.authored === UNSUPPORTED_AUTHORED_BLOCK;
  return {
    archetype: JSON.stringify(file.archetype ?? ""),
    fileBytes: JSON.stringify(file.fileBytes ?? null),
    entries: JSON.stringify(file.entries.map((entry) => [entry.reason, entry.symbol?.name ?? "", entry.command ?? "", entry.declarer ?? ""])),
    symbols: JSON.stringify(symbols),
    dependencies: JSON.stringify(dependencies),
    reExports: JSON.stringify(reExports),
    citedBy: JSON.stringify(
      (file.citedBy ?? []).filter((docPath) => bundleExclude.length === 0 || !excluded(docPath, bundleExclude))
    ),
    authored: isPlaceholderAuthored ? "none" : JSON.stringify(file.authored)
  };
}

/** The same fields of a file's replayed rows, each text read by its id. */
function wordsOfRows(path: string, rows: FileRows, shape: Shape, textOf: (id: number) => string): FileWords {
  const symbols = rows.symbols.map((symbol): SymbolWords => [
    symbol.name,
    symbol.slug,
    symbol.kind,
    [...symbol.flags],
    symbol.references.map((reference): ReferenceWords => [reference.role, reference.parameter ?? "", reference.type, reference.array === true, reference.promise === true]),
    symbol.text === undefined ? [] : (JSON.parse(textOf(symbol.text)) as Array<{ title: string; body: string[] }>)
  ]);
  return {
    archetype: JSON.stringify(shape.files.get(path)?.archetype ?? ""),
    fileBytes: JSON.stringify(shape.files.get(path)?.fileBytes ?? null),
    entries: JSON.stringify(rows.entries.map((entry) => [entry.reason, entry.symbol ?? "", entry.command ?? "", entry.declarer ?? ""])),
    symbols: JSON.stringify(symbols),
    dependencies: JSON.stringify(rows.dependencies.map((line) => [line.label, line.from ?? "", line.kind, line.typeOnly === true, line.basis ?? "", line.symbols ?? []])),
    reExports: JSON.stringify(rows.reExports.map((entry) => [entry.name, entry.slug ?? "", entry.from ?? "", entry.fromLabel ?? "", [...(entry.flags ?? [])]])),
    citedBy: JSON.stringify(rows.citedBy),
    authored: typeof rows.authored === "number" ? JSON.stringify(textOf(rows.authored)) : rows.authored
  };
}

/** Every link between two different files of a graph, read from its resolved edges, counted by ends and kind. */
function linksOfGraph(graph: LiveDocGraph): RowLink[] {
  const counted = new Map<string, RowLink>();
  for (const file of Object.values(graph.files)) {
    for (const edge of file.edges) {
      if (edge.to === undefined || edge.to === file.codePath) continue;
      const link: RowLink = { from: file.codePath, ...(edge.from !== undefined ? { fromSymbol: edge.from } : {}), to: edge.to, ...(edge.toSymbol !== undefined ? { toSymbol: edge.toSymbol } : {}), kind: edge.kind, count: 0 };
      const key = [link.from, link.fromSymbol ?? "", link.to, link.toSymbol ?? "", link.kind].join("\0");
      const existing = counted.get(key) ?? link;
      existing.count += 1;
      counted.set(key, existing);
    }
  }
  return [...counted.values()].sort(compareLinks);
}

function linkDifferences(expected: readonly RowLink[], actual: readonly RowLink[]): string[] {
  const words = (link: RowLink): string => `${link.from}${link.fromSymbol ? `#${link.fromSymbol}` : ""} -${link.kind}-> ${link.to}${link.toSymbol ? `#${link.toSymbol}` : ""} x${link.count}`;
  const want = new Set(expected.map(words));
  const have = new Set(actual.map(words));
  return [...[...want].filter((link) => !have.has(link)).map((link) => `the link ${link} is missing`), ...[...have].filter((link) => !want.has(link)).map((link) => `the link ${link} was not expected`)];
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
