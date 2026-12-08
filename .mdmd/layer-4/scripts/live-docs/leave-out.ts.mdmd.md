# `scripts/live-docs/leave-out.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/live-docs/leave-out.ts`
- Entry: command `live-docs:leave-out` of [`package.json`](../../package.json.mdmd.md)
- File Bytes: 9442
- Generated At: 2026-12-08T20:42:25.422Z

## Authored
### Purpose
CLI peer (`npm run live-docs:leave-out`) of the scanning page's one-list leave-out screen, running `createLeaveOutSession` over `NODE_FILE_HOST` with `--leave-out`, `--use-gitignore`, `--propose`, `--ignore-case`/`--case-sensitive`, `--explain`, `--write`, and `--json`.

### Notes
Created on `day/2026-11-25` (Turn 4, Track 4; see `2026-11-25.1.record.md`) so agents and CLI users share the exact same one-list leave-out semantics and summary text as the browser page.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
CLI twin of the scanning page's one-list leave-out screen.

Evaluates a workspace against the same {@link createLeaveOutSession} engine
model as the browser scanning page, can seed from discovered `.gitignore` /
`.tfignore` files or evidence-based folder proposals, explain why any path
is kept or left out, save the resulting list, and emit plain text or JSON.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs/promises`
- `node:path` - `path`
- `node:process` - `process`
- [`liveDocumentationConfig.DEFAULT_LIVE_DOCUMENTATION_CONFIG`](../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-default_live_documentation_config)
- [`liveDocumentationConfig.normalizeLiveDocumentationConfig`](../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-normalizelivedocumentationconfig)
- [`discoveryCore.docsRootWithin`](../../packages/engine/src/live-docs/discoveryCore.ts.mdmd.md#symbol-docsrootwithin)
- [`leaveOutModel.LeaveOutFixedGroup`](../../packages/engine/src/tooling/leaveOutModel.ts.mdmd.md#symbol-leaveoutfixedgroup) (type-only)
- [`leaveOutModel.LeaveOutLineGroup`](../../packages/engine/src/tooling/leaveOutModel.ts.mdmd.md#symbol-leaveoutlinegroup) (type-only)
- [`leaveOutModel.OWN_OUTPUT`](../../packages/engine/src/tooling/leaveOutModel.ts.mdmd.md#symbol-own_output)
- [`leaveOutModel.createFileHostLeaveOutSource`](../../packages/engine/src/tooling/leaveOutModel.ts.mdmd.md#symbol-createfilehostleaveoutsource)
- [`leaveOutModel.createLeaveOutSession`](../../packages/engine/src/tooling/leaveOutModel.ts.mdmd.md#symbol-createleaveoutsession)
- [`leaveOutModel.formatLeaveOutSummary`](../../packages/engine/src/tooling/leaveOutModel.ts.mdmd.md#symbol-formatleaveoutsummary)
- [`nodeHost.NODE_FILE_HOST`](../../packages/engine/src/tooling/nodeHost.ts.mdmd.md#symbol-node_file_host)
- [`cli.UsageError`](./cli.ts.mdmd.md#symbol-usageerror)
- [`cli.endQuietlyWhenThePipeCloses`](./cli.ts.mdmd.md#symbol-endquietlywhenthepipecloses)
- [`cli.optionValue`](./cli.ts.mdmd.md#symbol-optionvalue)
- [`cli.readConfiguration`](./cli.ts.mdmd.md#symbol-readconfiguration)
- [`cli.runCommand`](./cli.ts.mdmd.md#symbol-runcommand)
- [`cli.typedPath`](./cli.ts.mdmd.md#symbol-typedpath)
- [`cli.workspaceFolder`](./cli.ts.mdmd.md#symbol-workspacefolder)
<!-- LIVE-DOC:END Dependencies -->
