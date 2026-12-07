# `packages/explorer/src/client/views/localView/frame-clock.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/explorer/src/client/views/localView/frame-clock.test.ts`
- File Bytes: 1898
- Generated At: 2026-12-07T05:04:54.636Z

## Authored
### Purpose
Holds the frame clock's arithmetic (`frame-clock.ts`): the start shown at the first frame however late, the motion's own time where frames keep up, at most a third of its length a frame where they do not, so that a slow machine still draws three steps, and a clock that never runs backward.

### Notes
Written with the clock on 2026-11-30. The browser half, a move on deliberately slow frames under each Move Clock choice, is in `tests/e2e/local-map-motion.spec.ts`.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`frame-clock.FRAME_CLOCK_STEPS`](./frame-clock.ts.mdmd.md#symbol-frame_clock_steps)
- [`frame-clock.createFrameClock`](./frame-clock.ts.mdmd.md#symbol-createframeclock)
- [`frame-clock.frameClockCap`](./frame-clock.ts.mdmd.md#symbol-frameclockcap)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
