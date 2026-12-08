# `scripts/live-docs/inspect.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/live-docs/inspect.ts`
- Entry: command `live-docs:inspect` of [`package.json`](../../package.json.mdmd.md)
- File Bytes: 27262
- Generated At: 2026-12-08T22:05:39.054Z

## Authored
### Purpose
Trace Live Documentation dependencies from the command line, supporting outbound and inbound lookups between artefacts, fan-out exploration when only a starting point is supplied, with `--reachable` every file a path reaches from the start with its hops, with `--reachable` alone the entry points the docs declare and what they reach, and with `--groups` the disconnected groups of the files.

### Notes
- Emits stable JSON payloads for path, not-found, fanout, symbol-path and dual-direction searches, flags max-depth cut-offs, and lists the dependencies that resolved to no file. Symbol nodes carry documentation summaries and parameter notes, so comment-based help from sources like PowerShell flows straight into results.
- Since 2026-09-28 it reads the graph derived from the docs. The fallback that tried `.mdmd/layer-4` when the configured root held nothing is gone: configuration is the only place a layout comes from.
- `--reachable` (2026-10-14, [Turn 7](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-14/2026-10-14.1.record.md#turn-7); [the decision](../../../../.mdmd/layer-3/architectural-decisions.mdmd.md#one-walk-under-the-cli-and-the-explorer-and-a-destination-field-that-offers-only-what-connects-recorded-2026-10-14)) is the headless form of the Explorer's destination field, from the same engine walk: every file a path reaches, nearest first, one list per direction, both with `--direction both`. A fan-out asked both ways is refused with a message: it had silently listed the inbound paths, because the neighbour function read "both" as inbound.
- `--reachable` without `--from` (2026-10-15, [Turn 4](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-15/2026-10-15.1.record.md#turn-4); [the decision](../../../../.mdmd/layer-3/architectural-decisions.mdmd.md#entry-points-are-written-on-the-entry-and-what-they-reach-is-one-walk-recorded-2026-10-15)) is the headless form of the Knowledge Sources panel: the engine's `reachability` from every file an `Entry` line or the test archetype marks, printed as the entries with their reasons, the files reached nearest first, the files no entry reaches with their archetypes, and the files only a test reaches; `--json` prints the engine's object, which the panel's export writes too. It takes no `--to` and no `--direction`, since from the entries the walk runs along what they depend on.
- `--at <commit>` and `--between <a> <b>` (2026-10-17, C9 of [the plan](../../../../.mdmd/layer-3/change-over-time.mdmd.md)) answer from `<root>/history/history.json`, never from today's docs: at a commit, with `--from`, whether the file existed and its wires with their counts, and with `--reachable`, the walk from that commit's entries by the same `reachability`; between two commits, the files created, deleted, renamed and resized (headed Created and Deleted since 2026-10-30, the owner's words of 2026-10-26, where they had been Born and Dead; the JSON keeps the format's `born` and `dead`) and the wires added and removed, each file followed through every rename between. Each answer says first that it comes from the shape alone, a commit is named by a prefix of its id, and a workspace with no history is refused with the command that computes it.
- Since 2026-10-18 `--version` prints the engine package's version, whose graph and pathfinder answer every question, through [cli.ts](cli.ts.mdmd.md), and a reader that closes the pipe early, as `head` does, ends the listing quietly instead of with an EPIPE trace.
- A fan-out from a file (2026-10-22, [the decision](../../../../.mdmd/layer-3/architectural-decisions.mdmd.md#related-documents-run-both-ways-a-docs-cited-by-section-is-generated-from-the-documents-own-links-recorded-2026-10-22)) also names the file's documents both ways, `Cites:` from its doc's authored words by `relatedDocsOf` and `Cited by:` from its doc's `Cited By` section, and `--json` carries them as `documents`; the headless form of the reader's Cited By list and the 3D picture's citation lines.
- `--groups` (2026-11-02) is the headless form of the Knowledge Sources panel's Groups section, from the engine's `fileGroups`: how many files hang together in how many groups and how many stand alone, each group by its seed and size, largest first, then the lone files; `--json` prints `{ kind, files, groups: [{ seed, size, members }], alone }`. The groups are of the whole graph as today's docs say, so it refuses `--from`, `--to`, `--direction`, `--reachable`, `--at` and `--between`. The ask and the owner's answers are in [Turns 2 to 4 of the November 2 record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-02/2026-11-02.1.record.md#turn-2).
- Since 2026-11-12 a refused argument ends through `runCommand` in [cli.ts](cli.ts.mdmd.md), one line with the command that lists the options, and an option is never taken as the value of another (`--from --to` read `--to` as a path). The usage says that a symbol in `--from` needs `--to`, which the fan-out refuses for a symbol; the CLI reference's positional "quick summary" form, which the command never accepted, went from the guide the same day.
- Since 2026-11-29 a path's ends are read by `resolveEnd` in [resolve.ts](inspect/resolve.ts.mdmd.md), moved there unchanged so that [the link command](link.ts.mdmd.md) reads a typed name by the same rule.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Live Documentation inspect CLI.

Provides pathfinding capabilities across the Live Doc dependency graph.
Supports both file-level and symbol-level searches, and the walk from the
entry points and the disconnected groups of the files that the Knowledge
Sources panel shows; and, from the history
the history command computed, a file's wires and the walk from the entries
at a past commit (`--at`) and what changed between two commits
(`--between`).

Usage: npm run live-docs:inspect -- [options]
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:process` - `process`
- [`liveDocumentationConfig.DEFAULT_LIVE_DOCUMENTATION_CONFIG`](../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-default_live_documentation_config)
- [`LiveDocumentationConfig`](../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-livedocumentationconfig) (type-only)
- [`liveDocumentationConfig.isDocumentArchetype`](../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-isdocumentarchetype)
- [`liveDocumentationConfig.normalizeLiveDocumentationConfig`](../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-normalizelivedocumentationconfig)
- [`communities.graphCommunities`](../../packages/engine/src/live-docs/communities.ts.mdmd.md#symbol-graphcommunities)
- [`graph.GraphFile`](../../packages/engine/src/live-docs/graph.ts.mdmd.md#symbol-graphfile) (type-only)
- [`graph.LiveDocGraph`](../../packages/engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph) (type-only)
- [`graph.resolveDocLink`](../../packages/engine/src/live-docs/graph.ts.mdmd.md#symbol-resolvedoclink)
- [`graphFiles.readLiveDocGraph`](../../packages/engine/src/live-docs/graphFiles.ts.mdmd.md#symbol-readlivedocgraph)
- [`pathfind.Direction`](../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-direction) (type-only)
- [`pathfind.OneWay`](../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-oneway) (type-only)
- [`pathfind.endsApart`](../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-endsapart-function)
- [`pathfind.fileGroups`](../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-filegroups-function)
- [`pathfind.getNeighbors`](../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-getneighbors)
- [`pathfind.reachFrom`](../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-reachfrom)
- [`pathfind.reachability`](../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-reachability-function)
- [`pathfind.searchGraph`](../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-searchgraph)
- [`pathfind.searchSymbolPath`](../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-searchsymbolpath)
- [`relatedDocs.excluded`](../../packages/engine/src/live-docs/relatedDocs.ts.mdmd.md#symbol-excluded)
- [`relatedDocs.relatedDocsOf`](../../packages/engine/src/live-docs/relatedDocs.ts.mdmd.md#symbol-relateddocsof)
- [`cli.UsageError`](./cli.ts.mdmd.md#symbol-usageerror)
- [`cli.endQuietlyWhenThePipeCloses`](./cli.ts.mdmd.md#symbol-endquietlywhenthepipecloses)
- [`cli.optionValue`](./cli.ts.mdmd.md#symbol-optionvalue)
- [`cli.packageVersion`](./cli.ts.mdmd.md#symbol-packageversion)
- [`cli.readConfiguration`](./cli.ts.mdmd.md#symbol-readconfiguration)
- [`cli.runCommand`](./cli.ts.mdmd.md#symbol-runcommand)
- [`cli.workspaceFolder`](./cli.ts.mdmd.md#symbol-workspacefolder)
- [`emit.emitCommunities`](./inspect/emit.ts.mdmd.md#symbol-emitcommunities)
- [`emit.emitDualDirectionResult`](./inspect/emit.ts.mdmd.md#symbol-emitdualdirectionresult)
- [`emit.emitDualDirectionSymbolResult`](./inspect/emit.ts.mdmd.md#symbol-emitdualdirectionsymbolresult)
- [`emit.emitGroups`](./inspect/emit.ts.mdmd.md#symbol-emitgroups)
- [`emit.emitNeighbourResult`](./inspect/emit.ts.mdmd.md#symbol-emitneighbourresult)
- [`emit.emitNotFound`](./inspect/emit.ts.mdmd.md#symbol-emitnotfound)
- [`emit.emitPathResult`](./inspect/emit.ts.mdmd.md#symbol-emitpathresult)
- [`emit.emitReachableFromEntries`](./inspect/emit.ts.mdmd.md#symbol-emitreachablefromentries)
- [`emit.emitReachableResult`](./inspect/emit.ts.mdmd.md#symbol-emitreachableresult)
- [`emit.emitSymbolPathNotFound`](./inspect/emit.ts.mdmd.md#symbol-emitsymbolpathnotfound)
- [`emit.emitSymbolPathResult`](./inspect/emit.ts.mdmd.md#symbol-emitsymbolpathresult)
- [`history.HistoryRefusal`](./inspect/history.ts.mdmd.md#symbol-historyrefusal)
- [`history.codePathOf`](./inspect/history.ts.mdmd.md#symbol-codepathof)
- [`history.emitBetween`](./inspect/history.ts.mdmd.md#symbol-emitbetween)
- [`history.emitFileAt`](./inspect/history.ts.mdmd.md#symbol-emitfileat)
- [`history.emitLinksAt`](./inspect/history.ts.mdmd.md#symbol-emitlinksat)
- [`history.emitReachableAt`](./inspect/history.ts.mdmd.md#symbol-emitreachableat)
- [`history.emitWordsAt`](./inspect/history.ts.mdmd.md#symbol-emitwordsat)
- [`history.historyFolder`](./inspect/history.ts.mdmd.md#symbol-historyfolder)
- [`history.readHistory`](./inspect/history.ts.mdmd.md#symbol-readhistory)
- [`history.resolveStep`](./inspect/history.ts.mdmd.md#symbol-resolvestep)
- [`resolve.hasSymbolReference`](./inspect/resolve.ts.mdmd.md#symbol-hassymbolreference)
- [`resolve.parseSymbolReference`](./inspect/resolve.ts.mdmd.md#symbol-parsesymbolreference)
- [`resolve.resolveEnd`](./inspect/resolve.ts.mdmd.md#symbol-resolveend)
- [`resolve.resolveSymbolReference`](./inspect/resolve.ts.mdmd.md#symbol-resolvesymbolreference)
- [`storedFormCli.configForStoredForm`](./storedFormCli.ts.mdmd.md#symbol-configforstoredform)
- [`storedFormCli.readStoredFormGraph`](./storedFormCli.ts.mdmd.md#symbol-readstoredformgraph)
<!-- LIVE-DOC:END Dependencies -->
