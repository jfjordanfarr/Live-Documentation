/**
 * Orchestrates single-file analysis (`analyzeSourceFile`): dispatches to
 * polyglot language adapters first, then falls back to cached single-pass
 * TypeScript/JavaScript analysis with DOM, route, and `export *` expansion.
 *
 * Attaches extracted file descriptions (reusing the extraction cache when
 * available), records notices for unresolved relative imports and for element
 * ids it cannot link, and returns an empty result for file extensions no
 * adapter or script parser handles.
 */

import { compareText } from "../tooling/compareText";
import path from "../tooling/enginePath";
import { normalizeWorkspacePath } from "../tooling/pathUtils";
import { readSourceText } from "../tooling/sourceText";
import { analyzeWithLanguageAdapters, type WorkspaceFileIndex } from "./adapters";
import { SUPPORTED_SCRIPT_EXTENSIONS } from "./coreConstants";
import type { DependencyEntry, SourceAnalysisResult, SourceNotice, PublicSymbolEntry, WorkspaceSymbolIndex } from "./coreTypes";
import {
  mergeDependencyEntries,
  shouldInferDomDependencies,
  augmentWithReExportedSymbols
} from "./dependencies";
import { extractFileDescription, supportsFileDescription } from "./fileDescription";
import { withGrpc } from "./grpc";
import {
  getTsFileFacts,
  resolveDomDependenciesFromSelectors,
  resolveRouteDependenciesFromCalls,
  resolveTsDependencies,
  elementIdNotices
} from "./tsFileFacts";

// ============================================================================
// Constants
// ============================================================================

const EMPTY_ANALYSIS_RESULT: SourceAnalysisResult = {
  symbols: [],
  dependencies: []
};

// ============================================================================
// Source File Analysis
// ============================================================================

/**
 * Produces symbol and dependency analysis for a single source artifact.
 *
 * @remarks
 * Language-specific adapters run before falling back to the built-in
 * TypeScript/JavaScript parser. This lets polyglot fixtures supply rich metadata
 * without requiring the TypeScript compiler to understand those languages.
 *
 * @param absolutePath - Absolute filesystem path to the source file under inspection.
 * @param workspaceRoot - Workspace root used to normalise relative dependency paths.
 * @param fileIndex - Optional set of workspace file paths for cross-file reference resolution and for bounding DOM markup candidates to the selected scan.
 * @param symbolIndex - The workspace symbol index, when built, so that a call can find the file that serves it.
 *
 * @returns Analyzer output describing exported symbols and detected dependencies.
 *
 * @example
 * ```ts
 * const analysis = await analyzeSourceFile(srcPath, workspaceRoot);
 * if (analysis.symbols.length === 0) {
 *   console.warn("No exports detected");
 * }
 * ```
 */
export async function analyzeSourceFile(
  absolutePath: string,
  workspaceRoot: string,
  fileIndex?: WorkspaceFileIndex,
  symbolIndex?: WorkspaceSymbolIndex
): Promise<SourceAnalysisResult> {
  return withGrpc(await readSourceFile(absolutePath, workspaceRoot, fileIndex, symbolIndex), absolutePath, workspaceRoot, fileIndex);
}

/** One file by its own language's reader, before what it says to programs in others is added. */
async function readSourceFile(
  absolutePath: string,
  workspaceRoot: string,
  fileIndex: WorkspaceFileIndex | undefined,
  symbolIndex: WorkspaceSymbolIndex | undefined
): Promise<SourceAnalysisResult> {
  const extension = path.extname(absolutePath).toLowerCase();

  const adapterResult = await analyzeWithLanguageAdapters({
    absolutePath,
    workspaceRoot,
    fileIndex,
    symbolIndex
  });

  if (adapterResult) {
    if (!adapterResult.unsupported && adapterResult.description === undefined && supportsFileDescription(absolutePath)) {
      const relativePath = normalizeWorkspacePath(path.relative(workspaceRoot, absolutePath));
      const cachedMeta = fileIndex?.extractionCache
        ? await fileIndex.extractionCache.getMeta(relativePath, absolutePath)
        : undefined;
      if (cachedMeta?.descriptionChecked) {
        if (cachedMeta.description !== undefined) {
          return { ...adapterResult, description: cachedMeta.description };
        }
        return adapterResult;
      }
      const content = await readSourceText(absolutePath, fileIndex);
      const description = extractFileDescription(content, absolutePath);
      if (fileIndex?.extractionCache) {
        await fileIndex.extractionCache.setDescription(relativePath, absolutePath, description);
      }
      if (description !== undefined) {
        return { ...adapterResult, description };
      }
    }
    return adapterResult;
  }

  if (!SUPPORTED_SCRIPT_EXTENSIONS.has(extension)) {
    return EMPTY_ANALYSIS_RESULT;
  }

  const facts = await getTsFileFacts(absolutePath, workspaceRoot, fileIndex);

  let dependencies = await resolveTsDependencies(
    facts.rawDependencies,
    absolutePath,
    workspaceRoot,
    fileIndex
  );

  let severalPages: string[] = [];
  if (shouldInferDomDependencies(extension)) {
    if (facts.domSelectors && facts.domSelectors.length > 0) {
      const { dependencies: domDependencies, several } = await resolveDomDependenciesFromSelectors({
        selectors: facts.domSelectors,
        absolutePath,
        workspaceRoot,
        fileIndex
      });
      severalPages = several;
      if (domDependencies.length > 0) {
        dependencies = mergeDependencyEntries(dependencies, domDependencies);
      }
    }
    if (symbolIndex && facts.routeCalls && facts.routeCalls.length > 0) {
      const routeDependencies = resolveRouteDependenciesFromCalls({
        calls: facts.routeCalls,
        sourcePath: normalizeWorkspacePath(path.relative(workspaceRoot, absolutePath)),
        fileIndex,
        symbolIndex
      });
      if (routeDependencies.length > 0) {
        dependencies = mergeDependencyEntries(dependencies, routeDependencies);
      }
    }
  }

  const { symbols, reExports } = await augmentWithReExportedSymbols({
    sourceAbsolute: absolutePath,
    workspaceRoot,
    dependencies,
    existingSymbols: facts.symbols,
    reads: fileIndex,
    factsOf: (target) => getTsFileFacts(target, workspaceRoot, fileIndex)
  });

  const description = facts.description;
  const notices = [...unreadPathNotices(dependencies), ...elementIdNotices(facts.unfixedIds ?? [], severalPages)];
  return {
    ...(description !== undefined ? { description } : {}),
    symbols: sortSymbolsByLocation(symbols),
    dependencies,
    reExportedSymbols: reExports.length > 0 ? reExports : undefined,
    ...(notices.length > 0 ? { notices } : {})
  };
}

/** Why a relative import has no file: no file stands at its path in the listing. */
const MISSING_IMPORT = "imports of a path where the scan finds no file, left unread and labelled as written";
/** Why a bare `export *` from a missing path names nothing: no file stands at its path in the listing. */
const MISSING_RE_EXPORT = "re-exports of everything a path offers where the scan finds no file, their names unknown";

/**
 * The relative imports the run's listing holds no file for, each said once by its specifier, for the run to count at its
 * end. One that might lead to a path the scan's rules leave out is taken from these and counted, unnamed, by the one rule
 * every reader's answer passes after the reader (`leftOutPaths.ts`).
 */
function unreadPathNotices(dependencies: readonly DependencyEntry[]): SourceNotice[] {
  const notices = new Map<string, SourceNotice>();
  for (const dependency of dependencies) {
    if (dependency.resolvedPath || dependency.basis || !dependency.specifier.startsWith(".")) continue;
    const reason = dependency.reExportAll ? MISSING_RE_EXPORT : MISSING_IMPORT;
    notices.set(`${reason}\u0000${dependency.specifier}`, { reason, subject: dependency.specifier });
  }
  return [...notices.values()];
}

// ============================================================================
// Internal Helpers
// ============================================================================

function sortSymbolsByLocation(symbols: PublicSymbolEntry[]): PublicSymbolEntry[] {
  return [...symbols].sort((a, b) => {
    const aLine = a.location?.line ?? Number.MAX_SAFE_INTEGER;
    const bLine = b.location?.line ?? Number.MAX_SAFE_INTEGER;
    if (aLine !== bLine) {
      return aLine - bLine;
    }

    const aChar = a.location?.character ?? Number.MAX_SAFE_INTEGER;
    const bChar = b.location?.character ?? Number.MAX_SAFE_INTEGER;
    if (aChar !== bChar) {
      return aChar - bChar;
    }

    return compareText(a.name, b.name);
  });
}
