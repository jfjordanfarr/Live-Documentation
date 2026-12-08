# `tests/integration/programs/typescript/tidepool/docs/tides.md`

## Metadata
- Layer: 4
- Archetype: document
- Code Path: `tests/integration/programs/typescript/tidepool/docs/tides.md`
- File Bytes: 565
- Generated At: 2026-12-08T22:05:42.040Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The water rises and falls on a cosine over [`TIDE_PERIOD`](../../../../../../../../tests/integration/programs/typescript/tidepool/src/tide.ts) minutes, starting at high water. The player can feed only at low water, below a fifth of the way up ([isLowWater](../../../../../../../../tests/integration/programs/typescript/tidepool/src/tide.ts)), which is what makes the game a matter of timing: [Game.apply](../../../../../../../../tests/integration/programs/typescript/tidepool/src/game.ts) refuses to feed otherwise.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `The tide` {#symbol-the-tide}
- Type: heading
- Source: [source](../../../../../../../../tests/integration/programs/typescript/tidepool/docs/tides.md#L1)

##### `The tide` — Summary
The water rises and falls on a cosine over `TIDE_PERIOD` minutes, starting at high water. The player can feed only at low water, below a fifth of the way up (isLowWater), which is what makes the game a matter of timing: Game.apply refuses to feed otherwise.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`mixer`](../src/audio/mixer.ts.mdmd.md)
- [`creatures`](../src/creatures.ts.mdmd.md)
- [`game`](../src/game.ts.mdmd.md)
- [`tide`](../src/tide.ts.mdmd.md)
- [`tide.test`](../tests/tide.test.ts.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->
