# `packages/engine/src/live-docs/adapters/sql.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/adapters/sql.ts`
- File Bytes: 6896
- Generated At: 2026-12-08T20:42:21.779Z

## Authored
### Purpose
The adapter for SQL scripts. What a script creates, a procedure, a table, a view, a function, a sequence or a type, is a public symbol with that kind, so that a program's query can link to it and a board can show it as a door; what the script names after `FROM`, `JOIN`, `INSERT`, `EXEC` and their kin, every function it calls, every sequence whose next value it takes and every type its parameters, variables and columns are declared with, is a dependency on the script that creates it, matched by name through the symbol index. A name in the same database is read from source; a name reached through a linked server is an edge observed from a contract, since only the name ties the two databases together.

### Notes
- Written on 2026-09-28 for the openings ([Turn 34](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/09/Summarized/2026-09-27.1.SUMMARIZED.md#turn-34)), so that the estate's posting procedure, which reads an Oracle table through a linked server, has an edge to that table's script. The owner's own chain ends there: "stored procedures in an onprem MS SQL Server, which itself may perform OraQueries into the (yuck) Oracle database at the center of everything" (their words of 2026-09-27 07:32 UTC in [the September 26 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/09/2026-09-26/2026-09-26.1.md)). The scanning itself, declarations, references and the folding of names, lives in `openings.ts` so that the C# adapter reads SQL held in strings the same way; this file only maps it to symbols and dependencies.
- The adapter reads the script's tokens through `openings.ts` (regular expressions over the script with its comments and strings blanked until 2026-11-19); it reads the T-SQL and Oracle forms of `CREATE` and no dialect in full. Since 2026-11-19 it is measured against Microsoft's T-SQL parser, ScriptDom, which [Openings](../../../../../../layer-3/openings.mdmd.md) had named as the possible oracle: `npm run oracle:sql -- <folder>` grades any folder, and `tests/integration/live-docs/sql-oracle.test.ts` holds it to the records two fixtures keep. On tSQLt, DNN's SQL and dbatools' SQL it then agrees with the parser on every object it has a kind for, every line and every dependency line but the few [the probe](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/sql-reader/README.md) lists; what it does with PL/SQL beyond a `CREATE TABLE` is listed there too.
- Measured by `sql.test.ts`.
- Since 2026-10-09 ([Turn 10 of the October 9 session](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-09/2026-10-09.1.record.md#turn-10)) a name the script uses that nothing in the scan creates is kept as written, a contract by name, the owner's choice of the wide rule with no builtins since the system schemas differ by database; a name the script itself creates is never kept. [The probe](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-09/Probes/two-scans.md) found the SQL Server to Oracle wire lost when the two databases were scanned apart, because the linked-server name was dropped; now it is a ghost of the script's doc that the estate graph matches to the table's.
- Revised on 2026-11-19, for the root to confirm with the owner ([the SQL reader's probe](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/sql-reader/README.md)): a name in the `sys` or `INFORMATION_SCHEMA` schema, and SQL Server's unreserved built-in table functions (`OPENJSON`, `STRING_SPLIT`, `GENERATE_SERIES`), are the engine's own and are no longer kept. The October 9 worry was that system schemas differ by database; these two are the catalog in SQL Server and in Oracle (`SYS`), and `INFORMATION_SCHEMA` in MySQL and PostgreSQL too, while no user object can live in SQL Server's. On tSQLt they were 207 of the 213 ghosts left after the other mends, a door to "outside" on most scripts. The change is its own commit, so that it can be dropped if the owner holds to October 9.
- Since 2026-11-19 a table a procedure's, function's or trigger's body creates is no symbol of the script: it is made when that module runs, not when the script does, as ScriptDom places it and as a SQL Server database project's model reads a script. It still counts as the script's own, so a use of it in the same file keeps no name. On tSQLt such tables were 374 of the reader's 376 symbols ScriptDom does not count as the scripts' objects (test fixtures such as `SchemaA.TableA`, created by many test procedures), and they drew links from one test file to another that made the same table. The price, for an estate, is a procedure that creates a permanent table at run time and no script that defines it: another script's use of that table is then a name kept, not a link to the procedure. A decision taken by the builder, for the root and the owner to confirm ([the SQL reader's probe](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/sql-reader/README.md)).
- Since 2026-11-21 a one-part name is bound as T-SQL binds it before it is linked: among the objects of its name, the script's own included, those of its module's schema, else `dbo`'s, else none, and a name bound to none is kept. Until then a dbo procedure's `Orders` linked to `dbo.Orders` and `archive.Orders` both, a line T-SQL never draws. The order is Microsoft's, quoted in the SQL grader, which now binds by it too and could not fail on the old rule ([the account](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/readers-gathering/sql-findings.md)).
- Since 2026-12-04 ([the day's record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1)) a name the script creates itself is its own and draws no line, though other scripts create it too; a name exactly one other script creates is drawn to it; a name two or more other scripts create is drawn to none, and the run counts it at its end as "names several scripts create, left unlinked". Until then each such name was drawn to every script that created it: on BlogEngine.NET, whose setup scripts for three engines and every past version each create the same tables, 1,600 lines between SQL scripts, 1,585 of them false by the hand reading. The rule also leaves undrawn true lines where a project keeps two definitions of one name (an upgrade's line to the setup of the version it upgrades from, a procedure's line to the single-object script beside a bundle that creates everything again, a whole repository's database project beside its migrations); [the measurement](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/sql-own-creations/README.md) counts both, corpus by corpus, and the rules weighed beside it. The rule is `sqlCreators` in `openings.ts`. Since the same day's second milestone, a script a SQL Server database project lists is drawn to the one creator its own project lists, when no other project lists one, the projects read by `sqlDatabases.ts`. On the whole Bitwarden repository this turns 11 lines back into 1,550. [The measurement](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/sql-database-bounds/README.md) also weighs bounds not built: an engine's own syntax and `USE`.
- Since 2026-12-04 a `CREATE TYPE` (a table type, an alias type, Oracle's object and collection types) is a symbol of kind `sql-type`, and a `CREATE SEQUENCE` one of kind `sequence`; Oracle's `CREATE TYPE BODY` is none. A type a parameter, a variable or a column is declared with is drawn to the type's script and, when nothing in the scan creates it, kept by no name, since SQL Server's own types and another engine's are written as any other; it binds to types alone, as SQL Server keeps types apart from tables. `NEXT VALUE FOR` is drawn to the sequence's script. Until then, on Bitwarden's database project, five table-type scripts held no symbol and 103 lines from procedures to the type they take were missing; graded by ScriptDom, all 103 are now drawn, as are tSQLt's six.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
SQL scripts (`.sql`).

The procedures, tables, views, functions, sequences and types a script
creates are its public symbols; a table a procedure's body creates when it
runs is not. The objects it names after `FROM`, `JOIN`, `INSERT`, `EXEC`
and their kin, the functions it calls, the sequences whose next value it
takes and the types its parameters and variables are declared with are its
dependencies, matched by name to the
scripts that create them, a one-part name bound as T-SQL binds it (its
module's schema, then `dbo`). A name the script creates itself is its own
and draws no line; a name exactly one other script creates is drawn to it;
a name two or more other scripts create is drawn to none and said
({@link sqlCreators}). A name in the same database is read from source,
and a name reached through a linked server is an edge observed from a
contract, since only the name ties the two databases together. A name
nothing in the scan creates is kept as written, a contract by name, so that
a map can show a door to something outside the scan and a map of several
scans can match it; the database engine's own catalog is never kept.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `sqlAdapter` {#symbol-sqladapter}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/sql.ts#L31)
- Returns: [`LanguageAdapter`](./index.ts.mdmd.md#symbol-languageadapter)

##### `sqlAdapter` — Summary
Language adapter for SQL scripts: created objects as symbols, named objects as dependencies.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`index.LanguageAdapter`](./index.ts.mdmd.md#symbol-languageadapter) (type-only)
- [`core.DependencyEntry`](../core.ts.mdmd.md#symbol-dependencyentry) (type-only)
- [`core.PublicSymbolEntry`](../core.ts.mdmd.md#symbol-publicsymbolentry) (type-only)
- [`core.SourceAnalysisResult`](../core.ts.mdmd.md#symbol-sourceanalysisresult) (type-only)
- [`openings.DATABASE_OBJECT_KIND`](../openings.ts.mdmd.md#symbol-database_object_kind)
- [`openings.SQL_SEVERAL_CREATORS`](../openings.ts.mdmd.md#symbol-sql_several_creators)
- [`openings.SQL_TYPE_KIND`](../openings.ts.mdmd.md#symbol-sql_type_kind)
- [`openings.SQL_TYPE_VERB`](../openings.ts.mdmd.md#symbol-sql_type_verb)
- [`openings.bindSqlName`](../openings.ts.mdmd.md#symbol-bindsqlname)
- [`openings.matchSqlObject`](../openings.ts.mdmd.md#symbol-matchsqlobject)
- [`openings.readSql`](../openings.ts.mdmd.md#symbol-readsql)
- [`openings.sqlCreators`](../openings.ts.mdmd.md#symbol-sqlcreators)
- [`openings.sqlKeptKind`](../openings.ts.mdmd.md#symbol-sqlkeptkind)
- [`openings.sqlNameMatches`](../openings.ts.mdmd.md#symbol-sqlnamematches)
- [`openings.sqlObjectName`](../openings.ts.mdmd.md#symbol-sqlobjectname-function)
- [`openings.tsqltTestClasses`](../openings.ts.mdmd.md#symbol-tsqlttestclasses)
- [`sqlDatabases.sqlScriptBounds`](../sqlDatabases.ts.mdmd.md#symbol-sqlscriptbounds)
- [`compareText`](../../tooling/compareText.ts.mdmd.md#symbol-comparetext)
- [`enginePath.path`](../../tooling/enginePath.ts.mdmd.md)
- [`pathUtils.normalizeWorkspacePath`](../../tooling/pathUtils.ts.mdmd.md#symbol-normalizeworkspacepath)
- [`sourceText.readSourceText`](../../tooling/sourceText.ts.mdmd.md#symbol-readsourcetext)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/openings.mdmd.md`](../../../../../../layer-3/openings.mdmd.md)
<!-- LIVE-DOC:END Cited By -->
