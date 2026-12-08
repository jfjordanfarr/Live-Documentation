# `scripts/oracle/sql-compare.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/oracle/sql-compare.ts`
- Entry: command `oracle:sql` of [`package.json`](../../package.json.mdmd.md)
- File Bytes: 39520
- Generated At: 2026-12-08T20:42:25.699Z

## Authored
### Purpose
Grades the SQL reader against ScriptDom: `npm run oracle:sql -- <folder>` reads a folder's `.sql` files with the parser (or a fixture's kept record) and with the SQL adapter, a first pass for the symbols and a second with the index they make, as the generator does, and sets them side by side: the objects each script creates, by kind and name, and whether each found one stands at the CREATE's line; and the dependency lines each file's doc should carry, a link to the file that creates a used object or the name kept as written. It prints figures by kind and by how an object is used, every disagreement with `--detail`, a seeded draw of files with `--sample` and `--seed`, and what the scripts execute as strings.

### Notes
- Since 2026-11-21 a kept record names every `.sql` file it was parsed from with a digest ([`sources.ts`](./sources.ts.mdmd.md)), and a kept record that differs from the folder's present SQL files is refused, naming the files, until it is written again; until then a file added to a fixture was graded by no one.
- Written on 2026-11-19 ([the probe](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/sql-reader/README.md)). What counts as a use, and what is set aside as no object of the folder, is stated once at the head of the file and applies to both sides alike: common table expressions, a statement's own table sources, temporary tables, SQL Server's `sys` and `INFORMATION_SCHEMA` schemas and the `xml` type's five methods. Until 2026-11-21 a one-part name matched an object of that name in any schema, the product's presumption too, so the grading could not fail on it.
- Since 2026-11-21 a used name is bound as T-SQL binds it, by the order Microsoft documents, each sentence quoted at the head of the file with its page: a written schema is itself; a one-part name in a procedure, function, view or trigger is its module's schema's, then `dbo`'s, except in the module's DDL and the strings it executes; everywhere else, and in `database..name`, it is the user's default schema's, which no text gives and is taken as `dbo`, the default a user is created with; a name neither schema holds binds to nothing, however many other schemas hold one. ScriptDom gives the parts of a name and the module that holds it; the documentation gives the binding. A link reached through a linked server is marked as such, as the adapter marks it a contract. An independent review had found the reader linking one name to every schema's object and reading `SisterDb..Orders` as a linked server's; on tSQLt, DNN and DNN's provider scripts the binding moved no figure, and `fixtures/sql-schemas` holds the cases ([the account](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/readers-gathering/sql-findings.md)).
- Ways of naming an object the reader does not claim (a drop, a grant, a type, SELECT INTO and the rest) are counted, with how many of them name an object the folder creates, and not graded, so that a reader of the figures sees what the map does not draw.
- Files the parser refuses are listed and left out of both sides' index; objects created only in such a file are therefore unresolved on both sides.
- Since the evening of 2026-11-19 it reads, through `readFacts`, every executed string written out in full that the parser reads: its creates are the script's objects when it runs in the script and not on a linked server, its uses are the script's (on the linked server, `server..schema.name`, when it runs on one), and an object the script creates and later alters stands at its last ALTER; an ALTER of a procedure, function, view or trigger is graded as a use ([the probe](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/sql-reader/README.md)).
- The sample is a Fisher–Yates shuffle of the sorted list of graded files by a mulberry32 generator from the seed. The cold run's own draw of 2026-11-19 was not kept, so seed 1119 here is a draw of its own, not the cold run's twenty files.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Grades the SQL reader against Microsoft's T-SQL parser.

ScriptDom (through `sql-scriptdom.cs`) reads every `.sql` file of a folder,
or a fixture's kept record is read; the SQL adapter reads the same files
the way the generator has it read them, a first pass for the symbols and a
second with the symbol index those make. The two are then set side by side:

  objects     what each file creates in the script itself, by kind and name,
              against the adapter's symbols; and of those found, whether the
              line is the CREATE's;
  references  what each file uses, as the dependency lines a Live Doc
              carries: a link to each file that creates a used object, with
              the object's name, or the name kept as written when nothing in
              the folder creates it, against the adapter's dependencies.

What the grading counts as a use, and what it sets aside, is stated here
and nowhere else, and is the same for both sides:

  - a use is an object executed, read from, inserted into, updated, deleted
    from, merged into, truncated, altered as a table, altered as a
    procedure, function, view or trigger, called as a function, read as a
    table-valued function, referenced by a foreign key, a sequence whose
    next value is taken (`NEXT VALUE FOR`), or a type a parameter, a
    variable or a column is declared with;
  - a type lives apart from the other objects, as SQL Server keeps types
    (`sys.types`) apart from tables, views, procedures, functions and
    sequences (`sys.objects`): a type's use binds to a type, any other use
    to any other object. A type's use that binds to no type of the folder
    makes no line and keeps no name, and is set aside: SQL Server's own
    types (`sysname`, `hierarchyid`, `geography`) and another engine's
    (Oracle's `VARCHAR2`, in a table the parser reads) are written as any
    other, and a reader of text cannot tell them from one the folder lacks;
  - a string the script executes (`EXEC('…')`, `sp_executesql N'…'`,
    `OPENQUERY(server, '…')`) is read when every part of it is written out,
    as the parser reads it: what it creates is the script's when the string
    runs in the script itself, not in a module's body, and not on a linked
    server; what it uses is the script's use, on the linked server when it
    runs on one (`server..schema.name`). A string with a computed part is
    counted and not read;
  - an object the script creates and later alters (the "stub, then ALTER"
    idiom of an idempotent script) stands at its last ALTER, where its
    body is; an ALTER of what the script does not create is a use;
  - a name the statement itself defines is no object: a common table
    expression, a name standing for a table source of the statement's own
    FROM, a temporary table (`#name`);
  - SQL Server's own objects are no object of the folder: a name in the
    `sys` or `INFORMATION_SCHEMA` schema, and a call of one of the `xml`
    type's methods (`value`, `query`, `exist`, `nodes`, `modify`) on a
    column, as a call or as a table-valued function, which the parser itself
    cannot tell from a function of that name;
  - a used name is bound as T-SQL binds it, by the order Microsoft documents,
    the parser giving where the name stands and the documentation what it
    binds to (ScriptDom parses a name into its parts and says which module
    holds it, and binds nothing):
      * a name that writes its schema is that schema's object;
      * a one-part name in a batch binds by the user's default schema, then
        `dbo`: "When database objects are referenced by using a one-part
        name, SQL Server first looks in the user's default schema. If the
        object is not found there, SQL Server looks next in the dbo schema.
        If the object is not in the dbo schema, an error is returned."
        (Microsoft Learn, "Ownership and user-schema separation in SQL
        Server", the dbo schema);
      * a one-part name inside a procedure, function, view or trigger binds
        by that module's schema instead of the user's: "If the nonqualified
        procedure name appears inside the body of another procedure
        definition, the schema that contains this other procedure is
        searched next", after `sys` and before `dbo` (Microsoft Learn,
        "Execute a stored procedure", user-defined stored procedures); and,
        for every object a module names, "Active default schema is schema of
        the SQL module if entity referenced by a statement (except DDL,
        dynamic SQL, a.k.a. EXECUTE statements, or intrinsic such as
        object_id()) inside a procedure, function or view. Otherwise, active
        default schema is current user's default schema." (Microsoft's SQL
        Server programmability team, "Name resolution, default schema,
        implicit schema Part I", 2006, archived on Microsoft Learn). So a
        one-part name a module's DDL names (TRUNCATE TABLE, ALTER TABLE, a
        foreign key: "Data Definition Language (DDL) statements", Microsoft
        Learn, "Transact-SQL statements"), or a string the module executes
        names, binds by the user's default schema. A DML trigger takes the
        schema of its table when its own name writes none: "DML triggers are
        scoped to the schema of the table or view on which they're created"
        (Microsoft Learn, "CREATE TRIGGER", schema_name). A one-part name
        that neither schema holds binds to nothing, however many other
        schemas hold one;
      * `database..name` omits only the schema, whose default is a user's in
        that database, never the module's: "For object references outside
        SQL modules, or DDL, dynamic SQL inside SQL modules, current user's
        default schema in the specified database is used. Otherwise, the
        module schema owner's default schema in the specified database is
        used." ("Part III" of the same series); and "SQL
        Server first looks for DBZ.UserB.TableY. If there is no table with
        this name, SQL Server then looks for a table DBZ.dbo.TableY."
        (SQL Server 2008 Books Online, "Object Visibility and Qualification
        Rules"). It is read as the three-part `database.<default>.name`,
        and a three-part name, like a two-part one, is matched by its
        schema and name to the folder's objects, the database not being
        one the text ties to a folder;
      * the user's default schema is no fact of the text. The grading takes
        `dbo`, which "By default, users created with the CREATE USER
        Transact-SQL command have dbo as their default schema" (the
        ownership page again) makes the default, so a one-part name outside
        a module binds to `dbo` alone; and an object created without a
        written schema, in its creator's default schema, is `dbo`'s, bound
        by a one-part name at `dbo` and by `dbo.name` alike;
      * a name on a linked server is matched by schema and name, and by
        nothing when it omits the schema, which the linked login's default
        on the remote server decides; its link is marked as reached through
        the linked server, as the adapter marks it a contract;
  - a name a file uses that binds to what it creates itself, at either
    scope, makes no line, as the adapter writes none, though other files
    create it too: a script uses what it creates;
  - a name a file uses that binds to what two or more other files create,
    and to nothing it creates itself, makes no line and is set aside as
    "created by several other files": nothing in a script's text says which
    database it runs on, so which of them it uses is no fact of the text
    (read by hand on 2026-12-04, AI-Agent-Workspace/AgentSessionHistory/
    2026/12/2026-12-04/Probes/sql-own-creations/README.md). The reader
    draws one of them where a SQL Server database project (`.sqlproj`)
    says which: the grading reads no project (the reader is given no file
    index here), so that choice is graded by the hand readings of
    2026-12-04/Probes/sql-database-bounds, not here;
  - the other ways a statement names an object (a drop, a grant, a
    synonym's target, a trigger's or an index's table, SELECT … INTO) are
    counted and not graded: the reader does not claim them.

Files the parser cannot read are listed and not graded; objects they create
are in neither side's index. It prints figures and lists and exits 0: the
list is the measurement.

Usage:
  npm run oracle:sql -- <folder> [--only <prefix>] [--sample <n> --seed <s>] [--json]
  npm run oracle:sql -- <fixture> --write [--only <prefix>]   keep the record as expected/sql-scriptdom.json
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `GRADED_HOWS` {#symbol-graded_hows}
- Type: const
- Source: [source](../../../../scripts/oracle/sql-compare.ts#L163)
- Returns: `ReadonlySet`

##### `GRADED_HOWS` — Summary
The ways of naming an object the grading counts as a use.

#### `readFacts` {#symbol-readfacts}
- Type: function
- Source: [source](../../../../scripts/oracle/sql-compare.ts#L176)
- Returns: `ReadFacts`

##### `readFacts` — Summary
The parser's facts of a file, and of every string it executes that is written out in full and parsed, nested strings included.

#### `writtenPart` {#symbol-writtenpart}
- Type: function
- Source: [source](../../../../scripts/oracle/sql-compare.ts#L213)

##### `writtenPart` — Summary
One name part as the product writes it in a symbol or a kept name: bare, or
in brackets when it holds what would split it or misread it (a dot, a
bracket, a double quote, a space at either end). Written here from the
product's documented form, not imported from it.

#### `writtenName` {#symbol-writtenname}
- Type: function
- Source: [source](../../../../scripts/oracle/sql-compare.ts#L218)
- Parameters: `name`: [`ScriptDomName`](./sql-scriptdom.ts.mdmd.md#symbol-scriptdomname)

##### `writtenName` — Summary
A parser's name in the product's written form: the parts written, from the first one present, a missing inner part empty.

#### `partsOfWritten` {#symbol-partsofwritten}
- Type: function
- Source: [source](../../../../scripts/oracle/sql-compare.ts#L225)

##### `partsOfWritten` — Summary
Reads a name the product wrote back into its parts: dots outside brackets split it, brackets come off and `]]` is `]`.

#### `isSqlServerOwn` {#symbol-issqlserverown}
- Type: function
- Source: [source](../../../../scripts/oracle/sql-compare.ts#L278)

##### `isSqlServerOwn` — Summary
Whether a used name is SQL Server's own: a system schema, or an `xml` method on a column.

#### `searchedSchemas` {#symbol-searchedschemas}
- Type: function
- Source: [source](../../../../scripts/oracle/sql-compare.ts#L302)

##### `searchedSchemas` — Summary
The schemas, in the order T-SQL searches them, in which a used name may bind, each case folded; a schema not written
is the default one. None when the name is on a linked server and omits its schema.

#### `bindName` {#symbol-bindname}
- Type: function
- Source: [source](../../../../scripts/oracle/sql-compare.ts#L315)
- Returns: `Created`[]
- Parameters: `created`: `Created`[]

##### `bindName` — Summary
The objects a used name binds to: those of its name in the first schema searched that holds one. An object created
without a written schema is in its creator's default schema, taken as `dbo`.

#### `SqlReport` {#symbol-sqlreport}
- Type: interface
- Source: [source](../../../../scripts/oracle/sql-compare.ts#L457)

##### `SqlReport` — Summary
What the comparison found.

#### `drawSample` {#symbol-drawsample}
- Type: function
- Source: [source](../../../../scripts/oracle/sql-compare.ts#L505)

##### `drawSample` — Summary
Draws `count` of the files, in a Fisher–Yates shuffle of their sorted list by the seed, returned sorted.

#### `compareSql` {#symbol-comparesql}
- Type: function
- Source: [source](../../../../scripts/oracle/sql-compare.ts#L523)
- Parameters: `record`: [`ScriptDomRecord`](./sql-scriptdom.ts.mdmd.md#symbol-scriptdomrecord)

##### `compareSql` — Summary
Sets the adapter's reading of the graded files beside the parser's record.

#### `sqlSources` {#symbol-sqlsources}
- Type: function
- Source: [source](../../../../scripts/oracle/sql-compare.ts#L687)

##### `sqlSources` — Summary
The files of a folder ScriptDom reads: every `.sql` file, but a fixture's build outputs and its own records.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs`
- `node:path` - `path`
- `node:process` - `process`
- [`sql.sqlAdapter`](../../packages/engine/src/live-docs/adapters/sql.ts.mdmd.md#symbol-sqladapter)
- [`core.DependencyEntry`](../../packages/engine/src/live-docs/core.ts.mdmd.md#symbol-dependencyentry) (type-only)
- [`core.PublicSymbolEntry`](../../packages/engine/src/live-docs/core.ts.mdmd.md#symbol-publicsymbolentry) (type-only)
- [`coreTypes.WorkspaceSymbolIndex`](../../packages/engine/src/live-docs/coreTypes.ts.mdmd.md#symbol-workspacesymbolindex) (type-only)
- [`nodeHost.registerNodeDiskFallback`](../../packages/engine/src/tooling/nodeHost.ts.mdmd.md#symbol-registernodediskfallback)
- [`fixture.listFixtureFiles`](./fixture.ts.mdmd.md#symbol-listfixturefiles)
- [`sources.sourceDigests`](./sources.ts.mdmd.md#symbol-sourcedigests)
- [`sources.sourcesDiffer`](./sources.ts.mdmd.md#symbol-sourcesdiffer)
- [`sql-scriptdom.ScriptDomCreate`](./sql-scriptdom.ts.mdmd.md#symbol-scriptdomcreate) (type-only)
- [`sql-scriptdom.ScriptDomDynamic`](./sql-scriptdom.ts.mdmd.md#symbol-scriptdomdynamic) (type-only)
- [`sql-scriptdom.ScriptDomHow`](./sql-scriptdom.ts.mdmd.md#symbol-scriptdomhow) (type-only)
- [`sql-scriptdom.ScriptDomModule`](./sql-scriptdom.ts.mdmd.md#symbol-scriptdommodule) (type-only)
- [`sql-scriptdom.ScriptDomName`](./sql-scriptdom.ts.mdmd.md#symbol-scriptdomname) (type-only)
- [`sql-scriptdom.ScriptDomRecord`](./sql-scriptdom.ts.mdmd.md#symbol-scriptdomrecord) (type-only)
- [`sql-scriptdom.ScriptDomReference`](./sql-scriptdom.ts.mdmd.md#symbol-scriptdomreference) (type-only)
- [`sql-scriptdom.parseSqlFiles`](./sql-scriptdom.ts.mdmd.md#symbol-parsesqlfiles)
- [`sql-scriptdom.readScriptDomRecord`](./sql-scriptdom.ts.mdmd.md#symbol-readscriptdomrecord)
- [`sql-scriptdom.writeScriptDomRecord`](./sql-scriptdom.ts.mdmd.md#symbol-writescriptdomrecord)
<!-- LIVE-DOC:END Dependencies -->
