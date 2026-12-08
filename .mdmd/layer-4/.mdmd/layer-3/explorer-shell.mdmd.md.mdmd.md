# `.mdmd/layer-3/explorer-shell.mdmd.md`

## Metadata
- Layer: 4
- Archetype: document
- Code Path: `.mdmd/layer-3/explorer-shell.mdmd.md`
- File Bytes: 14986
- Generated At: 2026-12-08T22:05:34.870Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
_Current as of 2026-12-07. Canonical specification for the Explorer's application shell: bootstrap, URL and browser state, Knowledge Center, Search and Path bar, Evidence reader, Display filters, surviving Tuning controls, and static/scanner bundle security. Part of the split Explorer architecture alongside [2D Local Map](../../../layer-3/explorer-2d-local-map.mdmd.md), [3D Local Map](../../../layer-3/explorer-3d-local-map.mdmd.md), [World Map](../../../layer-3/world-map.mdmd.md), and [Change over Time](../../../layer-3/change-over-time.mdmd.md). Visual and interaction rules live in [the Design System](../../../layer-2/design-system/design-system.mdmd.md)._
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Explorer Shell, State, Search, and Bundle` {#symbol-explorer-shell-state-search-and-bundle}
- Type: heading
- Source: [source](../../../layer-3/explorer-shell.mdmd.md#L1)

##### `Explorer Shell, State, Search, and Bundle` — Summary
_Current as of 2026-12-07. Canonical specification for the Explorer's application shell: bootstrap, URL and browser state, Knowledge Center, Search and Path bar, Evidence reader, Display filters, surviving Tuning controls, and static/scanner bundle security. Part of the split Explorer architecture alongside 2D Local Map, 3D Local Map, World Map, and Change over Time. Visual and interaction rules live in the Design System._

#### `1. Views, Navigation, and Bootstrap` {#symbol-1-views-navigation-and-bootstrap}
- Type: heading
- Source: [source](../../../layer-3/explorer-shell.mdmd.md#L5)

##### `1. Views, Navigation, and Bootstrap` — Summary
The Explorer renders three peer views inside `#main` (`packages/explorer/src/shared/template.html`), switched from `<nav aria-label="Views">` in the left sidebar (or from the breadcrumb menu in the **Bare** frame trial):

#### `2. Persistence, Shared Links (?s=), and Viewer Isolation` {#symbol-2-persistence-shared-links-s-and-viewer-isolation}
- Type: heading
- Source: [source](../../../layer-3/explorer-shell.mdmd.md#L22)

#### `Viewer-local storage (persistence/local-storage.ts) (heading)` {#symbol-viewer-local-storage-persistencelocal-storagets}
- Type: heading
- Source: [source](../../../layer-3/explorer-shell.mdmd.md#L24)

##### `Viewer-local storage (persistence/local-storage.ts) (heading)` — Summary
Stored inside guarded `try/catch` blocks so blocked storage degrades cleanly to defaults:

#### `Compressed URL state (persistence/compressed-url-state.ts, schema v: 3) (heading)` {#symbol-compressed-url-state-persistencecompressed-url-statets-schema-v-3}
- Type: heading
- Source: [source](../../../layer-3/explorer-shell.mdmd.md#L31)

##### `Compressed URL state (persistence/compressed-url-state.ts, schema v: 3) (heading)` — Summary
Everything needed to reproduce an exploration travels in a single `lz-string` compressed `?s=` query parameter (`CURRENT_VERSION = 3`). Omitted fields take defaults:

#### `3. Search Bar and Shared Path Report` {#symbol-3-search-bar-and-shared-path-report}
- Type: heading
- Source: [source](../../../layer-3/explorer-shell.mdmd.md#L62)

##### `3. Search Bar and Shared Path Report` — Summary
One top search bar (`search/search-bar.ts`, `search/search-field.ts`, `search/graph-search.ts`), focused from anywhere by `Ctrl+P` / `⌘+P`, serves every view:

#### `4. Evidence Reader and Knowledge Center` {#symbol-4-evidence-reader-and-knowledge-center}
- Type: heading
- Source: [source](../../../layer-3/explorer-shell.mdmd.md#L70)

#### `5. Display Filters and Surviving Tuning Controls` {#symbol-5-display-filters-and-surviving-tuning-controls}
- Type: heading
- Source: [source](../../../layer-3/explorer-shell.mdmd.md#L75)

#### `Display (5 unified checkboxes — all true by default) (heading)` {#symbol-display-5-unified-checkboxes--all-true-by-default}
- Type: heading
- Source: [source](../../../layer-3/explorer-shell.mdmd.md#L77)

##### `Display (5 unified checkboxes — all true by default) (heading)` — Summary
Driven by one shared predicate (`fileAllowedByFilters`) across both 2D and 3D:

#### `Surviving Tuning Panel (shared/template.html, panels/tuning.ts) (heading)` {#symbol-surviving-tuning-panel-sharedtemplatehtml-panelstuningts}
- Type: heading
- Source: [source](../../../layer-3/explorer-shell.mdmd.md#L87)

##### `Surviving Tuning Panel (shared/template.html, panels/tuning.ts) (heading)` — Summary
Changed settings are badged on the Tuning header (`panels/tuning-changes.ts`) and reversed via **Reset to defaults** with one-click undo (`panels/tuning-reset.ts`). `Export layout settings` downloads current values as JSON.

#### `6. Bundle Delivery and Content Security Policy` {#symbol-6-bundle-delivery-and-content-security-policy}
- Type: heading
- Source: [source](../../../layer-3/explorer-shell.mdmd.md#L103)

#### `7. Key Shell Modules` {#symbol-7-key-shell-modules}
- Type: heading
- Source: [source](../../../layer-3/explorer-shell.mdmd.md#L109)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`design-system.mdmd`](../layer-2/design-system/design-system.mdmd.md.mdmd.md)
- [`change-over-time.mdmd`](./change-over-time.mdmd.md.mdmd.md)
- [`engine-and-hosts.mdmd`](./engine-and-hosts.mdmd.md.mdmd.md)
- [`explorer-2d-local-map.mdmd`](./explorer-2d-local-map.mdmd.md.mdmd.md)
- [`explorer-3d-local-map.mdmd`](./explorer-3d-local-map.mdmd.md.mdmd.md)
- [`world-map.mdmd`](./world-map.mdmd.md.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->
