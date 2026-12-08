# `scripts/live-docs/export-markdown.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/live-docs/export-markdown.ts`
- Entry: command `live-docs:export-markdown` of [`package.json`](../../package.json.mdmd.md)
- File Bytes: 11581
- Generated At: 2026-12-08T20:42:25.344Z

## Authored
### Purpose
CLI command (`npm run live-docs:export-markdown`) that renders canonical Live Doc Markdown on demand from a `.fpk` stored-form scan, either for one scanned file (`--file`) or for every file in the scan into an output directory (`--output`).

### Notes
Added on `day/2026-12-08` (Slice A2) to support on-demand Markdown export from `.fpk` scans. Single-file mode resolves code paths, doc paths, and unique case-insensitive matches through `resolveArtifactIdentifier` and streams exact Markdown bytes to stdout (or `--output <file>`). Directory mode enforces `validateExportLocation`, Section 9 `checkExportPaths`, `path.relative` containment checks, and grammar verification before writing any file to disk.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Live Documentation on-demand Markdown export CLI: renders canonical Live Doc
Markdown directly from a compact binary stored-form (`.fpk`) scan, either
for one scanned file (`--file`) or for every file in the scan into an output
directory (`--output`).

Enforces every Section 9 cross-platform path-safety guarantee and verifies
output-directory containment before writing a single byte to disk.

Usage: npm run live-docs:export-markdown -- --from-stored-form <file.fpk> (--file <path> | --output <dir>) [options]
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@live-documentation/stored-form` - `Location`, `StoredFile`, `comparePaths`, `docPathOf`
- `node:fs/promises`
- `node:path`
- `node:process` - `process`
- [`storedFormExport.ExportPathIssue`](../../packages/generator/src/storedFormExport.ts.mdmd.md#symbol-exportpathissue) (type-only)
- [`storedFormExport.checkExportPaths`](../../packages/generator/src/storedFormExport.ts.mdmd.md#symbol-checkexportpaths)
- [`storedFormExport.renderStoredFileMarkdown`](../../packages/generator/src/storedFormExport.ts.mdmd.md#symbol-renderstoredfilemarkdown)
- [`storedFormExport.validateExportLocation`](../../packages/generator/src/storedFormExport.ts.mdmd.md#symbol-validateexportlocation)
- [`cli.UsageError`](./cli.ts.mdmd.md#symbol-usageerror)
- [`cli.endQuietlyWhenThePipeCloses`](./cli.ts.mdmd.md#symbol-endquietlywhenthepipecloses)
- [`cli.optionValue`](./cli.ts.mdmd.md#symbol-optionvalue)
- [`cli.packageVersion`](./cli.ts.mdmd.md#symbol-packageversion)
- [`cli.runCommand`](./cli.ts.mdmd.md#symbol-runcommand)
- [`cli.typedPath`](./cli.ts.mdmd.md#symbol-typedpath)
- [`resolve.resolveArtifactIdentifier`](./inspect/resolve.ts.mdmd.md#symbol-resolveartifactidentifier)
- [`storedFormCli.configForStoredForm`](./storedFormCli.ts.mdmd.md#symbol-configforstoredform)
- [`storedFormCli.readStoredFormFile`](./storedFormCli.ts.mdmd.md#symbol-readstoredformfile)
- [`storedFormCli.readStoredFormGraph`](./storedFormCli.ts.mdmd.md#symbol-readstoredformgraph)
<!-- LIVE-DOC:END Dependencies -->
