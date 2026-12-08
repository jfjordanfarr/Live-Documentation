# `scripts/live-docs/history.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/live-docs/history.ts`
- Entry: command `live-docs:history` of [`package.json`](../../package.json.mdmd.md)
- File Bytes: 12632
- Generated At: 2026-12-08T20:42:25.359Z

## Authored
### Purpose
`npm run live-docs:history`: the history command's CLI, its sampling options, the pool's size and the removal of other lenses' caches, and `--json`, which prints the sequence's head and one line per step with its paths written out.

### Notes
- Written 2026-10-17 for C1 of [the plan](../../../../.mdmd/layer-3/change-over-time.mdmd.md). The npm script passes no `--config`, so that a run over another repository (`--workspace`) reads that repository's own configuration or the shipped defaults, never this one's (scenario 15, a stranger's repository, cold); the other commands' scripts followed on 2026-11-12.
- Until 2026-11-19 the pool was two processes on a machine of 8 GiB or less, the plan's budget for the owner's machine, and otherwise one fewer than the processors, at most three, as the probe ran.
- `--every` counts commits and takes `--step commit`; `--no-authors` leaves the names out of a sequence that will travel (C8, closed 2026-10-17). Progress goes to stderr; the summary line, or the JSON lines, to stdout.
- A reader that closes the pipe early, as `head` does over `--json`, ends the listing quietly ([cli.ts](cli.ts.mdmd.md), 2026-10-18).
- Since 2026-11-12 `-h` prints the usage as `--help` does, and a refused argument ends through `runCommand` in [cli.ts](cli.ts.mdmd.md), one line with the command that lists the options.
- Since 2026-11-19 ([Turn 37 of November 18](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-37), "How do we mitigate these costs and risks?") the pool's default is the history command's (`poolSize`), from the machine's memory and processors and the peak a summarizing process last took, in place of two processes under 8 GiB and else at most three; `--remove-superseded` removes the caches of other lenses, which every run lists with their sizes; and the summary line says the wall clock, the pool, the largest process's peak and the cache's size.

- Since 2026-11-20 ([the record of making a run fast](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/history-rebuild-fast/README.md)) `--rederive` derives every step of the sequence from the summaries, where a run otherwise goes on from the sequence the last run wrote when the line has only grown.
- Since the evening of 2026-11-20 ([the decision](../../../../.mdmd/layer-3/architectural-decisions.mdmd.md#a-worker-summarizes-one-commit-unless-asked-to-keep-going-recorded-2026-11-20)) `--keep-workers` lets a worker go on from one commit to the next, as every worker did for most of that day; off by default, since a summary may then depend on the worker for a file nested hundreds of levels deep, and its help says it is not for a history that is kept. Its summaries are kept under a lens of their own. After that change's review, the same evening, the closing line says on every run whose lens keeps workers that its summaries were made so (`KEPT_WORKERS`), a run that regenerates nothing included, since the pool's own line is said only where it regenerates; with `--json` the words go to stderr.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Live Documentation history CLI: a repository's history regenerated under
one lens and written as one sequence beside the graph index.

Usage: npm run live-docs:history -- [options]
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:process` - `process`
- [`format.HistorySequence`](../../packages/engine/src/live-docs/history/format.ts.mdmd.md#symbol-historysequence) (type-only)
- [`format.Sampling`](../../packages/engine/src/live-docs/history/format.ts.mdmd.md#symbol-sampling) (type-only)
- [`sequence.changeAt`](../../packages/engine/src/live-docs/history/sequence.ts.mdmd.md#symbol-changeat)
- [`sequence.headOf`](../../packages/engine/src/live-docs/history/sequence.ts.mdmd.md#symbol-headof)
- [`computeHistory.HistoryStopped`](../../packages/generator/src/history/computeHistory.ts.mdmd.md#symbol-historystopped)
- [`computeHistory`](../../packages/generator/src/history/computeHistory.ts.mdmd.md#symbol-computehistory)
- [`computeHistory.formatBytes`](../../packages/generator/src/history/computeHistory.ts.mdmd.md#symbol-formatbytes)
- [`cli.UsageError`](./cli.ts.mdmd.md#symbol-usageerror)
- [`cli.endQuietlyWhenThePipeCloses`](./cli.ts.mdmd.md#symbol-endquietlywhenthepipecloses)
- [`cli.optionValue`](./cli.ts.mdmd.md#symbol-optionvalue)
- [`cli.runCommand`](./cli.ts.mdmd.md#symbol-runcommand)
- [`cli.typedPath`](./cli.ts.mdmd.md#symbol-typedpath)
- [`cli.workspaceFolder`](./cli.ts.mdmd.md#symbol-workspacefolder)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/architectural-decisions.mdmd.md`](../../../layer-3/architectural-decisions.mdmd.md)
- [`.mdmd/layer-3/change-over-time.mdmd.md`](../../../layer-3/change-over-time.mdmd.md)
<!-- LIVE-DOC:END Cited By -->
