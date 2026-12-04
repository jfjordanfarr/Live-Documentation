/**
 * The designer files of .NET data access: a typed DataSet (`.xsd`), a LINQ to SQL model (`.dbml`) and an Entity
 * Framework model (`.edmx`). Each is the file a Visual Studio designer writes to say what it maps in the database, and
 * the code generated from it (`.Designer.cs`, `.designer.cs`, the model's templates) is read by the C# reader.
 *
 * What each file offers is what its designer shows: a typed DataSet's tables (`data-table`) and the queries of its
 * queries component (`query`); a LINQ to SQL model's entity classes (`entity`) and the methods that call the database
 * (`query`); an Entity Framework model's conceptual entity types (`entity`) and function imports (`query`). None of
 * them is an object of the database: the file names those, it does not create them.
 *
 * What each file uses in the database, the readers' rule for designer files, a sentence for each kind:
 * - a typed DataSet is joined to what each of its commands names: a command for a stored procedure by the procedure's
 *   name (a function's, where it is the select of a source that says its object is a function), a command for a table
 *   by the table's name, a command of SQL text by the names its SQL holds;
 * - a LINQ to SQL model is joined to the table or view each `<Table Name>` names, and to the procedure each `<Function
 *   Name>` names (the function, where it is composable);
 * - an Entity Framework model is joined to each table, view, procedure and function its storage model names: an entity
 *   set by its table (`Table`, else `Name`) in its schema (`Schema`, else its container's name, as Entity Framework
 *   reads it), or by the names its defining query holds; a function by its name in the database (`StoreFunctionName`,
 *   else `Name`) in its schema (`Schema`, else its storage model's namespace), or by the names its command text holds;
 *   a built-in function is the engine's own.
 *
 * An attribute written empty is read as not written, and a boolean as `xs:boolean` reads it (`true` or `1`), as
 * Entity Framework and the designers do; these were found by an independent review the same day.
 *
 * A name is bound as the other readers bind it (`openings.ts`): a procedure by `procedureByName`, which the C# and
 * PowerShell readers share; a table, view or function by `bindSqlName` over the objects of that kind; SQL text by
 * `sqlStringObjects`. A name nothing in the scan creates is kept as written, a contract by name, as the SQL reader and a
 * C# `[Table]` attribute keep one: the designer says outright that it is an object of the database, so a map of several
 * scans can match it. An in-memory table of a DataSet, a mapping's own names, the conceptual model and anything an XML
 * comment holds draw nothing. The file is read as text, never built or run.
 *
 * Measured on real designer files before it was written (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/
 * Probes/designer-files/README.md; the day's record, AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/
 * 2026-12-04.1.record.md#turn-1).
 *
 * @module
 */
import { compareText } from "../../tooling/compareText";
import path from "../../tooling/enginePath";
import { normalizeWorkspacePath } from "../../tooling/pathUtils";
import { readSourceText } from "../../tooling/sourceText";
import type { DependencyEntry, PublicSymbolEntry, SourceAnalysisResult, WorkspaceSymbolIndex } from "../core";
import type { SourceNotice } from "../coreTypes";
import { bindSqlName, DATABASE_OBJECT_KIND, matchSqlObject, procedureByName, soleCreator, sqlNameParts, sqlObjectName, sqlSeveralNotice, sqlStringObjects, sqlWrittenName, type DeclaredSqlObject } from "../openings";
import { xmlAncestor, xmlChild, xmlElements, xmlRoot, xmlText, type XmlElement } from "./dotnetXml";
import type { LanguageAdapter } from "./index";

// ---------------------------------------------------------------------------
// The elements of an XML file, read by the .NET readers' one walker (`dotnetXml.ts`)
// ---------------------------------------------------------------------------

/** True when the element stands under an element of that name, at any depth. */
function under(element: XmlElement, name: string): boolean {
  return xmlAncestor(element, name) !== undefined;
}

/** The element's attribute of that name, as written, its prefix included (`msdata:IsDataSet`); an empty value is none, as Entity Framework and the designers read one. */
function attribute(element: XmlElement, name: string): string | undefined {
  const value = element.attributes.get(name);
  return value === "" ? undefined : value;
}

/** An `xs:boolean` attribute: `true` or `1` is true, `false` or `0` false, anything else, or none, undefined. */
function flag(element: XmlElement, name: string): boolean | undefined {
  const value = element.attributes.get(name)?.trim();
  return value === "true" || value === "1" ? true : value === "false" || value === "0" ? false : undefined;
}

// ---------------------------------------------------------------------------
// What a designer file names in the database, and how each name is bound
// ---------------------------------------------------------------------------

/** One name a designer file uses in the database: an object's name and the kinds it may be, or SQL text. */
type DatabaseUse =
  | { object: string[]; kinds: "procedure" | "sql-function" | "table-or-view" }
  | { sql: string };

/** A name's parts written as one name for {@link procedureByName}: each part in brackets, so that a space or a dot in it is no end. */
function bracketed(parts: string[]): string | undefined {
  return parts.some((part) => part.includes("]")) ? undefined : parts.map((part) => `[${part}]`).join(".");
}

/**
 * A name's schema and object in the database it is run against, as T-SQL reads the parts written: a database's name
 * dropped (`billi.dbo.usp_X` is `dbo.usp_X`), `database..name` in `dbo`. Undefined for an empty name and for a linked
 * server's four parts.
 */
function localParts(parts: string[]): string[] | undefined {
  if (parts.length === 0 || parts.length > 3 || parts[parts.length - 1] === "") return undefined;
  if (parts.length === 3) return parts[1] === "" ? ["dbo", parts[2]] : parts.slice(1);
  return parts.length === 2 && parts[0] === "" ? [parts[1]] : parts;
}

const TABLE_OR_VIEW: ReadonlySet<string> = new Set(["table", "view"]);

/** The namespace of a DataSet's own attributes, `msdata:IsDataSet` among them. */
const MSDATA = "urn:schemas-microsoft-com:xml-msdata";

/** The declared objects a use binds to, and the names as written of those nothing in the scan creates. */
/** The kind a kept name says it names (`KEPT_NAME_KINDS`): a procedure or a function where the file says so, else any of a database's objects (a table or a view). */
function keptKindOf(kinds: "procedure" | "sql-function" | "table-or-view"): string {
  return kinds === "table-or-view" ? DATABASE_OBJECT_KIND : kinds;
}

function bindUses(uses: DatabaseUse[], index: WorkspaceSymbolIndex | undefined): { declared: DeclaredSqlObject[]; unresolved: Array<{ name: string; kind: string }>; several: string[] } {
  const declared: DeclaredSqlObject[] = [];
  /** Each name kept as written, with the kind the file says it names: a procedure or a function where it says so, else any of a database's objects. */
  const unresolved: Array<{ name: string; kind: string }> = [];
  const several: string[] = [];
  for (const use of uses) {
    if ("sql" in use) {
      const named = sqlStringObjects([use.sql], index);
      declared.push(...(named?.declared ?? []));
      unresolved.push(...(named?.unresolved ?? []).map((name) => ({ name, kind: named?.kinds.get(name) ?? DATABASE_OBJECT_KIND })));
      several.push(...(named?.several ?? []));
      continue;
    }
    const written = sqlWrittenName(use.object);
    const parts = localParts(use.object);
    if (!parts) {
      // An empty name is none; a linked server's object is another server's, kept by its name, never bound here.
      if (use.object[use.object.length - 1] !== "") unresolved.push({ name: written, kind: keptKindOf(use.kinds) });
      continue;
    }
    // Each name joined to the one script that creates it, as every reader joins a SQL name (`soleCreator` in
    // `openings.ts`); a name two or more scripts create is joined to none, and is no name kept as outside the scan.
    let bound: DeclaredSqlObject[];
    let created: boolean;
    if (use.kinds === "procedure") {
      const name = bracketed(parts);
      bound = name ? procedureByName(name, index) : [];
      // Created when the name binds to a procedure the scan holds, however many scripts create it.
      created = bound.length > 0 || (name !== undefined && index !== undefined
        && bindSqlName({ name: sqlObjectName(name) }, matchSqlObject(sqlObjectName(name), index).filter((object) => object.location.kind === "procedure")).length > 0);
    } else {
      const name = sqlObjectName(sqlWrittenName(parts));
      const kinds = use.kinds === "sql-function" ? new Set(["sql-function"]) : TABLE_OR_VIEW;
      const all = bindSqlName({ name }, index ? matchSqlObject(name, index).filter((object) => kinds.has(object.location.kind)) : []);
      bound = soleCreator(all).linked;
      created = all.length > 0;
    }
    if (!created) unresolved.push({ name: written, kind: keptKindOf(use.kinds) });
    else if (bound.length === 0) several.push(written);
    else declared.push(...bound);
  }
  return { declared, unresolved, several };
}

/** A designer file's dependencies: a line to each file that creates an object it names, and each name nothing creates, all observed from a contract. */
function databaseDependencies(uses: DatabaseUse[], thisFile: string, index: WorkspaceSymbolIndex | undefined): { dependencies: DependencyEntry[]; notices: SourceNotice[] } {
  const { declared, unresolved, several } = bindUses(uses, index);
  const byFile = new Map<string, Set<string>>();
  for (const object of declared) {
    if (object.location.sourcePath === thisFile) continue;
    const names = byFile.get(object.location.sourcePath) ?? new Set<string>();
    names.add(object.name);
    byFile.set(object.location.sourcePath, names);
  }
  const lines: DependencyEntry[] = Array.from(byFile.entries())
    .sort(([left], [right]) => compareText(left, right))
    .map(([file, names]) => ({ specifier: file, resolvedPath: file, symbols: Array.from(names).sort(), kind: "import" as const, basis: "contract" as const }));
  const kept = new Map<string, string>();
  for (const { name, kind } of unresolved) kept.set(name, kept.has(name) && kept.get(name) !== kind ? DATABASE_OBJECT_KIND : kind);
  for (const name of Array.from(kept.keys()).sort(compareText)) lines.push({ specifier: name, symbols: [], kind: "import", basis: "contract", opening: kept.get(name)! });
  // A name two or more scripts create is joined to none, and said, as the SQL reader says it.
  return { dependencies: lines, notices: Array.from(new Set(several)).sort(compareText).map(sqlSeveralNotice) };
}

/** The symbols a designer file offers, one per kind and name, in the order of their lines. */
function offered(entries: Array<{ name: string | undefined; kind: string; line: number }>): PublicSymbolEntry[] {
  const seen = new Set<string>();
  const symbols: PublicSymbolEntry[] = [];
  for (const entry of entries) {
    if (!entry.name || seen.has(`${entry.kind}:${entry.name}`)) continue;
    seen.add(`${entry.kind}:${entry.name}`);
    symbols.push({ name: entry.name, kind: entry.kind, location: { line: entry.line, character: 1 } });
  }
  return symbols.sort((left, right) => left.location!.line - right.location!.line || compareText(left.name, right.name));
}

/**
 * What a designer file offers and uses, as its reader reads it; `unsupported` where the file is none of the designer's:
 * an `.xsd` that holds no DataSet, a `.dbml` whose root is no `<Database>`, an `.edmx` whose root is no `<Edmx>`. Such a
 * file's archetype is then `unsupported`, as a kind no reader handles is (`resolveArchetype`): until 2026-12-04 a plain
 * XML schema, read for a DataSet and holding none, was called read and drawn as working code that offers nothing.
 */
export interface DesignerReading {
  symbols: Array<{ name: string | undefined; kind: string; line: number }>;
  uses: DatabaseUse[];
  unsupported?: true;
}

/** The reading of a file that is none of the designer's files. */
const NOT_A_DESIGNER_FILE: DesignerReading = { symbols: [], uses: [], unsupported: true };

// ---------------------------------------------------------------------------
// Typed DataSet (.xsd)
// ---------------------------------------------------------------------------

/**
 * What a typed DataSet offers and uses. An `.xsd` that holds no DataSet (an XML schema of a service reference or of a
 * document) is none of this reader's files ({@link DesignerReading}). Its tables are the `xs:element`s of the element marked `msdata:IsDataSet`; its
 * queries, those of the queries component (`DataSource`'s own `Sources`). Each `DbCommand` under the designer's
 * `DataSource` is a use: `CommandType="StoredProcedure"` names a procedure by its `CommandText`, or a function where
 * the `DbSource` above it says `DbObjectType="Function"`; any other command's text is SQL.
 */
export function readTypedDataSet(source: string): DesignerReading {
  const { elements, text } = xmlElements(source);
  // `msdata` is whatever prefix the file binds to the DataSet's namespace, as .NET reads it.
  const prefixes = new Set(elements.flatMap((element) => [...element.attributes].filter(([name, value]) => name.startsWith("xmlns:") && value === MSDATA).map(([name]) => name.slice(6))));
  const dataSet = elements.find((element) => element.name === "element" && [...prefixes].some((prefix) => flag(element, `${prefix}:IsDataSet`) === true));
  if (!dataSet) return NOT_A_DESIGNER_FILE;
  const symbols: Array<{ name: string | undefined; kind: string; line: number }> = [];
  const uses: DatabaseUse[] = [];
  for (const element of elements) {
    if (element.name === "element" && element.parent?.name === "choice" && element.parent.parent?.name === "complexType" && element.parent.parent.parent === dataSet) {
      symbols.push({ name: attribute(element, "name"), kind: "data-table", line: element.line });
    } else if (element.name === "DbSource" && element.parent?.name === "Sources" && element.parent.parent?.name === "DataSource") {
      symbols.push({ name: attribute(element, "Name"), kind: "query", line: element.line });
    } else if (element.name === "DbCommand" && under(element, "DataSource")) {
      const commandText = xmlChild(element, "CommandText");
      const value = commandText ? xmlText(text, commandText).trim() : "";
      if (value === "") continue;
      const commandType = attribute(element, "CommandType");
      if (commandType === "StoredProcedure") {
        // A source's object type is the object its select reads; its insert, update and delete commands are their own.
        const owner = element.parent?.name === "SelectCommand" ? xmlAncestor(element, "DbSource") : undefined;
        const kinds = owner && attribute(owner, "DbObjectType") === "Function" ? "sql-function" : "procedure";
        uses.push({ object: sqlNameParts(value), kinds });
      } else if (commandType === "TableDirect") {
        uses.push({ object: sqlNameParts(value), kinds: "table-or-view" });
      } else {
        uses.push({ sql: value });
      }
    }
  }
  return { symbols, uses };
}

// ---------------------------------------------------------------------------
// LINQ to SQL (.dbml)
// ---------------------------------------------------------------------------

/**
 * What a LINQ to SQL model offers and uses: each `<Table>`'s entity class (`<Type Name>`) and each `<Function>`'s
 * method (`Method`, else its name) are offered; each `<Table Name>` names a table or view, each `<Function Name>` a
 * procedure, or a function where `IsComposable="true"`. Only elements under the model's `<Database>` count.
 */
export function readLinqToSql(source: string): DesignerReading {
  const { elements } = xmlElements(source);
  if (xmlRoot(elements)?.name !== "Database") return NOT_A_DESIGNER_FILE;
  const symbols: Array<{ name: string | undefined; kind: string; line: number }> = [];
  const uses: DatabaseUse[] = [];
  for (const element of elements) {
    if (element.parent?.name !== "Database") {
      if (element.name === "Type" && element.parent?.name === "Table" && element.parent.parent?.name === "Database") symbols.push({ name: attribute(element, "Name"), kind: "entity", line: element.line });
      continue;
    }
    const name = attribute(element, "Name");
    if (!name) continue;
    if (element.name === "Table") {
      uses.push({ object: sqlNameParts(name), kinds: "table-or-view" });
    } else if (element.name === "Function") {
      symbols.push({ name: attribute(element, "Method") ?? name, kind: "query", line: element.line });
      uses.push({ object: sqlNameParts(name), kinds: flag(element, "IsComposable") === true ? "sql-function" : "procedure" });
    }
  }
  return { symbols, uses };
}

// ---------------------------------------------------------------------------
// Entity Framework (.edmx)
// ---------------------------------------------------------------------------

/**
 * What an Entity Framework model offers and uses. Offered: the conceptual model's entity types and its container's
 * function imports. Used: what its storage model (`StorageModels`) names, in every version of the format (1.0 of
 * 2007/06, 2.0 of 2008/10, 3.0 of 2009/11) and with or without a prefix on its elements (`ssdl:EntitySet`).
 */
export function readEntityModel(source: string): DesignerReading {
  const { elements, text } = xmlElements(source);
  if (xmlRoot(elements)?.name !== "Edmx") return NOT_A_DESIGNER_FILE;
  const symbols: Array<{ name: string | undefined; kind: string; line: number }> = [];
  const uses: DatabaseUse[] = [];
  for (const element of elements) {
    if (under(element, "ConceptualModels")) {
      if (element.name === "EntityType" && element.parent?.name === "Schema") symbols.push({ name: attribute(element, "Name"), kind: "entity", line: element.line });
      else if (element.name === "FunctionImport" && element.parent?.name === "EntityContainer") symbols.push({ name: attribute(element, "Name"), kind: "query", line: element.line });
      continue;
    }
    if (!under(element, "StorageModels") || element.parent?.name === undefined) continue;
    if (element.name === "EntitySet" && element.parent.name === "EntityContainer") {
      const definingQuery = xmlChild(element, "DefiningQuery");
      if (definingQuery) {
        uses.push({ sql: xmlText(text, definingQuery) });
        continue;
      }
      const table = attribute(element, "Table") ?? attribute(element, "Name");
      const schema = attribute(element, "Schema") ?? attribute(element.parent, "Name");
      if (table) uses.push({ object: schema ? [schema, table] : [table], kinds: "table-or-view" });
    } else if (element.name === "Function" && element.parent.name === "Schema") {
      if (flag(element, "BuiltIn") === true) continue;
      const commandText = xmlChild(element, "CommandText");
      if (commandText) {
        uses.push({ sql: xmlText(text, commandText) });
        continue;
      }
      const name = attribute(element, "StoreFunctionName") ?? attribute(element, "Name");
      // A function that writes no schema is called in its storage model's namespace (Entity Framework's SQL generation).
      const schema = attribute(element, "Schema") ?? attribute(element.parent, "Namespace");
      if (name) uses.push({ object: schema ? [schema, name] : [name], kinds: flag(element, "IsComposable") === false ? "procedure" : "sql-function" });
    }
  }
  return { symbols, uses };
}

// ---------------------------------------------------------------------------
// The adapters
// ---------------------------------------------------------------------------

/** An adapter for one kind of designer file, by its extension and the reading of its text. */
function designerAdapter(id: string, extension: string, read: (source: string) => DesignerReading): LanguageAdapter {
  return {
    id,
    extensions: [extension],
    async analyze({ absolutePath, workspaceRoot, fileIndex, symbolIndex }): Promise<SourceAnalysisResult | null> {
      const reading = read(await readSourceText(absolutePath, fileIndex));
      if (reading.unsupported) return { symbols: [], dependencies: [], unsupported: true };
      const thisFile = normalizeWorkspacePath(path.relative(workspaceRoot, absolutePath));
      const { dependencies, notices } = databaseDependencies(reading.uses, thisFile, symbolIndex);
      return { symbols: offered(reading.symbols), dependencies, ...(notices.length > 0 ? { notices } : {}) };
    }
  };
}

/** Language adapter for typed DataSets (`.xsd`): its tables and queries as symbols, what its commands name as dependencies. */
export const typedDataSetAdapter: LanguageAdapter = designerAdapter("typed-dataset", ".xsd", readTypedDataSet);
/** Language adapter for LINQ to SQL models (`.dbml`): its entity classes and methods as symbols, its tables and functions as dependencies. */
export const linqToSqlAdapter: LanguageAdapter = designerAdapter("linq-to-sql", ".dbml", readLinqToSql);
/** Language adapter for Entity Framework models (`.edmx`): its entity types and function imports as symbols, what its storage model names as dependencies. */
export const entityModelAdapter: LanguageAdapter = designerAdapter("entity-model", ".edmx", readEntityModel);
