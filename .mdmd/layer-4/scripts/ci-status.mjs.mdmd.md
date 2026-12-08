# `scripts/ci-status.mjs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/ci-status.mjs`
- Entry: command `ci:status` of [`package.json`](../package.json.mdmd.md)
- File Bytes: 7578
- Generated At: 2026-12-08T20:42:25.080Z

## Authored
### Purpose
Says whether GitHub's workflows passed for one commit, by workflow, job and failed step, read from GitHub's public API without credentials: the check root runs after the owner pushes `main` (`npm run ci:status`, or `npm run ci:status -- <commit>`). For a red workflow it also says since which push `main` has been red and which push was its last green one. Its use and exit codes are in [the internal tooling reference](../../layer-2/internal-tooling.mdmd.md#after-a-push-npm-run-cistatus).

### Notes
- Written on 2026-12-04 ([Turn 1 of the December 4 session](../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1)), when root found by hand, with the same runs and jobs endpoints, that every push to `main` from 2026-11-29 had failed CI and the Pages build and nobody had read them ([the probe](../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/public-ci-red/README.md)).
- It reads the commit `main` is at from GitHub rather than from the local `main` or `origin/main`, which may not have been fetched since the owner pushed. It makes only the calls a verdict needs: the jobs of runs that are not green, the annotations of jobs that are red, and the last hundred push runs on `main` only when something is red, so a report stays within the sixty unauthenticated calls an hour GitHub allows one address.
- A cancelled run (CI cancels a run when a newer push replaces it) is neither green nor red: it judged nothing, so the verdict is unfinished and the newer commit is the one to read. A run, job or step skipped by its workflow's conditions counts as green.
- It sends no token even when one is in the environment, so that it never carries a credential anywhere; the jobs' logs, which need one, are left to a fresh checkout running the failed step's command.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Says whether GitHub's workflows passed for one commit, by workflow, job and step, read from GitHub's public API
without credentials: `node scripts/ci-status.mjs [<commit>]`, or `npm run ci:status -- [<commit>]`. With no commit
it asks GitHub which commit `main` is at now. A red workflow also says since which push to `main` it has been red
and which was its last green one.

Exit codes: 0 every workflow green; 1 any red; 2 none red but some not finished (queued, running or cancelled) or
no runs found yet; 3 GitHub could not be asked (no network, the hourly limit of unauthenticated calls, or a
repository that is not on GitHub).

Written on 2026-12-04, after every push to `main` from 2026-11-29 had failed CI and the Pages build for five days
and nobody had read the runs.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `repositoryOf` {#symbol-repositoryof}
- Type: function
- Source: [source](../../../scripts/ci-status.mjs#L22)

##### `repositoryOf` — Summary
`owner/name` of a GitHub remote, from its https or ssh URL; null for any other host.

#### `stateOf` {#symbol-stateof}
- Type: function
- Source: [source](../../../scripts/ci-status.mjs#L28)

##### `stateOf` — Summary
Green, red or pending, for a run, job or step by its status and conclusion as the API gives them.

#### `streakOf` {#symbol-streakof}
- Type: function
- Source: [source](../../../scripts/ci-status.mjs#L45)

##### `streakOf` — Summary
Since which push to `main` a workflow has been red, and its last green push before that, from the push runs on
`main` newest first. Runs not finished or cancelled are passed over, as they judged nothing.

#### `reportOf` {#symbol-reportof}
- Type: function
- Source: [source](../../../scripts/ci-status.mjs#L68)

##### `reportOf` — Summary
The report of one commit's workflows: its lines and its verdict. `jobs` maps a run's id to its jobs, `annotations`
a job's id to its check run's annotations; both are given only for runs and jobs that are not green.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:child_process` - `execFileSync`
- `node:fs` - `fs`
- `node:url` - `pathToFileURL`
<!-- LIVE-DOC:END Dependencies -->
