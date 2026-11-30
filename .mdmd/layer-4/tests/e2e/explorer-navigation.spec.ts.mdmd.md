# `tests/e2e/explorer-navigation.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/explorer-navigation.spec.ts`
- Generated At: 2026-11-19T21:10:20.727Z

## Authored
### Purpose

Exercises the three navigable Explorer views and the remembered Local Map representation through real browser journeys, reloads and fresh shared-link recipients.

### Notes

- Created after visually inspecting the [October 12 view consolidation](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-12/2026-10-12.1.record.md#turn-4). Covers old-link migration, directory entry in 3D, shared paths in both representations (asked by the pins and the destination of the address since 2026-10-14) and the landing behavior of bundles with and without boards. Replaces the retired Membrane default-view and stale-link cases with checks against their active successor.
- Navigation assertions read the canonical compressed state and require an explicit Local Map address, rather than depending on loose query parameters beside it. The subject, view and perspective must still survive reload, a recipient with fresh storage, and remembered navigation.
- The reveal test asks the browser to show every element of each view, at both ends, and then requires that nothing which clips has a scroll offset and that the Local Map's card stands where it stood. It failed on the World Map with `#main` scrolled 345 px before the views took `overflow: clip` (2026-10-21, [the work note](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-21/2026-10-21.1.record.md#work-notes-the-gate-and-the-clipped-views)).

- Since [2026-11-05](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-8) the sender leaves its 3D picture for `about:blank` before a second browser context loads its own: the recipient's whole-repository settle beside the sender's still-running one, two renders in the one GPU process, took the first case to 36.5 s of its 30 s budget against 19 s alone; measured five times after the change at 15 to 16 s. Nothing is asserted on the sender after that point.

On November 6 ([Turn 11](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-11), the shells merge) the reveal case reads its picture after `localMapStill`, since the camera's easing had moved the card 8 and 43 px between its two readings in two runs; the claim, that no reveal scrolls a clipping box, is unchanged.

Since 2026-11-30 the case that lands on one declared entry point is tagged `@alone` and runs in the suite's second pass ([the work note](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-29/2026-11-29.1.record.md#work-notes-the-second-whole-run-red-on-a-landing-and-that-case-run-alone)). Its wait for the landed picture is Playwright's default five seconds, unchanged. Measured that night with the machine to itself ([the probe](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-29/Probes/landing-time/README.md)), the wait takes 3.4 to 4.1 s over six loads: the page draws `packages/engine/src/live-docs/graph.ts` in a picture of 59 cards, about 2.4 s of it in one task, where the root landing of the case after it (ten cards) takes 1.1 to 1.3 s. At two workers the wait ran out in one whole run of two and in six runs of six beside a copy of itself; alone the case passed every time, sixteen runs. It had run out once before, under a load of 13.6, on 2026-11-20 ([the triage](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/playwright-upgrade/README.md#triage-of-explorer-navigationspects126)), when the same work took about 3.2 s alone, by subtraction; in the gate logs of 2026-10-31 the whole case took 1.9 s. So the tag answers the suite, and the landing growing slower is the product's to mend: when a landing of this size is quick again, the tag comes off.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Page`, `expect`, `test`
- `lz-string` - `compressToEncodedURIComponent`
- [`local-storage.PERSISTED_NAV_KEY`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_nav_key)
- [`search-bar.currentSnapshot`](./search-bar.ts.mdmd.md#symbol-currentsnapshot)
- [`search-bar.pathAddress`](./search-bar.ts.mdmd.md#symbol-pathaddress)
- [`still-picture.localMapStill`](./still-picture.ts.mdmd.md#symbol-localmapstill)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/live-documentation-explorer.mdmd.md`](../../../layer-3/live-documentation-explorer.mdmd.md)
<!-- LIVE-DOC:END Cited By -->
