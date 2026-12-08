# `packages/explorer/src/client/palette.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/palette.ts`
- File Bytes: 40682
- Generated At: 2026-12-08T20:42:22.865Z

## Authored
### Purpose
Holds every colour the Explorer draws in one typed table, keyed by what each colour means: the ground and its surfaces, lines, the tones of text, what is selected, a connection's two roles (offers, uses), a file's kinds, has-tests, a file changed in the commit shown, the signals, links, the 3D scene and the World Map in its light and dark forms. The build writes the default palette as the custom properties every stylesheet reads; the page applies a palette by name at startup; the 3D map, the 2D wires, the World Map and the transition read it directly. Pure: no DOM.

### Notes
Made in the [November 16 colour pass](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-16/2026-11-16.1.record.md#turn-1), after the owner asked which colours the app uses and what they mean, and from their words of 2025-12-06: "CSS styles declare colors without relying on a common set of theme colors with specific color semantic _meanings_, even though we actually do have a robust system of meaning based on color!". The [colour pass's inventory](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-16/Probes/colour-pass/inventory.md) maps every value here to where it was drawn before; the table replaced the theme stylesheet's literals, the 3D map's `SPATIAL_NODE_STYLES`, the shader's constants and the hard-coded wire colours of the 2D map and the World Map, with today's picture unchanged. `secondValues` holds the places where today draws one meaning in a second colour a person can tell apart (the offering pin's blue beside the offering wire's, among others); a palette that draws each meaning once deletes it. Every value is opaque; opacity is derived where a colour is drawn (`rgba` here; in a stylesheet `rgba(var(--meaning-rgb), alpha)`, from the channels the build writes beside each colour, so that the browser computes, serialises and animates every colour as the legacy `rgba` it was: `color-mix` was tried first and changed how a colour is serialised and interpolated, which the browser specs' colour reader and an animation's mid-frames showed). The palette's name is a viewer's saved setting (`appearance.palette`), not carried in a shared link; whether a link should carry it is a question put to the owner.

Since [Turns 4 and 5 of the November 16 record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-16/2026-11-16.1.record.md#turn-4) a second palette, `proposed`, stands beside Today: root's measured design, in which blue and green belong to the two roles alone, the kinds move off them, what is selected is neutral and every second value equals its meaning, and each World form draws its doors and wires in its own blue and green (`secondValues.world…Wire…`). The owner chose to see it in the software itself, switchable in place: "the user needs to see what their changes did in the application itself, immediately." `choosePalette` tells the views that drew a colour themselves (`whenPaletteChanges`), so that a choice in Tuning re-colours the page at once with nothing moving. What makes a palette valid is a unit test beside it, which Today fails as a stated fact.

A third palette, `vividKinds` ("Vivid kinds" in Tuning), follows from [Turns 7 to 9 of the same record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-16/2026-11-16.1.record.md#turn-8). It is the owner's lean toward "mild color meaning collision", made valid: implementation and test stay near today's blue and green, and the two roles step lighter, so that every pair passes the validity test with no value adjusted. A test file's kind label is the test kind's green; the 2D has-tests mark stays violet. The same turns asked for the marble, and whether files are drawn as marbles (`marblesDrawn`, set by `chooseMarbles`) lives here beside the palette in force. Switching it tells the same listeners, so the views draw again at once, as for a palette, with nothing moving.

Since 2026-11-19 Today draws three quiet tones of text at the proposed palette's values: `muted` `#939393`, `subtle` `#8a8a8a`, `panelSubtle` `#828a9a`. As drawn before (`#888888`, `#777777`, `#6c7484`) they stood at 4.42, 3.50 and 3.34 to 1 on a card, under the 4.5 WCAG asks of words, and `subtle` and `panelSubtle` failed on every ground. This was a finding of the design system's audit ([Turn 14 of the November 18 record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-14)), and the owner's remark of [Turn 20](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-20), "Dim things are still a bit hard to read." No other colour of Today moved; which palette is the default stays the owner's choice. The same day Proposed and Vivid kinds set `errorWash` and `pathFoundWash` to `signal.error` and `signal.pathFound`, which they had kept at Today's values against their own comment. The light World's pressed tool became its form's blue at 16% over the white board, drawn from its meaning as the dark World's is. The comment now says so rather than claiming every second value equals its meaning. See [the pictures and measures](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/Screenshots/shell-accessibility/README.md).

The palettes today are Graphite vivid (the default), Moonlit ink, Slate structure and Today, which replaced Proposed and Vivid kinds on 2026-11-25, and since [Turn 1 of the December 2 record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-02/2026-12-02.1.record.md#turn-1) two trials for the owner's eye, Aurora night and Rosewood jade, each chosen as a whole as an IDE theme is and each letting the two roles leave blue and green (so each carries its own type badges rather than `PLAIN_TYPE_REF`); the same turn withdrew Moonlit ink's revision of 2026-12-01 and put back its values of 2026-11-25.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Every colour the Explorer draws, keyed by what the colour means (the colour pass of 2026-11-16). A palette is one
table from meanings to colours; the stylesheets read it as custom properties, written at build into the page's first
stylesheet and, for a palette chosen by name, onto the page's root; the 3D map, the 2D wires, the World Map and the
transition's canvas read it here. Nothing else in the client writes a colour: a unit test keeps it so.

Every value is an opaque `#rrggbb`. A colour drawn at an opacity, or mixed toward another, is derived where it is
drawn from the meaning it shows (`rgba` here, and in a stylesheet `rgba(var(--meaning-rgb), alpha)`), never stored as a
second literal.

Pure: no DOM. The mutable things are which palette is in force (`activePalette`) and whether files are drawn as
marbles (`marblesDrawn`), each chosen at startup and again from Tuning.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Colour` {#symbol-colour}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L16)

##### `Colour` — Summary
A colour, `#rrggbb`.

#### `WorldTints` {#symbol-worldtints}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L19)

##### `WorldTints` — Summary
The tints a World Map region may wear, by the names a board's legend gives them.

#### `WorldForm` {#symbol-worldform}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L29)

##### `WorldForm` — Summary
The World Map in one of its two forms, the white board or the dark one.

#### `DoorwayLight` {#symbol-doorwaylight}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L65)

##### `DoorwayLight` — Summary
Lighting tokens for a 2D doorway symbol row under one World Map sky state (daytime sunlight or nighttime moonlight).

#### `Palette` {#symbol-palette}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L75)

##### `Palette` — Summary
One palette: every meaning the Explorer draws in colour.

#### `TODAY` {#symbol-today}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L293)
- Returns: [`Palette`](#symbol-palette)

##### `TODAY` — Summary
The classic Explorer look, upgraded (2026-11-25) to a fully valid OKLab/CVD semantic palette: dark charcoal 2D
grounds, midnight-navy 3D space, blue-chrome selection with WCAG-compliant dark ink, classic blue implementation,
emerald test and test-backed ring, purple document and documented edge, solar gold history changes, coral-amber cue,
and zero `secondValues` drift.

#### `GRAPHITE_VIVID` {#symbol-graphite_vivid}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L355)
- Returns: [`Palette`](#symbol-palette)

##### `GRAPHITE_VIVID` — Summary
The default palette (promoted 2026-11-25, OKLab/CVD & marble verified): neutral graphite grounds in 2D and 3D,
silver skins and quiet chrome, electric-blue implementation, warm meadow-green test and test-backed card ring
(distinct from implementation blue at small 3D dot sizes), amethyst-purple document and documented card edge,
warm burnt-orange directory, lemon-solar-gold history changes, and coral-amber returning-connection cue.

#### `MOONLIT_INK` {#symbol-moonlit_ink}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L397)
- Returns: [`Palette`](#symbol-palette)

##### `MOONLIT_INK` — Summary
Moonlit ink (refined 2026-11-25, OKLab/CVD verified): a deep cool-ink ground in 2D and 3D, crisp silver selection,
azure and soft-mint wires, luminous ice-periwinkle implementation (apart from grey shells and white wires), moonlit
lavender test and test-backed ring, warm ivory document and documented edge, rose assets, amber directories, solar
gold history changes, and a coral cue. A holistic revision of 2026-12-01 (sapphire implementation, meadow-green tests,
amethyst documents) was withdrawn on 2026-12-02 at the owner's word, who preferred this one; these are its values as
they stood before. Known and kept: at the farthest zoom look its lavender ring is much fainter than its ivory edge,
and its ivory edge sits close to its silver selection.

#### `SLATE_STRUCTURE` {#symbol-slate_structure}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L440)
- Returns: [`Palette`](#symbol-palette)

##### `SLATE_STRUCTURE` — Summary
Slate structure (refined 2026-11-25, OKLab/CVD verified): unmistakable cool architectural blue-slate twilight in 2D
paired with strong slate-dusk 3D presence, pewter directories, periwinkle implementation, crisp sky-blue offering
wires, brightened emerald-lime tests, warm apricot documents, solar gold history changes, and coral-amber cue.

#### `AURORA_NIGHT` {#symbol-aurora_night}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L492)
- Returns: [`Palette`](#symbol-palette)

##### `AURORA_NIGHT` — Summary
Aurora night (a trial of 2026-12-02 for the owner's eye, not the default): the whole palette chosen together, as an
IDE theme is, with the connection's two roles let go of blue and green. A plum-indigo night ground with every
neutral tinted toward it; violet offering and mint using wires; aqua implementation spheres; pale-ice tests and
test-backed ring; orchid-pink documents and documented edge; deep-blue assets; copper directories; solar gold
changes; a coral cue; lavender-white words and a lavender-silver selection. Type badges and the light World's doors
follow its own roles. Its first drawing had ice implementation and aqua tests; the two were exchanged the same day,
because ice spheres made its 3D picture Moonlit ink's again and an aqua ring beside a pink edge shouted over the wires.

#### `ROSEWOOD_JADE` {#symbol-rosewood_jade}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L553)
- Returns: [`Palette`](#symbol-palette)

##### `ROSEWOOD_JADE` — Summary
Rosewood jade (a trial of 2026-12-02 for the owner's eye, not the default): the whole palette chosen together, as an
IDE theme is, with the connection's two roles let go of blue and green. A warm rosewood-brown ground with every
neutral warm and slightly rosy, never yellow; fuchsia offering and pale-aqua using wires; jade implementation
spheres; lavender tests and test-backed ring; azure documents and documented edge; cream assets; copper directories;
solar gold changes; a coral cue; warm-white words and a warm-ivory selection. Type badges and the light World's doors
follow its own roles.

#### `PAPER` {#symbol-paper}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L616)
- Returns: [`Palette`](#symbol-palette)

##### `PAPER` — Summary
Paper (a trial of 2026-12-02 for the owner's eye, not the default): the first palette in another key, ink on paper
rather than light on night, after the owner found all six before it "cool/cyber/synthwave". A warm paper page, white
cards lying on it, every word and line in ink; colour as flat marks, as on a printed atlas plate, never as light. The
two roles keep their meanings in print: an azure blue for what offers, a deeper forest green for what uses. Kinds by
what a colour already means: the bulk, implementation, in blue-black ink; tests violet; documents rose-magenta;
assets a photograph's sepia; directories a pencil slate, told by their line rather than a hue; changes a dark gold,
a rust cue, a red-pen error. The shadow is warm ink, and the wash a hover or a nesting depth lays down is ink too.
Its light World is its own paper board; its dark World is Today's with its roles lightened to stand there.

#### `PALETTES` {#symbol-palettes}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L671)

##### `PALETTES` — Summary
The palettes a viewer may choose, by name.

#### `PaletteName` {#symbol-palettename}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L682)

##### `PaletteName` — Summary
A palette's name.

#### `DEFAULT_PALETTE` {#symbol-default_palette}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L685)
- Returns: [`PaletteName`](#symbol-palettename)

##### `DEFAULT_PALETTE` — Summary
The palette drawn when none is chosen.

#### `isPaletteName` {#symbol-ispalettename}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L688)

##### `isPaletteName` — Summary
Whether a saved name is a palette's.

#### `readPaletteName` {#symbol-readpalettename}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L691)

##### `readPaletteName` — Summary
Normalises a saved or linked palette name, accepting `"legacy"` as an alias for `"today"`.

#### `MASK_KEEP` {#symbol-mask_keep}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L695)
- Returns: [`Colour`](#symbol-colour)

##### `MASK_KEEP` — Summary
A cell mask's luminance where the cells stay drawn: not a colour a person sees, and fixed in every palette.

#### `MASK_FADE` {#symbol-mask_fade}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L697)
- Returns: [`Colour`](#symbol-colour)

##### `MASK_FADE` — Summary
A cell mask's luminance where the cells fade, at a field's end.

#### `activePalette` {#symbol-activepalette}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L703)

##### `activePalette` — Summary
The palette in force.

#### `marblesDrawn` {#symbol-marblesdrawn}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L711)

##### `marblesDrawn` — Summary
Whether files are drawn as marbles (the marble trial, 2026-11-17): each file's colour its kind's glass with veins of
what it offers and what it uses (`marbleOf` in views/forceGraphAppearance.ts). Off until the page applies the
viewer's choice as it starts, which is off unless they turned it on (the default again since 2026-11-19; on was the
default on 2026-11-18 and 19).

#### `paletteNamed` {#symbol-palettenamed}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L714)

##### `paletteNamed` — Summary
A palette by name, the default for a name no palette has.

#### `whenPaletteChanges` {#symbol-whenpalettechanges}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L722)
- Parameters: `palette`: [`Palette`](#symbol-palette)

##### `whenPaletteChanges` — Summary
Calls `listener` each time another palette is put in force or the marbles are turned on or off, so that what a script
drew is drawn again as it now should be; returns the unsubscription.

#### `choosePalette` {#symbol-choosepalette}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L728)
- Returns: [`Palette`](#symbol-palette)

##### `choosePalette` — Summary
Puts a palette in force by name, the default for a name no palette has, tells whoever listens if it changed, and returns it.

#### `chooseMarbles` {#symbol-choosemarbles}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L737)

##### `chooseMarbles` — Summary
Turns the marbles on or off, and tells whoever listens to the palette if that changed: the same redraw, nothing moving.

#### `channels` {#symbol-channels}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L744)

##### `channels` — Summary
A colour's channels, 0 to 255.

#### `rgba` {#symbol-rgba}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L751)

##### `rgba` — Summary
A colour at an opacity, as `rgba(r, g, b, alpha)`, the alpha written as given.

#### `groundKey` {#symbol-groundkey}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L761)
- Parameters: `palette`: [`Palette`](#symbol-palette)

##### `groundKey` — Summary
Whether a palette's page is light or dark (Paper, 2026-12-02): read from its colours, never declared and never named,
so that the few things drawn as light on a dark ground (a pin's translucent fill and its glow) are drawn as flat ink
on a light one. Light where the page's relative luminance is over a half, as paper's is and no night's comes near.

#### `unitChannels` {#symbol-unitchannels}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L767)

##### `unitChannels` — Summary
A colour's channels, 0 to 1, for a shader.

#### `mix` {#symbol-mix}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L770)

##### `mix` — Summary
A colour between two, `t` of the way from `a` to `b`, each channel rounded, as `rgb(r,g,b)`.

#### `customProperties` {#symbol-customproperties}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L783)
- Parameters: `palette`: [`Palette`](#symbol-palette)

##### `customProperties` — Summary
A palette as the stylesheets read it: one custom property for each meaning, named by its place in the table
(`ground.cardHover` is `--ground-card-hover`, `world.dark.tints.blue` is `--world-dark-tints-blue`), and beside it
its channels (`--ground-card-hover-rgb: 47, 47, 51`), from which a stylesheet draws the colour at an opacity as
`rgba(var(--ground-card-hover-rgb), 0.5)`: a colour the browser keeps, computes and animates as it always has.

#### `paletteStylesheet` {#symbol-palettestylesheet}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/palette.ts#L797)
- Parameters: `palette`: [`Palette`](#symbol-palette)

##### `paletteStylesheet` — Summary
The stylesheet that sets a palette's custom properties on the page's root: the build writes the default's.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-2/design-system/visual-foundations.mdmd.md`](../../../../../layer-2/design-system/visual-foundations.mdmd.md)
<!-- LIVE-DOC:END Cited By -->
