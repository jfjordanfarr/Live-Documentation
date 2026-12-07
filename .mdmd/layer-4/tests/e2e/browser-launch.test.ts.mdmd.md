# `tests/e2e/browser-launch.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/browser-launch.test.ts`
- File Bytes: 3019
- Generated At: 2026-12-07T05:04:56.565Z

## Authored
### Purpose
Holds `browserLaunchOptions` to its cases: nothing where the card's device or its libraries are missing, the flag and both of Mesa's settings together where both are there, an existing library path kept after the card's, variables without a value left out, software on request, and the browser held to a number of cores on request, with either renderer, or not held when the number is unset or not a whole number of at least one.

### Notes
- Written with the module on 2026-11-17 ([Turn 1 of the November 17 session](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-17/2026-11-17.1.record.md#turn-1)). The file check and the environment are passed in, so the test touches neither the machine's devices nor its environment and reads the same with a card and without one.
- The case that only the device or only the libraries are there matters more than it looks: a browser given the flag without a working driver either falls back to software silently or cannot create WebGL ([the measurements](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-17/2026-11-17.1.record.md#work-notes-turn-2)), so asking for the card on half the evidence would break every 3D case on such a machine.
- The two cases of cores were added on 2026-12-03 with `LIVE_DOCS_BROWSER_CORES` (the reason is in [the module's notes](./browser-launch.ts.mdmd.md#notes)). The script that holds the browser is passed in too, so the cases write nothing and the second fails if a value that should be ignored asks for a hold.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`browser-launch.CORES_VARIABLE`](./browser-launch.ts.mdmd.md#symbol-cores_variable)
- [`browser-launch.RENDERER_VARIABLE`](./browser-launch.ts.mdmd.md#symbol-renderer_variable)
- [`browser-launch.asksForCard`](./browser-launch.ts.mdmd.md#symbol-asksforcard)
- [`browser-launch.browserLaunchOptions`](./browser-launch.ts.mdmd.md#symbol-browserlaunchoptions)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
