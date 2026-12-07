# `packages/explorer/src/client/scan-worker-entry.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/scan-worker-entry.ts`
- Entry: declared
- File Bytes: 1003
- Generated At: 2026-12-07T05:04:53.119Z

## Authored
### Purpose
Dedicated worker entry point for the single-file browser scanner, passing `runLiveDocs` into `serveScan` off the page's main thread.

### Notes
Bundled separately from `scanner-entry.ts` and carried inside the HTML as a gzipped base64 block (`#live-docs-scan-worker`) so the scanning page does not compile or initialize TypeScript and the language readers before the user chooses a folder (2026-12-04/2026-12-05; `AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-05/Probes/large-folder-banner/README.md`).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`scan-worker.serveScan`](./scan-worker.ts.mdmd.md#symbol-servescan)
- [`generatorCore.runLiveDocs`](../../../generator/src/generatorCore.ts.mdmd.md#symbol-runlivedocs)
<!-- LIVE-DOC:END Dependencies -->
