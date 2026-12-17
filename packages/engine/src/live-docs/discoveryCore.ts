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

import { STORED_FORM_FILENAME, type LiveDocumentationConfig } from "../config/liveDocumentationConfig";
import path from "../tooling/enginePath";
import { fromGitignores, leaveOut, type LeaveOut, type LeaveOutInput } from "../tooling/leaveOut";
import type { WalkLeftOut } from "../tooling/leaveOutModel";
import { normalizeWorkspacePath } from "../tooling/pathUtils";
import { decodeSourceText, throwIfMachineFailure } from "../tooling/sourceText";
import type { FileHost, GitIgnoreAnswer, GitIgnores, GitUnanswered, WorkspaceReads } from "../tooling/workspaceFiles";
import { walkWorkspace, type UnreadableFolder, type WalkedFile } from "../tooling/workspaceWalk";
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
}

// ============================================================================
// Root .gitignore Reading via Host + leaveOut.ts
// ============================================================================

/**
 * Reads the workspace's root `.gitignore` through the host (or the run's shared reads) and compiles it with
 * {@link fromGitignores} and {@link leaveOut}.
 *
 * @throws A read of `.gitignore` that fails for a cause of the machine's (a permission refused, too many open files):
 * read as no `.gitignore`, it would map what that file names (since 2026-11-20).
 */
async function loadRootGitignore(
  workspaceRoot: string,
  host: FileHost,
  reads: WorkspaceReads | undefined,
  ignoreCase: boolean,
  rootFiles: ReadonlySet<string> | undefined
): Promise<LeaveOut | null> {
  // When the root listing already showed no `.gitignore`, avoid a wasted host probe.
  if (rootFiles !== undefined && !rootFiles.has(".gitignore")) {
    return null;
  }
  const gitignorePath = path.join(workspaceRoot, ".gitignore");
  try {
    let text: string;
    if (reads) {
      const reading = await reads.readingOf(gitignorePath);
      text = reading.encoding === "unread" ? "" : reading.text;
    } else {
      const bytes = await host.read(gitignorePath);
      const reading = decodeSourceText(bytes);
      text = reading.encoding === "unread" ? "" : reading.text;
    }
    const taken = fromGitignores([{ path: ".gitignore", text }]);
    return leaveOut({ list: taken.lines.join("\n"), ignoreCase });
  } catch (error) {
    throwIfMachineFailure(error);
    // No `.gitignore`, or a name the disk cannot hold: nothing to ignore.
    return null;
  }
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
  const { kept, isLeftOut, leftOut } = await walkedAndKept({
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
    warn: options.warn,
    onListed: options.onListed
  });
  if (!options.changedOnly) {
    return { files: kept.map((entry) => entry.absolute), isLeftOut, ...(leftOut ? { leftOut } : {}) };
  }
  if (!options.host.git) {
    throw new Error(`Cannot use --changed in ${options.workspaceRoot}: this host has no Git access.`);
  }
  const changed = await options.host.git.changedFiles(options.workspaceRoot);
  return {
    files: kept.filter((entry) => changed.has(entry.relative)).map((entry) => entry.absolute),
    isLeftOut,
    ...(leftOut ? { leftOut } : {})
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
    neverDocumented: () => false,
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
  warn?: (message: string) => void;
  onListed?: (count: number) => void;
}): Promise<{ kept: WalkedFile[]; isLeftOut: (relativePath: string) => boolean; leftOut?: WalkLeftOut }> {
  const { workspaceRoot, patterns, neverWalkedFolders, considers, neverDocumented, config, host, reads, leaveOutInput, needRootRulesForLeftOut, warn, onListed } = args;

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
    const found = await walkWorkspace({
      workspaceRoot,
      host: hostWithListingProgress(),
      patterns,
      shouldEnter: (relative) => {
        if (relative === "") return true;
        const name = relative.slice(relative.lastIndexOf("/") + 1);
        if (name === ".git" || name === "node_modules") return false;
        if (neverWalkedFolders.some((folder) => withinFolder(relative, folder))) return false;
        if (decider.folder(relative).prunable) return false;
        if (excludedWhole(relative)) return false;
        return true;
      }
    });
    const blocked = found.unreadable.find(({ relative }) => decider.folder(relative).kept && !excludedWhole(relative));
    if (blocked) {
      throw new Error(`cannot read the folder ${blocked.absolute} (${blocked.error.message}), and the scan cannot tell that everything in it would be left out: make it readable, add ${blocked.relative}/ to the leave-out list, or name ${blocked.relative}/** in the configuration's exclude.`, { cause: blocked.error });
    }
    const kept = found.files.filter(considers).filter(({ relative }) => decider.file(relative).kept && !excluded(relative));
    const isLeftOut = (relative: string): boolean =>
      neverDocumented(relative) || excluded(relative) || !decider.file(relative).kept;
    return { kept, isLeftOut };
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

  /** One walk, and the folders it did not look inside: those git ignores whole, and those the configuration excludes whole. */
  const doWalk = async (unread: ReadonlySet<string> | undefined) => {
    const whole = { ignored: 0, excluded: 0 };
    const found = await walkWorkspace({
      workspaceRoot,
      host: hostWithListingProgress(),
      patterns,
      shouldEnter: (relative) => {
        if (unread?.has(relative)) {
          if (!ownOutput(relative)) whole.ignored += 1;
          return false;
        }
        if (relative === "") return true;
        const name = relative.slice(relative.lastIndexOf("/") + 1);
        if (name === ".git" || name === "node_modules") return false;
        if (neverWalkedFolders.some((folder) => withinFolder(relative, folder))) return false;
        if (excludedWhole(relative)) {
          if (!ownOutput(relative)) whole.excluded += 1;
          return false;
        }
        return true;
      }
    });
    return { found, whole };
  };

  let unanswered: GitUnanswered | undefined;
  const told = (why: GitUnanswered): void => {
    unanswered = why;
  };
  const pruning = gitHost ? gitHost.ignores(workspaceRoot, told) : null;
  let { found, whole } = await doWalk(pruning?.folders);
  // Judged by a listing taken after the walk, so that a folder a build made while the walk ran is judged as git judges
  // it now. Where a folder left unread is not ignored whole by that listing, or it fails, the walk is made again with
  // that listing's folders unread, or whole, for the rule for no git.
  const judging = pruning && gitHost ? gitHost.ignores(workspaceRoot, told) : null;
  const unread = [...(pruning?.folders ?? [])];
  if (unread.length > 0 && judging?.answer(unread).ignored.size !== unread.length) {
    ({ found, whole } = await doWalk(judging?.folders));
  }
  if (!judging && unanswered) {
    warn?.(`git could not be asked what it ignores in ${workspaceRoot}${pruning ? " after the walk" : ""} (${unanswered.reason}): so only ${path.join(workspaceRoot, ".gitignore")} is read, by which a file the repository tracks may be left out, and what another .gitignore, .git/info/exclude or the global excludes hide gets docs; mend git, or name it in the configuration's exclude.`);
  }
  const { kept, isLeftOut, dropped } = await keptByGitAndConfiguration({
    considered: found.files.filter(considers),
    unreadable: found.unreadable,
    rootFiles: found.rootFiles,
    workspaceRoot,
    host,
    reads,
    ignoreCase,
    excluded,
    excludedWhole,
    ownOutput,
    neverDocumented,
    gitIgnoresHere: judging,
    needRootRulesForLeftOut: needRootRulesForLeftOut === true,
    warn
  });
  return {
    kept,
    isLeftOut,
    leftOut: {
      gitIgnore: { files: dropped.ignored, folders: whole.ignored + dropped.ignoredFolders },
      configurationExclude: { files: dropped.excluded, folders: whole.excluded + dropped.excludedFolders, patterns: config.exclude.length }
    }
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
  workspaceRoot: string;
  host: FileHost;
  reads: WorkspaceReads | undefined;
  ignoreCase: boolean;
  excluded: (relative: string) => boolean;
  excludedWhole: (folder: string) => boolean;
  ownOutput: (folder: string) => boolean;
  neverDocumented: (relative: string) => boolean;
  gitIgnoresHere: GitIgnores | null;
  needRootRulesForLeftOut: boolean;
  warn?: (message: string) => void;
}): Promise<{ kept: WalkedFile[]; isLeftOut: (relativePath: string) => boolean; dropped: { ignored: number; excluded: number; ignoredFolders: number; excludedFolders: number } }> {
  const { considered, unreadable, rootFiles, workspaceRoot, host, reads, ignoreCase, excluded, excludedWhole, ownOutput, neverDocumented, gitIgnoresHere, needRootRulesForLeftOut, warn } = args;
  const git = gitIgnoresHere?.answer(considered.map((entry) => entry.relative)) ?? null;
  if (git !== null && git.unjudged.size > 0) {
    const [first] = git.unjudged;
    warn?.(`git cannot say what it ignores of ${git.unjudged.size} file(s), such as ${first}, reached through a link to a folder that is not a repository's top, which git does not follow, or in a folder holding a .git that git could not be asked about: for them only ${path.join(workspaceRoot, ".gitignore")} is read, so a file their repository ignores may get a doc, and a file their repository tracks may be left out; name it in the configuration's exclude.`);
  }
  const folders = gitIgnoresHere?.answer(unreadable.map((entry) => entry.relative)) ?? null;
  const byRootRules = (answer: GitIgnoreAnswer | null): boolean => answer === null || answer.unjudged.size > 0 || answer.outside.size > 0;
  const rootLeaveOut = needRootRulesForLeftOut || byRootRules(git) || (unreadable.length > 0 && byRootRules(folders))
    ? await loadRootGitignore(workspaceRoot, host, reads, ignoreCase, rootFiles)
    : null;
  const ignored = (answer: GitIgnoreAnswer | null, relative: string, folder: boolean): boolean =>
    answer !== null && !answer.unjudged.has(relative) && !answer.outside.has(relative)
      ? answer.ignored.has(relative)
      : rootLeaveOut !== null && !(folder ? rootLeaveOut.folder(relative).kept : rootLeaveOut.file(relative).kept);
  const blocked = unreadable.find(({ relative }) => !ignored(folders, relative, true) && !excludedWhole(relative));
  if (blocked) {
    throw new Error(`cannot read the folder ${blocked.absolute} (${blocked.error.message}), and the scan cannot tell that everything in it would be left out: make it readable, have git ignore the folder itself (${blocked.relative}/), or name ${blocked.relative}/** in the configuration's exclude.`, { cause: blocked.error });
  }
  // The files listed and then dropped, and any unreadable folders passed over because an ignore rule or `exclude`
  // leaves everything in them out, counted by the rule that dropped each: an ignore rule first, as it is asked first.
  const dropped = { ignored: 0, excluded: 0, ignoredFolders: 0, excludedFolders: 0 };
  for (const { relative } of unreadable) {
    if (ownOutput(relative)) continue;
    if (ignored(folders, relative, true)) dropped.ignoredFolders += 1;
    else if (excludedWhole(relative)) dropped.excludedFolders += 1;
  }
  const kept = considered.filter(({ relative }) => {
    if (ignored(git, relative, false)) {
      dropped.ignored += 1;
      return false;
    }
    if (excluded(relative)) {
      dropped.excluded += 1;
      return false;
    }
    return true;
  });
  // Asked of a path as a kept file writes it, which need not be spelt as the disk's: where git folds case, so does this.
  // `git ls-files --ignored` lists only paths present on disk, so for a path not among the kept files (such as a dotted
  // namespace turned into `Site/zzleftout/index` or a missing import matching `.gitignore`), also consult the root
  // `.gitignore` rules so git-backed scans fail safe just like `--leave-out`.
  const keptPaths = new Set(kept.map((entry) => (ignoreCase ? entry.relative.toLowerCase() : entry.relative)));
  const isLeftOut = (relative: string): boolean => {
    if (neverDocumented(relative) || excluded(relative)) return true;
    if (gitIgnoresHere !== null) {
      const verdict = gitIgnoresHere.answer([relative], ignoreCase);
      if (!verdict.unjudged.has(relative) && !verdict.outside.has(relative) && verdict.ignored.has(relative)) return true;
    }
    if (keptPaths.has(ignoreCase ? relative.toLowerCase() : relative)) return false;
    return rootLeaveOut !== null && !rootLeaveOut.file(relative).kept;
  };
  return { kept, isLeftOut, dropped };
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
