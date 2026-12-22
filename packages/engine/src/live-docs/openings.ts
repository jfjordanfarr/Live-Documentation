/**
 * Openings: what a file serves across a process boundary, and the matching of
 * a call to the file that serves it.
 *
 * @remarks
 * A route a controller serves, an address a service listens on, a procedure or
 * a table a database script declares: each is a public symbol of the file that
 * declares it, and the symbol's kind says which. Another file calls the opening
 * by its name in a string, and this module finds the declaring file in the
 * workspace symbol index. The edge that results was observed from a contract
 * (a name both sides carry) or from configuration (an address both sides
 * carry), never from source, and it says so through its basis.
 *
 * @module
 */

import type { ResolvedSymbolLocation, SqlEngine, WorkspaceSymbolIndex } from "./coreTypes";

// ============================================================================
// Kinds
// ============================================================================

/** The kind of a symbol that is a route a file serves. */
export const ROUTE_KIND = "route";
/** The kind of a symbol that is an address a service listens on. */
export const ADDRESS_KIND = "address";
/** The kinds of symbols a database script declares. */
export const SQL_OBJECT_KINDS: ReadonlySet<string> = new Set(["procedure", "table", "view", "sql-function", "sequence", "sql-type"]);
/** The kind of a database's type (`CREATE TYPE`), named apart from a source language's type alias. */
export const SQL_TYPE_KIND = "sql-type";
/**
 * The verb of a reference that is a type a parameter or a variable is declared with. Such a name is drawn to the type a
 * script creates and is otherwise kept by no name, unlike a table's: SQL Server's own types (`INT`, `sysname`,
 * `hierarchyid`) and another engine's are written as any other, and nothing in the text tells them from a type the scan
 * lacks.
 */
export const SQL_TYPE_VERB = "TYPE";
/** The verb of a reference that takes a sequence's next value. */
export const SQL_SEQUENCE_VERB = "NEXT VALUE FOR";
/** The kinds of the symbol a project file publishes: what the project builds. */
export const PROJECT_KINDS: ReadonlySet<string> = new Set(["library", "program", "web"]);
/** Why a .NET project's reference to a built file draws no line though a project of the scan builds an assembly of its name. */
export const ASSEMBLY_REFERENCE_REASON =
  "assembly references whose HintPath names no one project's build, of an assembly a project of the scan builds, left unlinked";
/** The kind of the symbol a package manifest publishes. */
export const PACKAGE_KIND = "package";
/** The kinds that mark a doc as a manifest's, whose external dependencies are what a thing stands on. */
export const MANIFEST_KINDS: ReadonlySet<string> = new Set([...PROJECT_KINDS, PACKAGE_KIND]);
/** The kind of a symbol that is a SOAP service's contract, a WCF contract or an ASMX service, by its name in its namespace ({@link serviceContractName}). */
export const SERVICE_CONTRACT_KIND = "service-contract";
/** The kinds of symbols that are openings: a file that serves one is an entry, since its caller is outside the scan. */
export const OPENING_KINDS: ReadonlySet<string> = new Set([ROUTE_KIND, ADDRESS_KIND, SERVICE_CONTRACT_KIND, ...SQL_OBJECT_KINDS]);
/**
 * The kind a name kept without a link gives when SQL names an object without saying which kind of object it is: `FROM X`
 * reads a table, a view or a table-valued function alike, so its name may land on any of a database's objects.
 */
export const DATABASE_OBJECT_KIND = "database-object";
/**
 * The kinds a name kept without a link may say it names, written after its basis on its dependency line
 * (`` - `{urn:hub}IPaymentHub` (contract, service-contract) ``): each kind of opening, and {@link DATABASE_OBJECT_KIND}.
 * Since 2026-12-04 (the third milestone of `Probes/service-proxies/README.md`): before, a kept route, procedure, table and
 * service contract read alike, and the join of several scans drew a contract's name to a catch-all route. A line without
 * the word keeps its old meaning, a route or a database object.
 */
export const KEPT_NAME_KINDS: ReadonlySet<string> = new Set([...OPENING_KINDS, DATABASE_OBJECT_KIND]);

/** The kinds of door a name kept as `kind` may land on: a database object's on any object of a database, every other on its own kind. */
export function doorKindsOf(kind: string): ReadonlySet<string> {
  return kind === DATABASE_OBJECT_KIND ? SQL_OBJECT_KINDS : new Set([kind]);
}

const MANIFEST_NAMES: ReadonlySet<string> = new Set(["package.json", "pom.xml", "build.gradle", "build.gradle.kts", "go.mod", "Cargo.toml", "pyproject.toml", "Gemfile"]);
const PROJECT_FILE = /\.(?:csproj|vbproj|fsproj)$/iu;

/**
 * True for a package manifest, by its name: a .NET project file,
 * `package.json`, `pom.xml`, a Gradle build, `go.mod`, `Cargo.toml`,
 * `pyproject.toml` or a `Gemfile`. Its folder is a system's home, and a tool
 * reads it.
 */
function isManifestFile(sourcePath: string): boolean {
  const normalized = sourcePath.replace(/\\/g, "/");
  const name = normalized.slice(normalized.lastIndexOf("/") + 1);
  return MANIFEST_NAMES.has(name) || PROJECT_FILE.test(name);
}

const TOOLING_FILE = /^(?:packages\.config|tsconfig(?:\.[^/]+)?\.json|web\.config|app\.config|[^/]+\.config\.(?:[cm]?[jt]s|json))$/iu;

/**
 * The files an editor, a development container or Claude Code reads, by the documented places they live:
 * `.vscode/settings.json`, `.vscode/tasks.json`, `.devcontainer/devcontainer.json`, `.devcontainer.json`, a second
 * configuration one folder down, `.devcontainer/<name>/devcontainer.json`, which is the Dev Containers specification's
 * third place and no deeper, and `.claude/settings.json` with the `settings.local.json` beside it.
 */
const TOOLING_PATH = /(?:^|\/)(?:\.vscode\/[^/]+\.json|\.devcontainer\/(?:[^/]+\/)?devcontainer\.json|\.devcontainer\.json|\.claude\/settings(?:\.local)?\.json)$/iu;

/**
 * True when a file is one a tool reads and no file imports: by its name, a
 * package manifest ({@link isManifestFile}, whether or not it names a package, so
 * that a workspace's root `Cargo.toml` is one too), a compiler's or a runner's
 * configuration (`tsconfig.json`, `tsconfig.base.json`,
 * `vitest.config.ts`, `playwright.config.ts`), a .NET configuration
 * (`Web.config`, `App.config`) or package list (`packages.config`); by its
 * place, an editor's, a development container's or Claude Code's configuration
 * (`.vscode/*.json`, `.devcontainer/devcontainer.json`, since 2026-11-17 a
 * second configuration in a folder beside it, and since 2026-12-22
 * `.claude/settings.json`), which discovery reads since 2026-10-16 and nothing
 * else names. Such a file is an entry by the
 * `tooling` reason, and a command that names one names an input, not the file
 * it runs.
 */
export function isToolingFile(sourcePath: string): boolean {
  const normalized = sourcePath.replace(/\\/g, "/");
  return isManifestFile(normalized) || TOOLING_FILE.test(normalized.slice(normalized.lastIndexOf("/") + 1)) || TOOLING_PATH.test(normalized);
}

const HTTP_METHODS: ReadonlySet<string> = new Set(["GET", "POST", "PUT", "DELETE", "PATCH", "HEAD", "OPTIONS"]);

// ============================================================================
// Routes
// ============================================================================

/** A route as a call names it or a controller serves it: the method, when known, and the path's segments. */
export interface RoutePattern {
  method?: string;
  /** Path segments: `{name}` is a parameter, `{*}` a catch-all, and `{}` a segment the caller computes. */
  segments: string[];
}

/**
 * The segments of a route template, without its scheme and host, leading `~/`
 * or `/`, query string, parameter constraints or optional marks.
 */
export function routeSegments(template: string): string[] {
  let text = template.trim();
  text = text.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]*/iu, "");
  text = text.replace(/\?(?![^{]*\})[\s\S]*$/u, "").replace(/#.*$/u, "");
  text = text.replace(/^~\//u, "").replace(/^\/+/u, "");
  return text
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => {
      if (segment.startsWith("{") && segment.endsWith("}")) {
        const inner = segment.slice(1, -1);
        if (inner.startsWith("*")) {
          return "{*}";
        }
        return `{${inner.replace(/[:?=].*$/u, "")}}`;
      }
      return segment;
    });
}

/** True when the text looks like an HTTP method. */
export function isHttpMethod(text: string | undefined): text is string {
  return text !== undefined && HTTP_METHODS.has(text.toUpperCase());
}

/** The name of a route symbol: the method, when known, then the normalised path. */
export function routeSymbolName(method: string | undefined, template: string): string {
  const path = routeSegments(template).join("/");
  return isHttpMethod(method) ? `${method.toUpperCase()} ${path}` : path;
}

/** Reads a route symbol's name back into a pattern. */
export function parseRouteSymbol(name: string): RoutePattern {
  const space = name.indexOf(" ");
  const first = space === -1 ? "" : name.slice(0, space);
  if (isHttpMethod(first)) {
    return { method: first.toUpperCase(), segments: routeSegments(name.slice(space + 1)) };
  }
  return { segments: routeSegments(name) };
}

/** True when a call names the served route: the same method when both are known, then segment by segment. */
export function routesMatch(call: RoutePattern, served: RoutePattern): boolean {
  if (call.method && served.method && call.method !== served.method) {
    return false;
  }
  const catchAll = served.segments[served.segments.length - 1] === "{*}";
  const fixed = catchAll ? served.segments.length - 1 : served.segments.length;
  if (catchAll ? call.segments.length < fixed : call.segments.length !== fixed) {
    return false;
  }
  for (let index = 0; index < fixed; index += 1) {
    const servedSegment = served.segments[index];
    const callSegment = call.segments[index];
    if (servedSegment.startsWith("{")) {
      continue;
    }
    if (callSegment.startsWith("{") || servedSegment.toLowerCase() !== callSegment.toLowerCase()) {
      return false;
    }
  }
  return true;
}

/** A route some file serves, as the symbol index records it. */
export interface ServedRoute {
  name: string;
  pattern: RoutePattern;
  location: ResolvedSymbolLocation;
}

const routeCache = new WeakMap<WorkspaceSymbolIndex, ServedRoute[]>();

/** Every route symbol of the workspace, read once per index. */
export function servedRoutes(index: WorkspaceSymbolIndex): ServedRoute[] {
  let routes = routeCache.get(index);
  if (!routes) {
    routes = [];
    for (const [name, locations] of index) {
      for (const location of locations) {
        if (location.kind === ROUTE_KIND) {
          routes.push({ name, pattern: parseRouteSymbol(name), location });
        }
      }
    }
    routeCache.set(index, routes);
  }
  return routes;
}

/** The served routes a call matches, in index order. */
export function matchRoute(call: RoutePattern, index: WorkspaceSymbolIndex): ServedRoute[] {
  return servedRoutes(index).filter((route) => routesMatch(call, route.pattern));
}

// ============================================================================
// Home: the system a file belongs to
// ============================================================================

const manifestDirectoriesCache = new WeakMap<object, Set<string>>();

function manifestDirectories(fileIndex: Iterable<string> & object): Set<string> {
  let directories = manifestDirectoriesCache.get(fileIndex);
  if (!directories) {
    directories = new Set();
    for (const file of fileIndex) {
      if (isManifestFile(file)) {
        directories.add(dirname(file));
      }
    }
    manifestDirectoriesCache.set(fileIndex, directories);
  }
  return directories;
}

function dirname(file: string): string {
  const slash = file.lastIndexOf("/");
  return slash === -1 ? "" : file.slice(0, slash);
}

/**
 * The system a file belongs to: the directory of the nearest manifest above it
 * among the workspace's files, or the workspace root when there is none.
 */
export function homeOf(sourcePath: string, fileIndex: (Iterable<string> & object) | undefined): string {
  if (!fileIndex) {
    return "";
  }
  const directories = manifestDirectories(fileIndex);
  let directory = dirname(sourcePath);
  for (;;) {
    if (directories.has(directory)) {
      return directory;
    }
    if (directory === "") {
      return "";
    }
    directory = dirname(directory);
  }
}

/**
 * Chooses among the files that serve a called route.
 *
 * @remarks
 * A browser script calls its own site, so a server at home wins when there is
 * one; a server's HTTP client calls other systems, so a server away from home
 * wins. When only one side serves the route, that side is the answer, and
 * several servers on the chosen side are all kept, since the files alone
 * cannot say which one answers.
 */
export function chooseServers(matches: ServedRoute[], caller: string, fileIndex: (Iterable<string> & object) | undefined, prefersHome: boolean): ServedRoute[] {
  const home = homeOf(caller, fileIndex);
  const atHome = matches.filter((route) => homeOf(route.location.sourcePath, fileIndex) === home);
  const away = matches.filter((route) => !atHome.includes(route));
  const preferred = prefersHome ? atHome : away;
  return preferred.length > 0 ? preferred : (prefersHome ? away : atHome);
}

// ============================================================================
// SOAP service contracts
// ============================================================================

/** The namespace WCF and ASMX give a contract, a service or a binding whose attribute writes none. */
export const DEFAULT_SERVICE_NAMESPACE = "http://tempuri.org/";

/**
 * A SOAP service contract's name: its name in its namespace, written `{namespace}name`, the name WSDL gives the
 * service's port type. A WCF contract's is its `[ServiceContract]` `Name`, else the interface's name; an ASMX service's
 * is its `[WebService]` `Name`, else the class's, followed by `Soap`, as ASMX names its binding and port type. Both
 * sides are compared whole, as XML compares names: case and a trailing slash of the namespace count.
 */
export function serviceContractName(namespace: string, name: string): string {
  return `{${namespace}}${name}`;
}

/**
 * The files of the scan that declare a service contract, by its name; the declarations of one file are one.
 *
 * @remarks
 * A proxy is joined to a contract only when exactly one file declares it: a scan holds one contract twice when it holds
 * copies of a system side by side (a legacy and a modernized solution, a trunk and its branches, a folder of samples),
 * and joining every copy would draw a line to each that the proxy was not made from. The probe of 2026-12-04,
 * `AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/service-proxies/README.md`.
 *
 * A contract is declared where a symbol carries it as a contract (a WCF `[ServiceContract]` interface), and the files
 * that only serve it (the service class an `.svc` or a configuration's `<service>` hosts) are not its declarers. Where
 * no file declares it, the files that serve it are: an ASMX service's contract is written nowhere but on the class an
 * `.asmx` names (since 2026-12-06).
 */
export function serviceContractDeclarers(name: string, index: WorkspaceSymbolIndex | undefined): string[] {
  const named = (index?.get(name) ?? []).filter((location) => location.kind === SERVICE_CONTRACT_KIND);
  const declared = named.filter((location) => location.binding !== "opening");
  const files = new Set((declared.length > 0 ? declared : named).map((location) => location.sourcePath));
  return [...files].sort();
}

// ============================================================================
// Database objects
// ============================================================================

/** An object a database script declares or names: its last two name parts, lowercased, whether a linked server carries it, and any explicit 3-part database qualifier. */
export interface SqlObjectName {
  parts: string[];
  linked: boolean;
  /** Explicit database qualifier from a 3-part name (`database.schema.object` or `database..object`), lowercased. */
  database?: string;
}

/** The parts of a written name, split at the dots outside its quoted names, each quoted name unquoted. */
export function sqlNameParts(written: string): string[] {
  const parts: string[] = [];
  let current = "";
  for (let index = 0; index < written.length; index += 1) {
    const char = written[index];
    if (char === "[" || char === "\"" || char === "`") {
      const close = char === "[" ? "]" : char;
      let end = index + 1;
      while (end < written.length && !(written[end] === close && written[end + 1] !== close)) end += written[end] === close ? 2 : 1;
      current += written.slice(index + 1, end).split(close + close).join(close);
      index = end;
    } else if (char === ".") {
      parts.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  parts.push(current);
  return parts;
}

/**
 * A name's parts written as one name: joined by dots, a part bare unless it
 * holds what would split it or misread it (a dot, a bracket, a double quote,
 * a backtick, a space at either end), which is then quoted in brackets. So
 * `tests.[test it doesn't fail]` is written `tests.test it doesn't fail`, and
 * `[test fn.sums]` keeps its brackets, and {@link sqlNameParts} reads either
 * back into the same parts.
 */
export function sqlWrittenName(parts: string[]): string {
  return parts.map((part) => (/[.[\]"`]/u.test(part) || part !== part.trim() ? `[${part.replace(/\]/gu, "]]")}]` : part)).join(".");
}

/**
 * Reads a written object name: quotes off, server and database qualifiers off, case folded. Four parts name a
 * linked server's object; three name a database's, `database.schema.name`, and `database..name` leaves only the
 * schema to its default, a user's in that database, which no text gives and is taken as `dbo`, so it reads as
 * `database.dbo.name` does (Microsoft's "Transact-SQL syntax conventions": "Server and schema name are omitted").
 */
export function sqlObjectName(raw: string): SqlObjectName {
  const parts = sqlNameParts(raw);
  const named = parts.length === 3 && parts[1] === "" ? [parts[0], "dbo", parts[2]] : parts;
  const database = parts.length === 3 && parts[0] !== "" ? parts[0].toLowerCase() : undefined;
  return {
    parts: named.slice(-2).filter((part) => part !== "").map((part) => part.toLowerCase()),
    linked: parts.length === 4,
    ...(database !== undefined ? { database } : {})
  };
}

/**
 * The kind of a `CREATE` statement, as a symbol kind. A SQL function is `sql-function` and a SQL type `sql-type`, so that
 * neither is ever mistaken for a function or a type alias of a source language.
 */
function sqlKind(keyword: string): string {
  const lower = keyword.toLowerCase();
  return lower === "proc" ? "procedure" : lower === "function" ? "sql-function" : lower === "type" ? SQL_TYPE_KIND : lower;
}

/**
 * The words T-SQL reserves (Microsoft's "Reserved Keywords (Transact-SQL)"):
 * none of them is a name unless it is quoted, so one written bare where a
 * name could stand is the statement going on, as `EXECUTE AS`, `UPDATE
 * STATISTICS` or `FROM OPENQUERY(…)`. Data types are not among them. The list
 * is T-SQL's; Oracle reserves most of the same words.
 */
const SQL_RESERVED: ReadonlySet<string> = new Set(`
  ADD ALL ALTER AND ANY AS ASC AUTHORIZATION BACKUP BEGIN BETWEEN BREAK BROWSE BULK BY CASCADE CASE CHECK CHECKPOINT
  CLOSE CLUSTERED COALESCE COLLATE COLUMN COMMIT COMPUTE CONSTRAINT CONTAINS CONTAINSTABLE CONTINUE CONVERT CREATE CROSS
  CURRENT CURRENT_DATE CURRENT_TIME CURRENT_TIMESTAMP CURRENT_USER CURSOR DATABASE DBCC DEALLOCATE DECLARE DEFAULT DELETE
  DENY DESC DISK DISTINCT DISTRIBUTED DOUBLE DROP DUMP ELSE END ERRLVL ESCAPE EXCEPT EXEC EXECUTE EXISTS EXIT EXTERNAL
  FETCH FILE FILLFACTOR FOR FOREIGN FREETEXT FREETEXTTABLE FROM FULL FUNCTION GOTO GRANT GROUP HAVING HOLDLOCK IDENTITY
  IDENTITY_INSERT IDENTITYCOL IF IN INDEX INNER INSERT INTERSECT INTO IS JOIN KEY KILL LEFT LIKE LINENO LOAD MERGE
  NATIONAL NOCHECK NONCLUSTERED NOT NULL NULLIF OF OFF OFFSETS ON OPEN OPENDATASOURCE OPENQUERY OPENROWSET OPENXML OPTION
  OR ORDER OUTER OVER PERCENT PIVOT PLAN PRECISION PRIMARY PRINT PROC PROCEDURE PUBLIC RAISERROR READ READTEXT
  RECONFIGURE REFERENCES REPLICATION RESTORE RESTRICT RETURN REVERT REVOKE RIGHT ROLLBACK ROWCOUNT ROWGUIDCOL RULE SAVE
  SCHEMA SECURITYAUDIT SELECT SEMANTICKEYPHRASETABLE SEMANTICSIMILARITYDETAILSTABLE SEMANTICSIMILARITYTABLE SESSION_USER
  SET SETUSER SHUTDOWN SOME STATISTICS SYSTEM_USER TABLE TABLESAMPLE TEXTSIZE THEN TO TOP TRAN TRANSACTION TRIGGER
  TRUNCATE TRY_CONVERT TSEQUAL UNION UNIQUE UNPIVOT UPDATE UPDATETEXT USE USER VALUES VARYING VIEW WAITFOR WHEN WHERE
  WHILE WITH WRITETEXT
`.trim().split(/\s+/u));

/** The words that begin a statement, where a statement left without its `;` ends. */
const SQL_STATEMENT_STARTS: ReadonlySet<string> = new Set([
  "SELECT", "INSERT", "UPDATE", "DELETE", "MERGE", "EXEC", "EXECUTE", "DECLARE", "SET", "IF", "ELSE", "WHILE", "BEGIN", "END", "RETURN",
  "PRINT", "RAISERROR", "THROW", "CREATE", "ALTER", "DROP", "TRUNCATE", "WITH", "COMMIT", "ROLLBACK", "OPEN", "FETCH", "CLOSE",
  "DEALLOCATE", "GOTO", "WAITFOR", "USE", "GRANT", "DENY", "REVOKE"
]);

/**
 * The schemas that hold the database engine's own catalog: SQL Server's
 * `sys` and `INFORMATION_SCHEMA` (the SQL standard's, which MySQL and
 * PostgreSQL keep too), and Oracle's `SYS`. Nothing of a workspace lives in
 * them, so a name in one is the engine's, never an object to link or keep.
 */
const SQL_SYSTEM_SCHEMAS: ReadonlySet<string> = new Set(["sys", "information_schema"]);

/**
 * SQL Server's built-in table-valued functions that T-SQL does not reserve,
 * read as a one-part name called in a `FROM` or a `JOIN`; the rowset
 * functions it does reserve (`OPENQUERY`, `OPENROWSET`, `OPENXML`,
 * `OPENDATASOURCE`) are never names already.
 */
const SQL_BUILT_IN_TABLE_FUNCTIONS: ReadonlySet<string> = new Set(["openjson", "string_split", "generate_series"]);

/**
 * The methods of SQL Server's `xml` type. `r.Lines.value('…', 'int')` calls
 * one on a column, and reads, as text, like a function `value` in a schema
 * `Lines`; such a call is the column's method, not an object.
 */
const SQL_XML_METHODS: ReadonlySet<string> = new Set(["value", "query", "exist", "nodes", "modify"]);

/**
 * The words after which a name followed by a parenthesis is the thing the
 * statement names, not a call: `ON dbo.T (column)` of an index or a grant,
 * `INTO dbo.T (column)` of an `OUTPUT` or `SELECT`, `ALTER FUNCTION dbo.f (@p)`,
 * an event session's `ADD EVENT sqlserver.rpc_completed (…)` and `ADD TARGET
 * package0.ring_buffer (…)`.
 */
const SQL_WORDS_BEFORE_A_NAMED_THING: readonly string[] = ["ON", "INTO", "FUNCTION", "PROCEDURE", "PROC", "TRIGGER", "VIEW", "TABLE", "TYPE", "INDEX", "EVENT", "TARGET"];

/**
 * The words that may stand between `CREATE [OR REPLACE]` and what it makes,
 * none of which T-SQL writes there. Oracle's: `GLOBAL TEMPORARY` and `PRIVATE
 * TEMPORARY` tables, `SHARDED`, `DUPLICATED`, `IMMUTABLE` and `BLOCKCHAIN`
 * tables, `EDITIONABLE` and `NONEDITIONABLE` code, as Oracle's own export
 * writes it, and `[NO] FORCE` and `EDITIONING` views. SQLite's, PostgreSQL's
 * and MySQL's: `TEMP` and `TEMPORARY` (PostgreSQL's `LOCAL` before them),
 * PostgreSQL's `UNLOGGED` and SQLite's `VIRTUAL` tables.
 */
const CREATE_MODIFIERS: readonly string[] = ["GLOBAL", "PRIVATE", "TEMPORARY", "SHARDED", "DUPLICATED", "IMMUTABLE", "BLOCKCHAIN", "EDITIONABLE", "NONEDITIONABLE", "FORCE", "EDITIONING", "TEMP", "LOCAL", "UNLOGGED", "VIRTUAL"];

/**
 * Whether the modifiers a `CREATE` wrote make an object that lives only as long
 * as the connection that made it, as T-SQL's `#name` does, and so no object
 * of the script: SQLite's, PostgreSQL's and MySQL's `TEMP` and `TEMPORARY`
 * (SQLite puts such an object in its `temp` schema, not in `main`), and
 * Oracle's `PRIVATE TEMPORARY`. Oracle's `GLOBAL TEMPORARY` table is a lasting
 * object of its schema whose rows are temporary, and is one; PostgreSQL's
 * `GLOBAL TEMPORARY`, which it reads as `TEMPORARY` and calls deprecated, is
 * read as Oracle's.
 */
function makesTemporaryObject(modifiers: readonly string[]): boolean {
  return modifiers.some((modifier) => modifier === "TEMP" || modifier === "TEMPORARY") && !modifiers.includes("GLOBAL");
}

/**
 * The kinds of `CREATE` a script's symbols are made from: a procedure, a table, a view, a function, a sequence, and a
 * type (T-SQL's table type and alias type, Oracle's object and collection types, PostgreSQL's composite and enum types).
 */
const SQL_DECLARED_KINDS: ReadonlySet<string> = new Set(["PROCEDURE", "PROC", "TABLE", "VIEW", "FUNCTION", "SEQUENCE", "TYPE"]);

/**
 * The kinds of object a module's body may create when it runs, which are then no object the script creates: a table, a
 * type and a sequence. T-SQL lets no procedure, function, view or trigger be created but first in its batch.
 */
const SQL_KINDS_A_BODY_CREATES: ReadonlySet<string> = new Set(["TABLE", "TYPE", "SEQUENCE"]);

/**
 * The kinds of module whose body is statements. In T-SQL each must be the
 * only statement of its batch, so its body runs to the batch's end, and a
 * table created after it in the batch is created when the module runs, not by
 * the script.
 */
const SQL_MODULES_WITH_BODIES: ReadonlySet<string> = new Set(["PROCEDURE", "PROC", "FUNCTION", "TRIGGER"]);

/** The kinds of module whose parameters T-SQL declares after its name, each `@name [AS] type`. */
const SQL_MODULES_WITH_PARAMETERS: readonly string[] = ["PROCEDURE", "PROC", "FUNCTION"];

/** The words at which a list of declared variables or parameters ends, at its own depth: the body or the next statement begins. */
const SQL_DECLARATIONS_END: ReadonlySet<string> = new Set([...SQL_STATEMENT_STARTS, "AS", "RETURNS", "FOR"]);

/** The kinds of module an `ALTER` redefines; the `ALTER` uses the module, and where the script itself creates it, stands for its definition. */
const SQL_ALTERED_MODULES: readonly string[] = ["PROCEDURE", "PROC", "FUNCTION", "VIEW", "TRIGGER"];

/**
 * The verbs of the DDL a reference can stand in (`TRUNCATE TABLE`, `ALTER TABLE`, a foreign key's `REFERENCES`, an
 * `ALTER` of a module): Microsoft's "Transact-SQL statements" lists them as Data Definition Language, and T-SQL binds
 * a one-part name in DDL by the caller's default schema even inside a module.
 */
const SQL_DDL_VERBS: ReadonlySet<string> = new Set(["TRUNCATE TABLE", "ALTER TABLE", "REFERENCES", "ALTER"]);

/** The kinds of `CREATE` whose name a `FROM` may follow that is no table source: `CREATE TYPE x FROM INT`, `CREATE USER x FROM LOGIN y`. */
const SQL_KINDS_WITH_FROM: ReadonlySet<string> = new Set(["TYPE", "USER", "LOGIN", "CERTIFICATE", "ASSEMBLY", "KEY"]);

/** One token of SQL text. */
export interface SqlToken {
  /** A bare word, a quoted name, an `@` variable, a string, a number, one character of punctuation, or the end of a batch. */
  kind: "word" | "name" | "variable" | "string" | "number" | "symbol" | "batch";
  /** A word or a quoted name as the database reads it, unquoted; a symbol's characters. */
  value: string;
  /** The line it begins on and the line it ends on. */
  line: number;
  end: number;
}

/** The index just past a quoted run that opens at `open` and closes with `close`, a doubled `close` standing for one; the text's end when it never closes. */
function quotedEnd(text: string, open: number, close: string): number {
  for (let index = open + 1; index < text.length; index += 1) {
    if (text[index] !== close) continue;
    if (text[index + 1] === close) { index += 1; continue; }
    return index + 1;
  }
  return text.length;
}

/** What a quoted run opening at `open` holds: the text between its quotes, each doubled `close` one. */
function unquoted(text: string, open: number, close: string): string {
  const end = quotedEnd(text, open, close);
  return text.slice(open + 1, end === text.length && text[end - 1] !== close ? end : end - 1).split(close + close).join(close);
}

const ORACLE_QUOTE_CLOSE: Readonly<Record<string, string>> = { "[": "]", "{": "}", "<": ">", "(": ")" };

/**
 * PostgreSQL's dollar-quoted string (`$$...$$` or `$tag$...$tag$`). Never opens after an identifier character so
 * Oracle names such as `ora$ptt_rows` or `v$session` stay words.
 */
function postgresDollarQuote(text: string, index: number): { end: number; value: string } | undefined {
  if (text[index] !== "$") return undefined;
  if (index > 0 && continuesWord(text.charCodeAt(index - 1))) return undefined;
  const open = /^\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/u.exec(text.slice(index));
  if (!open) return undefined;
  const tag = open[0];
  const bodyStart = index + tag.length;
  const close = text.indexOf(tag, bodyStart);
  const end = close === -1 ? text.length : close + tag.length;
  return { end, value: text.slice(bodyStart, close === -1 ? text.length : close) };
}

/**
 * Oracle's alternative quoting, `q'[it's]'` (also `Q`, and `nq`/`NQ` for a
 * national string): the text runs from the character after `q'` to the same
 * character, or its closing bracket, followed by `'`, so an apostrophe inside
 * is text. Oracle's only; a T-SQL word `q` written against a string is no
 * name a script would hold.
 */
function oracleQuote(text: string, index: number): { end: number; value: string } | undefined {
  let at = index;
  if ((text[at] === "n" || text[at] === "N") && (text[at + 1] === "q" || text[at + 1] === "Q")) at += 1;
  if ((text[at] !== "q" && text[at] !== "Q") || text[at + 1] !== "'") return undefined;
  if (at > 0 && continuesWord(text.charCodeAt(index - 1))) return undefined;
  const open = text[at + 2];
  if (open === undefined || /\s/u.test(open)) return undefined;
  const close = (ORACLE_QUOTE_CLOSE[open] ?? open) + "'";
  const found = text.indexOf(close, at + 3);
  const end = found === -1 ? text.length : found + 2;
  return { end, value: text.slice(at + 3, found === -1 ? text.length : found) };
}

/**
 * A SQL*Plus `PROMPT` or `REM` line (`PRO`, `REMARK`): free text to the end of
 * its line, which SQL*Plus prints or skips and never sends to the database,
 * so an apostrophe in it opens nothing. It is one only where a statement
 * could begin: first on its line, after the end of a statement or of a batch,
 * or at the start, so that a column named `Remark` on a line of its own
 * inside a query stays a name.
 */
function sqlPlusRemark(text: string, index: number, previous: SqlToken | undefined): boolean {
  const word = /^(?:PROMPT|PRO|REMARK|REM)(?=[ \t\r\n]|$)/iu.exec(text.slice(index, index + 7));
  if (!word) return false;
  let start = index;
  while (start > 0 && (text[start - 1] === " " || text[start - 1] === "\t")) start -= 1;
  if (start > 0 && text[start - 1] !== "\n" && text[start - 1] !== "\r") return false;
  return previous === undefined || (previous.kind === "symbol" && (previous.value === ";" || previous.value === "/")) || (previous.kind === "word" && previous.value.toUpperCase() === "GO");
}

/** Whether nothing but spaces and tabs stands before `index` on its line. */
function firstOnLine(text: string, index: number): boolean {
  for (let at = index - 1; at >= 0 && text[at] !== "\n" && text[at] !== "\r"; at -= 1) if (text[at] !== " " && text[at] !== "\t") return false;
  return true;
}

/** The index just past a block comment opening at `open`. T-SQL's block comments nest, so a comment that holds another ends where the outer one closes; Oracle's do not nest. */
function blockCommentEnd(text: string, open: number): number {
  let depth = 0;
  for (let index = open; index < text.length - 1; index += 1) {
    if (text[index] === "/" && text[index + 1] === "*") { depth += 1; index += 1; }
    else if (text[index] === "*" && text[index + 1] === "/") { depth -= 1; index += 1; if (depth === 0) return index + 1; }
  }
  return text.length;
}

const SQL_WORD_START = /[\p{L}_#]/u;
const SQL_WORD_PART = /[\p{L}\p{N}_@$#]/u;

/** Whether the character code is a letter, `_` or `#`, which can begin a word: ASCII by its code, the rest by Unicode's letters. */
function startsWord(code: number): boolean {
  return (code >= 97 && code <= 122) || (code >= 65 && code <= 90) || code === 95 || code === 35 || (code > 127 && SQL_WORD_START.test(String.fromCharCode(code)));
}

/** Whether the character code can continue a word: a letter, a digit, `_`, `@`, `$` or `#`. */
function continuesWord(code: number): boolean {
  return (code >= 97 && code <= 122) || (code >= 65 && code <= 90) || (code >= 48 && code <= 57) || code === 95 || code === 64 || code === 36 || code === 35
    || (code > 127 && SQL_WORD_PART.test(String.fromCharCode(code)));
}

/** Whether the character code is white space. */
function isSpace(code: number): boolean {
  return code === 32 || (code >= 9 && code <= 13) || (code > 127 && /\s/u.test(String.fromCharCode(code)));
}

/**
 * SQL text as tokens. Comments are dropped, a string is one token whatever it
 * holds, and a name quoted in T-SQL's brackets (`]]` standing for `]`), in
 * double quotes (`""` standing for `"`), as `QUOTED_IDENTIFIER`, on by default
 * in SQL Server's tools, reads them, or in MySQL's and SQLite's backticks
 * (```` `` ```` standing for `` ` ``), which T-SQL and Oracle never write, is
 * one token whose value is the name itself: it can hold any character, an
 * apostrophe, a dot or a line break. A
 * string or comment left open runs to the end of the text. Each token carries
 * the lines it spans, counted in the text as it stands, where a line ends at
 * a line feed, a carriage return and line feed, or a carriage return alone, as
 * editors and SQL Server's own parser count them. A `GO` alone on its
 * line, T-SQL's batch separator, and a `/` alone on its line, Oracle's, end a
 * batch.
 */
export function sqlTokens(text: string): SqlToken[] {
  return sqlTokensWithMarks(text).tokens;
}

/** Tokenizes SQL text while recording lexical-only marks that uniquely belong to one engine (Oracle q-quotes/SQL*Plus remarks, PostgreSQL dollar-quoted strings). */
function sqlTokensWithMarks(text: string): { tokens: SqlToken[]; marks: Set<SqlEngine> } {
  const tokens: SqlToken[] = [];
  const marks = new Set<SqlEngine>();
  let activeDelimiter: string | undefined;
  let index = 0;
  let line  = 1;
  const advance = (to: number) => {
    for (; index < to; index += 1) {
      const code = text.charCodeAt(index);
      if (code === 10 || (code === 13 && text.charCodeAt(index + 1) !== 10)) line += 1;
    }
  };
  const take = (kind: SqlToken["kind"], to: number, value: string) => {
    const start = line;
    advance(to);
    tokens.push({ kind, value, line: start, end: line });
  };
  while (index < text.length) {
    const code = text.charCodeAt(index);
    if (isSpace(code)) { advance(index + 1); continue; }
    const char = text[index];
    const next = text[index + 1];
    // MySQL's `#` comment runs to the line's end. A `#` that a space, a tab or the line's end follows begins no T-SQL
    // name (`#work`), and one first on its line is no PostgreSQL operator (`a # b`): only such a one is read as a comment.
    if ((char === "-" && next === "-") || (char === "#" && (next === undefined || next === " " || next === "\t" || next === "\r" || next === "\n") && firstOnLine(text, index))) {
      let end = index;
      while (end < text.length && text[end] !== "\n" && text[end] !== "\r") end += 1;
      advance(end);
      continue;
    }
    if (char === "/" && next === "*") { advance(blockCommentEnd(text, index)); continue; }
    const prevToken = tokens[tokens.length - 1];
    const prevAtLineStart = tokens.length === 1 || (prevToken !== undefined && tokens[tokens.length - 2].end < prevToken.line);
    const isDelimiterArg = prevToken?.kind === "word"
      && prevToken.value.toUpperCase() === "DELIMITER"
      && prevToken.line === line
      && prevAtLineStart;
    if (isDelimiterArg) {
      let end = index;
      while (end < text.length && !isSpace(text.charCodeAt(end))) end += 1;
      const delim = text.slice(index, end);
      if (delim.length > 0 && !startsWord(delim.charCodeAt(0)) && delim !== "," && delim !== "=" && delim !== "(" && delim !== ")" && delim !== "'" && delim !== "\"" && delim !== "`") {
        activeDelimiter = delim === ";" ? undefined : delim;
        take("symbol", end, delim);
        continue;
      }
    }
    if (activeDelimiter !== undefined && text.startsWith(activeDelimiter, index)) {
      take("batch", index + activeDelimiter.length, activeDelimiter);
      continue;
    }
    const quoting = oracleQuote(text, index);
    if (quoting) { marks.add("oracle"); take("string", quoting.end, quoting.value); continue; }
    const dollar = postgresDollarQuote(text, index);
    if (dollar) { marks.add("postgresql"); take("string", dollar.end, dollar.value); continue; }
    if (sqlPlusRemark(text, index, tokens[tokens.length - 1])) {
      marks.add("oracle");
      let end = index;
      while (end < text.length && text[end] !== "\n" && text[end] !== "\r") end += 1;
      advance(end);
      continue;
    }
    if (char === "'" || ((char === "N" || char === "n") && next === "'")) {
      const open = char === "'" ? index : index + 1;
      take("string", quotedEnd(text, open, "'"), unquoted(text, open, "'"));
      continue;
    }
    if (char === "[" || char === "\"" || char === "`") {
      const close = char === "[" ? "]" : char;
      take("name", quotedEnd(text, index, close), unquoted(text, index, close));
      continue;
    }
    if (char === "@" || startsWord(code)) {
      let end = index + 1;
      while (end < text.length && continuesWord(text.charCodeAt(end)) && !(activeDelimiter !== undefined && text.startsWith(activeDelimiter, end))) end += 1;
      take(char === "@" ? "variable" : "word", end, text.slice(index, end));
      continue;
    }
    if (code >= 48 && code <= 57) {
      let end = index + 1;
      while (end < text.length && (continuesWord(text.charCodeAt(end)) || text[end] === ".")) end += 1;
      take("number", end, text.slice(index, end));
      continue;
    }
    take("symbol", index + (char === ":" && next === ":" ? 2 : 1), char === ":" && next === ":" ? "::" : char);
  }
  const marked = tokens.map((token, position) => {
    const alone = (position === 0 || tokens[position - 1].end < token.line);
    const after = tokens[position + 1];
    const endsLine = !after || after.line > token.end || (after.kind === "number" && (!tokens[position + 2] || tokens[position + 2].line > after.end));
    const separator = (token.kind === "word" && token.value.toUpperCase() === "GO") || (token.kind === "symbol" && token.value === "/");
    return separator && alone && endsLine ? { ...token, kind: "batch" as const } : token;
  });
  return { tokens: marked, marks };
}

const TSQL_SET_OPTIONS: ReadonlySet<string> = new Set([
  "ANSI_NULLS", "QUOTED_IDENTIFIER", "NOCOUNT", "IDENTITY_INSERT", "XACT_ABORT"
]);
const TSQL_UNIQUE_TYPES: ReadonlySet<string> = new Set([
  "UNIQUEIDENTIFIER", "DATETIME2", "DATETIMEOFFSET", "SMALLDATETIME", "SYSNAME", "SQL_VARIANT", "HIERARCHYID"
]);
const TSQL_UNIQUE_BUILTINS: ReadonlySet<string> = new Set([
  "OBJECT_ID", "SCOPE_IDENTITY", "SYSUTCDATETIME", "NEWID", "NEWSEQUENTIALID", "GETUTCDATE"
]);
const PG_UNIQUE_TYPES: ReadonlySet<string> = new Set([
  "BIGSERIAL", "SMALLSERIAL", "BYTEA", "TIMESTAMPTZ", "JSONB", "CITEXT", "REGCLASS"
]);
const PG_UNIQUE_LANGUAGES: ReadonlySet<string> = new Set([
  "PLPGSQL", "PLPYTHON3U", "PLPYTHONU", "PLPERL", "PLPERLU", "PLTCL"
]);
const ORACLE_UNIQUE_TYPES: ReadonlySet<string> = new Set([
  "VARCHAR2", "NVARCHAR2", "PLS_INTEGER", "BINARY_INTEGER", "SYS_REFCURSOR"
]);
const SQLITE_PRAGMAS: ReadonlySet<string> = new Set([
  "FOREIGN_KEYS", "JOURNAL_MODE", "SYNCHRONOUS", "USER_VERSION", "APPLICATION_ID", "BUSY_TIMEOUT",
  "ENCODING", "CACHE_SIZE", "TEMP_STORE", "RECURSIVE_TRIGGERS", "WAL_CHECKPOINT", "TABLE_INFO",
  "AUTO_VACUUM", "PAGE_SIZE", "MMAP_SIZE", "CASE_SENSITIVE_LIKE", "LEGACY_ALTER_TABLE", "TRUSTED_SCHEMA",
  "LOCKING_MODE", "SECURE_DELETE", "DEFER_FOREIGN_KEYS", "IGNORE_CHECK_CONSTRAINTS", "READ_UNCOMMITTED", "WRITABLE_SCHEMA"
]);

/**
 * Classifies a SQL script's database engine strictly from its own token stream (`sqlTokensWithMarks`).
 * Tags a script only when unambiguous single-engine marks identify **exactly one** engine (`engines.size === 1`).
 * Never inspects raw text with regexes, never treats shared syntax (brackets, backticks, bare `/`, `LANGUAGE SQL`,
 * `%TYPE`/`%ROWTYPE`, `AS IDENTITY (START WITH ...)`, `#` comments, or Oracle `PRAGMA`) as unique to one engine.
 */
export function detectSqlEngine(tokens: readonly SqlToken[], lexicalMarks?: ReadonlySet<SqlEngine>): SqlEngine | undefined {
  const engines = new Set<SqlEngine>(lexicalMarks ?? []);
  const statementStart = (i: number): boolean =>
    i === 0 || tokens[i - 1].kind === "batch" || isSymbol(tokens[i - 1], ";");
  const clauseOrLineStart = (i: number): boolean =>
    statementStart(i) || isWord(tokens[i - 1], "BEGIN", "THEN", "ELSE", "AS") || tokens[i - 1].end < tokens[i].line;

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token.kind === "batch") {
      if (token.value.toUpperCase() === "GO") engines.add("sqlserver");
      continue;
    }
    if (token.kind !== "word") continue;
    const upper = token.value.toUpperCase();

    if (TSQL_UNIQUE_TYPES.has(upper)) engines.add("sqlserver");
    else if (PG_UNIQUE_TYPES.has(upper)) engines.add("postgresql");
    else if (ORACLE_UNIQUE_TYPES.has(upper)) engines.add("oracle");
    else if (upper === "AUTO_INCREMENT") engines.add("mysql");
    else if (upper === "AUTOINCREMENT") engines.add("sqlite");

    if (TSQL_UNIQUE_BUILTINS.has(upper) && isSymbol(tokens[i + 1], "(")) engines.add("sqlserver");
    if (upper === "LAST_INSERT_ID" && isSymbol(tokens[i + 1], "(")) engines.add("mysql");

    if (upper === "SET" && clauseOrLineStart(i)) {
      const next = tokens[i + 1];
      if (next?.kind === "word") {
        const opt = next.value.toUpperCase();
        if (TSQL_SET_OPTIONS.has(opt)) engines.add("sqlserver");
        else if (opt === "SEARCH_PATH") engines.add("postgresql");
      }
    } else if (upper === "DECLARE" && clauseOrLineStart(i) && tokens[i + 1]?.kind === "variable") {
      engines.add("sqlserver");
    } else if ((upper === "CLUSTERED" || upper === "NONCLUSTERED") && isWord(tokens[i - 1], "KEY", "UNIQUE", "CREATE")) {
      engines.add("sqlserver");
    } else if (upper === "ON" && isWord(tokens[i + 1], "DUPLICATE") && isWord(tokens[i + 2], "KEY") && isWord(tokens[i + 3], "UPDATE")) {
      engines.add("mysql");
    } else if (upper === "OWNED" && isWord(tokens[i + 1], "BY")) {
      // Only PostgreSQL's `CREATE/ALTER SEQUENCE ... OWNED BY`, never unrelated prose or identifiers.
      for (let k = i - 1; k >= 0; k -= 1) {
        if (tokens[k].kind === "batch" || isSymbol(tokens[k], ";")) break;
        if (isWord(tokens[k], "SEQUENCE")) { engines.add("postgresql"); break; }
      }
    } else if (upper === "LANGUAGE" && tokens[i + 1]?.kind === "word" && PG_UNIQUE_LANGUAGES.has(tokens[i + 1].value.toUpperCase())) {
      engines.add("postgresql");
    } else if (upper === "DELIMITER" && statementStart(i) && (i === 0 || tokens[i - 1].end < token.line)) {
      const next = tokens[i + 1];
      if (next && next.line === token.line && next.kind === "symbol" && next.value !== "," && next.value !== "=") {
        engines.add("mysql");
      }
    } else if (upper === "PRAGMA" && clauseOrLineStart(i) && tokens[i + 1]?.kind === "word" && SQLITE_PRAGMAS.has(tokens[i + 1].value.toUpperCase())) {
      engines.add("sqlite");
    } else if (upper === "CREATE") {
      let at = i + 1;
      if (isWord(tokens[at], "DEFINER") && isSymbol(tokens[at + 1], "=")) {
        engines.add("mysql");
      }
      if (isWord(tokens[at], "OR") && isWord(tokens[at + 1], "ALTER")) {
        engines.add("sqlserver");
        at += 2;
      } else if (isWord(tokens[at], "OR") && isWord(tokens[at + 1], "REPLACE")) {
        at += 2;
      }
      while (isWord(tokens[at], ...CREATE_MODIFIERS) || (isWord(tokens[at], "NO") && isWord(tokens[at + 1], "FORCE"))) at += 1;
      if (isWord(tokens[at], "PACKAGE")) {
        engines.add("oracle");
      } else if (isWord(tokens[at], "PROC", "PROCEDURE")) {
        const named = isWord(tokens[at + 1], "IF") && isWord(tokens[at + 2], "NOT") && isWord(tokens[at + 3], "EXISTS") ? at + 4 : at + 1;
        const procName = readName(tokens as SqlToken[], named);
        if (procName) {
          const firstParam = isSymbol(tokens[procName.end], "(") ? tokens[procName.end + 1] : tokens[procName.end];
          if (firstParam?.kind === "variable") engines.add("sqlserver");
        }
      } else if (isWord(tokens[at], "TABLE")) {
        const named = isWord(tokens[at + 1], "IF") && isWord(tokens[at + 2], "NOT") && isWord(tokens[at + 3], "EXISTS") ? at + 4 : at + 1;
        const tableName = readName(tokens as SqlToken[], named);
        if (tableName && isSymbol(tokens[tableName.end], "(")) {
          const close = groupEnd(tokens as SqlToken[], tableName.end);
          // Inspect inside `CREATE TABLE (...)` for T-SQL `IDENTITY(seed, increment)` (never `AS IDENTITY (START WITH ...)`).
          for (let k = tableName.end + 1; k < close - 1; k += 1) {
            if (isWord(tokens[k], "IDENTITY") && isSymbol(tokens[k + 1], "(") && !isWord(tokens[k - 1], "AS")) {
              const firstArg = tokens[k + 2];
              const numericSeed = firstArg?.kind === "number"
                || ((isSymbol(firstArg, "-") || isSymbol(firstArg, "+")) && tokens[k + 3]?.kind === "number");
              if (numericSeed) engines.add("sqlserver");
            }
          }
          // Inspect table-options tail after `)` up to `;`, batch separator, or next statement start.
          for (let k = close; k < tokens.length; k += 1) {
            const opt = tokens[k];
            if (opt.kind === "batch" || isSymbol(opt, ";")) break;
            if (opt.kind === "word" && SQL_STATEMENT_STARTS.has(opt.value.toUpperCase()) && !isWord(opt, "SET")) break;
            if (isWord(opt, "ENGINE") && isSymbol(tokens[k + 1], "=")) engines.add("mysql");
            if (isWord(opt, "CHARSET") && isSymbol(tokens[k + 1], "=")) engines.add("mysql");
            if (isWord(opt, "CHARACTER") && isWord(tokens[k + 1], "SET")) engines.add("mysql");
            if (isWord(opt, "WITHOUT") && isWord(tokens[k + 1], "ROWID")) engines.add("sqlite");
          }
        }
      }
    }
  }
  return engines.size === 1 ? [...engines][0] : undefined;
}

/** True for a token that is a name, quoted or bare; a bare word T-SQL reserves is none. */
function isNameToken(token: SqlToken | undefined): token is SqlToken {
  return token !== undefined && (token.kind === "name" || (token.kind === "word" && !SQL_RESERVED.has(token.value.toUpperCase())));
}

function isWord(token: SqlToken | undefined, ...words: string[]): boolean {
  return token !== undefined && token.kind === "word" && words.includes(token.value.toUpperCase());
}

function isSymbol(token: SqlToken | undefined, symbol: string): boolean {
  return token !== undefined && token.kind === "symbol" && token.value === symbol;
}

/** A dotted name starting at `start`: up to four parts, a part left empty between two dots (`server..schema.name`). */
function readName(tokens: SqlToken[], start: number): { parts: string[]; end: number } | undefined {
  // PostgreSQL's default schema `public` is a schema's name before a dot, though T-SQL reserves the word.
  if (!isNameToken(tokens[start]) && !(isWord(tokens[start], "PUBLIC") && isSymbol(tokens[start + 1], "."))) return undefined;
  const parts = [tokens[start].value];
  let end = start + 1;
  while (parts.length < 4 && isSymbol(tokens[end], ".")) {
    const part = tokens[end + 1];
    if (part && (part.kind === "word" || part.kind === "name")) {
      parts.push(part.value);
      end += 2;
    } else {
      parts.push("");
      end += 1;
    }
  }
  return { parts, end };
}

/**
 * A call of a function by a name of two or more parts, `schema.function(…)`,
 * starting at `start`: T-SQL calls a scalar function of a schema only by such
 * a name, so a call by one part (`CONVERT(…)`, `COUNT(…)`) is the engine's
 * own. A name that continues another (`).value(`, `@x.value(`, `OBJECT::x`)
 * or that a word before it makes the thing named is no call.
 */
function readCall(tokens: SqlToken[], start: number): { parts: string[]; end: number } | undefined {
  const previous = tokens[start - 1];
  if (isSymbol(previous, ".") || isSymbol(previous, "::") || previous?.kind === "variable" || isWord(previous, ...SQL_WORDS_BEFORE_A_NAMED_THING)) return undefined;
  const name = readName(tokens, start);
  return name && name.parts.length >= 2 && isSymbol(tokens[name.end], "(") ? name : undefined;
}

/**
 * The types of the variables a list declares from `start` on: a module's parameters, read from just past its name
 * (`@ids [dbo].[GuidIdArray] READONLY`, `(@id INT, @at DATETIME2(7))`), or a `DECLARE`'s variables (`DECLARE @ids AS
 * dbo.GuidIdArray, @n INT`). Each variable that opens the list or follows one of its commas declares the type named
 * after it, after an `AS` too. The list ends, at its own depth, at a `;`, at the parenthesis that closes it, or at a word
 * that begins the module's body or the next statement (an `AS` that follows no variable, `RETURNS`, `WITH`, `FOR`, or
 * any word a statement begins with). A built-in type (`INT`, `sysname`) is read as any other name; it binds to no type a
 * script creates, and a type's name that binds to none is kept by no name ({@link SQL_TYPE_VERB}).
 */
function declaredTypes(tokens: SqlToken[], start: number): Array<{ parts: string[]; end: number }> {
  const types: Array<{ parts: string[]; end: number }> = [];
  let depth = 0;
  for (let at = start; at < tokens.length; at += 1) {
    const token = tokens[at];
    if (isSymbol(token, "(")) { depth += 1; continue; }
    if (isSymbol(token, ")")) { if ((depth -= 1) < 0) break; continue; }
    if (depth > 1) continue;
    if (depth === 0 && (isSymbol(token, ";") || (token.kind === "word" && SQL_DECLARATIONS_END.has(token.value.toUpperCase()) && !(isWord(token, "AS") && tokens[at - 1]?.kind === "variable")))) break;
    if (token.kind !== "variable" || (at !== start && !isSymbol(tokens[at - 1], ",") && !isSymbol(tokens[at - 1], "("))) continue;
    const typeAt = isWord(tokens[at + 1], "AS") ? at + 2 : at + 1;
    // A table variable, `DECLARE @t TABLE (…)`, declares its columns' types.
    if (isWord(tokens[typeAt], "TABLE") && isSymbol(tokens[typeAt + 1], "(")) types.push(...columnTypes(tokens, typeAt + 1));
    const type = readName(tokens, typeAt);
    if (type) types.push(type);
  }
  return types;
}

/** The words that open an item of a table's definition that is no column: a constraint, a key, an index or a period. */
const SQL_TABLE_ITEMS_NOT_COLUMNS: readonly string[] = ["CONSTRAINT", "PRIMARY", "UNIQUE", "FOREIGN", "CHECK", "INDEX", "KEY", "PERIOD"];

/**
 * The types of the columns a table's definition declares, in the parentheses opening at `open` (`CREATE TABLE t (…)`,
 * `CREATE TYPE t AS TABLE (…)`, `DECLARE @t TABLE (…)`): each item at the list's own depth that is a column, its name
 * and then its type. A built-in type is read as any other name, and binds to no type a script creates.
 */
function columnTypes(tokens: SqlToken[], open: number): Array<{ parts: string[]; end: number }> {
  const types: Array<{ parts: string[]; end: number }> = [];
  const close = groupEnd(tokens, open) - 1;
  for (let at = open + 1; at < close; at = itemEnd(tokens, at, close) + 1) {
    if (isWord(tokens[at], ...SQL_TABLE_ITEMS_NOT_COLUMNS) || (tokens[at]?.kind !== "word" && tokens[at]?.kind !== "name")) continue;
    const type = readName(tokens, at + 1);
    if (type) types.push(type);
  }
  return types;
}

/** The index of the comma that ends the item of a parenthesised list starting at `start`, or of the list's `close`. */
function itemEnd(tokens: SqlToken[], start: number, close: number): number {
  let depth = 0;
  for (let at = start; at < close; at += 1) {
    if (isSymbol(tokens[at], "(")) depth += 1;
    else if (isSymbol(tokens[at], ")")) depth -= 1;
    else if (depth === 0 && isSymbol(tokens[at], ",")) return at;
  }
  return close;
}

/**
 * Whether an `UPDATE` or a `DELETE` between `before` and `after` is a foreign key's action, `ON DELETE NO ACTION`, or
 * MySQL's column default `ON UPDATE CURRENT_TIMESTAMP`, and no statement: an `ON` before it and an action after it.
 * The other actions (`CASCADE`, `SET NULL`, `SET DEFAULT`, `RESTRICT`) are words T-SQL reserves, which no name is.
 * An `ON` alone is not enough: `SET NOCOUNT ON` stands right before many a procedure's `UPDATE`.
 */
function foreignKeyAction(before: SqlToken | undefined, after: SqlToken | undefined): boolean {
  return isWord(before, "ON") && isWord(after, "NO", "CASCADE", "SET", "RESTRICT", "CURRENT_TIMESTAMP");
}

/** The functions whose arguments a `FROM` separates: `TRIM(' ' FROM x)`, `EXTRACT(YEAR FROM x)`, `SUBSTRING(x FROM 1)`, `POSITION(a IN b)`'s kin. */
const SQL_FUNCTIONS_WITH_FROM: readonly string[] = ["TRIM", "LTRIM", "RTRIM", "BTRIM", "EXTRACT", "SUBSTRING", "SUBSTR", "OVERLAY", "POSITION"];

/** Whether the `FROM` at `at` stands inside the parentheses of a call of {@link SQL_FUNCTIONS_WITH_FROM}, at that call's own depth. */
function fromOfAFunction(tokens: SqlToken[], at: number): boolean {
  let depth = 0;
  for (let index = at - 1; index >= 0; index -= 1) {
    if (isSymbol(tokens[index], ")")) depth += 1;
    else if (isSymbol(tokens[index], "(")) {
      if (depth === 0) return isWord(tokens[index - 1], ...SQL_FUNCTIONS_WITH_FROM);
      depth -= 1;
    } else if (isSymbol(tokens[index], ";")) return false;
  }
  return false;
}

/** The index past T-SQL's `TOP (n) [PERCENT]` of an `UPDATE`, a `DELETE`, an `INSERT` or a `MERGE` at `at`, or `at` itself where none stands. */
function pastTop(tokens: SqlToken[], at: number): number {
  if (!isWord(tokens[at], "TOP") || !isSymbol(tokens[at + 1], "(")) return at;
  const end = groupEnd(tokens, at + 1);
  return isWord(tokens[end], "PERCENT") ? end + 1 : end;
}

/** The index just past the parenthesised group opening at `open`. */
function groupEnd(tokens: SqlToken[], open: number): number {
  let depth = 0;
  for (let index = open; index < tokens.length; index += 1) {
    if (isSymbol(tokens[index], "(")) depth += 1;
    else if (isSymbol(tokens[index], ")") && (depth -= 1) === 0) return index + 1;
  }
  return tokens.length;
}

/** The batches of a script's tokens, split where a batch ends. */
function sqlBatches(tokens: SqlToken[]): SqlToken[][] {
  const batches: SqlToken[][] = [[]];
  for (const token of tokens) {
    if (token.kind === "batch") batches.push([]);
    else batches[batches.length - 1].push(token);
  }
  return batches;
}

/**
 * The names a batch's common table expressions are given: `WITH name [(columns)] AS (…)`, and each `, name AS (…)` after it.
 * A name is read as the expression's anywhere in the batch, T-SQL scoping it to its one statement.
 */
function commonTableExpressions(tokens: SqlToken[]): Set<string> {
  const names = new Set<string>();
  for (let index = 0; index < tokens.length; index += 1) {
    if (!isWord(tokens[index], "WITH")) continue;
    let at = index + 1;
    for (;;) {
      if (!isNameToken(tokens[at])) break;
      let after = at + 1;
      if (isSymbol(tokens[after], "(")) after = groupEnd(tokens, after);
      if (!isWord(tokens[after], "AS") || !isSymbol(tokens[after + 1], "(")) break;
      names.add(tokens[at].value.toLowerCase());
      at = groupEnd(tokens, after + 1);
      if (!isSymbol(tokens[at], ",")) break;
      at += 1;
    }
  }
  return names;
}

/** A table source of a `FROM`, a `JOIN`, an `APPLY` or a `USING`: a table's name (none for a table variable), where its name starts and ends, and its alias. */
interface TableSource {
  parts?: string[];
  start: number;
  after: number;
  alias?: string;
}

/**
 * The table sources read from `start`, after a `FROM`, a `JOIN`, an `APPLY`
 * or a `USING`: one, or after a `FROM` each of a comma list (`FROM Users u,
 * Roles r`). A source may stand in parentheses (`LEFT JOIN (dbo.T t JOIN …)`),
 * be a table variable, take arguments (a table-valued function), an alias with
 * its column names, and table hints (`WITH (NOLOCK)`, or the older `(NOLOCK)`).
 */
function tableSources(tokens: SqlToken[], start: number, list: boolean): TableSource[] {
  const sources: TableSource[] = [];
  let at = start;
  for (;;) {
    while (isSymbol(tokens[at], "(")) at += 1;
    const variable = tokens[at]?.kind === "variable";
    const name = variable ? undefined : readName(tokens, at);
    if (!variable && !name) break;
    const source: TableSource = { parts: name?.parts, start: at, after: name ? name.end : at + 1 };
    let end = source.after;
    if (isSymbol(tokens[end], "(")) end = groupEnd(tokens, end);
    if (isWord(tokens[end], "AS")) end += 1;
    if (isNameToken(tokens[end])) {
      source.alias = tokens[end].value;
      end += 1;
      if (isSymbol(tokens[end], "(")) end = groupEnd(tokens, end);
    }
    if (isWord(tokens[end], "WITH") && isSymbol(tokens[end + 1], "(")) end = groupEnd(tokens, end + 1);
    sources.push(source);
    if (!list || !isSymbol(tokens[end], ",")) break;
    at = end + 1;
  }
  return sources;
}

/**
 * The names the table sources of a statement's own `FROM` are known by, read
 * from `start` to where the statement ends: each table's last part, or its
 * alias, a table variable's alias among them (`FROM @Jobs Jobs`). An `UPDATE`
 * or a `DELETE` whose target is one of these names updates that table source,
 * so the target is no object of its own.
 */
function statementSources(tokens: SqlToken[], start: number): Set<string> {
  const names = new Set<string>();
  let depth = 0;
  let setSeen = false;
  /** The `CASE` expressions open at the statement's own depth, whose `END` ends no statement. */
  let cases = 0;
  /** The depths at which a subquery opens, `(SELECT` or `(WITH`: its own FROM stands for nothing the statement writes. */
  const subqueries: number[] = [];
  for (let index = start; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (isSymbol(token, "(")) {
      depth += 1;
      if (isWord(tokens[index + 1], "SELECT", "WITH")) subqueries.push(depth);
    } else if (isSymbol(token, ")")) {
      if (subqueries[subqueries.length - 1] === depth) subqueries.pop();
      // The statement itself stood in parentheses, `(DELETE … OUTPUT …)`, and has ended.
      if ((depth -= 1) < 0) break;
    } else if (isSymbol(token, ";") && depth === 0) break;
    else if (token.kind === "word" && depth === 0) {
      const word = token.value.toUpperCase();
      if (word === "SET" && !setSeen) { setSeen = true; continue; }
      if (word === "CASE") { cases += 1; continue; }
      if (word === "END" && cases > 0) { cases -= 1; continue; }
      // Inside a `CASE`, its `ELSE` begins no statement.
      if (cases === 0 && SQL_STATEMENT_STARTS.has(word)) break;
    }
    // A subquery's own table sources stand for nothing the statement updates or deletes: only the statement's own FROM,
    // a join it writes in parentheses among them.
    if (subqueries.length > 0 || !isWord(token, "FROM", "JOIN")) continue;
    for (const source of tableSources(tokens, index + 1, isWord(token, "FROM"))) {
      if (source.parts) names.add(source.parts[source.parts.length - 1].toLowerCase());
      if (source.alias) names.add(source.alias.toLowerCase());
    }
  }
  return names;
}

/** One object a script declares. */
export interface SqlDeclaration {
  kind: string;
  name: string;
  line: number;
  /** True for a table a procedure's, function's or trigger's body creates when that runs: no object the script itself creates. */
  inBody: boolean;
}

/** One object a script or a query names. */
export interface SqlReference {
  verb: string;
  name: SqlObjectName;
  /** The name as written, each part unquoted, written back by {@link sqlWrittenName}. */
  raw: string;
  /**
   * The schema, case folded, that a one-part name binds by before `dbo`: that of the procedure, function, view or
   * trigger whose definition holds the reference, when its name, or a trigger's table, writes one, and the use is no
   * DDL. Absent elsewhere, where T-SQL binds a one-part name by the caller's default schema. See {@link bindSqlName}.
   */
  moduleSchema?: string;
}

/**
 * What a script creates and what it names, read from its tokens batch by
 * batch: what it executes (`EXEC @rc = name` too; PL/SQL's `EXECUTE
 * IMMEDIATE` executes a string, which is not read), reads (`FROM`, `JOIN`,
 * `APPLY`, a `MERGE`'s `USING`), writes (`INSERT`, `UPDATE`, `DELETE`,
 * `MERGE`, with or without `INTO` and `FROM`), truncates or alters, what a
 * foreign key `REFERENCES`, the sequences whose next value it takes, and
 * every function it calls by a name of two or more parts; and, apart, the
 * types its parameters, variables and columns are declared with, which bind
 * to types alone. A name is no object of the database, and makes no reference,
 * when it is a temporary table (`#name`), a common table expression of its
 * batch, a cursor a `FETCH … FROM` reads, a service a `BEGIN DIALOG … FROM`
 * names, as an `UPDATE`'s or a `DELETE`'s target a table source of the
 * statement's own `FROM`, or the engine's own: a name in a system schema, a
 * built-in table function, or a method of the `xml` type.
 */
export function readSql(text: string): { declarations: SqlDeclaration[]; references: SqlReference[]; types: SqlReference[]; sqlEngine?: SqlEngine } {
  const { tokens, marks } = sqlTokensWithMarks(text);
  const sqlEngine = detectSqlEngine(tokens, marks);
  const read: SqlReading = { declarations: [], references: [], types: [], alters: new Map() };
  readSqlTokens(tokens, { offset: 0, inBody: false }, read);
  for (const declaration of read.declarations) {
    const altered = read.alters.get(alteredKey(declaration.name));
    if (!declaration.inBody && altered !== undefined && altered > declaration.line) declaration.line = altered;
  }
  return { declarations: read.declarations, references: read.references, types: read.types, ...(sqlEngine ? { sqlEngine } : {}) };
}

/**
 * The schemas a script makes tSQLt test classes, case folded: `EXEC tSQLt.NewTestClass 'Name'`, the name given as a
 * string, as an undelimited word (which T-SQL passes as a string), or by `@ClassName =`. tSQLt runs as tests the
 * procedures of such a schema whose names begin with `test` (tsqlt.org, NewTestClass; its `tSQLt.Tests` view).
 */
export function tsqltTestClasses(text: string): string[] {
  const tokens  = sqlTokens(text);
  const classes = new Set<string>();
  for (let index = 0; index < tokens.length; index += 1) {
    if (!isWord(tokens[index], "EXEC", "EXECUTE")) continue;
    const name = readName(tokens, index + 1);
    if (name?.parts.length !== 2 || name.parts[0].toLowerCase() !== "tsqlt" || name.parts[1].toLowerCase() !== "newtestclass") continue;
    let at = name.end;
    if (tokens[at]?.kind === "variable" && tokens[at].value.toLowerCase() === "@classname" && isSymbol(tokens[at + 1], "=")) at += 2;
    const argument = tokens[at];
    if (argument && (argument.kind === "string" || argument.kind === "name" || argument.kind === "word")) classes.add(argument.value.toLowerCase());
  }
  return [...classes];
}

/** The key by which an `ALTER` finds the object a `CREATE` made: schema and name, a schema not written being `dbo`, as an `ALTER`'s DDL and a `CREATE`'s both take the user's default. */
function alteredKey(written: string): string {
  const { parts } = sqlObjectName(written);
  return (parts.length === 1 ? ["dbo", ...parts] : parts).join(".");
}

/** What a reading gathers: declarations, references, and the last line at which the script itself alters each object. */
interface SqlReading {
  declarations: SqlDeclaration[];
  references: SqlReference[];
  /** The types its parameters, variables and columns are declared with, built-in ones among them, read apart ({@link SQL_TYPE_VERB}). */
  types: SqlReference[];
  alters: Map<string, number>;
}

/**
 * Where a text is read from: the number of lines before it in the file,
 * whether it runs inside a module's body, and the linked server it runs on
 * when an `OPENQUERY` or an `EXEC (…) AT` sends it to one.
 */
interface SqlPlace {
  offset: number;
  inBody: boolean;
  server?: string;
}

/** The literal text of an executed string written out in full: string tokens joined by `+` from `start` up to `end`; undefined when any part is computed. */
function literalText(tokens: SqlToken[], start: number, end: number): { text: string; line: number } | undefined {
  const parts: string[] = [];
  for (let index = start; index < end; index += 2) {
    if (tokens[index]?.kind !== "string") return undefined;
    parts.push(tokens[index].value);
    if (index + 1 < end && !isSymbol(tokens[index + 1], "+")) return undefined;
  }
  return parts.length > 0 ? { text: parts.join(""), line: tokens[start].line } : undefined;
}

/**
 * The schema, case folded, a module's one-part names bind by: the one its name writes, or for a trigger whose name
 * writes none, that of the table after its `ON`, since a DML trigger lives in its table's schema. Undefined when the
 * text gives none, as for a module created in its creator's default schema.
 */
function moduleSchemaOf(kind: string, name: { parts: string[]; end: number }, tokens: SqlToken[]): string | undefined {
  const schemaOf = (parts: string[]): string | undefined => (parts.length >= 2 && parts[parts.length - 2] !== "" ? parts[parts.length - 2].toLowerCase() : undefined);
  if (name.parts.length >= 2 || kind !== "TRIGGER" || !isWord(tokens[name.end], "ON")) return schemaOf(name.parts);
  const table = readName(tokens, name.end + 1);
  return table ? schemaOf(table.parts) : undefined;
}

/** A name's parts on a linked server: the server first, then the database, schema and object in their places, an empty place for one not written. */
function onServer(server: string, parts: string[]): string[] {
  return parts.length >= 4 ? parts : [server, ...Array<string>(3 - parts.length).fill(""), ...parts];
}

function readSqlText(text: string, place: SqlPlace, into: SqlReading): void {
  readSqlTokens(sqlTokens(text), place, into);
}

function readSqlTokens(allTokens: SqlToken[], place: SqlPlace, into: SqlReading): void {
  const { declarations, references } = into;
  for (const tokens of sqlBatches(allTokens)) {
    const expressions = commonTableExpressions(tokens);
    /** Where a table source's name starts that a comma list has read already, so that no later token reads it as a call. */
    const read = new Set<number>();
    let inBody = false;
    /** The schema of the module the batch defines, which its one-part names bind by; a string it executes is a batch of its own. */
    let moduleSchema: string | undefined;
    const refer = (verb: string, parts: string[], at: number, target: boolean): void => {
      const last = parts[parts.length - 1];
      if (last.startsWith("#")) return;
      if (parts.length >= 2 && SQL_SYSTEM_SCHEMAS.has(parts[parts.length - 2].toLowerCase())) return;
      if (parts.length === 1 && SQL_BUILT_IN_TABLE_FUNCTIONS.has(last.toLowerCase()) && isSymbol(tokens[at], "(")) return;
      if (parts.length >= 2 && SQL_XML_METHODS.has(last.toLowerCase()) && isSymbol(tokens[at], "(")) return;
      if (parts.length === 1 && expressions.has(last.toLowerCase())) return;
      if (target && parts.length === 1 && statementSources(tokens, at).has(last.toLowerCase())) return;
      const raw = sqlWrittenName(place.server ? onServer(place.server, parts) : parts);
      // A type written without its schema is looked up in "the default schema of the current user in the current database"
      // and then dbo (Microsoft Learn, CREATE TABLE, type_schema_name), never in its module's, as DDL's names are.
      const bindsBy = moduleSchema !== undefined && !SQL_DDL_VERBS.has(verb) && verb !== SQL_TYPE_VERB ? { moduleSchema } : {};
      (verb === SQL_TYPE_VERB ? into.types : references).push({ verb, name: sqlObjectName(raw), raw, ...bindsBy });
    };
    /** Reads an executed string's text, which runs where the statement that executes it runs, or on the server named. */
    const execute = (literal: { text: string; line: number }, server?: string): void => {
      readSqlText(literal.text, { offset: place.offset + literal.line - 1, inBody: place.inBody || inBody, server: server ?? place.server }, into);
    };
    for (let index = 0; index < tokens.length; index += 1) {
      const token = tokens[index];
      if (token.kind !== "word" && token.kind !== "name") continue;
      const word = token.kind === "word" ? token.value.toUpperCase() : "";
      const previous = tokens[index - 1];

      if (word === "CREATE") {
        let at = index + 1;
        if (isWord(tokens[at], "OR") && isWord(tokens[at + 1], "ALTER", "REPLACE")) at += 2;
        const modifiers: string[] = [];
        while (isWord(tokens[at], ...CREATE_MODIFIERS) || (isWord(tokens[at], "NO") && isWord(tokens[at + 1], "FORCE"))) modifiers.push(tokens[at++].value.toUpperCase());
        if (isWord(tokens[at], "ASYMMETRIC", "SYMMETRIC")) at += 1;
        const kind = tokens[at]?.kind === "word" ? tokens[at].value.toUpperCase() : "";
        // Oracle's `CREATE TYPE BODY t` gives the body of a type its spec created, no object of its own.
        const body = kind === "TYPE" && isWord(tokens[at + 1], "BODY");
        if (body) at += 1;
        // SQLite's, PostgreSQL's and MySQL's `IF NOT EXISTS` stands between the kind and the name; T-SQL writes none.
        const named = isWord(tokens[at + 1], "IF") && isWord(tokens[at + 2], "NOT") && isWord(tokens[at + 3], "EXISTS") ? at + 4 : at + 1;
        const name = readName(tokens, named);
        if (!name) continue;
        if (SQL_DECLARED_KINDS.has(kind) && !body && !name.parts[name.parts.length - 1].startsWith("#") && !makesTemporaryObject(modifiers) && !place.server) {
          declarations.push({ kind: sqlKind(kind), name: sqlWrittenName(name.parts), line: token.line + place.offset, inBody: place.inBody || (SQL_KINDS_A_BODY_CREATES.has(kind) && inBody) });
        }
        // A trigger written with its timing before its table, as SQLite, MySQL, PostgreSQL and Oracle write one
        // (`CREATE TRIGGER t AFTER INSERT ON x …`), opens no body that the rest of the script stands in: in none of
        // them does a trigger's body create a table, and the script goes on after it. T-SQL's, `ON` right after its
        // name, runs to the end of its batch, as every T-SQL module does.
        if (SQL_MODULES_WITH_BODIES.has(kind) && (kind !== "TRIGGER" || isWord(tokens[name.end], "ON"))) inBody = true;
        if (SQL_MODULES_WITH_BODIES.has(kind) || kind === "VIEW") moduleSchema = moduleSchemaOf(kind, name, tokens);
        if (SQL_MODULES_WITH_PARAMETERS.includes(kind)) for (const type of declaredTypes(tokens, name.end)) refer(SQL_TYPE_VERB, type.parts, type.end, false);
        // A table's columns, and a table type's (`CREATE TYPE t AS TABLE (…)`), declare their types.
        const columns = kind === "TABLE" ? name.end : kind === "TYPE" && isWord(tokens[name.end], "AS") && isWord(tokens[name.end + 1], "TABLE") ? name.end + 2 : -1;
        if (columns >= 0 && isSymbol(tokens[columns], "(")) for (const type of columnTypes(tokens, columns)) refer(SQL_TYPE_VERB, type.parts, type.end, false);
        // A virtual table's `USING` names the module that makes it, SQLite's `fts5` or `rtree`, no table.
        if (modifiers.includes("VIRTUAL") && isWord(tokens[name.end], "USING") && isNameToken(tokens[name.end + 1])) {
          index = (isSymbol(tokens[name.end + 2], "(") ? groupEnd(tokens, name.end + 2) : name.end + 2) - 1;
          continue;
        }
        index = SQL_KINDS_WITH_FROM.has(kind) && isWord(tokens[name.end], "FROM") ? name.end : name.end - 1;
        continue;
      }
      if (word === "ALTER" && isWord(tokens[index + 1], ...SQL_ALTERED_MODULES)) {
        if (!isWord(tokens[index + 1], "VIEW")) inBody = true;
        const name = readName(tokens, index + 2);
        if (!name) continue;
        refer("ALTER", name.parts, name.end, false);
        moduleSchema = moduleSchemaOf(tokens[index + 1].value.toUpperCase(), name, tokens);
        if (isWord(tokens[index + 1], ...SQL_MODULES_WITH_PARAMETERS)) for (const type of declaredTypes(tokens, name.end)) refer(SQL_TYPE_VERB, type.parts, type.end, false);
        if (!place.inBody && !place.server) into.alters.set(alteredKey(sqlWrittenName(name.parts)), token.line + place.offset);
        index = name.end - 1;
        continue;
      }
      if (word === "REVOKE") {
        // `REVOKE … FROM principal`: the FROM names whom the permission is taken from, no table; the statement's own
        // object, after its `ON`, is no use either, as a GRANT's is not.
        // T-SQL also writes `REVOKE … TO principal`, and a statement need not end with `;`: the skip stops there too.
        // The permissions before `ON` are words a statement may begin with (`SELECT`, `UPDATE`): only after the `ON`, or
        // where there is none (`REVOKE role FROM principal`), does such a word end the REVOKE.
        let at = index + 1;
        let objectNamed = !tokens.slice(index + 1, index + 40).some((token) => isWord(token, "ON"));
        while (at < tokens.length && !isWord(tokens[at], "FROM", "TO") && !isSymbol(tokens[at], ";") && !(objectNamed && isWord(tokens[at], ...SQL_STATEMENT_STARTS))) {
          if (isWord(tokens[at], "ON")) objectNamed = true;
          at += 1;
        }
        index = isWord(tokens[at], "FROM") ? at : index;
        continue;
      }
      if (word === "DECLARE") {
        for (const type of declaredTypes(tokens, index + 1)) refer(SQL_TYPE_VERB, type.parts, type.end, false);
        continue;
      }
      if (word === "OPENQUERY" && isSymbol(tokens[index + 1], "(") && isNameToken(tokens[index + 2]) && isSymbol(tokens[index + 3], ",")) {
        const literal = literalText(tokens, index + 4, groupEnd(tokens, index + 1) - 1);
        if (literal) execute(literal, tokens[index + 2].value);
        continue;
      }

      let verb: string | undefined;
      let at = index + 1;
      let target = false;
      if (word === "FROM" && tokens.slice(Math.max(0, index - 3), index).some((before) => isWord(before, "FETCH"))) {
        continue;
      } else if (word === "FROM" && previous?.kind === "variable" && isWord(tokens[index - 2], "DIALOG", "CONVERSATION")) {
        continue;
      } else if ((word === "EXEC" || word === "EXECUTE") && isSymbol(tokens[at], "(")) {
        const close = groupEnd(tokens, at);
        const literal = literalText(tokens, at + 1, close - 1);
        const server = isWord(tokens[close], "AT") && isNameToken(tokens[close + 1]) ? tokens[close + 1].value : undefined;
        if (literal) execute(literal, server);
        index = close - 1;
        continue;
      } else if (word === "EXEC" || word === "EXECUTE") {
        verb = isWord(tokens[at], "IMMEDIATE") ? undefined : word;
        if (tokens[at]?.kind === "variable" && isSymbol(tokens[at + 1], "=")) at += 2;
        const name = verb ? readName(tokens, at) : undefined;
        if (name && name.parts[name.parts.length - 1].toLowerCase() === "sp_executesql") {
          let statement = name.end;
          if (tokens[statement]?.kind === "variable" && isSymbol(tokens[statement + 1], "=")) statement += 2;
          const literal = isSymbol(tokens[statement + 1], "+") ? undefined : literalText(tokens, statement, statement + 1);
          if (literal) execute(literal);
        }
      } else if (word === "FROM" && (isWord(previous, "DISTINCT") || fromOfAFunction(tokens, index))) {
        // `IS [NOT] DISTINCT FROM x` compares; `TRIM(' ' FROM x)`, `EXTRACT(YEAR FROM x)` and their kin take a value.
        continue;
      } else if (word === "FROM" || word === "JOIN" || word === "APPLY" || (word === "USING" && !isWord(tokens[at + 1], "INDEX"))) {
        const sources = tableSources(tokens, at, word === "FROM");
        for (const source of sources) {
          if (source.parts) refer(word, source.parts, source.after, false);
          read.add(source.start);
        }
        if (sources.length > 0) index = sources[0].after - 1;
        continue;
      } else if (word === "REFERENCES") {
        verb = word;
      } else if (word === "UPDATE" && !foreignKeyAction(previous, tokens[at])) {
        verb = word;
        target = true;
        at = pastTop(tokens, at);
      } else if (word === "INSERT" || word === "MERGE") {
        at = pastTop(tokens, at);
        verb = isWord(tokens[at], "INTO") ? `${word} INTO` : word;
        at += verb === word ? 0 : 1;
      } else if (word === "DELETE" && !foreignKeyAction(previous, tokens[at])) {
        at = pastTop(tokens, at);
        verb = isWord(tokens[at], "FROM") ? "DELETE FROM" : word;
        at += verb === word ? 0 : 1;
        target = true;
      } else if ((word === "TRUNCATE" || word === "ALTER") && isWord(tokens[at], "TABLE")) {
        verb = `${word} TABLE`;
        at += 1;
      } else if (word === "NEXT" && isWord(tokens[at], "VALUE") && isWord(tokens[at + 1], "FOR")) {
        // T-SQL's, and the SQL standard's, next value of a sequence.
        verb = SQL_SEQUENCE_VERB;
        at += 2;
      }
      if (verb) {
        const name = readName(tokens, at);
        if (!name) continue;
        refer(verb, name.parts, name.end, target);
        index = name.end - 1;
        continue;
      }

      const call = read.has(index) ? undefined : readCall(tokens, index);
      if (!call) continue;
      refer("CALL", call.parts, call.end, false);
      index = call.end - 1;
    }
  }
}

/** Every object a script creates. */
export function sqlDeclarations(text: string): SqlDeclaration[] {
  return readSql(text).declarations;
}

/** Every object the text names after a verb that reads, writes, calls or alters it. */
export function sqlReferences(text: string): SqlReference[] {
  return readSql(text).references;
}

/** A database object some script declares, as the symbol index records it. */
export interface DeclaredSqlObject {
  name: string;
  parts: string[];
  location: ResolvedSymbolLocation;
}

const sqlObjectCache = new WeakMap<WorkspaceSymbolIndex, DeclaredSqlObject[]>();

/** Every procedure, table, view and function symbol of the workspace, read once per index. */
export function declaredSqlObjects(index: WorkspaceSymbolIndex): DeclaredSqlObject[] {
  let objects = sqlObjectCache.get(index);
  if (!objects) {
    objects = [];
    for (const [name, locations] of index) {
      for (const location of locations) {
        if (SQL_OBJECT_KINDS.has(location.kind)) {
          objects.push({ name, parts: sqlObjectName(name).parts, location });
        }
      }
    }
    sqlObjectCache.set(index, objects);
  }
  return objects;
}

/**
 * True when a written name names the declared object: schema and object when both are written, the object alone
 * otherwise. An object declared without a schema is in its creator's default schema, taken as `dbo`, so `dbo.X` names
 * a declared `X`.
 */
export function sqlNameMatches(name: SqlObjectName, declared: SqlObjectName): boolean {
  const last = declared.parts[declared.parts.length - 1];
  if (name.parts.length >= 2) {
    return last === name.parts[1] && (declared.parts.length === 2 ? declared.parts[0] : "dbo") === name.parts[0];
  }
  return last === name.parts[0];
}

/**
 * The declared objects a name matches, by {@link sqlNameMatches}: the types when `type` is set, the other objects when
 * not. SQL Server keeps types (`sys.types`) apart from tables, views, procedures, functions and sequences
 * (`sys.objects`), so a table and a type may share a name, and a parameter's type names the type alone.
 */
export function matchSqlObject(name: SqlObjectName, index: WorkspaceSymbolIndex, type = false): DeclaredSqlObject[] {
  let byName = sqlObjectsByNameCache.get(index);
  if (!byName) {
    byName = new Map();
    for (const object of declaredSqlObjects(index)) {
      const last = object.parts[object.parts.length - 1];
      byName.set(last, [...(byName.get(last) ?? []), object]);
    }
    sqlObjectsByNameCache.set(index, byName);
  }
  return (byName.get(name.parts[name.parts.length - 1]) ?? [])
    .filter((object) => (object.location.kind === SQL_TYPE_KIND) === type && sqlNameMatches(name, { parts: object.parts, linked: false }));
}

/**
 * The declared objects a reference binds to, of those its name matches, by T-SQL's order of search. A name that
 * writes its schema binds to every match, on a linked server as here. A linked server's name that leaves its schema
 * out (`server...name`) binds to none: the schema is then the default of the login the linked server is reached by,
 * which no file states. A one-part name binds to the matches in the
 * first schema that holds one, of its module's schema ({@link SqlReference.moduleSchema}) and then `dbo`, and to none
 * when neither does, however many other schemas hold one: Microsoft documents that a name in a module's body is
 * searched in "the schema that contains this other procedure", and elsewhere in "the user's default schema", before
 * `dbo`. The caller's default schema is no fact of the text; it is taken as `dbo`, the default a user is created with,
 * and an object declared without a schema, in its creator's default schema, as `dbo`'s.
 */
export function bindSqlName<Declared extends { parts: string[] }>(
  reference: Pick<SqlReference, "name" | "moduleSchema">,
  matches: Declared[],
  options: { allowCrossDatabase?: boolean } = {}
): Declared[] {
  // A 3-part name (`OtherDb.dbo.Proc`, `SisterDb..Orders`) names another database explicitly and never binds locally
  // within one scan; cross-scan estate joins pass `allowCrossDatabase: true` (already scoped to other scans).
  if (reference.name.database !== undefined && !options.allowCrossDatabase) return [];
  if (reference.name.parts.length >= 2) return matches;
  // A four-part name read to one part left its schema out: the linked login's default, which no file states.
  if (reference.name.linked) return [];
  for (const schema of [reference.moduleSchema ?? "dbo", "dbo"]) {
    const bound = matches.filter((object) => (object.parts.length >= 2 ? object.parts[object.parts.length - 2] : "dbo") === schema);
    if (bound.length > 0) return bound;
  }
  return [];
}

/**
 * Filters bound SQL creators against a caller's known database engine (`sqlEngine` / C# provider):
 * - Cross-engine linked-server bridges (`linked: true`, e.g. `OPENQUERY` / 4-part names) are never filtered.
 * - Creators proven to belong to a different engine are rejected (`noCompatible: true` if none remain, yielding a typed ghost).
 * - An unmarked creator (`sqlEngine === undefined`) NEVER wins by elimination when contradictory creators were dropped.
 */
export function compatibleSqlCreators<Declared extends { sourcePath: string; sqlEngine?: SqlEngine }>(
  bound: Declared[],
  callerEngine: SqlEngine | undefined,
  linked = false
): { candidates: Declared[]; noCompatible: boolean } {
  if (linked || callerEngine === undefined || bound.length === 0) {
    return { candidates: bound, noCompatible: false };
  }
  const compatible = bound.filter((item) => item.sqlEngine === undefined || item.sqlEngine === callerEngine);
  if (compatible.length === 0) return { candidates: [], noCompatible: true };
  if (compatible.length < bound.length) {
    const files = new Set(compatible.map((item) => item.sourcePath));
    // Never let an unmarked creator win by elimination after dropping a contradictory engine's creator.
    if (files.size === 1 && !compatible.every((item) => item.sqlEngine === callerEngine)) {
      return { candidates: bound, noCompatible: false };
    }
  }
  return { candidates: compatible, noCompatible: false };
}

/** Why a script's name is left undrawn when two or more other scripts create what it names, for the run to count at its end. */
export const SQL_SEVERAL_CREATORS = "names several scripts create, left unlinked";

/**
 * The scripts a script's name is drawn to, of the objects it binds to ({@link bindSqlName}): none when the script itself
 * creates one of them, for a script uses what it creates (a setup that creates a table and fills it, a migration that
 * creates one when it is missing, a script that drops a procedure and creates it again); the one other script's, when
 * exactly one other script creates it; and none when two or more other scripts do, `several` then saying so. Nothing in
 * a script's text says which database it runs on, so a name several scripts create, as another engine's setup, an
 * archived version or a migration's copy does, may be any of theirs, and the line drawn to each is mostly false:
 * measured on 2026-12-04 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/sql-own-creations/
 * README.md), where it is also said which true lines this leaves undrawn. Given the database projects of the scan
 * (`bounds`), a name several scripts create is drawn, from a script a project lists, to the one creator its own
 * project lists when no other project lists one ({@link sameDatabase}).
 */
export function sqlCreators<Declared extends { sourcePath: string }>(bound: Declared[], thisFile: string, bounds?: SqlScriptBounds): { linked: Declared[]; several: boolean } {
  if (bound.some((object) => object.sourcePath === thisFile)) return { linked: [], several: false };
  const files = [...new Set(bound.map((object) => object.sourcePath))];
  if (files.length <= 1) return { linked: bound, several: false };
  const left = bounds ? sameDatabase(files, thisFile, bounds) : files;
  return left.length === 1 ? { linked: bound.filter((object) => object.sourcePath === left[0]), several: false } : { linked: [], several: true };
}

/** What the scan's text says of a script's database: the SQL Server database projects (`.sqlproj`) that list it, none when no project does. */
export interface SqlScriptBounds {
  projectsOf(file: string): readonly string[];
}

/**
 * Of the scripts that create a name a script uses, the one its database holds, where the text says it: a database
 * project is one database, as SQL Server's tools build it, so a script a project lists uses the object as its own
 * project's script creates it, when exactly one of the creators is listed by a project and that project is the
 * script's own. A migration, a scratch copy or another engine's setup beside the project is then not the object the
 * project's script uses; and where another project lists a creator too, or the script is in no project, the text does
 * not say, and the caller draws none. Measured on 2026-12-04, with the bounds weighed and not built
 * (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/sql-database-bounds/README.md).
 */
function sameDatabase(files: string[], thisFile: string, bounds: SqlScriptBounds): string[] {
  const mine = bounds.projectsOf(thisFile);
  if (mine.length === 0) return files;
  const listed = files.filter((file) => bounds.projectsOf(file).length > 0);
  // A script two projects list is each one's: its own project is any of them.
  return listed.length === 1 && bounds.projectsOf(listed[0]).some((project) => mine.includes(project)) ? listed : files;
}

/**
 * The kind a name kept as written says it names (`KEPT_NAME_KINDS`), by the verb that names it: an EXEC runs a
 * procedure, a call by a name of two parts a function, `NEXT VALUE FOR` takes a sequence's value; FROM, JOIN and the
 * writes may name a table, a view or a table-valued function alike, any of a database's objects.
 */
export function sqlKeptKind(verb: string): string {
  return verb === "EXEC" || verb === "EXECUTE" ? "procedure" : verb === "CALL" ? "sql-function" : verb === SQL_SEQUENCE_VERB ? "sequence" : DATABASE_OBJECT_KIND;
}

/** The verbs by which a string of a source language reads as SQL: a string none of whose own text holds one is no SQL. */
export const SQL_STRING_VERB = /\b(?:EXEC(?:UTE)?|INSERT\s+INTO|DELETE\s+FROM|UPDATE|FROM|JOIN|MERGE\s+INTO|TRUNCATE\s+TABLE)\s/iu;

/** A statement's verbs, which count in a string of a source language only where a statement begins. */
const STATEMENT_VERB = /\b(SELECT|INSERT|UPDATE|DELETE|MERGE|EXEC|EXECUTE|TRUNCATE|WITH)\b/giu;
/**
 * Where a statement may begin: the string's start, a line's start, or after `;`, a bracket, a quote, or a word that
 * ends what came before (BEGIN, THEN, ELSE, AS, UNION, ALL, INTERSECT, EXCEPT, GO), blanks between.
 */
const STATEMENT_STARTS_AFTER = /(?:^|[;()"']|\n[ \t]*|\b(?:BEGIN|THEN|ELSE|AS|UNION|ALL|INTERSECT|EXCEPT|GO))\s*$/iu;
/** A query's fragment, kept apart from its statement in another string: it begins, in capitals, with FROM, a JOIN, WHERE or UNION. */
const SQL_FRAGMENT = /^(?:\s|\()*(?:FROM|WHERE|UNION|(?:(?:INNER|LEFT|RIGHT|FULL|CROSS)\s+(?:OUTER\s+)?)?JOIN)\b/u;

/**
 * A source language's string read as SQL only where it holds SQL, so that English that holds "from" or "update" names
 * nothing (measured on 37 repositories on 2026-12-04: the sql-naming-census record, section 9). A statement's verb
 * counts only where a statement begins ({@link STATEMENT_STARTS_AFTER}), and an UPDATE only with a SET after it; a
 * verb anywhere else is a word of a sentence, and is put out of the SQL reader's sight. The string's clauses (FROM, JOIN
 * and the rest) are read only when a verb counts, or when the string is a query's fragment ({@link SQL_FRAGMENT}).
 * Undefined when the string is neither.
 */
function sqlStatementsOf(text: string): string | undefined {
  let counted = false;
  const statements = text.replace(STATEMENT_VERB, (verb: string, _word: string, at: number) => {
    const before = text.slice(0, at).replace(/--[^\n]*$/u, "").replace(/\/\*[\s\S]*?\*\/\s*$/u, "");
    if (STATEMENT_STARTS_AFTER.test(before) && !(/^UPDATE$/iu.test(verb) && !/\bSET\b/iu.test(text.slice(at)))) {
      counted = true;
      return verb;
    }
    // A verb that names an object is put out of the SQL reader's sight as a `;`, which is never a name, so that it is
    // not read as the name of the verb before it ("Update Delete set"); SELECT and WITH name nothing, and stay where
    // they are inside a statement (`INSERT INTO t SELECT`, `FROM t WITH (NOLOCK)`).
    return /^(?:SELECT|WITH)$/iu.test(verb) ? verb : ";".padEnd(verb.length);
  });
  return counted || SQL_FRAGMENT.test(text) ? statements : undefined;
}

/** What stands for a hole while the SQL is read: an identifier no database names, so that a name it touches is no name. */
const SQL_STRING_HOLE = "__live_documentation_hole__";

/**
 * Of the objects a name in a source language's code binds to, those of the one script that creates it, by the rule the
 * SQL reader draws its own names by ({@link sqlCreators}), so that every reader joins a SQL name one way: none, and
 * `several` set, when two or more scripts create it (another engine's setup, an archived version, a migration's copy).
 * Code that is no SQL script creates no SQL object and is in no database project, so neither of those bounds applies.
 */
export function soleCreator(declared: DeclaredSqlObject[]): { linked: DeclaredSqlObject[]; several: boolean } {  const chosen = sqlCreators(declared.map((object) => ({ object, sourcePath: object.location.sourcePath })), "");
  return { linked: chosen.linked.map(({ object }) => object), several: chosen.several };
}

/**
 * What a string of SQL names: the objects the scan declares, each of the one script that creates it; the names as
 * written of those nothing declares; and the names as written of those two or more scripts create ({@link soleCreator}).
 */
export interface SqlStringObjects {
  declared:   DeclaredSqlObject[];
  unresolved: string[];
  /** The kind each name of `unresolved` names, by its verb ({@link sqlKeptKind}); any object where two verbs disagree. */
  kinds:      Map<string, string>;
  several:    string[];
}

/**
 * The objects a source language's string of SQL names, read from what the string itself holds and nothing else, by
 * C#'s and PowerShell's readers alike. Each reader gives the string's own text in pieces, with `null` for each hole
 * the language fills in when it runs: a C# interpolation's expression or a name a concatenation joins, a PowerShell
 * variable or sub-expression. A hole is never resolved to what it may hold, and a name it touches (`usp_{suffix}`,
 * `{schema}.Orders`) is no name, nor is an empty name or a format's placeholder (`[{0}]`). A string none of whose own
 * text holds a SQL verb is undefined, and so is one that holds no statement where a statement begins and is no query's
 * fragment ({@link sqlStatementsOf}): English that holds "from" or "update" names nothing. A name in a string is no
 * module's, so a one-part name binds as a loose script's does, to `dbo`'s object ({@link bindSqlName}).
 */
export function sqlStringObjects(
  pieces: ReadonlyArray<string | null>,
  index: WorkspaceSymbolIndex | undefined,
  provider?: SqlEngine
): SqlStringObjects | undefined {
  if (!SQL_STRING_VERB.test(pieces.map((piece) => piece ?? " ").join(""))) return undefined;
  const statements = sqlStatementsOf(pieces.map((piece) => piece ?? SQL_STRING_HOLE).join(""));
  if (statements === undefined) return undefined;
  const objects: SqlStringObjects = { declared: [], unresolved: [], kinds: new Map(), several: [] };
  for (const reference of sqlReferences(statements)) {
    // A sequence's next value, read in scripts since 2026-12-04, is not yet read in a source language's strings: whether
    // it is is for the readers of those languages to settle.
    if (reference.verb === SQL_SEQUENCE_VERB) continue;
    if (reference.raw.toLowerCase().includes(SQL_STRING_HOLE)) continue;
    // An empty name (`FROM [` before a hole) or a format's placeholder (`INSERT INTO [{0}]`) names nothing.
    if (reference.name.parts.length === 0 || /[{}]/u.test(reference.raw)) continue;
    const declared = bindSqlName({ name: reference.name }, index ? matchSqlObject(reference.name, index) : []);
    const filtered = compatibleSqlCreators(
      declared.map((object) => ({ object, sourcePath: object.location.sourcePath, sqlEngine: object.location.sqlEngine })),
      provider,
      reference.name.linked
    );
    if (declared.length === 0 || filtered.noCompatible) {
      const kind = sqlKeptKind(reference.verb);
      const before = objects.kinds.get(reference.raw);
      objects.kinds.set(reference.raw, before === undefined || before === kind ? kind : DATABASE_OBJECT_KIND);
      if (before === undefined) objects.unresolved.push(reference.raw);
      continue;
    }
    const creators = soleCreator(filtered.candidates.map((entry) => entry.object));
    if (creators.several) objects.several.push(reference.raw);
    objects.declared.push(...creators.linked);
  }
  return objects;
}

/** A stored procedure's name as written: one, two or three parts (including `db..proc`), each a plain or bracketed identifier, and nothing else. */
const PROCEDURE_PART = "(?:\\[[^\\]]+\\]|[\\p{L}_@#][\\p{L}\\p{N}_@#$]*)";
const PROCEDURE_NAME = new RegExp(`^${PROCEDURE_PART}(?:\\s*\\.\\s*${PROCEDURE_PART}|\\s*\\.\\s*${PROCEDURE_PART}?\\s*\\.\\s*${PROCEDURE_PART})?$`, "u");

/**
 * The scripts that create the one stored procedure a plain string names, by the by-name rule C#'s and PowerShell's
 * readers share: the string is, whole, a procedure's name, bound as a name in a string is ({@link bindSqlName}: one part
 * to `dbo`, two to that schema), to procedures only, and to the one script that creates it ({@link soleCreator}). A
 * string that names no procedure, several, or one two or more scripts create, is none: most such strings are no
 * procedure's, and nothing is kept of them.
 */
export function procedureByName(text: string, index: WorkspaceSymbolIndex | undefined, provider?: SqlEngine): DeclaredSqlObject[] {
  return procedureCreators(text, index, provider).linked;
}

/** The name, as written, of the one procedure a plain string names when two or more scripts create it, which {@link procedureByName} joins to none: for the reader to say ({@link sqlSeveralNotice}). */
export function procedureCreatedBySeveral(text: string, index: WorkspaceSymbolIndex | undefined, provider?: SqlEngine): string | undefined {
  return procedureCreators(text, index, provider).several ? text.trim() : undefined;
}

function procedureCreators(raw: string, index: WorkspaceSymbolIndex | undefined, provider?: SqlEngine): { linked: DeclaredSqlObject[]; several: boolean } {
  // A name is read as written, the spaces about it aside, as `procedureNameKept` reads it.
  const text = raw.trim();
  if (!index || !PROCEDURE_NAME.test(text)) return { linked: [], several: false };
  // Spaces about a dot outside brackets, which the pattern allows, are no part of a name.
  const name     = sqlObjectName(text.replace(/\s*\.\s*(?![^[]*\])/gu, "."));
  const declared = bindSqlName({ name }, matchSqlObject(name, index).filter((object) => object.location.kind === "procedure"));
  const filtered = compatibleSqlCreators(
    declared.map((object) => ({ object, sourcePath: object.location.sourcePath, sqlEngine: object.location.sqlEngine })),
    provider,
    name.linked
  );
  if (filtered.noCompatible) return { linked: [], several: false };
  const kept = filtered.candidates.map((entry) => entry.object);
  const procedures = new Set(kept.map((object) => (object.parts.length >= 2 ? object.parts.slice(-2) : ["dbo", ...object.parts]).join(".").toLowerCase()));
  return procedures.size === 1 ? soleCreator(kept) : { linked: [], several: false };
}

/**
 * What a reader says of a name it leaves unlinked because two or more scripts create it, as the SQL reader says it, so
 * that the run counts every reader's such names under one reason at its end: the generator names the file before the
 * subject, which is the name as written.
 */
export function sqlSeveralNotice(subject: string): { reason: string; subject: string } {
  return { reason: SQL_SEVERAL_CREATORS, subject };
}

/**
 * The name to keep, as written, of a procedure a plain string names where the code says outright that it runs one (a
 * command's text, `GetStoredProcCommand`, a call that passes `CommandType.StoredProcedure`), when no script of the scan
 * creates anything of that name: kept as a contract by name, as a string of SQL keeps one, so that a scan of code
 * without its database still says which procedures it calls and a map of several scans can match it. Undefined when the
 * string is no procedure's name as written, or the name binds to an object the scan creates ({@link bindSqlName}), or
 * there is no index to look in. A one-part name that only another schema's object bears binds to none and is kept, so
 * that nothing is dropped in silence (root's ruling of 2026-12-04: Subtext's `subtext_AddLogEntry`, whose procedure is
 * created in a template's schema).
 */
export function procedureNameKept(text: string, index: WorkspaceSymbolIndex | undefined, provider?: SqlEngine): string | undefined {
  const written = text.trim();
  // A variable (`@id`), a temporary object (`#work`) or a word T-SQL reserves (`RECONFIGURE`, a batch of its own) is no
  // procedure another scan could create.
  if (!index || !PROCEDURE_NAME.test(written) || /^[@#]/u.test(written) || SQL_RESERVED.has(written.toUpperCase())) return undefined;
  const name = sqlObjectName(written.replace(/\s*\.\s*(?![^[]*\])/gu, "."));
  const declared = bindSqlName({ name }, matchSqlObject(name, index));
  const filtered = compatibleSqlCreators(
    declared.map((object) => ({ object, sourcePath: object.location.sourcePath, sqlEngine: object.location.sqlEngine })),
    provider,
    name.linked
  );
  return declared.length === 0 || filtered.noCompatible ? written : undefined;
}

/** The declared objects by the last part of their name, so that a name is matched only against those it could match; read once per index. */
const sqlObjectsByNameCache = new WeakMap<WorkspaceSymbolIndex, Map<string, DeclaredSqlObject[]>>();
