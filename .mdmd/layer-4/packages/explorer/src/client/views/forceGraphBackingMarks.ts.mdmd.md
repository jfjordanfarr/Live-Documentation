# `packages/explorer/src/client/views/forceGraphBackingMarks.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/forceGraphBackingMarks.ts`
- File Bytes: 6667
- Generated At: 2026-12-08T20:42:23.237Z

## Authored
### Purpose
Decides which marks of its backing a sphere of the 3D Local Map wears, the 3D twins of a 2D card's two marks: the documentation's rim on the sphere's silhouette, the twin of a documented card's own edge, and the tests' ring outside the sphere, the twin of the ring outside a test-backed card; under Backing Marks' Rings, one ring for each kind, the tests' inside. It reads what backs a file by the 2D cards' own rule from the same two maps (`backingFacts`), says what the picture draws of it (`sphereBacking`: nothing at a moment of the history, no ring of backing with Group Wrappers Off, the history's rim winning the edge), how wide a mark's line is on a sphere of a given size on screen and below which size none is drawn (`backingLine`, `BACKING_LEAST_RADIUS`), and what the 3D key names (`legendBacking`). Pure, so that each rule has a unit test; the batches draw what it decides.

### Notes
- Written 2026-11-27 as a trial for the owner's eye, after they asked for "something visually understandable as 'the 3D version of what happened to that node in 2D'", so long as a press on a marked node never brings a switched-off kind on screen ([Turn 8 of the day's record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/2026-11-27.1.record.md#turn-8); [the pictures](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Screenshots/backing-marks-3d/README.md)).
- With Group Wrappers Off a ring already means "more is connected than the picture shows" (2026-11-02), so a ring of backing there would be two meanings in one shape, the confusion the owner remembered of that ring. The trial draws the documented rim alone there, under either choice, and leaves the tests' ring to the owner.
- A mark never outweighs what it marks (the root's review the same evening): the line is a sixth of the sphere's radius on screen, from 1 px to 2 px, so that the rim keeps to at most 31% of the disc, and the marks come in linearly between 5 and 6.5 px of radius (`backingStrength`) rather than popping in. The first build drew a quarter of the radius from 8 px and cut at 5 px, which gave the rim 44% of a 6 px sphere; [the matched pictures](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Screenshots/backing-marks-3d/README.md#a-mark-never-outweighs-what-it-marks-as-built-and-proportional) show the two side by side. The ring's gap and glow are counted in lines here (`BACKING_GAP_LINES`, `BACKING_GLOW_LINES`) and written into the rings' shader from these constants, so the shader and the change of perspective's tokens hold one rule.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Which marks of its backing a sphere of the 3D Local Map wears (a trial, 2026-11-27): the 3D twins of a 2D card's two
marks, each standing where the card's mark stands. A documented card's own edge is in 3D the sphere's own edge, a rim
on its silhouette in `hasDocs.mark`; a test-backed card's ring outside the card is in 3D a ring outside the sphere,
turned to the viewer, in `hasTests.mark`. Under Backing Marks' Rings a sphere wears one ring for each kind of backing,
the tests' inside and the documentation's outside, and no rim. The owner asked for marks that are "the 3D version of
what happened to that node in 2D", drawn "even when the docs/tests node types are not selected to be rendered", so
that a person keeps their bearings across the switch of perspective.

The facts are the 2D cards' facts, read from the same two maps (`buildTestCoverageMap`, `buildDocCoverageMap`): a test
file is never test-backed, and a document is never documented, as on a card. A mark is a fact and never a door: it
is drawn by its own batch, which takes no pointer, so a marked sphere answers a press as it would unmarked.

Pure, so that a unit test can read each rule.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Backing` {#symbol-backing}
- Type: type
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBackingMarks.ts#L20)

##### `Backing` — Summary
A kind of backing: the tests that use a file, or the hand-authored documentation that cites it or that it cites.

#### `SphereBacking (interface)` {#symbol-spherebacking-interface}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBackingMarks.ts#L23)

##### `SphereBacking (interface)` — Summary
What a sphere wears for its backing: a rim on its silhouette in the documentation's colour, and its rings, innermost first.

#### `NO_BACKING` {#symbol-no_backing}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBackingMarks.ts#L29)
- Returns: [`SphereBacking`](#symbol-spherebacking-interface)

##### `NO_BACKING` — Summary
No mark at all.

#### `backingFacts` {#symbol-backingfacts}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBackingMarks.ts#L32)
- Parameters: `tests`: [`TestCoverageMap`](../types.ts.mdmd.md#symbol-testcoveragemap); `docs`: [`DocCoverageMap`](../types.ts.mdmd.md#symbol-doccoveragemap)

##### `backingFacts` — Summary
What backs a file, by the 2D cards' rule: tests that use it unless it is a test, documentation unless it is a document.

#### `BackingScene` {#symbol-backingscene}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBackingMarks.ts#L41)

##### `BackingScene` — Summary
What the picture is showing, which decides whether a fact is drawn and in what shape.

#### `sphereBacking (function)` {#symbol-spherebacking-function}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBackingMarks.ts#L56)
- Returns: [`SphereBacking`](#symbol-spherebacking-interface)
- Parameters: `scene`: [`BackingScene`](#symbol-backingscene)

##### `sphereBacking (function)` — Summary
The marks a sphere wears, given what backs it, the picture, and whether the history's change rim (in `history.changed`)
is drawn on it at today's step: that rim then wins the sphere's edge, and a ring may stay.

#### `BACKING_LEAST_RADIUS` {#symbol-backing_least_radius}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBackingMarks.ts#L72)

##### `BACKING_LEAST_RADIUS` — Summary
The on-screen radius, in CSS pixels, under which a sphere wears no mark: 5 px, a sphere 10 px across.

#### `BACKING_FULL_RADIUS` {#symbol-backing_full_radius}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBackingMarks.ts#L75)

##### `BACKING_FULL_RADIUS` — Summary
The on-screen radius from which a sphere's marks stand at full strength; between the two they come in linearly.

#### `backingLine` {#symbol-backingline}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBackingMarks.ts#L83)

##### `backingLine` — Summary
The width in CSS pixels of a mark's line on a sphere of this on-screen radius, or 0 where none is drawn: 2 px, as a 2D
card's marks are at reading size, on a sphere 12 px in radius or more; a sixth of the radius below that, never under
1 px. A sixth keeps the rim under a third of the disc (1 - (5/6)^2, 31%) at every size where it stands at full
strength, so the kind's colour, the sphere's first fact, stays the larger part of it.

#### `backingStrength` {#symbol-backingstrength}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBackingMarks.ts#L93)

##### `backingStrength` — Summary
How strongly a sphere of this on-screen radius wears its marks, 0 to 1: none under {@link BACKING_LEAST_RADIUS}, full
from {@link BACKING_FULL_RADIUS}, linearly between, so that the marks come in as the camera nears rather than pop in.
The rim, the rings and the change of perspective's tokens all take it.

#### `BACKING_GAP_LINES` {#symbol-backing_gap_lines}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBackingMarks.ts#L99)

##### `BACKING_GAP_LINES` — Summary
The room between a sphere's silhouette and its first ring, and between two rings, in lines.

#### `BACKING_GLOW_LINES` {#symbol-backing_glow_lines}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBackingMarks.ts#L102)

##### `BACKING_GLOW_LINES` — Summary
How far a ring's soft glow reaches past its outer line, in lines: 4 px at full size, 2 px on a small sphere.

#### `backingGap` {#symbol-backinggap}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBackingMarks.ts#L105)

##### `backingGap` — Summary
The room between a sphere's silhouette and its first ring, and between two rings, for a line of this width.

#### `legendBacking` {#symbol-legendbacking}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBackingMarks.ts#L108)

##### `legendBacking` — Summary
What the key says of the picture's backing: whether a sphere wears the tests' ring, and whether any wears the documented rim.

#### `backingRingCode` {#symbol-backingringcode}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBackingMarks.ts#L116)

##### `backingRingCode` — Summary
A ring's code as its batch's shader reads it: the tests' ring is 1, none is 0.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`types.DocCoverageMap`](../types.ts.mdmd.md#symbol-doccoveragemap) (type-only)
- [`types.TestCoverageMap`](../types.ts.mdmd.md#symbol-testcoveragemap) (type-only)
<!-- LIVE-DOC:END Dependencies -->
