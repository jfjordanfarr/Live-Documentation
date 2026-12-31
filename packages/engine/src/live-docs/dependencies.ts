/**
 * Extracts static imports, re-exports, and string-literal `require()` and dynamic
 * `import()` calls from TypeScript/JavaScript ASTs, resolves specifiers to workspace files,
 * and expands bare `export *` chains into re-exported symbol anchors.
 *
 * Resolves relative paths and workspace aliases against the scan's file listing
 * (leaving excluded files unlinked as written) and keeps bare `export * from`
 * distinct from `export * as Name from` so namespace exports never flatten
 * their provider's members.
 */

import ts from "typescript";

import { compareText } from "../tooling/compareText";
import path from "../tooling/enginePath";
import { normalizeWorkspacePath } from "../tooling/pathUtils";
import { readSourceText, type SourceReads, throwIfMachineFailure } from "../tooling/sourceText";
import { type ListedFiles, pathKind } from "../tooling/workspaceProbes";
import { MODULE_RESOLUTION_EXTENSIONS, SUPPORTED_SCRIPT_EXTENSIONS, TYPESCRIPT_SOURCES_FOR } from "./coreConstants";
import type {
  DependencyEntry,
  LocationInfo,
  PublicSymbolEntry,
  ReExportedSymbolInfo
} from "./coreTypes";
import { displayDependencyKey, getNodeLocation } from "./coreUtils";
import { resolveNodePackage } from "./nodePackages";
import { inferScriptKind, collectExportedSymbols } from "./symbolExtraction";
import { resolveConfiguredModule } from "./tsConfig";
import { typeScriptBeyondDepth } from "./typeScriptDepth";

// ============================================================================
// Dependency Collection
// ============================================================================

/** Pure per-file TypeScript/JavaScript import or export dependency before workspace specifier resolution. */
export interface RawTsDependency {
  specifier: string;
  /** Only what the syntax fixes. A static import usually takes its mode from the project at resolution time. */
  mode?: ts.ResolutionMode;
  symbols: string[];
  kind: "import" | "export";
  isTypeOnly?: boolean;
  typeOnlySymbols?: string[];
  reExportAll?: boolean;
  location?: LocationInfo;
  symbolTargets?: Record<string, string>;
}

/**
 * Extracts raw import and re-export declarations and string-literal `require(...)` and dynamic `import(...)` calls from one
 * parsed TypeScript/JavaScript source file without consulting any other workspace file.
 */
export function collectRawDependencies(sourceFile: ts.SourceFile): RawTsDependency[] {
  const raw: RawTsDependency[] = [];

  for (const statement of sourceFile.statements) {
    if (ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier)) {
      const specifier = statement.moduleSpecifier.text;
      const symbols = extractImportNames(statement.importClause);
      const typeOnlySymbols = typedImportNames(statement.importClause);
      const isTypeOnly = statement.importClause
        ? statement.importClause.isTypeOnly || (symbols.length > 0 && typeOnlySymbols.length === symbols.length)
        : undefined;
      raw.push({
        specifier,
        ...(statement.attributes ? { mode: ts.getModeForUsageLocation(sourceFile, statement.moduleSpecifier, {}) } : {}),
        symbols,
        kind: "import",
        ...(isTypeOnly !== undefined ? { isTypeOnly } : {}),
        ...(typeOnlySymbols.length > 0 ? { typeOnlySymbols } : {}),
        location: getNodeLocation(statement, sourceFile)
      });
      continue;
    }

    if (
      ts.isExportDeclaration(statement) &&
      statement.moduleSpecifier &&
      ts.isStringLiteral(statement.moduleSpecifier)
    ) {
      const specifier = statement.moduleSpecifier.text;
      const symbolTargets: Record<string, string> = {};
      const typeOnlySymbols: string[] = [];
      const symbols =
        statement.exportClause && ts.isNamedExports(statement.exportClause)
          ? statement.exportClause.elements.map((element) => {
              const exportedName = element.name.text;
              const originalName = element.propertyName?.text ?? exportedName;
              symbolTargets[exportedName] = originalName;
              if (statement.isTypeOnly || element.isTypeOnly) typeOnlySymbols.push(exportedName);
              return exportedName;
            })
          : [];
      const exportIsTypeOnly = Boolean(
        statement.isTypeOnly ||
          (statement.exportClause &&
            ts.isNamedExports(statement.exportClause) &&
            statement.exportClause.elements.length > 0 &&
            statement.exportClause.elements.every((element) => element.isTypeOnly))
      );
      raw.push({
        specifier,
        ...(statement.attributes ? { mode: ts.getModeForUsageLocation(sourceFile, statement.moduleSpecifier, {}) } : {}),
        symbols,
        kind: "export",
        isTypeOnly: exportIsTypeOnly,
        ...(typeOnlySymbols.length > 0 ? { typeOnlySymbols } : {}),
        reExportAll: !statement.exportClause,
        location: getNodeLocation(statement, sourceFile),
        ...(Object.keys(symbolTargets).length > 0 ? { symbolTargets } : {})
      });
    }
  }

  for (const { node, specifier, symbols } of requiredModules(sourceFile)) {
    raw.push({ specifier, mode: ts.ModuleKind.CommonJS, symbols, kind: "import", location: getNodeLocation(node, sourceFile) });
  }

  for (const call of dynamicImports(sourceFile)) {
    raw.push({
      specifier: call.specifier.text,
      mode: ts.ModuleKind.ESNext,
      symbols: [],
      kind: "import",
      location: getNodeLocation(call.node, sourceFile)
    });
  }

  return raw;
}

/**
 * Resolves raw per-file TypeScript/JavaScript dependencies against the current workspace listing.
 */
export async function resolveTsDependencies(
  rawDependencies: readonly RawTsDependency[],
  absolutePath: string,
  workspaceRoot: string,
  files?: ListedFiles & SourceReads
): Promise<DependencyEntry[]> {
  const entries: DependencyEntry[] = [];
  for (const raw of rawDependencies) {
    const resolvedPath = await resolveDependency(raw.specifier, absolutePath, workspaceRoot, files, raw.mode);
    entries.push({
      specifier: raw.specifier,
      resolvedPath,
      symbols: [...raw.symbols],
      kind: raw.kind,
      ...(raw.isTypeOnly !== undefined ? { isTypeOnly: raw.isTypeOnly } : {}),
      ...(raw.typeOnlySymbols ? { typeOnlySymbols: [...raw.typeOnlySymbols] } : {}),
      ...(raw.reExportAll !== undefined ? { reExportAll: raw.reExportAll } : {}),
      ...(raw.location ? { location: { ...raw.location } } : {}),
      ...(raw.symbolTargets ? { symbolTargets: { ...raw.symbolTargets } } : {})
    });
  }
  entries.sort((a, b) => compareText(displayDependencyKey(a), displayDependencyKey(b)));
  return entries;
}

/**
 * Enumerates import and export dependencies declared within a TypeScript source file.
 *
 * @remarks
 * Relative specifiers are resolved against the workspace using Node-style extension
 * fallbacks so the resulting Live Docs can point to concrete files when possible.
 * A dynamic `import("...")` with a string literal, anywhere in the file, is an
 * import of the whole module, as the compiler records it; one whose argument
 * is computed names nothing the docs can carry.
 *
 * @param params.sourceFile - Parsed source file that acts as the dependency origin.
 * @param params.absolutePath - Absolute path to the origin file, used for resolution.
 * @param params.workspaceRoot - Workspace root for normalising resolved paths.
 *
 * @see resolveDependency
 *
 * @returns A sorted list of dependency entries describing specifiers and imported symbols.
 */
export async function collectDependencies(params: {
  sourceFile: ts.SourceFile;
  absolutePath: string;
  workspaceRoot: string;
  files?: ListedFiles & SourceReads;
}): Promise<DependencyEntry[]> {
  return resolveTsDependencies(
    collectRawDependencies(params.sourceFile),
    params.absolutePath,
    params.workspaceRoot,
    params.files
  );
}

/** Every `import("literal")` call in the file, in source order. */
function dynamicImports(sourceFile: ts.SourceFile): Array<{ node: ts.CallExpression; specifier: ts.StringLiteral }> {
  const calls: Array<{ node: ts.CallExpression; specifier: ts.StringLiteral }> = [];
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const argument = node.arguments[0];
      if (argument && ts.isStringLiteral(argument)) {
        calls.push({ node, specifier: argument });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return calls;
}

/**
 * What a file loads with `require("…")`, anywhere in it, and with TypeScript's `import x = require("…")`. The names it takes
 * out of a package are told, as those of an import are; a file of the scan is linked as a whole, since what a CommonJS file
 * hands out by assignment (`module.exports = …`) is not read as its symbols. Where `require` is a parameter, a bundle or an
 * AMD loader has handed the function one of its own, whose names are not this folder's files. `require.resolve` asks only where
 * something lies.
 */
function requiredModules(sourceFile: ts.SourceFile): { node: ts.Node; specifier: string; symbols: string[] }[] {
  const found: { node: ts.Node; specifier: string; symbols: string[] }[] = [], own = (name: ts.Node): boolean => ts.isIdentifier(name) && name.text === "require";
  const taken = (call: ts.CallExpression): string[] => {
    const { parent } = call;
    if (ts.isPropertyAccessExpression(parent) && parent.expression === call) return [parent.name.text];
    if (!ts.isVariableDeclaration(parent) || !ts.isObjectBindingPattern(parent.name)) return [];
    return parent.name.elements.flatMap(({ propertyName, name, dotDotDotToken }) => { const from = propertyName ?? name; return !dotDotDotToken && (ts.isIdentifier(from) || ts.isStringLiteral(from)) ? [from.text] : []; });
  };
  const visit = (node: ts.Node): void => {
    if (ts.isFunctionLike(node) && node.parameters.some(({ name }) => own(name))) return;
    if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference) && ts.isStringLiteralLike(node.moduleReference.expression)) found.push({ node, specifier: node.moduleReference.expression.text, symbols: [] });
    if (ts.isCallExpression(node) && own(node.expression) && node.arguments.length === 1 && ts.isStringLiteralLike(node.arguments[0])) { const specifier = node.arguments[0].text; found.push({ node, specifier, symbols: /^\.{0,2}\//u.test(specifier) ? [] : taken(node) }); }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return found;
}

/** The names of an import a written `type` marks, each name's own or its statement's, as {@link extractImportNames} names them. */
function typedImportNames(importClause: ts.ImportClause | undefined): string[] {
  if (!importClause) return [];
  if (importClause.isTypeOnly) return extractImportNames(importClause);
  if (!importClause.namedBindings || !ts.isNamedImports(importClause.namedBindings)) return [];
  return importClause.namedBindings.elements.filter((element) => element.isTypeOnly).map((element) => element.propertyName?.text ?? element.name.text);
}

function extractImportNames(importClause: ts.ImportClause | undefined): string[] {
  if (!importClause) {
    return [];
  }

  const names: string[] = [];

  if (importClause.name) {
    names.push(importClause.name.text);
  }

  if (!importClause.namedBindings) {
    return names;
  }

  // Namespace imports (import * as X) cannot be mapped to specific symbols
  // in the target file, so return empty array to produce a whole-file link
  if (ts.isNamespaceImport(importClause.namedBindings)) {
    return names;
  }

  if (ts.isNamedImports(importClause.namedBindings)) {
    for (const element of importClause.namedBindings.elements) {
      const importedName = element.propertyName?.text ?? element.name.text;
      names.push(importedName);
    }
  }

  return names;
}

// ============================================================================
// Dependency Merging
// ============================================================================

/**
 * Merges additional dependency entries into a base list, combining symbols.
 *
 * @param base - The original dependency list
 * @param extras - Additional dependencies to merge
 * @returns A merged, sorted dependency list
 */
export function mergeDependencyEntries(
  base: DependencyEntry[],
  extras: DependencyEntry[]
): DependencyEntry[] {
  if (extras.length === 0) {
    return base;
  }

  const map = new Map<string, DependencyEntry>();

  const keyOf = (entry: DependencyEntry): string => JSON.stringify([
    displayDependencyKey(entry), entry.basis, entry.opening, entry.reExportAll === true, entry.fromSymbol?.kind, entry.fromSymbol?.name
  ]);

  for (const entry of base) {
    const clone = cloneDependency(entry);
    map.set(keyOf(clone), clone);
  }

  for (const entry of extras) {
    const key = keyOf(entry);
    const existing = map.get(key);
    if (existing) {
      for (const symbol of entry.symbols) {
        if (!existing.symbols.includes(symbol)) {
          existing.symbols.push(symbol);
        }
      }
      existing.symbols.sort();

      if (!existing.resolvedPath && entry.resolvedPath) {
        existing.resolvedPath = entry.resolvedPath;
      }

      if (entry.symbolTargets) {
        existing.symbolTargets = mergeSymbolTargets(existing.symbolTargets, entry.symbolTargets);
      }

      if (entry.isTypeOnly && !existing.isTypeOnly) {
        existing.isTypeOnly = entry.isTypeOnly;
      }
      for (const symbol of entry.typeOnlySymbols ?? []) {
        if (!(existing.typeOnlySymbols ??= []).includes(symbol)) existing.typeOnlySymbols.push(symbol);
      }

      if (!existing.location && entry.location) {
        existing.location = { ...entry.location };
      }
      continue;
    }

    map.set(key, cloneDependency(entry));
  }

  const merged = Array.from(map.values());
  merged.sort((a, b) => compareText(displayDependencyKey(a), displayDependencyKey(b)));
  return merged;
}

function cloneDependency(entry: DependencyEntry): DependencyEntry {
  return {
    specifier: entry.specifier,
    resolvedPath: entry.resolvedPath,
    ...(entry.fromSymbol ? { fromSymbol: { ...entry.fromSymbol } } : {}),
    symbols: [...entry.symbols],
    kind: entry.kind,
    isTypeOnly: entry.isTypeOnly,
    ...(entry.typeOnlySymbols ? { typeOnlySymbols: [...entry.typeOnlySymbols] } : {}),
    location: entry.location ? { ...entry.location } : undefined,
    symbolTargets: entry.symbolTargets ? { ...entry.symbolTargets } : undefined,
    reExportAll: entry.reExportAll,
    basis: entry.basis,
    ...(entry.opening ? { opening: entry.opening } : {})
  };
}

function mergeSymbolTargets(
  existing: Record<string, string> | undefined,
  incoming: Record<string, string>
): Record<string, string> {
  if (!existing) {
    return { ...incoming };
  }
  return { ...existing, ...incoming };
}

// ============================================================================
// Dependency Resolution
// ============================================================================

/** Link relative imports by filename, and others through the project's compiler options or as a package of the same workspace. */
export async function resolveDependency(
  specifier: string,
  fromFile: string,
  workspaceRoot: string,
  files?: ListedFiles & SourceReads,
  mode?: ts.ResolutionMode
): Promise<string | undefined> {
  // What a bundler is told after a `?` says how it hands the file over (`./clock.html?raw`), not which file.
  const query = /\?[^?/]*$/u.exec(specifier), asked = query ? specifier.slice(0, query.index) : specifier;
  if (!asked.startsWith(".")) {
    return await resolveConfiguredModule(asked, fromFile, workspaceRoot, files, mode)
      ?? resolveNodePackage(asked, fromFile, workspaceRoot, files, mode);
  }
  const resolved = resolveWithExtensions(path.resolve(path.dirname(fromFile), asked), files);
  return resolved ? normalizeWorkspacePath(path.relative(workspaceRoot, resolved)) : undefined;
}

function candidatePathsFor(basePath: string): string[] {
  const attempts: string[] = [];
  const explicitExt = path.extname(basePath);

  if (MODULE_RESOLUTION_EXTENSIONS.includes(explicitExt)) {
    // "./widget.ts" names that file; "./widget.js" names the TypeScript source it compiles from.
    const stem = basePath.slice(0, basePath.length - explicitExt.length);
    attempts.push(basePath, ...(TYPESCRIPT_SOURCES_FOR[explicitExt] ?? []).map((ext) => `${stem}${ext}`));
  } else {
    // Anything else is a whole file name: "./index.css" is that file, and "./csharp.dependencies" is csharp.dependencies.ts, not csharp.ts.
    if (explicitExt) attempts.push(basePath);
    for (const ext of MODULE_RESOLUTION_EXTENSIONS) {
      attempts.push(`${basePath}${ext}`);
    }
    for (const ext of MODULE_RESOLUTION_EXTENSIONS) {
      attempts.push(path.join(basePath, `index${ext}`));
    }
  }

  return attempts;
}

function resolveWithExtensions(basePath: string, files?: ListedFiles): string | undefined {
  for (const candidate of candidatePathsFor(basePath)) {
    if (pathKind(candidate, files) === "file") {
      return candidate;
    }
  }

  return undefined;
}

// ============================================================================
// Re-Export Symbol Collection
// ============================================================================

/**
 * Checks if DOM dependency inference should run for a file type.
 */
export function shouldInferDomDependencies(extension: string): boolean {
  switch (extension) {
    case ".ts":
    case ".tsx":
    case ".js":
    case ".jsx":
      return true;
    default:
      return false;
  }
}

/**
 * Augments symbol list with re-exported symbols from star exports.
 *
 * For pure barrel files (no existing symbols), re-exports are returned in the
 * `reExports` array rather than being added to `symbols`. This ensures:
 * - The "Public Symbols" section correctly shows no declared symbols
 * - The "Re-Exported Symbol Anchors" section lists what the barrel re-exports
 * - Precision metrics remain accurate (re-exports aren't declared in the file)
 *
 * @param params - Parameters for augmentation
 * @returns Object containing augmented symbols and re-export info
 */
export async function augmentWithReExportedSymbols(params: {
  sourceAbsolute: string;
  workspaceRoot: string;
  dependencies: DependencyEntry[];
  existingSymbols: PublicSymbolEntry[];
  /** The run's reads, so that a provider behind `export *` is read through the run's one read of it. */
  reads?: SourceReads & ListedFiles;
  /** Optional shared per-file TypeScript fact provider so providers behind `export *` are never re-parsed. */
  factsOf?: (absolutePath: string) => Promise<{ symbols: PublicSymbolEntry[]; rawDependencies: RawTsDependency[] }>;
}): Promise<{ symbols: PublicSymbolEntry[]; reExports: ReExportedSymbolInfo[] }> {
  if (!params.dependencies.some((entry) => entry.reExportAll)) {
    return { symbols: params.existingSymbols, reExports: [] };
  }

  const reExports = await collectReExportStarSymbols({
    sourceAbsolute: params.sourceAbsolute,
    workspaceRoot: params.workspaceRoot,
    dependencies: params.dependencies,
    existingSymbols: params.existingSymbols,
    reads: params.reads,
    factsOf: params.factsOf
  });

  if (reExports.length === 0) {
    return { symbols: params.existingSymbols, reExports: [] };
  }

  // Always return re-exports in the dedicated array. For pure barrel files
  // (existingSymbols.length === 0), this ensures the Public Symbols section
  // correctly shows "No public symbols detected" while the Re-Exported Symbol
  // Anchors section displays the re-exported API surface.
  return { symbols: params.existingSymbols, reExports };
}

async function collectReExportStarSymbols(params: {
  sourceAbsolute: string;
  workspaceRoot: string;
  dependencies: DependencyEntry[];
  existingSymbols: PublicSymbolEntry[];
  reads?: SourceReads & ListedFiles;
  factsOf?: (absolutePath: string) => Promise<{ symbols: PublicSymbolEntry[]; rawDependencies: RawTsDependency[] }>;
}): Promise<ReExportedSymbolInfo[]> {
  const results: ReExportedSymbolInfo[] = [];
  const seen = new Set(params.existingSymbols.map((entry) => entry.name));
  const cache = new Map<string, PublicSymbolEntry[]>();

  for (const dependency of params.dependencies) {
    if (!dependency.reExportAll || !dependency.resolvedPath) continue;

    const targetAbsolute = path.resolve(params.workspaceRoot, dependency.resolvedPath);
    const stack = new Set<string>([path.resolve(params.sourceAbsolute)]);
    const exportedSymbols = await gatherExportedSymbolsFromFile({
      absolutePath: targetAbsolute,
      workspaceRoot: params.workspaceRoot,
      cache,
      stack,
      reads: params.reads,
      factsOf: params.factsOf
    });

    if (!exportedSymbols.length) {
      continue;
    }

    for (const symbol of exportedSymbols) {
      if (!symbol.name || symbol.isDefault || seen.has(symbol.name)) {
        continue;
      }

      results.push({
        name: symbol.name,
        kind: symbol.kind,
        isTypeOnly: symbol.isTypeOnly,
        location: dependency.location ?? { line: 1, character: 1 },
        sourceModulePath: dependency.resolvedPath
      });
      seen.add(symbol.name);
    }
  }

  return results;
}

async function gatherExportedSymbolsFromFile(params: {
  absolutePath: string;
  workspaceRoot: string;
  cache: Map<string, PublicSymbolEntry[]>;
  stack: Set<string>;
  reads?: SourceReads & ListedFiles;
  factsOf?: (absolutePath: string) => Promise<{ symbols: PublicSymbolEntry[]; rawDependencies: RawTsDependency[] }>;
}): Promise<PublicSymbolEntry[]> {
  const normalized = path.resolve(params.absolutePath);

  if (params.cache.has(normalized)) {
    return params.cache.get(normalized)!;
  }

  if (params.stack.has(normalized)) {
    return [];
  }

  params.stack.add(normalized);

  const extension = path.extname(normalized).toLowerCase();
  if (!SUPPORTED_SCRIPT_EXTENSIONS.has(extension)) {
    params.stack.delete(normalized);
    params.cache.set(normalized, []);
    return [];
  }

  let directSymbols: PublicSymbolEntry[];
  let dependencies: DependencyEntry[];
  if (params.factsOf) {
    try {
      const facts = await params.factsOf(normalized);
      directSymbols = facts.symbols;
      dependencies = await resolveTsDependencies(facts.rawDependencies, normalized, params.workspaceRoot, params.reads);
    } catch (error) {
      throwIfMachineFailure(error);
      params.stack.delete(normalized);
      params.cache.set(normalized, []);
      return [];
    }
  } else {
    let content: string;
    try {
      content = await readSourceText(normalized, params.reads);
    } catch (error) {
      // A file that cannot be read is read as exporting nothing, but a failure of the machine's (too many open files, a
      // file Windows holds) is no property of the file and is thrown, so that no summary is made with it (`processMark.ts`).
      throwIfMachineFailure(error);
      params.stack.delete(normalized);
      params.cache.set(normalized, []);
      return [];
    }

    const scriptKind = inferScriptKind(extension);
    const sourceFile = ts.createSourceFile(
      normalized,
      content,
      ts.ScriptTarget.Latest,
      true,
      scriptKind
    );
    // A provider behind `export *` may be a file the analysis pass never parses (one the configuration excludes, say).
    typeScriptBeyondDepth(sourceFile);

    directSymbols = collectExportedSymbols(sourceFile);
    dependencies = await collectDependencies({
      sourceFile,
      absolutePath: normalized,
      workspaceRoot: params.workspaceRoot,
      files: params.reads
    });
  }

  const aggregated: PublicSymbolEntry[] = [...directSymbols];

  for (const dependency of dependencies) {
    if (!dependency.reExportAll || !dependency.resolvedPath) {
      continue;
    }

    const childAbsolute = path.resolve(params.workspaceRoot, dependency.resolvedPath);
    const nested = await gatherExportedSymbolsFromFile({
      absolutePath: childAbsolute,
      workspaceRoot: params.workspaceRoot,
      cache: params.cache,
      stack: params.stack,
      reads: params.reads,
      factsOf: params.factsOf
    });

    for (const entry of nested) {
      if (!entry.name || entry.isDefault) {
        continue;
      }
      if (!aggregated.some((candidate) => candidate.name === entry.name)) {
        aggregated.push(entry);
      }
    }
  }

  params.stack.delete(normalized);
  params.cache.set(normalized, aggregated);
  return aggregated;
}
