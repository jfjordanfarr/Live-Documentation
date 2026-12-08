# `packages/engine/src/live-docs/history/bundled.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/history/bundled.ts`
- File Bytes: 2729
- Generated At: 2026-12-08T22:05:35.879Z

## Authored
### Purpose
A commit's summary as a person or a command reads it: the documents the configuration's bundle exclusions (`bundleExclude`) name taken out of its document links and its files' `Cited By` lists, by the rule the bundle reads today's graph by (`excluded` in `relatedDocs.ts`). The history command applies it to each summary as it reads the cache into the sequence.

### Notes
- Written 2026-11-19, when the bundle's exclusions moved out of the summaries and out of the lens's key ([the decision](../../../../../../../.mdmd/layer-3/architectural-decisions.mdmd.md#every-name-of-a-commits-tree-stands-and-the-bundles-exclusions-apply-where-summaries-are-read-recorded-2026-11-19)). The session archive had moved the day before and its patterns with it, so the records under its former path counted as linked documents at 188 old steps, and only a rebuild could have mended that while the summarizing process applied the exclusions. Now a summary keeps every linked and citing document and an edit of `bundleExclude` rewrites the sequence from the cache.
- A list emptied is left out, as the summarizing process writes a file no document cites, so that a summary read through this function with the exclusions it was made under is the summary as it was made byte for byte; that is how 54 commits, and later 84 through the command's own regeneration, were checked against the cache of the lens before ([the probe](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/history-rebuild-cost/README.md)).
- Not part of the summarizing process and not in the lens's key; it must stay so, or an edit of the exclusions would again cost a rebuild.
- A citing document is held to the exclusions by its path, which the summary keeps since format 4; the doc's label writes a backtick as an apostrophe, and would miss a pattern that names one.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
A change's summary as a person or a command reads it: the documents the configuration's bundle exclusions name
taken out of its document links and its `Cited By` lists, by the rule the bundle reads today's graph by
(`excluded` in `relatedDocs.ts`).

Since 2026-11-19 a summary keeps every document a file's words link to and every document that cites a file, with
no bundle exclusion applied, and the exclusion is applied here, where the history command reads the summaries into
the sequence. So `bundleExclude` is not in the lens's key: an edit of it rewrites the sequence from the cache in
minutes rather than summarizing every change again. Before, the summarizing process applied it and the key held the
whole configuration, so that the archive's move of 2026-11-18, whose patterns moved with it, left the records under
the archive's former path linked at every old change until a rebuild. This module is not the summarizing
process's and is not in the key.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `bundledSummary` {#symbol-bundledsummary}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/bundled.ts#L23)
- Returns: [`CommitSummary`](./summary.ts.mdmd.md#symbol-commitsummary)
- Parameters: `summary`: [`CommitSummary`](./summary.ts.mdmd.md#symbol-commitsummary)

##### `bundledSummary` — Summary
The summary without the documents `bundleExclude` names, in its files, dependency links, document links and files' `Cited By`; the summary itself is left as it was.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`liveDocumentationConfig.isDocumentArchetype`](../../config/liveDocumentationConfig.ts.mdmd.md#symbol-isdocumentarchetype)
- [`summary.CommitSummary`](./summary.ts.mdmd.md#symbol-commitsummary) (type-only)
- [`relatedDocs.excluded`](../relatedDocs.ts.mdmd.md#symbol-excluded)
<!-- LIVE-DOC:END Dependencies -->
