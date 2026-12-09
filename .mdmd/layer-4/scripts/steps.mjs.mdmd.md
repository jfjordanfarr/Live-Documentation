# `scripts/steps.mjs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/steps.mjs`
- File Bytes: 1832
- Generated At: 2026-12-09T00:46:57.245Z

## Authored
### Purpose
The steps of the gate's scripts, shared by `verify.mjs` and `safe-to-commit.mjs`: one command run to completion with its output on the console (`runStep`), and one npm script run that way (`runNpmScript`).

### Notes
- Extracted on 2026-10-18 from the two copies that `verify.mjs` and `safe-to-commit.mjs` had carried since October 2025, under [Turn 11 of the October 17 session](../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-17/2026-10-17.1.record.md#turn-11), the owner's go for a parallelization of the gate. A concurrent runner was built beside these for the browser tests' three bundles, and removed the same night when the gate measured the three builds at 4, 4 and 33 seconds, so that building them at once saved eight seconds; the browser tests themselves stay on one worker by the owner's rule (Turn 12).
- npm is run through the npm that started the script when `npm_execpath` names a JavaScript file, with no shell; otherwise through the platform's npm, which on Windows is a `.cmd` and needs one. That rule (`npmInvocation`) is exported since 2026-11-27, so that the standing run over real repositories (`scripts/real-repositories/scan.ts`) starts the tool's commands the same way rather than by a second copy of it.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Shared step runners (`runStep`, `runNpmScript`, `npmInvocation`) used by
`verify.mjs`, `safe-to-commit.mjs`, and real-repository scan scripts.

Invokes `npm` directly through `process.env.npm_execpath` without a shell
whenever it points to a `.js` entry, falling back to `npm.cmd` with a shell
on Windows otherwise.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `npmInvocation` {#symbol-npminvocation}
- Type: function
- Source: [source](../../../scripts/steps.mjs#L20)

##### `npmInvocation` — Summary
How to run `npm <args>` here: through the npm that started this script when
it is a JavaScript file, so that no shell is involved, else the platform's
npm, which on Windows is a `.cmd` and needs one. Also the standing run over
real repositories' way of starting the tool's commands.

#### `runStep` {#symbol-runstep}
- Type: function
- Source: [source](../../../scripts/steps.mjs#L29)

##### `runStep` — Summary
Runs one command to completion with its output on this console; throws when it fails.

#### `runNpmScript` {#symbol-runnpmscript}
- Type: function
- Source: [source](../../../scripts/steps.mjs#L42)

##### `runNpmScript` — Summary
Runs one npm script as a step: `runNpmScript("Lint", ["run", "lint"])`.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:child_process` - `spawnSync`
<!-- LIVE-DOC:END Dependencies -->
