# `tests/e2e/copy.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/copy.spec.ts`
- File Bytes: 17530
- Generated At: 2026-12-07T05:04:56.691Z

## Authored
### Purpose
The browser cases of copying (2026-12-02): Ctrl+C with the pointer on a card copies its file's path, on a symbol's row `path#Symbol`, on a directory its path; with text selected or the search field focused the browser's own copy stands and the page adds nothing; a card's and a symbol's menus copy what the keyboard copies; the "Copied" sign stands above the thing, keeps the focus where it was, is said in the status region and goes; on the estate's World Map a thing copies its folder and a region its name; and on the scanning page opened from disk, under its policy, Ctrl+C copies a card's path with no permission asked.

### Notes
- Written on 2026-12-02 ([Turn 2 of that day's record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-02/2026-12-02.1.record.md#turn-2)). Each case was seen failing first: the copying cases on a build with the keyboard's listener and the menus' entries taken out, and the two cases where the page must add nothing on a build with its guards for a selection and a field taken out.
- The clipboard is read through the Clipboard API with its permission granted on the served page, and from the `copy` event's own data on the page opened from disk.
- It points at whatever card, row or directory stands wholly in the window rather than at a fixed one, since which of the sample's rows are drawn depends on the arrival's fit.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Page`, `expect`, `test`
- `node:fs` - `fs`
- `node:path` - `path`
- `node:url` - `pathToFileURL`
- [`compressed-url-state.DEFAULT_SNAPSHOT`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-default_snapshot)
- [`compressed-url-state.UrlStateSnapshot`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-urlstatesnapshot) (type-only)
- [`compressed-url-state.compressSnapshot`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-compresssnapshot)
- [`fixture.copyFixture`](../../scripts/oracle/fixture.ts.mdmd.md#symbol-copyfixture)
- [`force-graph-observation.observeGraph`](./force-graph-observation.ts.mdmd.md#symbol-observegraph)
- [`force-graph-observation.rayAt`](./force-graph-observation.ts.mdmd.md#symbol-rayat)
- [`force-graph-observation.renderedNodes`](./force-graph-observation.ts.mdmd.md#symbol-renderednodes)
- [`still-picture.arriveAtReadingSize`](./still-picture.ts.mdmd.md#symbol-arriveatreadingsize)
- [`still-picture.localMapStill`](./still-picture.ts.mdmd.md#symbol-localmapstill)
- [`still-picture.localRetainUrl`](./still-picture.ts.mdmd.md#symbol-localretainurl)
<!-- LIVE-DOC:END Dependencies -->
