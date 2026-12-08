# `packages/engine/src/live-docs/openings.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/openings.ts`
- File Bytes: 86572
- Generated At: 2026-12-08T20:42:22.319Z

## Authored
### Purpose
The vocabulary of what a file serves across a process boundary, and how a call finds the file that serves it. A route, an address, a SOAP service contract, a procedure, a table, a view, a SQL function, a SQL type or a sequence is a public symbol of the file that declares it, and its kind says which. This module names those kinds, normalises a route template to its segments and a served route to its symbol name, matches a call to the served routes segment by segment, tells a file's home by the nearest manifest above it and chooses between the servers at home and away, and reads what a SQL script declares and names from its tokens. The edge that results carries the basis it was observed with, `contract` or `configuration`, never `source`.

### Notes
- Written on 2026-09-28 as the first of the five growths the vision's step 3 lists ([Turn 34](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/09/Summarized/2026-09-27.1.SUMMARIZED.md#turn-34)), measured on the estate program: the hand-verified edges found went from 8 to 17 of 20 that day, the compiler's 37 unchanged. The design, the matching rules and what is not covered are in [Openings](../../../../../layer-3/openings.mdmd.md); the formats and prior art it was built from are in [the survey](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/09/2026-09-28/Research/system-scale-facts.md).
- Three places share these kinds: `board.ts` takes them as the door kinds a person may promise, `boardGraph.ts` reads them as the doors a thing serves, and the Explorer draws them. Since 2026-10-08 the kinds a manifest's doc publishes live here too (`PROJECT_KINDS`, `PACKAGE_KIND`, `MANIFEST_KINDS`), one vocabulary for the project and package adapters and the board's join, where three copies had been. A SQL function's kind is `sql-function`, not `function`, so that a database function is never read as a function of a source language; the first cut had it wrong and was corrected the same day ([Turn 45](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/09/Summarized/2026-09-27.1.SUMMARIZED.md#turn-45)).
- Home and away is a presumption: a browser script calls its own site, so a server at home wins; a C# client calls other systems, so one away wins; when only one side serves the route it is taken, and several servers on the chosen side are all kept, since the files cannot say which answers. It decides the estate's one ambiguity, `api/payments` served by both the portal and the gateway. Confirming the host from configuration instead is a gap the design doc names.
- The caches are `WeakMap`s keyed on the symbol index and on the file index, so an index is scanned once per generation run and nothing outlives it; `homeOf` takes its file index as an object for that reason.
- The SQL reader reads tokens: a comment is dropped (T-SQL's block comments nest, and are read so), a string is one token, and a name quoted in brackets (`]]` standing for `]`) or double quotes is one token whose value is the name itself, whatever it holds. Each token carries the lines it spans in the file as it stands, so a declaration's line is its CREATE's. A `GO` alone on its line (T-SQL) or a `/` alone on its line (Oracle) ends a batch. A procedure, function or trigger must be the only statement of its T-SQL batch, so its body runs to the batch's end: a table created after one in the same batch is marked `inBody`, made when the module runs, which the SQL adapter does not publish (since 2026-11-19). A written name folds to its last two parts, lowercased; four parts, or an empty part in the middle, mark a linked server. A name is written back with `sqlWrittenName`, bare unless a part holds a dot, a bracket, a double quote or a space at either end, which is then bracketed, so that `sqlNameParts` reads it back into the same parts. Measured by `openings.test.ts`, and against Microsoft's T-SQL parser by `npm run oracle:sql` ([the SQL reader's probe](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/sql-reader/README.md)).
- Until 2026-11-19 the reader was regular expressions over the text with its comments and strings blanked by spaces. That blanking did not pass over a quoted name, so an apostrophe inside brackets opened a string: a tSQLt test named `[test that it doesn't fail]` ran its name across lines into the doc, which the graph reader then refused, and five tSQLt files stopped generation that way ([the cold run](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/cold-run/README.md#every-crash)). It blanked line breaks too, so a comment or string spanning lines before a CREATE pulled its line up: 827 of the cold run's 1,620 tSQLt symbols pointed at the wrong line. And the text inside a bracketed name was read as code, so `[test it can execute if asked]` executed `if`. The first two were mended that day in the regular expressions, a commit each; the reader then moved to tokens, which ended the third and reads what the regular expressions could not tell.
- Oracle lets words stand between `CREATE [OR REPLACE]` and what it makes, and the reader did not know them: `create global temporary table`, which utPLSQL uses for four of its fifteen tables (a global temporary table is a lasting object of its schema; only its rows are temporary), `PRIVATE TEMPORARY`, `SHARDED`, `DUPLICATED`, `IMMUTABLE` and `BLOCKCHAIN` tables, and `EDITIONABLE`, `NONEDITIONABLE`, `[NO] FORCE` and `EDITIONING`, which Oracle's own export writes before procedures, functions and views. Since 2026-11-19 they are passed over ([the SQL reader's probe](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/sql-reader/README.md)); T-SQL writes none of them there.
- Two things of Oracle's scripts made the reader lose what followed them, found by grading it on utPLSQL against the ANTLR project's PL/SQL grammar on 2026-11-19 ([the SQL reader's probe](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/sql-reader/README.md)): a q-quoted string, `q'[it's]'`, whose apostrophe opened a string to the next one, and a SQL*Plus `PROMPT` or `REM` line holding an apostrophe. A q-quoted string (`q`, `Q`, `nq`, `NQ`, any delimiter, a bracket closing with its pair) is now one string token, and a `PROMPT`, `PRO`, `REM` or `REMARK` line is skipped to its end where a statement could begin: first on its line, after a `;`, a `/`, a `GO` or at the start, so that a column named `Remark` on a line of its own inside a query is still a name.
- Since the evening of 2026-11-19 the reader reads the SQL a script executes from a string written out in full, as surely run as SQL standing bare: `EXEC ('…' + '…')`, `sp_executesql N'…'`, `OPENQUERY(server, '…')` and `EXEC (…) AT server`, with nested strings. What such a string creates is the script's symbol when the string runs in the script (inside a module's body it is made when the module runs, and on a linked server it is that server's); what it uses is the script's use, a name on the linked server written `server..schema.name` when it runs on one. A string with any computed part is not read. An `ALTER` of a procedure, function, view or trigger is a use; where the script itself creates the object (the "stub, then ALTER" idiom of an idempotent script: `EXEC('CREATE PROCEDURE x AS SELECT 1')` then `ALTER PROCEDURE x …`), the one symbol stands at the last `ALTER`, where its body is, since that is what a person reading the definition looks for; the stub is a placeholder. A written name's database and schema are now taken by their places, so a one-part name on a linked server, `server...name`, folds to `name`. On tSQLt this gave 28 symbols (`tSQLt.AssertStringIn` among them) and 32 dependency lines more, and ScriptDom's reading of the strings agreed with all of them ([the SQL reader's probe](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/sql-reader/README.md)).
- What a script names, since 2026-11-19: what it executes (`EXEC @rc = dbo.p` too), reads (`FROM`, each table of a comma list `FROM Users u, Roles r`, a table in parentheses `LEFT JOIN (dbo.T t JOIN …)`, `JOIN`, `APPLY`, a `MERGE`'s `USING`), writes (`INSERT`, `UPDATE`, `DELETE`, `MERGE`, with or without the optional `INTO` and `FROM`), truncates or alters as a table, what a foreign key `REFERENCES`, and every function it calls by a name of two or more parts (`tSQLt.Private_IsTestClass(@c)`), which is how T-SQL calls a scalar function of a schema; a call by one part (`CONVERT(…)`) is the engine's own. Before, the reader missed the calls, the comma lists, the parenthesised joins, `EXEC @rc =`, `APPLY`, `USING`, the foreign keys and the writes without their optional word; ScriptDom found them all missing on tSQLt and on DNN's provider scripts. A line ends at a line feed, a carriage return and line feed, or a carriage return alone, as ScriptDom and editors count them; a lone carriage return in one of DNN's scripts had put 23 declarations a line early.
- What a name stands for, read from the tokens around it: a temporary table (`#name`), a common table expression of the batch, a cursor a `FETCH … FROM` reads, an `UPDATE`'s or a `DELETE`'s target that is a table source of the statement's own `FROM` (an alias, `UPDATE c … FROM dbo.Customer AS c`, or a table variable's, `UPDATE Jobs … FROM @Jobs Jobs`), a service a `BEGIN DIALOG @h FROM SERVICE` names, an event or target an event session adds (`ADD EVENT sqlserver.rpc_completed (…)`), a method of the `xml` type on a column (`r.Lines.value('…', 'int')`, `CROSS APPLY r.Doc.nodes('…')`), the string PL/SQL's `EXECUTE IMMEDIATE` runs, the base type after `CREATE TYPE x FROM`, the login after `CREATE USER x FROM`, the `UPDATE` and `DELETE` of a foreign key's `ON UPDATE CASCADE`, and any word T-SQL reserves written bare (`EXECUTE AS`, `UPDATE STATISTICS`, `FROM OPENQUERY(…)`) are no objects, and make no reference. Nor, since a commit of its own the same day that revises the owner's rule of 2026-10-09 (see the SQL adapter's notes), is the engine's own: a name in the `sys` or `INFORMATION_SCHEMA` schema, or a one-part `OPENJSON`, `STRING_SPLIT` or `GENERATE_SERIES` called in a `FROM`. A common table expression is read across its batch, where T-SQL scopes it to its statement: a one-part name a later statement of the batch gives to a table of the same name is the price, which ScriptDom has not found on tSQLt.
- Since 2026-11-21 a one-part name binds as T-SQL binds it, by `bindSqlName`: in a procedure, function, view or trigger, to the module's schema and then `dbo` (a trigger whose name writes no schema lives in its table's), and elsewhere, in a module's DDL (`TRUNCATE TABLE`, `ALTER TABLE`, a foreign key) and in a string a module executes, to the caller's default schema, which no text gives and is taken as `dbo`, then `dbo`; to nothing when neither holds it, however many other schemas do. Until then it matched an object of that name in every schema, so a dbo procedure's `Orders` linked to `archive.Orders` too. The reader records the schema a reference binds by as `moduleSchema`; the C# adapter, which reads SQL held in strings through the same reader, matches as before. An independent review found it, the SQL grader now binds names by the order Microsoft documents, and on tSQLt, DNN's SQL and DNN's provider scripts it changed no line ([the account](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/readers-gathering/sql-findings.md)).
- Since 2026-11-21 a three-part name is never a linked server's: `database..name` leaves out only the schema, a user's default in that database, taken as `dbo`, and reads as `database.dbo.name` does, as Microsoft's syntax conventions give it ("Server and schema name are omitted"). Until then `SisterDb..Orders` was read as a linked server's one-part name, drawn as a contract to every schema's `Orders`, while `SisterDb.dbo.Orders` was drawn from source to `dbo.Orders`: one object classed two ways by its spelling. On the three corpora the only such names are of `tempdb`, `master` and `msdb`, kept as written before and after ([the account](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/readers-gathering/sql-findings.md)).
- Since the same day a linked server's name that leaves its schema out, `Srv...Orders`, binds to nothing and is kept as written: its schema is the default of the login the linked server is reached by, which no file states. Until then it bound to every local namesake, `dbo.Orders` among them, as a contract. A four-part name that writes its schema binds as before, so the estate's line from SQL Server to Oracle stands, and its hand-verified edges stay 17 of 20. An independent review's second pass found it through the T-SQL grader, which already expected the name kept (`fixtures/sql-schemas/linked.sql`).
- Since 2026-11-21 an object declared without a schema is `dbo`'s for every name that uses it, by `sqlNameMatches`: `dbo.X` names a declared `X`, as a one-part `X` already did, and an `ALTER PROCEDURE dbo.X` stands for a `CREATE PROCEDURE X` of the same script. Both rest on the one presumption Microsoft documents, that a user created without a default schema has `dbo`. Until then the reader took the default for `dbo` on one side of a match and for nobody on the other. On DNN's provider scripts it adds 103 lines, every one to the oldest upgrade scripts, which create procedures without a schema, from later ones that write `dbo.`; ten drawn at random were each a true use. On tSQLt, DNN's SQL and dbatools' SQL it adds none, and no C# or estate doc of this repository changed ([the account](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/readers-gathering/sql-findings.md)).
- Since the evening of 2026-11-21 SQLite's, MySQL's and PostgreSQL's spellings of what a script creates are read as SQLite, run on them, holds them (`npm run oracle:sqlite`, the fixture `sql-sqlite`): `IF NOT EXISTS` between the kind and the name; a name in backticks; a `TEMP` or `TEMPORARY` object, and Oracle's `PRIVATE TEMPORARY` table, no object of the script, as `#name` is none, where Oracle's `GLOBAL TEMPORARY` table stays one; a virtual table a table, its `USING` module none; and a trigger written with its timing before its table ending at its `END`, or its `;`, where T-SQL's runs to its batch's end. Before, `CREATE TABLE IF NOT EXISTS t` declared nothing, and mojoPortal's SQLite and MySQL schemas, all in backticks, declared none of their tables. ScriptDom's and the PL/SQL grammar's reports on tSQLt, DNN, its provider scripts, dbatools and utPLSQL are the same line for line. Where several databases' scripts declare the same tables, as mojoPortal's data layers do, a name links to every one of them, the binding taking the workspace for one database, an older fault the new declarations show more of ([the record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/readers-batch/README.md)).
- `OPENING_KINDS` and `isToolingFile` (2026-10-15): the symbol kinds that make a file an entry by what it serves, and the file names a tool reads and no file imports (`tsconfig*.json`, `*.config.*`, `Web.config`, `App.config`, `packages.config`, and since 2026-10-16 every package manifest by its name, from the list `homeOf` reads, whether or not it publishes a package), shared by the composition of the `Entry` lines and by the manifest reader, which passes such a file over when it looks for what a command runs.
- Since 2026-11-17 a development container's second configuration, one folder down (`.devcontainer/<name>/devcontainer.json`), is a tooling entry like the first: it is the third place the Dev Containers specification gives such a file, and this repository gained one that day for the host's graphics card, which the walk from the entry points then reported as a file nothing reaches ([the record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-17/2026-11-17.1.record.md#work-notes-turns-8-to-10)). Two folders down is no documented place and is not one here.
- Since the evening of 2026-11-21 a trigger written with its timing before its table opens no body at all, where the batch's first version found where its body ended: in none of SQLite, MySQL, PostgreSQL and Oracle does a trigger's body create a table, so no fact needed the rules that found its end. What needs the reader to know a script's dialect (PostgreSQL's `public` and `$$`, MySQL's comments and escapes, SQLite's own comments and `temp`) is in the ledger of known differences ([the record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/readers-batch/README.md#the-second-round-after-an-independent-review)).
- Since 2026-12-04 `procedureByName` is the by-name rule's one binding, which the C# and PowerShell readers share: a plain string that is, whole, one procedure's name (schema and name, `dbo` when none is written), joined to every script that creates it, and to nothing when it names no procedure or several ([the census of that day](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/sql-naming-census/README.md)).
- Since 2026-12-04 a service contract is an opening too, named by its name in its namespace, and a generated proxy is joined to the one file of the scan that declares the contract it names, to none when several do ([the measurement](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/service-proxies/README.md)).
- Since 2026-12-04 `sqlCreators` is the rule by which one SQL script's name finds another script: a name a script creates is its own; a name exactly one other script creates is drawn to it; a name two or more other scripts create is drawn to none, and the scan counts those. Before it the reader drew a name to every script that created it, the script itself among them, which on BlogEngine.NET made 1,585 false lines between setup scripts of different engines and versions. Its cost is every true line whose name has a namesake in another database, which only a script's own database could win back; and a SQL type and a sequence became symbols the same day ([the measurement, the four rules weighed and the cost by repository](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/sql-own-creations/README.md)).
- Since 2026-12-04 a string of a source language is read as SQL only where it holds SQL (`sqlStatementsOf`): a statement's verb counts only where a statement begins, an UPDATE only with a SET, and the string's clauses are read only when one counts or the string is a query's fragment beginning in capitals with FROM, a JOIN, WHERE or UNION; an empty name or a format's placeholder names nothing. Measured first on the readers' own strings in 37 repositories, against five other candidates: it drops the 73 false lines English drew (72 in a deployment module's tests, one from a C# log message) and no true line, and 223 of the 726 names C# kept, all but 7 words of English ([the census, section 9](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/sql-naming-census/README.md#9-english-read-as-sql-measured-and-mended)). `procedureNameKept` keeps, as written, a procedure named where the code says it runs one and created by nothing of the scan (section 10).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Openings: what a file serves across a process boundary, and the matching of
a call to the file that serves it.

A route a controller serves, an address a service listens on, a procedure or
a table a database script declares: each is a public symbol of the file that
declares it, and the symbol's kind says which. Another file calls the opening
by its name in a string, and this module finds the declaring file in the
workspace symbol index. The edge that results was observed from a contract
(a name both sides carry) or from configuration (an address both sides
carry), never from source, and it says so through its basis.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ROUTE_KIND` {#symbol-route_kind}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L24)

##### `ROUTE_KIND` — Summary
The kind of a symbol that is a route a file serves.

#### `ADDRESS_KIND` {#symbol-address_kind}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L26)

##### `ADDRESS_KIND` — Summary
The kind of a symbol that is an address a service listens on.

#### `SQL_OBJECT_KINDS` {#symbol-sql_object_kinds}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L28)
- Returns: `ReadonlySet`

##### `SQL_OBJECT_KINDS` — Summary
The kinds of symbols a database script declares.

#### `SQL_TYPE_KIND` {#symbol-sql_type_kind}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L30)

##### `SQL_TYPE_KIND` — Summary
The kind of a database's type (`CREATE TYPE`), named apart from a source language's type alias.

#### `SQL_TYPE_VERB` {#symbol-sql_type_verb}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L37)

##### `SQL_TYPE_VERB` — Summary
The verb of a reference that is a type a parameter or a variable is declared with. Such a name is drawn to the type a
script creates and is otherwise kept by no name, unlike a table's: SQL Server's own types (`INT`, `sysname`,
`hierarchyid`) and another engine's are written as any other, and nothing in the text tells them from a type the scan
lacks.

#### `SQL_SEQUENCE_VERB` {#symbol-sql_sequence_verb}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L39)

##### `SQL_SEQUENCE_VERB` — Summary
The verb of a reference that takes a sequence's next value.

#### `PROJECT_KINDS` {#symbol-project_kinds}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L41)
- Returns: `ReadonlySet`

##### `PROJECT_KINDS` — Summary
The kinds of the symbol a project file publishes: what the project builds.

#### `PACKAGE_KIND` {#symbol-package_kind}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L43)

##### `PACKAGE_KIND` — Summary
The kind of the symbol a package manifest publishes.

#### `MANIFEST_KINDS` {#symbol-manifest_kinds}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L45)
- Returns: `ReadonlySet`

##### `MANIFEST_KINDS` — Summary
The kinds that mark a doc as a manifest's, whose external dependencies are what a thing stands on.

#### `SERVICE_CONTRACT_KIND` {#symbol-service_contract_kind}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L47)

##### `SERVICE_CONTRACT_KIND` — Summary
The kind of a symbol that is a SOAP service's contract, a WCF contract or an ASMX service, by its name in its namespace ({@link serviceContractName}).

#### `OPENING_KINDS` {#symbol-opening_kinds}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L49)
- Returns: `ReadonlySet`

##### `OPENING_KINDS` — Summary
The kinds of symbols that are openings: a file that serves one is an entry, since its caller is outside the scan.

#### `DATABASE_OBJECT_KIND` {#symbol-database_object_kind}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L54)

##### `DATABASE_OBJECT_KIND` — Summary
The kind a name kept without a link gives when SQL names an object without saying which kind of object it is: `FROM X`
reads a table, a view or a table-valued function alike, so its name may land on any of a database's objects.

#### `KEPT_NAME_KINDS` {#symbol-kept_name_kinds}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L62)
- Returns: `ReadonlySet`

##### `KEPT_NAME_KINDS` — Summary
The kinds a name kept without a link may say it names, written after its basis on its dependency line
(`` - `{urn:hub}IPaymentHub` (contract, service-contract) ``): each kind of opening, and {@link DATABASE_OBJECT_KIND}.
Since 2026-12-04 (the third milestone of `Probes/service-proxies/README.md`): before, a kept route, procedure, table and
service contract read alike, and the join of several scans drew a contract's name to a catch-all route. A line without
the word keeps its old meaning, a route or a database object.

#### `doorKindsOf` {#symbol-doorkindsof}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L65)
- Returns: `ReadonlySet`

##### `doorKindsOf` — Summary
The kinds of door a name kept as `kind` may land on: a database object's on any object of a database, every other on its own kind.

#### `isToolingFile` {#symbol-istoolingfile}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L107)

##### `isToolingFile` — Summary
True when a file is one a tool reads and no file imports: by its name, a
package manifest ({@link isManifestFile}, whether or not it names a package, so
that a workspace's root `Cargo.toml` is one too), a compiler's or a runner's
configuration (`tsconfig.json`, `tsconfig.base.json`,
`vitest.config.ts`, `playwright.config.ts`), a .NET configuration
(`Web.config`, `App.config`) or package list (`packages.config`); by its
place, an editor's or a development container's configuration
(`.vscode/*.json`, `.devcontainer/devcontainer.json`, and since 2026-11-17 a
second configuration in a folder beside it), which discovery reads
since 2026-10-16 and nothing else names. Such a file is an entry by the
`tooling` reason, and a command that names one names an input, not the file
it runs.

#### `RoutePattern` {#symbol-routepattern}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L119)

##### `RoutePattern` — Summary
A route as a call names it or a controller serves it: the method, when known, and the path's segments.

#### `routeSegments` {#symbol-routesegments}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L129)

##### `routeSegments` — Summary
The segments of a route template, without its scheme and host, leading `~/`
or `/`, query string, parameter constraints or optional marks.

#### `isHttpMethod` {#symbol-ishttpmethod}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L150)

##### `isHttpMethod` — Summary
True when the text looks like an HTTP method.

#### `routeSymbolName` {#symbol-routesymbolname}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L155)

##### `routeSymbolName` — Summary
The name of a route symbol: the method, when known, then the normalised path.

#### `parseRouteSymbol` {#symbol-parseroutesymbol}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L161)
- Returns: [`RoutePattern`](#symbol-routepattern)

##### `parseRouteSymbol` — Summary
Reads a route symbol's name back into a pattern.

#### `routesMatch` {#symbol-routesmatch}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L171)
- Parameters: `call`: [`RoutePattern`](#symbol-routepattern); `served`: [`RoutePattern`](#symbol-routepattern)

##### `routesMatch` — Summary
True when a call names the served route: the same method when both are known, then segment by segment.

#### `ServedRoute` {#symbol-servedroute}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L194)

##### `ServedRoute` — Summary
A route some file serves, as the symbol index records it.

#### `servedRoutes` {#symbol-servedroutes}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L203)
- Returns: [`ServedRoute`](#symbol-servedroute)[]
- Parameters: `index`: [`WorkspaceSymbolIndex`](./coreTypes.ts.mdmd.md#symbol-workspacesymbolindex)

##### `servedRoutes` — Summary
Every route symbol of the workspace, read once per index.

#### `matchRoute` {#symbol-matchroute}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L220)
- Returns: [`ServedRoute`](#symbol-servedroute)[]
- Parameters: `call`: [`RoutePattern`](#symbol-routepattern); `index`: [`WorkspaceSymbolIndex`](./coreTypes.ts.mdmd.md#symbol-workspacesymbolindex)

##### `matchRoute` — Summary
The served routes a call matches, in index order.

#### `homeOf` {#symbol-homeof}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L253)
- Parameters: `fileIndex`: `Iterable`

##### `homeOf` — Summary
The system a file belongs to: the directory of the nearest manifest above it
among the workspace's files, or the workspace root when there is none.

#### `chooseServers` {#symbol-chooseservers}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L280)
- Returns: [`ServedRoute`](#symbol-servedroute)[]
- Parameters: `matches`: [`ServedRoute`](#symbol-servedroute)[]; `fileIndex`: `Iterable`

##### `chooseServers` — Summary
Chooses among the files that serve a called route.

##### `chooseServers` — Remarks
A browser script calls its own site, so a server at home wins when there is
one; a server's HTTP client calls other systems, so a server away from home
wins. When only one side serves the route, that side is the answer, and
several servers on the chosen side are all kept, since the files alone
cannot say which one answers.

#### `DEFAULT_SERVICE_NAMESPACE` {#symbol-default_service_namespace}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L293)

##### `DEFAULT_SERVICE_NAMESPACE` — Summary
The namespace WCF and ASMX give a contract, a service or a binding whose attribute writes none.

#### `serviceContractName` {#symbol-servicecontractname}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L301)

##### `serviceContractName` — Summary
A SOAP service contract's name: its name in its namespace, written `{namespace}name`, the name WSDL gives the
service's port type. A WCF contract's is its `[ServiceContract]` `Name`, else the interface's name; an ASMX service's
is its `[WebService]` `Name`, else the class's, followed by `Soap`, as ASMX names its binding and port type. Both
sides are compared whole, as XML compares names: case and a trailing slash of the namespace count.

#### `serviceContractDeclarers` {#symbol-servicecontractdeclarers}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L319)
- Parameters: `index`: [`WorkspaceSymbolIndex`](./coreTypes.ts.mdmd.md#symbol-workspacesymbolindex)

##### `serviceContractDeclarers` — Summary
The files of the scan that declare a service contract, by its name; the declarations of one file are one.

##### `serviceContractDeclarers` — Remarks
A proxy is joined to a contract only when exactly one file declares it: a scan holds one contract twice when it holds
copies of a system side by side (a legacy and a modernized solution, a trunk and its branches, a folder of samples),
and joining every copy would draw a line to each that the proxy was not made from. The probe of 2026-12-04,
`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/service-proxies/README.md`.

A contract is declared where a symbol carries it as a contract (a WCF `[ServiceContract]` interface), and the files
that only serve it (the service class an `.svc` or a configuration's `<service>` hosts) are not its declarers. Where
no file declares it, the files that serve it are: an ASMX service's contract is written nowhere but on the class an
`.asmx` names (since 2026-12-06).

#### `SqlObjectName (interface)` {#symbol-sqlobjectname-interface}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L331)

##### `SqlObjectName (interface)` — Summary
An object a database script declares or names: its last two name parts, lowercased, and whether a linked server carries it.

#### `sqlNameParts` {#symbol-sqlnameparts}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L337)

##### `sqlNameParts` — Summary
The parts of a written name, split at the dots outside its quoted names, each quoted name unquoted.

#### `sqlWrittenName` {#symbol-sqlwrittenname}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L367)

##### `sqlWrittenName` — Summary
A name's parts written as one name: joined by dots, a part bare unless it
holds what would split it or misread it (a dot, a bracket, a double quote,
a backtick, a space at either end), which is then quoted in brackets. So
`tests.[test it doesn't fail]` is written `tests.test it doesn't fail`, and
`[test fn.sums]` keeps its brackets, and {@link sqlNameParts} reads either
back into the same parts.

#### `sqlObjectName (function)` {#symbol-sqlobjectname-function}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L377)
- Returns: [`SqlObjectName`](#symbol-sqlobjectname-interface)

##### `sqlObjectName (function)` — Summary
Reads a written object name: quotes off, server and database qualifiers off, case folded. Four parts name a
linked server's object; three name a database's, `database.schema.name`, and `database..name` leaves only the
schema to its default, a user's in that database, which no text gives and is taken as `dbo`, so it reads as
`database.dbo.name` does (Microsoft's "Transact-SQL syntax conventions": "Server and schema name are omitted").

#### `SqlToken` {#symbol-sqltoken}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L519)

##### `SqlToken` — Summary
One token of SQL text.

#### `sqlTokens` {#symbol-sqltokens}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L634)
- Returns: [`SqlToken`](#symbol-sqltoken)[]

##### `sqlTokens` — Summary
SQL text as tokens. Comments are dropped, a string is one token whatever it
holds, and a name quoted in T-SQL's brackets (`]]` standing for `]`), in
double quotes (`""` standing for `"`), as `QUOTED_IDENTIFIER`, on by default
in SQL Server's tools, reads them, or in MySQL's and SQLite's backticks
(```` `` ```` standing for `` ` ``), which T-SQL and Oracle never write, is
one token whose value is the name itself: it can hold any character, an
apostrophe, a dot or a line break. A
string or comment left open runs to the end of the text. Each token carries
the lines it spans, counted in the text as it stands, where a line ends at
a line feed, a carriage return and line feed, or a carriage return alone, as
editors and SQL Server's own parser count them. A `GO` alone on its
line, T-SQL's batch separator, and a `/` alone on its line, Oracle's, end a
batch.

#### `SqlDeclaration` {#symbol-sqldeclaration}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L969)

##### `SqlDeclaration` — Summary
One object a script declares.

#### `SqlReference` {#symbol-sqlreference}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L978)

##### `SqlReference` — Summary
One object a script or a query names.

#### `readSql` {#symbol-readsql}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L1007)

##### `readSql` — Summary
What a script creates and what it names, read from its tokens batch by
batch: what it executes (`EXEC

##### `readSql` — Additional Documentation
- @rc = name` too; PL/SQL's `EXECUTE
IMMEDIATE` executes a string, which is not read), reads (`FROM`, `JOIN`,
`APPLY`, a `MERGE`'s `USING`), writes (`INSERT`, `UPDATE`, `DELETE`,
`MERGE`, with or without `INTO` and `FROM`), truncates or alters, what a
foreign key `REFERENCES`, the sequences whose next value it takes, and
every function it calls by a name of two or more parts; and, apart, the
types its parameters, variables and columns are declared with, which bind
to types alone. A name is no object of the database, and makes no reference,
when it is a temporary table (`#name`), a common table expression of its
batch, a cursor a `FETCH … FROM` reads, a service a `BEGIN DIALOG … FROM`
names, as an `UPDATE`'s or a `DELETE`'s target a table source of the
statement's own `FROM`, or the engine's own: a name in a system schema, a
built-in table function, or a method of the `xml` type.

#### `tsqltTestClasses` {#symbol-tsqlttestclasses}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L1022)

##### `tsqltTestClasses` — Summary
The schemas a script makes tSQLt test classes, case folded: `EXEC tSQLt.NewTestClass 'Name'`, the name given as a
string, as an undelimited word (which T-SQL passes as a string), or by `@ClassName =`. tSQLt runs as tests the
procedures of such a schema whose names begin with `test` (tsqlt.org, NewTestClass; its `tSQLt.Tests` view).

#### `sqlDeclarations` {#symbol-sqldeclarations}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L1270)
- Returns: [`SqlDeclaration`](#symbol-sqldeclaration)[]

##### `sqlDeclarations` — Summary
Every object a script creates.

#### `sqlReferences` {#symbol-sqlreferences}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L1275)
- Returns: [`SqlReference`](#symbol-sqlreference)[]

##### `sqlReferences` — Summary
Every object the text names after a verb that reads, writes, calls or alters it.

#### `DeclaredSqlObject` {#symbol-declaredsqlobject}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L1280)

##### `DeclaredSqlObject` — Summary
A database object some script declares, as the symbol index records it.

#### `declaredSqlObjects` {#symbol-declaredsqlobjects}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L1289)
- Returns: [`DeclaredSqlObject`](#symbol-declaredsqlobject)[]
- Parameters: `index`: [`WorkspaceSymbolIndex`](./coreTypes.ts.mdmd.md#symbol-workspacesymbolindex)

##### `declaredSqlObjects` — Summary
Every procedure, table, view and function symbol of the workspace, read once per index.

#### `sqlNameMatches` {#symbol-sqlnamematches}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L1310)
- Parameters: `name`: [`SqlObjectName`](#symbol-sqlobjectname-interface); `declared`: [`SqlObjectName`](#symbol-sqlobjectname-interface)

##### `sqlNameMatches` — Summary
True when a written name names the declared object: schema and object when both are written, the object alone
otherwise. An object declared without a schema is in its creator's default schema, taken as `dbo`, so `dbo.X` names
a declared `X`.

#### `matchSqlObject` {#symbol-matchsqlobject}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L1323)
- Returns: [`DeclaredSqlObject`](#symbol-declaredsqlobject)[]
- Parameters: `name`: [`SqlObjectName`](#symbol-sqlobjectname-interface); `index`: [`WorkspaceSymbolIndex`](./coreTypes.ts.mdmd.md#symbol-workspacesymbolindex)

##### `matchSqlObject` — Summary
The declared objects a name matches, by {@link sqlNameMatches}: the types when `type` is set, the other objects when
not. SQL Server keeps types (`sys.types`) apart from tables, views, procedures, functions and sequences
(`sys.objects`), so a table and a type may share a name, and a parameter's type names the type alone.

#### `bindSqlName` {#symbol-bindsqlname}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L1348)
- Returns: `Declared`[]
- Parameters: `matches`: `Declared`[]

##### `bindSqlName` — Summary
The declared objects a reference binds to, of those its name matches, by T-SQL's order of search. A name that
writes its schema binds to every match, on a linked server as here. A linked server's name that leaves its schema
out (`server...name`) binds to none: the schema is then the default of the login the linked server is reached by,
which no file states. A one-part name binds to the matches in the
first schema that holds one, of its module's schema ({@link SqlReference.moduleSchema}) and then `dbo`, and to none
when neither does, however many other schemas hold one: Microsoft documents that a name in a module's body is
searched in "the schema that contains this other procedure", and elsewhere in "the user's default schema", before
`dbo`. The caller's default schema is no fact of the text; it is taken as `dbo`, the default a user is created with,
and an object declared without a schema, in its creator's default schema, as `dbo`'s.

#### `SQL_SEVERAL_CREATORS` {#symbol-sql_several_creators}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L1360)

##### `SQL_SEVERAL_CREATORS` — Summary
Why a script's name is left undrawn when two or more other scripts create what it names, for the run to count at its end.

#### `sqlCreators` {#symbol-sqlcreators}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L1374)
- Parameters: `bound`: `Declared`[]; `bounds`: [`SqlScriptBounds`](#symbol-sqlscriptbounds)

##### `sqlCreators` — Summary
The scripts a script's name is drawn to, of the objects it binds to ({@link bindSqlName}): none when the script itself
creates one of them, for a script uses what it creates (a setup that creates a table and fills it, a migration that
creates one when it is missing, a script that drops a procedure and creates it again); the one other script's, when
exactly one other script creates it; and none when two or more other scripts do, `several` then saying so. Nothing in
a script's text says which database it runs on, so a name several scripts create, as another engine's setup, an
archived version or a migration's copy does, may be any of theirs, and the line drawn to each is mostly false:
measured on 2026-12-04 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/sql-own-creations/
README.md), where it is also said which true lines this leaves undrawn. Given the database projects of the scan
(`bounds`), a name several scripts create is drawn, from a script a project lists, to the one creator its own
project lists when no other project lists one ({@link sameDatabase}).

#### `SqlScriptBounds` {#symbol-sqlscriptbounds}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L1383)

##### `SqlScriptBounds` — Summary
What the scan's text says of a script's database: the SQL Server database projects (`.sqlproj`) that list it, none when no project does.

#### `sqlKeptKind` {#symbol-sqlkeptkind}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L1409)

##### `sqlKeptKind` — Summary
The kind a name kept as written says it names (`KEPT_NAME_KINDS`), by the verb that names it: an EXEC runs a
procedure, a call by a name of two parts a function, `NEXT VALUE FOR` takes a sequence's value; FROM, JOIN and the
writes may name a table, a view or a table-valued function alike, any of a database's objects.

#### `SQL_STRING_VERB` {#symbol-sql_string_verb}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L1414)

##### `SQL_STRING_VERB` — Summary
The verbs by which a string of a source language reads as SQL: a string none of whose own text holds one is no SQL.

#### `soleCreator` {#symbol-solecreator}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L1459)
- Parameters: `declared`: [`DeclaredSqlObject`](#symbol-declaredsqlobject)[]

##### `soleCreator` — Summary
Of the objects a name in a source language's code binds to, those of the one script that creates it, by the rule the
SQL reader draws its own names by ({@link sqlCreators}), so that every reader joins a SQL name one way: none, and
`several` set, when two or more scripts create it (another engine's setup, an archived version, a migration's copy).
Code that is no SQL script creates no SQL object and is in no database project, so neither of those bounds applies.

#### `SqlStringObjects (interface)` {#symbol-sqlstringobjects-interface}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L1467)

##### `SqlStringObjects (interface)` — Summary
What a string of SQL names: the objects the scan declares, each of the one script that creates it; the names as
written of those nothing declares; and the names as written of those two or more scripts create ({@link soleCreator}).

#### `sqlStringObjects (function)` {#symbol-sqlstringobjects-function}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L1485)
- Returns: [`SqlStringObjects`](#symbol-sqlstringobjects-interface)
- Parameters: `pieces`: `ReadonlyArray`; `index`: [`WorkspaceSymbolIndex`](./coreTypes.ts.mdmd.md#symbol-workspacesymbolindex)

##### `sqlStringObjects (function)` — Summary
The objects a source language's string of SQL names, read from what the string itself holds and nothing else, by
C#'s and PowerShell's readers alike. Each reader gives the string's own text in pieces, with `null` for each hole
the language fills in when it runs: a C# interpolation's expression or a name a concatenation joins, a PowerShell
variable or sub-expression. A hole is never resolved to what it may hold, and a name it touches (`usp_{suffix}`,
`{schema}.Orders`) is no name, nor is an empty name or a format's placeholder (`[{0}]`). A string none of whose own
text holds a SQL verb is undefined, and so is one that holds no statement where a statement begins and is no query's
fragment ({@link sqlStatementsOf}): English that holds "from" or "update" names nothing. A name in a string is no
module's, so a one-part name binds as a loose script's does, to `dbo`'s object ({@link bindSqlName}).

#### `procedureByName` {#symbol-procedurebyname}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L1522)
- Returns: [`DeclaredSqlObject`](#symbol-declaredsqlobject)[]
- Parameters: `index`: [`WorkspaceSymbolIndex`](./coreTypes.ts.mdmd.md#symbol-workspacesymbolindex)

##### `procedureByName` — Summary
The scripts that create the one stored procedure a plain string names, by the by-name rule C#'s and PowerShell's
readers share: the string is, whole, a procedure's name, bound as a name in a string is ({@link bindSqlName}: one part
to `dbo`, two to that schema), to procedures only, and to the one script that creates it ({@link soleCreator}). A
string that names no procedure, several, or one two or more scripts create, is none: most such strings are no
procedure's, and nothing is kept of them.

#### `procedureCreatedBySeveral` {#symbol-procedurecreatedbyseveral}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L1527)
- Parameters: `index`: [`WorkspaceSymbolIndex`](./coreTypes.ts.mdmd.md#symbol-workspacesymbolindex)

##### `procedureCreatedBySeveral` — Summary
The name, as written, of the one procedure a plain string names when two or more scripts create it, which {@link procedureByName} joins to none: for the reader to say ({@link sqlSeveralNotice}).

#### `sqlSeveralNotice` {#symbol-sqlseveralnotice}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L1547)

##### `sqlSeveralNotice` — Summary
What a reader says of a name it leaves unlinked because two or more scripts create it, as the SQL reader says it, so
that the run counts every reader's such names under one reason at its end: the generator names the file before the
subject, which is the name as written.

#### `procedureNameKept` {#symbol-procedurenamekept}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/openings.ts#L1561)
- Parameters: `index`: [`WorkspaceSymbolIndex`](./coreTypes.ts.mdmd.md#symbol-workspacesymbolindex)

##### `procedureNameKept` — Summary
The name to keep, as written, of a procedure a plain string names where the code says outright that it runs one (a
command's text, `GetStoredProcCommand`, a call that passes `CommandType.StoredProcedure`), when no script of the scan
creates anything of that name: kept as a contract by name, as a string of SQL keeps one, so that a scan of code
without its database still says which procedures it calls and a map of several scans can match it. Undefined when the
string is no procedure's name as written, or the name binds to an object the scan creates ({@link bindSqlName}), or
there is no index to look in. A one-part name that only another schema's object bears binds to none and is kept, so
that nothing is dropped in silence (root's ruling of 2026-12-04: Subtext's `subtext_AddLogEntry`, whose procedure is
created in a template's schema).
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`coreTypes.ResolvedSymbolLocation`](./coreTypes.ts.mdmd.md#symbol-resolvedsymbollocation) (type-only)
- [`coreTypes.WorkspaceSymbolIndex`](./coreTypes.ts.mdmd.md#symbol-workspacesymbolindex) (type-only)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/live-documentation-engine.mdmd.md`](../../../../../layer-3/live-documentation-engine.mdmd.md)
- [`.mdmd/layer-3/openings.mdmd.md`](../../../../../layer-3/openings.mdmd.md)
<!-- LIVE-DOC:END Cited By -->
