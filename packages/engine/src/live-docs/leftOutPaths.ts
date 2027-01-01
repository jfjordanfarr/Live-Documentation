/**
 * The one rule by which a path a person left out of a scan is never named: after a reader has answered and before
 * anything is written, each thing the reader could not resolve to a kept file is looked at once, here, for every
 * reader alike.
 *
 * @remarks
 * The owner's ruling of 2026-12-03: "if it was deliberately excluded, we shouldn't even include its name. We could
 * include the _number_ of excluded files, and we could state that connections on included files might _go_ to excluded
 * files". A file the scan leaves out has no doc and is never read; until this rule, the kept files that named it
 * wrote its path as written into their docs, the graph, the stored form and the command's notices.
 *
 * **It fails safe.** A dependency that resolved to no kept file, and was not observed from a contract or configuration
 * (a route, a procedure, an address), is named only when no line of the scan's rules could leave out anything it might
 * mean ({@link mightNameLeftOut}): the path as written, from the file's folder and from the scan's top, with every
 * reader's extensions added (and TypeScript's in place of a JavaScript one), as a folder's index and as a folder,
 * with `~/`, a leading variable such as `$PSScriptRoot`, `..` and backslashes read as the readers read them; the rules
 * themselves say whether case counts.
 * Otherwise it is not named: it becomes a line of its own saying only that it leads to a file left out, and is counted.
 * The cost is known and accepted: now and then a truly broken reference whose path a line of the list would match goes
 * unnamed. A broken reference the rules cannot match is named as written, as before.
 *
 * **What it cannot reach.** The rule sees what readers hand on as dependencies and notices. What a left-out file
 * declares (a type, a procedure) is still named wherever kept code uses it, in the kept code's own signatures and calls,
 * and a kept file's comments are copied as their author wrote them: the promise is about the paths of left-out files.
 *
 * @module
 */
import { isLeftOutDependency, LEFT_OUT_QUALIFIER } from "@live-documentation/stored-form";

import { DOCUMENT_EXTENSIONS, LIVE_DOCUMENTATION_ASSET_EXTENSIONS, LIVE_DOCUMENTATION_SOURCE_EXTENSIONS } from "../config/liveDocumentationConfig";
import { cSyntax } from "../languages/c";
import path from "../tooling/enginePath";
import { SUPPORTED_SCRIPT_EXTENSIONS, TYPESCRIPT_SOURCES_FOR } from "./coreConstants";
import type { DependencyEntry, PublicSymbolEntry, SourceAnalysisResult, SourceNotice, TypeReference } from "./coreTypes";

/** The label of a dependency that leads to a file the scan left out, in place of the path. */
export const LEFT_OUT_LABEL = "a file left out";

export { LEFT_OUT_QUALIFIER };

/** The notice the command line counts such dependencies by, a line with its count, never with their paths. */
export const LEFT_OUT_NOTICE = "connections to files the scan left out, counted and not named";

/**
 * The extensions a reader may add to a path written without one, or put in place of the one written: every code
 * reader's own, and the assets'. Not a document's (`.md`, `.rst`): no code reader adds one to an extensionless import,
 * so a broken import beside a left-out document of its name would be falsely taken for a path left out. A path written
 * with its ending still matches via `base` itself, and a reader of documents that looks for a name with several endings
 * hands on every path it looked for (`documents.ts`).
 */
const EXTENSIONS: readonly string[] = [...new Set([
  ...LIVE_DOCUMENTATION_SOURCE_EXTENSIONS.filter((extension) => !DOCUMENT_EXTENSIONS.includes(extension)),
  ...LIVE_DOCUMENTATION_ASSET_EXTENSIONS,
  ".d.ts", ".vb", ".resx", ".xml", ".yml", ".yaml", ".toml"
])];

const C_EXTENSIONS: ReadonlySet<string> = new Set(cSyntax.extensions);

/** A scheme (`https://`, `file:`): no path of the scanned folder. `::` is a scope separator, never a scheme. */
const SCHEME = /^[a-z][a-z0-9+.-]*:(?:\/\/|[^\\/:])/iu;

/** A Windows drive (`C:\`): no path relative to the scanned folder. */
const DRIVE = /^[a-z]:[\\/]/iu;

/** A leading variable a reader reads as a folder: `$PSScriptRoot`, `${PSScriptRoot}`, `$(ProjectDir)`, `%~dp0`. */
const LEADING_VARIABLE = /^(?:\$\{[^}]*\}|\$\([^)]*\)|\$[A-Za-z_][A-Za-z0-9_:]*|%[^%/\\]+%|%~dp0)/u;

const PYTHON_MODULE_SUFFIXES: readonly string[] = [".py", ".pyw", "/__init__.py", "/__init__.pyw"];

/** File suffixes probed for a slash-less module or namespace name, by source file extension. A guide in reStructuredText names Python's modules (`automodule`). */
const DOTTED_MODULE_SUFFIXES: ReadonlyMap<string, readonly string[]> = new Map([
  [".cs", [".cs"]],
  [".java", [".java"]],
  [".py", PYTHON_MODULE_SUFFIXES],
  [".pyw", PYTHON_MODULE_SUFFIXES],
  [".rst", PYTHON_MODULE_SUFFIXES]
]);

/** File suffixes probed for a `::`-separated module or namespace name, by source file extension. */
const COLON_MODULE_SUFFIXES: ReadonlyMap<string, readonly string[]> = new Map([
  [".rb", [".rb"]],
  [".rs", [".rs", "/mod.rs"]],
  [".c", [".h"]],
  [".h", [".h"]],
  [".cpp", [".hpp", ".h", ".hh", ".hxx", ".inl"]],
  [".cc", [".hpp", ".h", ".hh", ".hxx", ".inl"]],
  [".cxx", [".hpp", ".h", ".hh", ".hxx", ".inl"]],
  [".hpp", [".hpp", ".h", ".hh", ".hxx", ".inl"]],
  [".hh", [".hpp", ".h", ".hh", ".hxx", ".inl"]],
  [".hxx", [".hpp", ".h", ".hh", ".hxx", ".inl"]],
  [".inl", [".hpp", ".h", ".hh", ".hxx", ".inl"]]
]);

const PYTHON_EXTENSIONS: ReadonlySet<string> = new Set([".py", ".pyw"]);
const PLAIN_IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/u;
const QUALIFIED_MODULE = /^(?:global::|::)?[A-Za-z_][A-Za-z0-9_]*(?:(?:::|\.)[A-Za-z_][A-Za-z0-9_]*)*(?:\.\*)?$/u;
const PYTHON_RELATIVE_MODULE = /^(\.+)([A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*)?$/u;
const QUALIFIED_TOKEN = /(?:global::|::)?[A-Za-z_][A-Za-z0-9_]*(?:(?:::|\.)[A-Za-z_][A-Za-z0-9_]*)+/gu;

/** Extra context from the kept file itself that anchors its dotted/colon module names without guessing arbitrary suffixes. */
export interface ModulePathContext {
  /** Prefixes of namespaces the file declares (e.g. `["Site", "Site.Web"]` for C# `namespace Site.Web`). */
  ownNamespaces?: readonly string[];
  /** Source roots implied by a Java `package` matching the tail of `sourcePath`'s folder (e.g. `["src/main/java"]`). */
  packageRoots?: readonly string[];
  /** Treat a slash-less identifier in a colon-module language as a module name (e.g. `Zzleftout` in `Zzleftout::Base`). */
  asModule?: boolean;
  /** Treat a slash-less string as a filesystem path rather than a dotted module name (used for file-path notices). */
  asFilePath?: boolean;
}

/**
 * Workspace-relative folders from `folder` up to the workspace root (`""`), nearest first.
 */
function folderAncestors(folder: string): string[] {
  const result: string[] = [];
  let current = folder === "." ? "" : folder;
  for (;;) {
    result.push(current);
    if (current === "") return result;
    const parent = path.posix.dirname(current);
    current = parent === "." ? "" : parent;
  }
}

/**
 * Extracts a kept file's declared namespace prefixes (for C#, where a project's root namespace precedes its folders)
 * and Java package roots (e.g. `src/main/java` from `src/main/java/com/acme/app/Loader.java`) from its top-level symbols.
 */
export function modulePathContextOf(symbols: readonly PublicSymbolEntry[], sourcePath: string): ModulePathContext {
  const extension = path.posix.extname(sourcePath).toLowerCase();
  if (extension !== ".cs" && extension !== ".java") return {};
  const namespaces = new Set<string>();
  const prefixes = new Set<string>();
  for (const symbol of symbols) {
    if (symbol.owner !== "" || !symbol.qualifiedName) continue;
    const suffix = `.${symbol.name}`;
    if (!symbol.qualifiedName.endsWith(suffix)) continue;
    const declared = symbol.qualifiedName.slice(0, -suffix.length);
    if (!declared) continue;
    namespaces.add(declared);
    const parts = declared.split(".");
    for (let end = 1; end <= parts.length; end += 1) {
      prefixes.add(parts.slice(0, end).join("."));
    }
  }
  if (extension === ".cs") {
    return prefixes.size > 0 ? { ownNamespaces: [...prefixes] } : {};
  }
  const folder = path.posix.dirname(sourcePath);
  const normalizedFolder = folder === "." ? "" : folder;
  const packageRoots = new Set<string>();
  for (const declared of namespaces) {
    const pkgPath = declared.replace(/\./gu, "/");
    if (normalizedFolder === pkgPath) packageRoots.add("");
    else if (normalizedFolder.endsWith(`/${pkgPath}`)) packageRoots.add(normalizedFolder.slice(0, -(pkgPath.length + 1)));
  }
  return packageRoots.size > 0 ? { packageRoots: [...packageRoots] } : {};
}

/** Joins `folder` and `relative` as a clean workspace-relative path, or `undefined` when it escapes above the root. */
function joinWithinWorkspace(folder: string, relative: string): string | undefined {
  const joined = path.posix.normalize(folder === "." || folder === "" ? relative : `${folder}/${relative}`).replace(/\/+$/u, "");
  if (joined === "" || joined === "." || joined === ".." || joined.startsWith("../") || joined.startsWith("/")) return undefined;
  return joined;
}

/**
 * Workspace-relative candidate paths for a dotted or `::`-separated module/namespace specifier, or `undefined` when
 * `written` should be read as a plain filesystem path instead.
 *
 * Always emits `${base}/index` (plus the language's file suffixes) rather than bare `${base}` so extensionless
 * module names such as `License` or `Notice` are never taken for a left-out document of that name.
 */
function moduleCandidatePaths(written: string, sourcePath: string, sourceExt: string, context?: ModulePathContext): string[] | undefined {
  if (context?.asFilePath) return undefined;
  if (written.includes("/") || written.includes("\\") || written.startsWith("~") || LEADING_VARIABLE.test(written)) return undefined;

  const dottedSuffixes = DOTTED_MODULE_SUFFIXES.get(sourceExt);
  const colonSuffixes = COLON_MODULE_SUFFIXES.get(sourceExt);
  const isDotted = dottedSuffixes !== undefined;
  const isColon = colonSuffixes !== undefined && (written.includes("::") || (context?.asModule === true && PLAIN_IDENTIFIER.test(written)));
  if (!isDotted && !isColon) return undefined;

  const suffixes = isDotted ? dottedSuffixes : colonSuffixes!;
  const rawFolder = path.posix.dirname(sourcePath);
  const sourceFolder = rawFolder === "." ? "" : rawFolder;
  const candidates = new Set<string>();

  const emit = (root: string, segments: readonly string[], allowParentFile: boolean): void => {
    if (segments.length === 0) return;
    const base = joinWithinWorkspace(root, segments.join("/"));
    if (base !== undefined) {
      candidates.add(`${base}/index`);
      for (const suffix of suffixes) candidates.add(`${base}${suffix}`);
    }
    if (allowParentFile && segments.length >= 2) {
      const parent = joinWithinWorkspace(root, segments.slice(0, -1).join("/"));
      if (parent !== undefined) {
        for (const suffix of suffixes) candidates.add(`${parent}${suffix}`);
      }
    }
  };

  if (PYTHON_EXTENSIONS.has(sourceExt) && written.startsWith(".")) {
    const match = PYTHON_RELATIVE_MODULE.exec(written);
    if (!match) return [];
    const level = match[1].length;
    const rest = match[2] ? match[2].split(".") : [];
    const up = level > 1 ? Array.from({ length: level - 1 }, () => "..").join("/") : "";
    const anchor = up ? path.posix.normalize(sourceFolder ? `${sourceFolder}/${up}` : up) : sourceFolder;
    if (anchor === ".." || anchor.startsWith("../")) return [];
    emit(anchor === "." ? "" : anchor, rest, true);
    return [...candidates];
  }

  if (!QUALIFIED_MODULE.test(written)) return undefined;
  const trimmed = written.replace(/^(?:global::|::)/u, "").replace(/\.\*$/u, "");
  const segments = trimmed.split(/::|\./u).filter(Boolean);
  if (segments.length === 0) return [];

  if (sourceExt === ".cs") {
    emit("", segments, false);
    const full = segments.join(".");
    for (const prefix of context?.ownNamespaces ?? []) {
      if (!full.startsWith(`${prefix}.`)) continue;
      const tail = full.slice(prefix.length + 1).split(".");
      for (const ancestor of folderAncestors(sourceFolder)) emit(ancestor, tail, false);
    }
    return [...candidates];
  }

  if (sourceExt === ".java") {
    const roots = new Set<string>(["", ...(context?.packageRoots ?? [])]);
    for (const root of roots) emit(root, segments, true);
    return [...candidates];
  }

  if (PYTHON_EXTENSIONS.has(sourceExt)) {
    const roots = new Set<string>(["", "src", sourceFolder]);
    for (const root of roots) emit(root, segments, true);
    return [...candidates];
  }

  if (sourceExt === ".rst") {
    // Where the reader looks for such a name: under each folder above the document, and the `src` of each.
    for (const folder of folderAncestors(sourceFolder)) for (const root of [folder, folder === "" ? "src" : `${folder}/src`]) emit(root, segments, true);
    return [...candidates];
  }

  if (sourceExt === ".rs") {
    let start = 0;
    let supers = 0;
    if (segments[0] === "crate") start = 1;
    else if (segments[0] === "self") start = 1;
    else {
      while (segments[start] === "super") {
        start += 1;
        supers += 1;
      }
    }
    const rest = segments.slice(start);
    if (rest.length === 0) return [];
    const roots = new Set<string>();
    if (segments[0] === "self") {
      roots.add(sourceFolder);
    } else if (supers > 0) {
      const up = Array.from({ length: supers }, () => "..").join("/");
      const anchor = path.posix.normalize(sourceFolder ? `${sourceFolder}/${up}` : up);
      if (anchor !== ".." && !anchor.startsWith("../")) roots.add(anchor === "." ? "" : anchor);
    } else {
      roots.add("");
      roots.add("src");
      roots.add(sourceFolder);
    }
    for (const root of roots) emit(root, rest, true);
    return [...candidates];
  }

  if (sourceExt === ".rb") {
    for (const root of new Set<string>(["", "lib", sourceFolder])) emit(root, segments, false);
    return [...candidates];
  }

  // C / C++ qualified scopes (e.g. `zzleftout::DeclaredKoppa::run` in cached facts).
  for (const root of new Set<string>(["", "include", "src", sourceFolder])) emit(root, segments, true);
  return [...candidates];
}

/**
 * Whether `specifier`, written in the file at `sourcePath` (workspace-relative), might mean a path the scan's rules
 * leave out: true when any of the paths it might mean is left out by `isLeftOut`.
 */
export function mightNameLeftOut(
  specifier: string,
  sourcePath: string,
  isLeftOut: (relativePath: string) => boolean,
  context?: ModulePathContext
): boolean {
  return candidatePaths(specifier, sourcePath, context).some((candidate) => isLeftOut(candidate));
}

/**
 * Every workspace-relative path `specifier` might mean, read from the file at `sourcePath`: as a dotted or
 * `::`-separated module/namespace name for languages that write them so, or as written and, for a path-shaped
 * specifier, with each extension a reader may add, TypeScript's in place of a JavaScript one, and as a folder's
 * index; any path specifier also as a folder, by a path beneath it.
 */
export function candidatePaths(specifier: string, sourcePath: string, context?: ModulePathContext): string[] {
  const read = readingsOf(specifier, sourcePath, context);
  return Array.isArray(read) ? read : [...new Set(read.bases.flatMap((base) => pathsFrom(base, read.shape)))];
}

/** How a base path is tried: as it is, as a C file's include, or with every reader's extensions. */
type PathShape = "plain" | "include" | "path";

/** What a specifier might mean: the whole paths of a module name, or base paths still to be tried by their shape. */
function readingsOf(specifier: string, sourcePath: string, context?: ModulePathContext): string[] | { bases: string[]; shape: PathShape } {
  let written = specifier.trim().replace(/^["'`]+|["'`]+$/gu, "");
  if (written === "" || SCHEME.test(written) || DRIVE.test(written) || written.startsWith("//") || written.startsWith("\\\\")) return [];
  const sourceExt = path.posix.extname(sourcePath).toLowerCase();
  const moduleCandidates = moduleCandidatePaths(written, sourcePath, sourceExt, context);
  if (moduleCandidates !== undefined) return moduleCandidates;
  written = written.replace(/\\/gu, "/");
  const variable = LEADING_VARIABLE.exec(written);
  const pathShaped = variable !== null || /^[.~/]/u.test(written) || written.includes("/") || EXTENSIONS.some((extension) => written.toLowerCase().endsWith(extension));
  const sourceFolder = path.posix.dirname(sourcePath);
  const script = SUPPORTED_SCRIPT_EXTENSIONS.has(sourceExt);
  const bases = new Set<string>();
  const from = (folder: string, rest: string): void => {
    const joined = joinWithinWorkspace(folder, rest);
    if (joined !== undefined) bases.add(joined);
  };
  const variants = new Set([written, written.replace(/[?#].*$/u, "")]);
  // A page may write a name with its spaces and accents escaped, which is the same name.
  for (const each of [...variants]) try { variants.add(decodeURIComponent(each)); } catch { /* No escape: the name as it is. */ }
  for (const each of variants) {
    if (variable) {
      const rest = each.slice(variable[0].length).replace(/^\/+/u, "");
      from(sourceFolder, rest);
      from("", rest);
    } else if (each.startsWith("~/") || each === "~") {
      from("", each.slice(1).replace(/^\/+/u, ""));
    } else if (each.startsWith("/")) {
      from("", each.replace(/^\/+/u, ""));
      from(sourceFolder, each.replace(/^\/+/u, ""));
    } else if (script && !each.startsWith(".")) {
      // A script's bare specifier is a package, or a path from the top where a configuration maps one; never its folder's.
      from("", each);
    } else {
      from(sourceFolder, each);
      from("", each);
    }
  }
  return { bases: [...bases], shape: !pathShaped ? "plain" : C_EXTENSIONS.has(sourceExt) ? "include" : "path" };
}

/** The paths a base path is tried as. */
function pathsFrom(base: string, shape: PathShape): string[] {
  const candidates = [base, `${base}/index`];
  if (shape === "plain") return candidates;
  const extension = path.posix.extname(base).toLowerCase();
  // An include names its file whole; only one without an ending is tried with a header's.
  if (shape === "include") return extension ? candidates : [...candidates, `${base}.h`];
  for (const each of EXTENSIONS) candidates.push(`${base}${each}`, `${base}/index${each}`);
  // The one reader that puts an extension in place of the one written: TypeScript's `./widget.js` names `widget.ts`.
  for (const each of Object.hasOwn(TYPESCRIPT_SOURCES_FOR, extension) ? TYPESCRIPT_SOURCES_FOR[extension] : []) {
    candidates.push(`${base.slice(0, -extension.length)}${each}`);
  }
  return candidates;
}

/** What one run's rules have answered of a base path by its shape: whether any path it is tried as is kept, and whether any is left out. */
const answered = new WeakMap<(relativePath: string) => boolean, Map<string, boolean>>();

/** `some` of the paths a base is tried as, asked of the rules once in a run: the files of one folder name the same paths over and over. */
function anyPath(base: string, shape: PathShape, rule: (relativePath: string) => boolean): boolean {
  let known = answered.get(rule);
  if (!known) answered.set(rule, known = new Map<string, boolean>());
  const key = `${shape}\u0000${base}`;
  let answer = known.get(key);
  if (answer === undefined) known.set(key, answer = pathsFrom(base, shape).some(rule));
  return answer;
}

/** Whether a qualified type reference (`Zzleftout::Base`, `pkg.zzleftout.Type`) carries a prefix naming a left-out path. */
function scrubTypeReference(
  reference: TypeReference,
  sourcePath: string,
  sourceExt: string,
  isLeftOut: (relativePath: string) => boolean,
  context: ModulePathContext
): TypeReference {
  if (!DOTTED_MODULE_SUFFIXES.has(sourceExt) && !COLON_MODULE_SUFFIXES.has(sourceExt)) return reference;
  const separator = sourceExt === ".rb" || sourceExt === ".rs" || !DOTTED_MODULE_SUFFIXES.has(sourceExt) ? "::" : ".";
  const at = reference.name.lastIndexOf(separator);
  if (at <= 0) return reference;
  const qualifier = reference.name.slice(0, at);
  const simple = reference.name.slice(at + separator.length);
  if (!simple || !mightNameLeftOut(qualifier, sourcePath, isLeftOut, { ...context, asModule: true })) return reference;
  return { ...reference, name: simple };
}

/**
 * The reader's answer with every dependency that might lead to a left-out file put in place of its path: a dependency
 * labelled {@link LEFT_OUT_LABEL}, marked {@link LEFT_OUT_QUALIFIER}, with no symbols, one for each path as the reader
 * wrote it, so that a file's count of them is its count of connections to files left out; any qualified type reference
 * whose qualifier names a left-out path reduced to its final type name; and the reader's notices that named such a
 * path taken away, the run counting those lines under {@link LEFT_OUT_NOTICE} from the doc.
 *
 * @param analysis - The reader's answer for the file.
 * @param sourcePath - The file's workspace-relative path.
 * @param isLeftOut - The scan's rules: true for a workspace-relative path they leave out. Without it, nothing changes.
 */
export function withholdLeftOutPaths(
  analysis: SourceAnalysisResult,
  sourcePath: string,
  isLeftOut: ((relativePath: string) => boolean) | undefined
): SourceAnalysisResult {
  if (!isLeftOut) return analysis;
  const sourceExt = path.posix.extname(sourcePath).toLowerCase();
  const context = modulePathContextOf(analysis.symbols, sourcePath);
  const fileContext: ModulePathContext = { asFilePath: true };
  const isPython = PYTHON_EXTENSIONS.has(sourceExt);
  const dependencyNamesLeftOut = (dependency: DependencyEntry): boolean => {
    if (mightNameLeftOut(dependency.specifier, sourcePath, isLeftOut, context)) return true;
    // Python relative imports such as `from . import canary_omega` name the submodule only in `symbols`.
    if (isPython && dependency.specifier.startsWith(".")) {
      const joiner = /^\.+$/u.test(dependency.specifier) ? "" : ".";
      return dependency.symbols.some((symbol) => mightNameLeftOut(`${dependency.specifier}${joiner}${symbol}`, sourcePath, isLeftOut, context));
    }
    return false;
  };
  const withheld = new Map<string, DependencyEntry[]>();
  const kept: DependencyEntry[] = [];
  for (const dependency of analysis.dependencies) {
    if (!dependency.resolvedPath && !dependency.basis && dependencyNamesLeftOut(dependency)) {
      // One line for each path as written, as the doc gives one line for each unresolved specifier.
      withheld.set(dependency.specifier, [...(withheld.get(dependency.specifier) ?? []), dependency]);
    } else {
      kept.push(dependency);
    }
  }
  let symbolsChanged = false;
  const symbols = analysis.symbols.map((symbol) => {
    if (!symbol.typeReferences || symbol.typeReferences.length === 0) return symbol;
    let refsChanged = false;
    const nextRefs: TypeReference[] = [];
    for (const reference of symbol.typeReferences) {
      const scrubbed = scrubTypeReference(reference, sourcePath, sourceExt, isLeftOut, context);
      if (scrubbed !== reference) refsChanged = true;
      if (!nextRefs.some((existing) => existing.name === scrubbed.name && existing.role === scrubbed.role && existing.parameterName === scrubbed.parameterName)) {
        nextRefs.push(scrubbed);
      }
    }
    if (!refsChanged) return symbol;
    symbolsChanged = true;
    return { ...symbol, typeReferences: nextRefs };
  });
  // A notice that names a path no dependency carries (a load that names no file, a reference's HintPath) is looked at
  // too, whole, by each line and by each word of its path's text (a name may hold a space, and one line stands for one file): since 2026-12-04 a notice is written into the doc, and a path left out is
  // never named there (the review of that day found two). It is counted as a connection to a file left out instead.
  const specifiers = [...withheld.values()].flatMap((entries) => entries.map((entry) => entry.specifier));
  const named = (notice: SourceNotice): boolean => specifiers.some((specifier) => notice.subject.includes(specifier));
  const leadsLeftOut = (notice: SourceNotice): boolean =>
    notice.path !== undefined && [...new Set([notice.path, ...notice.path.split("\n"), ...notice.path.split(/[\s"'`(),;|]+/u)])].some((written) => written !== "" && mightNameLeftOut(written, sourcePath, isLeftOut, fileContext));
  const withheldNotices = (analysis.notices ?? []).filter((notice) => !named(notice) && leadsLeftOut(notice));
  if (withheld.size === 0 && withheldNotices.length === 0 && !symbolsChanged) return analysis;

  // One line for each path as written, in no order the paths could show: the lines carry nothing of the path.
  const placed: DependencyEntry[] = [...withheld.values()].map((entries) => {
    const exported = entries.some((entry) => entry.kind === "export");
    const typeOnly = entries.every((entry) => entry.isTypeOnly);
    const all = entries.some((entry) => entry.reExportAll);
    return {
      specifier: LEFT_OUT_LABEL,
      symbols: [],
      kind: exported ? "export" : entries[0].kind,
      ...(typeOnly ? { isTypeOnly: true } : {}),
      ...(all ? { reExportAll: true } : {}),
      leftOut: true
    };
  });
  placed.push(...withheldNotices.map((): DependencyEntry => ({ specifier: LEFT_OUT_LABEL, symbols: [], kind: "import", leftOut: true })));
  // The lines themselves say what was left out, and the run counts them from the doc (`connectionsToLeftOut`); a notice
  // of them would say it twice (2026-12-04).
  const notices = (analysis.notices ?? []).filter((notice) => !named(notice) && !withheldNotices.includes(notice));
  const { notices: _all, ...rest } = analysis;
  void _all;
  return {
    ...rest,
    symbols: symbolsChanged ? symbols : analysis.symbols,
    dependencies: withheld.size > 0 || withheldNotices.length > 0 ? [...kept, ...placed] : analysis.dependencies,
    ...(notices.length > 0 ? { notices } : {})
  };
}

/** Object keys in cached per-file facts holding prose or runtime URLs/selectors rather than workspace paths or module names. */
const SKIP_FACT_KEYS: ReadonlySet<string> = new Set([
  "documentation", "description", "unreadLines", "unreadReason", "reason", "routeCalls", "domSelectors", "unfixedIds"
]);

/** Object keys in cached per-file facts whose string arrays represent ordered qualified-name chains (not unrelated identifier sets). */
const CHAIN_FACT_KEYS: ReadonlySet<string> = new Set([
  "chain", "chains", "parts", "path", "paths", "globs", "module", "linqAttribute"
]);

/** Object keys in cached per-file facts whose individual strings are module or namespace names (even single-segment ones). */
const SINGLE_MODULE_FACT_KEYS: ReadonlySet<string> = new Set([
  "usings", "globalUsings", "module", "declared", "testDeclared"
]);

/** Recovers C# namespace prefixes or Java package roots from packed cache facts when the caller did not analyze the file in this run (e.g. `--changed`). */
function contextFromFacts(facts: Record<string, { value: unknown }>, sourcePath: string, sourceExt: string): ModulePathContext {
  if (sourceExt === ".cs") {
    const csharp = facts.csharp?.value as { blocks?: Array<{ namespace?: unknown }> } | undefined;
    if (!Array.isArray(csharp?.blocks)) return {};
    const prefixes = new Set<string>();
    for (const block of csharp.blocks) {
      if (typeof block?.namespace !== "string" || block.namespace === "") continue;
      const parts = block.namespace.split(".");
      for (let end = 1; end <= parts.length; end += 1) prefixes.add(parts.slice(0, end).join("."));
    }
    return prefixes.size > 0 ? { ownNamespaces: [...prefixes] } : {};
  }
  if (sourceExt === ".java") {
    const java = facts.java?.value as { package?: unknown } | undefined;
    if (typeof java?.package !== "string" || java.package === "") return {};
    const pkgPath = java.package.replace(/\./gu, "/");
    const folder = path.posix.dirname(sourcePath);
    const normalizedFolder = folder === "." ? "" : folder;
    if (normalizedFolder === pkgPath) return { packageRoots: [""] };
    if (normalizedFolder.endsWith(`/${pkgPath}`)) return { packageRoots: [normalizedFolder.slice(0, -(pkgPath.length + 1))] };
  }
  return {};
}

/** A path containing `..` after a non-`..` segment (e.g. `../zzleftout/../kept.ts`), whose normalized form hides the popped segment. */
const INTERIOR_PARENT = /(?:^|[\\/])(?!\.\.(?:[\\/]|$))[^\\/]+[\\/]\.\.(?:[\\/]|$)/u;

/**
 * Whether a file's cached pre-resolution facts carry any path or qualified module/namespace reference that might name
 * a path left out by `isLeftOut`. Used by the generator before persisting `extraction-v1.json` so raw AST caches never
 * retain left-out path names that the scan itself omits (e.g. `Site.zzleftout.DeclaredPhi`, `crate::zzleftout::x`).
 * When `isKept` is given, a path-shaped specifier that resolves to a kept workspace file (without popping an earlier
 * segment via `..`) is treated as kept rather than failing on an ignored sibling extension (such as `*.js` beside `*.ts`).
 */
export function factsMightNameLeftOut(
  facts: Record<string, { value: unknown }>,
  sourcePath: string,
  isLeftOut: (relativePath: string) => boolean,
  context?: ModulePathContext,
  isKept?: (relativePath: string) => boolean
): boolean {
  const sourceExt = path.posix.extname(sourcePath).toLowerCase();
  const isDotted = DOTTED_MODULE_SUFFIXES.has(sourceExt);
  const isColon = COLON_MODULE_SUFFIXES.has(sourceExt);
  const isPython = PYTHON_EXTENSIONS.has(sourceExt);
  const moduleContext = context ?? contextFromFacts(facts, sourcePath, sourceExt);
  const fileContext: ModulePathContext = { asFilePath: true };
  const singleModuleContext: ModulePathContext = { ...moduleContext, asModule: true };
  const chainSeparator = isDotted ? "." : "::";
  const seen = new Set<string>();
  const check = (specifier: string, mode: "file" | "module" | "single"): boolean => {
    const key = `${mode}\u0000${specifier}`;
    if (seen.has(key)) return false;
    seen.add(key);
    const opts = mode === "file" ? fileContext : mode === "single" ? singleModuleContext : moduleContext;
    const read = readingsOf(specifier, sourcePath, opts);
    const some = (rule: (relativePath: string) => boolean): boolean => Array.isArray(read) ? read.some(rule) : read.bases.some((base) => anyPath(base, read.shape, rule));
    if (mode === "file" && isKept && !INTERIOR_PARENT.test(specifier) && some(isKept)) return false;
    return some(isLeftOut);
  };

  const stack: Array<{ value: unknown; key?: string }> = [];
  for (const entry of Object.values(facts)) {
    if (entry && typeof entry === "object" && "value" in entry) stack.push({ value: entry.value });
  }

  while (stack.length > 0) {
    const { value, key } = stack.pop()!;
    if (typeof value === "string") {
      if (value === "") continue;
      if (key !== undefined && SINGLE_MODULE_FACT_KEYS.has(key) && PLAIN_IDENTIFIER.test(value)) {
        if (check(value, "single")) return true;
        continue;
      }
      if (value.includes("/") || value.includes("\\") || value.startsWith("~") || LEADING_VARIABLE.test(value)) {
        if (check(value, "file")) return true;
        for (const token of value.split(/[\s"'`(),;|<>]+/u)) {
          if (token !== "" && token !== value && (token.includes("/") || token.includes("\\") || token.startsWith("~") || LEADING_VARIABLE.test(token))) {
            if (check(token, "file")) return true;
          }
        }
        continue;
      }
      if (!isDotted && !isColon) continue;
      if (!value.includes(".") && !value.includes("::")) continue;
      QUALIFIED_TOKEN.lastIndex = 0;
      for (const match of value.matchAll(QUALIFIED_TOKEN)) {
        const token = match[0];
        if (isDotted) {
          if (check(token, "module")) return true;
        } else if (token.includes("::")) {
          if (check(token, "module")) return true;
        } else if (key === "qualifiedName") {
          // Adapters such as C/C++ store `qualifiedName` with dots (`zzleftout.DeclaredKoppa.run`).
          if (check(token.replace(/\./gu, "::"), "module")) return true;
        }
      }
      continue;
    }
    if (Array.isArray(value)) {
      if (
        (isDotted || isColon)
        && key !== undefined
        && CHAIN_FACT_KEYS.has(key)
        && value.length >= 2
        && value.every((item): item is string => typeof item === "string" && PLAIN_IDENTIFIER.test(item))
      ) {
        if (check(value.join(chainSeparator), "module")) return true;
        continue;
      }
      for (let index = value.length - 1; index >= 0; index -= 1) {
        stack.push({ value: value[index], key });
      }
      continue;
    }
    if (typeof value === "object" && value !== null) {
      if (isPython) {
        const record = value as { level?: unknown; module?: unknown; names?: unknown };
        if (typeof record.level === "number" && record.level > 0 && Array.isArray(record.module) && record.module.every((item): item is string => typeof item === "string")) {
          const prefix = `${".".repeat(record.level)}${record.module.join(".")}`;
          if (record.module.length > 0 && check(prefix, "module")) return true;
          if (Array.isArray(record.names)) {
            const joiner = record.module.length === 0 ? "" : ".";
            for (const entry of record.names) {
              const name = (entry as { name?: unknown } | null)?.name;
              if (typeof name === "string" && PLAIN_IDENTIFIER.test(name) && check(`${prefix}${joiner}${name}`, "module")) return true;
            }
          }
          continue;
        }
      }
      for (const [childKey, childValue] of Object.entries(value)) {
        if (SKIP_FACT_KEYS.has(childKey)) continue;
        stack.push({ value: childValue, key: childKey });
      }
    }
  }
  return false;
}

/**
 * How many of a doc's dependency lines lead to files the scan left out: its lines marked {@link LEFT_OUT_QUALIFIER}
 * with no link. The one count every surface says (a file's reader in the Explorer, Knowledge Sources), read from the
 * doc's lines as the graph and the stored form carry them.
 */
export function connectionsToLeftOut(dependencies: readonly { link?: string; to?: string; qualifiers: readonly string[] }[]): number {
  return dependencies.filter((line) => !line.link && isLeftOutDependency(line)).length;
}
