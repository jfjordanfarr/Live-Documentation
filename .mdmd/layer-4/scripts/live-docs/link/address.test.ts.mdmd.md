# `scripts/live-docs/link/address.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `scripts/live-docs/link/address.test.ts`
- File Bytes: 19465
- Generated At: 2026-12-08T20:42:25.433Z

## Authored
### Purpose
Holds the link command's mapping from options to the page's state, and each of its refusals word for word, over the docs of a small workspace generated in a temporary folder.

### Notes
- Written with the command on 2026-11-29 ([Turn 1 of that day's record](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-29/2026-11-29.1.record.md#turn-1)).
- The workspace's configuration puts its docs under `docs/mirror` with the extension `.md`, not this repository's layout, so that a name is resolved through the configuration; one case names a file by its Live Doc's path there.
- It holds two symbols of one name and two kinds (`Widget (interface)`, `Widget (function)`) for the refusal of a bare name both answer to, and a file that exposes none.
- The state each case expects is read back from the address with the page's own reader, `decompressSnapshot`, so that what is compared is what the page will read. That the page then shows it is [the browser spec's](../../../tests/e2e/link-command.spec.ts.mdmd.md) to hold.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The link command's mapping from a command line to the page's state, and its refusals, over the docs of a small
workspace generated with a configuration that is not this repository's (its docs under `docs/mirror`, ending
`.md`), so that a name is resolved through the configuration and never through this repository's layout. The
address is read back with the page's own reader, which is what the page will see.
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
- [`LiveDocumentationConfig`](../../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-livedocumentationconfig) (type-only)
- [`liveDocumentationConfig.normalizeLiveDocumentationConfig`](../../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-normalizelivedocumentationconfig)
- [`graph.LiveDocGraph`](../../../packages/engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph) (type-only)
- [`graphFiles.readLiveDocGraph`](../../../packages/engine/src/live-docs/graphFiles.ts.mdmd.md#symbol-readlivedocgraph)
- [`layout-presets.layoutSettingsOf`](../../../packages/explorer/src/client/layout-presets.ts.mdmd.md#symbol-layoutsettingsof)
- [`compressed-url-state.decompressSnapshot`](../../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-decompresssnapshot)
- [`local-storage.getDefaultTuning`](../../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-getdefaulttuning)
- [`retained-state.retainedKey`](../../../packages/explorer/src/client/views/retained-state.ts.mdmd.md#symbol-retainedkey)
- [`generator.generateLiveDocs`](../../../packages/generator/src/generator.ts.mdmd.md#symbol-generatelivedocs)
- [`cli.UsageError`](../cli.ts.mdmd.md#symbol-usageerror)
- [`address.addressOf`](./address.ts.mdmd.md#symbol-addressof)
- [`address.parseLinkArgs`](./address.ts.mdmd.md#symbol-parselinkargs)
- [`address.snapshotOf`](./address.ts.mdmd.md#symbol-snapshotof)
- [`address.stateOf`](./address.ts.mdmd.md#symbol-stateof)
- `vitest` - `afterAll`, `beforeAll`, `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
