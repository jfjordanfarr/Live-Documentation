# `packages/explorer/src/client/views/forceGraphBackingMarks.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/forceGraphBackingMarks.ts`
- Generated At: 2026-11-27T18:59:53.373Z

## Authored
### Purpose
Decides which marks of its backing a sphere of the 3D Local Map wears, the 3D twins of a 2D card's two marks: the documentation's rim on the sphere's silhouette, the twin of a documented card's own edge, and the tests' ring outside the sphere, the twin of the ring outside a test-backed card; under Backing Marks' Rings, one ring for each kind, the tests' inside. It reads what backs a file by the 2D cards' own rule from the same two maps (`backingFacts`), says what the picture draws of it (`sphereBacking`: nothing at a moment of the history, no ring of backing with Group Wrappers Off, the history's rim winning the edge), how wide a mark's line is on a sphere of a given size on screen and below which size none is drawn (`backingLine`, `BACKING_LEAST_RADIUS`), and what the 3D key names (`legendBacking`). Pure, so that each rule has a unit test; the batches draw what it decides.

### Notes
- Written 2026-11-27 as a trial for the owner's eye, after they asked for "something visually understandable as 'the 3D version of what happened to that node in 2D'", so long as a press on a marked node never brings a switched-off kind on screen ([Turn 8 of the day's record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/2026-11-27.1.record.md#turn-8); [the pictures](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Screenshots/backing-marks-3d/README.md)).
- With Group Wrappers Off a ring already means "more is connected than the picture shows" (2026-11-02), so a ring of backing there would be two meanings in one shape, the confusion the owner remembered of that ring. The trial draws the documented rim alone there, under either choice, and leaves the tests' ring to the owner.
- The least radius, 5 px, and the line's quarter of the radius below 8 px keep the kind's colour the larger part of a small sphere; the numbers are the builder's, judged on the pictures, and are open to the owner's eye.

## Generated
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
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBackingMarks.ts#L59)
- Returns: [`SphereBacking`](#symbol-spherebacking-interface)
- Parameters: `scene`: [`BackingScene`](#symbol-backingscene)

##### `sphereBacking (function)` — Summary
The marks a sphere wears, given what backs it, the picture, and whether the history's change rim (in `history.changed`)
is drawn on it at today's step: that rim then wins the sphere's edge, and a ring may stay.

#### `BACKING_LEAST_RADIUS` {#symbol-backing_least_radius}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBackingMarks.ts#L72)

##### `BACKING_LEAST_RADIUS` — Summary
The least on-screen radius, in CSS pixels, of a sphere that carries its marks: 5 px, a sphere 10 px across. Under it a
line of a pixel round the sphere, or a ring a pixel off it, is more mark than sphere: the kind's colour, which is the
sphere's first fact, would be the lesser part of a dot of a few pixels, and the two would read as one smear.

#### `backingLine` {#symbol-backingline}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBackingMarks.ts#L79)

##### `backingLine` — Summary
The width in CSS pixels of a mark's line on a sphere of this on-screen radius, or 0 where none is drawn: 2 px, as a 2D
card's marks are at reading size, on a sphere 8 px in radius or more; a quarter of the radius below that, so that the
rim never takes more of a small sphere than its kind's colour does; never under 1 px while drawn.

#### `backingGap` {#symbol-backinggap}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBackingMarks.ts#L85)

##### `backingGap` — Summary
The room between a sphere's silhouette and its first ring, and between two rings, for a line of this width.

#### `legendBacking` {#symbol-legendbacking}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBackingMarks.ts#L88)

##### `legendBacking` — Summary
What the key says of the picture's backing: whether a sphere wears the tests' ring, and how the documented are marked, if any is.

#### `backingRingCode` {#symbol-backingringcode}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphBackingMarks.ts#L96)

##### `backingRingCode` — Summary
A ring's code as its batch's shader reads it: the tests' ring alone 1, the documentation's alone 2, the two together 3.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`types.BackingMarks`](../types.ts.mdmd.md#symbol-backingmarks) (type-only)
- [`types.DocCoverageMap`](../types.ts.mdmd.md#symbol-doccoveragemap) (type-only)
- [`types.TestCoverageMap`](../types.ts.mdmd.md#symbol-testcoveragemap) (type-only)
<!-- LIVE-DOC:END Dependencies -->
