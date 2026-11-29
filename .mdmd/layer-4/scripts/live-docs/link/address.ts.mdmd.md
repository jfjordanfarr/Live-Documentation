# `scripts/live-docs/link/address.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/live-docs/link/address.ts`
- Generated At: 2026-11-29T22:17:06.010Z

## Authored
### Purpose
What [the link command](../link.ts.mdmd.md) makes, apart from its process: the command line parsed (`parseLinkArgs`), the page's state for the view asked and checked against the docs (`snapshotOf`), the address (`addressOf`) and the view the page reads back from it (`stateOf`). Pure but for the docs it is given, so that its unit test holds every option and refusal without a process.

### Notes
- Made on 2026-11-29 ([Turn 1 of that day's record](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-29/2026-11-29.1.record.md#turn-1)); the [command's doc](../link.ts.mdmd.md) says why.
- Everything the page decides is the page's own code, imported from the Explorer's client: its writer and reader of the address (`compressSnapshot`, `decompressSnapshot`), its key and order of the pin tray's rows (`retainedKey`, `retainedItems`), the symbol names its pins carry (`explorerGraphOf`'s `publicSymbols`), its Display switches and Hops as a fresh page has them (`getDefaultFilters`, `getDefaultTuning`), the range of Hops it offers (`LAYOUT_RANGES`) and the fewest Hops a layout draws (`leastHopsDrawn`, `hopsDrawn`). A typed path is read by `resolveEnd` in [resolve.ts](../inspect/resolve.ts.mdmd.md), the rule `inspect` reads its ends by, which takes a code path or a Live Doc path, in any case when one file answers.
- It refuses, each in one line that says what to do instead, what the page would drop without a word or draw otherwise: a file or directory the docs do not hold, a symbol its file does not expose (naming those it does, at most twelve), a directory given as a pin or a file as an opened directory, a file pinned whole beside one of its own symbols, a name given twice, a destination with no pin to start from or that is the newest pin itself, Hops fewer than the layout draws (Structure draws at least one), and the 3D map's options without `--3d`. No neighbour had a helper that finds the nearest names to a mistyped one, so none is offered.
- In the address it writes all four Display switches, so that the link opens with them as asked whatever the visitor's own say, and in 3D the Hops, the fewest the layout draws when none is asked; it writes no other tuning. The Group Wrappers are left to the visitor, so zero hops in Connections is drawn as zero under a fresh page's wrappers and as one for a visitor who set them Off; `--help` says so.
- The subject is the newest pinned file unless `--subject` names one; a subject given alone is not pinned, as the page holds `?view=local&node=`.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `LinkRequest` {#symbol-linkrequest}
- Type: interface
- Source: [source](../../../../../scripts/live-docs/link/address.ts#L30)

##### `LinkRequest` — Summary
What a command line asks the link to show, as typed, before anything is looked up in the docs.

#### `LinkArgs` {#symbol-linkargs}
- Type: interface
- Source: [source](../../../../../scripts/live-docs/link/address.ts#L48)
- Extends: [`LinkRequest`](#symbol-linkrequest)

##### `LinkArgs` — Summary
The command line, parsed: the request, where the docs are, and how to print.

#### `parseLinkArgs` {#symbol-parselinkargs}
- Type: function
- Source: [source](../../../../../scripts/live-docs/link/address.ts#L71)
- Returns: [`LinkArgs`](#symbol-linkargs)

##### `parseLinkArgs` — Summary
Parses the command line, refusing an option it does not know and a value an option does not take, in one line.

#### `snapshotOf` {#symbol-snapshotof}
- Type: function
- Source: [source](../../../../../scripts/live-docs/link/address.ts#L149)
- Returns: [`UrlStateSnapshot`](../../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-urlstatesnapshot)
- Parameters: `request`: [`LinkRequest`](#symbol-linkrequest); `graph`: [`LiveDocGraph`](../../../packages/engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph); `config`: [`LiveDocumentationConfig`](../../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-livedocumentationconfig)

##### `snapshotOf` — Summary
The page's state for the view asked: what the page will read from the link, checked against the docs. Throws a
{@link UsageError} for anything the page would drop, draw otherwise or could not show.

#### `addressOf` {#symbol-addressof}
- Type: function
- Source: [source](../../../../../scripts/live-docs/link/address.ts#L324)
- Parameters: `snapshot`: [`UrlStateSnapshot`](../../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-urlstatesnapshot)

##### `addressOf` — Summary
The address: the base given, then the page's query. A base is a web address or a path of the site, with no query or
fragment of its own, since the page reads only its own; with none, the path and query alone, `/?s=…`.

#### `LinkState` {#symbol-linkstate}
- Type: interface
- Source: [source](../../../../../scripts/live-docs/link/address.ts#L347)

##### `LinkState` — Summary
The view an address opens, as the page reads it back from the address: the `--json` answer's `state`.

#### `stateOf` {#symbol-stateof}
- Type: function
- Source: [source](../../../../../scripts/live-docs/link/address.ts#L364)
- Returns: [`LinkState`](#symbol-linkstate)

##### `stateOf` — Summary
The view an address opens, read back from its query by the page's own reader.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`LiveDocumentationConfig`](../../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-livedocumentationconfig) (type-only)
- [`document.symbolName`](../../../packages/engine/src/live-docs/document.ts.mdmd.md#symbol-symbolname)
- [`graph.LiveDocGraph`](../../../packages/engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph) (type-only)
- [`layout-presets.LAYOUT_RANGES`](../../../packages/explorer/src/client/layout-presets.ts.mdmd.md#symbol-layout_ranges)
- [`compressed-url-state.DEFAULT_SNAPSHOT`](../../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-default_snapshot)
- [`compressed-url-state.UrlStateSnapshot`](../../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-urlstatesnapshot) (type-only)
- [`compressed-url-state.compressSnapshot`](../../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-compresssnapshot)
- [`compressed-url-state.decompressSnapshot`](../../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-decompresssnapshot)
- [`local-storage.getDefaultFilters`](../../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-getdefaultfilters)
- [`local-storage.getDefaultTuning`](../../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-getdefaulttuning)
- [`types.PathDestination`](../../../packages/explorer/src/client/types.ts.mdmd.md#symbol-pathdestination) (type-only)
- [`types.SpatialLayout`](../../../packages/explorer/src/client/types.ts.mdmd.md#symbol-spatiallayout) (type-only)
- [`forceGraphScope.hopsDrawn`](../../../packages/explorer/src/client/views/forceGraphScope.ts.mdmd.md#symbol-hopsdrawn)
- [`forceGraphScope.leastHopsDrawn`](../../../packages/explorer/src/client/views/forceGraphScope.ts.mdmd.md#symbol-leasthopsdrawn)
- [`retained-state.RetainedItem`](../../../packages/explorer/src/client/views/retained-state.ts.mdmd.md#symbol-retaineditem) (type-only)
- [`retained-state.retainedItems`](../../../packages/explorer/src/client/views/retained-state.ts.mdmd.md#symbol-retaineditems)
- [`retained-state.retainedKey`](../../../packages/explorer/src/client/views/retained-state.ts.mdmd.md#symbol-retainedkey)
- [`graph.explorerGraphOf`](../../../packages/explorer/src/shared/graph.ts.mdmd.md#symbol-explorergraphof)
- [`cli.UsageError`](../cli.ts.mdmd.md#symbol-usageerror)
- [`cli.optionValue`](../cli.ts.mdmd.md#symbol-optionvalue)
- [`resolve.parseSymbolReference`](../inspect/resolve.ts.mdmd.md#symbol-parsesymbolreference)
- [`resolve.resolveEnd`](../inspect/resolve.ts.mdmd.md#symbol-resolveend)
<!-- LIVE-DOC:END Dependencies -->
