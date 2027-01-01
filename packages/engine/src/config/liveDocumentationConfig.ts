/**
 * Configuration schema, defaults, and byte parser for `.live-documentation.config.json`,
 * along with the extension and filename tables that tell supported source files,
 * media assets, and unsupported files apart.
 *
 * Defaults scan the entire workspace into `.live-documentation/scan.fpk` without
 * hardcoding any workspace-specific layout. `parseLiveDocumentationConfigBytes`
 * decodes UTF-8/UTF-16 byte-order marks from raw bytes instead of reading disk
 * so browser bundles can import config helpers without Node's filesystem.
 */

import path from "../tooling/enginePath";

/**
 * Classifies a tracked workspace artifact into a structural role.
 *
 * The archetype is recorded in each Live Doc's metadata. The generator infers
 * it from path patterns, and consumers can force a value via
 * {@link LiveDocumentationConfig.archetypeOverrides}.
 */
export type LiveDocumentationArchetype =
  | "implementation"
  | "test"
  | "asset"
  | typeof DOCUMENT_ARCHETYPE
  | typeof UNSUPPORTED_ARCHETYPE
  | "stub"
  | "component"
  | "interaction"
  | "data-model"
  | "workflow"
  | "integration"
  | "testing";

/**
 * The archetype of a prose document that a language adapter reads for its
 * structure and links (such as a Markdown file): its headings are public
 * symbols and its links are dependencies, while code-only analyses
 * (reachability, World Map wires, Leiden code communities) keep it apart from
 * executable code. Every reader of the docs takes the fact from the doc's
 * archetype ({@link isDocumentArchetype}), never from a path.
 */
export const DOCUMENT_ARCHETYPE = "document";

/** True for a file whose doc says it is a prose document: its archetype is {@link DOCUMENT_ARCHETYPE}. */
export function isDocumentArchetype(file: { readonly archetype?: string } | undefined): boolean {
  return file?.archetype === DOCUMENT_ARCHETYPE;
}

/**
 * The archetype of a file no reader reads: a kind no reader handles ({@link noReaderHandles}), or a file the reader of
 * its kind found is none of the files it reads (a plain XML schema where the `.xsd` reader reads typed DataSets). Its
 * doc's generated sections are empty because nothing read it, not because it offers and uses nothing. The owner's word
 * (2026-12-03: "Yes! That helps so much! "Unsupported" or "Unscannable" or "Unkown" (A-ha! Perhaps a 'Unkown' class
 * could be a class of node? ...)"), held as "the best mono-word for that category for now", so it lives here alone.
 * Every reader of the docs takes the fact from the doc's archetype ({@link isUnsupported}), never from a path.
 */
export const UNSUPPORTED_ARCHETYPE = "unsupported";

/** True for a file whose doc says no reader read it: its archetype is {@link UNSUPPORTED_ARCHETYPE}. */
export function isUnsupported(file: { readonly archetype?: string } | undefined): boolean {
  return file?.archetype === UNSUPPORTED_ARCHETYPE;
}

/**
 * Complete, resolved configuration for the Live Documentation pipeline.
 *
 * Every CLI command, generator pass, lint rule, and explorer view reads from
 * this shape. Obtain an instance via {@link normalizeLiveDocumentationConfig}
 * which fills missing fields from {@link DEFAULT_LIVE_DOCUMENTATION_CONFIG}.
 *
 * This interface is the single source of truth for how the pipeline discovers
 * workspace files and where derived outputs (`scan.fpk`, `cache/`, `history/`)
 * live.
 */
export interface LiveDocumentationConfig {
  /** Filesystem root where derived Live Documentation outputs (`scan.fpk`, `cache/`, `history/`) live. */
  root: string;
  /** Glob patterns that select source artefacts which should receive Live Docs. */
  glob: string[];
  /** Optional overrides that assign archetypes to matching paths. */
  archetypeOverrides: Record<string, LiveDocumentationArchetype>;
  /** Workspace-relative sample directories: code remains implementation, data remains asset, and test names/directories retain their test role. */
  sampleRoots: string[];
  /**
   * Workspace-relative paths or globs of files declared as entry points, for
   * what no rule infers: a bundler's entry named by a path string in code, a
   * stylesheet a template links. Each matching file's doc carries
   * `- Entry: declared`.
   */
  entryPoints: string[];
  /**
   * Workspace-relative paths or globs that discovery skips: a folder that
   * documents itself, a vendored tree the `.gitignore` does not cover. Read by
   * the rule the archetype overrides and the entry points use (`*` stands for
   * anything within one segment, `**` for anything across segments), so a
   * folder is named with its contents, as `vendor/**`.
   */
  exclude: string[];
  /**
   * Workspace-relative glob patterns for markdown files that Live Docs may link
   * to but that the Explorer must not bundle or show as related documents
   * (for example, a large chat archive). A document the patterns name neither
   * cites a file nor is cited by one.
   */
  bundleExclude: string[];
  /**
   * Whether each file carries a `Cited By` list naming the documents whose
   * markdown links name it, the reverse of the links a file's authored words
   * make, so that a README or a design note that points at a file is related to
   * it as the file's own words would make it. True by default, the owner's rule
   * of 2026-01-06; false keeps the related documents to what the file's own
   * words name, so that no document comes along uninvited (the owner,
   * 2026-10-22). What a document links to is read from the documents discovery
   * finds, held to `exclude` and `bundleExclude`.
   */
  citedBy: boolean;
  /**
   * The board the Explorer draws its World Map from, as a path from the
   * workspace root; a `--board` given to a command takes its place. Absent by
   * default, when the Explorer opens on the Local Map. Where a board lives was
   * left open on 2026-09-28 until a command had to find one it was not handed,
   * which `live-documentation:visualize -- --workspace <folder>` did on 2026-11-12.
   */
  board?: string;
}

/**
 * Partial input shape accepted by {@link normalizeLiveDocumentationConfig}.
 *
 * Consumers (CLI flags, `.live-documentation.config.json`) provide only the fields they
 * want to override; everything else falls back to
 * {@link DEFAULT_LIVE_DOCUMENTATION_CONFIG}.
 */
export type LiveDocumentationConfigInput = Partial<LiveDocumentationConfig>;

/** Canonical filename for a workspace's Live Documentation configuration file. */
export const LIVE_DOCUMENTATION_CONFIG_FILENAME = ".live-documentation.config.json";
/** Canonical console prefix printed by Live Documentation CLI commands and generator logs. */
export const LIVE_DOCUMENTATION_LOG_PREFIX = "[live-documentation]";
/** Default root directory for derived Live Documentation outputs (`".live-documentation"`). */
export const LIVE_DOCUMENTATION_DEFAULT_ROOT = ".live-documentation";
/** Canonical filename for the compact binary stored-form scan under the configured docs root. */
export const STORED_FORM_FILENAME = "scan.fpk";

const WINDOWS_DRIVE_PREFIX = /^[A-Za-z]:/u;

/**
 * Validates and normalizes a configured output root folder (`root` in `.live-documentation.config.json` or `--root`).
 * Refuses non-strings, NUL bytes, POSIX or Windows absolute paths (including drive-letter and UNC paths), parent-folder
 * traversal (`..`), and `.` (the workspace itself) so derived outputs stay strictly inside the scanned workspace.
 */
export function normalizeConfigRoot(
  value: unknown,
  fallback: string = LIVE_DOCUMENTATION_DEFAULT_ROOT
): string {
  if (value === undefined) return fallback;
  if (typeof value !== "string") {
    throw new Error("Invalid configuration \"root\": expected a string.");
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) return fallback;
  if (trimmed.includes("\0")) {
    throw new Error("Invalid configuration \"root\": contains a NUL byte.");
  }
  if (trimmed.startsWith("/") || trimmed.startsWith("\\") || WINDOWS_DRIVE_PREFIX.test(trimmed)) {
    throw new Error(`Invalid configuration "root" (${trimmed}): must be a relative folder inside the workspace. Use --stored-form <file> to write a scan outside the workspace.`);
  }
  const rawSegments = trimmed.replace(/\\/gu, "/").split("/");
  if (rawSegments.includes("..")) {
    throw new Error(`Invalid configuration "root" (${trimmed}): cannot climb out of the workspace with "..". Use --stored-form <file> to write a scan outside the workspace.`);
  }
  const segments = rawSegments.filter((segment) => segment !== "" && segment !== ".");
  if (segments.length === 0) {
    throw new Error(`Invalid configuration "root" (${trimmed}): must name a subfolder inside the workspace, not the workspace itself.`);
  }
  return segments.join("/");
}

/**
 * Canonical path to a workspace's stored-form scan (`<workspaceRoot>/<root>/scan.fpk`).
 * Uses pure path arithmetic with no Node imports so browser bundles can call it too.
 */
export function storedFormPath(
  workspaceRoot: string,
  config: Pick<LiveDocumentationConfig, "root">
): string {
  return path.join(workspaceRoot, normalizeConfigRoot(config.root), STORED_FORM_FILENAME);
}
/**
 * The extensions of SQL scripts. Beside `.sql` stand the ones Oracle's tools write: a package's specification and its body
 * (`.pks`, `.pkb`), a type's (`.tps`, `.tpb`), both in one (`.pck`), a procedure, a function, a trigger, a synonym; and
 * `.SqlDataProvider`, in which DotNetNuke and its modules keep SQL Server's.
 */
export const SQL_SCRIPT_EXTENSIONS: readonly string[] = [".sql", ".pks", ".pkb", ".pck", ".tps", ".tpb", ".prc", ".fnc", ".trg", ".syn", ".sqldataprovider"];

const MARKDOWN_EXTENSIONS: readonly string[] = [".md", ".markdown"];

/** The extensions of documents, prose written for people to read: Markdown, reStructuredText and AsciiDoc. */
export const DOCUMENT_EXTENSIONS: readonly string[] = [...MARKDOWN_EXTENSIONS, ".rst", ".adoc", ".asciidoc"];

/**
 * The plain-text documents that a repository conventionally holds, by name, with no extension or `.txt`: a readme, a
 * licence and its kin (`LICENSE-MIT`, `COPYING`, `NOTICE`), a changelog, the authors, how to contribute. Anything with
 * another extension (`license.ts`, `readme-generator.ts`) is not one of them.
 */
const PLAIN_TEXT_DOCUMENT = /^(?:readme|licen[cs]e|unlicense|copying|notice|changelog|authors|contributing)(?:[-_][a-z0-9-]+(?:\.[0-9]+)*)?(?:\.txt)?$/iu;

/** True for a file name by which a repository keeps a document in plain text ({@link PLAIN_TEXT_DOCUMENT}). */
export function isPlainTextDocumentName(name: string): boolean {
  return PLAIN_TEXT_DOCUMENT.test(name);
}

/** The extension of a path's file name in lower case, with its dot; empty where it has none, or only a dot in front. */
function extensionOf(relativePath: string): string {
  const name = relativePath.slice(relativePath.lastIndexOf("/") + 1);
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot).toLowerCase() : "";
}

/** True for a Markdown document by its extension, whatever its case: the one format of documents whose text a page can render. */
export function isMarkdownDocument(relativePath: string): boolean {
  return MARKDOWN_EXTENSIONS.includes(extensionOf(relativePath));
}

/**
 * True for a document: a file whose extension says it is prose for people ({@link DOCUMENT_EXTENSIONS}), or a plain-text
 * document by its conventional name ({@link isPlainTextDocumentName}).
 *
 * @param relativePath - Workspace-relative path with forward slashes.
 */
export function isDocumentPath(relativePath: string): boolean {
  return DOCUMENT_EXTENSIONS.includes(extensionOf(relativePath)) || isPlainTextDocumentName(relativePath.slice(relativePath.lastIndexOf("/") + 1));
}

/**
 * The extensions of every file the generator can read: the scripts the
 * built-in TypeScript parser reads, then each language adapter's files. Every
 * adapter's extensions are here, and a test holds the registry to it. Any
 * other file is documented too, but by a doc whose generated sections are
 * empty because nothing reads it ({@link hasReader}).
 */
export const LIVE_DOCUMENTATION_SOURCE_EXTENSIONS: readonly string[] = [
  // The built-in TypeScript parser
  ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".mts", ".cts",
  // C and C++
  ".c", ".h", ".cpp", ".cc", ".cxx", ".hpp", ".hh", ".hxx", ".inl",
  // C# and ASP.NET markup
  ".cs", ".aspx", ".ascx", ".master", ".ashx", ".asmx", ".asax", ".svc", ".cshtml", ".razor",
  // .NET configuration, project and solution files
  ".config", ".csproj", ".vbproj", ".fsproj", ".sln", ".slnx",
  // .NET data access designers: typed DataSets, LINQ to SQL and Entity Framework models
  ".xsd", ".dbml", ".edmx",
  ".css",
  ".go",
  ".html", ".htm",
  ".java",
  ".json",
  ...DOCUMENT_EXTENSIONS,
  ".proto",
  ".ps1", ".psm1", ".psd1",
  ".py",
  ".rb", ".rake", ".gemspec", ".ru",
  ".rs",
  ...SQL_SCRIPT_EXTENSIONS,
  // Windows of WPF, WinUI, MAUI and Avalonia
  ".xaml", ".axaml"
];

/**
 * The names of the files an adapter reads by name rather than by extension:
 * the package manifests whose extension (`.toml`, `.xml`, `.mod`) is shared by
 * files that are not manifests, which no reader reads, and Ruby's scripts that have none. A test holds the
 * registry's file names to this list.
 */
export const LIVE_DOCUMENTATION_SOURCE_FILE_NAMES: readonly string[] = [
  "Cargo.toml",
  "Gemfile",
  "go.mod",
  "pom.xml",
  "pyproject.toml",
  "Rakefile"
];

/**
 * The extensions of the static assets, images, fonts and media: files with
 * nothing in them for a reader to find, so that the empty generated sections
 * of their docs are the whole truth and need no note saying otherwise.
 */
export const LIVE_DOCUMENTATION_ASSET_EXTENSIONS: readonly string[] = [
  ".png", ".jpg", ".jpeg", ".gif", ".svg", ".ico", ".webp",
  ".woff", ".woff2", ".ttf", ".eot",
  ".mp4", ".webm", ".mp3", ".wav", ".ogg"
];

/**
 * True when the TypeScript parser or a language adapter reads the file, by
 * its name or its extension, a document in plain text among them ({@link isPlainTextDocumentName}). A file no reader handles still gets a doc, and
 * that doc starts with a note in its authored block saying why its generated
 * sections are empty, unless it is an image, a font or a recording
 * ({@link LIVE_DOCUMENTATION_ASSET_EXTENSIONS}), which has nothing to read.
 *
 * @param relativePath - Workspace-relative path with forward slashes.
 */
export function hasReader(relativePath: string): boolean {
  const name = relativePath.slice(relativePath.lastIndexOf("/") + 1);
  return LIVE_DOCUMENTATION_SOURCE_FILE_NAMES.includes(name)
    || LIVE_DOCUMENTATION_SOURCE_EXTENSIONS.includes(extensionOf(name))
    || isPlainTextDocumentName(name);
}

/** True for an image, a font or a recording, by its extension: a file with nothing for a reader to find. */
export function isMediaAsset(relativePath: string): boolean {
  return LIVE_DOCUMENTATION_ASSET_EXTENSIONS.includes(extensionOf(relativePath));
}

/**
 * True for a file no reader handles that could hold what a reader finds: not
 * read by its name or its extension ({@link hasReader}), and not an image, a
 * font or a recording ({@link isMediaAsset}). The archetype's rule reads it
 * (`resolveArchetype`): such a file's doc says {@link UNSUPPORTED_ARCHETYPE},
 * and every reader of the docs takes the fact from there. Read by path alone
 * only where there is no doc yet: the scanning page's leave-out screen, which
 * says what a scan would read before it reads anything.
 *
 * @param relativePath - Workspace-relative path with forward slashes.
 */
export function noReaderHandles(relativePath: string): boolean {
  return !hasReader(relativePath) && !isMediaAsset(relativePath);
}

/**
 * The default glob: every file, anywhere in the workspace, hidden ones
 * included, so that a cold run over any repository is honest about what it
 * holds. A file carries authorial intent or wiring whether or not a reader
 * understands it yet: "Is there authorial decisionmaking to convey here? If
 * so, there should be a live documentation file for it." (the owner,
 * 2026-10-15). Discovery then removes the kinds of file that are never on the
 * map (`.git`, `node_modules`, this tool's own output and lock files, which the
 * scan counts; the owner's list of 2026-10-22, from which documents came back in
 * December and January), what git ignores, and what the configuration's
 * `exclude` names. A repository
 * that wants a narrower set names its own globs.
 */
export const LIVE_DOCUMENTATION_DEFAULT_GLOBS: readonly string[] = ["**/*"];

/**
 * Fully-resolved default configuration used when no `.live-documentation.config.json`
 * is present or when individual fields are omitted from the input.
 */
export const DEFAULT_LIVE_DOCUMENTATION_CONFIG: LiveDocumentationConfig = {
  root: LIVE_DOCUMENTATION_DEFAULT_ROOT,
  glob: [...LIVE_DOCUMENTATION_DEFAULT_GLOBS],
  archetypeOverrides: {},
  sampleRoots: [],
  entryPoints: [],
  exclude: [],
  bundleExclude: [],
  citedBy: true
};

/**
 * Merges a partial config input with {@link DEFAULT_LIVE_DOCUMENTATION_CONFIG},
 * producing a fully-resolved {@link LiveDocumentationConfig}.
 *
 * Handles edge cases: blank strings fall back to defaults and globs are
 * deduped. This is the canonical entry point for every CLI and server path
 * that needs a config object.
 *
 * @param input - Partial overrides, typically parsed from `.live-documentation.config.json`
 *   or CLI flags. When `undefined`, returns the default config unchanged.
 * @returns A complete, immutable configuration ready for pipeline consumption.
 */
export function normalizeLiveDocumentationConfig(
  input?: LiveDocumentationConfigInput
): LiveDocumentationConfig {
  if (input !== undefined && (typeof input !== "object" || input === null || Array.isArray(input))) {
    throw new Error("Invalid Live Documentation configuration: expected a JSON object.");
  }
  const root = normalizeConfigRoot(input?.root, DEFAULT_LIVE_DOCUMENTATION_CONFIG.root);

  const inputGlobs = expectStringArray(input?.glob, "glob");
  const glob = inputGlobs && inputGlobs.length
    ? dedupeStrings(inputGlobs)
    : [...DEFAULT_LIVE_DOCUMENTATION_CONFIG.glob];

  let archetypeOverrides: Record<string, LiveDocumentationArchetype> = {};
  if (input?.archetypeOverrides !== undefined) {
    if (typeof input.archetypeOverrides !== "object" || input.archetypeOverrides === null || Array.isArray(input.archetypeOverrides)) {
      throw new Error("Invalid configuration \"archetypeOverrides\": expected an object mapping patterns to archetype names.");
    }
    for (const [pattern, value] of Object.entries(input.archetypeOverrides)) {
      if (typeof value !== "string") {
        throw new Error(`Invalid configuration "archetypeOverrides" entry for "${pattern}": expected a string.`);
      }
    }
    archetypeOverrides = { ...input.archetypeOverrides };
  }

  const inputBundleExclude = expectStringArray(input?.bundleExclude, "bundleExclude");
  const bundleExclude = inputBundleExclude ? dedupeStrings(inputBundleExclude) : [];
  const sampleRoots = dedupeStrings(expectStringArray(input?.sampleRoots, "sampleRoots") ?? [])
    .map(entry => entry.replace(/\\/g, "/").replace(/^(?:\.\/)+/, "").replace(/\/+$/, "") || ".");
  const entryPoints = normalizeWorkspacePatterns(expectStringArray(input?.entryPoints, "entryPoints"));
  const exclude = normalizeWorkspacePatterns(expectStringArray(input?.exclude, "exclude"));
  if (input?.board !== undefined && typeof input.board !== "string") {
    throw new Error("Invalid configuration \"board\": expected a string.");
  }
  const board = input?.board !== undefined ? normalizeWorkspacePatterns([input.board])[0] : undefined;
  if (input?.citedBy !== undefined && typeof input.citedBy !== "boolean") {
    throw new Error("Invalid configuration \"citedBy\": expected a boolean.");
  }

  return {
    root,
    glob,
    archetypeOverrides,
    sampleRoots: [...new Set(sampleRoots)],
    entryPoints,
    exclude,
    bundleExclude,
    citedBy: input?.citedBy ?? DEFAULT_LIVE_DOCUMENTATION_CONFIG.citedBy,
    ...(board ? { board } : {})
  };
}

/**
 * The settings a `.live-documentation.config.json` holds, from the file's bytes as it
 * was saved: decoded by its byte-order mark, UTF-8 with or without one, or
 * UTF-16 little- or big-endian after one, then parsed as JSON. Windows
 * PowerShell 5.1 writes the mark with `Set-Content -Encoding UTF8`, and UTF-16
 * with `Out-File` and `>`; until 2026-11-19 every command stopped on such a
 * file. Every reader of the configuration, the commands and the history's
 * lens, parses it here. It reads no file itself, so that this module stays one
 * the Explorer's page can carry: the caller reads the bytes, and says which
 * file it could not read.
 *
 * @throws SyntaxError when the text is not JSON, or Error when the JSON root is not an object.
 */
export function parseLiveDocumentationConfigBytes(bytes: Uint8Array): LiveDocumentationConfigInput {
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : "utf-8";
  // The decoder drops the mark of the encoding it decodes.
  const parsed: unknown = JSON.parse(new TextDecoder(encoding).decode(bytes));
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("Configuration must be a JSON object.");
  }
  return parsed;
}

function expectStringArray(value: unknown, field: string): string[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || !value.every((item): item is string => typeof item === "string")) {
    throw new Error(`Invalid configuration "${field}": expected an array of strings.`);
  }
  return value;
}

/** Workspace-relative paths or globs as a configuration names them: trimmed, with forward slashes, without a leading `./`, deduplicated. */
function normalizeWorkspacePatterns(source: string[] | undefined): string[] {
  const patterns = dedupeStrings(Array.isArray(source) ? source : [])
    .map((pattern) => pattern.replace(/\\/g, "/").replace(/^(?:\.\/)+/, ""));
  return [...new Set(patterns)];
}

function dedupeStrings(source: string[]): string[] {
  const seen = new Set<string>();
  for (const value of source) {
    const normalized = value.trim();
    if (!normalized) {
      continue;
    }
    seen.add(normalized);
  }
  return Array.from(seen);
}
