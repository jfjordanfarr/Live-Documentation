# `scripts/motion-sheet/browser.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/motion-sheet/browser.ts`
- Generated At: 2026-11-30T15:36:18.419Z

## Authored
### Purpose
What both of the motion sheet's clocks share:

- a built Explorer served on a free port;
- a fresh browser context with the scenario's tuning written before the page loads, and CPU throttling when asked for;
- the steps that bring a page to a scenario's start.

### Notes
- Written on 2026-11-30 ([Turn 1](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/2026-11-30.1.record.md#turn-1)). The serving and the free port follow the 2026-11-27 trial's capture ([capture.ts](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/motion-reading/key/capture.ts)).
- The site is served over HTTP and not answered from disk through Playwright's routes, as the contact sheet answers it. That way a load's timing on the real clock is a server's and not a route handler's in the capturing process.
- The window is 1,800 by 1,100, the browser case `local-map-directories.spec.ts`'s own, whose presses the first scenarios follow.
- The continuing search is off unless `--search on`, as the browser suite has it.
- Presses are dispatched inside the page, as that case dispatches them, since the map does not scroll and a button may lie under the sidebar.
- The pointer's hold on an arrival is the trial's way: on the subject's card until the map says `data-arrival="waiting"`.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `VIEWPORT` {#symbol-viewport}
- Type: const
- Source: [source](../../../../scripts/motion-sheet/browser.ts#L16)

##### `VIEWPORT` — Summary
The window every capture is taken at, the browser case's own (`local-map-directories.spec.ts`).

#### `Served` {#symbol-served}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/browser.ts#L19)

##### `Served` — Summary
A built Explorer, served.

#### `serve` {#symbol-serve}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/browser.ts#L47)

##### `serve` — Summary
Serves a built Explorer folder over HTTP on a free port, as a person's browser would read it, so that a load's
timing is a server's and not a route handler's in this process.

#### `CaptureOptions` {#symbol-captureoptions}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/browser.ts#L56)

##### `CaptureOptions` — Summary
How a capture runs, beside its scenario.

#### `openPage` {#symbol-openpage}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/browser.ts#L64)
- Parameters: `browser`: `Browser`; `scenario`: [`Scenario`](./scenarios.ts.mdmd.md#symbol-scenario); `options`: [`CaptureOptions`](#symbol-captureoptions)

##### `openPage` — Summary
A fresh context and page for one capture, the scenario's tuning written before the page's own scripts run.

#### `addressOf` {#symbol-addressof}
- Type: const
- Source: [source](../../../../scripts/motion-sheet/browser.ts#L81)

##### `addressOf` — Summary
The scenario's address under a served site.

#### `mapStill` {#symbol-mapstill}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/browser.ts#L84)
- Parameters: `page`: `Page`

##### `mapStill` — Summary
Waits for the Local Map to be drawn and still, as the browser suite does.

#### `prepare` {#symbol-prepare}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/browser.ts#L90)
- Parameters: `page`: `Page`

##### `prepare` — Summary
Takes the steps from an opened, still page to the scenario's start, waiting the picture still after each.

#### `AWAY` {#symbol-away}
- Type: const
- Source: [source](../../../../scripts/motion-sheet/browser.ts#L110)

##### `AWAY` — Summary
Where the pointer goes when it leaves the subject's card: the window's right edge, clear of the map's cards.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Browser`, `BrowserContext`, `CDPSession`, `Page` (type-only)
- `node:child_process` - `ChildProcess`, `spawn`
- `node:net` - `net`
- [`local-storage.PERSISTED_UI_KEY`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_key)
- [`local-storage.PERSISTED_UI_VERSION`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_version)
- [`scenarios.Prepare`](./scenarios.ts.mdmd.md#symbol-prepare) (type-only)
- [`scenarios.Scenario`](./scenarios.ts.mdmd.md#symbol-scenario) (type-only)
- [`still-picture.localMapStill`](../../tests/e2e/still-picture.ts.mdmd.md#symbol-localmapstill)
<!-- LIVE-DOC:END Dependencies -->
