# `packages/explorer/src/client/views/localView/index.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/localView/index.ts`
- File Bytes: 2769
- Generated At: 2026-12-09T01:05:33.032Z

## Authored
### Purpose
Constructs the 2D Local Map controller and exposes its rendering, camera, path and action-framing API to the application.

### Notes
- The [November 5 reading repair](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-04/2026-11-04.1.record.md#turn-9) forwards the newly retained symbol, when one exists, through the pin transaction. The application identifies that change; the controller owns its scoped reading presentation at the current zoom.
- Created as the public factory and type-export boundary in the [December 4 Local Map modularisation](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2025/12/Summarized/2025-12-04.SUMMARIZED.md#turn-14-local-map-modularization-the-refactor).
- Every operation delegates to one `LocalViewController`; the getter exposes that controller's existing hover/path store. Consumers use `LocalViewApi` without depending on the controller's mutable runtime.
- The application supplies Inspect, Pin, Centre and directory actions through `LocalViewOptions`, following the [accepted interaction grammar](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-19/2026-10-19.1.record.md#turn-24) and [its resumed implementation](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-20/2026-10-20.1.record.md#turn-2). This factory forwards the 2D capture/after-render boundary that keeps an acted-on item in place around those shared state changes; it adds no pin, inspection or directory policy of its own.
- `isShown` and `show` (2026-10-16): whether the map is the view shown, and the map shown again, the owed render's two doors for the application's view switch.

Since [November 5](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-1) `captureReadingChange` forwards the control used, so focus can return to a tapped name as well as to a book.

The [November 8 reading feedback](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-08/2026-11-08.1.record.md#turn-3-additional-reading-feedback-during-the-review), addressed November 9 UTC, adds forwarding for `tryRefreshReading`, so the application can preserve an unchanged fixed-slot scene when only its descriptions change. The controller and renderer decide whether the normal structural render is needed.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Public factory and type entry point for the 2D Local Map view, wrapping
`LocalViewController` behind the narrower `LocalViewApi` contract so callers
never depend on controller internals.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `createLocalView` {#symbol-createlocalview}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/index.ts#L11)
- Returns: [`LocalViewApi`](./types.ts.mdmd.md#symbol-localviewapi)
- Parameters: `options`: [`LocalViewOptions`](./types.ts.mdmd.md#symbol-localviewoptions)

##### `createLocalView` — Summary
Creates a Local Map view backed by a {@link LocalViewController}.

#### `LocalViewApi` {#symbol-localviewapi}
- Type: type (type-only)
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/index.ts#L52)

#### `LocalViewOptions` {#symbol-localviewoptions}
- Type: type (type-only)
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/index.ts#L52)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`controller.LocalViewController`](./controller.ts.mdmd.md#symbol-localviewcontroller)
- [`types.LocalViewApi`](./types.ts.mdmd.md#symbol-localviewapi) (type-only)
- [`types.LocalViewOptions`](./types.ts.mdmd.md#symbol-localviewoptions) (type-only)
<!-- LIVE-DOC:END Dependencies -->
