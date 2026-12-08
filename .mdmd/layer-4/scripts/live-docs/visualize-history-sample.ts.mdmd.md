# `scripts/live-docs/visualize-history-sample.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/live-docs/visualize-history-sample.ts`
- Entry: command `live-docs:visualize:history-sample` of [`package.json`](../../package.json.mdmd.md)
- File Bytes: 7680
- Generated At: 2026-12-08T20:42:25.461Z

## Authored
### Purpose
Builds controlled history bundles through the real history, generator and static Explorer pipeline: the scripted repository and its window, the rename-collision sample, and a separate growth sample with one then 64 TypeScript files and their configuration. The history control's tests do not depend on this repository's ignored history cache.

### Notes
- Built 2026-10-18 for ticket C4 of [the change-over-time plan](../../../../.mdmd/layer-3/change-over-time.mdmd.md#open-questions), so that `tests/e2e/history-scrubber.spec.ts` does not depend on this repository's own history, which CI does not compute. `npm run live-docs:visualize:history-sample` writes `dist/explorer/samples/history/` and `dist/explorer/samples/history-window/`, and `npm run test:e2e` runs it before Playwright, beside the estate sample's build. The repository is built in a temporary folder by `tests/integration/live-docs/scripted-repository.ts` and removed when the build is done.
- `--collision-output` (2026-10-18) builds the second script's bundle, the rename onto a dead file's path, beside the first script's whole history and its window; one build function serves all three.
- `--growth-output` (November 8, 2026) builds a separate two-commit history dated January 1 and December 1, growing one root-level TypeScript file into a 64-file import chain. The configuration remains part of the normal lens, so canonical membership grows from two to 65 documents. The camera-follow regression keeps its greater-than-tenfold growth, framing and manual-gesture assertions without depending on a machine's repository-history cache. The original samples are unchanged.
- `--veil-output` (2026-11-11, [Turn 6 of the November 10 record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-10/2026-11-10.1.record.md#turn-6)) builds the veiling sample (`veilScript`, sized since 2026-11-22 from the product's own budget of files drawn within skins, `DRAWN_FILES`, so that it veils whatever that becomes) at `dist/explorer/samples/history-veil`. Measured on a quiet machine, it adds 30 seconds to `npm run live-docs:visualize:history-sample` (53.9 s without it, 83.9 s with it), when the sample was 1,061 files; at the budget of 2,048 it is 2,081, and the time was not measured again.
- Since 2026-11-12 `--help` prints the usage, where it died with a stack trace, and a refused argument ends through `runCommand` in [cli.ts](cli.ts.mdmd.md).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Builds the static Explorer over the scripted repository of the
history command's integration test, with its history computed, so that the
history control can be looked at and tested over a sequence that is not this
repository's own and is the same on every machine (2026-10-18). The whole
history and a window of its last commits share one repository; separate
repositories exercise a rename collision, large growth and, since 2026-11-11, a picture
large enough to veil. Each temporary
repository is removed when its bundles are built.

## Usage

```bash
npm run live-docs:visualize:history-sample
npx tsx --tsconfig ./tsconfig.base.json scripts/live-docs/visualize-history-sample.ts --output dist/explorer/samples/history --window-output dist/explorer/samples/history-window --window 4 --collision-output dist/explorer/samples/history-collision --growth-output dist/explorer/samples/history-growth --veil-output dist/explorer/samples/history-veil
```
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
- [`liveDocumentationConfig.normalizeLiveDocumentationConfig`](../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-normalizelivedocumentationconfig)
- [`forceGraphShells.DRAWN_FILES`](../../packages/explorer/src/client/views/forceGraphShells.ts.mdmd.md#symbol-drawn_files)
- [`staticBuilder.buildStaticExplorer`](../../packages/explorer/src/shared/staticBuilder.ts.mdmd.md#symbol-buildstaticexplorer)
- [`generator.generateLiveDocs`](../../packages/generator/src/generator.ts.mdmd.md#symbol-generatelivedocs)
- [`computeHistory`](../../packages/generator/src/history/computeHistory.ts.mdmd.md#symbol-computehistory)
- [`cli.UsageError`](./cli.ts.mdmd.md#symbol-usageerror)
- [`cli.optionValue`](./cli.ts.mdmd.md#symbol-optionvalue)
- [`cli.runCommand`](./cli.ts.mdmd.md#symbol-runcommand)
- [`scripted-repository.COLLISION_CONFIG`](../../tests/integration/live-docs/scripted-repository.ts.mdmd.md#symbol-collision_config)
- [`scripted-repository.COLLISION_SCRIPT`](../../tests/integration/live-docs/scripted-repository.ts.mdmd.md#symbol-collision_script)
- [`scripted-repository.GROWTH_CONFIG`](../../tests/integration/live-docs/scripted-repository.ts.mdmd.md#symbol-growth_config)
- [`scripted-repository.GROWTH_SCRIPT`](../../tests/integration/live-docs/scripted-repository.ts.mdmd.md#symbol-growth_script)
- [`scripted-repository.SCRIPT`](../../tests/integration/live-docs/scripted-repository.ts.mdmd.md#symbol-script)
- [`scripted-repository.SCRIPTED_CONFIG`](../../tests/integration/live-docs/scripted-repository.ts.mdmd.md#symbol-scripted_config)
- [`scripted-repository.ScriptedCommit`](../../tests/integration/live-docs/scripted-repository.ts.mdmd.md#symbol-scriptedcommit) (type-only)
- [`scripted-repository.VEIL_CONFIG`](../../tests/integration/live-docs/scripted-repository.ts.mdmd.md#symbol-veil_config)
- [`scripted-repository.buildRepository`](../../tests/integration/live-docs/scripted-repository.ts.mdmd.md#symbol-buildrepository)
- [`scripted-repository.veilScript`](../../tests/integration/live-docs/scripted-repository.ts.mdmd.md#symbol-veilscript)
<!-- LIVE-DOC:END Dependencies -->
