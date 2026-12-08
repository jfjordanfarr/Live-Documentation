# `scripts/live-docs/link.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/live-docs/link.ts`
- Entry: command `live-docs:link` of [`package.json`](../../package.json.mdmd.md)
- File Bytes: 7673
- Generated At: 2026-12-08T20:42:25.426Z

## Authored
### Purpose
The `live-docs:link` command: prints the Explorer's address for a Local Map view, its pins included, so that an agent or a pipeline can hand a person a link that opens on their screen what the agent saw. It reads the workspace's docs through its configuration as the other commands do, and leaves the mapping from options to the page's state, and every refusal, to [address.ts](link/address.ts.mdmd.md).

### Notes
- Made on 2026-11-29, after the owner asked to see what the links an agent had given them really open as ([Turn 1 of that day's record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-29/2026-11-29.1.record.md#turn-1)). Seventeen links handed over on 2026-11-27, opened cold, showed ten of them with the pin tray reading "0 pins": each was a file's link minted by a throwaway probe that set a subject and no pin, and the repository's own skill told agents that `?view=local&node=<path>` pins the file, which it does not (the owner, 2026-11-27: "Link loaded without the pin set though"). The parity table had listed the gap as "no command prints an Explorer address".
- One implementation: the address is the page's own share link, written by the page's `compressSnapshot` and read back for `--json` by its `decompressSnapshot`; nothing of the address's form is kept in the command. The owner's rule of 2026-11-21 against two implementations of one problem is why.
- Its output is one line, the address, or under `--json` `{ kind, address, state }`; the same command line prints the same bytes, it asks nothing and opens no connection (the parity document's pipeline table). A refusal is one line on standard error through `runCommand` in [cli.ts](cli.ts.mdmd.md), exit 1.
- That an address opens what the command says is held by the page itself, in [the browser spec](../../tests/e2e/link-command.spec.ts.mdmd.md); the command run as a process is held by [the integration test](../../tests/integration/live-docs/link-cli.test.ts.mdmd.md).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Live Documentation link CLI: prints the Explorer's address for a Local Map view, its pins included, so that an agent
or a pipeline can hand a person a link that opens the same view on their screen. The address is written by the
page's own writer of its address (`addressOf`, over `compressSnapshot`); `--json` gives the address with the view the
page reads back from it.

Usage: npm run live-docs:link -- --pin <path>[#Symbol] [options]
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:process` - `process`
- [`liveDocumentationConfig.DEFAULT_LIVE_DOCUMENTATION_CONFIG`](../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-default_live_documentation_config)
- [`LiveDocumentationConfig`](../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-livedocumentationconfig) (type-only)
- [`liveDocumentationConfig.normalizeLiveDocumentationConfig`](../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-normalizelivedocumentationconfig)
- [`graph.LiveDocGraph`](../../packages/engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph) (type-only)
- [`graphFiles.readLiveDocGraph`](../../packages/engine/src/live-docs/graphFiles.ts.mdmd.md#symbol-readlivedocgraph)
- [`cli.endQuietlyWhenThePipeCloses`](./cli.ts.mdmd.md#symbol-endquietlywhenthepipecloses)
- [`cli.packageVersion`](./cli.ts.mdmd.md#symbol-packageversion)
- [`cli.readConfiguration`](./cli.ts.mdmd.md#symbol-readconfiguration)
- [`cli.runCommand`](./cli.ts.mdmd.md#symbol-runcommand)
- [`cli.workspaceFolder`](./cli.ts.mdmd.md#symbol-workspacefolder)
- [`address.addressOf`](./link/address.ts.mdmd.md#symbol-addressof)
- [`address.parseLinkArgs`](./link/address.ts.mdmd.md#symbol-parselinkargs)
- [`address.snapshotOf`](./link/address.ts.mdmd.md#symbol-snapshotof)
- [`address.stateOf`](./link/address.ts.mdmd.md#symbol-stateof)
- [`storedFormCli.configForStoredForm`](./storedFormCli.ts.mdmd.md#symbol-configforstoredform)
- [`storedFormCli.readStoredFormGraph`](./storedFormCli.ts.mdmd.md#symbol-readstoredformgraph)
<!-- LIVE-DOC:END Dependencies -->
