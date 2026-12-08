# `scripts/motion-sheet/scenarios.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/motion-sheet/scenarios.ts`
- File Bytes: 6074
- Generated At: 2026-12-08T20:42:25.526Z

## Authored
### Purpose
The interactions the motion sheet captures, declared in one place. For each one it gives where it starts, the presses that reach its start, the act itself, which cards' places are logged, and the stepped clock's spacing between frames.

### Notes
- The first round is the root's brief of 2026-11-30, for the 2D map's speed-up ([Turn 1](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/2026-11-30.1.record.md#turn-1)), all on this repository's map unless said:
  - `landing`, the link of `graph.ts` and `staticBuilder.ts` retained, opened cold;
  - `open-directory`, `pin-member` and `close-directory`, the three presses of the browser case `an encasing membrane counts what it hides…` in `tests/e2e/local-map-directories.spec.ts`, each from a still picture;
  - `arrival`, a fresh subject arriving at reading size, resting and easing back;
  - `open-directory-estate`, a directory's Open on the estate sample, the small map beside the large.
- The presses run with the arrival held at reading size, as that case holds it, since its buttons are on that picture. The arrival and the landing run on the arrival that ships.
- The stepped spacing was chosen so that sixteen frames span the move and the camera's ease after it: 32 ms for a 450 ms move, 80 ms for the arrival's 350 ms lead and 700 ms ease.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The interactions the motion sheet captures, declared in one place: where each starts, what is done to
reach its start, the act itself, which cards' places are logged, and the stepped clock's spacing between frames.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Act` {#symbol-act}
- Type: type
- Source: [source](../../../../scripts/motion-sheet/scenarios.ts#L9)

##### `Act` — Summary
What is done at the act.

#### `Prepare` {#symbol-prepare}
- Type: type
- Source: [source](../../../../scripts/motion-sheet/scenarios.ts#L18)

##### `Prepare` — Summary
A step taken to reach a scenario's start: a press inside the page, or the pointer laid on the subject's card until its arrival waits.

#### `Scenario` {#symbol-scenario}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/scenarios.ts#L21)

##### `Scenario` — Summary
One interaction, as both clocks capture it.

#### `SCENARIOS` {#symbol-scenarios}
- Type: const
- Source: [source](../../../../scripts/motion-sheet/scenarios.ts#L61)
- Returns: [`Scenario`](#symbol-scenario)[]

##### `SCENARIOS` — Summary
The scenarios of the first round (2026-11-30), on this repository's map unless said.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`still-picture.localRetainUrl`](../../tests/e2e/still-picture.ts.mdmd.md#symbol-localretainurl)
<!-- LIVE-DOC:END Dependencies -->
