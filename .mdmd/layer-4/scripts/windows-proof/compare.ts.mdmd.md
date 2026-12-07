# `scripts/windows-proof/compare.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/windows-proof/compare.ts`
- Entry: command `proof:windows:compare` of [`package.json`](../../package.json.mdmd.md)
- File Bytes: 6550
- Generated At: 2026-12-07T05:04:56.488Z

## Authored
### Purpose
The last step of the proof on Windows: every leg's digests gathered from the run's artifacts and held to one another, so that a folder gives the same stored form on Windows as on Linux, and in Edge as in Chromium. Written on 2026-12-04 for the Windows job ([Turn 1 of the record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1)).

### Notes
- A folder only one leg scanned is listed as such and fails nothing, so a leg that did not run (the real repositories on a push) leaves its folders out of the comparison rather than failing it; nothing compared at all fails.
- `--expect <label>` names a leg the run must have: a leg that never ran writes nothing and the others would agree without it, so the workflow names its five legs and a missing one is an error. Added after an independent read of the workflow found that a missing Edge leg would have passed in silence ([the builder's account](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/windows-proof/README.md#an-independent-read-of-the-workflow)).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `IncompleteLeg` {#symbol-incompleteleg}
- Type: interface
- Source: [source](../../../../scripts/windows-proof/compare.ts#L17)

##### `IncompleteLeg` — Summary
An expected leg that wrote some digests, but left out committed sample folders another leg of its kind scanned.

#### `incompleteExpectedLegs` {#symbol-incompleteexpectedlegs}
- Type: function
- Source: [source](../../../../scripts/windows-proof/compare.ts#L31)
- Returns: [`IncompleteLeg`](#symbol-incompleteleg)[]

##### `incompleteExpectedLegs` — Summary
Finds any expected leg that omitted non-`real/` folders scanned by another leg of the same kind.

Every committed sample folder (under Node, and both chosen and dropped roads in the page) is local and deterministic
on every machine. A leg missing any of them stopped short (for example a browser job that wrote `chosen` digests and
never ran `dropped`, or timed out partway through Edge) and must not report green. External `real/` repositories are
excluded because a transient fetch failure on one OS is already reported by `real-verdict.ts`.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`cli.UsageError`](../live-docs/cli.ts.mdmd.md#symbol-usageerror)
- [`cli.optionValue`](../live-docs/cli.ts.mdmd.md#symbol-optionvalue)
- [`cli.runCommand`](../live-docs/cli.ts.mdmd.md#symbol-runcommand)
- [`digests.DigestFile`](./digests.ts.mdmd.md#symbol-digestfile) (type-only)
- [`digests.DigestKind`](./digests.ts.mdmd.md#symbol-digestkind) (type-only)
- [`digests.compareDigests`](./digests.ts.mdmd.md#symbol-comparedigests)
- [`digests.readDigestFiles`](./digests.ts.mdmd.md#symbol-readdigestfiles)
- [`digests.say`](./digests.ts.mdmd.md#symbol-say)
<!-- LIVE-DOC:END Dependencies -->
