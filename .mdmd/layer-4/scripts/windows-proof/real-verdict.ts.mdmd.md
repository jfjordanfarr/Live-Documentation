# `scripts/windows-proof/real-verdict.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/windows-proof/real-verdict.ts`
- Entry: command `proof:windows:real-verdict` of [`package.json`](../../package.json.mdmd.md)
- File Bytes: 2880
- Generated At: 2026-12-08T20:42:25.893Z

## Authored
### Purpose
Says what the standing run over real repositories found, from its JSON, as annotations a person can read without an account, and ends red when a corpus did not finish with every file mapped or broke its oracle. Written on 2026-12-04 for the Windows job ([Turn 1 of the record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1)).

### Notes
- The run itself exits 0 whenever it wrote its table, which is right for a person reading the table; a job's colour is read first, so this step gives it one.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Says what the standing run over real repositories (`npm run proof:real-repositories`) found, from the JSON it wrote,
as annotations a person can read without an account (`digests.ts` says why), and ends red when a corpus did not
finish cleanly: the run itself exits 0 whenever it wrote its table, which is right for a person reading the table
and wrong for a job whose colour is read first.

  npm run proof:windows:real-verdict -- <real-repositories.json>
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `corpusLine` {#symbol-corpusline}
- Type: function
- Source: [source](../../../../scripts/windows-proof/real-verdict.ts#L18)
- Parameters: `corpus`: [`CorpusResult`](../real-repositories/table.ts.mdmd.md#symbol-corpusresult)

##### `corpusLine` — Summary
One corpus in a few words: how it ended, its time, the files mapped, and what could not be.

#### `corpusClean` {#symbol-corpusclean}
- Type: function
- Source: [source](../../../../scripts/windows-proof/real-verdict.ts#L31)
- Parameters: `corpus`: [`CorpusResult`](../real-repositories/table.ts.mdmd.md#symbol-corpusresult)

##### `corpusClean` — Summary
Whether a corpus finished with every file mapped and its oracle, where it has one, unbroken.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs`
- [`cli.UsageError`](../live-docs/cli.ts.mdmd.md#symbol-usageerror)
- [`cli.runCommand`](../live-docs/cli.ts.mdmd.md#symbol-runcommand)
- [`table.CorpusResult`](../real-repositories/table.ts.mdmd.md#symbol-corpusresult) (type-only)
- [`table.RunReport`](../real-repositories/table.ts.mdmd.md#symbol-runreport) (type-only)
- [`digests.say`](./digests.ts.mdmd.md#symbol-say)
<!-- LIVE-DOC:END Dependencies -->
