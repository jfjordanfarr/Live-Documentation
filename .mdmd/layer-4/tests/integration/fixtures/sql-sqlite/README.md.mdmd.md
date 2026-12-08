# `tests/integration/fixtures/sql-sqlite/README.md`

## Metadata
- Layer: 4
- Archetype: document
- Code Path: `tests/integration/fixtures/sql-sqlite/README.md`
- File Bytes: 1268
- Generated At: 2026-12-08T22:05:40.957Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The SQL reader's fixture for SQLite's spellings of what a script creates, which T-SQL, the dialect the reader was written to, does not write: `CREATE … IF NOT EXISTS`, `DROP … IF EXISTS`, `TEMP` and `TEMPORARY` objects, names quoted in backticks, double quotes and brackets, a virtual table, a table made from a query, and a trigger written with its timing before its table, whose body ends at its `END`. `expected/sqlite-schema.json` is what SQLite itself held after running each script alone in an empty database in memory (`scripts/oracle/sql-sqlite.ts`, through `node:sqlite`); the test `sqlite-oracle.test.ts` holds the reader to it without running a database. Made on 2026-11-21 ([the record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/readers-batch/README.md)).
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `sql-sqlite` {#symbol-sql-sqlite}
- Type: heading
- Source: [source](../../../../../../tests/integration/fixtures/sql-sqlite/README.md#L1)

##### `sql-sqlite` — Summary
The SQL reader's fixture for SQLite's spellings of what a script creates, which T-SQL, the dialect the reader was written to, does not write: `CREATE … IF NOT EXISTS`, `DROP … IF EXISTS`, `TEMP` and `TEMPORARY` objects, names quoted in backticks, double quotes and brackets, a virtual table, a table made from a query, and a trigger written with its timing before its table, whose body ends at its `END`. `expected/sqlite-schema.json` is what SQLite itself held after running each script alone in an empty database in memory (`scripts/oracle/sql-sqlite.ts`, through `node:sqlite`); the test `sqlite-oracle.test.ts` holds the reader to it without running a database. Made on 2026-11-21 (the record).
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
