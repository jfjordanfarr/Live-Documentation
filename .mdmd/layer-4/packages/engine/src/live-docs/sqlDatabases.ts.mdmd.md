# `packages/engine/src/live-docs/sqlDatabases.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/sqlDatabases.ts`
- File Bytes: 8044
- Generated At: 2026-12-08T20:42:22.370Z

## Authored
### Purpose
Reads the SQL Server database projects (`.sqlproj`) of a scan as text, once a run, and says which project lists each SQL script. The SQL reader uses this when two or more other scripts create a name a script uses: a script a project lists is drawn to the one creator its own project lists, when no other project lists one.

### Notes
- Written on 2026-12-04 for the brief of [the day's record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1), the second milestone of the SQL reader's day. [The measurement](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/sql-database-bounds/README.md) weighed three things the text might say of a script's database: an engine's own syntax, a project's list, and `USE`. This file reads the one built.
  - On the whole Bitwarden repository, a database project beside its migrations, it turns 11 SQL lines back into 1,550.
  - A dialect read by patterns was built first and withdrawn after an independent review drew eleven false lines with it in made SQL.
- The rule that uses it is `sameDatabase` in `openings.ts`; the projects are read here because reading them is I/O, and `openings.ts` holds no reading of files. A project lists scripts as SQL Server's tools build them: SDK-style globs with `Build Remove` and `None Include` taken out, an older project's `Build Include` items, and pre- and post-deployment scripts.
- Measured by `sqlDatabases.test.ts` (the listing) and by `adapters/sql.test.ts` (the rule, on the shapes of Bitwarden, tSQLt and the review's two projects).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
What the scan's text says of the database a SQL script runs on, for a name several scripts create (`sqlCreators`
in `openings.ts`): the SQL Server database project (`.sqlproj`, read as text) that lists it. Read once per run.

A database project lists its scripts as SQL Server's tools build them: an SDK-style project (`Microsoft.Build.Sql`)
every `.sql` file under its folder but those its `<Build Remove>` and `<None Include>` take out, with its
`<Build Include>` items put back; an older project its `<Build Include>` items; either its `<PreDeploy>` and
`<PostDeploy>` scripts, which run on the same database. A script two projects list is each one's.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `sqlScriptBounds` {#symbol-sqlscriptbounds}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/sqlDatabases.ts#L21)
- Parameters: `fileIndex`: [`WorkspaceFileIndex`](./adapters/index.ts.mdmd.md#symbol-workspacefileindex)

##### `sqlScriptBounds` — Summary
The database projects of the run's workspace and the scripts each lists; a run with no file index lists none.

#### `sqlcmdIncludes` {#symbol-sqlcmdincludes}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/sqlDatabases.ts#L80)

##### `sqlcmdIncludes` — Summary
The workspace paths a script runs with SQLCMD's `:r path` (`:r .\Data.Roles.sql`, `:r "..\Seed Data\Users.sql"`), each
read relative to the script's own folder, as SQL Server's database projects resolve it; a path a variable builds
(`$(Folder)`) or one written from a drive's or the disk's root is none.

#### `projectScripts` {#symbol-projectscripts}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/sqlDatabases.ts#L114)

##### `projectScripts` — Summary
The scripts of `scripts` a database project at `project`, of the given text, lists: an item's path is the project's
folder and the item joined, so that an item linked from outside the folder (`..\Shared\Orders.sql`) is found; an
attribute is read in double quotes or single, as MSBuild reads both.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dotnetXml.withoutXmlComments`](./adapters/dotnetXml.ts.mdmd.md#symbol-withoutxmlcomments)
- [`index.WorkspaceFileIndex`](./adapters/index.ts.mdmd.md#symbol-workspacefileindex) (type-only)
- [`openings.SqlScriptBounds`](./openings.ts.mdmd.md#symbol-sqlscriptbounds) (type-only)
- [`openings.sqlTokens`](./openings.ts.mdmd.md#symbol-sqltokens)
- [`enginePath.path`](../tooling/enginePath.ts.mdmd.md)
- [`sourceText.readSourceText`](../tooling/sourceText.ts.mdmd.md#symbol-readsourcetext)
- [`sourceText.throwIfMachineFailure`](../tooling/sourceText.ts.mdmd.md#symbol-throwifmachinefailure)
<!-- LIVE-DOC:END Dependencies -->
