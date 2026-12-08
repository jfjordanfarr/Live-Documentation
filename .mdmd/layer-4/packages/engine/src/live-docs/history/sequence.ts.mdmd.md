# `packages/engine/src/live-docs/history/sequence.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/history/sequence.ts`
- File Bytes: 15094
- Generated At: 2026-12-08T20:42:22.222Z

## Authored
### Purpose
Writing a sequence step by step with a keyframe every 256 steps, and reading a step back: the commit and the change at a step, the shape at a step from the nearest keyframe and at most 255 deltas, and the head the bundle carries.

### Notes
- Written 2026-10-17 for C1 of [the plan](../../../../../../../.mdmd/layer-3/change-over-time.mdmd.md). The builder derives each change, writes it, reads it back through the tables as a reader would, and stops at the first difference from the shape it came from: [the probe](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-16/Probes/change-over-time/README.md)'s replay of all 122 of its snapshots against their indexes is a property of every build here, not a script run once.
- Only the last shape is held while building, so a long history builds in the memory of one snapshot (scenarios 4 and 6).
- Keyframes answer scenario 4 and C4: "a seek is the nearest keyframe plus its deltas, so a jump across the whole history costs what a step costs".

`changeAt` decodes a step's change once per sequence and hands the same object back after (2026-10-18, for the Explorer's C4), since every reader walks the changes again and again and a page scrubbing through a history asks many times a second; a caller reads a change and never changes it.

Since 2026-11-19 ([Turn 35](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-35) and [Turn 37](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-37) of November 18) a moment is a shape and the rows of every file. The builder derives both changes of a step, writes them in one delta, replays both through the tables as a reader would, and stops on any difference from the shape and the rows it was given, and on any disagreement between the replayed rows and the replayed shape: the files, symbol counts, entry marks and wire counts the shape carries must be those the rows make, so the two streams of deltas hold each other at every step. A broken codec that dropped a step's reordering of symbols was seen to stop it. The rows are optional to the builder and the writer, so that a caller that reads no summaries, as the Explorer's tests do, builds a sequence of the shape alone; `momentAt` and `rowsChangeAt` read the rows back, and `seek` reads the shape as before. Rows are shared between moments and never changed in place.

Since 2026-11-20 ([the record of making a run fast](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/history-rebuild-fast/README.md)) a writer and a builder can go on from a sequence written earlier (`SequenceWriter.continuing`, `SequenceBuilder.continuing`): the tables hold its strings under the same ids, its base, steps and keyframes are carried, and its last moment is the one a reader replays, held to the shape and rows of its last change read afresh before anything is added. The steps written after are those of the sequence built whole, byte for byte, since a keyframe and a delta depend on the moment's content and the tables alone; `sequence.test.ts` holds the two to each other on either side of a keyframe, and was seen to fail with the keyframes dropped and with the tables in another order. Since [the independent review](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/history-rebuild-fast/README.md#the-independent-review-and-its-mends) of the same day the builder's constructor takes no writer: the one `SequenceBuilder.continuing` makes, held to the last moment, is handed over inside the module, so that no caller gives a builder a writer it was not held to.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Writing a sequence step by step, and reading a step of one back.

The writer encodes each step's change against the sequence's tables and
repeats the snapshot whole every {@link KEYFRAME_INTERVAL} steps. The
builder derives each change from the next change's shape and the version
control's word, and replays what it wrote: a step whose replay does not give
the shape it was derived from stops the build, so that a sequence on disk
always reproduces every summary it was made from. Only the last shape is
held, never the whole history, so a long history builds in the memory of
one snapshot. A seek starts from the nearest keyframe at or before the step
and applies at most `KEYFRAME_INTERVAL - 1` deltas.

Since format 3 (2026-11-19) a moment is a shape and the rows of every file
(`rows.ts`), written as two streams in one delta, each replayed and held to
what it was derived from, and the two held to each other: the files, the
symbol counts, the entry marks and the wires' counts the shape carries must
be those the rows make, at every step.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `SequenceHead` {#symbol-sequencehead}
- Type: interface
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/sequence.ts#L44)

##### `SequenceHead` — Summary
What a sequence says of itself before its body.

#### `Moment` {#symbol-moment}
- Type: interface
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/sequence.ts#L51)

##### `Moment` — Summary
Everything a sequence knows of one change: its shape, the first rung, and its rows, the second.

#### `SequenceWriter` {#symbol-sequencewriter}
- Type: class
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/sequence.ts#L58)

##### `SequenceWriter` — Summary
Writes a sequence from its base and one change per step.

#### `SequenceBuilder` {#symbol-sequencebuilder}
- Type: class
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/sequence.ts#L158)

##### `SequenceBuilder` — Summary
Builds a sequence from the shapes of the sampled changes, oldest first, and what the version control says between
them, and from their rows when it is given them: given rows at its base, it must be given them at every step.

#### `commitCount` {#symbol-commitcount}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/sequence.ts#L233)
- Parameters: `sequence`: [`HistorySequence`](./format.ts.mdmd.md#symbol-historysequence)

##### `commitCount` — Summary
How many changes a sequence holds, its base included.

#### `commitAt` {#symbol-commitat}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/sequence.ts#L238)
- Returns: [`CommitInfo`](./format.ts.mdmd.md#symbol-commitinfo)
- Parameters: `sequence`: [`HistorySequence`](./format.ts.mdmd.md#symbol-historysequence)

##### `commitAt` — Summary
The change at a step: the base's at step 0.

#### `changeAt` {#symbol-changeat}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/sequence.ts#L253)
- Returns: [`ShapeChange`](./shape.ts.mdmd.md#symbol-shapechange)
- Parameters: `sequence`: [`HistorySequence`](./format.ts.mdmd.md#symbol-historysequence)

##### `changeAt` — Summary
What the step did, by path; step 0, the base, did nothing. The change is
decoded once per sequence and the same object returned after, so a caller
reads it and never changes it.

#### `rowsChangeAt` {#symbol-rowschangeat}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/sequence.ts#L259)
- Returns: [`RowsChange`](./rows.ts.mdmd.md#symbol-rowschange)
- Parameters: `sequence`: [`HistorySequence`](./format.ts.mdmd.md#symbol-historysequence)

##### `rowsChangeAt` — Summary
What the step did to the rows, by path and anchor; decoded once per sequence, as {@link changeAt} is.

#### `seek` {#symbol-seek}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/sequence.ts#L292)
- Returns: [`Shape`](./shape.ts.mdmd.md#symbol-shape)
- Parameters: `sequence`: [`HistorySequence`](./format.ts.mdmd.md#symbol-historysequence)

##### `seek` — Summary
The shape at a step: the nearest keyframe at or before it, or the base, and the deltas after it.

#### `momentAt` {#symbol-momentat}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/sequence.ts#L303)
- Returns: [`Moment`](#symbol-moment)
- Parameters: `sequence`: [`HistorySequence`](./format.ts.mdmd.md#symbol-historysequence)

##### `momentAt` — Summary
The shape and the rows at a step, from the nearest keyframe at or before it, or the base, and the deltas after it.

#### `headOf` {#symbol-headof}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/sequence.ts#L317)
- Returns: [`HistoryHead`](./format.ts.mdmd.md#symbol-historyhead)
- Parameters: `sequence`: [`HistorySequence`](./format.ts.mdmd.md#symbol-historysequence)

##### `headOf` — Summary
What the sequence says of itself without its body.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`codec.Interner`](./codec.ts.mdmd.md#symbol-interner)
- [`codec.Interners`](./codec.ts.mdmd.md#symbol-interners) (type-only)
- [`codec.RowTables`](./codec.ts.mdmd.md#symbol-rowtables) (type-only)
- [`codec.decodeChange`](./codec.ts.mdmd.md#symbol-decodechange)
- [`codec.decodeRows`](./codec.ts.mdmd.md#symbol-decoderows)
- [`codec.decodeRowsChange`](./codec.ts.mdmd.md#symbol-decoderowschange)
- [`codec.decodeShape`](./codec.ts.mdmd.md#symbol-decodeshape)
- [`codec.encodeChange`](./codec.ts.mdmd.md#symbol-encodechange)
- [`codec.encodeRows`](./codec.ts.mdmd.md#symbol-encoderows)
- [`codec.encodeRowsChange`](./codec.ts.mdmd.md#symbol-encoderowschange)
- [`codec.encodeShape`](./codec.ts.mdmd.md#symbol-encodeshape)
- [`codec.newInterners`](./codec.ts.mdmd.md#symbol-newinterners)
- [`derive.deriveChange`](./derive.ts.mdmd.md#symbol-derivechange)
- [`format.CommitInfo`](./format.ts.mdmd.md#symbol-commitinfo) (type-only)
- [`format.HISTORY_FORMAT`](./format.ts.mdmd.md#symbol-history_format)
- [`format.HistoryHead`](./format.ts.mdmd.md#symbol-historyhead) (type-only)
- [`format.HistoryLens`](./format.ts.mdmd.md#symbol-historylens) (type-only)
- [`format.HistorySequence`](./format.ts.mdmd.md#symbol-historysequence) (type-only)
- [`format.HistorySource`](./format.ts.mdmd.md#symbol-historysource) (type-only)
- [`format.HistoryStep`](./format.ts.mdmd.md#symbol-historystep) (type-only)
- [`format.HistoryWindow`](./format.ts.mdmd.md#symbol-historywindow) (type-only)
- [`format.KEYFRAME_INTERVAL`](./format.ts.mdmd.md#symbol-keyframe_interval)
- [`format.Keyframe`](./format.ts.mdmd.md#symbol-keyframe) (type-only)
- [`format.SnapshotTuples`](./format.ts.mdmd.md#symbol-snapshottuples) (type-only)
- [`rows.FileRows`](./rows.ts.mdmd.md#symbol-filerows) (type-only)
- [`Rows`](./rows.ts.mdmd.md#symbol-rows) (type-only)
- [`rows.RowsChange`](./rows.ts.mdmd.md#symbol-rowschange) (type-only)
- [`rows.applyRowsChange`](./rows.ts.mdmd.md#symbol-applyrowschange)
- [`rows.deriveRowsChange`](./rows.ts.mdmd.md#symbol-deriverowschange)
- [`rows.emptyRowsChange`](./rows.ts.mdmd.md#symbol-emptyrowschange)
- [`rows.rowsAgainstShape`](./rows.ts.mdmd.md#symbol-rowsagainstshape)
- [`rows.rowsDifferences`](./rows.ts.mdmd.md#symbol-rowsdifferences)
- [`Shape`](./shape.ts.mdmd.md#symbol-shape) (type-only)
- [`shape.ShapeChange`](./shape.ts.mdmd.md#symbol-shapechange) (type-only)
- [`shape.applyChange`](./shape.ts.mdmd.md#symbol-applychange)
- [`shape.shapeDifferences`](./shape.ts.mdmd.md#symbol-shapedifferences)
- [`versionControl.VersionChanges`](./versionControl.ts.mdmd.md#symbol-versionchanges) (type-only)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/change-over-time.mdmd.md`](../../../../../../layer-3/change-over-time.mdmd.md)
<!-- LIVE-DOC:END Cited By -->
