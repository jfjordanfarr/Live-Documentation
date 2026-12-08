# `.mdmd/layer-2/design-system/visual-foundations.mdmd.md`

## Metadata
- Layer: 4
- Archetype: document
- Code Path: `.mdmd/layer-2/design-system/visual-foundations.mdmd.md`
- File Bytes: 115344
- Generated At: 2026-12-08T22:05:34.800Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
_Current, authored. As of 2026-12-07. This is the visual half of the Explorer's design system: the standing rules for colour, type, shape, spacing and sizing, layering, icons, motion, and the maps' data encodings. Interaction, accessibility, responsiveness, portability, and screen copy live in [Interaction and Accessibility](../../../../layer-2/design-system/interaction-and-accessibility.mdmd.md). Dated audit findings from the initial 2026-11-18 pass live in [the findings of 2026-11-18](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/Probes/design-system/README.md) and [visual.md](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/Probes/design-system/visual.md)._
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Visual Foundations` {#symbol-visual-foundations}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L1)

##### `Visual Foundations` — Summary
_Current, authored. As of 2026-12-07. This is the visual half of the Explorer's design system: the standing rules for colour, type, shape, spacing and sizing, layering, icons, motion, and the maps' data encodings. Interaction, accessibility, responsiveness, portability, and screen copy live in Interaction and Accessibility. Dated audit findings from the initial 2026-11-18 pass live in the findings of 2026-11-18 and visual.md._

#### `Metadata (heading)` {#symbol-metadata}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L5)

#### `How to read this document` {#symbol-how-to-read-this-document}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L10)

##### `How to read this document` — Summary
This document gives the product's visual rules in one place, so that a builder can apply them without working each one out again from the record. Writing them down is also how the indefensible ones were found. It describes what the product does and must keep doing. It is not a description of each view (see Explorer Shell, 2D Local Map, 3D Local Map, and World Map), a history of how each rule arose (see Architectural Decisions and the colour record), or a list of open questions (see direction).

#### `Principles` {#symbol-principles}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L47)

##### `Principles` — Summary
Six principles stand over every foundation. Each foundation's rules apply one or more of them.

#### `Colour` {#symbol-colour}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L110)

#### `The model` {#symbol-the-model}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L112)

##### `The model` — Summary
**Semantic colour** means naming a colour by what it says, not by what it looks like. A **palette** is one table from meanings to colours.

#### `Grounds and lines (dark interior) (heading)` {#symbol-grounds-and-lines-dark-interior}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L136)

##### `Grounds and lines (dark interior) (heading)` — Summary
From `palette.ts`, showing the dark-interior reference (`Legacy` / internal key `today`; Graphite Vivid, Moonlit Ink, Slate Structure, Aurora Night, and Rosewood Jade define their own matched dark grounds, and Paper defines warm light grounds). Contrasts below are WCAG ratios measured against `#18181a`. Views stand on `#main` (`ground.surface`, `styles/shell.css:150`), so ratios against the map canvas sit slightly lower (see the figure-and-ground rule below).

#### `Text tones` {#symbol-text-tones}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L180)

##### `Text tones` — Summary
From `palette.ts`, `text.*`. All seven palettes pass every text contrast floor (`>= 4.5:1` on `card`, `cardHover`, and `state.selected`; `shortfalls(p) === []` in `palette.test.ts`). Ratios below are against `Legacy`'s card (`#232326`) as a dark-interior baseline; Paper inverts the value scale to dark ink on warm paper.

#### `Identity colours: a connection's role, a file's kind, and doorway lighting` {#symbol-identity-colours-a-connections-role-a-files-kind-and-doorway-lighting}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L224)

##### `Identity colours: a connection's role, a file's kind, and doorway lighting` — Summary
From `palette.ts`. **Identity colours** are hues that tell one category from another. `Proposed` and `Vivid kinds` were retired on 2026-11-25; all seven live palettes (`Graphite Vivid` default, `Moonlit Ink`, `Slate Structure`, `Legacy`, `Aurora Night`, `Rosewood Jade`, `Paper`) carry zero `secondValues` drift and pass every contrast and perceptual separation floor (`shortfalls(p) === []`).

#### `Strength: opacity that carries meaning` {#symbol-strength-opacity-that-carries-meaning}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L312)

##### `Strength: opacity that carries meaning` — Summary
Each value below is a meaning, not decoration. Values are read from the files named.

#### `Glow, as distinct from shadow` {#symbol-glow-as-distinct-from-shadow}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L342)

##### `Glow, as distinct from shadow` — Summary
**Rule: a shadow says height, a glow says meaning.** A shadow is offset and black. A glow is centred (`0 0 Npx`) and wears a meaning's colour. The two are never used for each other's job.

#### `Typography` {#symbol-typography}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L364)

#### `What is in use: type` {#symbol-what-is-in-use-type}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L366)

##### `What is in use: type` — Summary
Counted from the stylesheets on 2026-11-18. Every word on screen is set in CSS; no canvas draws text in its own font.

#### `Rules for type` {#symbol-rules-for-type}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L387)

##### `Rules for type` — Summary
**Rule: rank is told by value first, then weight, then size (type hierarchy).**

#### `Shape` {#symbol-shape}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L464)

#### `What is in use: shape` {#symbol-what-is-in-use-shape}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L466)

##### `What is in use: shape` — Summary
The values of `border-radius` in the stylesheets on 2026-11-18: 14 distinct values in 107 declarations.

#### `Rules for shape` {#symbol-rules-for-shape}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L484)

##### `Rules for shape` — Summary
**Rule: a card's corners are rounded.** A 2D file card has rounded corners.

#### `Spacing and sizing` {#symbol-spacing-and-sizing}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L507)

#### `What is in use: spacing and sizing` {#symbol-what-is-in-use-spacing-and-sizing}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L509)

##### `What is in use: spacing and sizing` — Summary
Counted from the stylesheets on 2026-11-18:

#### `Rules for spacing and sizing` {#symbol-rules-for-spacing-and-sizing}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L526)

##### `Rules for spacing and sizing` — Summary
**Rule: a box never changes size with the zoom.** On the 2D map, a card's and a closed directory's box in map space is fixed. Inside it, each part is bounded by the room of the box it belongs to. Where that room runs out, the part follows the map or leaves the picture.

#### `Layering and elevation` {#symbol-layering-and-elevation}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L554)

#### `What is in use: layering` {#symbol-what-is-in-use-layering}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L556)

##### `What is in use: layering` — Summary
**`z-index`:** 22 distinct values in 44 declarations, falling into two bands:

#### `Rules for layering` {#symbol-rules-for-layering}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L571)

##### `Rules for layering` — Summary
**Rule: elevation is told by tone first, shadow second.** See the tonal elevation rule under Grounds and lines. A shadow is added only to what floats over the map (menus, panels, dialogs), never to what stands in it.

#### `Iconography` {#symbol-iconography}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L604)

#### `What is in use: icons` {#symbol-what-is-in-use-icons}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L606)

##### `What is in use: icons` — Summary
**SVG line icons.** 16 SVG icons on a 24-unit grid (`viewBox="0 0 24 24"`), stroked in `currentColor` with round caps and joins. Their drawn sizes are:

#### `Rules for icons` {#symbol-rules-for-icons}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L634)

##### `Rules for icons` — Summary
**Rule: a repeated action is an icon with a name.** An action that recurs (Pin, More, Close, Read, Recentre) is drawn as an icon, not a word. It carries an accessible name and a tooltip saying what it does.

#### `Motion` {#symbol-motion}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L677)

#### `What is in use: motion` {#symbol-what-is-in-use-motion}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L679)

##### `What is in use: motion` — Summary
**CSS.** Durations of 100, 120, 150, 160, 180, 200, 250, 300, 400 and 450 ms for transitions, written sometimes in `s` and sometimes in `ms`. Loops of 1.2 s (loading), 1.4 s (the World's flow), 1.6 s (the 3D map building) and 1.8 s (the 3D button's cue, once). Easings are `ease`, `ease-out`, `ease-in`, `ease-in-out`, `linear`, the default, and `cubic-bezier(0.25, 0.8, 0.25, 1)` once (`styles/shell.css:295`).

#### `Rules for motion` {#symbol-rules-for-motion}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L696)

##### `Rules for motion` — Summary
**Rule: a transition explains a change of place.** Following a connection, changing scale, opening evidence and returning are animated, so that the person keeps their bearings. A change that is not spatial is not animated for its own sake.

#### `Data encodings in the maps` {#symbol-data-encodings-in-the-maps}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L766)

##### `Data encodings in the maps` — Summary
**Visual encoding** is the mapping from a fact to a visual **channel**: position, size, hue, lightness, shape or enclosure. Each channel is good at some kinds of fact and bad at others. Position is best for order and magnitude. Hue is good for categories and poor for amounts. These rankings are Munzner's, after Mackinlay. This table is the product's encoding contract.

#### `Keeping this document true` {#symbol-keeping-this-document-true}
- Type: heading
- Source: [source](../../../../layer-2/design-system/visual-foundations.mdmd.md#L839)

##### `Keeping this document true` — Summary
Proposed, not built:
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`interaction-and-accessibility.mdmd.6.3 Reduced motion`](./interaction-and-accessibility.mdmd.md.mdmd.md#symbol-63-reduced-motion)
- [`architectural-decisions.mdmd`](../../layer-3/architectural-decisions.mdmd.md.mdmd.md)
- [`explorer-2d-local-map.mdmd`](../../layer-3/explorer-2d-local-map.mdmd.md.mdmd.md)
- [`explorer-3d-local-map.mdmd`](../../layer-3/explorer-3d-local-map.mdmd.md.mdmd.md)
- [`explorer-shell.mdmd`](../../layer-3/explorer-shell.mdmd.md.mdmd.md)
- [`live-documentation-explorer.mdmd`](../../layer-3/live-documentation-explorer.mdmd.md.mdmd.md)
- [`world-map.mdmd`](../../layer-3/world-map.mdmd.md.mdmd.md)
- [`palette`](../../../packages/explorer/src/client/palette.ts.mdmd.md)
- [`theme`](../../../packages/explorer/src/client/styles/theme.css.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->
