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
import { filesAgainstLastCommit } from "@live-documentation/engine/live-docs/gitUtils";
import { fileAt, type GraphFile, type LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { readWorkspaceScan } from "@live-documentation/engine/live-docs/graphFiles";
import { HISTORY_GIT_ENVIRONMENT } from "@live-documentation/engine/live-docs/history/git";
import { compareLinks, linksOf, type FileRows, type RowLink, type Rows } from "@live-documentation/engine/live-docs/history/rows";
import type { Shape } from "@live-documentation/engine/live-docs/history/shape";
import { excluded } from "@live-documentation/engine/live-docs/relatedDocs";
import { throwIfMachineFailure } from "@live-documentation/engine/tooling/sourceText";
import type { NestedRepository, ScanHead } from "@live-documentation/stored-form";

/**
 * Reads the workspace's `<root>/scan.fpk` afresh (graph and head), or returns `undefined` when no scan file exists
 * there. Any read or decode error propagates so corrupt or outdated scans fail loudly.
 */
export async function workspaceScan(
  workspaceRoot: string,
  config: Pick<LiveDocumentationConfig, "root">
): Promise<{ graph: LiveDocGraph; head: ScanHead } | undefined> {
  const fpkPath = storedFormPath(workspaceRoot, config);
  try {
    await fs.access(fpkPath);
  } catch (error) {
    throwIfMachineFailure(error);
    return undefined;
  }
  const { graph, head } = await readWorkspaceScan({ workspaceRoot, config });
  return { graph, head };
}

/**
 * Reads the workspace's `<root>/scan.fpk` afresh via `readWorkspaceScan`, or returns `undefined` when no scan file
 * exists there. Any read or decode error propagates so corrupt or outdated scans fail loudly.
 */
export async function workspaceScanGraph(
  workspaceRoot: string,
  config: Pick<LiveDocumentationConfig, "root">
): Promise<LiveDocGraph | undefined> {
  return (await workspaceScan(workspaceRoot, config))?.graph;
}

/** How the workspace's files stand against the commit the history ends at, outside Live Documentation's own outputs. */
export interface WorkingTreeAtHead {
  /** No file is known to differ from the commit: none changed, none new, none gone. */
  clean: boolean;
  /** Files whose bytes differ and that git stores in another form than their bytes, each with why it was not compared. */
  notCompared: Map<string, string>;
}

/**
 * How the workspace's working tree stands against `HEAD`, outside Live Documentation's own derived outputs
 * (`<root>/scan.fpk`, `<root>/cache/`, `<root>/history/`), found by reading its files: git is asked what the commit
 * holds and reads none of them (`filesAgainstLastCommit`). Until 2026-12-16 this asked `git status`, which has git
 * compare the folder's files and so can start a program the folder names.
 *
 * A file git stores through a filter (as Git LFS stores a pointer), in another encoding, or with an `$Id$` line
 * rewritten cannot be compared without running what the folder names. Such a file whose bytes differ from the stored
 * ones is listed as not compared, with why, apart from the files known to differ.
 *
 * `workspaceRoot` is the repository's top level, as the history command requires of the folder it is given.
 */
export async function workingTreeAtHead(
  workspaceRoot: string,
  config: Pick<LiveDocumentationConfig, "root">
): Promise<WorkingTreeAtHead> {
  const against = await filesAgainstLastCommit(workspaceRoot, { env: HISTORY_GIT_ENVIRONMENT });
  const docsRoot = docsRootWithin(workspaceRoot, config);
  const derivedScan = docsRoot !== undefined ? `${docsRoot}/scan.fpk` : undefined;
  const derivedCache = docsRoot !== undefined ? `${docsRoot}/cache/` : undefined;
  const derivedHistory = docsRoot !== undefined ? `${docsRoot}/history/` : undefined;
  const isDerivedOutput = (file: string): boolean =>
    file === derivedScan
    || (derivedCache !== undefined && (file === derivedCache.slice(0, -1) || file.startsWith(derivedCache)))
    || (derivedHistory !== undefined && (file === derivedHistory.slice(0, -1) || file.startsWith(derivedHistory)));
  return {
    clean: [...against.changed].every(isDerivedOutput),
    notCompared: new Map([...against.notCompared].filter(([file]) => !isDerivedOutput(file)))
  };
}

/**
 * True when every file of the workspace's working tree is known to stand as `HEAD` holds it, outside Live
 * Documentation's own derived outputs ({@link workingTreeAtHead}): none changed, none new, none gone, and none that
 * could not be compared. The check at the head holds a scan of the working files to the history of the commit, so a
 * file that may differ from the commit is one the check cannot answer for.
 */
export async function workingTreeCleanAtHead(
  workspaceRoot: string,
  config: Pick<LiveDocumentationConfig, "root">
): Promise<boolean> {
  const tree = await workingTreeAtHead(workspaceRoot, config);
  return tree.clean && tree.notCompared.size === 0;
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

/** The scanned files belonging to any nested repository recorded in the scan's head (absent from outer git history). */
export function nestedFilesAtHead(scanGraph: LiveDocGraph, nestedRepositories: readonly NestedRepository[]): Set<string> {
  const files = new Set<string>();
  if (nestedRepositories.length === 0) return files;
  const prefixes = nestedRepositories.map((entry) => entry.path);
  for (const codePath of Object.keys(scanGraph.files)) {
    if (prefixes.some((prefix) => codePath === prefix || codePath.startsWith(`${prefix}/`))) {
      files.add(codePath);
    }
  }
  return files;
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
    const expected = wordsOfFile(file, scanGraph, bundleExcludedDocs, bundleExclude, skipped, replayed.rows);
    const actual = wordsOfRows(path, rows, replayed.shape, textOf);
    for (const field of Object.keys(expected) as Array<keyof FileWords>) {
      if (expected[field] === actual[field]) continue;
      if (field === "dependencies" && dependenciesMatchModuloSkipped(file, rows, bundleExcludedDocs, skipped, replayed.rows)) continue;
      if (field === "reExports" && reExportsMatchModuloSkipped(file, rows, skipped, replayed.rows)) continue;
      differences.push(`the ${field} of ${path} differ: scan ${expected[field]}, replayed ${actual[field]}`);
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
  bundleExclude: readonly string[],
  skipped: ReadonlySet<string>,
  replayedRows: Rows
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
    const keptOrigin = origin !== undefined && fileAt(graph.files, origin) !== undefined && (!skipped.has(origin) || replayedRows.has(origin));
    return [entry.name, entry.slug ?? "", keptOrigin ? origin : "", entry.from?.label ?? "", [...entry.flags]];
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
      (file.citedBy ?? []).filter((docPath) => (bundleExclude.length === 0 || !excluded(docPath, bundleExclude)) && (!skipped.has(docPath) || replayedRows.has(docPath)))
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

function dependencyWord(line: { label: string; from?: string; kind: string; typeOnly: boolean; basis: string; symbols?: readonly string[] }): string {
  return JSON.stringify([line.label, line.from ?? "", line.kind, line.typeOnly, line.basis, line.symbols ?? []]);
}

function dependencyBucket(line: { from?: string; kind: string; typeOnly: boolean; basis: string }): string {
  return JSON.stringify([line.from ?? "", line.kind, line.typeOnly, line.basis]);
}

function isAbsentSkipped(target: string | undefined, skipped: ReadonlySet<string>, replayedRows: Rows): boolean {
  return target !== undefined && skipped.has(target) && !replayedRows.has(target);
}

/**
 * When a scan resolved an import into a skipped file absent from history replay (such as a submodule file), history
 * keeps that import as an unresolved raw specifier whose label (and sort position) differs from the scan's resolved
 * `module.symbol` label. Compare every other resolved dependency strictly in order, require every scan-unresolved
 * dependency to remain in replay, and allow at most as many extra unresolved replay dependencies per
 * `(from, kind, typeOnly, basis)` bucket as the scan resolved into absent skipped files.
 */
function dependenciesMatchModuloSkipped(
  file: GraphFile,
  rows: FileRows,
  bundleExcludedDocs: ReadonlySet<string>,
  skipped: ReadonlySet<string>,
  replayedRows: Rows
): boolean {
  const scanResolved: string[] = [];
  const scanUnresolved = new Map<string, number>();
  const skippedBudget = new Map<string, number>();
  let skippedTotal = 0;
  for (const line of file.dependencies) {
    if (bundleExcludedDocs.size > 0 && line.to !== undefined && bundleExcludedDocs.has(line.to)) continue;
    const shape = {
      label: line.label,
      from: line.from ?? "",
      kind: line.qualifiers.includes("re-export") ? "re-export" : "import",
      typeOnly: line.qualifiers.includes("type-only"),
      basis: line.qualifiers.find((qualifier) => qualifier === "contract" || qualifier === "configuration") ?? "",
      symbols: line.symbols ?? []
    };
    if (isAbsentSkipped(line.to, skipped, replayedRows)) {
      const bucket = dependencyBucket(shape);
      skippedBudget.set(bucket, (skippedBudget.get(bucket) ?? 0) + 1);
      skippedTotal += 1;
    } else if (line.to !== undefined) {
      scanResolved.push(dependencyWord(shape));
    } else {
      const word = dependencyWord(shape);
      scanUnresolved.set(word, (scanUnresolved.get(word) ?? 0) + 1);
    }
  }
  if (skippedTotal === 0) return false;
  const replayedResolved: string[] = [];
  const extraUnresolved: Array<{ bucket: string }> = [];
  for (const line of rows.dependencies) {
    const shape = {
      label: line.label,
      from: line.from ?? "",
      kind: line.kind,
      typeOnly: line.typeOnly === true,
      basis: line.basis ?? "",
      symbols: line.symbols ?? []
    };
    if (line.to !== undefined) {
      replayedResolved.push(dependencyWord(shape));
    } else {
      const word = dependencyWord(shape);
      const remaining = scanUnresolved.get(word) ?? 0;
      if (remaining > 0) {
        if (remaining === 1) scanUnresolved.delete(word);
        else scanUnresolved.set(word, remaining - 1);
      } else {
        extraUnresolved.push({ bucket: dependencyBucket(shape) });
      }
    }
  }
  if (scanUnresolved.size > 0) return false;
  if (scanResolved.length !== replayedResolved.length) return false;
  for (let i = 0; i < scanResolved.length; i += 1) {
    if (scanResolved[i] !== replayedResolved[i]) return false;
  }
  for (const extra of extraUnresolved) {
    const budget = skippedBudget.get(extra.bucket) ?? 0;
    if (budget === 0) return false;
    skippedBudget.set(extra.bucket, budget - 1);
  }
  return true;
}

/**
 * Matches re-exports when a scan resolved an entry's origin into an absent skipped file so its `from.label` differs
 * from history's unresolved `fromLabel`, while still requiring `name`, `slug`, `flags`, and every other re-export's
 * origin and label to match exactly.
 */
function reExportsMatchModuloSkipped(
  file: GraphFile,
  rows: FileRows,
  skipped: ReadonlySet<string>,
  replayedRows: Rows
): boolean {
  const scanEntries = file.reExports ?? [];
  if (scanEntries.length !== rows.reExports.length) return false;
  let sawSkipped = false;
  for (let i = 0; i < scanEntries.length; i += 1) {
    const scan = scanEntries[i];
    const replayed = rows.reExports[i];
    if (scan.name !== replayed.name || (scan.slug ?? "") !== replayed.slug || JSON.stringify([...scan.flags]) !== JSON.stringify([...(replayed.flags ?? [])])) {
      return false;
    }
    if (isAbsentSkipped(scan.from?.to, skipped, replayedRows)) {
      if (replayed.from !== undefined) return false;
      sawSkipped = true;
    } else if ((scan.from?.to ?? "") !== (replayed.from ?? "") || (scan.from?.label ?? "") !== (replayed.fromLabel ?? "")) {
      return false;
    }
  }
  return sawSkipped;
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
