# `tests/integration/fixtures/include-dirs/extra/core/engine.hpp`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/fixtures/include-dirs/extra/core/engine.hpp`
- File Bytes: 341
- Generated At: 2026-12-08T20:42:27.144Z

## Authored
### Purpose
A second decoy with the tail `core/engine.hpp`, in a directory that sorts before `include/`, declaring `extra_engine_run()`. Nothing includes it.

### Notes
- Added so that a greedy rule breaking ties alphabetically is caught picking it; it was, twice, in the probe.
- Part of the include-directories fixture written 2026-10-16 to tell the include rules apart against the compiler ([the probe](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-16/Probes/include-rules/README.md)); `tests/integration/live-docs/include-dirs.test.ts` keeps the chosen rule to it.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
A second decoy with the same tail as the real header, core/engine.hpp, in a
directory that sorts before include/. The compiler never sees it: no -I
names extra/, and nothing includes it. A rule that matches by tail alone and
breaks ties alphabetically picks this file for "core/engine.hpp".
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `extra_engine_run` {#symbol-extra_engine_run}
- Type: function
- Source: [source](../../../../../../../../tests/integration/fixtures/include-dirs/extra/core/engine.hpp#L7)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
