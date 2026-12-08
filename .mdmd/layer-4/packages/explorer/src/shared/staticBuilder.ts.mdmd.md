# `packages/explorer/src/shared/staticBuilder.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/shared/staticBuilder.ts`
- File Bytes: 16606
- Generated At: 2026-12-08T22:05:38.477Z

## Authored
### Purpose
Builds the static Explorer bundle: `explorer-data.json`, holding the graph index and the related markdown, the viewer page, and the scripts and styles.

### Notes
- Created 2025-12-07. Since 2026-09-28 it reads the graph index and no longer writes a symbol index, a provenance stamp, copies of the docs or precomputed Local Maps; the client derives what it needs from the graph.
- Since 2026-10-20 ([Turn 9](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-20/2026-10-20.1.record.md#turn-9)) the related documents come from `relatedDocsOf` over the graph's authored blocks, the rule the history reads at every past commit; before, each file of the graph was rendered back to markdown for a scanner to read.
- `buildAssets` is imported lazily to keep esbuild out of the module graph until it is needed.
- The asset builder keeps its temporary directory only while this builder copies the compiled files into the output folder; its cleanup runs even when compilation or the copy fails.
- Since 2026-10-09 ([Turn 10 of the October 9 session](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-09/2026-10-09.1.record.md#turn-10)) a bundle built with a board reads the graph through `readEstateGraph`, so the things the board names from folders scanned alone are merged into one graph before the bundle is written, and the viewer draws it as it draws any graph with a board; a board at the root of one scanned workspace reads as before. A fault in the board's text stops the build with its path and line.
- Since 2026-10-15 the bundle carries the configuration's `sampleRoots` when any are set; the client reads product facts from the bundle, never from a path convention.
- Since 2026-10-17 (C1 of [the plan](../../../../../../.mdmd/layer-3/change-over-time.mdmd.md)) the bundle carries the history the exporter asks for as `explorer-history.json` beside the data, a window re-based on its first commit, and says so in the data's `history` field: by default all of it when `<root>/history/history.json` exists and none otherwise, and a build that carries none removes a history an earlier build left. The history is a file apart so that the client fetches it only when the history is opened, and a page without it is no slower.
- Since 2026-10-22 ([the decision](../../../../../../.mdmd/layer-3/architectural-decisions.mdmd.md#related-documents-run-both-ways-a-docs-cited-by-section-is-generated-from-the-documents-own-links-recorded-2026-10-22)) the links carry both directions: `relatedDocsOf` over each doc's authored words for what the file cites, and each doc's `Cited By` section, resolved from the doc's place, for what cites it; the bundle then carries every document either names. On this repository that is 78 documents against 63.
- Since 2026-11-12 the build reports `bundleSizeBytes`, the bytes it wrote: the page, the data, the history it carries and `static/`. It reported `totalSizeBytes` for the whole output folder, which counted other builds lying in it, the samples under `dist/explorer/samples`: 708.7 MB beside a bundle of about 16 MB in [the first-visit evaluation](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-12/Screenshots/first-visit/README.md).
- Since 2026-11-19 ([Turn 37 of the November 18 record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-37)) an export that carries history carries the words of its steps beside it, `explorer-history-words/<index>.json`, a part per directory with each text the window's rows name there, from the store the history command wrote beside its sequence; the page is to fetch a part only when a card shows words at a past moment. An export that carries no history removes the folder an earlier build left.
- Since 2026-11-12 the board is `boardPath` when given, else the configuration's `board`, else none, so that every build, this repository's, another folder's and the samples', chooses its board by one rule.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Builds the static Explorer bundle: a folder any static host can serve.

## Output Structure

```
dist/explorer/
  index.html              # The viewer
  explorer-data.json      # The graph index and the related markdown
  explorer-history.json   # The history the export carries, when it carries one
  explorer-history-words/ # The words of its steps, one part per directory, beside it
  static/                 # Scripts and styles
```
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ExportedHistory` {#symbol-exportedhistory}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/shared/staticBuilder.ts#L45)
- Returns: [`HistorySelection`](../../../engine/src/live-docs/history/window.ts.mdmd.md#symbol-historyselection)

##### `ExportedHistory` — Summary
How much of the history an export carries: none of it, or the part a selection names.

#### `BuildStaticExplorerOptions` {#symbol-buildstaticexploreroptions}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/shared/staticBuilder.ts#L51)

##### `BuildStaticExplorerOptions` — Summary
Options controlling a static Explorer build.

#### `BuildStaticExplorerResult` {#symbol-buildstaticexplorerresult}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/shared/staticBuilder.ts#L92)

##### `BuildStaticExplorerResult` — Summary
Outcome of {@link buildStaticExplorer}, including file paths and size statistics.

#### `buildStaticExplorer` {#symbol-buildstaticexplorer}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/shared/staticBuilder.ts#L114)
- Parameters: `options`: [`BuildStaticExplorerOptions`](#symbol-buildstaticexploreroptions)

##### `buildStaticExplorer` — Summary
Build a complete static Explorer bundle.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `fs/promises`
- [`liveDocumentationConfig.DEFAULT_LIVE_DOCUMENTATION_CONFIG`](../../../engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-default_live_documentation_config)
- [`LiveDocumentationConfig`](../../../engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-livedocumentationconfig) (type-only)
- [`liveDocumentationConfig.isDocumentArchetype`](../../../engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-isdocumentarchetype)
- [`liveDocumentationConfig.normalizeLiveDocumentationConfig`](../../../engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-normalizelivedocumentationconfig)
- [`board.parseBoard`](../../../engine/src/live-docs/board.ts.mdmd.md#symbol-parseboard)
- [`document.LiveDocSyntaxError`](../../../engine/src/live-docs/document.ts.mdmd.md#symbol-livedocsyntaxerror)
- [`graph.LiveDocGraph`](../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph) (type-only)
- [`graph.fileAt`](../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-fileat)
- [`graph.resolveDocLink`](../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-resolvedoclink)
- [`graphFiles.readEstateGraph`](../../../engine/src/live-docs/graphFiles.ts.mdmd.md#symbol-readestategraph)
- [`graphFiles.readLiveDocGraph`](../../../engine/src/live-docs/graphFiles.ts.mdmd.md#symbol-readlivedocgraph)
- [`format.HISTORY_DIRECTORY`](../../../engine/src/live-docs/history/format.ts.mdmd.md#symbol-history_directory)
- [`format.HISTORY_FILE`](../../../engine/src/live-docs/history/format.ts.mdmd.md#symbol-history_file)
- [`format.HISTORY_FORMAT`](../../../engine/src/live-docs/history/format.ts.mdmd.md#symbol-history_format)
- [`format.HistorySequence`](../../../engine/src/live-docs/history/format.ts.mdmd.md#symbol-historysequence) (type-only)
- [`sequence.headOf`](../../../engine/src/live-docs/history/sequence.ts.mdmd.md#symbol-headof)
- [`window.HistorySelection`](../../../engine/src/live-docs/history/window.ts.mdmd.md#symbol-historyselection) (type-only)
- [`window.windowOf`](../../../engine/src/live-docs/history/window.ts.mdmd.md#symbol-windowof)
- [`words.WordsPart`](../../../engine/src/live-docs/history/words.ts.mdmd.md#symbol-wordspart) (type-only)
- [`words.wordsStore`](../../../engine/src/live-docs/history/words.ts.mdmd.md#symbol-wordsstore)
- [`relatedDocs.excluded`](../../../engine/src/live-docs/relatedDocs.ts.mdmd.md#symbol-excluded)
- [`relatedDocs.relatedDocsOf`](../../../engine/src/live-docs/relatedDocs.ts.mdmd.md#symbol-relateddocsof)
- [`buildAssets`](./buildAssets.ts.mdmd.md)
- [`bundledMarkdownScanner.bundleRelatedDocs`](./bundledMarkdownScanner.ts.mdmd.md#symbol-bundlerelateddocs)
- [`StaticExplorerData`](./staticExplorerData.ts.mdmd.md#symbol-staticexplorerdata) (type-only)
- `path`
<!-- LIVE-DOC:END Dependencies -->
