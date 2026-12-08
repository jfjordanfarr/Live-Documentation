# `scripts/oracle/sql-sqlite.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/oracle/sql-sqlite.ts`
- Entry: command `oracle:sqlite` of [`package.json`](../../package.json.mdmd.md)
- File Bytes: 6411
- Generated At: 2026-12-08T20:42:25.713Z

## Authored
### Purpose
Grades what the SQL reader says a script creates against SQLite itself: `npm run oracle:sqlite -- <folder>` runs each `.sql` file of the folder alone in an empty database in memory, through the SQLite Node carries (`node:sqlite`), and sets the tables and views its `main` schema then holds beside the reader's declarations; `--write` keeps the answer as the folder's `expected/sqlite-schema.json`, each source named with its digest, for `sqlite-oracle.test.ts` to hold the reader to without a database.

### Notes
- Made on 2026-11-21, when this repository's own SQLite migration, `CREATE TABLE IF NOT EXISTS artifacts (`, was found read as no table at all ([the record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/readers-batch/README.md)).
- A `TEMP` object, which SQLite keeps in `temp`, and the tables SQLite makes to hold a virtual table (`pragma_table_list`'s `shadow`) are no objects of the script; indexes and triggers, which the reader gives no symbol, are not graded.
- SQLite's spelling alone: no engine or parser of MySQL's or PostgreSQL's was at hand, and their scripts SQLite refuses.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Grades what the SQL reader says a script creates against SQLite itself: each `.sql` file of a folder is run alone in
an empty database in memory (`node:sqlite`, the SQLite that Node carries), and what the database then holds is set
beside the reader's declarations. A table or a view of the main schema is an object the script creates; one of the
temporary schema (`CREATE TEMP TABLE`) lives only as long as the connection, as T-SQL's `#name` does, and is none;
a virtual table is a table, and the tables SQLite makes to hold it (`docs_data` beside an FTS5 table `docs`) are
SQLite's own (`pragma_table_list`'s `shadow`). Indexes and triggers, which the reader gives no symbol, are not
graded. A script SQLite refuses is named, and its objects up to the refusal are what it holds.

SQLite's spelling is one of three the T-SQL and PL/SQL reader meets in real repositories (MySQL's and PostgreSQL's
are the others); this grades SQLite's alone, the one whose engine is at hand without installing anything.

A folder that keeps `expected/sqlite-schema.json` is read from it, so that a test runs no database; `--write` keeps
the record there, each file it was made from named with its digest (`sources.ts`).

Usage:
  npm run oracle:sqlite -- <folder> [--detail]
  npm run oracle:sqlite -- <fixture> --write
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `SqliteFileRecord` {#symbol-sqlitefilerecord}
- Type: interface
- Source: [source](../../../../scripts/oracle/sql-sqlite.ts#L30)

##### `SqliteFileRecord` — Summary
What SQLite held after one script ran: its lasting tables and views, by name as SQLite keeps it, and why it stopped, if it did.

#### `SqliteRecord` {#symbol-sqliterecord}
- Type: interface
- Source: [source](../../../../scripts/oracle/sql-sqlite.ts#L36)

##### `SqliteRecord` — Summary
SQLite's record of a folder: the SQLite that made it, what each script left in its database, and the files it was made from with their digests.

#### `sqliteSources` {#symbol-sqlitesources}
- Type: function
- Source: [source](../../../../scripts/oracle/sql-sqlite.ts#L43)

##### `sqliteSources` — Summary
The folder's SQL files, folder-relative, as the fixture walk lists them.

#### `runSqlite` {#symbol-runsqlite}
- Type: function
- Source: [source](../../../../scripts/oracle/sql-sqlite.ts#L48)

##### `runSqlite` — Summary
Runs each script in a database of its own and reads back what it made.

#### `compareSqlite` {#symbol-comparesqlite}
- Type: function
- Source: [source](../../../../scripts/oracle/sql-sqlite.ts#L74)
- Parameters: `record`: [`SqliteRecord`](#symbol-sqliterecord)

##### `compareSqlite` — Summary
Every way the reader's declarations differ from what SQLite made, in words.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs`
- `node:path` - `path`
- `node:sqlite`
- [`openings.readSql`](../../packages/engine/src/live-docs/openings.ts.mdmd.md#symbol-readsql)
- [`openings.sqlNameParts`](../../packages/engine/src/live-docs/openings.ts.mdmd.md#symbol-sqlnameparts)
- [`fixture.listFixtureFiles`](./fixture.ts.mdmd.md#symbol-listfixturefiles)
- [`sources.sourceDigests`](./sources.ts.mdmd.md#symbol-sourcedigests)
<!-- LIVE-DOC:END Dependencies -->
