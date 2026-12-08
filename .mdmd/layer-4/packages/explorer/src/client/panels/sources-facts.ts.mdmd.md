# `packages/explorer/src/client/panels/sources-facts.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/panels/sources-facts.ts`
- File Bytes: 22437
- Generated At: 2026-12-08T20:42:22.903Z

## Authored
### Purpose
Computes everything the Knowledge Sources panel says from the graph index alone: the bundle's shape (files by archetype, first directory and extension, references between files, the generation span), the files most used and most using, the entry points with their reasons and what a walk from them reaches, what nothing reaches and what only a test reaches, the disconnected groups of the files, and the public symbols of non-test files that no other file names or only tests name, by file. Pure functions over `LiveDocGraph`; the renderer draws what they return and the JSON export writes it out.
- The references between files are the one number not computed here (2026-10-30, [Turn 3](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-30/2026-10-30.1.record.md#turn-3)): the caller hands in the bundle's stats' `references`, the total the sidebar prints, so that the two places cannot give two numbers. Before, the panel counted edges between two files (4,651 on this repository) while the sidebar printed the deduplicated links (4,622).

### Notes
- Written on 2026-10-08 as the software's side of [the dead code sweep](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-08/Probes/dead-code-sweep.md): these are the classes the sweep found computable from the docs. The split the sweep made by hand, a dead symbol from one its own file uses, is not here, since the docs carry no uses within a file; nor are entry points, which the docs cannot yet tell from orphans. Both are said on the panel.
- A file's `users` are its `inbound` list; its `symbolsUsed` are the distinct `toSymbol` slugs of edges from other files, so "used by 116 files, 24 of 58 symbols" reads a barrel honestly where a bare count did not.
- `symbolCount` sums a class's symbols for the panel's headings. Tested in `sources-facts.test.ts` on a seven-file graph whose inbound and outbound lists are derived from its edges as the generator derives them.
- Rewritten on 2026-10-15 ([Turn 4](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-15/2026-10-15.1.record.md#turn-4); [the decision](../../../../../../../.mdmd/layer-3/architectural-decisions.mdmd.md#entry-points-are-written-on-the-entry-and-what-they-reach-is-one-walk-recorded-2026-10-15)) around the engine's `reachability`: the one-hop lists of what nothing references went, since the docs now tell an entry from an orphan, and `reach` carries the starts (each with the words of its `Entry` lines, `test` for a test, and the sample root it lies under), the files reached with their hops, the unreachable and the tests-only, each with its archetype for grouping. `from` walks from the files the person chose instead of the entries; `sampleRoots` come from the bundle.
- Since 2026-10-22 ([Turn 8 of the October 21 session](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-21/2026-10-21.1.record.md#turn-8)) `reach.unread` carries the files no start reaches whose kind no reader handles, with their archetypes, apart from `unreachable`; the test's graph holds a deploy script for it.
- Since 2026-11-02 `groups` carries the engine's `fileGroups`, the same object `inspect --groups --json` prints: the groups of two or more files joined by dependencies either way, each by its most connected file, and the files joined to none. It is of the whole scan, whatever start the person chose for the walk. The ask and the owner's answers are in [Turns 2 to 4 of the November 2 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-02/2026-11-02.1.record.md#turn-2).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
What the Knowledge Sources panel says about a bundle, computed from the
graph index: the bundle's shape, the files most used and most using,
the entry points and what a walk from them reaches, the disconnected groups
the files fall into, and the public symbols that nothing references or only
tests reference. The entries and the walk are the engine's, the same the CLI
prints for `inspect --reachable`; the groups are the engine's, the same the
CLI prints for `inspect --groups` (2026-11-02); the symbol classes are the
ones the dead code sweep of 2026-10-08 found
computable from the docs. What the docs cannot see (a use within a symbol's
own file) is said in the panel, not guessed here. The one number not
computed here is the references between files: the caller hands in the
bundle's stats' total, the number the sidebar prints, so that the two places
give one number (2026-10-30).

Pure-function module: no DOM. The renderer draws what this returns.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Count` {#symbol-count}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/panels/sources-facts.ts#L29)

##### `Count` — Summary
A name and how many of something it has.

#### `BundleShape` {#symbol-bundleshape}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/panels/sources-facts.ts#L35)

##### `BundleShape` — Summary
The bundle's shape: where its docs are, how many files by kind, directory and extension, and when they were generated.

#### `FileUse` {#symbol-fileuse}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/panels/sources-facts.ts#L57)

##### `FileUse` — Summary
A file and the files that reference it.

#### `FileUsing` {#symbol-fileusing}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/panels/sources-facts.ts#L69)

##### `FileUsing` — Summary
A file and the files it references.

#### `FileByArchetype` {#symbol-filebyarchetype}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/panels/sources-facts.ts#L76)

##### `FileByArchetype` — Summary
A file named in a class of the walk, with its archetype for grouping.

#### `StartFile` {#symbol-startfile}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/panels/sources-facts.ts#L82)
- Extends: [`FileByArchetype`](#symbol-filebyarchetype)

##### `StartFile` — Summary
A file the walk starts from: an entry point of the docs, or a file the person asked about.

#### `Reach` {#symbol-reach}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/panels/sources-facts.ts#L93)

##### `Reach` — Summary
What a walk along dependencies reaches from the entry points, or from the files asked about.

#### `SymbolsOfFile` {#symbol-symbolsoffile}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/panels/sources-facts.ts#L119)

##### `SymbolsOfFile` — Summary
A file's public symbols in one class.

#### `SourcesFacts (interface)` {#symbol-sourcesfacts-interface}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/panels/sources-facts.ts#L126)

##### `SourcesFacts (interface)` — Summary
Everything the panel shows that the graph alone can say.

#### `SourcesFactsOptions` {#symbol-sourcesfactsoptions}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/panels/sources-facts.ts#L147)

##### `SourcesFactsOptions` — Summary
What the facts are computed for.

#### `sourcesFacts (function)` {#symbol-sourcesfacts-function}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/panels/sources-facts.ts#L186)
- Returns: [`SourcesFacts`](#symbol-sourcesfacts-interface)
- Parameters: `graph`: [`LiveDocGraph`](../../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph); `options`: [`SourcesFactsOptions`](#symbol-sourcesfactsoptions)

##### `sourcesFacts (function)` — Summary
The facts of a graph. The most-used and most-using lists are capped; the
other lists are whole, since a cut list hides exactly what a person came to
see.

#### `UNSUPPORTED` {#symbol-unsupported}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/panels/sources-facts.ts#L295)

##### `UNSUPPORTED` — Summary
The word for the kind: the search row's badge, the 2D legend's hollow mark, and Knowledge Sources' heading.

#### `NOT_READ` {#symbol-not_read}
- Type: unknown
- Source: [source](../../../../../../../packages/explorer/src/client/panels/sources-facts.ts#L301)

#### `PARTLY_READ` {#symbol-partly_read}
- Type: unknown
- Source: [source](../../../../../../../packages/explorer/src/client/panels/sources-facts.ts#L301)

#### `LEFT_UNLINKED_TITLE` {#symbol-left_unlinked_title}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/panels/sources-facts.ts#L307)

##### `LEFT_UNLINKED_TITLE` — Summary
Knowledge Sources' heading for what the docs say their files' readers left unlinked, beside "Partly read", and the
doc's own heading for it (`Left Unlinked`) in a sentence's case: each reason under it in the run's own words.

#### `UNREAD_LINES_LABEL` {#symbol-unread_lines_label}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/panels/sources-facts.ts#L310)

##### `UNREAD_LINES_LABEL` — Summary
The reader panel's label beside a file's unread lines, the doc's own words for them (`- Unread Lines:`).

#### `NOT_SUPPORTED_YET` {#symbol-not_supported_yet}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/panels/sources-facts.ts#L313)

##### `NOT_SUPPORTED_YET` — Summary
The card's word, where a read file's card says what it offers.

#### `UNSUPPORTED_COUNT` {#symbol-unsupported_count}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/panels/sources-facts.ts#L316)

##### `UNSUPPORTED_COUNT` — Summary
The count's words: at the scan root's place for its undrawn unsupported files and in the picker it opens.

#### `UNSUPPORTED_SENTENCE` {#symbol-unsupported_sentence}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/panels/sources-facts.ts#L323)

##### `UNSUPPORTED_SENTENCE` — Summary
The sentence under the pointer and for assistive technology, for a person who never saw the scan (a colleague handed
a saved copy): which kind no reader reads yet, by its extension, or by its name for a file without one. It names the
tool, to the owner's taste (2026-12-03, by root): the fault is the tool's, not the file's.

#### `SHOW_UNSUPPORTED_FILES` {#symbol-show_unsupported_files}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/panels/sources-facts.ts#L329)

##### `SHOW_UNSUPPORTED_FILES` — Summary
The Display switch that draws or takes away, in the 2D map, the unsupported files no pin holds and no link joins;
taken away, they are counted in their folder's cells.

#### `parseErrorCardLabel` {#symbol-parseerrorcardlabel}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/panels/sources-facts.ts#L365)

##### `parseErrorCardLabel` — Summary
Concise visible parse-error label for a 2D card whose reader hit parse errors (`unreadLines`):
e.g. `"Parse error · line 12"` or `"Parse error · lines 1-3 (the whole file)"`; null when read whole.

#### `parseErrorDetailText` {#symbol-parseerrordetailtext}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/panels/sources-facts.ts#L378)

##### `parseErrorDetailText` — Summary
Plain-English parse-error explanation shared by 2D card tooltips/ARIA, Search tooltips/ARIA, and the Detail Panel:
distinguishes whole-file parse failures from partly-read files and uses singular/plural `line`/`lines`.

#### `unsupportedReason` {#symbol-unsupportedreason}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/panels/sources-facts.ts#L395)

##### `unsupportedReason` — Summary
Whether a reader read a file whole, and when it did not, why, in words: null for a file read whole (or an image,
font or recording, which hold nothing for one); a parse-error explanation when the doc carries `unreadLines`;
otherwise the kind no reader reads yet: `"Live Documentation cannot read .yml files yet."` or
`"Live Documentation cannot read this kind of .xsd file yet."`. The one answer for every surface that asks
(the card, hidden-cell pickers, Search and Detail Panel), taken from the file's doc (`archetype: "unsupported"`
via {@link isUnsupported}, plus `unreadLines` when present), never guessed from its path alone.

#### `leftOutWords` {#symbol-leftoutwords}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/panels/sources-facts.ts#L418)

##### `leftOutWords` — Summary
The words for a count of connections to files the scan left out, which the file's reader and Knowledge Sources say
alike: the number, never a name ("we could state that connections on included files might go to excluded files",
the owner, 2026-12-03).

#### `scanLeftOutWords` {#symbol-scanleftoutwords}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/panels/sources-facts.ts#L428)

##### `scanLeftOutWords` — Summary
The words for one entry of a scan's own record of what it left out (`ScanHead.leftOut`), with the row it stands in:
by whom, and a count of files, or of folders left out whole whose insides were never listed. Counts only, never a
name (the owner, 2026-12-03: "We could include the _number_ of excluded files"). The scanning page writes the
reasons: "leave-out list", "version control", "own output", each optionally followed by ", folders not looked inside".

#### `symbolCount` {#symbol-symbolcount}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/panels/sources-facts.ts#L442)

##### `symbolCount` — Summary
How many symbols a list of files' classes holds in all.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`liveDocumentationConfig.hasReader`](../../../../engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-hasreader)
- [`liveDocumentationConfig.isUnsupported`](../../../../engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-isunsupported)
- [`document.Entry`](../../../../engine/src/live-docs/document.ts.mdmd.md#symbol-entry) (type-only)
- [`document.LineSpan`](../../../../engine/src/live-docs/document.ts.mdmd.md#symbol-linespan) (type-only)
- [`document.NOT_READ`](../../../../engine/src/live-docs/document.ts.mdmd.md#symbol-not_read)
- [`document.PARTLY_READ`](../../../../engine/src/live-docs/document.ts.mdmd.md#symbol-partly_read)
- [`document.entryWords`](../../../../engine/src/live-docs/document.ts.mdmd.md#symbol-entrywords)
- [`document.lineSpansWords`](../../../../engine/src/live-docs/document.ts.mdmd.md#symbol-linespanswords)
- [`graph.GraphFile`](../../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-graphfile) (type-only)
- [`graph.LiveDocGraph`](../../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph) (type-only)
- [`graph.fileAt`](../../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-fileat)
- [`leftOutPaths.connectionsToLeftOut`](../../../../engine/src/live-docs/leftOutPaths.ts.mdmd.md#symbol-connectionstoleftout)
- [`leftUnlinked.LeftUnlinkedReason`](../../../../engine/src/live-docs/leftUnlinked.ts.mdmd.md#symbol-leftunlinkedreason) (type-only)
- [`leftUnlinked.leftUnlinkedByReason`](../../../../engine/src/live-docs/leftUnlinked.ts.mdmd.md#symbol-leftunlinkedbyreason)
- [`pathfind.FileGroups`](../../../../engine/src/live-docs/pathfind.ts.mdmd.md#symbol-filegroups-interface) (type-only)
- [`pathfind.fileGroups`](../../../../engine/src/live-docs/pathfind.ts.mdmd.md#symbol-filegroups-function)
- [`pathfind.reachability`](../../../../engine/src/live-docs/pathfind.ts.mdmd.md#symbol-reachability-function)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/architectural-decisions.mdmd.md`](../../../../../../layer-3/architectural-decisions.mdmd.md)
<!-- LIVE-DOC:END Cited By -->
