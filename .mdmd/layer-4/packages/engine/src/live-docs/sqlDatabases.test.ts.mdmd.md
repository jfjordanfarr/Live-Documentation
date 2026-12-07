# `packages/engine/src/live-docs/sqlDatabases.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/engine/src/live-docs/sqlDatabases.test.ts`
- File Bytes: 3795
- Generated At: 2026-12-07T05:04:52.222Z

## Authored
### Purpose
Holds `sqlDatabases.ts`'s reading of a SQL Server database project to the scripts SQL Server's tools would build from it. An SDK-style project takes every script under its folder except those it removes, `bin` and `obj` excluded, and keeps its post-deployment script. An older project takes only its listed items.

### Notes
- Written on 2026-12-04 with `sqlDatabases.ts`, for the brief of [the day's record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1). The rule the listing serves is tested in `adapters/sql.test.ts`; [the measurement](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/sql-database-bounds/README.md) says why it is this rule.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`sqlDatabases.projectScripts`](./sqlDatabases.ts.mdmd.md#symbol-projectscripts)
- [`sqlDatabases.sqlcmdIncludes`](./sqlDatabases.ts.mdmd.md#symbol-sqlcmdincludes)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
