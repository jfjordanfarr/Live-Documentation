/**
 * Dispatches non-TypeScript source files to their matching language adapter and
 * defines the `LanguageAdapter` and `WorkspaceFileIndex` contracts every adapter
 * shares.
 *
 * Exact `fileNames` (such as `Cargo.toml` or `pom.xml`) match before file
 * extensions so generic formats like `.toml` or `.xml` are not claimed wholesale,
 * and a name known by its shape (`LICENSE-MIT`, `readsName`) is asked about last.
 * `WorkspaceFileIndex` carries one run's file reads and listing, and serves as a
 * per-run `WeakMap` key for adapter caches.
 */

import type { LiveDocumentationArchetype } from "../../config/liveDocumentationConfig";
import path from "../../tooling/enginePath";
import type { RunExtractionCache } from "../../tooling/extractionCache";
import type { WorkspaceReads } from "../../tooling/workspaceFiles";
import type { WorkspaceListing } from "../../tooling/workspaceListing";
import type { SourceAnalysisResult, WorkspaceSymbolIndex } from "../core";
import { asciidocAdapter } from "./asciidoc";
import { aspNetMarkupAdapter } from "./aspnet";
import { cAdapter } from "./c";
import { cargoAdapter } from "./cargo";
import { csharpAdapter } from "./csharp";
import { cssAdapter } from "./css";
import { entityModelAdapter, linqToSqlAdapter, typedDataSetAdapter } from "./designers";
import { dotnetConfigAdapter } from "./dotnetConfig";
import { goAdapter } from "./go";
import { goModAdapter } from "./gomod";
import { htmlAdapter } from "./html";
import { javaAdapter } from "./java";
import { jsonAdapter } from "./json";
import { markdownAdapter } from "./markdown";
import { plainTextAdapter } from "./plainText";
import { pomAdapter } from "./pom";
import { powershellAdapter } from "./powershell";
import { projectAdapter } from "./project";
import { protoAdapter } from "./proto";
import { pyprojectAdapter } from "./pyproject";
import { pythonAdapter } from "./python";
import { restructuredTextAdapter } from "./restructuredText";
import { rubyAdapter } from "./ruby";
import { rustAdapter } from "./rust";
import { solutionAdapter } from "./solution";
import { sqlAdapter } from "./sql";
import { xamlAdapter } from "./xaml";

/**
 * Set of workspace-relative file paths for cross-file reference resolution.
 *
 * @remarks
 * Used by adapters like JSON to resolve string values to known workspace files
 * without filesystem crawling. The index is built by the discovery phase before
 * analysis begins. Built by the generator, it also answers each path's
 * archetype under the workspace's own configuration (`archetypeOf`), so that a
 * reader telling a test from working code reads the workspace's overrides and
 * sample roots, and carries the run's reads of its files (`readingOf`,
 * `isBinary`; `workspaceFiles.ts`), so that every reader, and every table a
 * reader builds from many files, takes a file's text from the one read of the
 * run, by handing this index to `readSourceText`. An index made otherwise, as a
 * test's, has neither, and its reader reads the disk. It is the run's own
 * object: what a reader keeps of a run is kept by it (a `WeakMap` keyed by it).
 */
export type WorkspaceFileIndex = Set<string> & {
  archetypeOf?: (path: string) => LiveDocumentationArchetype;
  /** Optional per-run persistent extraction cache for pure per-file extracted facts. */
  extractionCache?: RunExtractionCache;
} & Partial<WorkspaceReads> & Partial<WorkspaceListing>;

/**
 * Contract for a language-specific source analyser.
 *
 * Each adapter declares the files it handles, by extension or by exact name,
 * and provides an `analyze` method that extracts public symbols,
 * dependencies, and other structured metadata from a single source file. The
 * adapter registry ({@link analyzeWithLanguageAdapters}) dispatches to the
 * first adapter whose `fileNames` include the file's name, otherwise to the
 * first whose `extensions` include its extension, and otherwise to the first
 * whose `readsName` takes the name.
 */
export interface LanguageAdapter {
  /** Short identifier for this adapter (e.g. `"csharp"`, `"python"`). */
  readonly id: string;
  /** Lowercase file extensions this adapter handles, including the dot (e.g. `[".cs"]`). */
  readonly extensions: readonly string[];
  /**
   * Exact file names this adapter handles (e.g. `["Cargo.toml"]`), for a file
   * known by its name rather than its extension: a manifest whose extension
   * (`.toml`, `.xml`, `.mod`) would claim every file of that format.
   */
  readonly fileNames?: readonly string[];
  /** Whether the adapter handles a file of this name, for files known by a name that varies (`LICENSE`, `LICENSE-MIT`, `COPYING.txt`). */
  readonly readsName?: (fileName: string) => boolean;
  analyze(input: {
    absolutePath: string;
    workspaceRoot: string;
    /**
     * Optional index of workspace file paths for cross-file reference resolution.
     * Adapters that need to resolve string references (like JSON) use this to
     * validate targets without filesystem crawling.
     */
    fileIndex?: WorkspaceFileIndex;
    /**
     * The workspace symbol index, present on the main pass and absent while
     * the index itself is being built. An adapter that matches a call to the
     * file serving it, by route, address, procedure or table, looks here.
     */
    symbolIndex?: WorkspaceSymbolIndex;
  }): Promise<SourceAnalysisResult | null>;
}

/** Every language adapter, in the order they are asked: the first whose file names include a file's name reads it, else the first whose extensions include its extension, else the first that takes its name. */
export const LANGUAGE_ADAPTERS: readonly LanguageAdapter[] = [
  asciidocAdapter,
  cAdapter,
  cargoAdapter,
  csharpAdapter,
  aspNetMarkupAdapter,
  cssAdapter,
  dotnetConfigAdapter,
  entityModelAdapter,
  goAdapter,
  goModAdapter,
  htmlAdapter,
  javaAdapter,
  jsonAdapter,
  linqToSqlAdapter,
  markdownAdapter,
  plainTextAdapter,
  pomAdapter,
  powershellAdapter,
  projectAdapter,
  protoAdapter,
  pyprojectAdapter,
  pythonAdapter,
  restructuredTextAdapter,
  rubyAdapter,
  rustAdapter,
  solutionAdapter,
  sqlAdapter,
  typedDataSetAdapter,
  xamlAdapter
];

/**
 * Attempts to analyse a source file using the configured language adapters.
 *
 * @param options.absolutePath - Absolute path to the source file under inspection.
 * @param options.workspaceRoot - Workspace root, forwarded to adapters that need relative paths.
 * @param options.fileIndex - Optional set of workspace file paths for cross-file resolution.
 *
 * @returns Analyzer output when an adapter reads the file by its name or its extension, otherwise `null`.
 */
export async function analyzeWithLanguageAdapters(options: {
  absolutePath: string;
  workspaceRoot: string;
  fileIndex?: WorkspaceFileIndex;
  symbolIndex?: WorkspaceSymbolIndex;
}): Promise<SourceAnalysisResult | null> {
  const fileName = path.basename(options.absolutePath);
  const extension = path.extname(fileName).toLowerCase();
  const adapter = LANGUAGE_ADAPTERS.find((candidate) => candidate.fileNames?.includes(fileName))
    ?? (extension ? LANGUAGE_ADAPTERS.find((candidate) => candidate.extensions.includes(extension)) : undefined)
    ?? LANGUAGE_ADAPTERS.find((candidate) => candidate.readsName?.(fileName));
  return adapter ? adapter.analyze(options) : null;
}
