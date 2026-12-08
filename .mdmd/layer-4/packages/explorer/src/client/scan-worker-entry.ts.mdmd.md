# `packages/explorer/src/client/scan-worker-entry.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/scan-worker-entry.ts`
- Entry: declared
- File Bytes: 1003
- Generated At: 2026-12-08T20:42:23.059Z

## Authored
### Purpose
Dedicated worker entry point for the single-file browser scanner, passing `runLiveDocs` into `serveScan` off the page's main thread.

### Notes
Bundled separately from `scanner-entry.ts` and carried inside the HTML as a gzipped base64 block (`#live-docs-scan-worker`) so the scanning page does not compile or initialize TypeScript and the language readers before the user chooses a folder (2026-12-04/2026-12-05; `AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-05/Probes/large-folder-banner/README.md`).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The scanning page's worker script: the engine, which runs a scan off the page's thread (`scan-worker.ts`).

Bundled apart from the page's own script since 2026-12-04 (`scannerBuilder.ts`) and carried in the page as a block
the browser neither compiles nor runs, until a scan begins and the page makes this worker from it, once its own
script has checked the block against the hash it was built with (`worker-block.ts`). Until then the page's one script
held the engine and TypeScript, 4 of its 5.7 MB, which the page's thread compiled and started before its first
screen and never ran: one task of 8.7 s on two cores slowed four times
(`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/large-folders/the-page.md`).
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`scan-worker.serveScan`](./scan-worker.ts.mdmd.md#symbol-servescan)
- [`generatorCore.runLiveDocs`](../../../generator/src/generatorCore.ts.mdmd.md#symbol-runlivedocs)
<!-- LIVE-DOC:END Dependencies -->
