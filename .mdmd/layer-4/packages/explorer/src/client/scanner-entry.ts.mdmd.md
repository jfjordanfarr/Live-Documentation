# `packages/explorer/src/client/scanner-entry.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/scanner-entry.ts`
- Entry: declared
- Generated At: 2026-11-25T06:47:57.008Z

## Authored
### Purpose
Browser entry point for the single self-contained scanning HTML page. Captures the pristine initial DOM root before any UI mutation (so self-saved Filled and Blank HTML copies keep the exact executable script and SHA-256 CSP hash), handles `?new=` reset, and either hydrates an embedded stored-form scan on `file://` or opens the blank scanner welcome screen.

### Notes
Created on `day/2026-11-25` (Turn 4, Track 4; see `2026-11-25.1.record.md`). Bundled with zero Node stand-ins by `packages/explorer/src/shared/scannerBuilder.ts`.

## Generated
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
<!-- LIVE-DOC:END Dependencies -->
