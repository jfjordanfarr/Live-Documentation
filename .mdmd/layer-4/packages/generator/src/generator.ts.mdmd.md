# `packages/generator/src/generator.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/generator/src/generator.ts`
- Entry: module of [`packages/generator/package.json`](../package.json.mdmd.md)
- File Bytes: 7313
- Generated At: 2026-12-09T00:22:37.563Z

## Authored
### Purpose
Coordinates Live Documentation generation: analyzes source files, carries authored sections forward, writes deterministic markdown mirrors, prunes stale docs, and writes the graph index after every run.

### Notes
- Current signature composition (2026-11-08) receives the same analyzed dependency entries as dependency composition, so imported type links can use the known module provider and aliases instead of guessing from workspace names.
- After the docs are written, every doc on disk is read back through the grammar and the graph derived from them is written to `<root>/index.json` (since 2026-09-28). A preserved orphan the grammar refuses fails that step with its path and line; the docs already written stay written. A dry run writes nothing, the index included.
- A doc is rewritten only when its rendered text differs from what is on disk, and only then does its `Generated At` line move.
- Since 2026-10-09 ([Turn 10 of the October 9 session](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-09/2026-10-09.1.record.md#turn-10)) a run warns when the folder lies inside a scan, a docs root or a configuration file of this tool above it, and when a scan lies inside the folder, found by one walk for the docs root's and the configuration file's names below it; a scan never lies inside another scan, the owner's rule for the World Map, and the warning says to point at one of them. It warns and does not refuse, since the generator cannot know whether the other scan is current or abandoned.
- Since 2026-10-15 ([Turn 4](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-15/2026-10-15.1.record.md#turn-4)) the first pass builds the entry index beside the symbol index, and `composeGenerated` writes each doc's `Entry` lines from the file's own analysis, the index, its symbol kinds, the tooling rule and the configuration's `entryPoints`, before the three sections.
- Since 2026-10-19, `--changed` and `--include` build file, symbol and entry indexes from the discovered workspace even when they render a subset, so links from a selected doc to an unselected source remain available. Changed-only pruning checks just changed source paths, including rename origins, and preserves authored orphans. It does not invalidate unchanged consumers of a changed provider; full generation refreshes them.
- The stale-doc pruner owns its two filesystem helpers. `directoryExists` treats a stat failure as absence; `cleanupEmptyParents` removes empty parents after a doc deletion up to, but not including, the base-layer root, and stops on a nonempty folder or filesystem error. They were extracted into an engine `fileUtils.ts` during [the December 6 refactor](../../../../../AI-Agent-Workspace/AgentSessionHistory/2025/12/Summarized/2025-12-06.3.SUMMARIZED.md) and returned to their only caller on 2026-10-19; no analysis or doc-format behavior changed.
- `keepAuthoredStaleDocs` (2026-10-20, [Turn 9](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-20/2026-10-20.1.record.md#turn-9)) decides whether a stale doc with authored words is kept: true for a person's workspace, so no written words vanish unread; false for the history's lens, so that a past commit's mirror regenerated in place gives exactly the files this run documents.
- Since 2026-10-22 ([Turn 8 of the October 21 session](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-21/2026-10-21.1.record.md#turn-8)) a new doc of a file no reader handles (`noReaderHandles`: no reader by name or extension, and not an image, a font or a recording) starts with `UNREAD_AUTHORED_BLOCK`, whose Notes say so in place of `_Pending notes_`. Since 2026-12-04 it is the new doc of every file whose archetype is `unsupported`, a file its kind's reader found none of its own among them, and the block is `UNSUPPORTED_AUTHORED_BLOCK`, its words unchanged. The note is written once, when the doc is made; from then on it is the author's to keep or revise, and a doc holding nothing but it is pruned with its file like one holding the pending placeholders.
- Since 2026-10-22 ([the decision](../../../../../.mdmd/layer-3/architectural-decisions.mdmd.md#related-documents-run-both-ways-a-docs-cited-by-section-is-generated-from-the-documents-own-links-recorded-2026-10-22)) a run reads every markdown document discovery finds (`readMarkdownDocuments`), whatever subset it renders, and `citingDocuments` turns their links into the `Cited By` index that `composeGenerated` writes on each cited file's doc, when the configuration's `citedBy` is on; on this repository the reading adds under a second to a run. A document's change therefore moves the docs of the files it cites or stops citing, which a full run or `--check` sees and a `--changed` run, which renders changed sources alone, does not.
- Since 2026-11-12 the nested-scan warning says that the run writes the docs all the same and what the rule will mean, that a board naming both scans reads only the outer one. Its words were "Point at one of them", which read as a refusal while the run carried on, as [the first-visit evaluation](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-12/Screenshots/first-visit/README.md) found; the rule and the behaviour are unchanged.
- Since 2026-11-12 a folder git ignores is no scan: `scansWithin` asks git, through `gitIgnored`, of the docs roots and configuration files it finds, and `scansAbove` does not count an outer scan whose git ignores this folder, after an agent's worktree under the ignored `.claude/worktrees/`, which carries a copy of the configuration, made every run in the checkout warn of a nested scan. It is the owner's rule of 2026-10-19 that what git ignores never becomes part of the map; without git, every one still counts.
- Since 2026-11-19 what makes a folder a scan of its own is named once (`scanMarkers`: a docs root or this tool's configuration file) and read by the search above the workspace and the search below it; a matcher of the same marks for the history's tree writer was built that day and removed when the tree began to write every name. still written and still warned of.

- Since 2026-11-19 ([the probe's third leg](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/windows-and-cli/README.md#third-leg-november-19)) a file the run cannot map, because it cannot be read or because the doc written for it is one the grammar's own reader refuses, is skipped and named in `failed` by its source path with the reason, and the run goes on to write every other doc and the index; each doc is read back by `parseLiveDoc` before it is written. Until then one refused doc stopped the run after every doc was written and before the index, naming the doc and not the source, and the next run called the docs of the failed run unchanged. A failed file's old doc is removed only when the reader refuses it and it holds no authored words. The run also classifies each file a reader reads by the one reading step (`decodeSourceText`) and returns in `readings` the files read as UTF-16, as Windows-1252, and not read as text.
- Since 2026-11-20 two probes of the run's own folders, `directoryExists` before pruning and `isScan` above the workspace, hand a failure of the machine's to `throwIfMachineFailure` ([sourceText.ts](../../engine/src/tooling/sourceText.ts.mdmd.md)), so that it stops the run rather than read as a folder gone or a folder without a scan; before, each read every failure so, and a docs root that could not be probed was pruned of nothing, unsaid. The reviewer's second look of that day found them; a case each holds them. The third it found, `cleanupEmptyParents`, stopped the run so for one commit and was put back the same day by the root's ruling: removing a pruned doc's empty folder is tidying, no fact is read from it, a run stopped there would pass on a second try with nothing mended, and on Windows a folder another program holds is ordinary, so any failure leaves the folder, which its case holds.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Node-defaulted entry point for the Live Documentation generation pipeline.

Wraps the pure host-driven generator core (`generatorCore.ts`) with Node's disk host (`NODE_FILE_HOST`), grammar
loader (`NODE_GRAMMAR_HOST`), git port (`NODE_GIT_HOST`), and ancestor scan probe (`nodeScansAbove`). Browser hosts
import `runLiveDocs` from `generatorCore.ts` directly and never pull in Node's git or grammar disk loaders.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `computeExtractionToolKey` {#symbol-computeextractiontoolkey}
- Type: unknown
- Source: [source](../../../../../packages/generator/src/generator.ts#L38)

#### `createNodeExtractionCacheStore` {#symbol-createnodeextractioncachestore}
- Type: unknown
- Source: [source](../../../../../packages/generator/src/generator.ts#L38)

#### `GenerateLiveDocsOptions` {#symbol-generatelivedocsoptions}
- Type: type (type-only)
- Source: [source](../../../../../packages/generator/src/generator.ts#L41)

#### `LiveDocGeneratorLogger` {#symbol-livedocgeneratorlogger}
- Type: type (type-only)
- Source: [source](../../../../../packages/generator/src/generator.ts#L42)

#### `LiveDocGeneratorResult` {#symbol-livedocgeneratorresult}
- Type: type (type-only)
- Source: [source](../../../../../packages/generator/src/generator.ts#L43)

#### `ScanProgressEvent` {#symbol-scanprogressevent}
- Type: type (type-only)
- Source: [source](../../../../../packages/generator/src/generator.ts#L44)

#### `SourceReadings` {#symbol-sourcereadings}
- Type: type (type-only)
- Source: [source](../../../../../packages/generator/src/generator.ts#L45)

#### `StoredFormOutputOptions` {#symbol-storedformoutputoptions}
- Type: type (type-only)
- Source: [source](../../../../../packages/generator/src/generator.ts#L46)

#### `generateLiveDocs` {#symbol-generatelivedocs}
- Type: function
- Source: [source](../../../../../packages/generator/src/generator.ts#L71)
- Parameters: `options`: [`GenerateLiveDocsOptions`](./generatorCore.ts.mdmd.md#symbol-generatelivedocsoptions)

##### `generateLiveDocs` — Summary
Entry point for the Live Documentation generation pipeline on Node.

Discovers all workspace files matching the configured globs, analyses each for
public symbols and dependencies, and renders deterministic markdown docs under
the configured base layer directory. A doc is rewritten only when its generated
content changed, and only then does its `Generated At` line move. After a run
that writes, the graph index is derived from every doc on disk and written to
`<root>/index.json`.

Supports `--dry-run` (no writes), `--changed` (process git-dirty sources
against full workspace context), and `--include` (explicit file subset)
modes. Stale Live Docs whose sources no longer exist are pruned; a
changed-only run restricts pruning to changed source paths.

Created 2025-11-09; extended with symbol index (2026-01-14), JSON adapter
(2026-01-28), cross-platform hash fix (2026-02-03), the entry index behind
the `Entry` lines (2026-10-15), and host ports for grammars, git, and outer
scans (2026-11-24).

##### `generateLiveDocs` — Parameters
- `options`: Generation configuration including workspace root, config overrides, and logger.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs/promises`
- `node:path` - `path`
- [`liveDocumentationConfig.normalizeLiveDocumentationConfig`](../../engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-normalizelivedocumentationconfig)
- [`core.analyzeSourceFile`](../../engine/src/live-docs/core.ts.mdmd.md#symbol-analyzesourcefile)
- [`extractionCache.ExtractionCacheStore`](../../engine/src/tooling/extractionCache.ts.mdmd.md#symbol-extractioncachestore) (type-only)
- [`gitIgnored`](../../engine/src/tooling/gitIgnored.ts.mdmd.md#symbol-gitignored)
- [`nodeGitHost.NODE_GIT_HOST`](../../engine/src/tooling/nodeGitHost.ts.mdmd.md#symbol-node_git_host)
- [`nodeGrammars.NODE_GRAMMAR_HOST`](../../engine/src/tooling/nodeGrammars.ts.mdmd.md#symbol-node_grammar_host)
- [`nodeHost.NODE_FILE_HOST`](../../engine/src/tooling/nodeHost.ts.mdmd.md#symbol-node_file_host)
- [`nodeHost.registerNodeDiskFallback`](../../engine/src/tooling/nodeHost.ts.mdmd.md#symbol-registernodediskfallback)
- [`nodeOutputSink.createNodeOutputSink`](../../engine/src/tooling/nodeOutputSink.ts.mdmd.md#symbol-createnodeoutputsink)
- [`pathUtils.normalizeWorkspacePath`](../../engine/src/tooling/pathUtils.ts.mdmd.md#symbol-normalizeworkspacepath)
- [`sourceText.throwIfMachineFailure`](../../engine/src/tooling/sourceText.ts.mdmd.md#symbol-throwifmachinefailure)
- [`workspaceFiles.FileHost`](../../engine/src/tooling/workspaceFiles.ts.mdmd.md#symbol-filehost) (type-only)
- [`generatorCore.GenerateLiveDocsOptions`](./generatorCore.ts.mdmd.md#symbol-generatelivedocsoptions) (type-only)
- [`generatorCore.LiveDocGeneratorLogger`](./generatorCore.ts.mdmd.md#symbol-livedocgeneratorlogger) (type-only)
- [`generatorCore.LiveDocGeneratorResult`](./generatorCore.ts.mdmd.md#symbol-livedocgeneratorresult) (type-only)
- [`generatorCore.ScanProgressEvent`](./generatorCore.ts.mdmd.md#symbol-scanprogressevent) (type-only)
- [`generatorCore.SourceReadings`](./generatorCore.ts.mdmd.md#symbol-sourcereadings) (type-only)
- [`generatorCore.StoredFormOutputOptions`](./generatorCore.ts.mdmd.md#symbol-storedformoutputoptions) (type-only)
- [`generatorCore.runLiveDocs`](./generatorCore.ts.mdmd.md#symbol-runlivedocs)
- [`generatorCore.scanMarkers`](./generatorCore.ts.mdmd.md#symbol-scanmarkers)
- [`nodeExtractionCache.computeExtractionToolKey`](./nodeExtractionCache.ts.mdmd.md#symbol-computeextractiontoolkey)
- [`nodeExtractionCache.createNodeExtractionCacheStore`](./nodeExtractionCache.ts.mdmd.md#symbol-createnodeextractioncachestore)
<!-- LIVE-DOC:END Dependencies -->
