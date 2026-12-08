# `packages/explorer/src/client/scanner-entry.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/scanner-entry.ts`
- Entry: declared
- File Bytes: 3813
- Generated At: 2026-12-08T20:42:23.072Z

## Authored
### Purpose
Browser entry point for the single self-contained scanning HTML page. Captures the pristine initial DOM root before any UI mutation (so self-saved Filled and Blank HTML copies keep the exact executable script and SHA-256 CSP hash), handles `?new=` reset, and either hydrates an embedded stored-form scan on `file://` or opens the blank scanner welcome screen. The same script also runs as the scan's worker, which the page makes from it: where there is no document, the entry serves the scan (`scan-worker.ts`) and does nothing else.

### Notes
Created on `day/2026-11-25` (Turn 4, Track 4; see `2026-11-25.1.record.md`). Bundled with zero Node stand-ins by `packages/explorer/src/shared/scannerBuilder.ts`.

Since 2026-12-04 ([the day's record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1)) the page's scan runs in a worker made from this script, so that the page carries the engine once. The entry keeps the page's own script element (`document.currentScript`, known only while the script first runs) for the page to make the worker from, and branches on `document` before anything else runs.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Single-file scanning page entry point.

Captures the pristine `document.documentElement` clone BEFORE any runtime DOM mutation so self-saved Filled and
Blank HTML copies preserve the exact same executable `<script>` SHA-256 CSP hash across unlimited generations.
Then either opens an embedded scan (showing Trust Moment 3 while verifying bytes via `readScan`) or presents the
blank scanner Welcome screen.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`errors.attachGlobalErrorHandler`](./errors.ts.mdmd.md#symbol-attachglobalerrorhandler)
- [`index.mountExplorerBundle`](./index.ts.mdmd.md#symbol-mountexplorerbundle)
- [`scanner-ui.LiveDocsScannerHandle`](./scanner-ui.ts.mdmd.md#symbol-livedocsscannerhandle) (type-only)
- [`scanner-ui.createScannerController`](./scanner-ui.ts.mdmd.md#symbol-createscannercontroller)
- [`stored-scan.readEmbeddedScan`](./stored-scan.ts.mdmd.md#symbol-readembeddedscan)
- [`worker-block.verifiedWorkerScript`](./worker-block.ts.mdmd.md#symbol-verifiedworkerscript)
- [`worker-block.vouchForBlocks`](./worker-block.ts.mdmd.md#symbol-vouchforblocks)
<!-- LIVE-DOC:END Dependencies -->
