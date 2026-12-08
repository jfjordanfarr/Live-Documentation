# `tests/integration/live-docs/link-cli.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/integration/live-docs/link-cli.test.ts`
- File Bytes: 6192
- Generated At: 2026-12-08T20:42:27.525Z

## Authored
### Purpose
Runs the link command as a process, as an agent or a pipeline runs it, over a copy of the TypeScript Rosetta sample with docs generated where a configuration of its own puts them, and holds its output's shape: one line on standard output, the same bytes for the same input, the state under `--json`, and a refusal in one line on standard error with exit 1.

### Notes
- Written with the command on 2026-11-29 ([Turn 1 of that day's record](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-29/2026-11-29.1.record.md#turn-1)).
- The copy's configuration puts the docs under `notes/map` with the extension `.live.md`, so that the command is seen to read the configuration and never this repository's layout.
- That the address opens what it says in the page is [the browser spec's](../../../tests/e2e/link-command.spec.ts.mdmd.md) to hold.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The link command run as a process, as an agent or a pipeline runs it, over the TypeScript Rosetta sample copied with
a configuration that is not this repository's (its docs under `notes/map`, ending `.live.md`), and the docs that
configuration places generated there: one line on standard output, the same bytes for the same input, the state as
the page reads it back from the address under `--json`, and a refusal in one line on standard error with exit 1.
That the address opens what it says in the page itself is held by `tests/e2e/link-command.spec.ts`.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:child_process` - `spawnSync`
- `node:fs`
- `node:path`
- [`liveDocumentationConfig.normalizeLiveDocumentationConfig`](../../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-normalizelivedocumentationconfig)
- [`compressed-url-state.decompressSnapshot`](../../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-decompresssnapshot)
- [`generator.generateLiveDocs`](../../../packages/generator/src/generator.ts.mdmd.md#symbol-generatelivedocs)
- [`fixture.copyFixture`](../../../scripts/oracle/fixture.ts.mdmd.md#symbol-copyfixture)
- `vitest` - `afterAll`, `beforeAll`, `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
