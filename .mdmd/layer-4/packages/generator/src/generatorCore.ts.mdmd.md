# `packages/generator/src/generatorCore.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/generator/src/generatorCore.ts`
- File Bytes: 50842
- Generated At: 2026-12-09T00:22:37.571Z

## Authored
### Purpose
Runs the complete Live Documentation generation pipeline (`runLiveDocs`) over an explicit `FileHost` without pulling in Node's disk, grammar, or git hosts, so both the browser scanning page and Node's `generateLiveDocs` wrapper share one engine implementation.

### Notes
- Extracted from `generator.ts` on 2026-11-24 for Steps 7 and 8 of [the road to one engine for a page and a command line](../../../../layer-3/engine-and-hosts.mdmd.md#6-the-road).
- Registers `host.grammars` when provided, delegates discovery to `discoveryCore.ts`, queries `host.git` only when present, and warns once (`"Whether this folder lies inside another scan cannot be seen from a page."`) when `host.scansAbove` is omitted or returns `undefined`.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Pure host-driven Live Documentation generator core.

Written 2026-11-24 for Steps 6, 7 & 8 of the road to one engine for a page and a command line
(`.mdmd/layer-3/engine-and-hosts.mdmd.md`, section 6). Runs the full generation pipeline over an explicit
{@link FileHost} without importing `node:fs`, `node:fs/promises`, or Node's disk, grammar, output, or git wrappers:
- generated Live Docs and the derived graph index are read, listed, written, and pruned through `host.output`;
- markdown documents for `Cited By` are read through `host.read`;
- grammars are registered from `host.grammars` when supplied;
- git ignore listings and `--changed` status come from `host.git` when supplied, otherwise falling back cleanly
  to the root `.gitignore` (through `leaveOut.ts`) or an explicit `options.leaveOut` list;
- ancestor scan checks come from `host.scansAbove` when supplied; when absent or returning `undefined` (as in a
  browser page), the run warns once rather than guessing.

Node callers use `generateLiveDocs` in `generator.ts`, which supplies Node's default hosts and delegates here.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ScanProgressEvent` {#symbol-scanprogressevent}
- Type: type
- Source: [source](../../../../../packages/generator/src/generatorCore.ts#L97)

##### `ScanProgressEvent` — Summary
Live progress event emitted during {@link runLiveDocs} across listing, indexing, reading/analyzing, and writing.

#### `StoredFormOutputOptions` {#symbol-storedformoutputoptions}
- Type: interface
- Source: [source](../../../../../packages/generator/src/generatorCore.ts#L104)

##### `StoredFormOutputOptions` — Summary
Options for emitting structured scan facts in the compact binary stored form (`@live-documentation/stored-form`).

#### `GenerateLiveDocsOptions` {#symbol-generatelivedocsoptions}
- Type: interface
- Source: [source](../../../../../packages/generator/src/generatorCore.ts#L119)

##### `GenerateLiveDocsOptions` — Summary
Options for the Node-defaulted generator entry point (`generateLiveDocs`).

#### `RunLiveDocsOptions` {#symbol-runlivedocsoptions}
- Type: interface
- Source: [source](../../../../../packages/generator/src/generatorCore.ts#L163)

##### `RunLiveDocsOptions` — Summary
Options for {@link runLiveDocs}: requires an explicit {@link FileHost} and pulls in no Node defaults.

#### `LiveDocGeneratorLogger` {#symbol-livedocgeneratorlogger}
- Type: interface
- Source: [source](../../../../../packages/generator/src/generatorCore.ts#L171)

##### `LiveDocGeneratorLogger` — Summary
Logger interface accepted by the Live Documentation generator.

#### `LiveDocGeneratorResult` {#symbol-livedocgeneratorresult}
- Type: interface
- Source: [source](../../../../../packages/generator/src/generatorCore.ts#L183)

##### `LiveDocGeneratorResult` — Summary
Summary returned by {@link runLiveDocs} and `generateLiveDocs` after processing all target files.

The caller uses `written` and `deleted` counts for progress reporting, while
the `files` array gives per-file detail for dry-run previews and CI checks.

#### `SourceReadings` {#symbol-sourcereadings}
- Type: interface
- Source: [source](../../../../../packages/generator/src/generatorCore.ts#L213)

##### `SourceReadings` — Summary
The files the one reading step read as UTF-16 or as Windows-1252, and those it did not read as text, by source path.

#### `LiveDocWriteKind` {#symbol-livedocwritekind}
- Type: type
- Source: [source](../../../../../packages/generator/src/generatorCore.ts#L220)

##### `LiveDocWriteKind` — Summary
How a target file's Live Doc changed during a run.

#### `LiveDocWriteRecord` {#symbol-livedocwriterecord}
- Type: interface
- Source: [source](../../../../../packages/generator/src/generatorCore.ts#L223)

##### `LiveDocWriteRecord` — Summary
Per-file outcome record emitted by the generator.

#### `scanMarkers` {#symbol-scanmarkers}
- Type: function
- Source: [source](../../../../../packages/generator/src/generatorCore.ts#L238)

##### `scanMarkers` — Summary
What makes a folder a scan of its own, by names alone: a docs root (`<root>/<baseLayer>`) or a configuration file of
this tool in it, named once for the search above the workspace and the search below it ({@link scansWithin}).

#### `runLiveDocs` {#symbol-runlivedocs}
- Type: function
- Source: [source](../../../../../packages/generator/src/generatorCore.ts#L252)
- Parameters: `options`: [`RunLiveDocsOptions`](#symbol-runlivedocsoptions)

##### `runLiveDocs` — Summary
Pure host-driven Live Documentation generation pipeline: discovers files through `options.host`, analyses each for
public symbols and dependencies, renders deterministic markdown docs, prunes stale docs, and derives the graph index.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@live-documentation/stored-form` - `LeftOut` (type-only)
- [`LiveDocumentationConfig`](../../engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-livedocumentationconfig) (type-only)
- [`liveDocumentationConfig.UNSUPPORTED_ARCHETYPE`](../../engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-unsupported_archetype)
- [`liveDocumentationConfig.hasReader`](../../engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-hasreader)
- [`liveDocumentationConfig.noReaderHandles`](../../engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-noreaderhandles)
- [`liveDocumentationConfig.normalizeLiveDocumentationConfig`](../../engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-normalizelivedocumentationconfig)
- [`index.WorkspaceFileIndex`](../../engine/src/live-docs/adapters/index.ts.mdmd.md#symbol-workspacefileindex) (type-only)
- [`treeSitter.setGrammarHost`](../../engine/src/live-docs/adapters/treeSitter.ts.mdmd.md#symbol-setgrammarhost)
- [`archetype.BINARY_SNIFF_BYTES`](../../engine/src/live-docs/archetype.ts.mdmd.md#symbol-binary_sniff_bytes)
- [`archetype.hasMeaningfulAuthoredContent`](../../engine/src/live-docs/archetype.ts.mdmd.md#symbol-hasmeaningfulauthoredcontent)
- [`archetype.isBinaryContent`](../../engine/src/live-docs/archetype.ts.mdmd.md#symbol-isbinarycontent)
- [`archetype.resolveArchetype`](../../engine/src/live-docs/archetype.ts.mdmd.md#symbol-resolvearchetype)
- [`compose.composeCitedBy`](../../engine/src/live-docs/compose.ts.mdmd.md#symbol-composecitedby)
- [`compose.composeDependencies`](../../engine/src/live-docs/compose.ts.mdmd.md#symbol-composedependencies)
- [`compose.composeDescription`](../../engine/src/live-docs/compose.ts.mdmd.md#symbol-composedescription)
- [`compose.composeEntries`](../../engine/src/live-docs/compose.ts.mdmd.md#symbol-composeentries)
- [`compose.composeLeftUnlinked`](../../engine/src/live-docs/compose.ts.mdmd.md#symbol-composeleftunlinked)
- [`compose.composeReExports`](../../engine/src/live-docs/compose.ts.mdmd.md#symbol-composereexports)
- [`compose.composeSymbolBlocks`](../../engine/src/live-docs/compose.ts.mdmd.md#symbol-composesymbolblocks)
- [`compose.computePublicSymbolHeadingInfo`](../../engine/src/live-docs/compose.ts.mdmd.md#symbol-computepublicsymbolheadinginfo)
- [`coreTypes.SourceAnalysisResult`](../../engine/src/live-docs/coreTypes.ts.mdmd.md#symbol-sourceanalysisresult) (type-only)
- [`coreTypes.WorkspaceEntryIndex`](../../engine/src/live-docs/coreTypes.ts.mdmd.md#symbol-workspaceentryindex) (type-only)
- [`coreTypes.WorkspaceSymbolIndex`](../../engine/src/live-docs/coreTypes.ts.mdmd.md#symbol-workspacesymbolindex) (type-only)
- [`coreTypes.WorkspaceTestIndex`](../../engine/src/live-docs/coreTypes.ts.mdmd.md#symbol-workspacetestindex) (type-only)
- [`discoveryCore.buildWorkspaceIndexes`](../../engine/src/live-docs/discoveryCore.ts.mdmd.md#symbol-buildworkspaceindexes)
- [`discoveryCore.discoverDocumentsWithHost`](../../engine/src/live-docs/discoveryCore.ts.mdmd.md#symbol-discoverdocumentswithhost)
- [`discoveryCore.discoverTargetFilesWithHost`](../../engine/src/live-docs/discoveryCore.ts.mdmd.md#symbol-discovertargetfileswithhost)
- [`discoveryCore.discoverWorkspaceTargetFilesWithHost`](../../engine/src/live-docs/discoveryCore.ts.mdmd.md#symbol-discoverworkspacetargetfileswithhost)
- [`discoveryCore.inWorkspaceOrder`](../../engine/src/live-docs/discoveryCore.ts.mdmd.md#symbol-inworkspaceorder)
- [`document.DEFAULT_AUTHORED_BLOCK`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-default_authored_block)
- [`document.LineSpan`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-linespan) (type-only)
- [`document.LiveDoc`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-livedoc) (type-only)
- [`document.LiveDocSyntaxError`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-livedocsyntaxerror)
- [`document.UNSUPPORTED_AUTHORED_BLOCK`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-unsupported_authored_block)
- [`document.authoredBlockOf`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-authoredblockof)
- [`document.everyLineUnread`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-everylineunread)
- [`document.parseLiveDoc`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-parselivedoc)
- [`document.renderLiveDoc`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-renderlivedoc)
- [`graphFilesCore.readLiveDocGraphWithHost`](../../engine/src/live-docs/graphFilesCore.ts.mdmd.md#symbol-readlivedocgraphwithhost)
- [`graphFilesCore.writeLiveDocGraphWithHost`](../../engine/src/live-docs/graphFilesCore.ts.mdmd.md#symbol-writelivedocgraphwithhost)
- [`leftOutPaths.LEFT_OUT_NOTICE`](../../engine/src/live-docs/leftOutPaths.ts.mdmd.md#symbol-left_out_notice)
- [`leftOutPaths.connectionsToLeftOut`](../../engine/src/live-docs/leftOutPaths.ts.mdmd.md#symbol-connectionstoleftout)
- [`leftOutPaths.withholdLeftOutPaths`](../../engine/src/live-docs/leftOutPaths.ts.mdmd.md#symbol-withholdleftoutpaths)
- [`processMark.markProcess`](../../engine/src/live-docs/processMark.ts.mdmd.md#symbol-markprocess)
- [`relatedDocs.DocumentText`](../../engine/src/live-docs/relatedDocs.ts.mdmd.md#symbol-documenttext) (type-only)
- [`relatedDocs.citingDocuments`](../../engine/src/live-docs/relatedDocs.ts.mdmd.md#symbol-citingdocuments)
- [`relatedDocs.isMarkdownDocument`](../../engine/src/live-docs/relatedDocs.ts.mdmd.md#symbol-ismarkdowndocument)
- [`sourceAnalysis.analyzeSourceFile`](../../engine/src/live-docs/sourceAnalysis.ts.mdmd.md#symbol-analyzesourcefile)
- [`enginePath.path`](../../engine/src/tooling/enginePath.ts.mdmd.md)
- [`extractionCache.CachedFileMeta`](../../engine/src/tooling/extractionCache.ts.mdmd.md#symbol-cachedfilemeta) (type-only)
- [`extractionCache.ExtractionCacheStats`](../../engine/src/tooling/extractionCache.ts.mdmd.md#symbol-extractioncachestats) (type-only)
- [`extractionCache.ExtractionCacheStore`](../../engine/src/tooling/extractionCache.ts.mdmd.md#symbol-extractioncachestore) (type-only)
- [`extractionCache.RunExtractionCache`](../../engine/src/tooling/extractionCache.ts.mdmd.md#symbol-runextractioncache)
- [`extractionCache.SerializedExtractionCache`](../../engine/src/tooling/extractionCache.ts.mdmd.md#symbol-serializedextractioncache) (type-only)
- [`extractionCache.sha256Hex`](../../engine/src/tooling/extractionCache.ts.mdmd.md#symbol-sha256hex)
- [`leaveOut.LeaveOutInput`](../../engine/src/tooling/leaveOut.ts.mdmd.md#symbol-leaveoutinput) (type-only)
- [`leaveOut`](../../engine/src/tooling/leaveOut.ts.mdmd.md#symbol-leaveout-function)
- [`pathUtils.NAME_FAILURES`](../../engine/src/tooling/pathUtils.ts.mdmd.md#symbol-name_failures)
- [`pathUtils.normalizeWorkspacePath`](../../engine/src/tooling/pathUtils.ts.mdmd.md#symbol-normalizeworkspacepath)
- [`pathUtils.toWorkspaceRelativePath`](../../engine/src/tooling/pathUtils.ts.mdmd.md#symbol-toworkspacerelativepath)
- [`sourceText.SourceTextReading`](../../engine/src/tooling/sourceText.ts.mdmd.md#symbol-sourcetextreading) (type-only)
- [`sourceText.readSourceReading`](../../engine/src/tooling/sourceText.ts.mdmd.md#symbol-readsourcereading)
- [`sourceText.readSourceText`](../../engine/src/tooling/sourceText.ts.mdmd.md#symbol-readsourcetext)
- [`workspaceFiles.FileHost`](../../engine/src/tooling/workspaceFiles.ts.mdmd.md#symbol-filehost) (type-only)
- [`workspaceFiles.FolderEntries`](../../engine/src/tooling/workspaceFiles.ts.mdmd.md#symbol-folderentries) (type-only)
- [`workspaceFiles.GitIgnores`](../../engine/src/tooling/workspaceFiles.ts.mdmd.md#symbol-gitignores) (type-only)
- [`workspaceFiles.GitUnanswered`](../../engine/src/tooling/workspaceFiles.ts.mdmd.md#symbol-gitunanswered) (type-only)
- [`workspaceFiles.OutputSink`](../../engine/src/tooling/workspaceFiles.ts.mdmd.md#symbol-outputsink) (type-only)
- [`workspaceFiles.WorkspaceReads`](../../engine/src/tooling/workspaceFiles.ts.mdmd.md#symbol-workspacereads-interface) (type-only)
- [`workspaceFiles.workspaceReads`](../../engine/src/tooling/workspaceFiles.ts.mdmd.md#symbol-workspacereads-function)
- [`workspaceListing`](../../engine/src/tooling/workspaceListing.ts.mdmd.md#symbol-workspacelisting-function)
- [`storedFormSink.createStoredFormCollector`](./storedFormSink.ts.mdmd.md#symbol-createstoredformcollector)
<!-- LIVE-DOC:END Dependencies -->
