# `packages/generator/src/storedFormExport.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/generator/src/storedFormExport.test.ts`
- File Bytes: 22415
- Generated At: 2026-12-08T20:42:24.919Z

## Authored
### Purpose
Unit tests verifying Node-builtin purity, 1:1 Estate and synthetic round-trip fidelity from `.fpk` to Live Doc Markdown (`storedFileToLiveDoc` / `renderStoredFileMarkdown` / `parseLiveDoc` / `deriveLiveDocGraph`), and every Section 4.1 and Section 9 path-safety refusal in `storedFormExport.ts`.

### Notes
Added on `day/2026-12-08` alongside `storedFormExport.ts` (Slice A2). Compares exported Estate Markdown graphs directly against both `graphOf(scan)` and standard Markdown generation, and exercises Windows reserved device names, trailing dots/spaces, NTFS colons, control/bidi characters, case collisions, Unicode NFC/NFD collisions, and directory-prefix collisions.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@live-documentation/stored-form` - `Location`, `Scan`, `StoredFile`, `docLinkOf`, `docPathOf`, `graphOf`, `readScan`, `writeScan`
- `node:fs`
- `node:module` - `isBuiltin`
- `node:path` - `path`
- [`liveDocumentationConfig.normalizeLiveDocumentationConfig`](../../engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-normalizelivedocumentationconfig)
- [`document.LINKS_SECTION`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-links_section)
- [`document.parseLiveDoc`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-parselivedoc)
- [`graph.deriveLiveDocGraph`](../../engine/src/live-docs/graph.ts.mdmd.md#symbol-derivelivedocgraph)
- [`graphFilesCore.readLiveDocGraphWithHost`](../../engine/src/live-docs/graphFilesCore.ts.mdmd.md#symbol-readlivedocgraphwithhost)
- [`enginePath`](../../engine/src/tooling/enginePath.ts.mdmd.md#symbol-enginepath)
- [`nodeGrammars.NODE_GRAMMAR_HOST`](../../engine/src/tooling/nodeGrammars.ts.mdmd.md#symbol-node_grammar_host)
- [`nodeHost.NODE_FILE_HOST`](../../engine/src/tooling/nodeHost.ts.mdmd.md#symbol-node_file_host)
- [`workspaceFiles.FileHost`](../../engine/src/tooling/workspaceFiles.ts.mdmd.md#symbol-filehost) (type-only)
- [`workspaceFiles.OutputSink`](../../engine/src/tooling/workspaceFiles.ts.mdmd.md#symbol-outputsink) (type-only)
- [`generatorCore.runLiveDocs`](./generatorCore.ts.mdmd.md#symbol-runlivedocs)
- [`storedFormExport.checkExportPaths`](./storedFormExport.ts.mdmd.md#symbol-checkexportpaths)
- [`storedFormExport.renderStoredFileMarkdown`](./storedFormExport.ts.mdmd.md#symbol-renderstoredfilemarkdown)
- [`storedFormExport.storedFileToLiveDoc`](./storedFormExport.ts.mdmd.md#symbol-storedfiletolivedoc)
- [`storedFormExport.validateExportLocation`](./storedFormExport.ts.mdmd.md#symbol-validateexportlocation)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
