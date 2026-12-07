# `scripts/live-docs/build-scanner.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/live-docs/build-scanner.ts`
- Entry: command `live-docs:scanner` of [`package.json`](../../package.json.mdmd.md)
- File Bytes: 4239
- Generated At: 2026-12-07T05:04:55.861Z

## Authored
### Purpose
CLI entry point (`npm run live-docs:scanner`) for building the single self-contained browser scanning HTML file (`dist/scanner/live-documentation-scanner.html`), optionally pre-embedding a validated `.fpk` stored-form scan via `--embed`.

### Notes
Created on `day/2026-11-25` (Turn 4, Track 4; see `2026-11-25.1.record.md`). Also invoked by `scripts/e2e-bundles.mjs`.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@live-documentation/stored-form` - `readScan`
- `node:fs/promises`
- `node:path`
- [`scannerBuilder.buildScannerHtml`](../../packages/explorer/src/shared/scannerBuilder.ts.mdmd.md#symbol-buildscannerhtml)
- [`cli.UsageError`](./cli.ts.mdmd.md#symbol-usageerror)
- [`cli.optionValue`](./cli.ts.mdmd.md#symbol-optionvalue)
- [`cli.runCommand`](./cli.ts.mdmd.md#symbol-runcommand)
- [`cli.typedPath`](./cli.ts.mdmd.md#symbol-typedpath)
<!-- LIVE-DOC:END Dependencies -->
