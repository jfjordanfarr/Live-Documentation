# `.mdmd/layer-2/design-system/design-system.mdmd.md`

## Metadata
- Layer: 4
- Archetype: document
- Code Path: `.mdmd/layer-2/design-system/design-system.mdmd.md`
- File Bytes: 4077
- Generated At: 2026-12-08T22:05:34.779Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
_Current, authored. As of 2026-12-07. This is the index and standing contract of the Explorer's design system: why it exists, who it is for, what belongs in it, and how its rules are maintained._
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `The Explorer's Design System` {#symbol-the-explorers-design-system}
- Type: heading
- Source: [source](../../../../layer-2/design-system/design-system.mdmd.md#L1)

##### `The Explorer's Design System` — Summary
_Current, authored. As of 2026-12-07. This is the index and standing contract of the Explorer's design system: why it exists, who it is for, what belongs in it, and how its rules are maintained._

#### `Metadata (heading)` {#symbol-metadata}
- Type: heading
- Source: [source](../../../../layer-2/design-system/design-system.mdmd.md#L5)

#### `Why this folder exists` {#symbol-why-this-folder-exists}
- Type: heading
- Source: [source](../../../../layer-2/design-system/design-system.mdmd.md#L10)

##### `Why this folder exists` — Summary
The owner asked on 2026-11-18 (Turns 14–16) for a single design bible held to professional UI/UX standards so that every visual and interaction rule has a stated reason — and any rule without a defensible reason is exposed for change.

#### `The parts` {#symbol-the-parts}
- Type: heading
- Source: [source](../../../../layer-2/design-system/design-system.mdmd.md#L18)

#### `How a rule is written` {#symbol-how-a-rule-is-written}
- Type: heading
- Source: [source](../../../../layer-2/design-system/design-system.mdmd.md#L29)

##### `How a rule is written` — Summary
Each rule states six things: its designer's term (defined on first use), the plain-English rule, **why**, **where** the product holds it, what **checks** it (or "nothing"), and its **status** (*holds*, *broken* with places, or *proposed*).

#### `What belongs here, and what does not` {#symbol-what-belongs-here-and-what-does-not}
- Type: heading
- Source: [source](../../../../layer-2/design-system/design-system.mdmd.md#L38)

##### `What belongs here, and what does not` — Summary
**Belongs:** standing rules that hold across views, token tables read from code, and clearly marked *proposed* rules.

#### `Keeping it true` {#symbol-keeping-it-true}
- Type: heading
- Source: [source](../../../../layer-2/design-system/design-system.mdmd.md#L49)

##### `Keeping it true` — Summary
A rule changes here in the same commit as the product change that moves it. Colour is enforced automatically across all seven palettes by `palette.test.ts` (zero colour literals outside `palette.ts`, contrast and OKLab/CVD separation floors); the remaining CSS token tables (radii, typography, spacing, layers, durations, icons) were counted from code on 2026-11-18 and will drift until matching automated checks are added.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`interaction-and-accessibility.mdmd`](./interaction-and-accessibility.mdmd.md.mdmd.md)
- [`visual-foundations.mdmd`](./visual-foundations.mdmd.md.mdmd.md)
- [`architectural-decisions.mdmd`](../../layer-3/architectural-decisions.mdmd.md.mdmd.md)
- [`change-over-time.mdmd`](../../layer-3/change-over-time.mdmd.md.mdmd.md)
- [`explorer-2d-local-map.mdmd`](../../layer-3/explorer-2d-local-map.mdmd.md.mdmd.md)
- [`explorer-3d-local-map.mdmd`](../../layer-3/explorer-3d-local-map.mdmd.md.mdmd.md)
- [`explorer-shell.mdmd`](../../layer-3/explorer-shell.mdmd.md.mdmd.md)
- [`world-map.mdmd`](../../layer-3/world-map.mdmd.md.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->
