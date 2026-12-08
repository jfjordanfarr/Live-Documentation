# `tests/integration/live-docs/real-repositories.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/integration/live-docs/real-repositories.test.ts`
- File Bytes: 5031
- Generated At: 2026-12-08T22:32:20.732Z

## Authored
### Purpose
Holds the standing run over real repositories to the tool it runs: over a small folder made in a temporary place, with a UTF-16 script, a Windows-1252 script, a file that is not text, a kind no reader reads, a document and a file its own ignore file leaves out, the run's scan of one folder (`scripts/real-repositories/scan.ts`) must read from the two commands' own output what each of those is, and must leave the folder as it found it.

### Notes
- The run learns what happened only from what the commands print for a person, so this is the case that fails when that wording changes; the unit cases beside the run's files read copies of the lines. Built on 2026-11-27 with the run ([the first table](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/real-repositories/README.md)).
- It runs the two commands through npm as the run does, about three seconds, and fetches nothing.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The standing run's scan of one folder, end to end, over a small folder made here: the two commands a stranger
types, run as child processes, and what the run reads of their output. The run learns what happened only from the
lines the tool prints for a person, so this holds that reading to the tool itself: a line whose wording changed
would leave a count at nothing here. It also holds that the scan writes nothing into the folder it maps.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs`
- `node:os`
- `node:path`
- [`scan.ScanFacts`](../../../scripts/real-repositories/scan.ts.mdmd.md#symbol-scanfacts) (type-only)
- [`scan.scanFolder`](../../../scripts/real-repositories/scan.ts.mdmd.md#symbol-scanfolder)
- `vitest` - `afterAll`, `beforeAll`, `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
