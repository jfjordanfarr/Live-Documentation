/**
 * The one search of the Explorer: directories, files and symbols found by a few typed words, grouped the way the
 * declared structure reads, directory, then file, then symbol. Pure: the bar renders what this returns.
 */

import type { ExplorerNodePayload, ExplorerSymbolBinding } from "../../shared/types";
import type { Reach } from "../pathfind";

/** The three kinds of thing a search can find, each of which a pin can hold. */
export type SearchHit =
  | { kind: "directory"; directory: string }
  | { kind: "file"; node: ExplorerNodePayload }
  | { kind: "symbol"; node: ExplorerNodePayload; symbol: string };

/** One file in a group: the file, and the symbols of it the words matched, capped unless the file is expanded. */
export interface SearchFile {
  node: ExplorerNodePayload;
  /** A return to a different row of the starting file offers only those rows. */
  rowsOnly?: boolean;
  /** Whether the file's own name or path matched, rather than only a symbol in it. */
  matched: boolean;
  symbols: string[];
  /** Best-matched external opening or contract label for listed symbols whose binding matched the query. */
  symbolContexts?: Readonly<Record<string, string>>;
  /** Matched symbols beyond the cap, not listed; zero when the file is expanded or has few. */
  moreSymbols: number;
}

/** A directory and the files found in it, directly or below. */
export interface SearchGroup {
  directory: string;
  /** Whether the directory's own name or path matched, so that the directory itself is offered. */
  matched: boolean;
  files: SearchFile[];
  /** Files of this directory the words matched beyond the limits, not listed; zero once the directory is expanded. */
  moreFiles: number;
}

/**
 * What a search found: the groups within the limits, how many files the words matched before them, and what the limits
 * left out where no group stands to count it.
 */
export interface SearchResult {
  groups: SearchGroup[];
  /** The files matched, counted before the file limit, so that a fold can say how many are not listed. */
  files: number;
  /** Matched files not listed whose directory has no group: counted at the end of the list, where they would follow. */
  elsewhere: number;
  /** Directories the words name beyond the directory limit, not offered. */
  moreDirectories: number;
}

/** What a field searches: the index offered, the words on an offered row, and the files kept apart under a fold. */
export interface SearchScope {
  index: SearchIndex;
  /** Words on an offered file or directory in place of the file's kind, such as how far a path to it runs. */
  badge?: (hit: SearchHit) => string | undefined;
  /**
   * Directories offered by a name of their own above everything the index finds: a thing of the World Map by its board
   * name, which may not be its folder's ("payments" for `PaymentService`). Choosing one chooses its directory.
   */
  named?: ReadonlyArray<{ name: string; directory: string }>;
  /** Files that exist but are not offered, folded under a count so that a typed name is never silently absent. */
  apart?: {
    index: SearchIndex;
    /** The fold's words for a count; `more` when offered rows stand above it. */
    fold: (count: number, more: boolean) => string;
    /** The words on every row under the fold. */
    badge: string;
  };
}

/**
 * A row the keyboard walks: a thing to choose, or a fold that counts what the limits left out and lists it when
 * pressed: a file's remaining symbols, a group's remaining files, the files of directories no group stands for, and
 * the directories beyond the limit.
 */
export type SearchRow =
  | SearchHit
  | { kind: "more"; node: ExplorerNodePayload; count: number }
  | { kind: "more-files"; directory: string; count: number }
  | { kind: "elsewhere"; count: number }
  | { kind: "more-directories"; count: number };

/** What a search is run over: the files, and every directory above them, computed once. */
export interface SearchIndex {
  nodes: readonly ExplorerNodePayload[];
  directories: readonly string[];
  /** Only named rows can be a destination in the starting file. */
  returning?: { nodeId: string; symbols: ReadonlySet<string> };
}

/**
 * What a search is told beyond its words: which files list their matched symbols in full, which directories list
 * their matched files in full, and how many files, directories and symbols are offered.
 */
export interface SearchOptions {
  /** Files whose matched symbols are listed in full. */
  expanded?: ReadonlySet<string>;
  /** Directories whose matched files are listed in full, beyond the file limit. */
  expandedDirectories?: ReadonlySet<string>;
  /** The most files offered; the best scores win. */
  fileLimit?: number;
  /** Of the files the limit leaves out in directories no group stands for, how many to list as well, best first. */
  elsewhere?: number;
  /** The most directories offered by their own name or path. */
  directoryLimit?: number;
  /** Matched symbols listed under a file that is not expanded. */
  symbolCap?: number;
}

/** The files listed at first, and how many more a press on the files left elsewhere lists. */
export const FILE_LIMIT = 12;
/** The directories offered at first, and how many more a press on the directories left out offers. */
export const DIRECTORY_LIMIT = 6;
const SYMBOL_CAP = 5;

/** Every directory above the files, the scan root as "", deepest last within a branch. */
export function directoriesOf(nodes: readonly Pick<ExplorerNodePayload, "id">[]): string[] {
  const seen = new Set<string>([""]);
  for (const node of nodes) {
    const parts = node.id.split("/");
    for (let depth = 1; depth < parts.length; depth++) seen.add(parts.slice(0, depth).join("/"));
  }
  return [...seen].sort();
}

/** The index a bar searches, built once from the bundle's files. */
export function searchIndexOf(nodes: readonly ExplorerNodePayload[]): SearchIndex {
  return { nodes, directories: directoriesOf(nodes) };
}

/** The directory a file stands in. */
export function directoryOf(id: string): string {
  const slash = id.lastIndexOf("/");
  return slash < 0 ? "" : id.slice(0, slash);
}

/** The words of a query, lowercased; an empty query has none. */
export function termsOf(query: string): string[] {
  return query.toLowerCase().split(/\s+/u).filter(Boolean);
}

/** How well a name answers one word: exact, then prefix, then anywhere; zero when the word is absent. */
function termScore(name: string, term: string): number {
  if (name === term) return 100;
  if (name.startsWith(term)) return 50;
  return name.includes(term) ? 25 : 0;
}

/**
 * The named directories a query offers (a scope's `named`): those whose name every word is found in, the best
 * answered first, then as given. An empty query offers none.
 */
export function namedMatches<T extends { name: string }>(query: string, named: readonly T[]): T[] {
  const terms = termsOf(query);
  if (terms.length === 0) return [];
  return named
    .map((each, index) => ({ each, index, scores: terms.map(term => termScore(each.name.toLowerCase(), term)) }))
    .filter(scored => scored.scores.every(score => score > 0))
    .sort((a, b) => b.scores.reduce((sum, score) => sum + score, 0) - a.scores.reduce((sum, score) => sum + score, 0) || a.index - b.index)
    .map(scored => scored.each);
}

/**
 * How well a directory answers the words, each word scored on its own and the scores summed. A word without a slash
 * is scored against the directory's last segment, its name. A word with one is a path, which names the directory
 * when its segments are the directory's last segments: each whole, except the last, which may still be being typed
 * and so is matched by its start, unless a closing slash ends it. Exact scores as a name does, begun as a name's
 * prefix does, and the whole path typed, from the top, counts a little more than its end (2026-11-21: six blind
 * testers asked what a folder held typed its path, and no row offered the folder).
 */
export function directoryScore(directory: string, terms: readonly string[]): number {
  const segments = directory.toLowerCase().split("/");
  const name = segments.at(-1) ?? "";
  let score = 0;
  for (const term of terms) {
    if (!term.includes("/")) {
      score += termScore(name, term);
      continue;
    }
    const typed = term.split("/").filter(Boolean);
    if (directory === "" || typed.length === 0 || typed.length > segments.length) continue;
    const tail = segments.slice(-typed.length);
    if (!typed.slice(0, -1).every((segment, at) => segment === tail[at])) continue;
    const last = typed.at(-1)!;
    const ended = term.endsWith("/");
    const named = tail.at(-1) === last ? 100 : !ended && tail.at(-1)!.startsWith(last) ? 50 : 0;
    if (named) score += named + (typed.length === segments.length ? 10 : 0);
  }
  return score;
}

/** What a path or external binding typed whole adds: above any sum of individual word hits. */
const WHOLE_PATH = 10_000;
const WHOLE_PATH_STEM = 9_500;
const WHOLE_BINDING = 8_000;
const WHOLE_TAIL = 5_000;
const WHOLE_TAIL_STEM = 4_500;
const BINDING_ROUTE = 4_000;
const BINDING_ROUTE_PREFIX = 2_000;

interface IndexedBinding {
  raw: string;
  lower: string;
  parts: readonly string[];
  isOpening: boolean;
}

const bindingCache = new WeakMap<ExplorerNodePayload, ReadonlyMap<string, readonly IndexedBinding[]>>();

const stripLeadingSlashes = (value: string): string => value.replace(/^\/+/u, "");

/** Lazily indexes each symbol's served openings and declared contracts for route/binding search. */
function indexedBindingsOf(node: ExplorerNodePayload): ReadonlyMap<string, readonly IndexedBinding[]> {
  const cached = bindingCache.get(node);
  if (cached) return cached;
  const map = new Map<string, IndexedBinding[]>();
  for (const extended of node.publicSymbolsExtended ?? []) {
    const add = (entries: readonly ExplorerSymbolBinding[] | undefined, isOpening: boolean): void => {
      if (!entries?.length) return;
      let list = map.get(extended.name);
      if (!list) {
        list = [];
        map.set(extended.name, list);
      }
      for (const entry of entries) {
        const raw = entry.name.trim();
        if (!raw || list.some(existing => existing.raw === raw && existing.isOpening === isOpening)) continue;
        const lower = raw.toLowerCase().replace(/\s+/gu, " ");
        list.push({ raw, lower, parts: lower.split(" "), isOpening });
      }
    };
    add(extended.openings, true);
    add(extended.contracts, false);
  }
  bindingCache.set(node, map);
  return map;
}

function bindingMatchesTerm(binding: IndexedBinding, term: string): boolean {
  if (binding.lower.includes(term)) return true;
  if (!term.includes("/")) return false;
  const trimmed = stripLeadingSlashes(term);
  return trimmed !== "" && binding.parts.some(part => stripLeadingSlashes(part).includes(trimmed));
}

function scoreBinding(binding: IndexedBinding, whole: string, terms: readonly string[]): number {
  let matchedTerms = 0;
  for (const term of terms) {
    if (bindingMatchesTerm(binding, term)) matchedTerms++;
  }
  if (matchedTerms === 0) return 0;

  // Match the same per-term weight as a symbol name (15) so an exact filename still beats a substring route hit;
  // served openings edge out declared contracts on ties, and whole/route-token matches rank far above bare words.
  let score = matchedTerms * 15 + (binding.isOpening ? 5 : 0);
  if (terms.length > 1 && matchedTerms === terms.length) score += 50;

  const wholeParts = whole.split(" ");
  const exactParts = wholeParts.length === binding.parts.length
    && wholeParts.every((part, at) => {
      if (part === binding.parts[at]) return true;
      const a = stripLeadingSlashes(part);
      return a !== "" && a === stripLeadingSlashes(binding.parts[at]);
    });
  if (binding.lower === whole || exactParts) {
    score += WHOLE_BINDING;
  } else if (whole.includes("/")) {
    const trimmedWhole = stripLeadingSlashes(whole);
    const sameLeadingParts = wholeParts.length === binding.parts.length
      && wholeParts.slice(0, -1).every((part, at) => part === binding.parts[at]);
    const lastPart = stripLeadingSlashes(wholeParts.at(-1) ?? "");
    if (trimmedWhole !== "" && binding.parts.some(part => stripLeadingSlashes(part) === trimmedWhole)) {
      score += BINDING_ROUTE;
    } else if (
      binding.lower.startsWith(whole)
      || (trimmedWhole !== "" && binding.parts.some(part => stripLeadingSlashes(part).startsWith(trimmedWhole)))
      || (sameLeadingParts && lastPart !== "" && stripLeadingSlashes(binding.parts.at(-1) ?? "").startsWith(lastPart))
    ) {
      score += BINDING_ROUTE_PREFIX;
    }
  } else if (terms.length === 1 && binding.parts.includes(whole)) {
    score += 20;
  }
  return score;
}

/** A file path without the final segment's extension (`a/b/File.cs` -> `a/b/File`); preserves dotfiles. */
function pathStemOf(filePath: string): string {
  const slash = filePath.lastIndexOf("/");
  const dir = slash < 0 ? "" : filePath.slice(0, slash + 1);
  const base = slash < 0 ? filePath : filePath.slice(slash + 1);
  return `${dir}${stemOf(base)}`;
}

/** Scores one term against a file path, rewarding segment-aligned slash prefixes above incidental symbol mentions. */
function pathTermScore(filePath: string, term: string): number {
  if (!filePath.includes(term)) return 0;
  if (term.includes("/") && (filePath.startsWith(term) || filePath.includes(`/${term}`))) return 40;
  return 10;
}

/**
 * How well the query, read whole rather than word by word, names a path (lowercased): exactly, or as its last whole
 * segments (and, when `allowStem` is true for file paths, without the file's extension unless a trailing slash was
 * typed). Only a query that holds a slash or a space is read so, since a single word is already read whole. Found
 * 2026-12-03 on DNN Platform, whose top folder's name holds a space: "DNN Platform/Library/Common/Globals.cs" typed and
 * Enter pressed chose a file named Dnn… over Globals.cs, because the words were "dnn" and "platform/library/common/globals.cs".
 */
export function wholePathScore(path: string, query: string, allowStem = false): number {
  const trimmed = query.trim().toLowerCase();
  const ended = trimmed.endsWith("/");
  const whole = trimmed.replace(/\/+$/u, "");
  if (path === "" || whole === "" || !/[\s/]/u.test(whole)) return 0;
  if (allowStem && ended) return 0;
  if (path === whole) return WHOLE_PATH;
  if (allowStem) {
    const stem = pathStemOf(path);
    if (stem === whole) return WHOLE_PATH_STEM;
    if (path.endsWith(`/${whole}`)) return WHOLE_TAIL;
    return stem.endsWith(`/${whole}`) ? WHOLE_TAIL_STEM : 0;
  }
  return path.endsWith(`/${whole}`) ? WHOLE_TAIL : 0;
}

/** A file's name without its extension: "generator" for generator.ts; the whole name when it has none or its only dot leads. */
export function stemOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(0, dot) : name;
}

/**
 * How well a file's name answers the words: each word scored against the name with and without its extension and
 * the better taken, so that "generator" and "generator.ts" are both an exact match for generator.ts.
 */
export function fileNameScore(name: string, terms: readonly string[]): number {
  const stem = stemOf(name);
  let score = 0;
  for (const term of terms) score += Math.max(termScore(name, term), termScore(stem, term));
  return score;
}

/** What is looked through at every letter somebody types, in small letters already: a file's name, its path and its names, each worked out once. */
const SMALL = new WeakMap<object, { name: string; path: string; symbols: readonly string[] }>();
function smallOf(node: SearchIndex["nodes"][number]): { name: string; path: string; symbols: readonly string[] } {
  const publicSymbols = node.publicSymbols ?? [], known = SMALL.get(node);
  if (known?.symbols.length === publicSymbols.length) return known;
  const made = { name: (node.name || "").toLowerCase(), path: (node.codeRelativePath || node.id || "").toLowerCase(), symbols: publicSymbols.map(symbol => symbol.toLowerCase()) };
  SMALL.set(node, made);
  return made;
}
/** The order of words as `localeCompare` has it, many times faster where thousands are put in order. */
const inOrder = new Intl.Collator().compare;

/**
 * The files and directories the words find, grouped by directory. A file scores by its name first, its path and its
 * symbols after, as the Explorer's searches always have; a directory by its name, or by its path when a word holds a
 * slash (`directoryScore`). The best-scored files are kept, with every matched file of an expanded directory and the
 * next files asked for elsewhere; the groups stand in the order of their best score, a matched directory's own score
 * counted with its files', ties by directory, and the files inside a group by score, then name. What the limits leave
 * out is counted where it would stand: under its directory's group when one stands, else at the end.
 */
export function searchGraph(query: string, index: SearchIndex, options: SearchOptions = {}): SearchResult {
  const terms = termsOf(query);
  if (terms.length === 0) return { groups: [], files: 0, elsewhere: 0, moreDirectories: 0 };
  const fileLimit = options.fileLimit ?? FILE_LIMIT;
  const directoryLimit = options.directoryLimit ?? DIRECTORY_LIMIT;
  const symbolCap = options.symbolCap ?? SYMBOL_CAP;
  const expanded = options.expanded ?? new Set<string>();
  const expandedDirectories = options.expandedDirectories ?? new Set<string>();
  const wholeQuery = terms.join(" ");

  interface MatchedSymbol {
    symbol: string;
    order: number;
    nameHits: boolean[];
    bindingHits: boolean[];
    bestBinding?: string;
    bindingScore: number;
    coversMissing: boolean;
  }

  const matchedFiles = index.nodes
    .map(node => {
      const { name, path, symbols: small } = smallOf(node);
      const nameScore = fileNameScore(name, terms);
      const whole = wholePathScore(path, query, true);
      const pathScores = terms.map(term => pathTermScore(path, term));
      const fileTermHit = terms.map((term, at) => fileNameScore(name, [term]) > 0 || pathScores[at] > 0);
      const matched = whole > 0 || fileTermHit.some(Boolean);
      const fileCoversAll = whole > 0 || fileTermHit.every(Boolean);
      const returning = index.returning?.nodeId === node.id ? index.returning.symbols : undefined;
      const bindingsBySymbol = indexedBindingsOf(node);
      const publicSymbols = node.publicSymbols ?? [];
      const candidates: MatchedSymbol[] = [];

      for (let order = 0; order < publicSymbols.length; order++) {
        const symbol = publicSymbols[order];
        if (returning && !returning.has(symbol)) continue;
        const lower = small[order];
        const symbolBindings = bindingsBySymbol.get(symbol) ?? [];
        if (symbolBindings.length === 0 && !(returning && fileCoversAll) && !terms.some(term => lower.includes(term))) continue;
        const nameHits = terms.map(term => lower.includes(term));
        const bindingHits = terms.map(term => symbolBindings.some(binding => bindingMatchesTerm(binding, term)));
        if (!nameHits.some(Boolean) && !bindingHits.some(Boolean) && !(returning && fileCoversAll)) continue;

        let bestBinding: string | undefined;
        let bestBindingScore = 0;
        for (const binding of symbolBindings) {
          const current = scoreBinding(binding, wholeQuery, terms);
          if (current > bestBindingScore) {
            bestBindingScore = current;
            bestBinding = binding.raw;
          }
        }
        const coversMissing = terms.every((_, at) => fileTermHit[at] || nameHits[at] || bindingHits[at]);
        candidates.push({ symbol, order, nameHits, bindingHits, bestBinding, bindingScore: bestBindingScore, coversMissing });
      }

      if (terms.length > 1 && !fileCoversAll) {
        const covered = terms.every((_, at) => fileTermHit[at] || candidates.some(item => item.nameHits[at] || item.bindingHits[at]));
        if (!covered) return { node, score: 0, matched: false, symbols: [] as string[], symbolContexts: undefined as Record<string, string> | undefined };
      }

      const narrowed = terms.length > 1 && !returning
        ? (() => {
            const strict = candidates.filter(item => item.coversMissing);
            return strict.length > 0 ? strict : candidates;
          })()
        : candidates;

      if (narrowed.some(item => item.bindingScore > 0)) {
        narrowed.sort((a, b) => b.bindingScore - a.bindingScore || a.order - b.order);
      }

      let score = nameScore + whole;
      let bestFileBindingScore = 0;
      for (let at = 0; at < terms.length; at++) {
        score += pathScores[at];
        if (narrowed.some(item => item.nameHits[at])) score += 15;
      }
      for (const item of narrowed) {
        if (item.bindingScore > bestFileBindingScore) bestFileBindingScore = item.bindingScore;
      }
      score += bestFileBindingScore;

      let symbolContexts: Record<string, string> | undefined;
      for (const item of narrowed) {
        if (!item.bestBinding) continue;
        symbolContexts ??= {};
        if (!(item.symbol in symbolContexts)) symbolContexts[item.symbol] = item.bestBinding;
      }
      return { node, score, matched, symbols: narrowed.map(item => item.symbol), symbolContexts };
    })
    .filter(entry => entry.score > 0)
    .sort((a, b) => b.score - a.score || inOrder(a.node.id, b.node.id));

  const named = index.directories
    .map(directory => {
      const lower = directory.toLowerCase();
      const whole = wholePathScore(lower, query);
      if (terms.length > 1 && whole === 0 && !terms.every(term => directoryScore(directory, [term]) > 0)) {
        return { directory, score: 0 };
      }
      return { directory, score: directoryScore(directory, terms) + whole };
    })
    .filter(entry => entry.score > 0)
    .sort((a, b) => b.score - a.score || inOrder(a.directory, b.directory));
  const directories = named.slice(0, directoryLimit);

  // The best-scored files, every matched file of an expanded directory, and the next files asked for from the
  // directories that stood for none of those
  const standing = new Set(directories.map(entry => entry.directory));
  for (const entry of matchedFiles.slice(0, fileLimit)) standing.add(directoryOf(entry.node.id));
  for (const directory of expandedDirectories) standing.add(directory);
  let elsewhereAsked = options.elsewhere ?? 0;
  const files = matchedFiles.filter((entry, at) => {
    const directory = directoryOf(entry.node.id);
    if (at < fileLimit || expandedDirectories.has(directory)) return true;
    if (standing.has(directory) || elsewhereAsked <= 0) return false;
    elsewhereAsked--;
    return true;
  });

  // Each group with its best score: a matched directory's own, or its best file's
  const groups = new Map<string, { group: SearchGroup; score: number }>();
  const groupOf = (directory: string, score: number): SearchGroup => {
    const found = groups.get(directory);
    if (found) {
      found.score = Math.max(found.score, score);
      return found.group;
    }
    const group: SearchGroup = { directory, matched: false, files: [], moreFiles: 0 };
    groups.set(directory, { group, score });
    return group;
  };
  for (const entry of directories) groupOf(entry.directory, entry.score).matched = true;
  const byName = [...files].sort((a, b) => b.score - a.score || inOrder(a.node.name, b.node.name) || inOrder(a.node.id, b.node.id));
  for (const entry of byName) {
    const open = expanded.has(entry.node.id);
    const listed = open ? entry.symbols : entry.symbols.slice(0, symbolCap);
    let symbolContexts: Record<string, string> | undefined;
    if (entry.symbolContexts) {
      for (const symbol of listed) {
        const context = entry.symbolContexts[symbol];
        if (!context) continue;
        symbolContexts ??= {};
        symbolContexts[symbol] = context;
      }
    }
    groupOf(directoryOf(entry.node.id), entry.score).files.push({
      node: entry.node,
      rowsOnly: entry.node.id === index.returning?.nodeId,
      matched: entry.matched,
      symbols: listed,
      ...(symbolContexts ? { symbolContexts } : {}),
      moreSymbols: entry.symbols.length - listed.length
    });
  }
  // What the limits left out, counted under its directory's group, or at the end where no group stands for it
  const listed = new Set(files);
  let elsewhere = 0;
  for (const entry of matchedFiles) {
    if (listed.has(entry)) continue;
    const group = groups.get(directoryOf(entry.node.id))?.group;
    if (group) group.moreFiles++;
    else elsewhere++;
  }
  const ordered = [...groups.values()].sort((a, b) => b.score - a.score || inOrder(a.group.directory, b.group.directory));
  return { groups: ordered.map(entry => entry.group), files: matchedFiles.length, elsewhere, moreDirectories: named.length - directories.length };
}

/**
 * The rows of a result in reading order: for each group, a matched directory, each file with its symbols and their
 * fold, then the fold of the group's remaining files; at the end, the fold of the files elsewhere, then that of the
 * directories left out.
 */
export function searchRows(result: SearchResult): SearchRow[] {
  const rows: SearchRow[] = [];
  for (const group of result.groups) {
    if (group.matched) rows.push({ kind: "directory", directory: group.directory });
    for (const file of group.files) {
      if (!file.rowsOnly) rows.push({ kind: "file", node: file.node });
      for (const symbol of file.symbols) rows.push({ kind: "symbol", node: file.node, symbol });
      if (file.moreSymbols > 0) rows.push({ kind: "more", node: file.node, count: file.moreSymbols });
    }
    if (group.moreFiles > 0) rows.push({ kind: "more-files", directory: group.directory, count: group.moreFiles });
  }
  if (result.elsewhere > 0) rows.push({ kind: "elsewhere", count: result.elsewhere });
  if (result.moreDirectories > 0) rows.push({ kind: "more-directories", count: result.moreDirectories });
  return rows;
}

/**
 * Index the nearest reached file under each directory once. A file inside a pinned directory is neither a
 * zero-hop destination nor necessarily disconnected. Choosing it asks a new question from the rest of that directory.
 */
export function destinationScope(index: SearchIndex, reach: Reach): SearchScope {
  // Match routeBetween's priority of continuous rows first, then files, and uses before users in each.
  const named = reach.named?.();
  const ways = named ? [named.reverse, named.forward, reach.reverse, reach.forward] : [reach.reverse, reach.forward];
  const nearest = new Map<string, number | undefined>();
  // Each walk is in breadth-first order. Once an ancestor was reached in this or a higher-priority walk,
  // its best distance and all of its parents' are already known.
  const include = (id: string, count?: number): void => {
    for (let dir = directoryOf(id); !nearest.has(dir); dir = directoryOf(dir)) nearest.set(dir, count);
  };
  for (const way of ways) for (const [id, count] of way) include(id, count);
  if (reach.within) for (const id of reach.within) include(id);

  // The index already has every directory in order. Partition it without splitting and sorting all paths again.
  const offered = { nodes: [] as ExplorerNodePayload[], directories: [] as string[], returning: named?.returning };
  const apart = { nodes: [] as ExplorerNodePayload[], directories: [] as string[] };
  for (const node of index.nodes) {
    const reachable = reach.forward.has(node.id) || reach.reverse.has(node.id) || reach.within?.has(node.id);
    (reachable || node.id === named?.returning?.nodeId ? offered : apart).nodes.push(node);
  }
  for (const dir of index.directories) (dir === "" || nearest.has(dir) ? offered : apart).directories.push(dir);
  return {
    index: offered,
    badge: hit => {
      if (hit.kind === "symbol") return undefined;
      const length = hit.kind === "directory" ? nearest.get(hit.directory)
        : ways.find(way => way.has(hit.node.id))?.get(hit.node.id);
      return length === undefined ? undefined : `${length} files`;
    },
    apart: {
      index: apart,
      fold: (count, more) => `${count}${more ? " more" : ""} ${count === 1 ? "file matches" : "files match"}, but no path connects ${count === 1 ? "it" : "them"}`,
      badge: "no path"
    }
  };
}
