/**
 * What the readers of documents share, whatever a document is written in: its section titles as symbols, the files its
 * links lead to, and the one reading of each file in a run. A format's own reader (`markdown.ts`, `restructuredText.ts`,
 * `asciidoc.ts`, `plainText.ts`) says what its text holds and how its links are written, and nothing else.
 *
 * Free of Node's file system, so that the browser's scanning page carries every one of them.
 *
 * @module
 */

import { compareText } from "../../tooling/compareText";
import path from "../../tooling/enginePath";
import { slug, slugText } from "../../tooling/githubSlugger";
import { normalizeWorkspacePath } from "../../tooling/pathUtils";
import { readSourceText } from "../../tooling/sourceText";
import { pathKind } from "../../tooling/workspaceProbes";
import type {
  DependencyEntry,
  PublicSymbolEntry,
  ResolvedSymbolLocation,
  SourceAnalysisResult,
  SourceNotice,
  WorkspaceSymbolIndex
} from "../coreTypes";
import { workspaceFile } from "./dotnetPaths";
import type { LanguageAdapter, WorkspaceFileIndex } from "./index";
import { namesAFile, PATH_REASONS } from "./webPaths";

/** An address with a scheme of its own (`https:`, `mailto:`, a Windows drive), which no file of the workspace has. */
export const EXTERNAL_SCHEME = /^[a-zA-Z][a-zA-Z0-9+.-]*:/u;
const GITHUB_LINE_ANCHOR = /^L\d+(?:-L?\d+)?$/iu;

// ============================================================================
// Section Titles as Symbols
// ============================================================================

/** A section title, in the order of the document. */
export interface DocumentHeading {
  /** How deep the section lies: 1 for the outermost. Only the order of two levels matters. */
  readonly level: number;
  /** The title as a reader sees it, without its markup; empty for a title that shows nothing, which still ends the sections before it. */
  readonly name: string;
  /** The address the format gives the title in this document, told apart from its namesakes; empty where it gives none. */
  readonly anchor: string;
  /** The same address as it is for any title of this name, by which the sections inside it are told apart. */
  readonly holder: string;
  /** 1-based line of the title. */
  readonly line: number;
  /** The first paragraph of the section, in Markdown. */
  readonly summary?: string;
}

/**
 * Each title as a public symbol, held by the titles above it. A holder is made of titles alone, never of a position, so
 * that a section added above another renames nothing, and two sections of one name under one parent stay one group.
 */
export function headingSymbols(headings: readonly DocumentHeading[], source: string): PublicSymbolEntry[] {
  const above: DocumentHeading[] = [];
  const symbols: PublicSymbolEntry[] = [];
  for (const heading of headings) {
    while (above.length > 0 && above[above.length - 1].level >= heading.level) above.pop();
    if (!heading.name) continue;
    const owner = above.map((each) => each.holder).filter((part) => part !== "").join(".");
    above.push(heading);
    symbols.push({
      name: heading.name,
      kind: "heading",
      location: { line: heading.line, character: 1 },
      ...(heading.anchor !== "" ? { qualifiedName: heading.anchor } : {}),
      ...(owner !== "" ? { owner } : {}),
      ...(heading.summary !== undefined ? { documentation: { source, summary: heading.summary } } : {})
    });
  }
  return symbols;
}

// ============================================================================
// Symbol Index Cache (O(S) Lazy Lookup per Scan)
// ============================================================================

interface IndexedTargetSymbol {
  /** Exact key in `WorkspaceSymbolIndex` whose first match on `sourcePath` yields `anchor`. */
  readonly lookupKey: string;
  /** Human-readable symbol label for `DependencyEntry.symbols`. */
  readonly displayName: string;
  /** Canonical Live Doc anchor slug on the target file. */
  readonly anchor: string;
}

interface TargetFileSymbols {
  readonly byAnchorLower: Map<string, IndexedTargetSymbol>;
  readonly byKeyExact: Map<string, IndexedTargetSymbol>;
  readonly byKeyLower: Map<string, IndexedTargetSymbol>;
}

const TARGET_SYMBOL_INDEX_CACHE = new WeakMap<WorkspaceSymbolIndex, Map<string, TargetFileSymbols>>();

interface AnchorKeyAccum {
  readonly anchor: string;
  readonly kind: string;
  readonly uniqueKeys: string[];
  readonly resolvingKeys: string[];
  readonly anyKeys: string[];
}

interface FileSymbolAccum {
  readonly anchors: Map<string, AnchorKeyAccum>;
  readonly keyBindings: Array<{ key: string; anchor: string; isBinding: boolean }>;
}

/** Chooses a clean display label and unambiguous `WorkspaceSymbolIndex` lookup key for one target anchor. */
function finalizeTargetSymbol(accum: AnchorKeyAccum): IndexedTargetSymbol | undefined {
  const unique = accum.uniqueKeys;
  const resolving = accum.resolvingKeys;
  const fallback = accum.anyKeys;

  const lookupKey = unique[0] ?? resolving[0] ?? fallback[0];
  if (!lookupKey) return undefined;

  let displayName = lookupKey;
  if (unique.length > 1) {
    // Prefer a human-readable primary name (e.g. "Error Handling" over its slug "error-handling", or "main" over "default").
    const preferred = unique.find((key) =>
      key !== "default" && (accum.kind !== "heading" || key !== slug(slugText(key)))
    );
    if (preferred !== undefined) {
      displayName = preferred;
    }
  } else if (unique.length === 1 && unique[0] === "default" && resolving.length > 1) {
    const named = resolving.find((key) => key !== "default");
    if (named !== undefined) displayName = named;
  }

  return { lookupKey, displayName, anchor: accum.anchor };
}

/**
 * Builds (and caches per `WorkspaceSymbolIndex`) an O(S) lookup table mapping each workspace
 * source path to its anchors and registered symbol keys (case-exact and case-folded).
 */
function getTargetSymbolIndex(symbolIndex: WorkspaceSymbolIndex): Map<string, TargetFileSymbols> {
  const cached = TARGET_SYMBOL_INDEX_CACHE.get(symbolIndex);
  if (cached !== undefined) return cached;

  const byFile = new Map<string, FileSymbolAccum>();
  const fileAccum = (sourcePath: string): FileSymbolAccum => {
    let entry = byFile.get(sourcePath);
    if (!entry) {
      entry = { anchors: new Map(), keyBindings: [] };
      byFile.set(sourcePath, entry);
    }
    return entry;
  };
  const anchorAccum = (accum: FileSymbolAccum, location: ResolvedSymbolLocation): AnchorKeyAccum => {
    let entry = accum.anchors.get(location.anchor);
    if (!entry) {
      entry = { anchor: location.anchor, kind: location.kind, uniqueKeys: [], resolvingKeys: [], anyKeys: [] };
      accum.anchors.set(location.anchor, entry);
    }
    return entry;
  };

  for (const [key, locations] of symbolIndex) {
    if (locations.length === 0) continue;
    // Fast path for the common 1-location symbol.
    if (locations.length === 1) {
      const loc = locations[0];
      const sourcePath = normalizeWorkspacePath(loc.sourcePath);
      const accum = fileAccum(sourcePath);
      const anchor = anchorAccum(accum, loc);
      const isBinding = loc.binding !== undefined;
      if (!isBinding) {
        anchor.uniqueKeys.push(key);
        anchor.resolvingKeys.push(key);
      } else {
        anchor.anyKeys.push(key);
      }
      accum.keyBindings.push({ key, anchor: loc.anchor, isBinding });
      continue;
    }

    // Track per-file first occurrence and occurrence count for this key.
    const perFile = new Map<string, { first: ResolvedSymbolLocation; count: number }>();
    for (const loc of locations) {
      const sourcePath = normalizeWorkspacePath(loc.sourcePath);
      const existing = perFile.get(sourcePath);
      if (existing) {
        existing.count += 1;
      } else {
        perFile.set(sourcePath, { first: loc, count: 1 });
      }
    }
    for (const [sourcePath, { first, count }] of perFile) {
      const accum = fileAccum(sourcePath);
      const anchor = anchorAccum(accum, first);
      const isBinding = first.binding !== undefined;
      if (!isBinding) {
        if (count === 1) anchor.uniqueKeys.push(key);
        anchor.resolvingKeys.push(key);
      } else {
        anchor.anyKeys.push(key);
      }
      accum.keyBindings.push({ key, anchor: first.anchor, isBinding });
    }
  }

  const result = new Map<string, TargetFileSymbols>();
  for (const [sourcePath, accum] of byFile) {
    const finalizedByAnchor = new Map<string, IndexedTargetSymbol>();
    const byAnchorLower = new Map<string, IndexedTargetSymbol>();
    for (const [anchorSlug, anchorInfo] of accum.anchors) {
      const finalized = finalizeTargetSymbol(anchorInfo);
      if (!finalized) continue;
      finalizedByAnchor.set(anchorSlug, finalized);
      const anchorLower = anchorSlug.toLowerCase();
      if (!byAnchorLower.has(anchorLower)) {
        byAnchorLower.set(anchorLower, finalized);
      }
    }

    const byKeyExact = new Map<string, IndexedTargetSymbol>();
    const byKeyLower = new Map<string, IndexedTargetSymbol>();
    const lowerExactClaimed = new Set<string>();
    const exactNonBinding = new Set<string>();
    const lowerNonBinding = new Set<string>();

    for (const binding of accum.keyBindings) {
      const resolved = finalizedByAnchor.get(binding.anchor);
      if (!resolved) continue;

      if (!byKeyExact.has(binding.key) || (!binding.isBinding && !exactNonBinding.has(binding.key))) {
        byKeyExact.set(binding.key, resolved);
        if (!binding.isBinding) exactNonBinding.add(binding.key);
      }

      const lower = binding.key.toLowerCase();
      const isExactLower = binding.key === lower;
      const shouldSetLower =
        !byKeyLower.has(lower)
        || (!binding.isBinding && !lowerNonBinding.has(lower))
        || (isExactLower && !lowerExactClaimed.has(lower) && (!binding.isBinding || !lowerNonBinding.has(lower)));
      if (shouldSetLower) {
        byKeyLower.set(lower, resolved);
        if (!binding.isBinding) lowerNonBinding.add(lower);
        if (isExactLower) lowerExactClaimed.add(lower);
      }
    }

    result.set(sourcePath, { byAnchorLower, byKeyExact, byKeyLower });
  }

  TARGET_SYMBOL_INDEX_CACHE.set(symbolIndex, result);
  return result;
}

/** Resolves a `#fragment` against the target file's indexed symbols (anchors and keys). */
function resolveTargetFragment(
  symbolIndex: WorkspaceSymbolIndex,
  targetPath: string,
  fragment: string
): IndexedTargetSymbol | undefined {
  const fileSymbols = getTargetSymbolIndex(symbolIndex).get(targetPath);
  if (!fileSymbols) return undefined;
  const lower = fragment.toLowerCase();
  return (
    fileSymbols.byAnchorLower.get(lower)
    ?? fileSymbols.byKeyExact.get(fragment)
    ?? fileSymbols.byKeyLower.get(lower)
  );
}

// ============================================================================
// Where a Link Leads
// ============================================================================

/** The document a link is written in, and the workspace it is looked up in. */
export interface DocumentPlace {
  readonly sourcePath: string;
  /** The document's folder, `.` for the workspace root. */
  readonly sourceDir: string;
  readonly workspaceRoot: string;
  readonly fileIndex: WorkspaceFileIndex | undefined;
}

/** What a link leads to: the files it names, each with the place in it where it says one; or the path of a file that is not there. */
export interface LinkTarget {
  readonly files: ReadonlyArray<{
    readonly path: string;
    /** The `#fragment` of the link, matched with the file's symbols. */
    readonly fragment?: string;
    /** A name the file declares. */
    readonly symbol?: string;
  }>;
  /** The path that no file holds, as the map names it; and every path that was looked for, where there were several. */
  readonly missing?: { readonly written: string; readonly looked?: string };
}

/** Resolves a relative or workspace-root-relative path from `sourceDir`, rejecting escapes outside the workspace. */
export function linkCandidate(rawTargetPath: string, sourceDir: string): string | undefined {
  const forward = rawTargetPath.replace(/\\/gu, "/");
  const joined = forward.startsWith("/")
    ? forward.replace(/^\/+/u, "")
    : sourceDir === "."
      ? forward
      : `${sourceDir}/${forward}`;
  const normalized = normalizeWorkspacePath(path.posix.normalize(joined));
  if (
    !normalized
    || normalized === "."
    || normalized === ".."
    || normalized.startsWith("../")
    || normalized.startsWith("/")
  ) {
    return undefined;
  }
  return normalized;
}

/** The workspace file at a path, by the run's file index, falling back to `pathKind` when invoked standalone without one. */
export function fileAt(candidatePath: string, { workspaceRoot, fileIndex }: DocumentPlace): string | undefined {
  if (fileIndex !== undefined) {
    return workspaceFile(candidatePath, fileIndex);
  }
  return pathKind(path.resolve(workspaceRoot, candidatePath)) === "file" ? candidatePath : undefined;
}

/**
 * How a path that was looked for is said to the one who reads the document: as it is written, where that is from the
 * document's own folder, and otherwise by the way there from that folder, so that the map shows its place where it is.
 */
export function wayTo(candidate: string, written: string, folder: string, from: DocumentPlace): string {
  return folder === from.sourceDir ? written : path.posix.relative(`/${from.sourceDir}`, `/${candidate}`);
}

/** What a path written from `folder` (the document's own, where none is given) leads to: the file there, or the word that a file so named is not. */
export function pathTarget(written: string, fragment: string | undefined, from: DocumentPlace, folder = from.sourceDir): LinkTarget | undefined {
  const candidate = linkCandidate(written, folder);
  if (!candidate || candidate === from.sourcePath) return undefined;
  const file = fileAt(candidate, from);
  if (file !== undefined) return { files: [fragment !== undefined ? { path: file, fragment } : { path: file }] };
  return namesAFile(written) ? { files: [], missing: { written: wayTo(candidate, written, folder, from) } } : undefined;
}

// ============================================================================
// Per-File Extraction & Per-Run Memoization
// ============================================================================

/** What one document's text says, before any of its links is looked up. */
export interface DocumentFacts<Link> {
  readonly description?: string;
  readonly symbols: PublicSymbolEntry[];
  readonly links: readonly Link[];
}

/** A format of documents: how its text is read, and where a link written in it leads. */
export interface DocumentFormat<Link> extends Pick<LanguageAdapter, "id" | "extensions" | "readsName"> {
  /** Reads the text alone; what it gives is kept in the run's extraction cache, so that it must survive JSON. */
  read(text: string): DocumentFacts<Link>;
  /** Asked afresh on every scan, since it depends on the other files; nothing where the text does not settle where the link leads. */
  leadsTo(link: Link, from: DocumentPlace): LinkTarget | undefined | Promise<LinkTarget | undefined>;
}

const RUN_CACHE = new WeakMap<WorkspaceFileIndex, Map<string, Promise<unknown>>>();

function factsOf<Link>(
  format: DocumentFormat<Link>,
  absolutePath: string,
  sourcePath: string,
  fileIndex: WorkspaceFileIndex | undefined
): Promise<DocumentFacts<Link>> {
  const compute = async (): Promise<DocumentFacts<Link>> => {
    const extract = async (): Promise<DocumentFacts<Link>> => format.read(await readSourceText(absolutePath, fileIndex));
    return fileIndex?.extractionCache
      ? fileIndex.extractionCache.getOrExtract(sourcePath, absolutePath, format.id, extract)
      : extract();
  };

  if (!fileIndex) {
    return compute();
  }
  let perRun = RUN_CACHE.get(fileIndex);
  if (!perRun) {
    perRun = new Map();
    RUN_CACHE.set(fileIndex, perRun);
  }
  let pending = perRun.get(sourcePath) as Promise<DocumentFacts<Link>> | undefined;
  if (!pending) {
    const cacheMap = perRun;
    pending = compute().catch((error) => {
      cacheMap.delete(sourcePath);
      throw error;
    });
    perRun.set(sourcePath, pending);
  }
  return pending;
}

// ============================================================================
// Adapter
// ============================================================================

/**
 * The language adapter of a format of documents: its section titles as public symbols, its opening words as the file's
 * description, one dependency for each file its links lead to, with the symbols they name there, and one notice for
 * each file they name that is not there.
 */
export function documentAdapter<Link>(format: DocumentFormat<Link>): LanguageAdapter {
  return {
    id: format.id,
    extensions: format.extensions,
    ...(format.readsName ? { readsName: format.readsName } : {}),

    async analyze({ absolutePath, workspaceRoot, fileIndex, symbolIndex }): Promise<SourceAnalysisResult | null> {
      const sourcePath = normalizeWorkspacePath(path.relative(workspaceRoot, absolutePath));
      const facts = await factsOf(format, absolutePath, sourcePath, fileIndex);
      const from: DocumentPlace = { sourcePath, sourceDir: path.posix.dirname(sourcePath), workspaceRoot, fileIndex };

      // Links are resolved fresh against the current workspace files and their symbols.
      const buckets = new Map<string, { symbols: Set<string>; symbolTargets: Record<string, string> }>();
      const missing = new Map<string, string>();

      for (const link of facts.links) {
        const target = await format.leadsTo(link, from);
        if (!target) continue;
        if (target.missing) missing.set(target.missing.written, target.missing.looked ?? target.missing.written);
        for (const { path: resolvedPath, fragment, symbol } of target.files) {
          if (resolvedPath === sourcePath) continue;
          let bucket = buckets.get(resolvedPath);
          if (!bucket) {
            bucket = { symbols: new Set(), symbolTargets: {} };
            buckets.set(resolvedPath, bucket);
          }
          if (symbol !== undefined) bucket.symbols.add(symbol);
          if (!fragment || GITHUB_LINE_ANCHOR.test(fragment) || symbolIndex === undefined) continue;
          const matched = resolveTargetFragment(symbolIndex, resolvedPath, fragment);
          if (matched === undefined) continue;
          // Guard against two distinct target symbols sharing one display label in the same bucket.
          const existingTarget = bucket.symbolTargets[matched.displayName];
          const label = existingTarget !== undefined && existingTarget !== matched.lookupKey
            ? matched.lookupKey
            : matched.displayName;
          bucket.symbols.add(label);
          bucket.symbolTargets[label] = matched.lookupKey;
        }
      }

      const dependencies: DependencyEntry[] = [...buckets.entries()]
        .sort(([left], [right]) => compareText(left, right))
        .map(([resolvedPath, bucket]) => {
          const hasTargets = Object.keys(bucket.symbolTargets).length > 0;
          return {
            specifier: resolvedPath,
            resolvedPath,
            symbols: [...bucket.symbols].sort(compareText),
            kind: "import",
            ...(hasTargets ? { symbolTargets: bucket.symbolTargets } : {})
          };
        });
      const notices: SourceNotice[] = [...missing.keys()].sort(compareText)
        .map((written) => ({ reason: PATH_REASONS.none, subject: written, path: missing.get(written) }));

      return {
        ...(facts.description !== undefined ? { description: facts.description } : {}),
        symbols: [...facts.symbols],
        dependencies,
        ...(notices.length > 0 ? { notices } : {})
      };
    }
  };
}
