# `packages/generator/src/generator.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/generator/src/generator.test.ts`
- File Bytes: 71012
- Generated At: 2026-12-08T04:51:34.482Z

## Authored
### Purpose
Validates generation and pruning, including the distinction between the full workspace context needed to resolve links and entries and the subset of source docs a changed-only run writes.

### Notes
- Ensures the Stage‑0 pruning safeguards added during the generator refactor (see [2025-11-10 summary](../../../../../AI-Agent-Workspace/AgentSessionHistory/2025/11/Summarized/2025-11-10.SUMMARIZED.md)) remain regression-tested.
- The changed-only fixture compares a selected doc with full generation when it uses an unchanged symbol provider and manifest. The removal fixture checks changed deletion and rename paths and keeps a stale doc with authored purpose while pruning un-authored stale docs. The include fixture checks that a selected file still links to an unincluded provider.
- The nested-workspace fixture commits source files under a parent Git repository, modifies a sibling outside the scan and then the source inside it; only the latter selects a Live Doc, whose explicit imported type still links to its provider.
- The DOM fixture gives a script one visible page, one Git-ignored page and one configured-excluded page with the same id. Only the visible page can appear in the generated doc; changing the ignored page leaves Git clean and the doc unchanged. A standalone analysis without an index still finds all three nearby pages.
- Git failure fixtures distinguish a clean change set from a non-repository or broken status while checking that a normal full run needs no Git repository.
- Full-generation fixtures add a formerly absent provider, retarget a package's main entry, and change the provider's public surface while preserving authored text; they also check a stable second run's docs and graph. Direct, named, default, namespace, star and cyclic re-export targets keep real anchors, including a barrel's link to a provider whose same-name type and value have different headings; an actually missing named export retains only its known file link.
- The unread fixture (2026-10-22, [Turn 8 of the October 21 session](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-21/2026-10-21.1.record.md#turn-8)) holds a workflow, a `Makefile`, a TypeScript file, an image and a readme under the default configuration: the first two docs start with the note that no reader handles their kind and keep their generated regions to what was detected, the source file and the image start with the pending placeholders, and the readme gets no doc. An author's rewrite of the note survives the next run, and a doc holding only the note is pruned once its file goes. Seeding the default block for every file fails the first case, and counting the note as authored content the last.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:child_process` - `execFileSync`
- `node:fs` - `nodeFs`
- `node:fs/promises`
- `node:module` - `syncBuiltinESMExports`
- `node:os`
- `node:path`
- [`liveDocumentationConfig.DEFAULT_LIVE_DOCUMENTATION_CONFIG`](../../engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-default_live_documentation_config)
- [`liveDocumentationConfig.LIVE_DOCUMENTATION_FILE_EXTENSION`](../../engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-live_documentation_file_extension)
- [`liveDocumentationConfig.normalizeLiveDocumentationConfig`](../../engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-normalizelivedocumentationconfig)
- [`core.analyzeSourceFile`](../../engine/src/live-docs/core.ts.mdmd.md#symbol-analyzesourcefile)
- [`document.UNSUPPORTED_NOTE`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-unsupported_note)
- [`document.parseLiveDoc`](../../engine/src/live-docs/document.ts.mdmd.md#symbol-parselivedoc)
- [`graphFiles.readLiveDocGraph`](../../engine/src/live-docs/graphFiles.ts.mdmd.md#symbol-readlivedocgraph)
- [`summary.summarizeGraph`](../../engine/src/live-docs/history/summary.ts.mdmd.md#symbol-summarizegraph)
- [`processMark.machineFailure`](../../engine/src/live-docs/processMark.ts.mdmd.md#symbol-machinefailure)
- [`nodeGrammars.NODE_GRAMMAR_HOST`](../../engine/src/tooling/nodeGrammars.ts.mdmd.md#symbol-node_grammar_host)
- [`nodeHost.NODE_FILE_HOST`](../../engine/src/tooling/nodeHost.ts.mdmd.md#symbol-node_file_host)
- [`nodeOutputSink.NODE_OUTPUT_SINK`](../../engine/src/tooling/nodeOutputSink.ts.mdmd.md#symbol-node_output_sink)
- [`workspaceFiles.FileHost`](../../engine/src/tooling/workspaceFiles.ts.mdmd.md#symbol-filehost) (type-only)
- [`workspaceFiles.FolderEntries`](../../engine/src/tooling/workspaceFiles.ts.mdmd.md#symbol-folderentries) (type-only)
- [`workspaceFiles.OutputSink`](../../engine/src/tooling/workspaceFiles.ts.mdmd.md#symbol-outputsink) (type-only)
- [`generator.generateLiveDocs`](./generator.ts.mdmd.md#symbol-generatelivedocs)
- [`generatorCore.runLiveDocs`](./generatorCore.ts.mdmd.md#symbol-runlivedocs)
- `vitest` - `afterEach`, `beforeEach`, `describe`, `expect`, `it`, `vi`
<!-- LIVE-DOC:END Dependencies -->
