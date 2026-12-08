# `packages/explorer/src/client/persistence/compressed-url-state.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/persistence/compressed-url-state.ts`
- File Bytes: 25507
- Generated At: 2026-12-08T20:42:22.995Z

## Authored
### Purpose

Encodes the Explorer's portable state, including the map subject and independently open evidence, as a versioned compressed address. Preserves navigation, retained exploration, paths, filters, layout settings and history selection while reading earlier snapshots and validating their targets against the current bundle.

### Notes

- Originated in Step 9 of the [March 23 Membrane Map implementation](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/03/2026-03-23/2026-03-23.1.md), using lz-string for comprehensive shareable state.
- [View consolidation](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-12/2026-10-12.1.record.md#turn-4) introduced version 2. Version 1 Force Graph views become Local Map in 3D; Membrane/Circuit views become 2D, with their deepest opened directories retained. Retired camera and expanded-card fields are no longer emitted.
- Explicit snapshots are always written, including an empty Local Map: a bare URL may instead land on a board. The data-source parameter survives writes. Missing files, directories and pins are scrubbed against the selection lookup: today’s graph plus validated historical identities when the bundle carries history. Destinations follow the same rule.
- Open evidence rides the optional `i` field independently of the subject's `n`: a file and optional symbol, a directory, or a bundled document and optional fragment. An omitted or malformed target leaves the reader closed; closing evidence omits only that target. This preserves the investigation the owner chose to share in [October 19 Turn 19](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/Summarized/2026-10-19.1.SUMMARIZED.md#turn-19), with the inspect-first grammar accepted in [Turn 24](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/Summarized/2026-10-19.1.SUMMARIZED.md#turn-24).
- Scrubbing a missing evidence target does not promote it to the map subject or change the retained pins. A missing public symbol falls back to its surviving file; the existing Internals endpoint remains a distinct valid target. Bundled evidence must be an own entry in the supplied document inventory, including an empty document. Fragment existence is resolved by the reader, not guessed from source.
- The path's destination (2026-10-14, [Turn 6](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-14/2026-10-14.1.record.md#turn-6)) rides the snapshot as `x`: a file `n` with perhaps one symbol `s`, or a directory `d`. The path starts at the newest pin, which the snapshot already carries, so the four loose parameters `from`, `to`, `fromSymbol` and `toSymbol` that rode beside it, and the `preservePath` option that kept them, are gone.
- The 3D layout (2026-10-14) rides the snapshot as `y`, written only for the structure layout. The directory flags `g` and `j` of that morning went with the checkboxes they served, unread rather than migrated: the owner said not to sweat backwards compatibility before a release.

Optional layout settings carry both representations’ packing and spatial encoding controls, including Custom values. The optional related-documentation flag makes that force-graph input portable too. Earlier links without these fields retain existing preferences. Numeric settings are validated against their control ranges and increments before application. This supports [the shared-preset design](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-13/2026-10-13.1.record.md#turn-6--shared-presets-and-advanced-tuning-approved-for-implementation).

- Version 3 (2026-10-16): the snapshot's default filters are the cold start's, tests shown and assets hidden, taken from `getDefaultFilters`, which governs a page opened without an address; the default had said assets shown, so every link the page wrote carried `f` to hide them. A version 3 link omits `f` when the filters are the default's; an older link without `f` still reads as both shown, which is what it meant when it was written.
- `reachFrom` (payload key `a`, 2026-10-15): the file or directory the Knowledge Sources panel walks from in place of the entry points, written and read like the path's destination and scrubbed like it when the bundle no longer holds it.

The moment of the history (2026-10-18, ticket C4 of [the change-over-time plan](../../../../../../../.mdmd/layer-3/change-over-time.mdmd.md#open-questions) and its scenario 9): the commit the 3D Local Map shows rides as `h` and the authors toggle as `b` (the plan's C8, "include that in share links"), both left out for today without authors, so that a link to a moment opens on it; neither is part of the place Back returns to, as pins are not, so scrubbing rewrites the entry rather than walking the history through every step. Whether the commit is in the sequence is the sequence's to say, so the scrub against the live nodes leaves it.
- `j` (2026-10-22) carries whether the citing documents are shown, as `r` carries the cited ones; a link that omits it keeps the viewer's own setting.

The [November 1 repairs](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-01/2026-11-01.1.record.md#turn-2) added optional `g` for a discovered file or directory, independent of open evidence. Closing the reader retains this context; a new exploration or Clear releases it. An old address has no explicit discovery, so the root derives it from valid open evidence. Historical references are validated against their sequence before scrubbing, and known historical directories can survive absence from today’s inventory.

November 4 adds optional deliberate reading choices under u and full-reader presentation under i.r. Exact file/symbol targets are scrubbed against the bundled inventory; stale reading symbols are dropped instead of redirected. Pins and reading choices remain independent, and transient hover is never serialized. Older links retain their prior interpretation. See the [integration record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-04/2026-11-04.1.record.md#turn-2).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Portable exploration state for the Local Map.

Encodes the full view state (view, node selection, pins, opened
directories, open evidence, the path's destination, perspective, filters) into a single
`?s=` query parameter using lz-string compression.

**Forward-compatibility contract:**
- Every serialized payload contains a `v` (version) field.
- Deserialization always checks `v` and applies migrations from older versions.
- New fields added in future versions MUST have defaults so older payloads
  deserialize without error.
- Field keys are deliberately short (1-3 chars) to minimize compressed size,
  but each is documented in {@link CompressedPayload}.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `CompressedPayload` {#symbol-compressedpayload}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/persistence/compressed-url-state.ts#L49)

##### `CompressedPayload` — Summary
The JSON structure compressed into the `?s=` parameter.

All fields except `v` are optional — omitted fields use defaults.
Key naming convention: single-letter or short abbreviation to
minimize serialized size while remaining readable in code.

#### `UrlStateSnapshot` {#symbol-urlstatesnapshot}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/persistence/compressed-url-state.ts#L112)

##### `UrlStateSnapshot` — Summary
Application-level state snapshot that maps 1:1 with the URL.
This is what the controller produces and consumes; the
{@link CompressedPayload} is the wire format.

#### `DEFAULT_SNAPSHOT` {#symbol-default_snapshot}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/persistence/compressed-url-state.ts#L152)
- Returns: [`UrlStateSnapshot`](#symbol-urlstatesnapshot)

##### `DEFAULT_SNAPSHOT` — Summary
Default state for cold start (no URL parameter). Its filters are the cold start's own — all five Display
switches ticked (`true`) — so a link that omits `f` shows what a fresh page shows.

#### `snapshotToPayload` {#symbol-snapshottopayload}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/persistence/compressed-url-state.ts#L180)
- Returns: [`CompressedPayload`](#symbol-compressedpayload)
- Parameters: `snapshot`: [`UrlStateSnapshot`](#symbol-urlstatesnapshot)

##### `snapshotToPayload` — Summary
Convert a snapshot into a compact JSON payload.
Omits fields that match defaults to keep the output small.

#### `payloadToSnapshot` {#symbol-payloadtosnapshot}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/persistence/compressed-url-state.ts#L257)
- Returns: [`UrlStateSnapshot`](#symbol-urlstatesnapshot)
- Parameters: `payload`: [`CompressedPayload`](#symbol-compressedpayload)

##### `payloadToSnapshot` — Summary
Convert a compact JSON payload back into a typed snapshot.
Applies version migrations and defaults for missing fields.

#### `resolveSharedLocalLayout` {#symbol-resolvesharedlocallayout}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/persistence/compressed-url-state.ts#L321)
- Returns: [`DirectoryLayout`](../types.ts.mdmd.md#symbol-directorylayout)
- Parameters: `recipientLayout`: [`DirectoryLayout`](../types.ts.mdmd.md#symbol-directorylayout)

##### `resolveSharedLocalLayout` — Summary
Choose the 2D Local Map layout (`"structure"` or `"flow"`) when opening a URL snapshot:
1. Respect an explicit `localLayout` (`z`) carried by a shared link — including when files are pinned.
2. Respect a legacy Tuning `layout.localMap.directoryLayout` carried by a link.
3. Otherwise fall back to the link recipient's explicitly saved layout preference when present.
4. Return `null` when neither the link nor the recipient saved an explicit preference (letting the
   view apply its cold-start rule: Structure for opened directories, Flow for pinned-file-only arrivals).

#### `compressSnapshot` {#symbol-compresssnapshot}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/persistence/compressed-url-state.ts#L367)
- Parameters: `snapshot`: [`UrlStateSnapshot`](#symbol-urlstatesnapshot)

##### `compressSnapshot` — Summary
Compress a snapshot into a URL-safe string.

#### `decompressSnapshot` {#symbol-decompresssnapshot}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/persistence/compressed-url-state.ts#L376)
- Returns: [`UrlStateSnapshot`](#symbol-urlstatesnapshot)

##### `decompressSnapshot` — Summary
Decompress a URL-safe string back into a snapshot.
Returns the default snapshot if decompression or parsing fails.

#### `scrubSnapshot` {#symbol-scrubsnapshot}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/persistence/compressed-url-state.ts#L396)
- Returns: [`UrlStateSnapshot`](#symbol-urlstatesnapshot)
- Parameters: `snapshot`: [`UrlStateSnapshot`](#symbol-urlstatesnapshot); `nodesById`: `ReadonlyMap`

##### `scrubSnapshot` — Summary
Scrub a snapshot against the live node set, dropping references to
nodes/directories that no longer exist. This prevents stale shared
URLs from producing empty treemaps, zombie pins, or orphan cards.

Pure function — returns a new snapshot; does not mutate the input.

#### `readUrlState` {#symbol-readurlstate}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/persistence/compressed-url-state.ts#L489)
- Returns: [`UrlStateSnapshot`](#symbol-urlstatesnapshot)

##### `readUrlState` — Summary
Read the current URL and extract a state snapshot.
Falls back to defaults if no `?s=` parameter is present.

#### `writeUrlState` {#symbol-writeurlstate}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/persistence/compressed-url-state.ts#L500)
- Parameters: `snapshot`: [`UrlStateSnapshot`](#symbol-urlstatesnapshot)

##### `writeUrlState` — Summary
Write a state snapshot into the URL without reloading the page; the history decides whether it is a new entry.
Preserves the `?data=` parameter if present (used for custom data sources).
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `lz-string` - `compressToEncodedURIComponent`, `decompressFromEncodedURIComponent`
- [`graph-helpers.filePathOf`](../graph-helpers.ts.mdmd.md#symbol-filepathof)
- [`layout-presets.LayoutSettings`](../layout-presets.ts.mdmd.md#symbol-layoutsettings) (type-only)
- [`layout-presets.readLayoutSettings`](../layout-presets.ts.mdmd.md#symbol-readlayoutsettings)
- [`history.commitUrl`](./history.ts.mdmd.md#symbol-commiturl)
- [`local-storage.getDefaultFilters`](./local-storage.ts.mdmd.md#symbol-getdefaultfilters)
- [`navigation.readPerspective`](./navigation.ts.mdmd.md#symbol-readperspective)
- [`navigation.readSpatialLayout`](./navigation.ts.mdmd.md#symbol-readspatiallayout)
- [`navigation.readView`](./navigation.ts.mdmd.md#symbol-readview)
- [`reading-state.ReadingChoice`](../reading-state.ts.mdmd.md#symbol-readingchoice) (type-only)
- [`reading-state.readReadingChoices`](../reading-state.ts.mdmd.md#symbol-readreadingchoices)
- [`reading-state.scrubReadingChoices`](../reading-state.ts.mdmd.md#symbol-scrubreadingchoices)
- [`types.DirectoryLayout`](../types.ts.mdmd.md#symbol-directorylayout) (type-only)
- [`types.DiscoveryTarget`](../types.ts.mdmd.md#symbol-discoverytarget) (type-only)
- [`types.InspectionTarget`](../types.ts.mdmd.md#symbol-inspectiontarget) (type-only)
- [`types.LocalMapPerspective`](../types.ts.mdmd.md#symbol-localmapperspective) (type-only)
- [`types.PathDestination`](../types.ts.mdmd.md#symbol-pathdestination) (type-only)
- [`types.SpatialLayout`](../types.ts.mdmd.md#symbol-spatiallayout) (type-only)
- [`types.ViewName`](../types.ts.mdmd.md#symbol-viewname) (type-only)
- [`pin-state.EMPTY_PIN_SET`](../views/pin-state.ts.mdmd.md#symbol-empty_pin_set)
- [`pin-state.INTERNAL_SYMBOL`](../views/pin-state.ts.mdmd.md#symbol-internal_symbol)
- [`pin-state.PinSet`](../views/pin-state.ts.mdmd.md#symbol-pinset) (type-only)
- [`pin-state.deserializePins`](../views/pin-state.ts.mdmd.md#symbol-deserializepins)
- [`pin-state.serializePins`](../views/pin-state.ts.mdmd.md#symbol-serializepins)
- [`retained-state.reconcileRetained`](../views/retained-state.ts.mdmd.md#symbol-reconcileretained)
<!-- LIVE-DOC:END Dependencies -->
