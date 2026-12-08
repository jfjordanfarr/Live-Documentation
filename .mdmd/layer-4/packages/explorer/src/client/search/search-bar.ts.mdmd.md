# `packages/explorer/src/client/search/search-bar.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/search/search-bar.ts`
- File Bytes: 12654
- Generated At: 2026-12-08T20:42:23.141Z

## Authored
### Purpose

The search bar at the top of the Explorer: the first field shows the newest pin and finds the next thing to pin; the second, shown under a map marker once anything is pinned, is the end of a path from the newest pin, asked at once, and offers only what a path from that pin can reach, each row saying how far, the rest folded. The bar also renders the one path report shared by both Local Map representations: the status, and a strip of file inspection buttons told from the end asked from to the end asked for, with the relation said between them, "is used by" where each file is used by the next and "uses" where each uses the next, the command line's two phrases (since 2026-11-22, the owner's "Let's go with your recommendation on it", [Turn 5 of the day's record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/2026-11-22.1.record.md#turn-5); until then a path asked against the drawing was refused and the status carried the reverse question as a link, and a row reached only so said "the other way").

### Notes

- Written on 2026-10-14 ([Turn 6](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-14/2026-10-14.1.record.md#turn-6); [the decision](../../../../../../../.mdmd/layer-3/architectural-decisions.mdmd.md#one-search-at-the-top-and-a-path-starts-at-the-newest-pin-recorded-2026-10-14)), the owner's words: "an omnisearch at the top which _becomes_ a pathfinding UI once anything is pinned. There should be no "FROM" text in the pathfinding and there should just be one omnisearch. Once a pin exists, _then_ we can have a map marker/location-like icon appear next to a new text input field for the omnisearch for destination"; and "field value = most recent pin".
- Ctrl+P, the dialog's shortcut since 2025-12-19, focuses the first field. The status line's and the strip's element ids (`pathfind-status`, `pathfind-path`) and classes are those of the toolbar they came from, so the specs that read a path's report read it where it was.
- What the fields show, whether the second is shown, and whether the Local Map report is visible are told to the bar by the entry's `syncPerspectiveControls` on every render, from the retained state, with the reach from the newest pin (2026-10-14, [Turn 7](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-14/2026-10-14.1.record.md#turn-7); [the decision](../../../../../../../.mdmd/layer-3/architectural-decisions.mdmd.md#one-walk-under-the-cli-and-the-explorer-and-a-destination-field-that-offers-only-what-connects-recorded-2026-10-14)); the bar turns the reach into the destination's scope only when it changes, and says "Nothing connects to X" in the placeholder when the reach is empty. Otherwise the bar holds no state of its own.
- The report belongs above both map surfaces rather than inside either one, following the [October 23 review's path-feedback requirement](../../../../../../../.mdmd/layer-3/live-documentation-explorer.mdmd.md#remediation-work). Leaving Local Map hides it while the application retains the question. Its hop buttons inspect through the same application callback as the map's file labels. Focus reveals the complete button within the scrollable report: the browser's ordinary focus scrolling can leave a partly visible hop clipped. Clear used by keyboard returns focus to the destination field after removing its own button.

- Since 2026-10-30 ([Turn 3 of the October 30 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-30/2026-10-30.1.record.md#turn-3)) a field's words may carry an absence: while the 3D Local Map shows a moment of the history, a thing that does not stand there is said so faded beside its field, in the pin tray's words, with the moment on hover and the words given to a screen reader as the field's description; `index.ts` passes them in from the history control. `setStatus` takes the words naming the commit a path was asked at, drawn faded before the report.

The [November 1 repairs](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-01/2026-11-01.1.record.md#turn-2) added `setIndex`: both fields search the displayed snapshot while history is open, and return to the current inventory afterward. Past-only candidates remain searchable and reachable; the root converts a chosen path to its portable lifetime identity. Historical symbol names are not inferred from today’s docs.

Since 2026-11-19 ([Turn 14 of the November 18 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-14)) the shortcut's hint names the platform's key, `⌘P` on Apple's systems and `Ctrl+P` elsewhere, and the field carries `aria-keyshortcuts` to match; either key works everywhere, as before. The same day the letter began to be compared without regard to case: with Caps Lock on, the key arrives as "P", and the browser's Print had taken it.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The search bar at the top of the Explorer: one field that finds directories, files and symbols, and, once anything
is pinned, a second field under a map marker for the end of a path from the newest pin. The second field offers
only what a path from the newest pin can reach, each row saying how far, and folds the files the words match but
no path connects. The bar also owns the path's report in the Local Map: the status line, and the strip of the
path's hops, told from the end asked from to the end asked for (until 2026-11-22 the status carried the reverse
question as a link when the files connected only against the drawing; such a path is now answered).
While the 3D Local Map shows a moment of the history, a chosen thing that does not stand there is said so, faded,
beside its field, in the pin tray's words, and the report names the commit its path was asked at (2026-10-30).
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `SearchWords` {#symbol-searchwords}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/search/search-bar.ts#L20)

##### `SearchWords` — Summary
The words a field shows for a pinned thing or a destination: its name, and where it stands for the tooltip.

#### `StatusTone` {#symbol-statustone}
- Type: type
- Source: [source](../../../../../../../packages/explorer/src/client/search/search-bar.ts#L30)

#### `SearchBarOptions` {#symbol-searchbaroptions}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/search/search-bar.ts#L35)

#### `SearchBar` {#symbol-searchbar}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/search/search-bar.ts#L49)

#### `createSearchBar` {#symbol-createsearchbar}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/search/search-bar.ts#L78)
- Returns: [`SearchBar`](#symbol-searchbar)
- Parameters: `options`: [`SearchBarOptions`](#symbol-searchbaroptions)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dom.requireElement`](../dom.ts.mdmd.md#symbol-requireelement)
- [`pathfind.PathHop`](../pathfind.ts.mdmd.md#symbol-pathhop) (type-only)
- [`pathfind.Reach`](../pathfind.ts.mdmd.md#symbol-reach) (type-only)
- [`graph-search.SearchHit`](./graph-search.ts.mdmd.md#symbol-searchhit) (type-only)
- [`graph-search.SearchIndex`](./graph-search.ts.mdmd.md#symbol-searchindex) (type-only)
- [`graph-search.SearchScope`](./graph-search.ts.mdmd.md#symbol-searchscope) (type-only)
- [`graph-search.destinationScope`](./graph-search.ts.mdmd.md#symbol-destinationscope)
- [`path-hops.disambiguateHopContexts`](./path-hops.ts.mdmd.md#symbol-disambiguatehopcontexts)
- [`search-field.createSearchField`](./search-field.ts.mdmd.md#symbol-createsearchfield)
- [`search-field.scrollFades`](./search-field.ts.mdmd.md#symbol-scrollfades)
- [`types.ExplorerNodePayload`](../../shared/types.ts.mdmd.md#symbol-explorernodepayload) (type-only)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/architectural-decisions.mdmd.md`](../../../../../../layer-3/architectural-decisions.mdmd.md)
<!-- LIVE-DOC:END Cited By -->
