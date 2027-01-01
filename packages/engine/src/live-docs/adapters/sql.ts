/**
 * SQL scripts (`.sql`, and the extensions beside it in {@link SQL_SCRIPT_EXTENSIONS}).
 *
 * The procedures, tables, views, functions, sequences and types a script
 * creates are its public symbols; a table a procedure's body creates when it
 * runs is not. The objects it names after `FROM`, `JOIN`, `INSERT`, `EXEC`
 * and their kin, the functions it calls, the sequences whose next value it
 * takes and the types its parameters and variables are declared with are its
 * dependencies, matched by name to the
 * scripts that create them, a one-part name bound as T-SQL binds it (its
 * module's schema, then `dbo`). A name the script creates itself is its own
 * and draws no line; a name exactly one other script creates is drawn to it;
 * a name two or more other scripts create is drawn to none and said
 * ({@link sqlCreators}). A name in the same database is read from source,
 * and a name reached through a linked server is an edge observed from a
 * contract, since only the name ties the two databases together. A name
 * nothing in the scan creates is kept as written, a contract by name, so that
 * a map can show a door to something outside the scan and a map of several
 * scans can match it; the database engine's own catalog is never kept.
 */
import { SQL_SCRIPT_EXTENSIONS } from "../../config/liveDocumentationConfig";
import { compareText } from "../../tooling/compareText";
import path from "../../tooling/enginePath";
import { normalizeWorkspacePath } from "../../tooling/pathUtils";
import { readSourceText } from "../../tooling/sourceText";
import type { DependencyEntry, PublicSymbolEntry, SourceAnalysisResult, TypeReference } from "../core";
import type { SymbolPart } from "../coreTypes";
import { bindSqlName, compatibleSqlCreators, DATABASE_OBJECT_KIND, matchSqlObject, readSql, SQL_SEVERAL_CREATORS, SQL_TYPE_KIND, SQL_TYPE_VERB, sqlCreators, sqlKeptKind, sqlNameMatches, sqlNameParts, sqlObjectName, sqlWrittenName, tsqltTestClasses } from "../openings";
import { sqlScriptBounds } from "../sqlDatabases";
import { isEngineOwn, isForOracle, isOracleOwn } from "../sqlEngineOwn";
import type { SqlPart } from "../sqlParts";
import type { LanguageAdapter } from "./index";
import { oracleFacts } from "./sql.oracle";

function homeKey(raw: string, type: boolean): string {
  return `${type ? SQL_TYPE_VERB : ""}\u0000${raw}`;
}

/** Parts with each name in them bound to the script that creates it; a name no script of the scan creates (`INT`) leads nowhere. */
function boundParts(parts: readonly SqlPart[], homes: ReadonlyMap<string, { file: string; name: string }>, thisFile: string): SymbolPart[] {
  return parts.map(({ names, parts: inner, ...part }) => {
    const references = (names ?? []).flatMap((name): TypeReference[] => {
      const home = homes.get(homeKey(sqlWrittenName(name.parts), name.type));
      if (!home) return [];
      return [{ name: home.name, role: "property", binding: home.file === thisFile ? { kind: "local" } : { kind: "import", specifier: home.file, exportedName: home.name } }];
    });
    return { ...part, ...(references.length > 0 ? { references } : {}), ...(inner ? { parts: boundParts(inner, homes, thisFile) } : {}) };
  });
}

/** Language adapter for SQL scripts: created objects as symbols, named objects as dependencies. */
export const sqlAdapter: LanguageAdapter = {
  id:         "sql",
  extensions: SQL_SCRIPT_EXTENSIONS,
  async analyze({ absolutePath, workspaceRoot, fileIndex, symbolIndex }): Promise<SourceAnalysisResult | null> {
    const content  = await readSourceText(absolutePath, fileIndex);
    const thisFile = normalizeWorkspacePath(path.relative(workspaceRoot, absolutePath));

    const { declarations, references, types, sqlEngine } = readSql(content);
    const own        = declarations.map((declaration) => ({ name: declaration.name, ...sqlObjectName(declaration.name), sourcePath: thisFile, sqlEngine, type: declaration.kind === SQL_TYPE_KIND }));
    const source     = new Map<string, Set<string>>();
    const contract   = new Map<string, Set<string>>();
    /** Each name kept as written, with the kind of object its verb names: a procedure an EXEC runs, a function a call, a
     * sequence a NEXT VALUE FOR; any of a database's objects where the verb does not say, or two verbs disagree. */
    const unresolved = new Map<string, string>();
    const several    = new Set<string>();
    /** The one script that creates each type a part is declared with and each table a column points at; this one for its own. */
    const homes      = new Map<string, { file: string; name: string }>();
    const uses = [...references, ...types].map((reference) => {
      // A type lives apart from the other objects: a parameter's, a variable's or a column's type names a type, any other use any other object.
      const type    = reference.verb === SQL_TYPE_VERB;
      const matches = [
        ...(symbolIndex ? matchSqlObject(reference.name, symbolIndex, type).map((object) => ({ name: object.name, parts: object.parts, sourcePath: object.location.sourcePath, sqlEngine: object.location.sqlEngine })) : []),
        ...own.filter((created) => created.type === type && sqlNameMatches(reference.name, created))
      ];
      const bound = bindSqlName(reference, matches);
      const filtered = compatibleSqlCreators(bound, sqlEngine, reference.name.linked);
      return { reference, type, bound: filtered.candidates, noCompatible: filtered.noCompatible };
    });
    // The database projects of the scan, read once a run, and only when a name several scripts create asks for them.
    const doubtful = uses.some(({ bound }) => new Set(bound.map((object) => object.sourcePath)).size > 1);
    const bounds   = doubtful ? await sqlScriptBounds(workspaceRoot, fileIndex) : undefined;
    for (const { reference, type, bound, noCompatible } of uses) {
      // A type the scan does not create is kept by no name: it may be the engine's own ({@link SQL_TYPE_VERB}).
      if ((bound.length === 0 ? !isEngineOwn(sqlNameParts(reference.raw), sqlEngine) : noCompatible) && !type) {
        const kind = sqlKeptKind(reference.verb);
        const before = unresolved.get(reference.raw);
        unresolved.set(reference.raw, before === undefined || before === kind ? kind : DATABASE_OBJECT_KIND);
      }
      if (noCompatible) continue;
      const creators = sqlCreators(bound, thisFile, bounds);
      if (creators.several) several.add(reference.raw);
      const [home] = creators.linked.length > 0 ? creators.linked : bound.filter((object) => object.sourcePath === thisFile);
      if (home && !creators.several && (type || reference.verb === "REFERENCES")) homes.set(homeKey(reference.raw, type), { file: home.sourcePath, name: home.name });
      for (const object of creators.linked) {
        const bucket = reference.name.linked ? contract : source;
        const names  = bucket.get(object.sourcePath) ?? new Set<string>();
        names.add(object.name);
        bucket.set(object.sourcePath, names);
      }
    }

    const symbols: PublicSymbolEntry[] = declarations.filter((declaration) => !declaration.inBody).map((declaration) => ({
      name:     declaration.name,
      kind:     declaration.kind,
      location: { line: declaration.line, character: 1 },
      ...(declaration.parts.length > 0 ? { parts: boundParts(declaration.parts, homes, thisFile) } : {})
    }));

    const entries = (bucket: Map<string, Set<string>>, basis?: "contract"): DependencyEntry[] =>
      Array.from(bucket.entries())
        .sort(([left], [right]) => compareText(left, right))
        .map(([file, names]) => ({ specifier: file, resolvedPath: file, symbols: Array.from(names).sort(), kind: "import" as const, ...(basis ? { basis } : {}) }));

    // Oracle's packages and types, which a script names without a verb; what is one of them is no name left open.
    const oracle = await oracleFacts(absolutePath, workspaceRoot, fileIndex);
    if (oracle || unresolved.size > 0 && isForOracle(content)) for (const name of [...unresolved.keys()]) { const parts = sqlNameParts(name).map((part) => part.toLowerCase()); if (isOracleOwn(parts) || oracle && (oracle.names.has(parts.at(-2) ?? "") || oracle.names.has(parts[0]) || parts.length > 1 && oracle.own.has(parts[0]))) unresolved.delete(name); }
    const drawn = new Map([...entries(source), ...(oracle?.dependencies ?? [])].map((entry) => [entry.resolvedPath!, { ...entry, symbols: [...entry.symbols] }]));
    for (const entry of entries(source)) for (const name of entry.symbols) { const known = drawn.get(entry.resolvedPath!)!; if (!known.symbols.some((one) => one.toLowerCase() === name.toLowerCase())) known.symbols = [...known.symbols, name].sort(); }
    if (oracle) symbols.push(...oracle.symbols);
    const named = Array.from(unresolved.keys()).sort().map((specifier): DependencyEntry => ({ specifier, symbols: [], kind: "import", basis: "contract", opening: unresolved.get(specifier)! }));
    const result: SourceAnalysisResult = { symbols, dependencies: [...[...drawn.values()].sort((left, right) => compareText(left.specifier, right.specifier)), ...entries(contract, "contract"), ...named], ...(sqlEngine ? { sqlEngine } : {}) };
    // Each name several other scripts create, said once for the run to count at its end; the generator names the file.
    if (several.size > 0) result.notices = Array.from(several).sort().map((subject) => ({ reason: SQL_SEVERAL_CREATORS, subject }));
    // tSQLt's tests: the schemas this script makes test classes, and those in which it creates a `test…` procedure; the
    // first pass puts the two together across scripts, since a class may be made in another script than its tests.
    const testClasses = tsqltTestClasses(content);
    const testProcedureSchemas = [...new Set(declarations.filter((declaration) => declaration.kind === "procedure" && !declaration.inBody)
      .map((declaration) => sqlObjectName(declaration.name).parts)
      .filter((parts) => parts.length >= 2 && /^test/iu.test(parts[parts.length - 1]))
      .map((parts) => parts[parts.length - 2].toLowerCase()))];
    if (testClasses.length > 0 || testProcedureSchemas.length > 0) {
      result.tests = { ...(testClasses.length > 0 ? { testClasses } : {}), ...(testProcedureSchemas.length > 0 ? { testProcedureSchemas } : {}) };
    }
    return result;
  }
};
