/**
 * Pure per-file TypeScript/JavaScript fact extraction, shared by index building,
 * source analysis, and star-barrel re-export resolution.
 *
 * @remarks
 * Parses each `.ts`/`.tsx`/`.mts`/`.cts`/`.js`/`.jsx`/`.mjs`/`.cjs` file in ONE
 * `ts.createSourceFile()` pass, returning JSON-serializable {@link TsFileFacts}
 * backed by the run's persistent {@link RunExtractionCache} (when present) and a
 * per-run `WeakMap<WorkspaceFileIndex, ...>` so even cold uncached runs parse
 * every script file at most once per scan. Cross-file module, DOM, route, and
 * barrel re-export resolution always runs fresh against the current workspace.
 *
 * @module
 */

import ts from "typescript";

import path from "../tooling/enginePath";
import { normalizeWorkspacePath } from "../tooling/pathUtils";
import { readSourceText } from "../tooling/sourceText";
import type { WorkspaceFileIndex } from "./adapters";
import type { PublicSymbolEntry } from "./coreTypes";
import {
  collectRawDependencies,
  resolveTsDependencies,
  shouldInferDomDependencies,
  type RawTsDependency
} from "./dependencies";
import { extractTsFileDescription } from "./fileDescription";
import { collectDomSelectors, resolveDomDependenciesFromSelectors, elementIdNotices } from "./heuristics/dom";
import { collectRouteCalls, resolveRouteDependenciesFromCalls, type RouteCall } from "./heuristics/routes";
import { collectExportedSymbols, inferScriptKind } from "./symbolExtraction";
import { typeScriptBeyondDepth } from "./typeScriptDepth";

export { resolveTsDependencies, resolveDomDependenciesFromSelectors, elementIdNotices, resolveRouteDependenciesFromCalls };

/** Pure JSON-serializable syntax facts extracted from a single TypeScript or JavaScript file. */
export interface TsFileFacts {
  symbols: PublicSymbolEntry[];
  description?: string;
  rawDependencies: RawTsDependency[];
  hasExportWithSpecifier: boolean;
  domSelectors?: string[];
  /** What stands where the script asks for an element whose id its text does not fix. */
  unfixedIds?: string[];
  routeCalls?: RouteCall[];
  beyondDepth?: true;
}

/**
 * Extracts all pure per-file facts from one TypeScript/JavaScript source text in a single parser pass.
 */
export function extractTsFileFacts(absolutePath: string, content: string): TsFileFacts {
  const ext = path.extname(absolutePath).toLowerCase();
  const scriptKind = inferScriptKind(ext);
  const sourceFile = ts.createSourceFile(
    absolutePath,
    content,
    ts.ScriptTarget.Latest,
    true,
    scriptKind
  );
  // Measured before any walk of ours so a file a fresh process might not read marks the process (`processMark.ts`).
  const beyondDepth = typeScriptBeyondDepth(sourceFile);
  const symbols = collectExportedSymbols(sourceFile);
  const description = extractTsFileDescription(sourceFile);
  const rawDependencies = collectRawDependencies(sourceFile);
  const hasExportWithSpecifier = sourceFile.statements.some(
    (statement) => ts.isExportDeclaration(statement) && Boolean(statement.moduleSpecifier)
  );

  let domSelectors: string[] | undefined;
  let unfixedIds: string[] | undefined;
  let routeCalls: RouteCall[] | undefined;
  if (shouldInferDomDependencies(ext)) {
    const { ids, unfixed } = collectDomSelectors(sourceFile);
    if (ids.length > 0) domSelectors = ids;
    if (unfixed.length > 0) unfixedIds = unfixed;
    const calls = collectRouteCalls(sourceFile);
    if (calls.length > 0) routeCalls = calls;
  }

  return {
    symbols,
    ...(description !== undefined ? { description } : {}),
    rawDependencies,
    hasExportWithSpecifier,
    ...(domSelectors !== undefined ? { domSelectors } : {}),
    ...(unfixedIds !== undefined ? { unfixedIds } : {}),
    ...(routeCalls !== undefined ? { routeCalls } : {}),
    ...(beyondDepth ? { beyondDepth: true as const } : {})
  };
}

/** Per-run memoization so even uncached runs parse each TypeScript/JavaScript file at most once across indexing, analysis, and re-export resolution. */
const runTsFacts = new WeakMap<WorkspaceFileIndex, Map<string, Promise<TsFileFacts>>>();

/**
 * Returns {@link TsFileFacts} for `absolutePath`, consulting the run's in-memory memo and persistent
 * {@link RunExtractionCache} before reading and parsing the file.
 */
export function getTsFileFacts(
  absolutePath: string,
  workspaceRoot: string,
  fileIndex?: WorkspaceFileIndex
): Promise<TsFileFacts> {
  const normalized = path.resolve(absolutePath);

  if (fileIndex) {
    let byPath = runTsFacts.get(fileIndex);
    if (!byPath) {
      byPath = new Map();
      runTsFacts.set(fileIndex, byPath);
    }
    const existing = byPath.get(normalized);
    if (existing !== undefined) {
      return existing;
    }

    const extract = async (): Promise<TsFileFacts> => {
      const content = await readSourceText(normalized, fileIndex);
      return extractTsFileFacts(normalized, content);
    };

    const relativePath = normalizeWorkspacePath(path.relative(workspaceRoot, normalized));
    const pending = fileIndex.extractionCache
      ? fileIndex.extractionCache.getOrExtract(relativePath, normalized, "ts", extract)
      : extract();

    byPath.set(normalized, pending);
    pending.then(undefined, () => {
      if (byPath.get(normalized) === pending) {
        byPath.delete(normalized);
      }
    });
    return pending;
  }

  return readSourceText(normalized).then((content) => extractTsFileFacts(normalized, content));
}
