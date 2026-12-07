# `scripts/ci-status.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `scripts/ci-status.test.ts`
- File Bytes: 6290
- Generated At: 2026-12-07T05:04:55.577Z

## Authored
### Purpose
Holds [the reader of GitHub's runs](./ci-status.mjs.mdmd.md) to its verdicts without the network: which remotes are GitHub's, what counts as green, red or unfinished, how long `main` has been red, and what a red workflow's report names.

### Notes
- Written on 2026-12-04 with the script ([Turn 1 of the December 4 session](../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1)). Its runs, jobs and annotations are shaped as the API gave them for the red runs of `e914bb486`, including that run's two identical failure annotations, which the report names once.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`ci-status.reportOf`](./ci-status.mjs.mdmd.md#symbol-reportof)
- [`ci-status.repositoryOf`](./ci-status.mjs.mdmd.md#symbol-repositoryof)
- [`ci-status.stateOf`](./ci-status.mjs.mdmd.md#symbol-stateof)
- [`ci-status.streakOf`](./ci-status.mjs.mdmd.md#symbol-streakof)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
