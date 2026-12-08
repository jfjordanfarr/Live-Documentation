# `tests/page-scan/compare.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/page-scan/compare.ts`
- File Bytes: 4851
- Generated At: 2026-12-08T20:42:28.585Z

## Authored
### Purpose
How the check compares the page's output with Node's, every file whole (the same, written by one side alone, or differing, told by its first differing line and the count of differing lines), and how it holds what it finds to the ledger `differences.json`: a difference not listed fails, and so does a listed one no longer found.

### Notes
- Written on 2026-11-21 for the standing check that the engine runs in a browser page ([the November 21 record, Turn 2](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/2026-11-21.1.record.md#turn-2)), where the owner asked for the tool as one HTML page that scans a folder and as a command line, both from one engine. It makes permanent the probe of 2026-11-19 ([its README](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/execution-surface/README.md)), whose page had stopped building two days later with nothing to say so; what the check found on its first runs is [the page check's evidence](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/page-check/README.md).
- Both runs are given the same clock, so the `Generated At` lines are compared like every other line rather than set aside.
- Since 2026-11-22 it also finds the files the page's scan read more than once and holds them to the ledger's `readMoreThanOnce` by the same rule, so that the engine's promise to read each file once in a run is held, not only observed.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
How the standing check compares what the page wrote with what Node wrote for the same folder, and how it holds the
differences found to the committed ledger (`differences.json`). Every file of both is compared whole: a file is the
same, or written by one side alone, or differs, and a file that differs is told by its first differing line. The
ledger can only shrink truthfully: a difference not in it fails the check, and so does an entry of it that no longer
occurs.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Difference` {#symbol-difference}
- Type: interface
- Source: [source](../../../../tests/page-scan/compare.ts#L10)

##### `Difference` — Summary
One way the page's output differs from Node's for one file.

#### `LedgerEntry` {#symbol-ledgerentry}
- Type: interface
- Source: [source](../../../../tests/page-scan/compare.ts#L21)
- Extends: [`Difference`](#symbol-difference)

##### `LedgerEntry` — Summary
An entry of the ledger: a difference as found, and what is known of it.

#### `differencesBetween` {#symbol-differencesbetween}
- Type: function
- Source: [source](../../../../tests/page-scan/compare.ts#L32)
- Returns: [`Difference`](#symbol-difference)[]

##### `differencesBetween` — Summary
Every difference between the files each side wrote, each keyed by its path relative to the scanned folder.

#### `MultipleRead` {#symbol-multipleread}
- Type: interface
- Source: [source](../../../../tests/page-scan/compare.ts#L58)

##### `MultipleRead` — Summary
A file the page's scan read more than once, which the engine promises it never does (each file once per run, through
the host: `packages/engine/src/tooling/workspaceFiles.ts`); a ledger's entry of one adds why it is known.

#### `MultipleReadEntry` {#symbol-multiplereadentry}
- Type: interface
- Source: [source](../../../../tests/page-scan/compare.ts#L64)
- Extends: [`MultipleRead`](#symbol-multipleread)

#### `readMoreThanOnce` {#symbol-readmorethanonce}
- Type: function
- Source: [source](../../../../tests/page-scan/compare.ts#L71)
- Returns: [`MultipleRead`](#symbol-multipleread)[]

##### `readMoreThanOnce` — Summary
The files read more than once, from a count of reads by file, in path order.

#### `readsHeldToLedger` {#symbol-readsheldtoledger}
- Type: function
- Source: [source](../../../../tests/page-scan/compare.ts#L76)

##### `readsHeldToLedger` — Summary
The files read more than once that the ledger does not list for the fixture, and its entries for it no longer found.

#### `heldToLedger` {#symbol-heldtoledger}
- Type: function
- Source: [source](../../../../tests/page-scan/compare.ts#L87)

##### `heldToLedger` — Summary
The differences found that the ledger does not list for the fixture, and the ledger's entries for it no longer found.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
