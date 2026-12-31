/**
 * Pure host-driven file discovery and symbol indexing for Live Documentation.
 *
 * @remarks
 * Written 2026-11-24 for Step 8 of the road to one engine for a page and a command line
 * (`docs/architecture/engine-and-hosts.md`, section 6): separates the pure host-driven discovery core from Node's
 * default disk and git hosts (`discovery.ts`). Every folder listing and `.gitignore` read goes through `host`, and
 * git is consulted only when `host.git` is supplied; when `host.git` is absent (as in a browser page), discovery
 * judges by the workspace's root `.gitignore` (through `leaveOut.ts`) or by an explicit `leaveOut` list, without
 * importing `node:child_process`, `node:process`, `gitIgnored.ts`, `gitUtils.ts`, or `nodeHost.ts`.
 *
 * @module
 */

import { comparePaths, type NestedRepository } from "@live-documentation/stored-form";

import { STORED_FORM_FILENAME, type LiveDocumentationConfig } from "../config/liveDocumentationConfig";
import path from "../tooling/enginePath";
import { fromGitignores, leaveOut, type IgnoreFileText, type LeaveOut, type LeaveOutInput } from "../tooling/leaveOut";
import type { WalkLeftOut } from "../tooling/leaveOutModel";
import { normalizeWorkspacePath } from "../tooling/pathUtils";
import { decodeSourceText, throwIfMachineFailure } from "../tooling/sourceText";
import type { FileHost, FolderEntries, GitIgnoreAnswer, GitIgnores, GitUnanswered, WorkspaceReads } from "../tooling/workspaceFiles";
import { canMatchUnderAny, compileGlobPatterns, walkWorkspace, type UnreadableFolder, type WalkedFile } from "../tooling/workspaceWalk";
import { analyzeWithLanguageAdapters, type WorkspaceFileIndex } from "./adapters";
import { matchesPathPattern } from "./archetype";
import { anchorReExports, computePublicSymbolHeadingInfo } from "./compose";
import { SUPPORTED_SCRIPT_EXTENSIONS } from "./coreConstants";
import type {
  DeclaredEntry,
  DependencyEntry,
  PublicSymbolEntry,
  ReExportedSymbolInfo,
  ResolvedSymbolLocation,
  SqlEngine,
  TestFacts,
  WcfListenerMeta,
  WorkspaceEntryIndex,
  WorkspaceSymbolIndex,
  WorkspaceTestIndex
} from "./coreTypes";
import { augmentWithReExportedSymbols } from "./dependencies";
import { withGrpc } from "./grpc";
import { getTsFileFacts, resolveTsDependencies } from "./tsFileFacts";

// ============================================================================
// Discovery Options
// ============================================================================

/** Options for discovering target source files and workspace documents through an explicit {@link FileHost}. */
export interface DiscoverWithHostOptions {
  workspaceRoot: string;
  config: LiveDocumentationConfig;
  include: Set<string>;
  changedOnly: boolean;
  /** The host through which discovery lists folders, reads `.gitignore`, and optionally queries git. */
  host: FileHost;
  /** Optional shared per-run file reads so `.gitignore` is never read more than once in a scan. */
  reads?: WorkspaceReads;
  /**
   * Optional explicit leave-out pattern list (the owner's one list). When provided, it decides folder pruning and file
   * filtering directly on the host listing, bypassing git ignore rules.
   */
  leaveOut?: LeaveOutInput;
  /**
   * Told when the rule for no git judges what git should have: every file, where git could not be asked in the
   * repository that holds the workspace, or some, reached through a link that git does not ignore to a folder that is
   * not a repository's top, or in a folder holding a `.git` that git could not be asked about or said nothing of. Never
   * told of the files that lie in no repository, where the rule for no git is the rule.
   */
  warn?: (message: string) => void;
  /** Optional progress callback notified with the cumulative count of listed files as folders are walked. */
  onListed?: (count: number) => void;
}

/** Options for discovering target source files and workspace documents (Node defaults `host` when omitted). */
export interface DiscoverOptions extends Omit<DiscoverWithHostOptions, "host"> {
  /** What discovery lists folders and reads `.gitignore` through; defaults to the Node disk and git host. */
  host?: FileHost;
}

/** Result of {@link discoverWorkspaceTargetFilesWithHost}: the kept files and a predicate answering whether a path was left out. */
export interface DiscoveredTargets {
  files: string[];
  /** True when the scan's active leave-out, exclude, gitignore, or never-documented rules left this workspace-relative path out. */
  isLeftOut: (relativePath: string) => boolean;
  /**
   * What the walk left out by git's ignore rules and by the configuration's `exclude`, counted and never named, for
   * the scan's head. Absent where a leave-out list decided: what a list left out is counted with the list
   * (`leftOutRecord`), by whoever gave it.
   */
  leftOut?: WalkLeftOut;
  /** Non-ignored nested repositories and submodules in strict `comparePaths` order; omitted when empty. */
  nestedRepositories?: NestedRepository[];
}

// ============================================================================
// Plain-Text .gitignore Hierarchy & .gitmodules Parsing
// ============================================================================

const BIDI = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u;
const GIT_SHA = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/u;

/** True when `candidate` is a canonical non-empty workspace-relative path accepted by `stored-form`'s `checkPath`. */
function isSafeRelativeRepoPath(candidate: string): boolean {
  if (candidate === "" || candidate.startsWith("/") || candidate.includes("\\") || candidate.includes("\0")) return false;
  if (/^[A-Za-z]:/u.test(candidate) || /^file:/iu.test(candidate) || BIDI.test(candidate)) return false;
  return candidate.split("/").every((segment) => segment !== "" && segment !== "." && segment !== ".." && segment !== ".git");
}

function stripGitConfigComment(value: string): string {
  let inQuotes = false;
  for (let i = 0; i < value.length; i += 1) {
    const ch = value[i];
    if (ch === "\\" && inQuotes) {
      i += 1;
      continue;
    }
    if (ch === "\"") {
      inQuotes = !inQuotes;
    } else if (!inQuotes && (ch === "#" || ch === ";")) {
      return value.slice(0, i);
    }
  }
  return value;
}

function unquoteGitConfigValue(value: string): string | undefined {
  if (value === "") return undefined;
  if (!value.includes("\"")) return value;
  let out = "";
  let inQuotes = false;
  for (let i = 0; i < value.length; i += 1) {
    const ch = value[i];
    if (ch === "\\") {
      const next = value[i + 1];
      if (next === undefined) return undefined;
      out += next;
      i += 1;
    } else if (ch === "\"") {
      inQuotes = !inQuotes;
    } else {
      out += ch;
    }
  }
  return inQuotes ? undefined : out;
}

/**
 * Extracts normalized, safe workspace-relative submodule paths from the plain text of a `.gitmodules` file.
 * Reads only `path = ...` entries inside `[submodule "..."]` sections; ignores URLs, other keys, inline comments,
 * and any absolute, backslash, `.git`, or `..` traversal path.
 */
export function parseGitmodulesPaths(text: string): Set<string> {
  const paths = new Set<string>();
  let inSubmodule = false;
  const lines = (text.startsWith("\uFEFF") ? text.slice(1) : text).split(/\r?\n/u);
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed === "" || trimmed.startsWith("#") || trimmed.startsWith(";")) continue;
    if (trimmed.startsWith("[")) {
      inSubmodule = /^\[\s*submodule\s+"(?:\\.|[^"\\])*"\s*\]\s*(?:[#;].*)?$/iu.test(trimmed);
      continue;
    }
    if (!inSubmodule) continue;
    const match = /^path\s*=\s*(.*)$/iu.exec(trimmed);
    if (!match) continue;
    const unquoted = unquoteGitConfigValue(stripGitConfigComment(match[1]).trim());
    if (unquoted === undefined) continue;
    const normalized = unquoted.replace(/^(?:\.\/)+/u, "").replace(/\/+$/u, "");
    if (isSafeRelativeRepoPath(normalized)) paths.add(normalized);
  }
  return paths;
}

/**
 * True when `relative` (forward-slash workspace-relative file path) is named directly in `changedPaths` or lies
 * beneath a directory entry in `changedPaths` (such as a `160000` submodule or untracked nested repository).
 */
export function matchesChangedPath(relative: string, changedPaths: ReadonlySet<string>): boolean {
  if (changedPaths.has(relative)) return true;
  for (let slash = relative.indexOf("/"); slash !== -1; slash = relative.indexOf("/", slash + 1)) {
    const prefix = relative.slice(0, slash);
    if (changedPaths.has(prefix) || changedPaths.has(`${prefix}/`)) return true;
  }
  return false;
}

/** Lazily loaded plain-text `.gitignore` rules compiled across the folder hierarchy via `fromGitignores` and `leaveOut`. */
interface PlainGitignoreRules {
  /** Ensures every `.gitignore` listed in `known` from `""` down through `folder` is loaded. */
  loadAncestors(folder: string, known: ReadonlySet<string>): Promise<void>;
  /** Probes and loads any `.gitignore` from `""` down through `folder` directly via `host` (for symlink targets outside walked globs). */
  loadAncestorsDirect(folder: string): Promise<void>;
  /** Ensures the root `.gitignore` is loaded when not ruled absent by `rootFiles`. */
  loadRoot(rootFiles: ReadonlySet<string> | undefined): Promise<void>;
  /** Compiled decider over all loaded `.gitignore` files, or `null` when none exist. */
  decider(): LeaveOut | null;
}

/**
 * Reads plain-text `.gitignore` files through `host` (or `reads`) and compiles them into one `LeaveOut` decider via
 * {@link fromGitignores} and {@link leaveOut}, shared identically by CLI and browser scans.
 *
 * @throws On any machine failure (`EACCES`, `EMFILE`, etc.) or unreadable non-text `.gitignore` file so a scan never
 * silently falls back to looser ignore rules (fails closed).
 */
function createPlainGitignoreRules(
  workspaceRoot: string,
  host: FileHost,
  reads: WorkspaceReads | undefined,
  ignoreCase: boolean
): PlainGitignoreRules {
  const attempted = new Set<string>();
  const loaded = new Map<string, string>();
  let compiled: LeaveOut | null = null;
  let dirty = false;

  const loadFile = async (relativePath: string): Promise<void> => {
    if (attempted.has(relativePath)) return;
    attempted.add(relativePath);
    const absolutePath = path.join(workspaceRoot, relativePath);
    try {
      let reading;
      if (reads) {
        reading = await reads.readingOf(absolutePath);
      } else {
        reading = decodeSourceText(await host.read(absolutePath));
      }
      if (reading.encoding === "unread") {
        throw new Error(`cannot read ${relativePath} as text (${reading.reason}), so the scan cannot tell what it leaves out.`);
      }
      loaded.set(relativePath, reading.text);
      dirty = true;
    } catch (error) {
      throwIfMachineFailure(error);
      if (error instanceof Error && error.message.startsWith(`cannot read ${relativePath} as text (`)) throw error;
      // Absent `.gitignore` (ENOENT) or invalid name: nothing to add.
    }
  };

  return {
    loadRoot: async (rootFiles) => {
      if (rootFiles !== undefined && !rootFiles.has(".gitignore")) return;
      await loadFile(".gitignore");
    },
    loadAncestors: async (folder, known) => {
      if (known.has(".gitignore")) await loadFile(".gitignore");
      if (folder === "") return;
      for (let slash = folder.indexOf("/"); ; slash = folder.indexOf("/", slash + 1)) {
        const prefix = slash === -1 ? folder : folder.slice(0, slash);
        const ignorePath = `${prefix}/.gitignore`;
        if (known.has(ignorePath)) await loadFile(ignorePath);
        if (slash === -1) break;
      }
    },
    loadAncestorsDirect: async (folder) => {
      await loadFile(".gitignore");
      if (folder === "") return;
      for (let slash = folder.indexOf("/"); ; slash = folder.indexOf("/", slash + 1)) {
        const prefix = slash === -1 ? folder : folder.slice(0, slash);
        await loadFile(`${prefix}/.gitignore`);
        if (slash === -1) break;
      }
    },
    decider: () => {
      if (loaded.size === 0) return null;
      if (dirty) {
        const files: IgnoreFileText[] = [...loaded.entries()].map(([filePath, text]) => ({ path: filePath, text }));
        compiled = leaveOut({ list: fromGitignores(files).lines.join("\n"), ignoreCase });
        dirty = false;
      }
      return compiled;
    }
  };
}

/** Reads and parses root `.gitmodules` through `host` (or `reads`) when present; fails closed on machine errors. */
async function readGitmodulesPaths(
  workspaceRoot: string,
  hasRootGitmodules: boolean,
  host: FileHost,
  reads: WorkspaceReads | undefined
): Promise<Set<string>> {
  if (!hasRootGitmodules) return new Set();
  const absolutePath = path.join(workspaceRoot, ".gitmodules");
  try {
    const reading = reads ? await reads.readingOf(absolutePath) : decodeSourceText(await host.read(absolutePath));
    return reading.encoding === "unread" ? new Set() : parseGitmodulesPaths(reading.text);
  } catch (error) {
    throwIfMachineFailure(error);
    return new Set();
  }
}

interface ObservedFolder {
  hasGit: boolean;
  hasContent: boolean;
}

function recordObservedFolder(
  observed: Map<string, ObservedFolder>,
  relativeFolder: string,
  entries: FolderEntries,
  insideLink: boolean
): ObservedFolder | undefined {
  if (relativeFolder === "" || insideLink) return undefined;
  const hasGit = entries.files.includes(".git") || entries.folders.includes(".git");
  const hasContent = entries.files.some((name) => name !== ".git")
    || entries.folders.some((name) => name !== ".git")
    || (entries.linkedFolders?.some((name) => name !== ".git") ?? false);
  const info: ObservedFolder = { hasGit, hasContent };
  observed.set(relativeFolder, info);
  return info;
}

function buildNestedRepositories(args: {
  observed: ReadonlyMap<string, ObservedFolder>;
  gitmodulesPaths: ReadonlySet<string>;
  outerSubmodules: ReadonlyMap<string, string> | null;
  patterns: readonly string[];
  isFolderLeftOut: (relative: string) => boolean;
}): NestedRepository[] {
  const { observed, gitmodulesPaths, outerSubmodules, patterns, isFolderLeftOut } = args;
  const candidates = new Set<string>();
  for (const [rel, info] of observed) {
    if (info.hasGit) candidates.add(rel);
  }
  for (const rel of gitmodulesPaths) candidates.add(rel);
  if (outerSubmodules) {
    for (const rel of outerSubmodules.keys()) candidates.add(rel);
  }
  if (candidates.size === 0) return [];
  const compiled = compileGlobPatterns(patterns);
  const out: NestedRepository[] = [];
  for (const rel of candidates) {
    if (!isSafeRelativeRepoPath(rel)) continue;
    if (isFolderLeftOut(rel)) continue;
    const info = observed.get(rel);
    if (!info && !canMatchUnderAny(rel, compiled)) continue;
    const kind: NestedRepository["kind"] = (outerSubmodules?.has(rel) || gitmodulesPaths.has(rel)) ? "submodule" : "nested";
    const state: NestedRepository["state"] = (info?.hasGit || info?.hasContent) ? "initialized" : "empty";
    const rawSha = outerSubmodules?.get(rel);
    const pinnedSha = rawSha !== undefined && GIT_SHA.test(rawSha) ? rawSha : undefined;
    out.push(pinnedSha !== undefined ? { path: rel, kind, state, pinnedSha } : { path: rel, kind, state });
  }
  out.sort((a, b) => comparePaths(a.path, b.path));
  return out;
}

// ============================================================================
// File Discovery
// ============================================================================

/**
 * Dependency resolution files written by package and environment managers,
 * by name. Discovery keeps lock files outside the documented source set,
 * whatever the globs or an include name.
 */
const LOCK_FILE_NAMES: ReadonlySet<string> = new Set([
  "package-lock.json",
  "npm-shrinkwrap.json",
  "devcontainer-lock.json",
  ".devcontainer-lock.json",
  "yarn.lock",
  "pnpm-lock.yaml",
  "bun.lock",
  "bun.lockb",
  "Cargo.lock",
  "composer.lock",
  "poetry.lock",
  "uv.lock",
  "Pipfile.lock",
  "Gemfile.lock",
  "Package.resolved",
  "packages.lock.json",
  ".terraform.lock.hcl",
  "Chart.lock",
  "pubspec.lock",
  "go.sum"
]);

/** Prose document suffixes not parsed as first-class Markdown files: reStructuredText and AsciiDoc. */
const NON_MARKDOWN_DOCUMENT_SUFFIXES: ReadonlySet<string> = new Set([".rst", ".adoc", ".asciidoc"]);

/** The suffixes of documents, prose written for people to read: markdown, reStructuredText and AsciiDoc. */
const DOCUMENT_SUFFIXES: ReadonlySet<string> = new Set([".md", ".markdown", ...NON_MARKDOWN_DOCUMENT_SUFFIXES]);

/**
 * The plain-text documents a repository conventionally holds, by name, with
 * no extension or `.txt`: a readme, a licence and its kin (`LICENSE-MIT`,
 * `COPYING`, `NOTICE`), a changelog, the authors, how to contribute. Anything
 * with another extension (`license.ts`, `readme-generator.ts`) is not one of them.
 */
const DOCUMENT_NAME = /^(?:readme|licen[cs]e|unlicense|copying|notice|changelog|authors|contributing)(?:[-_][a-z0-9-]+(?:\.[0-9]+)*)?(?:\.txt)?$/iu;

/**
 * True for a non-Markdown document: reStructuredText, AsciiDoc ({@link NON_MARKDOWN_DOCUMENT_SUFFIXES}),
 * or a plain-text document by its conventional name ({@link DOCUMENT_NAME}). Markdown files (`.md`, `.markdown`)
 * are first-class scanned files under the `document` archetype.
 */
function isNonMarkdownDocument(name: string): boolean {
  const dot = name.lastIndexOf(".");
  return (dot > 0 && NON_MARKDOWN_DOCUMENT_SUFFIXES.has(name.slice(dot).toLowerCase())) || DOCUMENT_NAME.test(name);
}

/**
 * True for a document: a file whose suffix says it is prose for people
 * ({@link DOCUMENT_SUFFIXES}), or a plain-text document by its conventional
 * name ({@link DOCUMENT_NAME}).
 */
function isDocument(name: string): boolean {
  const dot = name.lastIndexOf(".");
  return (dot > 0 && DOCUMENT_SUFFIXES.has(name.slice(dot).toLowerCase())) || DOCUMENT_NAME.test(name);
}

/** Generated output paths inside the configured docs root that discovery never scans. */
interface GeneratedOutputs {
  folders: string[];
  files: string[];
}

/**
 * The derived output folders (`<docsRoot>/history`, `<docsRoot>/cache`) and scan file (`<docsRoot>/scan.fpk`)
 * inside the workspace, excluding only derived outputs so tracked files anywhere else — including historical
 * committed artifacts under `<docsRoot>` during history replay — remain visible.
 */
function generatedOutputsOf(workspaceRoot: string, config: LiveDocumentationConfig): GeneratedOutputs {
  const docsRoot = docsRootWithin(workspaceRoot, config);
  if (docsRoot === undefined) {
    return { folders: [], files: [] };
  }
  const historyDir = normalizeWorkspacePath(path.join(docsRoot, "history"));
  const cacheDir = normalizeWorkspacePath(path.join(docsRoot, "cache"));
  const scanFile = normalizeWorkspacePath(path.join(docsRoot, STORED_FORM_FILENAME));
  return {
    folders: [historyDir, cacheDir],
    files: [scanFile]
  };
}

/**
 * True for a file no configuration can have documented. These are product
 * rules, applied to every match whether a configured glob or an include named
 * it, and nothing switches them off:
 *
 * - `.git` at any depth: the repository's own store.
 * - `node_modules` at any depth: installed packages, not the project's source.
 * - Derived Live Documentation outputs inside the configured docs root: the stored scan
 *   (`<root>/scan.fpk`), the extraction cache (`<root>/cache`), and the history store
 *   (`<root>/history`). Any tracked files elsewhere under `<root>` are discovered normally.
 * - Lock files, by name: {@link LOCK_FILE_NAMES}.
 * - Non-Markdown prose documents ({@link isNonMarkdownDocument}): `.rst`, `.adoc`, `.asciidoc`, and
 *   conventional plain-text documents (`LICENSE`, `COPYING`, `NOTICE`, `CHANGELOG`, `AUTHORS`,
 *   `CONTRIBUTING`, extensionless `README`). Markdown files (`.md`, `.markdown`) are scanned as
 *   first-class `document` files.
 *
 * @param relativePath - Workspace-relative path with forward slashes.
 * @param outputs - Derived output folders and files inside the configured docs root.
 */
function isNeverDocumented(relativePath: string, outputs: GeneratedOutputs): boolean {
  const segments = relativePath.split("/");
  if (segments.includes(".git") || segments.includes("node_modules")) {
    return true;
  }
  const name = segments[segments.length - 1];
  if (LOCK_FILE_NAMES.has(name) || isNonMarkdownDocument(name)) {
    return true;
  }
  return outputs.folders.some((folder) => withinFolder(relativePath, folder)) || outputs.files.includes(relativePath);
}

/**
 * The configured docs root as a workspace-relative path, however the
 * configuration spells it (`.live-documentation`, `./.live-documentation/`, an absolute path), or
 * `undefined` when it is not a folder within the workspace: the workspace
 * itself, or somewhere outside it.
 */
export function docsRootWithin(workspaceRoot: string, config: Pick<LiveDocumentationConfig, "root">): string | undefined {
  const relative = normalizeWorkspacePath(path.relative(workspaceRoot, path.resolve(workspaceRoot, config.root)));
  if (relative === "" || relative === ".." || relative.startsWith("../") || path.isAbsolute(relative)) {
    return undefined;
  }
  return relative;
}

/**
 * Locates workspace files that should receive Live Documentation generation using an explicit {@link FileHost}.
 * Uses `host.git` when supplied; otherwise judges by the workspace's root `.gitignore` (via `leaveOut.ts`) or an
 * explicit `options.leaveOut` list.
 */
export async function discoverWorkspaceTargetFilesWithHost(options: DiscoverWithHostOptions): Promise<DiscoveredTargets> {
  const patterns = options.include.size > 0 ? Array.from(options.include) : options.config.glob;
  const outputs = generatedOutputsOf(options.workspaceRoot, options.config);
  const { kept, isLeftOut, leftOut, nestedRepositories } = await walkedAndKept({
    workspaceRoot: options.workspaceRoot,
    patterns,
    neverWalkedFolders: outputs.folders,
    considers: (entry) => !isNeverDocumented(entry.relative, outputs),
    neverDocumented: (relative) => isNeverDocumented(relative, outputs),
    config: options.config,
    host: options.host,
    reads: options.reads,
    leaveOutInput: options.leaveOut,
    needRootRulesForLeftOut: true,
    collectNestedRepositories: true,
    warn: options.warn,
    onListed: options.onListed
  });
  const extra = {
    ...(leftOut ? { leftOut } : {}),
    ...(nestedRepositories && nestedRepositories.length > 0 ? { nestedRepositories } : {})
  };
  if (!options.changedOnly) {
    return { files: kept.map((entry) => entry.absolute), isLeftOut, ...extra };
  }
  if (!options.host.git) {
    throw new Error(`Cannot use --changed in ${options.workspaceRoot}: this host has no Git access.`);
  }
  const changed = await options.host.git.changedFiles(options.workspaceRoot);
  return {
    files: kept.filter((entry) => matchesChangedPath(entry.relative, changed)).map((entry) => entry.absolute),
    isLeftOut,
    ...extra
  };
}

/**
 * Locates workspace files that should receive Live Documentation generation using an explicit {@link FileHost},
 * returning only the sorted absolute paths.
 */
export async function discoverTargetFilesWithHost(options: DiscoverWithHostOptions): Promise<string[]> {
  return (await discoverWorkspaceTargetFilesWithHost(options)).files;
}

/**
 * Discovers the workspace's prose documents ({@link isDocument}) using an explicit {@link FileHost},
 * held to the same leave-out, git, and configuration rules as source files.
 *
 * @returns Workspace-relative paths with forward slashes, sorted.
 */
export async function discoverDocumentsWithHost(
  options: Pick<DiscoverWithHostOptions, "workspaceRoot" | "config" | "host" | "reads" | "leaveOut" | "warn">
): Promise<string[]> {
  const outputs = generatedOutputsOf(options.workspaceRoot, options.config);
  const { kept } = await walkedAndKept({
    workspaceRoot: options.workspaceRoot,
    patterns: ["**/*"],
    neverWalkedFolders: outputs.folders,
    considers: (entry) => {
      const segments = entry.relative.split("/");
      return !segments.includes(".git") && !segments.includes("node_modules") && isDocument(segments[segments.length - 1]);
    },
    neverDocumented: (relative) => {
      const segments = relative.split("/");
      return segments.includes(".git")
        || segments.includes("node_modules")
        || outputs.folders.some((folder) => withinFolder(relative, folder))
        || outputs.files.includes(relative);
    },
    config: options.config,
    host: options.host,
    reads: options.reads,
    leaveOutInput: options.leaveOut,
    warn: options.warn
  });
  return kept.map((entry) => entry.relative);
}

/** True when `relative` is `folder` itself or lies beneath `folder/`. */
function withinFolder(relative: string, folder: string | undefined): boolean {
  return folder !== undefined && (relative === folder || relative.startsWith(`${folder}/`));
}

/** True when `relative` itself or any ancestor folder prefix matches `predicate` (checking `""` first when `includeRoot` is set). */
function anyFolderPrefix(relative: string, predicate: (prefix: string) => boolean, includeRoot = false): boolean {
  if (includeRoot && predicate("")) return true;
  if (relative === "") return false;
  for (let slash = relative.indexOf("/"); ; slash = relative.indexOf("/", slash + 1)) {
    const prefix = slash === -1 ? relative : relative.slice(0, slash);
    if (predicate(prefix)) return true;
    if (slash === -1) break;
  }
  return false;
}

function isNeverWalkedFolder(relative: string, neverWalkedFolders: readonly string[]): boolean {
  return anyFolderPrefix(
    relative,
    (prefix) => {
      const name = prefix.slice(prefix.lastIndexOf("/") + 1);
      return name === ".git" || name === "node_modules" || neverWalkedFolders.some((folder) => withinFolder(prefix, folder));
    }
  );
}

function buildRealTargetMap(files: readonly WalkedFile[], ignoreCase: boolean): Map<string, string> {
  const targets = new Map<string, string>();
  for (const entry of files) {
    if (entry.realRelative !== undefined) {
      targets.set(ignoreCase ? entry.relative.toLowerCase() : entry.relative, entry.realRelative);
    }
  }
  return targets;
}

/**
 * The files the patterns match that `considers` takes and the active leave-out / git / configuration rules keep,
 * found via a top-down walk over `host.entries()` that never enters ignored, excluded, or never-documented folders.
 */
async function walkedAndKept(args: {
  workspaceRoot: string;
  patterns: readonly string[];
  neverWalkedFolders: readonly string[];
  considers: (entry: WalkedFile) => boolean;
  neverDocumented: (relative: string) => boolean;
  config: LiveDocumentationConfig;
  host: FileHost;
  reads: WorkspaceReads | undefined;
  leaveOutInput: LeaveOutInput | undefined;
  /** Whether the caller consumes `isLeftOut` for withholding (loads root `.gitignore` as a pattern fallback for synthetic paths absent from disk). */
  needRootRulesForLeftOut?: boolean;
  /** Whether to collect non-ignored nested repositories and submodules from `.git`, `.gitmodules`, and `host.git.submodules`. */
  collectNestedRepositories?: boolean;
  warn?: (message: string) => void;
  onListed?: (count: number) => void;
}): Promise<{ kept: WalkedFile[]; isLeftOut: (relativePath: string) => boolean; leftOut?: WalkLeftOut; nestedRepositories?: NestedRepository[] }> {
  const { workspaceRoot, patterns, neverWalkedFolders, considers, neverDocumented, config, host, reads, leaveOutInput, needRootRulesForLeftOut, collectNestedRepositories, warn, onListed } = args;

  const hostWithListingProgress = (): FileHost => {
    if (!onListed) return host;
    let listed = 0;
    return {
      ...host,
      entries: async (folder) => {
        const result = await host.entries(folder);
        listed += result.files.length;
        onListed(listed);
        return result;
      }
    };
  };

  // Explicit leave-out list path (the owner's one list): bypasses git completely and prunes folders before listing.
  if (leaveOutInput !== undefined) {
    const ownOutput = [...(leaveOutInput.ownOutput ?? []), ...neverWalkedFolders];
    const decider = leaveOut({ ...leaveOutInput, ownOutput });
    const ignoreCase = leaveOutInput.ignoreCase;
    const excluded = (relative: string): boolean => config.exclude.some((pattern) => matchesPathPattern(relative, pattern, ignoreCase));
    const excludedWhole = (folder: string): boolean =>
      folder !== "" && config.exclude.some((pattern) => [`${folder}/\0`, `${folder}/\0/\0`].every((probe) => matchesPathPattern(probe, pattern, ignoreCase)));
    const observed = new Map<string, ObservedFolder>();
    let hasRootGitmodules = false;
    const found = await walkWorkspace({
      workspaceRoot,
      host: hostWithListingProgress(),
      patterns,
      shouldEnter: (relative, realRelative) => {
        if (relative === "") return true;
        if (isNeverWalkedFolder(relative, neverWalkedFolders)) return false;
        if (decider.folder(relative).prunable) return false;
        if (excludedWhole(relative)) return false;
        if (realRelative !== undefined) {
          if (isNeverWalkedFolder(realRelative, neverWalkedFolders)) return false;
          if (anyFolderPrefix(realRelative, (prefix) => decider.folder(prefix).prunable || excludedWhole(prefix))) return false;
        }
        return true;
      },
      onFolder: collectNestedRepositories
        ? (relative, entries, insideLink) => {
            if (relative === "" && entries.files.includes(".gitmodules")) hasRootGitmodules = true;
            recordObservedFolder(observed, relative, entries, insideLink);
          }
        : undefined
    });
    const blocked = found.unreadable.find(({ relative, realRelative }) => {
      const ownBlocked = decider.folder(relative).kept && !excludedWhole(relative);
      if (!ownBlocked) return false;
      if (realRelative === undefined) return true;
      return !anyFolderPrefix(realRelative, (prefix) => !decider.folder(prefix).kept || excludedWhole(prefix));
    });
    if (blocked) {
      throw new Error(`cannot read the folder ${blocked.absolute} (${blocked.error.message}), and the scan cannot tell that everything in it would be left out: make it readable, add ${blocked.relative}/ to the leave-out list, or name ${blocked.relative}/** in the configuration's exclude.`, { cause: blocked.error });
    }
    const realTargets = buildRealTargetMap(found.files, ignoreCase);
    const isSingleLeftOut = (relative: string): boolean =>
      neverDocumented(relative) || excluded(relative) || !decider.file(relative).kept;
    const isLeftOut = (relative: string): boolean => {
      if (isSingleLeftOut(relative)) return true;
      const target = realTargets.get(ignoreCase ? relative.toLowerCase() : relative);
      return target !== undefined && isSingleLeftOut(target);
    };
    const kept = found.files.filter(considers).filter(({ relative, realRelative }) =>
      decider.file(relative).kept
      && !excluded(relative)
      && (realRelative === undefined || !isSingleLeftOut(realRelative))
    );
    let nestedRepositories: NestedRepository[] | undefined;
    if (collectNestedRepositories) {
      const gitmodulesPaths = await readGitmodulesPaths(workspaceRoot, hasRootGitmodules, host, reads);
      const outerSubmodules = host.git?.submodules?.(workspaceRoot) ?? null;
      const isFolderLeftOut = (relative: string): boolean => {
        const segments = relative.split("/");
        if (segments.includes(".git") || segments.includes("node_modules")) return true;
        for (let end = 1; end <= segments.length; end += 1) {
          const prefix = segments.slice(0, end).join("/");
          if (neverWalkedFolders.some((folder) => withinFolder(prefix, folder))) return true;
          if (excludedWhole(prefix) || !decider.folder(prefix).kept) return true;
        }
        return false;
      };
      const built = buildNestedRepositories({ observed, gitmodulesPaths, outerSubmodules, patterns, isFolderLeftOut });
      if (built.length > 0) nestedRepositories = built;
    }
    return { kept, isLeftOut, ...(nestedRepositories ? { nestedRepositories } : {}) };
  }

  // Standard path: `host.git` when present, else root `.gitignore` read through the host and judged by `leaveOut.ts`.
  const gitHost = host.git;
  const ignoreCase = gitHost !== undefined && (config.exclude.length > 0 || !gitHost.liesInNoRepository(workspaceRoot)) && gitHost.ignoresCase(workspaceRoot);
  const excluded = (relative: string): boolean => config.exclude.some((pattern) => matchesPathPattern(relative, pattern, ignoreCase));
  const excludedWhole = (folder: string): boolean =>
    folder !== "" && config.exclude.some((pattern) => [`${folder}/\0`, `${folder}/\0/\0`].every((probe) => matchesPathPattern(probe, pattern, ignoreCase)));

  // The tool's own output is no part of what a scan says it left out. The scan makes that folder, so a count of it
  // would make a folder's first scan differ from its second, and `generate --check` fail after the first `generate`.
  // A folder that holds the output folder is passed over for the same reason: the scan may have made it too.
  const docsRoot = docsRootWithin(workspaceRoot, config);
  const ownOutput = (folder: string): boolean => docsRoot !== undefined && (withinFolder(folder, docsRoot) || (folder !== "" && withinFolder(docsRoot, folder)));

  const plainRules = createPlainGitignoreRules(workspaceRoot, host, reads, ignoreCase);
  const isOutsideOuter = (gitHere: GitIgnores | null, relative: string): boolean => {
    if (gitHere === null) return true;
    const verdict = gitHere.answer([relative]);
    return verdict.unjudged.has(relative) || verdict.outside.has(relative);
  };

  /** One walk, and the folders it did not look inside: those git ignores whole, and those the configuration excludes whole. */
  const doWalk = async (pruningHere: GitIgnores | null) => {
    const unread = pruningHere?.folders;
    const whole = { ignored: 0, excluded: 0 };
    const gitignorePaths = new Set<string>();
    const observed = new Map<string, ObservedFolder>();
    const nestedRoots = new Set<string>();
    let hasRootGitmodules = false;
    const isInsideNested = (relative: string): boolean => {
      for (const root of nestedRoots) {
        if (relative.startsWith(`${root}/`)) return true;
      }
      return false;
    };
    const found = await walkWorkspace({
      workspaceRoot,
      host: hostWithListingProgress(),
      patterns,
      shouldEnter: (relative, realRelative) => {
        if (unread?.has(relative)) {
          if (!ownOutput(relative)) whole.ignored += 1;
          return false;
        }
        if (relative === "") return true;
        if (isNeverWalkedFolder(relative, neverWalkedFolders)) return false;
        if (excludedWhole(relative)) {
          if (!ownOutput(relative)) whole.excluded += 1;
          return false;
        }
        if (pruningHere === null || isInsideNested(relative) || isOutsideOuter(pruningHere, relative)) {
          const decider = plainRules.decider();
          if (decider && decider.folder(relative).prunable) {
            if (!ownOutput(relative)) whole.ignored += 1;
            return false;
          }
        }
        if (realRelative !== undefined) {
          if (unread && anyFolderPrefix(realRelative, (prefix) => unread.has(prefix), true)) return false;
          if (isNeverWalkedFolder(realRelative, neverWalkedFolders)) return false;
          if (anyFolderPrefix(realRelative, excludedWhole)) return false;
          if (pruningHere === null || isInsideNested(realRelative) || isOutsideOuter(pruningHere, realRelative)) {
            const decider = plainRules.decider();
            if (decider && anyFolderPrefix(realRelative, (prefix) => decider.folder(prefix).prunable)) return false;
          }
        }
        return true;
      },
      onFolder: async (relative, entries, insideLink) => {
        if (relative === "" && entries.files.includes(".gitmodules")) hasRootGitmodules = true;
        if (entries.files.includes(".gitignore")) {
          gitignorePaths.add(relative === "" ? ".gitignore" : `${relative}/.gitignore`);
        }
        const info = recordObservedFolder(observed, relative, entries, insideLink);
        if (info?.hasGit && relative !== "") nestedRoots.add(relative);
        if (pruningHere === null || insideLink || info?.hasGit || isInsideNested(relative) || isOutsideOuter(pruningHere, relative)) {
          await plainRules.loadAncestors(relative, gitignorePaths);
        }
      }
    });
    return { found, whole, gitignorePaths, observed, hasRootGitmodules };
  };

  let unanswered: GitUnanswered | undefined;
  const told = (why: GitUnanswered): void => {
    unanswered = why;
  };
  const pruning = gitHost ? gitHost.ignores(workspaceRoot, told) : null;
  let walk = await doWalk(pruning);
  // Judged by a listing taken after the walk, so that a folder a build made while the walk ran is judged as git judges
  // it now. Where a folder left unread is not ignored whole by that listing, or it fails, the walk is made again with
  // that listing's folders unread, or whole, for plain-text `.gitignore` rules.
  const judging = pruning && gitHost ? gitHost.ignores(workspaceRoot, told) : null;
  const unread = [...(pruning?.folders ?? [])];
  if (unread.length > 0 && judging?.answer(unread).ignored.size !== unread.length) {
    walk = await doWalk(judging);
  }
  const { found, whole, gitignorePaths, observed, hasRootGitmodules } = walk;
  if (!judging && unanswered) {
    warn?.(`git could not be asked what it ignores in ${workspaceRoot}${pruning ? " after the walk" : ""} (${unanswered.reason}): plain-text .gitignore files are read instead, by which a file the repository tracks may be left out, and what .git/info/exclude or global excludes hide is still scanned; mend git, or name it in the configuration's exclude.`);
  }
  const realTargets = buildRealTargetMap(found.files, ignoreCase);
  const { kept, isLeftOut, isFolderIgnored, dropped } = await keptByGitAndConfiguration({
    considered: found.files.filter((entry) => considers(entry) && (entry.realRelative === undefined || !neverDocumented(entry.realRelative))),
    unreadable: found.unreadable,
    rootFiles: found.rootFiles,
    gitignorePaths,
    plainRules,
    realTargets,
    ignoreCase,
    excluded,
    excludedWhole,
    ownOutput,
    neverDocumented,
    gitIgnoresHere: judging,
    needRootRulesForLeftOut: needRootRulesForLeftOut === true,
    warn
  });
  let nestedRepositories: NestedRepository[] | undefined;
  if (collectNestedRepositories) {
    const gitmodulesPaths = await readGitmodulesPaths(workspaceRoot, hasRootGitmodules, host, reads);
    const outerSubmodules = judging !== null ? (gitHost?.submodules?.(workspaceRoot) ?? null) : null;
    const isFolderLeftOut = (relative: string): boolean => {
      const segments = relative.split("/");
      if (segments.includes(".git") || segments.includes("node_modules")) return true;
      for (let end = 1; end <= segments.length; end += 1) {
        const prefix = segments.slice(0, end).join("/");
        if (neverWalkedFolders.some((folder) => withinFolder(prefix, folder))) return true;
        if (excludedWhole(prefix) || isFolderIgnored(prefix)) return true;
      }
      return false;
    };
    const built = buildNestedRepositories({ observed, gitmodulesPaths, outerSubmodules, patterns, isFolderLeftOut });
    if (built.length > 0) nestedRepositories = built;
  }
  return {
    kept,
    isLeftOut,
    leftOut: {
      gitIgnore: { files: dropped.ignored, folders: whole.ignored + dropped.ignoredFolders },
      configurationExclude: { files: dropped.excluded, folders: whole.excluded + dropped.excludedFolders, patterns: config.exclude.length }
    },
    ...(nestedRepositories ? { nestedRepositories } : {})
  };
}

/**
 * Files in the order of their workspace-relative paths with forward slashes, by UTF-16 code unit, whatever the platform
 * spells their absolute paths with: on Windows a backslash sorts after the digits and the capitals, where a slash sorts
 * before them, so an order of absolute paths put `Shop.Data2\` before `Shop.Data\`, the reverse of Linux. The order is
 * the one in which files register their symbols, so it must not depend on the platform.
 */
export function inWorkspaceOrder<T extends { relative: string }>(files: T[]): T[] {
  return files.sort((a, b) => (a.relative < b.relative ? -1 : a.relative > b.relative ? 1 : 0));
}

async function keptByGitAndConfiguration(args: {
  considered: readonly WalkedFile[];
  unreadable: readonly UnreadableFolder[];
  rootFiles: ReadonlySet<string> | undefined;
  gitignorePaths: ReadonlySet<string>;
  plainRules: PlainGitignoreRules;
  realTargets: ReadonlyMap<string, string>;
  ignoreCase: boolean;
  excluded: (relative: string) => boolean;
  excludedWhole: (folder: string) => boolean;
  ownOutput: (folder: string) => boolean;
  neverDocumented: (relative: string) => boolean;
  gitIgnoresHere: GitIgnores | null;
  needRootRulesForLeftOut: boolean;
  warn?: (message: string) => void;
}): Promise<{ kept: WalkedFile[]; isLeftOut: (relativePath: string) => boolean; isFolderIgnored: (relativeFolder: string) => boolean; dropped: { ignored: number; excluded: number; ignoredFolders: number; excludedFolders: number } }> {
  const { considered, unreadable, rootFiles, gitignorePaths, plainRules, realTargets, ignoreCase, excluded, excludedWhole, ownOutput, neverDocumented, gitIgnoresHere, needRootRulesForLeftOut, warn } = args;
  const withTargets = (entries: readonly WalkedFile[]): string[] => {
    const names = new Set<string>();
    for (const entry of entries) {
      names.add(entry.relative);
      if (entry.realRelative !== undefined) names.add(entry.realRelative);
    }
    return [...names];
  };
  const git = gitIgnoresHere?.answer(withTargets(considered)) ?? null;
  const folders = gitIgnoresHere?.answer(withTargets(unreadable)) ?? null;
  const needsPlain = (answer: GitIgnoreAnswer | null): boolean => answer === null || answer.unjudged.size > 0 || answer.outside.size > 0;
  const parentFolderOf = (relative: string): string => {
    const slash = relative.lastIndexOf("/");
    return slash === -1 ? "" : relative.slice(0, slash);
  };
  if (needRootRulesForLeftOut || needsPlain(git) || (unreadable.length > 0 && needsPlain(folders))) {
    await plainRules.loadRoot(rootFiles);
  }
  if (git === null || (unreadable.length > 0 && folders === null)) {
    for (const ignorePath of gitignorePaths) {
      await plainRules.loadAncestors(parentFolderOf(ignorePath), gitignorePaths);
    }
  } else {
    for (const relative of [...(git?.unjudged ?? []), ...(git?.outside ?? [])]) {
      await plainRules.loadAncestors(parentFolderOf(relative), gitignorePaths);
    }
    for (const relative of [...(folders?.unjudged ?? []), ...(folders?.outside ?? [])]) {
      await plainRules.loadAncestors(relative, gitignorePaths);
    }
  }
  // A symlink can lead into a folder outside the walked globs, so probe its target's ancestor `.gitignore` files directly
  // whenever plain-text rules may judge it (gitless, git fallback, or target unjudged/outside outer git).
  for (const entry of considered) {
    if (entry.realRelative !== undefined && (git === null || git.unjudged.has(entry.realRelative) || git.outside.has(entry.realRelative))) {
      await plainRules.loadAncestorsDirect(parentFolderOf(entry.realRelative));
    }
  }
  for (const entry of unreadable) {
    if (entry.realRelative !== undefined && (folders === null || folders.unjudged.has(entry.realRelative) || folders.outside.has(entry.realRelative))) {
      await plainRules.loadAncestorsDirect(entry.realRelative);
    }
  }
  const plainDecider = plainRules.decider();
  const ignored = (answer: GitIgnoreAnswer | null, relative: string, folder: boolean): boolean =>
    answer !== null && !answer.unjudged.has(relative) && !answer.outside.has(relative)
      ? answer.ignored.has(relative)
      : plainDecider !== null && !(folder ? plainDecider.folder(relative).kept : plainDecider.file(relative).kept);
  const entryIgnored = (answer: GitIgnoreAnswer | null, entry: WalkedFile, folder: boolean): boolean =>
    ignored(answer, entry.relative, folder)
    || (entry.realRelative !== undefined && ignored(answer, entry.realRelative, folder));
  if (git !== null && git.unjudged.size > 0) {
    const stillUnjudged = considered
      .filter((entry) => git.unjudged.has(entry.relative) && (entry.realRelative === undefined || !ignored(git, entry.realRelative, false)))
      .map((entry) => entry.relative);
    if (stillUnjudged.length > 0) {
      const [first] = stillUnjudged;
      warn?.(`git cannot say what it ignores of ${stillUnjudged.length} file(s), such as ${first}, reached through a link or in a nested repository: for them plain-text .gitignore files are read instead, so a file a nested repository ignores via .git/info/exclude may still be scanned, and a file it tracks may be left out; name it in the configuration's exclude.`);
    }
  }
  const blocked = unreadable.find((entry) =>
    !entryIgnored(folders, entry, true)
    && !excludedWhole(entry.relative)
    && (entry.realRelative === undefined || !anyFolderPrefix(entry.realRelative, excludedWhole))
  );
  if (blocked) {
    throw new Error(`cannot read the folder ${blocked.absolute} (${blocked.error.message}), and the scan cannot tell that everything in it would be left out: make it readable, have git ignore the folder itself (${blocked.relative}/), or name ${blocked.relative}/** in the configuration's exclude.`, { cause: blocked.error });
  }
  // The files listed and then dropped, and any unreadable folders passed over because an ignore rule or `exclude`
  // leaves everything in them out, counted by the rule that dropped each: an ignore rule first, as it is asked first.
  const dropped = { ignored: 0, excluded: 0, ignoredFolders: 0, excludedFolders: 0 };
  for (const entry of unreadable) {
    if (ownOutput(entry.relative)) continue;
    if (entryIgnored(folders, entry, true)) dropped.ignoredFolders += 1;
    else if (excludedWhole(entry.relative) || (entry.realRelative !== undefined && anyFolderPrefix(entry.realRelative, excludedWhole))) dropped.excludedFolders += 1;
  }
  const kept = considered.filter((entry) => {
    if (entryIgnored(git, entry, false)) {
      dropped.ignored += 1;
      return false;
    }
    if (excluded(entry.relative) || (entry.realRelative !== undefined && excluded(entry.realRelative))) {
      dropped.excluded += 1;
      return false;
    }
    return true;
  });
  const isFolderIgnored = (relative: string): boolean => {
    if (gitIgnoresHere !== null) {
      const verdict = gitIgnoresHere.answer([relative], ignoreCase);
      if (!verdict.unjudged.has(relative) && !verdict.outside.has(relative)) return verdict.ignored.has(relative);
    }
    return plainDecider !== null && !plainDecider.folder(relative).kept;
  };
  // Asked of a path as a kept file writes it, which need not be spelt as the disk's: where git folds case, so does this.
  // `git ls-files --ignored` lists only paths present on disk, so for a path not among the kept files (such as a dotted
  // namespace turned into `Site/zzleftout/index` or a missing import matching `.gitignore`), also consult the loaded
  // plain-text `.gitignore` hierarchy so git-backed scans fail safe just like `--leave-out`.
  const keptPaths = new Set(kept.map((entry) => (ignoreCase ? entry.relative.toLowerCase() : entry.relative)));
  const isSingleLeftOut = (relative: string): boolean => {
    if (neverDocumented(relative) || excluded(relative)) return true;
    if (gitIgnoresHere !== null) {
      const verdict = gitIgnoresHere.answer([relative], ignoreCase);
      if (!verdict.unjudged.has(relative) && !verdict.outside.has(relative) && verdict.ignored.has(relative)) return true;
    }
    if (keptPaths.has(ignoreCase ? relative.toLowerCase() : relative)) return false;
    return plainDecider !== null && !plainDecider.file(relative).kept;
  };
  const isLeftOut = (relative: string): boolean => {
    if (isSingleLeftOut(relative)) return true;
    const target = realTargets.get(ignoreCase ? relative.toLowerCase() : relative);
    return target !== undefined && isSingleLeftOut(target);
  };
  return { kept, isLeftOut, isFolderIgnored, dropped };
}

// ============================================================================
// Index Building
// ============================================================================

/** The indexes the first pass builds: the symbols every file publishes, the files manifests declare as entries, and what readers say exists for the tests. */
export interface WorkspaceIndexes {
  symbols: WorkspaceSymbolIndex;
  entries: WorkspaceEntryIndex;
  /** The readers' facts of which files exist for the tests, for the archetype's rules of tests (`archetype.ts`). */
  tests: WorkspaceTestIndex;
  /**
   * The files whose reading threw in this pass, by absolute path, with what was thrown: none of their symbols is in the
   * index, so the generator names each as a file it could not map, with that error, which the history reads as the
   * machine's or the file's as it reads any other (2026-11-20).
   */
  unmapped: Map<string, unknown>;
}

/**
 * Builds the workspace-wide indexes for cross-Live-Doc resolution in one pass
 * over the target files.
 *
 * @remarks
 * The symbol index maps each exported symbol's name (case-sensitive) to its
 * locations, so that a type reference in one Live Doc links to the type's
 * definition in another; several files may publish one name. The entry index
 * maps each file a manifest declares as an entry (a script it runs, a binary,
 * its main module) to what declares it, so that the file's doc carries the
 * `Entry` line. The test index gathers what readers say exists for the tests
 * where no path shows it (each .NET project and whether it is a test project,
 * Rust's modules compiled for the tests alone, the scripts that create the
 * procedures of a tSQLt test class), so that the file's doc carries its
 * `Archetype` by its language's rule of tests. TypeScript and JavaScript files
 * are read with the built-in parser; every other file is read by its language
 * adapter.
 *
 * Whatever a file throws while it is read, a failure of the machine's (too
 * many open files) or a stack run short, leaves its symbols out and names it in
 * `unmapped` with the error, which the generator carries to its list of files
 * it could not map, as it does a throw of its own per-file pass: there a
 * person's run names the file and goes on, and the history publishes no summary
 * made with a failure of the machine's. Until 2026-11-20 every throw was
 * swallowed, and a symbol whose file failed here was linked to the barrel that
 * re-exports it, with no mark and no warning.
 *
 * @param options.targetFiles - Absolute paths to all files being processed.
 * @param options.workspaceRoot - Absolute path to the workspace root.
 * @param options.fileIndex - The workspace file index, for the adapters that resolve string references.
 */
export async function buildWorkspaceIndexes(options: {
  targetFiles: string[];
  workspaceRoot: string;
  fileIndex?: WorkspaceFileIndex;
  /** Called after each file, with the file just indexed. */
  onProgress?: (done: number, total: number, absolutePath?: string) => void;
}): Promise<WorkspaceIndexes> {
  const index: WorkspaceSymbolIndex = new Map();
  const entries: WorkspaceEntryIndex = new Map();
  const unmapped = new Map<string, unknown>();
  const tests: WorkspaceTestIndex = { projects: new Map(), files: new Set() };
  const testClasses = new Set<string>();
  const testProcedures: Array<{ sourcePath: string; schemas: string[] }> = [];

  const register = (name: string, location: ResolvedSymbolLocation): void => {
    const existing = index.get(name) ?? [];
    existing.push(location);
    index.set(name, existing);
  };

  const total = options.targetFiles.length;
  let done = 0;
  if (total === 0) {
    options.onProgress?.(0, 0);
  }

  for (const absolutePath of options.targetFiles) {
    const sourcePath = normalizeWorkspacePath(
      path.relative(options.workspaceRoot, absolutePath)
    );

    // Try to extract symbols from the file
    let symbols: PublicSymbolEntry[] = [];
    let declares: DeclaredEntry[] = [];
    let reExports: ReExportedSymbolInfo[] = [];
    let exportDependencies: DependencyEntry[] = [];
    let testFacts: TestFacts | undefined;
    let sqlEngine: SqlEngine | undefined;
    let wcfListeners: Record<string, WcfListenerMeta[]> | undefined;
    try {
      const ext = path.extname(absolutePath).toLowerCase();

      // Process JavaScript/TypeScript files with the built-in TypeScript parser (single cached per-file pass)
      if (SUPPORTED_SCRIPT_EXTENSIONS.has(ext)) {
        const facts = await getTsFileFacts(absolutePath, options.workspaceRoot, options.fileIndex);
        symbols = facts.symbols;
        // Preserve providers named by export syntax; bare star exports also publish the peer resolver's anchors.
        if (facts.hasExportWithSpecifier) {
          exportDependencies = (await resolveTsDependencies(facts.rawDependencies, absolutePath, options.workspaceRoot, options.fileIndex))
            .filter(dependency => dependency.kind === "export");
          if (exportDependencies.some(dependency => dependency.reExportAll)) {
            ({ reExports } = await augmentWithReExportedSymbols({
              sourceAbsolute: absolutePath,
              workspaceRoot: options.workspaceRoot,
              dependencies: exportDependencies,
              existingSymbols: symbols,
              reads: options.fileIndex,
              factsOf: (target) => getTsFileFacts(target, options.workspaceRoot, options.fileIndex)
            }));
          }
        }
      } else {
        // Try language-specific adapters for other file types (C#, Java, Python, etc.)
        const adapterResult = await analyzeWithLanguageAdapters({
          absolutePath,
          workspaceRoot: options.workspaceRoot,
          fileIndex: options.fileIndex
        });
        if (adapterResult) {
          symbols = adapterResult.symbols;
          declares = adapterResult.declares ?? [];
          testFacts = adapterResult.tests;
          sqlEngine = adapterResult.sqlEngine;
          wcfListeners = adapterResult.wcfListeners;
        }
      }
      // The services it answers for programs in other languages are names of it too.
      ({ symbols } = await withGrpc({ symbols, dependencies: [] }, absolutePath, options.workspaceRoot, options.fileIndex));
    } catch (error) {
      unmapped.set(absolutePath, error);
      done += 1;
      options.onProgress?.(done, total, absolutePath);
      continue;
    }

    for (const declared of declares) {
      const by = entries.get(declared.file) ?? [];
      by.push({ declarer: sourcePath, reason: declared.reason, ...(declared.name !== undefined ? { name: declared.name } : {}) });
      entries.set(declared.file, by);
    }

    if (testFacts?.project) tests.projects.set(testFacts.project.folder, testFacts.project.test);
    for (const file of testFacts?.files ?? []) tests.files.add(file);
    for (const schema of testFacts?.testClasses ?? []) testClasses.add(schema);
    if (testFacts?.testProcedureSchemas?.length) testProcedures.push({ sourcePath, schemas: testFacts.testProcedureSchemas });

    // Compute heading info for proper anchor slugs
    const headings = computePublicSymbolHeadingInfo(symbols);

    // Register each symbol in the index
    for (const heading of headings) {
      const symbol = heading.symbol;
      const provider = symbol.isReExport ? exportDependencies.find(dependency => dependency.symbols.includes(symbol.name)) : undefined;
      const listeners = symbol.kind === "address" ? wcfListeners?.[symbol.name] : undefined;
      const location: ResolvedSymbolLocation = {
        sourcePath,
        anchor: heading.slug,
        kind: symbol.kind,
        ...(symbol.location ? { line: symbol.location.line } : {}),
        ...(symbol.isReExport ? { isReExport: true } : {}),
        ...(symbol.isGlobal ? { isGlobal: true } : {}),
        ...(sqlEngine ? { sqlEngine } : {}),
        ...(listeners && listeners.length > 0 ? { wcfListeners: listeners } : {}),
        ...(provider?.resolvedPath ? { reExport: {
          sourcePath: provider.resolvedPath,
          exportedName: provider.symbolTargets?.[symbol.name] ?? symbol.name
        } } : {})
      };

      // Register by primary name
      register(symbol.name, location);
      if (symbol.isDefault && symbol.name !== "default") register("default", location);

      // Also register by qualified name if different
      if (symbol.qualifiedName && symbol.qualifiedName !== symbol.name) {
        register(symbol.qualifiedName, location);
      }

      // A name the symbol answers to outside its language, by its own kind, anchored on the symbol: a call matched to a
      // route lands on the action that answers it, a proxy joined to a contract on the interface that declares it.
      const bound = (binding: { name: string; kind: string }, role: "opening" | "contract"): ResolvedSymbolLocation =>
        ({ sourcePath, anchor: heading.slug, kind: binding.kind, binding: role, ...(symbol.location ? { line: symbol.location.line } : {}) });
      for (const opening of symbol.openings ?? []) register(opening.name, bound(opening, "opening"));
      for (const contract of symbol.contracts ?? []) register(contract.name, bound(contract, "contract"));
    }
    // Anchored as the doc's `Re-Exported Symbol Anchors` section anchors them, two that one anchor would name told apart.
    for (const { entry, slug } of anchorReExports(reExports, headings)) {
      register(entry.name, { sourcePath, anchor: slug, kind: entry.kind, isReExport: true,
        ...(entry.sourceModulePath ? { reExport: { sourcePath: entry.sourceModulePath, exportedName: entry.name } } : {}) });
    }

    done += 1;
    options.onProgress?.(done, total, absolutePath);
  }

  // A script that creates a `test…` procedure in a schema some script of the workspace makes a tSQLt test class holds
  // tests: the class may be made in another script than its procedures.
  for (const { sourcePath, schemas } of testProcedures) {
    if (schemas.some((schema) => testClasses.has(schema))) tests.files.add(sourcePath);
  }

  return { symbols: index, entries, tests, unmapped };
}
