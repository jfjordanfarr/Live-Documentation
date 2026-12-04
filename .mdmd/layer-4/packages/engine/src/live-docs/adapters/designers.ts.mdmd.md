# `packages/engine/src/live-docs/adapters/designers.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/adapters/designers.ts`
- Generated At: 2026-12-04T08:39:16.079Z

## Authored
### Purpose
Reads the designer files of .NET data access, a typed DataSet (`.xsd`), a LINQ to SQL model (`.dbml`) and an Entity Framework model (`.edmx`): what each offers (its tables, entities and queries) and the procedures, functions, tables and views it names outright in the database, bound by the same functions the C#, PowerShell and SQL readers use.

### Notes
- Written on 2026-12-04 by builder `designers`, asked for in [the day's record, turn 1](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1): the owner shows the tool on .NET Framework code where requests reach SQL Server through designer files, and the census of that day found 137 places naming the database in designer files no reader read. [The measurement](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/designer-files/README.md) tells how the forms were read on real files and what an independent review broke.
- Each rule is one sentence a colleague can be told; they are in the module's own comment and in [the openings design](../../../../../../layer-3/openings.mdmd.md).
- The generated code beside a designer file is the C# reader's: a typed DataSet's `.Designer.cs` already reaches its procedures; LINQ to SQL's and Entity Framework's generated code does not reach the designer file, and the measurement says where the trail breaks.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `XmlElement` {#symbol-xmlelement}
- Type: interface
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/designers.ts#L53)

##### `XmlElement` — Summary
One element of an XML file: its local name (its prefix off), its attributes as written, where it stands and what it holds.

#### `xmlElements` {#symbol-xmlelements}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/designers.ts#L108)

##### `xmlElements` — Summary
The elements of an XML text, in document order, each with its parent. An XML comment is written over first
(`withoutXmlComments`), so nothing a comment holds is an element; a CDATA section, a processing instruction and a
declaration are passed over whole. A close tag closes the nearest open element of its name; one that matches none is
passed over.

#### `xmlText` {#symbol-xmltext}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/designers.ts#L171)
- Parameters: `element`: [`XmlElement`](#symbol-xmlelement)

##### `xmlText` — Summary
What an element holds as text, its CDATA sections' text as written and its entities decoded; its child elements' tags, if any, left in.

#### `readTypedDataSet` {#symbol-readtypeddataset}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/designers.ts#L325)

##### `readTypedDataSet` — Summary
What a typed DataSet offers and uses. An `.xsd` that holds no DataSet (an XML schema of a service reference or of a
document) offers and uses nothing. Its tables are the `xs:element`s of the element marked `msdata:IsDataSet`; its
queries, those of the queries component (`DataSource`'s own `Sources`). Each `DbCommand` under the designer's
`DataSource` is a use: `CommandType="StoredProcedure"` names a procedure by its `CommandText`, or a function where
the `DbSource` above it says `DbObjectType="Function"`; any other command's text is SQL.

#### `readLinqToSql` {#symbol-readlinqtosql}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/designers.ts#L367)

##### `readLinqToSql` — Summary
What a LINQ to SQL model offers and uses: each `<Table>`'s entity class (`<Type Name>`) and each `<Function>`'s
method (`Method`, else its name) are offered; each `<Table Name>` names a table or view, each `<Function Name>` a
procedure, or a function where `IsComposable="true"`. Only elements under the model's `<Database>` count.

#### `readEntityModel` {#symbol-readentitymodel}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/designers.ts#L397)

##### `readEntityModel` — Summary
What an Entity Framework model offers and uses. Offered: the conceptual model's entity types and its container's
function imports. Used: what its storage model (`StorageModels`) names, in every version of the format (1.0 of
2007/06, 2.0 of 2008/10, 3.0 of 2009/11) and with or without a prefix on its elements (`ssdl:EntitySet`).

#### `typedDataSetAdapter` {#symbol-typeddatasetadapter}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/designers.ts#L451)
- Returns: [`LanguageAdapter`](./index.ts.mdmd.md#symbol-languageadapter)

##### `typedDataSetAdapter` — Summary
Language adapter for typed DataSets (`.xsd`): its tables and queries as symbols, what its commands name as dependencies.

#### `linqToSqlAdapter` {#symbol-linqtosqladapter}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/designers.ts#L453)
- Returns: [`LanguageAdapter`](./index.ts.mdmd.md#symbol-languageadapter)

##### `linqToSqlAdapter` — Summary
Language adapter for LINQ to SQL models (`.dbml`): its entity classes and methods as symbols, its tables and functions as dependencies.

#### `entityModelAdapter` {#symbol-entitymodeladapter}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/designers.ts#L455)
- Returns: [`LanguageAdapter`](./index.ts.mdmd.md#symbol-languageadapter)

##### `entityModelAdapter` — Summary
Language adapter for Entity Framework models (`.edmx`): its entity types and function imports as symbols, what its storage model names as dependencies.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dotnetXml.withoutXmlComments`](./dotnetXml.ts.mdmd.md#symbol-withoutxmlcomments)
- [`index.LanguageAdapter`](./index.ts.mdmd.md#symbol-languageadapter) (type-only)
- [`core.DependencyEntry`](../core.ts.mdmd.md#symbol-dependencyentry) (type-only)
- [`core.PublicSymbolEntry`](../core.ts.mdmd.md#symbol-publicsymbolentry) (type-only)
- [`core.SourceAnalysisResult`](../core.ts.mdmd.md#symbol-sourceanalysisresult) (type-only)
- [`core.WorkspaceSymbolIndex`](../core.ts.mdmd.md#symbol-workspacesymbolindex) (type-only)
- [`openings.DeclaredSqlObject`](../openings.ts.mdmd.md#symbol-declaredsqlobject) (type-only)
- [`openings.bindSqlName`](../openings.ts.mdmd.md#symbol-bindsqlname)
- [`openings.matchSqlObject`](../openings.ts.mdmd.md#symbol-matchsqlobject)
- [`openings.procedureByName`](../openings.ts.mdmd.md#symbol-procedurebyname)
- [`openings.soleCreator`](../openings.ts.mdmd.md#symbol-solecreator)
- [`openings.sqlNameParts`](../openings.ts.mdmd.md#symbol-sqlnameparts)
- [`openings.sqlObjectName`](../openings.ts.mdmd.md#symbol-sqlobjectname-function)
- [`openings.sqlStringObjects`](../openings.ts.mdmd.md#symbol-sqlstringobjects-function)
- [`openings.sqlWrittenName`](../openings.ts.mdmd.md#symbol-sqlwrittenname)
- [`compareText`](../../tooling/compareText.ts.mdmd.md#symbol-comparetext)
- [`enginePath.path`](../../tooling/enginePath.ts.mdmd.md)
- [`pathUtils.normalizeWorkspacePath`](../../tooling/pathUtils.ts.mdmd.md#symbol-normalizeworkspacepath)
- [`sourceText.readSourceText`](../../tooling/sourceText.ts.mdmd.md#symbol-readsourcetext)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/openings.mdmd.md`](../../../../../../layer-3/openings.mdmd.md)
<!-- LIVE-DOC:END Cited By -->
