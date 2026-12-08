# `tests/integration/fixtures/include-dirs/src/app/main.cpp`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/fixtures/include-dirs/src/app/main.cpp`
- Entry: program [`main`](#symbol-main)
- File Bytes: 531
- Generated At: 2026-12-08T20:42:27.153Z

## Authored
### Purpose
The fixture's program: three quoted includes found three different ways (a sibling, `-I include`, `-I .`) and one system include.

### Notes
- Calls one function from each header so that the compiler records every include.
- Part of the include-directories fixture written 2026-10-16 to tell the include rules apart against the compiler ([the probe](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-16/Probes/include-rules/README.md)); `tests/integration/live-docs/include-dirs.test.ts` keeps the chosen rule to it.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The program. Each quoted include is found a different way: util.hpp beside
this file, core/engine.hpp through -I include, src/shared/log.hpp through
-I . (the workspace root). README.md lists what each resolution rule makes of them.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `main` {#symbol-main}
- Type: function
- Source: [source](../../../../../../../../tests/integration/fixtures/include-dirs/src/app/main.cpp#L9)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`engine.engine_run`](../../include/core/engine.hpp.mdmd.md#symbol-engine_run)
- [`util.app_util`](./util.hpp.mdmd.md#symbol-app_util)
- [`log.log_line`](../shared/log.hpp.mdmd.md#symbol-log_line)
- `vector`
<!-- LIVE-DOC:END Dependencies -->
