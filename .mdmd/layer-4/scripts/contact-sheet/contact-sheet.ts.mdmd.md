# `scripts/contact-sheet/contact-sheet.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/contact-sheet/contact-sheet.ts`
- Entry: command `contact:sheet` of [`package.json`](../../package.json.mdmd.md)
- File Bytes: 20445
- Generated At: 2026-12-08T20:42:25.094Z

## Authored
### Purpose
Draws one built Explorer in a fixed list of views and writes each picture and one sheet of them as labelled tiles, so that a change of colour can be judged over many views at once and the same sheet drawn again in another palette and set beside it.

### Notes
- Written on 2026-11-16 for the colour pass ([Turn 1 of the November 16 session](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-16/2026-11-16.1.record.md#turn-1)), by a builder to the root's brief. The owner's bar for a choice of colours by kind was to see it "across a ton of views" ([Turn 11 of the November 15 session](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-11)); until then each comparison was a handful of screenshots taken by a scratch script and thrown away.
- `npm run contact:sheet -- --bundle <built bundle> --preset repository|estate|tidepool --out <dir>`. The views: the 2D map with a directory open at three zooms, a pinned file, both keys, the 3D map at its start, pinned and in Structure with assets and both kinds of documents shown, a step of history in Dim and in Glow, the World Map light and dark, the reader and Knowledge Sources. A bundle without a board or a history is drawn without those tiles. Every Local Map view turns Show Tests and Show Assets on, since a directory's make-up is the thing looked at.
- `--hook <module>` names a module whose default export runs on each fresh browser context before its page loads; that is where a saved setting such as a palette is put in place, and the tool merges its own settings into what the hook saved instead of replacing it. `--only` redraws named views and keeps the folder's other pictures in the sheet.
- The bundle is answered from disk under an origin of the tool's own, so nothing is served on a port. Pictures are scratch or go to the day's probe folder; they are not committed with the tool. This container has no Segoe UI, so text is drawn in a fallback face: colours and shapes are the owner's, line breaks are not.

`--palette <name>` (the colour pass, [Turns 4 and 5 of the November 16 record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-16/2026-11-16.1.record.md#turn-4)) writes the viewer's saved palette before each page loads and names the sheet for it, so that Today's sheet and the proposed palette's are drawn from one bundle. The same day showed that no setting had ever reached a page: the storage script, passed as a function, was compiled by tsx with a naming helper the page lacks and failed before writing, so the history views' emphasis settings were never applied either; it is now given as text.
- Since 2026-11-17 its browser is launched by `tests/e2e/browser-launch.ts`, so where the container has the host's graphics card the 3D tiles are drawn on it, faster and nearer to what a person's browser draws ([Turn 1 of the November 17 session](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-17/2026-11-17.1.record.md#turn-1)). The note above on fonts stands.
- Since 2026-11-18 `--marbles` takes `on` or `off`: marbles became the Explorer's default that day ([Turn 13 of the November 17 record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-17/2026-11-17.1.record.md#turn-13)), so a sheet without the option draws them, and `--marbles off` is how a sheet of plain spheres is drawn beside it.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Draws one built Explorer bundle in a fixed list of views and writes every picture and one contact
sheet of them, labelled tiles on a single PNG, so that a palette can be judged across many views at once and the
same sheet drawn again in another palette set beside it (the owner, 2026-11-16: "We'd need to see that across a ton
of views"). A caller's hook runs on each fresh browser context before its page loads, which is where a saved palette
setting is put in place.

## Usage

```bash
npm run contact:sheet -- --bundle dist/explorer/samples/tidepool --preset tidepool --out AI-Agent-Workspace/tmp/contact-sheets/tidepool
npm run contact:sheet -- --bundle dist/explorer --preset repository --hook ./night-palette.mjs --label Night --out <dir>
npm run contact:sheet -- --bundle dist/explorer/samples/tidepool --preset tidepool --palette slateStructure --out <dir>
```

`--palette <name>` draws every view in one of the Explorer's palettes (`graphiteVivid`, `moonlitInk`,
`slateStructure`, `today`, and the trials `auroraNight`, `rosewoodJade` and `paper`), the viewer's saved setting written
before each page loads, and names the sheet for it;
`--marbles on|off` draws every file as a marble (the trial of 2026-11-17) or as a plain sphere, the same way; without
it the sheet draws the default, no marbles since 2026-11-19 (marbles on 2026-11-18 and 19).

A hook is a module whose default export is `async (context, view) => void`, given the Playwright browser context
and the view about to load (`{ name, title }`); it usually calls `context.addInitScript` to write local storage.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ContactSheetHook` {#symbol-contactsheethook}
- Type: type
- Source: [source](../../../../scripts/contact-sheet/contact-sheet.ts#L78)
- Parameters: `context`: `BrowserContext`

##### `ContactSheetHook` — Summary
The hook a caller passes, run on every fresh context before the view's page loads.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `BrowserContext`, `Page`, `chromium`
- `node:fs/promises`
- `node:path` - `path`
- `node:url` - `pathToFileURL`
- [`palette.PALETTES`](../../packages/explorer/src/client/palette.ts.mdmd.md#symbol-palettes)
- [`palette.PaletteName`](../../packages/explorer/src/client/palette.ts.mdmd.md#symbol-palettename) (type-only)
- [`palette.customProperties`](../../packages/explorer/src/client/palette.ts.mdmd.md#symbol-customproperties)
- [`palette.isPaletteName`](../../packages/explorer/src/client/palette.ts.mdmd.md#symbol-ispalettename)
- [`compressed-url-state.DEFAULT_SNAPSHOT`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-default_snapshot)
- [`compressed-url-state.UrlStateSnapshot`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-urlstatesnapshot) (type-only)
- [`compressed-url-state.compressSnapshot`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-compresssnapshot)
- [`local-storage.PERSISTED_UI_KEY`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_key)
- [`local-storage.PERSISTED_UI_VERSION`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_version)
- [`cli.UsageError`](../live-docs/cli.ts.mdmd.md#symbol-usageerror)
- [`cli.optionValue`](../live-docs/cli.ts.mdmd.md#symbol-optionvalue)
- [`cli.runCommand`](../live-docs/cli.ts.mdmd.md#symbol-runcommand)
- [`browser-launch.browserLaunchOptions`](../../tests/e2e/browser-launch.ts.mdmd.md#symbol-browserlaunchoptions)
- [`still-picture.localMapStill`](../../tests/e2e/still-picture.ts.mdmd.md#symbol-localmapstill)
<!-- LIVE-DOC:END Dependencies -->
