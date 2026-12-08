# `packages/explorer/src/client/panels/frame.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/panels/frame.ts`
- File Bytes: 12416
- Generated At: 2026-12-08T20:42:22.880Z

## Authored
### Purpose
The Bare frame, a trial of a page without its sidebar. With Tuning's Page group's Frame set to Bare, it moves the sidebar's own elements to where they are used: the views and the places into a breadcrumb at the left of the top bar, with Back and Forward beside it; the display filters and the legend into a key opened from the bottom strip; Tuning into a sheet opened from the strip's tuning button. Under Sidebar it puts them back. Moving rather than copying keeps one implementation of every lever and filter.

### Notes
- Written on 2026-11-19 for the owner's question of [Turn 34 of the November 18 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-34), how the page could get out of the way so that the scanned materials do the talking, perhaps without the left sidebar, and their "That would be great!" to building the sidebar-free page behind a lever, to judge in the app. A trial, not a production decision: the default frame stays the sidebar.
- The crumbs are read by `frame-crumbs.ts`; the subject they end at is chosen by `frameSubject` in `index.ts`, and a directory's crumb calls the same centring a directory's Centre does.
- The design and what is left open are in the Explorer design's section on the frame (`.mdmd/layer-3/live-documentation-explorer.mdmd.md`).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
What frames the map (a trial, 2026-11-19): the sidebar, today's page, or Bare. Under Bare the sidebar is not drawn and
what it held stands where it is used: the views and the places are a breadcrumb at the left of the top bar, with Back
and Forward beside it; the display filters and the legend are one key, opened from the bottom strip; Tuning is a sheet
opened from the strip's tuning button. Nothing is built twice: the frame moves the sidebar's own elements, with their
listeners and ids, into their Bare places and back again, so that every lever and filter keeps one implementation.
The crumbs are read from the page's state by `crumbsOf`, a pure function.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `FrameConfig` {#symbol-frameconfig}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/panels/frame.ts#L17)

##### `FrameConfig` — Summary
What the frame reads from the page and what its crumbs ask of it.

#### `Frame` {#symbol-frame}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/panels/frame.ts#L32)

##### `Frame` — Summary
The page's frame as the application drives it: which frame stands, its crumbs kept level with the page, and its two panels on the strip.

#### `FRAME_KEY_ICON` {#symbol-frame_key_icon}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/panels/frame.ts#L48)

##### `FRAME_KEY_ICON` — Summary
The key's drawing, for the strip's button.

#### `createFrame` {#symbol-createframe}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/panels/frame.ts#L54)
- Returns: [`Frame`](#symbol-frame)
- Parameters: `config`: [`FrameConfig`](#symbol-frameconfig)

##### `createFrame` — Summary
Makes the page's frame: under Bare it moves the sidebar's own elements (the views, the Display switches, the legend and
Tuning) to the top bar and the strip's two panels, and under Sidebar puts each back where it stood.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`frame-crumbs.Crumb`](./frame-crumbs.ts.mdmd.md#symbol-crumb) (type-only)
- [`frame-crumbs.CrumbSubject`](./frame-crumbs.ts.mdmd.md#symbol-crumbsubject) (type-only)
- [`frame-crumbs.crumbsOf`](./frame-crumbs.ts.mdmd.md#symbol-crumbsof)
- [`frame-crumbs.outwardCrumb`](./frame-crumbs.ts.mdmd.md#symbol-outwardcrumb)
- [`icon-button.DIRECTORY_ICON`](./icon-button.ts.mdmd.md#symbol-directory_icon)
- [`icon-button.iconButton`](./icon-button.ts.mdmd.md#symbol-iconbutton)
- [`types.FrameChoice`](../types.ts.mdmd.md#symbol-framechoice) (type-only)
- [`types.ViewName`](../types.ts.mdmd.md#symbol-viewname) (type-only)
- [`template.filter-toggle-tests`](../../shared/template.html.mdmd.md#symbol-filter-toggle-tests)
- [`template.history-back`](../../shared/template.html.mdmd.md#symbol-history-back)
- [`template.history-forward`](../../shared/template.html.mdmd.md#symbol-history-forward)
- [`template.main`](../../shared/template.html.mdmd.md#symbol-main)
- [`template.map-legend`](../../shared/template.html.mdmd.md#symbol-map-legend)
- [`template.search-bar`](../../shared/template.html.mdmd.md#symbol-search-bar)
- [`template.sidebar`](../../shared/template.html.mdmd.md#symbol-sidebar)
- [`template.tuning-changed`](../../shared/template.html.mdmd.md#symbol-tuning-changed)
<!-- LIVE-DOC:END Dependencies -->
