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
import { LIVE_DOCUMENTATION_ASSET_EXTENSIONS, LIVE_DOCUMENTATION_SOURCE_EXTENSIONS } from "../config/liveDocumentationConfig";
import path from "../tooling/enginePath";
import { SUPPORTED_SCRIPT_EXTENSIONS, TYPESCRIPT_SOURCES_FOR } from "./coreConstants";
import type { DependencyEntry, SourceAnalysisResult, SourceNotice } from "./coreTypes";

/** The label of a dependency that leads to a file the scan left out, in place of the path. */
export const LEFT_OUT_LABEL = "a file left out";

/** The qualifier that marks such a dependency: the one mark every consumer counts by. */
export const LEFT_OUT_QUALIFIER = "left out";

/** The notice the command line counts such dependencies by, a line with its count, never with their paths. */
export const LEFT_OUT_NOTICE = "connections to files the scan left out, counted and not named";

/** Document extensions never appended by code readers to extensionless specifiers. */
const DOCUMENT_EXTENSIONS: ReadonlySet<string> = new Set([".md", ".markdown"]);

/**
 * The extensions a reader may add to a path written without one, or put in place of the one written: every code
 * reader's own, and the assets'. Not a document's (`.md`, `.markdown`): no code reader adds one to an extensionless
 * import, and while discovery leaves documents out a broken extensionless reference given `.md` would be falsely
 * taken for a path left out. Explicit `.md` / `.markdown` specifiers still match via `base` itself.
 */
const EXTENSIONS: readonly string[] = [...new Set([
  ...LIVE_DOCUMENTATION_SOURCE_EXTENSIONS.filter((extension) => !DOCUMENT_EXTENSIONS.has(extension)),
  ...LIVE_DOCUMENTATION_ASSET_EXTENSIONS,
  ".d.ts", ".vb", ".resx", ".xml", ".yml", ".yaml", ".toml"
])];

/** A scheme (`https://`, `file:`): no path of the scanned folder. */
const SCHEME = /^[a-z][a-z0-9+.-]*:(?:\/\/|[^\\/])/iu;

/** A Windows drive (`C:\`): no path relative to the scanned folder. */
const DRIVE = /^[a-z]:[\\/]/iu;

/** A leading variable a reader reads as a folder: `$PSScriptRoot`, `${PSScriptRoot}`, `$(ProjectDir)`, `%~dp0`. */
const LEADING_VARIABLE = /^(?:\$\{[^}]*\}|\$\([^)]*\)|\$[A-Za-z_][A-Za-z0-9_:]*|%[^%/\\]+%|%~dp0)/u;

/**
 * Whether `specifier`, written in the file at `sourcePath` (workspace-relative), might mean a path the scan's rules
 * leave out: true when any of the paths it might mean is left out by `isLeftOut`.
 */
export function mightNameLeftOut(specifier: string, sourcePath: string, isLeftOut: (relativePath: string) => boolean): boolean {
  return candidatePaths(specifier, sourcePath).some((candidate) => isLeftOut(candidate));
}

/**
 * Every workspace-relative path `specifier` might mean, read from the file at `sourcePath`: as written and, for a
 * path-shaped specifier, with each extension a reader may add, TypeScript's in place of a JavaScript one, and as a
 * folder's index; any specifier also as a folder, by a path beneath it.
 */
export function candidatePaths(specifier: string, sourcePath: string): string[] {
  let written = specifier.trim().replace(/^["'`]+|["'`]+$/gu, "");
  if (written === "" || SCHEME.test(written) || DRIVE.test(written) || written.startsWith("//") || written.startsWith("\\\\")) return [];
  written = written.replace(/\\/gu, "/");
  const variable = LEADING_VARIABLE.exec(written);
  const pathShaped = variable !== null || /^[.~/]/u.test(written) || written.includes("/") || EXTENSIONS.some((extension) => written.toLowerCase().endsWith(extension));
  const sourceFolder = path.posix.dirname(sourcePath);
  const script = SUPPORTED_SCRIPT_EXTENSIONS.has(path.posix.extname(sourcePath).toLowerCase());
  const bases = new Set<string>();
  const from = (folder: string, rest: string): void => {
    const joined = path.posix.normalize(folder === "." || folder === "" ? rest : `${folder}/${rest}`).replace(/\/+$/u, "");
    if (joined === "" || joined === "." || joined === ".." || joined.startsWith("../") || joined.startsWith("/")) return;
    bases.add(joined);
  };
  const variants = new Set([written, written.replace(/[?#].*$/u, "")]);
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
  const candidates = new Set<string>();
  for (const base of bases) {
    candidates.add(base);
    candidates.add(`${base}/index`);
    if (!pathShaped) continue;
    for (const each of EXTENSIONS) {
      candidates.add(`${base}${each}`);
      candidates.add(`${base}/index${each}`);
    }
    // The one reader that puts an extension in place of the one written: TypeScript's `./widget.js` names `widget.ts`.
    const extension = path.posix.extname(base).toLowerCase();
    for (const each of Object.hasOwn(TYPESCRIPT_SOURCES_FOR, extension) ? TYPESCRIPT_SOURCES_FOR[extension] : []) {
      candidates.add(`${base.slice(0, -extension.length)}${each}`);
    }
  }
  return [...candidates];
}

/**
 * The reader's answer with every dependency that might lead to a left-out file put in place of its path: a dependency
 * labelled {@link LEFT_OUT_LABEL}, marked {@link LEFT_OUT_QUALIFIER}, with no symbols, one for each path as the reader
 * wrote it, so that a file's count of them is its count of connections to files left out; and the reader's notices
 * that named such a path taken away, the run counting those lines under {@link LEFT_OUT_NOTICE} from the doc.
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
  const withheld = new Map<string, DependencyEntry[]>();
  const kept: DependencyEntry[] = [];
  for (const dependency of analysis.dependencies) {
    if (!dependency.resolvedPath && !dependency.basis && mightNameLeftOut(dependency.specifier, sourcePath, isLeftOut)) {
      // One line for each path as written, as the doc gives one line for each unresolved specifier.
      withheld.set(dependency.specifier, [...(withheld.get(dependency.specifier) ?? []), dependency]);
    } else {
      kept.push(dependency);
    }
  }
  // A notice that names a path no dependency carries (a load that names no file, a reference's HintPath) is looked at
  // too, by each word of its path's text: since 2026-12-04 a notice is written into the doc, and a path left out is
  // never named there (the review of that day found two). It is counted as a connection to a file left out instead.
  const specifiers = [...withheld.values()].flatMap((entries) => entries.map((entry) => entry.specifier));
  const named = (notice: SourceNotice): boolean => specifiers.some((specifier) => notice.subject.includes(specifier));
  const leadsLeftOut = (notice: SourceNotice): boolean =>
    notice.path !== undefined && [notice.path, ...notice.path.split(/[\s"'`(),;|]+/u)].some((written) => written !== "" && mightNameLeftOut(written, sourcePath, isLeftOut));
  const withheldNotices = (analysis.notices ?? []).filter((notice) => !named(notice) && leadsLeftOut(notice));
  if (withheld.size === 0 && withheldNotices.length === 0) return analysis;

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
    dependencies: [...kept, ...placed],
    ...(notices.length > 0 ? { notices } : {})
  };
}

/**
 * How many of a doc's dependency lines lead to files the scan left out: its lines marked {@link LEFT_OUT_QUALIFIER}
 * with no link. The one count every surface says (a file's reader in the Explorer, Knowledge Sources), read from the
 * doc's lines as the graph and the stored form carry them.
 */
export function connectionsToLeftOut(dependencies: readonly { link?: string; to?: string; qualifiers: readonly string[] }[]): number {
  return dependencies.filter((line) => !line.link && !line.to && line.qualifiers.includes(LEFT_OUT_QUALIFIER)).length;
}
