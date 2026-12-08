# `scripts/live-docs/inspect/emit.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/live-docs/inspect/emit.ts`
- File Bytes: 34602
- Generated At: 2026-12-08T20:42:25.391Z

## Authored
### Purpose
What the inspect CLI prints: node descriptors, and the text or JSON of a path, a symbol path, a fan-out, the files a path reaches, the disconnected groups of the files, a dual-direction search, or a miss.

### Notes
- Gathered here on 2026-09-28 from the four description and emission modules extracted from the inspect CLI on 2025-12-19; the JSON payload shapes are unchanged.
- A frontier entry stopped by a reference with no target in the graph says "(X is outside the scan)" since 2026-10-14, the Explorer's words for the same fact; it had said "missing".
- `emitReachableResult` (2026-10-14, [Turn 7](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-14/2026-10-14.1.record.md#turn-7)) prints the files a path reaches, nearest first with their hops, one list per direction, and the JSON kind `reachable`; it is the headless twin of the Explorer's destination field.
- With `--verbose`, a node descriptor carries one entry per public symbol with the Summary, Remarks and Parameters sections of its doc; the Parameters bullets are read here from the section text, the one place inspect interprets a documentation section.
- `emitReachableFromEntries` (2026-10-15) prints the entries walk: in text the entry points with `entryWords` of their lines and `test` for a test, then the reached, the unreachable with their archetypes and the tests-only; in JSON the engine's `Reachability` object with the kind and the depth.
- The frontier's lines separate the file from its reason with a colon since 2026-10-18; they carried the only em dash in the commands' printed text, where every other line uses a colon or two spaces.
- Since 2026-10-22 ([Turn 8 of the October 21 session](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-21/2026-10-21.1.record.md#turn-8)) the entries walk prints the files not read, whose kind no reader handles, between the unreachable and the tests-only, and its JSON carries them as `unread`.
- `emitGroups` (2026-11-02) prints the engine's `fileGroups`: the summary line, each group of two or more by its size and seed, then the lone files, every file with its doc; in JSON the engine's object with the kind and the number of files. The ask and the owner's answers are in [Turns 2 to 4 of the November 2 record](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-02/2026-11-02.1.record.md#turn-2).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
What the inspect CLI prints: node descriptors, and the text or JSON of a
path, a symbol path, a fan-out, the files a path reaches from a file or from
the entry points, the disconnected groups of the files, a dual-direction
search, or a miss.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `NodeDescriptor` {#symbol-nodedescriptor}
- Type: interface
- Source: [source](../../../../../scripts/live-docs/inspect/emit.ts#L30)

##### `NodeDescriptor` — Summary
Descriptor for a node in path output.

#### `HopDescriptor` {#symbol-hopdescriptor}
- Type: interface
- Source: [source](../../../../../scripts/live-docs/inspect/emit.ts#L38)

##### `HopDescriptor` — Summary
Descriptor for a hop (edge) in path output.

#### `SymbolDescriptor` {#symbol-symboldescriptor}
- Type: interface
- Source: [source](../../../../../scripts/live-docs/inspect/emit.ts#L44)

##### `SymbolDescriptor` — Summary
Descriptor for a public symbol.

#### `SymbolParameterDescriptor` {#symbol-symbolparameterdescriptor}
- Type: interface
- Source: [source](../../../../../scripts/live-docs/inspect/emit.ts#L52)

##### `SymbolParameterDescriptor` — Summary
Descriptor for a symbol parameter.

#### `describeNode` {#symbol-describenode}
- Type: function
- Source: [source](../../../../../scripts/live-docs/inspect/emit.ts#L69)
- Returns: [`NodeDescriptor`](#symbol-nodedescriptor)
- Parameters: `graph`: [`LiveDocGraph`](../../../packages/engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph)

##### `describeNode` — Summary
Creates a descriptor for a node in the graph.

##### `describeNode` — Parameters
- `codePath`: The code path of the node
- `graph`: The Live Doc graph
- `verbose`: If true, includes full symbol lists

##### `describeNode` — Returns
Node descriptor with optional symbol information

#### `buildSymbolDescriptors` {#symbol-buildsymboldescriptors}
- Type: function
- Source: [source](../../../../../scripts/live-docs/inspect/emit.ts#L100)
- Returns: [`SymbolDescriptor`](#symbol-symboldescriptor)[]
- Parameters: `file`: [`GraphFile`](../../../packages/engine/src/live-docs/graph.ts.mdmd.md#symbol-graphfile)

##### `buildSymbolDescriptors` — Summary
Builds symbol descriptors from a file's public symbols: one per name, with the
Summary, Remarks and Parameters sections of the first symbol that carries it.

##### `buildSymbolDescriptors` — Parameters
- `file`: The file of the graph

##### `buildSymbolDescriptors` — Returns
Array of symbol descriptors with documentation

#### `emitPathResult` {#symbol-emitpathresult}
- Type: function
- Source: [source](../../../../../scripts/live-docs/inspect/emit.ts#L158)
- Parameters: `direction`: [`Direction`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-direction); `graph`: [`LiveDocGraph`](../../../packages/engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph); `asked`: [`AskedEnds`](#symbol-askedends)

##### `emitPathResult` — Summary
Emits a successful path result.

##### `emitPathResult` — Parameters
- `direction`: Traversal direction used
- `graph`: The Live Doc graph
- `json`: If true, emit JSON format
- `pathNodes`: Array of node IDs in the path
- `verbose`: If true, include symbol details

#### `emitNotFound` {#symbol-emitnotfound}
- Type: function
- Source: [source](../../../../../scripts/live-docs/inspect/emit.ts#L208)
- Parameters: `direction`: [`Direction`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-direction); `graph`: [`LiveDocGraph`](../../../packages/engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph); `result`: [`PathSearchResult`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-pathsearchresult); `asked`: [`AskedEnds`](#symbol-askedends)

##### `emitNotFound` — Summary
Emits a "path not found" result: one line that says no path runs this way and, when one runs the other way, the
exact command that asks for it, as the Explorer offers the reverse question as a link (the owner, 2025-12-18: "we
should show no results and offer the reverse (via hyperlink)"). The JSON keeps the walk's frontier as well.

##### `emitNotFound` — Parameters
- `reverse`: The hops of the path from `to` to `from` the same way, when one runs.

#### `AskedEnds` {#symbol-askedends}
- Type: interface
- Source: [source](../../../../../scripts/live-docs/inspect/emit.ts#L251)

##### `AskedEnds` — Summary
The two ends of a path as asked, and which gave way when one held the other (see the engine's `endsApart`).

#### `reverseCommand` {#symbol-reversecommand}
- Type: function
- Source: [source](../../../../../scripts/live-docs/inspect/emit.ts#L282)
- Parameters: `direction`: [`Direction`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-direction)

##### `reverseCommand` — Summary
The command that asks the reverse question: from the end back to the start, the same way.

#### `NEIGHBOURS_LISTED` {#symbol-neighbours_listed}
- Type: const
- Source: [source](../../../../../scripts/live-docs/inspect/emit.ts#L288)

##### `NEIGHBOURS_LISTED` — Summary
How many of a file's neighbours one way are listed before the rest are counted.

#### `emitNeighbourResult` {#symbol-emitneighbourresult}
- Type: function
- Source: [source](../../../../../scripts/live-docs/inspect/emit.ts#L296)
- Parameters: `graph`: [`LiveDocGraph`](../../../packages/engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph); `documents`: [`FileDocuments`](#symbol-filedocuments)

##### `emitNeighbourResult` — Summary
Emits a file's direct neighbours each way asked: what it depends on (outbound) and what depends on it (inbound),
each list counted, sorted by path, and cut at {@link NEIGHBOURS_LISTED} with the number cut said. Until 2026-11-22
this printed every terminal path whole, up to 200 of them, each repeating the file, so that the users of a file
were only the second name of each line (the parity probe of that day).

#### `FileDocuments` {#symbol-filedocuments}
- Type: interface
- Source: [source](../../../../../scripts/live-docs/inspect/emit.ts#L379)

##### `FileDocuments` — Summary
A file's related documents, both ways, by their workspace-relative paths: the documents its authored words cite, and
the documents whose links cite it, as its doc's `Cited By` section lists them (2026-10-22).

#### `ReachedFiles` {#symbol-reachedfiles}
- Type: interface
- Source: [source](../../../../../scripts/live-docs/inspect/emit.ts#L385)

##### `ReachedFiles` — Summary
The files a path reaches one way from a file, nearest first, each with the hops to it.

#### `emitReachableResult` {#symbol-emitreachableresult}
- Type: function
- Source: [source](../../../../../scripts/live-docs/inspect/emit.ts#L402)
- Parameters: `reached`: [`ReachedFiles`](#symbol-reachedfiles)[]; `graph`: [`LiveDocGraph`](../../../packages/engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph)

##### `emitReachableResult` — Summary
Emits every file a path reaches from a file, one list per direction asked:
the headless form of the Explorer's destination field, which offers the
same files with the same distances.

##### `emitReachableResult` — Parameters
- `from`: Source node code path
- `graph`: The Live Doc graph
- `json`: If true, emit JSON format
- `maxDepth`: Maximum depth used
- `reached`: The files reached, per direction, nearest first
- `verbose`: If true, include symbol details

#### `emitReachableFromEntries` {#symbol-emitreachablefromentries}
- Type: function
- Source: [source](../../../../../scripts/live-docs/inspect/emit.ts#L448)
- Parameters: `result`: [`Reachability`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-reachability-interface); `graph`: [`LiveDocGraph`](../../../packages/engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph)

##### `emitReachableFromEntries` — Summary
Emits what the entry points reach: the headless form of the Knowledge Sources
panel, whose JSON export carries the same object. The text names every entry
with its reasons, then the files reached nearest first, the files no entry
reaches with their archetypes, and the files only a test reaches.

##### `emitReachableFromEntries` — Parameters
- `graph`: The Live Doc graph
- `json`: If true, emit JSON format
- `maxDepth`: Maximum depth used
- `result`: The engine's reachability from the graph's entry points

#### `emitGroups` {#symbol-emitgroups}
- Type: function
- Source: [source](../../../../../scripts/live-docs/inspect/emit.ts#L512)
- Parameters: `result`: [`FileGroups`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-filegroups-interface); `graph`: [`LiveDocGraph`](../../../packages/engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph)

##### `emitGroups` — Summary
Emits the disconnected groups of the files: the headless form of the
Knowledge Sources panel's Groups section, whose JSON export carries the same
object. A group is two or more files joined by dependencies, whichever way
they run; a file joined to none stands alone. The text says how many of
each, then each group, largest first, by its seed (its most connected file)
and its size, then the lone files; the JSON lists every group's members.

##### `emitGroups` — Parameters
- `graph`: The Live Doc graph
- `json`: If true, emit JSON format
- `result`: The engine's groups of the graph's files

#### `emitCommunities` {#symbol-emitcommunities}
- Type: function
- Source: [source](../../../../../scripts/live-docs/inspect/emit.ts#L544)
- Parameters: `result`: [`GraphCommunitiesResult`](../../../packages/engine/src/live-docs/communities.ts.mdmd.md#symbol-graphcommunitiesresult); `graph`: [`LiveDocGraph`](../../../packages/engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph)

##### `emitCommunities` — Summary
Emits the emergent Leiden communities of the graph's main connected component:
the headless CLI counterpart of 3D Local Map Flow at `Context: Scan root`,
powered by the exact same shared engine (`@live-documentation/engine/live-docs/communities`).

#### `emitDualDirectionResult` {#symbol-emitdualdirectionresult}
- Type: function
- Source: [source](../../../../../scripts/live-docs/inspect/emit.ts#L613)
- Parameters: `outboundResult`: [`PathSearchResult`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-pathsearchresult); `inboundResult`: [`PathSearchResult`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-pathsearchresult); `graph`: [`LiveDocGraph`](../../../packages/engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph); `asked`: [`AskedEnds`](#symbol-askedends)

##### `emitDualDirectionResult` — Summary
Emits results for a dual-direction (both forward and reverse) file-level search.
Reports both paths if found, clearly labeling the direction of each.

##### `emitDualDirectionResult` — Parameters
- `from`: Source node code path
- `graph`: The Live Doc graph
- `inboundResult`: Result of inbound search
- `json`: If true, emit JSON format
- `outboundResult`: Result of outbound search
- `to`: Target node code path
- `verbose`: If true, include symbol details

#### `emitSymbolPathResult` {#symbol-emitsymbolpathresult}
- Type: function
- Source: [source](../../../../../scripts/live-docs/inspect/emit.ts#L707)
- Parameters: `symbolPath`: [`SymbolHop`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-symbolhop)[]; `from`: [`SymbolReference`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-symbolreference); `to`: [`SymbolReference`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-symbolreference); `direction`: [`Direction`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-direction); `graph`: [`LiveDocGraph`](../../../packages/engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph)

##### `emitSymbolPathResult` — Summary
Emits a successful symbol-aware path result.

##### `emitSymbolPathResult` — Parameters
- `direction`: Traversal direction used
- `from`: Source symbol reference
- `graph`: The Live Doc graph
- `json`: If true, emit JSON format
- `symbolPath`: Array of symbol hops in the path
- `to`: Target symbol reference

#### `emitSymbolPathNotFound` {#symbol-emitsymbolpathnotfound}
- Type: function
- Source: [source](../../../../../scripts/live-docs/inspect/emit.ts#L750)
- Parameters: `from`: [`SymbolReference`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-symbolreference); `to`: [`SymbolReference`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-symbolreference); `direction`: [`Direction`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-direction)

##### `emitSymbolPathNotFound` — Summary
Emits a "symbol path not found" result.

##### `emitSymbolPathNotFound` — Parameters
- `direction`: Traversal direction used
- `from`: Source symbol reference
- `json`: If true, emit JSON format
- `to`: Target symbol reference

#### `emitDualDirectionSymbolResult` {#symbol-emitdualdirectionsymbolresult}
- Type: function
- Source: [source](../../../../../scripts/live-docs/inspect/emit.ts#L780)
- Parameters: `from`: [`SymbolReference`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-symbolreference); `to`: [`SymbolReference`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-symbolreference); `outboundResult`: [`SymbolPathSearchResult`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-symbolpathsearchresult); `inboundResult`: [`SymbolPathSearchResult`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-symbolpathsearchresult); `graph`: [`LiveDocGraph`](../../../packages/engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph)

##### `emitDualDirectionSymbolResult` — Summary
Emits results for a dual-direction symbol path search.

##### `emitDualDirectionSymbolResult` — Parameters
- `from`: Source symbol reference
- `graph`: The Live Doc graph
- `inboundResult`: Result of inbound symbol search
- `json`: If true, emit JSON format
- `outboundResult`: Result of outbound symbol search
- `to`: Target symbol reference
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:path` - `path`
- [`communities.GraphCommunitiesResult`](../../../packages/engine/src/live-docs/communities.ts.mdmd.md#symbol-graphcommunitiesresult) (type-only)
- [`document.NOT_READ`](../../../packages/engine/src/live-docs/document.ts.mdmd.md#symbol-not_read)
- [`document.PARTLY_READ`](../../../packages/engine/src/live-docs/document.ts.mdmd.md#symbol-partly_read)
- [`document.entryWords`](../../../packages/engine/src/live-docs/document.ts.mdmd.md#symbol-entrywords)
- [`document.lineSpansWords`](../../../packages/engine/src/live-docs/document.ts.mdmd.md#symbol-linespanswords)
- [`document.symbolName`](../../../packages/engine/src/live-docs/document.ts.mdmd.md#symbol-symbolname)
- [`graph.GraphFile`](../../../packages/engine/src/live-docs/graph.ts.mdmd.md#symbol-graphfile) (type-only)
- [`graph.LiveDocGraph`](../../../packages/engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph) (type-only)
- [`leftUnlinked.leftUnlinkedByReason`](../../../packages/engine/src/live-docs/leftUnlinked.ts.mdmd.md#symbol-leftunlinkedbyreason)
- [`pathfind.Direction`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-direction) (type-only)
- [`pathfind.FileGroups`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-filegroups-interface) (type-only)
- [`pathfind.OneWay`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-oneway) (type-only)
- [`pathfind.PathSearchResult`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-pathsearchresult) (type-only)
- [`pathfind.Reachability`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-reachability-interface) (type-only)
- [`pathfind.SymbolHop`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-symbolhop) (type-only)
- [`pathfind.SymbolPathSearchResult`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-symbolpathsearchresult) (type-only)
- [`pathfind.SymbolReference`](../../../packages/engine/src/live-docs/pathfind.ts.mdmd.md#symbol-symbolreference) (type-only)
- [`resolve.resolveAnchorToSymbolName`](./resolve.ts.mdmd.md#symbol-resolveanchortosymbolname)
<!-- LIVE-DOC:END Dependencies -->
