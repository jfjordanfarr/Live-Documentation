# `scripts/windows-proof/compare.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/windows-proof/compare.ts`
- Generated At: 2026-12-04T04:34:15.360Z

## Authored
### Purpose
The last step of the proof on Windows: every leg's digests gathered from the run's artifacts and held to one another, so that a folder gives the same stored form on Windows as on Linux, and in Edge as in Chromium. Written on 2026-12-04 for the Windows job ([Turn 1 of the record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1)).

### Notes
- A folder only one leg scanned is listed as such and fails nothing, so a leg that did not run (the real repositories on a push) leaves its folders out of the comparison rather than failing it; nothing compared at all fails.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`cli.UsageError`](../live-docs/cli.ts.mdmd.md#symbol-usageerror)
- [`cli.runCommand`](../live-docs/cli.ts.mdmd.md#symbol-runcommand)
- [`digests.compareDigests`](./digests.ts.mdmd.md#symbol-comparedigests)
- [`digests.readDigestFiles`](./digests.ts.mdmd.md#symbol-readdigestfiles)
- [`digests.say`](./digests.ts.mdmd.md#symbol-say)
<!-- LIVE-DOC:END Dependencies -->
