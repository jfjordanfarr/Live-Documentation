# `tests/integration/live-docs/powershell-judged.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/integration/live-docs/powershell-judged.test.ts`
- File Bytes: 10459
- Generated At: 2026-12-08T20:42:27.553Z

## Authored
### Purpose
Holds the PowerShell reader to the one independent truth held for its rule on real code: the 222 wires two judges read by hand on 2026-11-19 ([the table](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/powershell-wires/samples.md)). Each corpus's skeleton is written from the extract and read by the reader; a true wire must be drawn and a false one not, and every row where the reader of today differs stands in a register by its cause, so that a difference mended in silence, or a new one, fails.

### Notes
- Seen red by flipping two verdicts and by dropping one load from the extract before it was green; the six differences and their causes are in [the record](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Probes/powershell-extract/README.md).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The PowerShell reader held to the hand reading of 2026-11-19: 222 wires, each a call at a line of one file claimed
to reach a function another file defines, judged in the source by two readers who agreed on every one
(`AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/powershell-wires/samples.md`). That reading is the
one independent truth held for the reader's rule, "loaded, else unique", on real code; the parser-record tests grade
the reader against the same rule written a second time, which a wrong rule passes on both sides.

The four corpora are public repositories this one does not hold. Their extract
(`fixtures/powershell-judged/extract.json`, written by `scripts/oracle/powershell-judged.ts`, the owner's permission
of 2026-11-22) keeps each file a wire's answer rests on, with only its paths, the functions it defines, the judged
calls and its loads, each at its line. Each corpus's skeleton is written from it into a folder of its own and the
reader reads every calling file there, the skeleton's files its index, as the generator would have it read them. A
true wire is to be drawn, a false one not; an arguable one is pinned to what the reader draws today.

Where the reader of today and the judges differ, the row is in the register below by its cause, as the oracle
tests hold their measured misses: a difference mended in silence, or a new one, fails the test until the register
says so. The reader is not mended here, and no row is dropped.

What a skeleton cannot show: the reader's reading of a load as the corpus writes it, since each load is written
again plainly. On the corpora's own text the reader misses one more true wire, #60 (AL-Go's `CommentPublishing.ps1`
calling `Test-GlobMatch` of `FindingPlacement.ps1`), because its grammar reads with an error the module that loads
both files in a loop; here that load is plain and the wire is drawn.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs`
- `node:os` - `os`
- `node:path` - `path`
- [`powershell.powershellAdapter`](../../../packages/engine/src/live-docs/adapters/powershell.ts.mdmd.md#symbol-powershelladapter)
- [`powershell-judged.JudgedExtract`](../../../scripts/oracle/powershell-judged.ts.mdmd.md#symbol-judgedextract) (type-only)
- [`powershell-judged.skeletonText`](../../../scripts/oracle/powershell-judged.ts.mdmd.md#symbol-skeletontext)
- [`powershell-judged.writeSkeleton`](../../../scripts/oracle/powershell-judged.ts.mdmd.md#symbol-writeskeleton)
- [`powershell-verdicts.readVerdicts`](../../../scripts/oracle/powershell-verdicts.ts.mdmd.md#symbol-readverdicts)
- `vitest` - `afterAll`, `beforeAll`, `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
