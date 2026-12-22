/**
 * Shared data shapes passed between source analyzers, the workspace symbol and
 * entry indexes, Markdown renderers, and the stored-form writer.
 *
 * Covers per-file analysis output (`SourceAnalysisResult`), exported symbols
 * with lexical `TypeReference` bindings (`bound`, `global`, `local`, `import`),
 * dependencies (including `reExportAll` vs. namespace exports and contract or
 * config basis), structured doc comments, and program or manifest entries.
 */

import type { LineSpan, SymbolBinding } from "./document";

export type { LineSpan, SymbolBinding };

// ============================================================================
// Source Analysis Result Types
// ============================================================================

/** The SQL database engine uniquely identified by a script's token stream or a caller's concrete provider types. */
export type SqlEngine = "sqlserver" | "mysql" | "postgresql" | "oracle" | "sqlite";

/** WCF listener binding and resolved SOAP contract metadata attached in-memory to an `address` symbol location during a scan. */
export interface WcfListenerMeta {
  /** WCF `<endpoint binding="...">` name (e.g. `basicHttpBinding`, `wsHttpBinding`, `netTcpBinding`, `customBinding`). */
  binding?: string;
  /** Resolved transport scheme for a `customBinding` (or standard binding), e.g. `http`, `https`, `net.tcp`. */
  scheme?: string;
  /** Resolved SOAP contract names (`{namespace}Name`) served by this endpoint, when resolved in reach. */
  contracts?: string[];
}

/**
 * Result of analyzing a source file for symbols and dependencies.
 */
export interface SourceAnalysisResult {
  /** Top-level file comment or docstring extracted from the source file, in normalized Markdown prose; absent when the file carries none. */
  description?: string;
  symbols: PublicSymbolEntry[];
  dependencies: DependencyEntry[];
  reExportedSymbols?: ReExportedSymbolInfo[];
  /** Present when the file holds the language's program entry point. */
  program?: ProgramEntry;
  /** The files this file declares as entries: a manifest's scripts, binaries and main module. */
  declares?: DeclaredEntry[];
  /**
   * Why the reader drew nothing where a person might look for something: a reason, a short fixed phrase the reader
   * chooses so that counts add up across files, and the subject it concerns. The generator counts them at the end of a
   * run; they are said, never written into a Live Doc (2026-11-19).
   */
  notices?: SourceNotice[];
  /** What the file says of which files exist for the tests, where their paths cannot show it ({@link TestFacts}). */
  tests?: TestFacts;
  /**
   * The lines of the file the reader could not read, in order and apart; absent when it read every line. A reader that
   * parses with a grammar says where the grammar could not follow the text (`unreadLines` of `treeSitter.ts`), so that
   * a file the reader could not read is never shown as one that declares and uses nothing (2026-12-04).
   */
  unreadLines?: LineSpan[];
  /**
   * Present when the reader of the file's kind found the file is none of the files it reads: an `.xsd` that holds no
   * typed DataSet, a `.config` that is no .NET configuration. Its archetype is then `unsupported`, as a file of a kind
   * no reader handles is (`resolveArchetype`), and nothing the reader returns beside it is drawn.
   */
  unsupported?: true;
  /** In-memory SQL engine uniquely identified by this SQL script's own tokens; propagated into {@link ResolvedSymbolLocation.sqlEngine}. */
  sqlEngine?: SqlEngine;
  /** In-memory WCF listener endpoint metadata keyed by listening address; propagated into {@link ResolvedSymbolLocation.wcfListeners}. */
  wcfListeners?: Record<string, WcfListenerMeta[]>;
}

/**
 * What a reader learns of which files exist for the tests that no path shows, gathered by the first pass into the
 * {@link WorkspaceTestIndex} and read by the rules of tests of `archetype.ts` (2026-11-21).
 */
export interface TestFacts {
  /** A .NET project's folder, `""` for the workspace's own, and whether the project is a test project. */
  project?: { folder: string; test: boolean };
  /** Files compiled for the tests alone: a Rust module declared under `#[cfg(test)]`, and the modules beneath it. */
  files?: string[];
  /** The schemas the script makes tSQLt test classes, case folded. */
  testClasses?: string[];
  /** The schemas, case folded, in which the script creates a procedure whose name begins with `test`. */
  testProcedureSchemas?: string[];
}

/** The workspace's {@link TestFacts}, by the first pass beside the symbol and entry indexes. */
export interface WorkspaceTestIndex {
  /** Every .NET project's folder (`""` for the workspace's own), and whether its project is a test project. */
  projects: Map<string, boolean>;
  /** The files that exist for the tests by a reader's fact: Rust's test-only modules, the scripts of tSQLt's test classes. */
  files: Set<string>;
}

/** One thing a reader leaves undrawn, and why: as `{ reason: "paths several projects hold, left unlinked", subject: "~/Site.master" }`. */
export interface SourceNotice {
  reason: string;
  subject: string;
  /**
   * The text as written in which the notice's subject names a path, where it names one (a directive's path, a load's
   * text, a reference's HintPath), so that the one rule which never names a path the scan left out can look at it
   * (`withholdLeftOutPaths`); never written anywhere itself. Absent for a notice that names no path (a type, a procedure).
   */
  path?: string;
}

/**
 * The language's program entry point, read from the file's own text.
 *
 * @remarks
 * A language that names the function which starts the program gives its
 * name (`main`, `Main`), whether or not the function is public; a guard
 * (`if __name__ == "__main__"`, `if __FILE__ == $0`), top-level statements or
 * a script file kind (`.ps1`) name none.
 */
export interface ProgramEntry {
  symbol?: string;
  /** The line the symbol is declared on, which tells the entry apart from a namesake in the same file. */
  line?: number;
}

/**
 * A file that another file declares as an entry: a manifest's script or
 * binary runs it (`command`), or a manifest's `main` names it as the package's
 * module (`module`).
 */
export interface DeclaredEntry {
  reason: "command" | "module";
  /** Workspace-relative path of the file declared, with forward slashes. */
  file: string;
  /** The script's or binary's name; absent for a module. */
  name?: string;
}

/** What one manifest declares about a file, as the workspace entry index records it. */
export interface DeclaredBy {
  /** Workspace-relative path of the manifest. */
  declarer: string;
  reason: "command" | "module";
  name?: string;
}

/**
 * The files that manifests declare as entries, keyed by the declared file's
 * workspace-relative path, built in the first pass beside the symbol index so
 * that the second pass writes each file's `Entry` lines from it.
 */
export type WorkspaceEntryIndex = Map<string, DeclaredBy[]>;

// ============================================================================
// Symbol Location & Index Types
// ============================================================================

/**
 * Represents a resolved symbol location in the Live Documentation workspace.
 *
 * @remarks
 * This interface maps a symbol name to its Live Doc file path and anchor,
 * enabling cross-Live-Doc linking when type references are rendered.
 *
 * @see WorkspaceSymbolIndex
 */
export interface ResolvedSymbolLocation {
  /**
   * Workspace-relative path to the source file (e.g., "src/types.ts").
   */
  sourcePath: string;

  /**
   * The anchor slug for the symbol within the Live Doc (e.g., "symbol-widget").
   */
  anchor: string;

  /**
   * The kind of symbol (e.g., "class", "interface", "type", "function").
   */
  kind: string;

  /** True when the file re-exports the symbol rather than declaring it. */
  isReExport?: boolean;

  /** True for a classic script's global, which another script reaches by its name alone (`classicScripts.ts`). */
  isGlobal?: boolean;

  /** The line the symbol is declared at, which tells it from a namesake of the same file, an overload. */
  line?: number;

  /** A provider established by this file's re-export syntax, never inferred by name proximity. */
  reExport?: { sourcePath: string; exportedName: string };

  /**
   * Present when the name indexed is not the symbol's own but one it answers to outside its language
   * ({@link PublicSymbolEntry.openings}, {@link PublicSymbolEntry.contracts}): `opening` for a name it serves, `contract`
   * for a contract it declares. The location's `kind` is then the binding's (`route`, `service-contract`) and its
   * `anchor` the symbol's, so that a call matched to the name lands on the symbol that answers it.
   */
  binding?: "opening" | "contract";

  /** In-memory SQL engine uniquely identified by the declaring SQL script's own tokens during this scan. */
  sqlEngine?: SqlEngine;

  /** In-memory WCF listener endpoint metadata attached to an `address` symbol location during this scan. */
  wcfListeners?: WcfListenerMeta[];
}

/**
 * A workspace-wide index mapping symbol names to their Live Doc locations.
 *
 * @remarks
 * This index is built during Live Doc generation by collecting all exported
 * symbols from all tracked files. It enables type reference resolution:
 * when a symbol's return type or parameter type is a type defined elsewhere
 * in the workspace, we can render it as a link to that type's Live Doc.
 *
 * The index supports multiple symbols with the same name (from different files)
 * by storing an array of locations. Resolution prefers exact matches and
 * falls back to qualified name matching when ambiguous.
 *
 * @example
 * ```typescript
 * const index: WorkspaceSymbolIndex = new Map([
 *   ["Widget", [{ sourcePath: "src/types.ts", anchor: "symbol-widget", kind: "interface" }]],
 *   ["processWidget", [{ sourcePath: "src/core.ts", anchor: "symbol-processwidget", kind: "function" }]]
 * ]);
 * ```
 *
 * @see ResolvedSymbolLocation
 * @see buildWorkspaceIndexes
 */
export type WorkspaceSymbolIndex = Map<string, ResolvedSymbolLocation[]>;

// ============================================================================
// Type Reference Types
// ============================================================================

/**
 * Represents a type reference extracted from a symbol's signature.
 *
 * @remarks
 * Type references capture the relationship between a symbol and the types it uses,
 * enabling cross-Live-Doc linking when those types are defined in other workspace files.
 * This powers the "type-aware symbol linking" feature in the Explorer's Local Map.
 *
 * @see PublicSymbolEntry.typeReferences
 * @see collectTypeReferences
 */
export interface TypeReference {
  /**
   * The name of the referenced type as it appears in the source code.
   * For qualified names like `Foo.Bar`, this contains the full path.
   */
  name: string;

  /**
   * Known lexical binding; absent for references whose origin was not established by the reader. `bound`: a type
   * parameter, linked nowhere; `global`: in a module, a name neither imported nor declared by the file, which only the
   * language or an ambient declaration gives, linked nowhere; `local`: the file's own declaration, linked within the
   * file or nowhere; `import`: the provider the import names.
   */
  binding?:
    | { kind: "bound" }
    | { kind: "global" }
    | { kind: "local" }
    | { kind: "import"; specifier: string; exportedName: string };

  /**
   * The role this type plays in the symbol's signature.
   * - `return`: The function/method return type
   * - `parameter`: A function/method parameter type
   * - `extends`: A class/interface extension
   * - `implements`: An interface implementation
   * - `property`: A property/field type (for classes/interfaces)
   * - `generic-constraint`: A generic type parameter constraint (e.g., `T extends Widget`)
   * - `type-argument`: A generic type argument (e.g., `Promise<Widget>`)
   */
  role:
    | "return"
    | "parameter"
    | "extends"
    | "implements"
    | "property"
    | "generic-constraint"
    | "type-argument";

  /**
   * For parameter types, the name of the parameter this type belongs to.
   */
  parameterName?: string;

  /**
   * For type arguments, the index position in the generic type (e.g., 0 for first argument).
   */
  argumentIndex?: number;

  /**
   * Whether this type appears in a union (e.g., `Widget | Error`).
   */
  isUnionMember?: boolean;

  /**
   * Whether this type appears in an intersection (e.g., `Widget & Serializable`).
   */
  isIntersectionMember?: boolean;

  /**
   * Whether this type is wrapped in an array (e.g., `Widget[]`).
   */
  isArrayElement?: boolean;

  /**
   * Whether this type is wrapped in a Promise (e.g., `Promise<Widget>`).
   */
  isPromiseResolution?: boolean;
}

// ============================================================================
// Public Symbol Types
// ============================================================================

/**
 * One named part of what a symbol is made of, as a reader hands it on: a field of a type, a column of a table, a key
 * of a JSON file, a value an enumeration lists, what a type can do, or what a function takes and gives.
 *
 * @remarks
 * Parts stand in the order the source writes them. They hold names and shapes only: never a value, a default or a line
 * of source, and never a member the source marks private. Where the type is written on the spot its own parts stand
 * under it; where it has a name, the name's declaration has them, and {@link SymbolPart.references} leads there.
 */
export interface SymbolPart {
  /** The name as the source writes it; empty where the source gives none (what a function gives, a type a union names). */
  name: string;

  /**
   * What the part is to its symbol; absent for a thing it holds.
   * - `takes`: an argument of a function
   * - `gives`: what a function gives back
   * - `choice`: one of the values or types it can be
   * - `does`: something it can do (a method)
   */
  role?: "takes" | "gives" | "choice" | "does";

  /** The type in names and shape, by the rule of `reducedParameterList` (`address.ts`); absent where the source spells none. */
  type?: string;

  /** Whether it holds many of its type: an array, a list, a set, a dictionary. */
  many?: boolean;

  /** Whether the source lets it be left out or hold nothing. */
  optional?: boolean;

  /** The names in its type that could be declared in the workspace, resolved where the file is composed. */
  references?: TypeReference[];

  /** The parts of a type written on the spot. */
  parts?: SymbolPart[];

  /** What the author wrote about it, in one paragraph. */
  summary?: string;

  /**
   * Where the part is a public symbol of the file too: that symbol's name, and the line it is declared at where its
   * reader tells lines. What is under such a part stands once, on that symbol.
   */
  symbol?: { name: string; line?: number };
}

/**
 * Describes a public symbol exported from a source file.
 *
 * @remarks
 * This interface captures the essential metadata for each exported symbol,
 * including its name, kind, location, documentation, and type references.
 * The `typeReferences` field enables cross-Live-Doc linking when types
 * are defined in other workspace files.
 *
 * @see collectExportedSymbols
 * @see TypeReference
 */
export interface PublicSymbolEntry {
  /** The symbol's exported name. */
  name: string;

  /** The kind of symbol (function, class, interface, type, enum, const, etc.). */
  kind: string;

  /** Whether this is a default export. */
  isDefault?: boolean;

  /** Whether this is a type-only export. */
  isTypeOnly?: boolean;

  /** True when the file only re-exports the symbol from elsewhere and declares nothing itself. */
  isReExport?: boolean;

  /** True for a name a browser's classic script declares at its own level, which every script of the page can name (`classicScripts.ts`). */
  isGlobal?: boolean;

  /** Source location where the symbol is defined. */
  location?: LocationInfo;

  /** Extracted documentation from JSDoc, XML comments, docstrings, etc. */
  documentation?: SymbolDocumentation;

  /** Fully qualified name for nested/namespaced symbols. */
  qualifiedName?: string;

  /**
   * Type references extracted from the symbol's signature.
   *
   * @remarks
   * For functions, this includes return types and parameter types.
   * For classes, this includes extends/implements clauses and property types.
   * For interfaces, this includes extends clauses and property types.
   * For type aliases, this includes the aliased type's references.
   *
   * Only types that could potentially be linked to other Live Docs are included;
   * primitive types (string, number, boolean, etc.) are excluded.
   */
  typeReferences?: TypeReference[];

  /** What the symbol is made of, in source order; absent where its reader found nothing to list. */
  parts?: SymbolPart[];

  /**
   * The names a caller outside the scan reaches this symbol by, each served here: a route an action answers, the SOAP
   * contract a hosted service answers. Written on the symbol as its `Opening:` lines (`SymbolBlock.openings`); the file
   * is an entry by each, and a World Map thing that holds it offers each as a door.
   */
  openings?: SymbolBinding[];

  /**
   * The contracts this symbol declares without serving them here, such as a WCF `[ServiceContract]` interface's
   * `{namespace}Name`: a generated proxy is joined to it by that name, and it is never a door or an entry by it.
   */
  contracts?: SymbolBinding[];

  /**
   * The names of what holds the symbol inside its file, outermost first and joined by `.`: the type a member belongs
   * to, the types a nested type stands in, the function a nested function is declared in. It tells two symbols of one
   * name apart without their order (`Order.OrderId`, `OrderDetail.OrderId`). An empty string says the reader knows
   * that nothing holds the symbol; absent, the composer takes the holder from {@link qualifiedName} where that ends in
   * the symbol's own name. Kept only on a symbol whose name another symbol of the file has.
   */
  owner?: string;

  /**
   * The symbol's parameter list reduced to type names and their shape, made by `reducedParameterList` (`address.ts`):
   * its own type parameters, then the type of each parameter, and nothing else of the source. Never a parameter's
   * name, a default, a literal value, the members of an inline type, an attribute, or any part of a module path: a
   * qualified name is its last segment only, so no folder's name can ride in on one (the security review of
   * 2026-12-16, section 4, on the owner's rule of 2026-12-03 that a left-out path is never written). Kept only on a
   * symbol whose name another symbol of the file has.
   */
  reducedParameters?: string;
}

// ============================================================================
// Dependency Types
// ============================================================================

/**
 * How a dependency was observed, when it was not read from source.
 *
 * @remarks
 * Within a folder, edges are observed from source: an import, a reference, a
 * type the language resolves. Between systems they are observed from a
 * contract (a route, a procedure or a table that one file serves under a name
 * and another calls by that name) or from configuration (an address one
 * configuration file listens on and another points at). The picture draws the
 * three differently, so every edge says which it is; source is the default and
 * carries no mark.
 */
export type DependencyBasis = "contract" | "configuration";

/**
 * Describes a dependency imported or exported from a source file.
 */
export interface DependencyEntry {
  specifier: string;
  resolvedPath?: string;
  /** A declaration in this file that names the dependency. Its position distinguishes overloads, even on one line. */
  fromSymbol?: Pick<PublicSymbolEntry, "kind" | "name" | "location">;
  symbols: string[];
  kind: "import" | "export" | "require";
  /** Every name the statement brings is a type by a written `type`, the statement's own or each name's: `import type { A }`, `import { type A, type B }`. */
  isTypeOnly?: boolean;
  /**
   * The names of `symbols` a written `type` marks, each name's own or its statement's: in `import { type A, b }`, `A`
   * alone (2026-11-22; before, only a statement's modifier was read, so `A` went unmarked).
   */
  typeOnlySymbols?: string[];
  location?: LocationInfo;
  symbolTargets?: Record<string, string>;
  /** A bare `export * from` whose provider's names become this file's re-export anchors. */
  reExportAll?: boolean;
  /** How the dependency was observed, when not from source. */
  basis?: DependencyBasis;
  /**
   * The kind of opening this reference names. It distinguishes a listener from an identically named setting.
   * For a name kept without a link, the doc records the kind so a join matches only openings of that kind.
   */
  opening?: string;
  /**
   * True for a dependency put in place of one that might lead to a path the scan's rules leave out: its specifier is
   * then the fixed label `leftOutPaths.ts` gives, never the path. Set by that one rule alone, after the reader.
   */
  leftOut?: boolean;
}

/**
 * Describes a re-exported symbol from another module.
 */
export interface ReExportedSymbolInfo {
  name: string;
  kind: string;
  isTypeOnly?: boolean;
  location?: LocationInfo;
  sourceModulePath?: string;
}

// ============================================================================
// Location Types
// ============================================================================

/**
 * Source location information (1-indexed line and character).
 */
export interface LocationInfo {
  line: number;
  character: number;
}

// ============================================================================
// Documentation Types
// ============================================================================

/**
 * Fields that can appear in symbol documentation.
 */
export type SymbolDocumentationField =
  | "summary"
  | "remarks"
  | "parameters"
  | "typeParameters"
  | "returns"
  | "value"
  | "exceptions"
  | "examples"
  | "links"
  | "rawFragments";

/**
 * Parameter documentation from JSDoc or XML comments.
 */
export interface SymbolDocumentationParameter {
  name: string;
  description?: string;
}

/**
 * Exception documentation from @throws/@exception tags.
 */
export interface SymbolDocumentationException {
  type?: string;
  description?: string;
}

/**
 * Example documentation from @example tags.
 */
export interface SymbolDocumentationExample {
  description?: string;
  code?: string;
  language?: string;
}

/**
 * Link kind for @see/@link tags.
 */
export type SymbolDocumentationLinkKind = "cref" | "href" | "unknown";

/**
 * Link documentation from @see/@link tags.
 *
 * @remarks
 * A `cref` link is the author's word that the symbol is related to the one it names (the owner, 2026-11-21: "If an
 * author made an effort to tell us in their own words that these two things are related, we should honor their
 * word"). Where the reader resolves the name to declarations of the workspace, `targets` says where; the Live Doc then
 * writes the line as a link to each, and the graph holds it as a relation of its own, apart from the edges, so that
 * no reachability, path or dead-code answer follows it.
 */
export interface SymbolDocumentationLink {
  kind: SymbolDocumentationLinkKind;
  target: string;
  text?: string;
  /** The documentation element that carries the reference, when it is not a `see` or a `seealso`: `exception`, `inheritdoc`, `permission`. */
  element?: string;
  /** The declarations the reference names, as the reader resolves it: none when it resolves to nothing the workspace declares. */
  targets?: SymbolDocumentationTarget[];
}

/** A declaration a documentation reference names: the file that declares it, and the symbol of that file it lands on. */
export interface SymbolDocumentationTarget {
  /** Workspace-relative path of the declaring file. */
  path: string;
  /** The name of the file's symbol the reference lands on: the member it names, or the type that holds a member the file publishes no symbol for. */
  symbol: string;
  /** The symbol's line, which tells it from a namesake of the same file, an overload. */
  line: number;
}

/**
 * Comprehensive documentation extracted from a symbol's comments.
 *
 * @remarks
 * Supports JSDoc, TSDoc, and XML documentation comment formats.
 * The `source` field indicates which parser produced the documentation.
 */
export interface SymbolDocumentation {
  source?: string;
  summary?: string;
  remarks?: string;
  parameters?: SymbolDocumentationParameter[];
  typeParameters?: SymbolDocumentationParameter[];
  returns?: string;
  value?: string;
  exceptions?: SymbolDocumentationException[];
  examples?: SymbolDocumentationExample[];
  links?: SymbolDocumentationLink[];
  rawFragments?: string[];
  unsupportedTags?: string[];
}

// ============================================================================
// Rendering Types
// ============================================================================

/**
 * Information computed for rendering a public symbol heading.
 */
export interface PublicSymbolHeadingInfo {
  symbol: PublicSymbolEntry;
  displayName: string;
  slug: string;
}
