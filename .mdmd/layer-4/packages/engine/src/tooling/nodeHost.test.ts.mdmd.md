# `packages/engine/src/tooling/nodeHost.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/engine/src/tooling/nodeHost.test.ts`
- File Bytes: 1345
- Generated At: 2026-12-07T05:04:52.453Z

## Authored
### Purpose
Unit tests verifying `NODE_FILE_HOST.size` (`readFileSize`) reports on-disk byte lengths via `fs.stat` cleanly for real files and errors on missing paths.

### Notes
Added on 2026-12-07 with the `fileBytes` canonical pipeline ([node-sizing probe](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-07/Probes/node-sizing/README.md)).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs` - `promises`
- `node:os` - `os`
- `node:path` - `path`
- [`nodeHost.NODE_FILE_HOST`](./nodeHost.ts.mdmd.md#symbol-node_file_host)
- [`nodeHost.readFileSize`](./nodeHost.ts.mdmd.md#symbol-readfilesize)
- `vitest` - `afterAll`, `beforeAll`, `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
