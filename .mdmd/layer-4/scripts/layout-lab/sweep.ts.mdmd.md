# `scripts/layout-lab/sweep.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/layout-lab/sweep.ts`
- File Bytes: 6625
- Generated At: 2026-12-08T20:42:25.306Z

## Authored
### Purpose

The configurations a run tries and how they are scored: a grid over the levers' values, sampled by a seed when large, the baseline and each lever alone, the weighted score and the Pareto front.

### Notes

A grid spec names each lever's values (`lever=a,b;lever=none,1..4`); the default grid gained `orderStarts` (0, 4, 8) with the restarts of 2026-10-06, and a configuration with restarts on lays out every start before its routes are drawn once; the whole grid is walked when it is no larger than the limit, else the limit's worth is drawn by mulberry32 from the seed, the baseline first and nothing twice. Each lever alone from the baseline is the report's sensitivity table. The score is the weighted sum of the signals as fractions of the baseline's, the owner's order of 2026-10-06 as the default weights (length first, the membranes' concerns behind); a signal the baseline has none of counts double when it appears. The Pareto front is the rows no other beats on both the length and the crossing spots.
- The weights may name `unevenness`, `steps` and `unlevel`, all absent from the defaults so that the full score says what the shape levers cost in wire, crossings and the membranes' concerns rather than rewarding them; the grid walks `membraneEvenness` and `rowLevelness` at 0, 0.5, 1, 2 and 5, and `membraneSimplicity` at 0, 25, 50, 100 and 200.

The sweep was introduced with the [October 6 lab](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/Summarized/2026-10-06.1.SUMMARIZED.md#turn-10). The simplicity lever and independently weighted step count support the [October 13 shape competition](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-13/2026-10-13.1.record.md#turn-2--recovered-owner-scope-reply); the full routed-wire score remains a separate diagnostic from the page's placement-time price.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The configurations a run tries: a grid over the levers' values, sampled
when it is large, with the baseline and each lever varied alone, so that
the report can say what each lever does by itself as well as what the
best combinations found were. Every run is reproducible from its seed.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `LeverValues` {#symbol-levervalues}
- Type: interface
- Source: [source](../../../../scripts/layout-lab/sweep.ts#L13)

##### `LeverValues` — Summary
A lever and the values a run tries for it.

#### `DEFAULT_GRID` {#symbol-default_grid}
- Type: const
- Source: [source](../../../../scripts/layout-lab/sweep.ts#L19)

##### `DEFAULT_GRID` — Summary
The first grid: the levers at the values the design has stood at and around them.

#### `parseGrid` {#symbol-parsegrid}
- Type: function
- Source: [source](../../../../scripts/layout-lab/sweep.ts#L25)
- Returns: [`LeverValues`](#symbol-levervalues)[]

##### `parseGrid` — Summary
`lever=a,b,c;lever=none,1..4`: lists, `none` for null, `a..b` for every integer between.

#### `configKey` {#symbol-configkey}
- Type: const
- Source: [source](../../../../scripts/layout-lab/sweep.ts#L43)

##### `configKey` — Summary
A configuration's identity: its levers' values in order.

#### `random` {#symbol-random}
- Type: function
- Source: [source](../../../../scripts/layout-lab/sweep.ts#L46)

##### `random` — Summary
A small deterministic generator (mulberry32).

#### `oneAtATime` {#symbol-oneatatime}
- Type: function
- Source: [source](../../../../scripts/layout-lab/sweep.ts#L58)
- Parameters: `baseline`: [`LabConfig`](./evaluate.ts.mdmd.md#symbol-labconfig)

##### `oneAtATime` — Summary
Each lever varied alone from the baseline, in the grid's order.

#### `configurations` {#symbol-configurations}
- Type: function
- Source: [source](../../../../scripts/layout-lab/sweep.ts#L70)
- Returns: [`LabConfig`](./evaluate.ts.mdmd.md#symbol-labconfig)[]
- Parameters: `baseline`: [`LabConfig`](./evaluate.ts.mdmd.md#symbol-labconfig)

##### `configurations` — Summary
The whole grid when it is no larger than `limit`, else `limit` configurations drawn from it by the seed; the baseline is always first.

#### `Weights` {#symbol-weights}
- Type: type
- Source: [source](../../../../scripts/layout-lab/sweep.ts#L101)

##### `Weights` — Summary
Weights on the signals, each a fraction of the baseline's value per unit of weight.

#### `DEFAULT_WEIGHTS` {#symbol-default_weights}
- Type: const
- Source: [source](../../../../scripts/layout-lab/sweep.ts#L104)
- Returns: [`Weights`](#symbol-weights)

##### `DEFAULT_WEIGHTS` — Summary
The owner's order of 2026-10-06: the length first, the membranes' concerns behind it.

#### `parseWeights` {#symbol-parseweights}
- Type: function
- Source: [source](../../../../scripts/layout-lab/sweep.ts#L107)
- Returns: [`Weights`](#symbol-weights)

##### `parseWeights` — Summary
Weights from `name=value,...`; the defaults when nothing is given.

#### `scoreOf` {#symbol-scoreof}
- Type: function
- Source: [source](../../../../scripts/layout-lab/sweep.ts#L120)
- Parameters: `signals`: [`Signals`](./signals.ts.mdmd.md#symbol-signals); `baseline`: [`Signals`](./signals.ts.mdmd.md#symbol-signals); `weights`: [`Weights`](#symbol-weights)

##### `scoreOf` — Summary
A configuration's score: the weighted sum of its signals as fractions of the baseline's; the baseline scores the sum of the weights.

#### `paretoFront` {#symbol-paretofront}
- Type: function
- Source: [source](../../../../scripts/layout-lab/sweep.ts#L130)
- Returns: `T`[]

##### `paretoFront` — Summary
The configurations no other beats on both the length and the crossing spots.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`evaluate.LEVERS`](./evaluate.ts.mdmd.md#symbol-levers)
- [`evaluate.LabConfig`](./evaluate.ts.mdmd.md#symbol-labconfig) (type-only)
- [`Signals`](./signals.ts.mdmd.md#symbol-signals) (type-only)
<!-- LIVE-DOC:END Dependencies -->
