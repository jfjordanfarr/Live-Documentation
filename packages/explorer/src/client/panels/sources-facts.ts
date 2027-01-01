/**
 * What the Knowledge Sources panel says about a bundle, computed from the
 * graph index: the bundle's shape, the files most used and most using,
 * the entry points and what a walk from them reaches, the disconnected groups
 * the files fall into, and the public symbols that nothing references or only
 * tests reference. The entries and the walk are the engine's, the same the CLI
 * prints for `inspect --reachable`; the groups are the engine's, the same the
 * CLI prints for `inspect --groups` (2026-11-02); the symbol classes are the
 * ones the dead code sweep of 2026-10-08 found
 * computable from the docs. What the docs cannot see (a use within a symbol's
 * own file) is said in the panel, not guessed here. The one number not
 * computed here is the references between files: the caller hands in the
 * bundle's stats' total, the number the sidebar prints, so that the two places
 * give one number (2026-10-30).
 *
 * Pure-function module: no DOM. The renderer draws what this returns.
 *
 * @module sources-facts
 */

import { DOCUMENT_ARCHETYPE, hasReader, isUnsupported } from "@live-documentation/engine/config/liveDocumentationConfig";
import { entryWords, lineSpansWords, type LineSpan } from "@live-documentation/engine/live-docs/document";
import { fileAt, type GraphFile, type LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { connectionsToLeftOut } from "@live-documentation/engine/live-docs/leftOutPaths";
import { missingFilesIn } from "@live-documentation/engine/live-docs/missingFiles";
import { fileGroups, reachability, type FileGroups } from "@live-documentation/engine/live-docs/pathfind";
import { leftUnlinkedByReason, stopsOf, type LeftUnlinkedReason, type StopsReport } from "@live-documentation/engine/live-docs/stops";
import type { StoredEntry } from "@live-documentation/stored-form";

/** A name and how many of something it has. */
export interface Count {
  name: string;
  count: number;
}

/** The bundle's shape: where its scan lives, how many files by kind, directory and extension, and when they were generated. */
export interface BundleShape {
  root: string;
  files: number;
  /** Documented references between two files of the scan: the bundle's stats' total, which the sidebar prints too. */
  references: number;
  byArchetype: Count[];
  /** Files by their first path segment; files at the scan root count under "" . */
  byDirectory: Count[];
  /** Files by extension, with the dot; a file without one counts under "". */
  byExtension: Count[];
  /** The earliest and latest `generatedAt` among the docs, when any carries one. */
  generatedFrom?: string;
  generatedTo?: string;
  /**
   * The connections of the files that lead to files the scan left out, counted and never named, and the files that
   * have any (the owner, 2026-12-03; `leftOutPaths.ts`).
   */
  leftOut: { connections: number; files: number };
}

/** A file and the files that reference it. */
export interface FileUse {
  path: string;
  archetype: string;
  /** Files with a resolved edge to this one. */
  users: number;
  /** Distinct public symbols of this file that those edges name. */
  symbolsUsed: number;
  /** Public symbols this file offers. */
  symbols: number;
}

/** A file and the files it references. */
export interface FileUsing {
  path: string;
  archetype: string;
  uses: number;
}

/** A file named in a class of the walk, with its archetype for grouping. */
export interface FileByArchetype {
  path: string;
  archetype: string;
}

/** A file the walk starts from: an entry point of the docs, or a file the person asked about. */
export interface StartFile extends FileByArchetype {
  /** Why it is an entry, in words: the Entry lines', and `test` for a test, which a runner starts. */
  reasons: string[];
  /** The Entry lines themselves. */
  entries: StoredEntry[];
  test: boolean;
  /** The sample root the file lies under, when it is a sample program's rather than the scanned system's. */
  sample?: string;
}

/** What a walk along dependencies reaches from the entry points, or from the files asked about. */
export interface Reach {
  /** `entries` when the starts are the docs' entry points; `asked` when the person chose them. */
  from: "entries" | "asked";
  starts: StartFile[];
  /** Every file a path from a start reaches, nearest first; the starts are not among them. */
  reached: { path: string; hops: number }[];
  /** The files no path from a start reaches, in path order, but for those no reader read and those partly read. */
  unreachable: FileByArchetype[];
  /** The files no path from a start reaches that no reader read, their archetype `unsupported`, in path order: neither reached nor unreachable. */
  unsupported: FileByArchetype[];
  /**
   * The files no path from a start reaches whose reader could not read some of their lines, in path order, each with
   * those lines in words (`3-40, 52`), as `inspect --reachable` lists them: what those lines declare or use is unknown,
   * so they are neither reached nor unreachable (since 2026-12-04).
   */
  partlyRead: Array<FileByArchetype & { lines: string }>;
  /**
   * The files no path from a start reaches whose reader read none of their lines, in path order, each with those lines
   * in words, as `inspect --reachable` lists them: apart from the partly read and from the unsupported (2026-12-04).
   */
  notRead: Array<FileByArchetype & { lines: string }>;
  /** The files only a path from a test reaches, in path order; empty when the starts were asked for. */
  testsOnly: FileByArchetype[];
}

/** A file's public symbols in one class. */
export interface SymbolsOfFile {
  path: string;
  archetype: string;
  symbols: { name: string; slug: string; kind: string }[];
}

/** Everything the panel shows that the graph alone can say. */
export interface SourcesFacts {
  shape: BundleShape;
  mostUsed: FileUse[];
  mostUsing: FileUsing[];
  /** The entry points and what they reach, or what the files asked about reach. */
  reach: Reach;
  /** The disconnected groups of the files over their dependencies, either way, and the files joined to none; never walked from a chosen start. */
  groups: FileGroups;
  /** Public symbols of non-test files that no edge from another file names, by file. A symbol its own file uses is among them: the docs carry no local uses. */
  symbolsUnreferenced: SymbolsOfFile[];
  /** Public symbols of non-test files named only by edges from test files, by file. */
  symbolsTestsOnly: SymbolsOfFile[];
  /**
   * What the files' docs say their readers left unlinked, by reason, the reason holding the most names first, each with
   * its files and their names: the engine's count, the same `inspect --reachable` prints (2026-12-04). Of the whole scan;
   * the "Reachable from" choice does not change it.
   */
  leftUnlinked: LeftUnlinkedReason[];
  /** The files that are named and not there, and what names each. Each of them is among the reading stops too. */
  missing: ReturnType<typeof missingFilesIn>;
  /** Unified eight-reason reading-stop inventory computed by `stopsOf(graph)` (exact parity with `inspect --stops`). */
  stops: StopsReport;
}

/** What the facts are computed for. */
export interface SourcesFactsOptions {
  /**
   * The documented references between two files of the scan, as the bundle's stats count them
   * (`documentedReferences` in `shared/graph.ts`): read, not counted again here, so that the panel and the sidebar
   * cannot give two numbers (2026-10-30).
   */
  references: number;
  /** The files to walk from in place of the entry points: the person's choice. */
  from?: readonly string[];
  /** The configuration's sample roots, so that a sample program's entries are told from the system's. */
  sampleRoots?: readonly string[];
  /** Caps the most-used and most-using lists. */
  limit?: number;
}

const byCountThenName = (a: Count, b: Count): number => b.count - a.count || a.name.localeCompare(b.name);

function counts(files: GraphFile[], keyOf: (file: GraphFile) => string): Count[] {
  const map = new Map<string, number>();
  for (const file of files) {
    const key = keyOf(file);
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return [...map.entries()].map(([name, count]) => ({ name, count })).sort(byCountThenName);
}

const archetypeOf = (file: GraphFile | undefined): string => file?.archetype ?? "implementation";
const directoryOf = (file: GraphFile): string => (file.codePath.includes("/") ? file.codePath.slice(0, file.codePath.indexOf("/")) : "");
const extensionOf = (file: GraphFile): string => {
  const base = file.codePath.slice(file.codePath.lastIndexOf("/") + 1);
  const dot = base.lastIndexOf(".");
  return dot > 0 ? base.slice(dot).toLowerCase() : "";
};

/**
 * The facts of a graph. The most-used and most-using lists are capped; the
 * other lists are whole, since a cut list hides exactly what a person came to
 * see.
 */
export function sourcesFacts(graph: LiveDocGraph, options: SourcesFactsOptions): SourcesFacts {
  const limit = options.limit ?? 8;
  const files = Object.values(graph.files).sort((a, b) => a.codePath.localeCompare(b.codePath));

  // Which symbols of each file are named by edges from other files, and whether every such edge comes from a test.
  // Skip `document` sources so a README linking to a test-only symbol does not mark it used by production code.
  const namedBy = new Map<string, Map<string, { fromTests: boolean }>>();
  for (const file of files) {
    if (archetypeOf(file) === DOCUMENT_ARCHETYPE) continue;
    for (const edge of file.edges) {
      if (!edge.to || edge.to === file.codePath || !(edge.to in graph.files) || !edge.toSymbol) continue;
      let symbols = namedBy.get(edge.to);
      if (!symbols) {
        symbols = new Map();
        namedBy.set(edge.to, symbols);
      }
      const entry = symbols.get(edge.toSymbol);
      const fromTest = archetypeOf(file) === "test";
      if (!entry) symbols.set(edge.toSymbol, { fromTests: fromTest });
      else entry.fromTests = entry.fromTests && fromTest;
    }
  }

  const generated = files.map(file => file.generatedAt).filter((value): value is string => typeof value === "string").sort();
  const leftOutByFile = files.map(file => connectionsToLeftOut(file.dependencies)).filter(count => count > 0);
  const shape: BundleShape = {
    root: graph.root,
    files: files.length,
    references: options.references,
    byArchetype: counts(files, archetypeOf),
    byDirectory: counts(files, directoryOf),
    byExtension: counts(files, extensionOf),
    ...(generated.length ? { generatedFrom: generated[0], generatedTo: generated[generated.length - 1] } : {}),
    leftOut: { connections: leftOutByFile.reduce((sum, count) => sum + count, 0), files: leftOutByFile.length }
  };

  const used: FileUse[] = files
    .filter(file => file.inbound.length > 0)
    .map(file => ({ path: file.codePath, archetype: archetypeOf(file), users: file.inbound.length, symbolsUsed: namedBy.get(file.codePath)?.size ?? 0, symbols: file.symbols.length }))
    .sort((a, b) => b.users - a.users || a.path.localeCompare(b.path));
  const using: FileUsing[] = files
    .filter(file => file.outbound.length > 0)
    .map(file => ({ path: file.codePath, archetype: archetypeOf(file), uses: file.outbound.length }))
    .sort((a, b) => b.uses - a.uses || a.path.localeCompare(b.path));

  const symbolsUnreferenced: SymbolsOfFile[] = [];
  const symbolsTestsOnly: SymbolsOfFile[] = [];
  for (const file of files) {
    const archetype = archetypeOf(file);
    if (archetype === "test" || archetype === DOCUMENT_ARCHETYPE || file.symbols.length === 0) continue;
    const named = namedBy.get(file.codePath);
    const unnamed = file.symbols.filter(symbol => !symbol.slug || !named?.has(symbol.slug));
    const onlyTests = file.symbols.filter(symbol => symbol.slug && named?.get(symbol.slug)?.fromTests);
    const describe = (symbols: typeof file.symbols): SymbolsOfFile => ({ path: file.codePath, archetype, symbols: symbols.map(symbol => ({ name: symbol.name, slug: symbol.slug ?? "", kind: symbol.kind })) });
    if (unnamed.length) symbolsUnreferenced.push(describe(unnamed));
    if (onlyTests.length) symbolsTestsOnly.push(describe(onlyTests));
  }

  return {
    shape,
    mostUsed: used.slice(0, limit),
    mostUsing: using.slice(0, limit),
    reach: reachOf(graph, options.from, options.sampleRoots ?? []),
    groups: fileGroups(graph),
    symbolsUnreferenced,
    symbolsTestsOnly,
    leftUnlinked: leftUnlinkedByReason(files),
    missing: missingFilesIn(files),
    stops: stopsOf(graph)
  };
}

/** The sample root a path lies under, when any. */
function sampleOf(path: string, sampleRoots: readonly string[]): string | undefined {
  return sampleRoots.find(root => root === "." || path === root || path.startsWith(`${root}/`));
}

/** The engine's walk from the entry points, or from the files asked about, with each file's archetype for grouping. */
function reachOf(graph: LiveDocGraph, from: readonly string[] | undefined, sampleRoots: readonly string[]): Reach {
  const result = reachability(graph, from);
  const classed = (path: string): FileByArchetype => ({ path, archetype: archetypeOf(fileAt(graph.files, path)) });
  return {
    from: result.from,
    starts: result.starts.map(start => {
      const sample = sampleOf(start.codePath, sampleRoots);
      return {
        ...classed(start.codePath),
        reasons: [...start.entries.map(entryWords), ...(start.test ? ["test"] : [])],
        entries: start.entries,
        test: start.test,
        ...(sample !== undefined ? { sample } : {})
      };
    }),
    reached: result.reached.map(file => ({ path: file.codePath, hops: file.hops })),
    unreachable: result.unreachable.map(classed),
    unsupported: result.unsupported.map(classed),
    partlyRead: result.partlyRead.map(path => ({ ...classed(path), lines: lineSpansWords(fileAt(graph.files, path)?.unreadLines ?? []) })),
    notRead: result.notRead.map(path => ({ ...classed(path), lines: lineSpansWords(fileAt(graph.files, path)?.unreadLines ?? []) })),
    testsOnly: result.testsOnly.map(classed)
  };
}

/*
 * The words for a file no reader read, each in one place. The owner's word is "unsupported" (2026-12-03, Turn 14:
 * "Yes! That helps so much!"), chosen because "not read" was taken for "left out" three times that day: a file left out
 * is another kind altogether, never named and never on the map, where an unsupported file is on the map by name. Since
 * 2026-12-04 the doc carries the fact as the file's archetype, `unsupported`, and every surface reads it there
 * ({@link unsupportedReason}); the code's names say "unsupported" for it, and "unread" only for a file's unread lines.
 * The scanning page's leave-out screen (`KEPT_WORDS` in `scanner-ui.ts`) counts and explains with the same two.
 */

/** The word for the kind: the search row's badge, the 2D legend's hollow mark, and Knowledge Sources' heading. */
export const UNSUPPORTED = "Unsupported";

/**
 * Knowledge Sources' headings for the files whose reader could not read some of their lines, and for those whose reader
 * read none, beside "Unsupported": the engine's, which `inspect --reachable` and the generator's last lines say too.
 */
export { NOT_READ, PARTLY_READ } from "@live-documentation/engine/live-docs/document";

/**
 * Knowledge Sources' heading for what the docs say their files' readers left unlinked, beside "Partly read", and the
 * doc's own heading for it (`Left Unlinked`) in a sentence's case: each reason under it in the run's own words.
 */
export const LEFT_UNLINKED_TITLE = "Left unlinked";

/** The reader panel's label beside a file's unread lines, the doc's own words for them (`- Unread Lines:`). */
export const UNREAD_LINES_LABEL = "Unread lines:";

/** The card's word, where a read file's card says what it offers. */
export const NOT_SUPPORTED_YET = "Not supported yet";

/** The count's words: at the scan root's place for its undrawn unsupported files and in the picker it opens. */
export const UNSUPPORTED_COUNT = (count: number): string => `${count.toLocaleString()} unsupported`;

/**
 * The sentence under the pointer and for assistive technology, for a person who never saw the scan (a colleague handed
 * a saved copy): which kind no reader reads yet, by its extension, or by its name for a file without one. It names the
 * tool, to the owner's taste (2026-12-03, by root): the fault is the tool's, not the file's.
 */
export const UNSUPPORTED_SENTENCE = (kind: string): string => `Live Documentation cannot read ${kind} yet.`;

/**
 * The Display switch that draws or takes away, in the 2D map, the unsupported files no pin holds and no link joins;
 * taken away, they are counted in their folder's cells.
 */
export const SHOW_UNSUPPORTED_FILES = "Show Unsupported Files";

/** The suffix `unreadLinesWords` appends when a reader read none of a file. */
const WHOLE_FILE_SUFFIX = " (the whole file)";

/** Normalized unread-line summary shared by 2D cards, Search tooltips, and the Detail Panel. */
interface UnreadSummary {
  spansText: string;
  singleLine: boolean;
  whole: boolean;
}

/** Normalizes either a preformatted `ExplorerNodePayload.unreadLines` string or structured `LineSpan[]` + `unreadWhole`. */
function parseUnreadSummary(unreadLines: string | readonly LineSpan[] | undefined, unreadWhole?: boolean): UnreadSummary | null {
  if (!unreadLines) return null;
  if (typeof unreadLines === "string") {
    const trimmed = unreadLines.trim();
    if (!trimmed) return null;
    const hasWholeSuffix = trimmed.endsWith(WHOLE_FILE_SUFFIX);
    const whole = unreadWhole === true || hasWholeSuffix;
    const spansText = hasWholeSuffix ? trimmed.slice(0, -WHOLE_FILE_SUFFIX.length).trim() : trimmed;
    if (!spansText) return null;
    return { spansText, singleLine: /^[1-9]\d*$/u.test(spansText), whole };
  }
  if (unreadLines.length === 0) return null;
  return {
    spansText: lineSpansWords(unreadLines),
    singleLine: unreadLines.length === 1 && unreadLines[0].from === unreadLines[0].to,
    whole: unreadWhole === true
  };
}

/** So many places a card names; the panel names them all. */
const PLACES_SHOWN = 3;
/**
 * What a 2D card says of a file its reader could not read all of: `"Not read · line 12"`, `"Not read · lines 1-3 (the whole
 * file)"`, `"Not read · lines 4, 9-11, 30 and 5 more"`; null when read whole. Until January 1, 2027 it said "Parse error" and every
 * place, which in a large C file ran over the rows below; and the error is the reader's, not the file's.
 */
export function parseErrorCardLabel(unreadLines: string | readonly LineSpan[] | undefined, unreadWhole?: boolean): string | null {
  const summary = parseUnreadSummary(unreadLines, unreadWhole);
  if (!summary) return null;
  const noun = summary.singleLine ? "line" : "lines";
  const places = summary.spansText.split(", "), shown = places.length > PLACES_SHOWN + 1 ? `${places.slice(0, PLACES_SHOWN).join(", ")} and ${places.length - PLACES_SHOWN} more` : summary.spansText;
  return `Not read · ${noun} ${shown}${summary.whole ? WHOLE_FILE_SUFFIX : ""}`;
}

/**
 * Plain-English parse-error explanation shared by 2D card tooltips/ARIA, Search tooltips/ARIA, and the Detail Panel:
 * distinguishes whole-file parse failures from partly-read files and uses singular/plural `line`/`lines`.
 */
export function parseErrorDetailText(unreadLines: string | readonly LineSpan[] | undefined, unreadWhole?: boolean): string | null {
  const summary = parseUnreadSummary(unreadLines, unreadWhole);
  if (!summary) return null;
  const noun = summary.singleLine ? "line" : "lines";
  return summary.whole
    ? `Live Documentation could not read ${noun} ${summary.spansText}${WHOLE_FILE_SUFFIX}.`
    : `Live Documentation could not read ${noun} ${summary.spansText}: names and connections there may be missing.`;
}

/**
 * Whether a reader read a file whole, and when it did not, why, in words: null for a file read whole (or an image,
 * font or recording, which hold nothing for one); a parse-error explanation when the doc carries `unreadLines`;
 * otherwise the kind no reader reads yet: `"Live Documentation cannot read .yml files yet."` or
 * `"Live Documentation cannot read this kind of .xsd file yet."`. The one answer for every surface that asks
 * (the card, hidden-cell pickers, Search and Detail Panel), taken from the file's doc (`archetype: "unsupported"`
 * via {@link isUnsupported}, plus `unreadLines` when present), never guessed from its path alone.
 */
export function unsupportedReason(
  file: {
    readonly codePath: string;
    readonly archetype?: string;
    readonly unreadLines?: string | readonly LineSpan[];
    readonly unreadWhole?: boolean;
  } | undefined
): string | null {
  if (!file || !isUnsupported(file)) return null;
  const parseError = parseErrorDetailText(file.unreadLines, file.unreadWhole);
  if (parseError !== null) return parseError;
  const name = file.codePath.slice(file.codePath.lastIndexOf("/") + 1);
  const dot = name.lastIndexOf(".");
  const extension = dot > 0 ? name.slice(dot).toLowerCase() : "";
  const kind = extension === "" ? `files named ${name}` : hasReader(file.codePath) ? `this kind of ${extension} file` : `${extension} files`;
  return UNSUPPORTED_SENTENCE(kind);
}

/**
 * The words for a count of connections to files the scan left out, which the file's reader and Knowledge Sources say
 * alike: the number, never a name ("we could state that connections on included files might go to excluded files",
 * the owner, 2026-12-03).
 */
export function leftOutWords(connections: number): string {
  return connections === 1 ? "1 connection to a file left out" : `${connections.toLocaleString()} connections to files left out`;
}

/**
 * The words for one entry of a scan's own record of what it left out (`ScanHead.leftOut`), with the row it stands in:
 * by whom, and a count of files, or of folders left out whole whose insides were never listed. Counts only, never a
 * name (the owner, 2026-12-03: "We could include the _number_ of excluded files"). The scanning page writes the
 * reasons: "leave-out list", "version control", "own output", each optionally followed by ", folders not looked inside".
 * Every scan writes "lock files" where it met any, whatever else decided (`lockFilesRecord`).
 */
export function scanLeftOutWords(entry: { reason: string; count: number }): { row: string; label: string; value: string } {
  const unlisted = entry.reason.endsWith(", folders not looked inside");
  const reason = unlisted ? entry.reason.slice(0, -", folders not looked inside".length) : entry.reason;
  const by = reason === "leave-out list" ? { row: "left-out-by-list", label: "Left out by the list" }
    : reason === "git ignore" ? { row: "left-out-git-ignore", label: "Left out by Git ignore rules" }
      : reason === "configuration exclude" ? { row: "left-out-config-exclude", label: "Left out by configuration exclude" }
        : reason === "lock files" ? { row: "left-out-lock-files", label: "Left out: lock files" }
          : reason === "version control" ? { row: "left-out-version-control", label: "Left out: version control's own folder" }
            : reason === "own output" ? { row: "left-out-own-output", label: "Left out: Live Documentation's own output" }
              : { row: "left-out-other", label: `Left out: ${reason}` };
  const n = entry.count.toLocaleString();
  return unlisted
    ? { row: `${by.row}-folders`, label: by.label, value: entry.count === 1 ? "1 folder left out whole, not looked inside" : `${n} folders left out whole, not looked inside` }
    : { row: by.row, label: by.label, value: entry.count === 1 ? "1 file left out" : `${n} files left out` };
}

/**
 * Formats a list of `ScanHead.leftOut` entries for Knowledge Center display, appending `(files)` or `(folders)`
 * whenever multiple entries share the same base label (such as paired Git ignore file and folder rows).
 */
export function scanLeftOutRows(entries: ReadonlyArray<{ reason: string; count: number }>): Array<{ row: string; label: string; value: string }> {
  const formatted = entries.map((entry) => ({
    unlisted: entry.reason.endsWith(", folders not looked inside"),
    ...scanLeftOutWords(entry)
  }));
  const counts = new Map<string, number>();
  for (const item of formatted) {
    counts.set(item.label, (counts.get(item.label) ?? 0) + 1);
  }
  return formatted.map(({ unlisted, row, label, value }) => ({
    row,
    label: (counts.get(label) ?? 0) > 1 ? `${label} (${unlisted ? "folders" : "files"})` : label,
    value
  }));
}

/** How many symbols a list of files' classes holds in all. */
export const symbolCount = (classes: readonly SymbolsOfFile[]): number => classes.reduce((sum, entry) => sum + entry.symbols.length, 0);
