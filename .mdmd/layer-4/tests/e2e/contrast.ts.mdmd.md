# `tests/e2e/contrast.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/contrast.ts`
- File Bytes: 3583
- Generated At: 2026-12-08T20:42:26.042Z

## Authored
### Purpose
The contrast of text against what stands behind it, as WCAG 2 defines it, for browser specs: `parseColour` reads a colour as `getComputedStyle` writes it, `backdrop` lays an element's and its ancestors' backgrounds over one another and over the browser's white canvas, and `contrastRatio` gives the ratio of the text's colour to that backdrop from their relative luminances. A spec reads the colours in the page and judges them here; `AA_SMALL_TEXT` is the 4.5:1 that WCAG AA asks of small text.

### Notes
- Written on 2026-10-30 for the search results' paths, which the [October 23 review](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-23/Screenshots/README.md) found very faint, under the remediation plan the owner accepted ([Turn 3](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-30/2026-10-30.1.record.md#turn-3)). The path report's spec, `local-map-path.spec.ts`, carries its own in-page copy of the same arithmetic from before this module existed.
- A translucent background, such as a selected row's tint, is laid over what is beneath it, so a ratio is measured against the colour a person sees. An element's `opacity` is not read: a row faded on purpose is outside what this judges.
- Corrected on 2026-11-19 ([Turn 14 of the November 18 record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-14)): the comment had said WCAG's 4.5 applies "under 18 px, or under 14 px bold", where large text is 18 points (24 px) or 14 points bold (about 18.66 px). The code never measured text against 3: every spec holds text to `AA_SMALL_TEXT`, so no case passed wrongly and none turned red. `AA_NON_TEXT`, 3:1 for a glyph that is a control's only sign (SC 1.4.11), was added for the search clear's glyph.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The contrast of text against what stands behind it, as WCAG 2 defines it, from the colours a browser computes:
the backgrounds of an element and its ancestors are laid over one another, the text's colour over them, and the
two relative luminances give the ratio. Pure, so that a spec reads the computed colours in the page and judges
them here; WCAG AA asks 4.5:1 of text that is not large. An element's `opacity` is not a colour the browser
computes: a spec that reads a faded element folds the opacity into the text's alpha itself.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Rgba` {#symbol-rgba}
- Type: type
- Source: [source](../../../../tests/e2e/contrast.ts#L10)

##### `Rgba` — Summary
A colour as red, green and blue from 0 to 255 and an alpha from 0 to 1.

#### `AA_SMALL_TEXT` {#symbol-aa_small_text}
- Type: const
- Source: [source](../../../../tests/e2e/contrast.ts#L16)

##### `AA_SMALL_TEXT` — Summary
The smallest ratio WCAG AA accepts for text (SC 1.4.3) that is not large: large text is 18 points (24 CSS px) or
more, or 14 points (about 18.66 CSS px) bold or more. No spec holds text to less, since none measures text so large.

#### `AA_NON_TEXT` {#symbol-aa_non_text}
- Type: const
- Source: [source](../../../../tests/e2e/contrast.ts#L22)

##### `AA_NON_TEXT` — Summary
The smallest ratio WCAG AA accepts for a graphic a person needs to see to use a control or understand content, such
as a glyph that is a button's only sign (SC 1.4.11, Non-text Contrast). Never a floor for words.

#### `parseColour` {#symbol-parsecolour}
- Type: function
- Source: [source](../../../../tests/e2e/contrast.ts#L25)
- Returns: [`Rgba`](#symbol-rgba)

##### `parseColour` — Summary
A computed CSS colour: `rgb(…)`, `rgba(…)`, or CSS Color 4 `color(srgb r g b [/ a])` as `getComputedStyle` writes them.

#### `over` {#symbol-over}
- Type: function
- Source: [source](../../../../tests/e2e/contrast.ts#L42)
- Returns: [`Rgba`](#symbol-rgba)
- Parameters: `top`: [`Rgba`](#symbol-rgba); `below`: [`Rgba`](#symbol-rgba)

##### `over` — Summary
One colour laid over an opaque one by its alpha.

#### `backdrop` {#symbol-backdrop}
- Type: function
- Source: [source](../../../../tests/e2e/contrast.ts#L51)
- Returns: [`Rgba`](#symbol-rgba)

##### `backdrop` — Summary
The opaque colour behind an element: its ancestors' backgrounds and its own, outermost first, laid over the
browser's white canvas.

#### `luminance` {#symbol-luminance}
- Type: function
- Source: [source](../../../../tests/e2e/contrast.ts#L56)
- Parameters: `colour`: [`Rgba`](#symbol-rgba)

##### `luminance` — Summary
WCAG 2's relative luminance of an opaque colour.

#### `contrastRatio` {#symbol-contrastratio}
- Type: function
- Source: [source](../../../../tests/e2e/contrast.ts#L65)
- Parameters: `text`: [`Rgba`](#symbol-rgba); `behind`: [`Rgba`](#symbol-rgba)

##### `contrastRatio` — Summary
The contrast ratio of a text colour, laid over its opaque backdrop when translucent, against that backdrop: 1 to 21.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
