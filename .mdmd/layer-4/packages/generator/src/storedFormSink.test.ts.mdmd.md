# `packages/generator/src/storedFormSink.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/generator/src/storedFormSink.test.ts`
- File Bytes: 26888
- Generated At: 2026-12-08T21:32:49.947Z

## Authored
### Purpose
Unit and end-to-end tests for `storedFormSink.ts`, proving link sanitization, canonical UTF-8 path ordering, live progress event ordering, and exact 1:1 graph equality between `runLiveDocs({ storedForm: { skipMarkdownOutput: true } })` and markdown Live Docs on the Estate fixture.

### Notes
Added on `day/2026-11-25` (Turn 4, Track 3; see `2026-11-25.1.record.md`).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@live-documentation/stored-form` - `ScanHead`, `comparePaths`, `graphOf`, `readScan`
- `node:fs/promises`
- `node:os`
- `node:path` - `path`
- [`liveDocumentationConfig.normalizeLiveDocumentationConfig`](../../engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-normalizelivedocumentationconfig)
- [`index.WorkspaceFileIndex`](../../engine/src/live-docs/adapters/index.ts.mdmd.md#symbol-workspacefileindex) (type-only)
- [`compose.composeDependencies`](../../engine/src/live-docs/compose.ts.mdmd.md#symbol-composedependencies)
- [`compose.composeSymbolBlocks`](../../engine/src/live-docs/compose.ts.mdmd.md#symbol-composesymbolblocks)
- [`compose.computePublicSymbolHeadingInfo`](../../engine/src/live-docs/compose.ts.mdmd.md#symbol-computepublicsymbolheadinginfo)
- [`discovery.buildWorkspaceIndexes`](../../engine/src/live-docs/discovery.ts.mdmd.md#symbol-buildworkspaceindexes)
- [`document.LINKS_SECTION`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-links_section)
- [`document.LiveDoc`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-livedoc) (type-only)
- [`graphFilesCore.readLiveDocGraphWithHost`](../../engine/src/live-docs/graphFilesCore.ts.mdmd.md#symbol-readlivedocgraphwithhost)
- [`sourceAnalysis.analyzeSourceFile`](../../engine/src/live-docs/sourceAnalysis.ts.mdmd.md#symbol-analyzesourcefile)
- [`enginePath`](../../engine/src/tooling/enginePath.ts.mdmd.md#symbol-enginepath)
- [`nodeGrammars.NODE_GRAMMAR_HOST`](../../engine/src/tooling/nodeGrammars.ts.mdmd.md#symbol-node_grammar_host)
- [`nodeHost.NODE_FILE_HOST`](../../engine/src/tooling/nodeHost.ts.mdmd.md#symbol-node_file_host)
- [`workspaceFiles.FileHost`](../../engine/src/tooling/workspaceFiles.ts.mdmd.md#symbol-filehost) (type-only)
- [`workspaceFiles.OutputSink`](../../engine/src/tooling/workspaceFiles.ts.mdmd.md#symbol-outputsink) (type-only)
- [`generatorCore.ScanProgressEvent`](./generatorCore.ts.mdmd.md#symbol-scanprogressevent) (type-only)
- [`generatorCore.runLiveDocs`](./generatorCore.ts.mdmd.md#symbol-runlivedocs)
- [`storedFormSink.createStoredFormCollector`](./storedFormSink.ts.mdmd.md#symbol-createstoredformcollector)
- [`storedFormSink.liveDocToStoredFile`](./storedFormSink.ts.mdmd.md#symbol-livedoctostoredfile)
- [`storedFormSink.sanitizeStoredLink`](./storedFormSink.ts.mdmd.md#symbol-sanitizestoredlink)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
