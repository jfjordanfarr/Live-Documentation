/**
 * Links scripts that ask the page for an element by its id (`getElementById`,
 * `querySelector("#...")`, jQuery's `$("#...")`) to nearby HTML, Web Forms, and
 * Razor files that declare those ids. An id handed through a function or a
 * constant of the script is read as if written in the call (`writtenText.ts`).
 * An id the text does not fix, or that several pages hold and none of them loads
 * the script, is said and never guessed.
 *
 * Reads calls from the TypeScript AST and strips comments from candidate markup
 * so commented-out examples never emit edges. Search stays bounded to nearby
 * parent and view directories, and generator runs filter candidates through
 * `fileIndex` so excluded or gitignored pages cannot be linked.
 */

import ts from "typescript";

import path from "../../tooling/enginePath";
import { normalizeWorkspacePath } from "../../tooling/pathUtils";
import { readSourceText, type SourceReads, throwIfMachineFailure } from "../../tooling/sourceText";
import { folderChildren, type ListedFiles } from "../../tooling/workspaceProbes";
import { markupWithoutComments } from "../adapters/aspnet";
import type { DependencyEntry } from "../core";
import type { SourceNotice } from "../coreTypes";
import { ScriptText } from "./writtenText";

interface DomDependencyParams {
  absolutePath: string;
  workspaceRoot: string;
  /** The parsed script, from which the calls are read, so that none a comment holds is. */
  sourceFile: ts.SourceFile;
  /** The files selected for this scan, with the run's reads of them; absent for standalone source analysis. */
  fileIndex?: ReadonlySet<string> & SourceReads & ListedFiles;
}

const CANDIDATE_EXTENSIONS = [".aspx", ".ascx", ".master", ".cshtml", ".razor", ".html", ".htm"] as const;
const MAX_PARENT_ASCENT = 3;
const MAX_DIRECTORY_SCAN_DEPTH = 2;
const DESCENDABLE_DIRECTORY_NAMES = new Set([
  "pages",
  "views",
  "shared",
  "components",
  "partials",
  "wwwroot",
  "areas"
]);

type Extension = (typeof CANDIDATE_EXTENSIONS)[number];

type FileContentCache = Map<string, string | null>;

/**
 * Scans a code file for `document.getElementById` / `querySelector('#...')`
 * calls and attempts to locate nearby markup files (`.html`, `.cshtml`, etc.)
 * that define those DOM IDs, returning dependency entries. With a workspace
 * file index, only selected markup can become a dependency; without one,
 * standalone analysis keeps the nearby-file search. The calls are read from
 * the script's syntax tree and the ids from the markup with its comments
 * written over, so that neither is read inside a comment (the comment guard
 * of 2026-11-21, `commentGuard.test.ts`; until then both were patterns over
 * the raw text).
 */
export async function inferDomDependencies(params: DomDependencyParams): Promise<DependencyEntry[]> {
  const { dependencies } = await resolveDomDependenciesFromSelectors({
    selectors: collectDomSelectors(params.sourceFile).ids,
    absolutePath: params.absolutePath,
    workspaceRoot: params.workspaceRoot,
    fileIndex: params.fileIndex
  });
  return dependencies;
}

/**
 * Resolves previously extracted DOM ID selectors against nearby markup files in the current workspace.
 *
 * @remarks
 * An id one page holds is that page's. An id several hold is linked to those of them that load the script; when none
 * does, which page the script runs in is not in the text, so the id is returned in `several` and linked to none. Until
 * 2026-12-23 it was linked to all: FCKeditor's `fck_link.js` was drawn to the dialogs for images and for Flash, and
 * each controller of BlogEngine would have been drawn to the nine views that hold a `form`.
 */
export async function resolveDomDependenciesFromSelectors(params: {
  selectors: readonly string[];
  absolutePath: string;
  workspaceRoot: string;
  fileIndex?: ReadonlySet<string> & SourceReads & ListedFiles;
}): Promise<{ dependencies: DependencyEntry[]; several: string[] }> {
  const several: string[] = [];
  if (params.selectors.length === 0) {
    return { dependencies: [], several };
  }

  const fileCache: FileContentCache = new Map();
  const nearbyFiles = gatherNearbyMarkupFiles(params.absolutePath, params.workspaceRoot, params.fileIndex);
  const fileIndex = params.fileIndex;
  const candidateFiles = fileIndex
    ? nearbyFiles.filter((absolute) => fileIndex.has(normalizeWorkspacePath(path.relative(params.workspaceRoot, absolute))))
    : nearbyFiles;
  const discovered = new Map<string, { entry: DependencyEntry; symbols: Set<string> }>();

  for (const elementId of params.selectors) {
    const holders = await locateMarkupFilesForId({
      elementId,
      scriptName: path.basename(params.absolutePath),
      candidateFiles,
      workspaceRoot: params.workspaceRoot,
      fileCache,
      reads: fileIndex
    });
    const targets = holders.length > 1 ? holders.filter((holder) => holder.loadsScript) : holders;
    if (targets.length === 0 && holders.length > 0) several.push(elementId);

    for (const { page: resolvedPath } of targets) {
      const key = `${resolvedPath}`;
      const dependency: DependencyEntry = {
        specifier: resolvedPath,
        resolvedPath,
        symbols: [],
        kind: "import"
      };

      const bucket = discovered.get(key) ?? { entry: dependency, symbols: new Set<string>() };
      bucket.symbols.add(elementId);
      discovered.set(key, bucket);
    }
  }

  const dependencies: DependencyEntry[] = [];
  for (const bucket of discovered.values()) {
    if (bucket.symbols.size > 0) {
      bucket.entry.symbols = Array.from(bucket.symbols).sort();
    }
    dependencies.push(bucket.entry);
  }

  return { dependencies, several };
}

/** Why an id has no link: what the script asks for is known only as it runs, or in another file. */
export const UNFIXED_ELEMENT_ID = "ids of page elements the script's text does not fix, left unlinked";

/** Why an id has no link: several pages near the script hold an element of that id, and none of them loads the script. */
export const SEVERAL_PAGES_HOLD_ID = "ids of page elements several pages hold, left unlinked";

/** The ids a script asks the page for, and what stands in the script where the text does not fix one. */
export interface DomSelectors {
  ids: string[];
  unfixed: string[];
}

/** The notices of the ids a script asks for that have no link. */
export function elementIdNotices(unfixed: readonly string[], several: readonly string[]): SourceNotice[] {
  return [
    ...unfixed.map((subject) => ({ reason: UNFIXED_ELEMENT_ID, subject })),
    ...several.map((subject) => ({ reason: SEVERAL_PAGES_HOLD_ID, subject }))
  ];
}

/**
 * The ids the script asks the page for: what each `document.getElementById(…)` is given, and each
 * `document.querySelector(…)` and `$(…)` whose text begins with `#`, after its `#`; `document` being the name itself or
 * a property of that name (`window.document`). A selector that is not yet known to begin with `#` may ask for anything
 * and says nothing.
 */
export function collectDomSelectors(sourceFile: ts.SourceFile): DomSelectors {
  const ids = new Set<string>();
  const unfixed = new Set<string>();
  const script = new ScriptText(sourceFile);
  const jquery = new Map<ts.Node | undefined, boolean>([[undefined, true]]);
  /** `$` is jQuery unless the script makes its own: `const $ = cheerio.load(page)`, `function $(id) { … }`. */
  const isJquery = (name: ts.Identifier): boolean => {
    const made = script.declarationOf(name);
    if (!jquery.has(made)) jquery.set(made, ts.isParameter(made!) || /jquery/iu.test((ts.findAncestor(made, ts.isImportDeclaration) ?? made!).getText()));
    return jquery.get(made)!;
  };
  /** What a called function takes to find an element: its id, or a selector. */
  const asksFor = (callee: ts.Expression): "id" | "selector" | undefined => {
    if (ts.isIdentifier(callee)) return (callee.text === "$" || callee.text === "jQuery") && isJquery(callee) ? "selector" : undefined;
    if (!ts.isPropertyAccessExpression(callee) || !isDocument(callee.expression)) return undefined;
    return callee.name.text === "getElementById" ? "id" : callee.name.text === "querySelector" ? "selector" : undefined;
  };
  const visit = (node: ts.Node): void => {
    const asks = ts.isCallExpression(node) ? asksFor(node.expression) : undefined;
    const [argument] = asks ? (node as ts.CallExpression).arguments : [];
    if (argument && !ts.isSpreadElement(argument)) {
      const { texts, open } = script.writtenFor(argument);
      for (const text of texts) {
        const id = asks === "id" ? sanitiseId(text) : text.startsWith("#") ? sanitiseId(text.slice(1)) : undefined;
        if (id) ids.add(id);
      }
      for (const { at, before } of open) if (asks === "id" || before.startsWith("#")) unfixed.add(standsAt(at));
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return { ids: [...ids], unfixed: [...unfixed] };
}

/** What stands where the text stops saying an id: a parameter with its function, `readHidden(id)`, or the expression as written, at most 80 characters. */
function standsAt(node: ts.Node): string {
  let text = node.getText();
  if (ts.isParameter(node)) {
    const holder = node.parent;
    const named = holder.name ?? (ts.isVariableDeclaration(holder.parent) ? holder.parent.name : undefined);
    text = named ? `${named.getText()}(${node.name.getText()})` : node.name.getText();
  }
  const line = text.replace(/\s+/gu, " ").trim();
  return line.length > 80 ? `${line.slice(0, 79)}…` : line;
}

function isDocument(node: ts.Expression): boolean {
  return (ts.isIdentifier(node) && node.text === "document") || (ts.isPropertyAccessExpression(node) && node.name.text === "document");
}

function sanitiseId(raw: string | undefined): string | undefined {
  if (!raw) {
    return undefined;
  }
  const trimmed = raw.trim();
  return trimmed ? trimmed : undefined;
}

/** The near pages that hold an element of the id, in the order given, and whether each loads the script by its file's name. */
async function locateMarkupFilesForId(args: {
  elementId: string;
  scriptName: string;
  candidateFiles: string[];
  workspaceRoot: string;
  fileCache: FileContentCache;
  reads: SourceReads | undefined;
}): Promise<Array<{ page: string; loadsScript: boolean }>> {
  const matches: Array<{ page: string; loadsScript: boolean }> = [];

  const searchPattern = buildAttributePattern(args.elementId);
  // `<script src="…/portal.js?v=2">`, and Web Forms' `<asp:ScriptReference Path="~/Scripts/portal.js">`.
  const loadPattern = new RegExp(`\\b(?:src|path)\\s*=\\s*["'](?:[^"']*[\\\\/])?${escapeRegex(args.scriptName)}["'?#]`, "iu");

  for (const absoluteFile of args.candidateFiles) {
    const content = await readFileCached(absoluteFile, args.fileCache, args.reads);
    if (!content) {
      continue;
    }

    if (!searchPattern.test(content)) {
      continue;
    }

    const page = normalizeWorkspacePath(path.relative(args.workspaceRoot, absoluteFile));
    matches.push({ page, loadsScript: loadPattern.test(content) });
  }

  return matches;
}

function gatherNearbyMarkupFiles(sourceFile: string, workspaceRoot: string, listed: ListedFiles | undefined): string[] {
  const directories = gatherCandidateDirectories(sourceFile, workspaceRoot);
  const files = new Set<string>();
  const visitedDirs = new Set<string>();
  const queue: Array<{ dir: string; depth: number }> = directories.map((dir) => ({
    dir,
    depth: 0
  }));

  while (queue.length > 0) {
    const { dir, depth } = queue.shift()!;
    if (visitedDirs.has(dir)) {
      continue;
    }
    visitedDirs.add(dir);

    // What the folder holds, from the run's listing (2026-11-22; before, the disk's own entries).
    const entries = folderChildren(dir, listed);
    if (!entries) {
      continue;
    }

    for (const name of entries.files) {
      const extension = path.extname(name).toLowerCase() as Extension;
      if (CANDIDATE_EXTENSIONS.includes(extension)) {
        files.add(path.join(dir, name));
      }
    }

    if (depth >= MAX_DIRECTORY_SCAN_DEPTH) {
      continue;
    }

    for (const name of entries.folders) {
      if (!shouldDescendIntoDirectory(name)) {
        continue;
      }

      queue.push({
        dir: path.join(dir, name),
        depth: depth + 1
      });
    }
  }

  return Array.from(files);
}

function shouldDescendIntoDirectory(directoryName: string): boolean {
  const normalized = directoryName.toLowerCase();
  if (normalized.startsWith(".")) {
    return false;
  }
  if (["node_modules", "dist", "build", "out", "bin", "obj"].includes(normalized)) {
    return false;
  }
  return DESCENDABLE_DIRECTORY_NAMES.has(normalized);
}

function gatherCandidateDirectories(sourceFile: string, workspaceRoot: string): string[] {
  const candidates: string[] = [];
  const workspaceAbsolute = path.resolve(workspaceRoot);
  let current = path.resolve(path.dirname(sourceFile));

  for (let depth = 0; depth <= MAX_PARENT_ASCENT; depth += 1) {
    if (current.startsWith(workspaceAbsolute)) {
      candidates.push(current);
    }

    if (current === workspaceAbsolute) {
      break;
    }

    const parent = path.dirname(current);
    if (parent === current) {
      break;
    }
    current = parent;
  }

  return candidates;
}

/** The attribute that gives an element its id: `id="x"` or `ID='x'`, never `data-id="x"`, with the value's case as written. */
function buildAttributePattern(elementId: string): RegExp {
  return new RegExp(`(?<![\\w:.-])[iI][dD]\\s*=\\s*(["'])${escapeRegex(elementId)}\\1`, "u");
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** A markup file's text with its comments written over, so that an element a comment holds is no element; null when it cannot be read. */
async function readFileCached(filePath: string, cache: FileContentCache, reads: SourceReads | undefined): Promise<string | null> {
  if (cache.has(filePath)) {
    const cached = cache.get(filePath);
    return cached === undefined ? null : cached;
  }

  try {
    const content = markupWithoutComments(filePath, await readSourceText(filePath, reads));
    cache.set(filePath, content);
    return content;
  } catch (error) {
    throwIfMachineFailure(error);
    cache.set(filePath, null);
    return null;
  }
}
