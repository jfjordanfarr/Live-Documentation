# `packages/explorer/src/client/views/forceGraphNodeScale.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/forceGraphNodeScale.ts`
- File Bytes: 7652
- Generated At: 2026-12-08T22:05:37.211Z

## Authored
### Purpose
Pure median-normalized 3D Local Map node sizing curves blending public symbol surface and on-disk `fileBytes`, with `envelope` as the bounded default so compact high-surface interfaces and multi-MB unsupported binaries both read at honest mass.

### Notes
Added on 2026-12-07 ([node-sizing probe](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-07/Probes/node-sizing/README.md)) after sweeping real binary-heavy public repositories; scans without `fileBytes` degrade cleanly to `(1 + symbols)^symbolScale`.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Pure 3D Local Map node sizing curves blending public symbol surface and on-disk file byte size.

Directories and hand-authored `related-doc` nodes remain at their constant four-unit volume marker
(`4`, radius `4 * cbrt(4) ≈ 6.35` at default `nodeSize = 4`), independent of file sizes and symbol scaling.

File nodes normalize both public symbol count and byte size against corpus-level positive medians
({@link nodeScaleReferenceOf}) so sizing stays scale-free across codebases and stable as the viewer pins,
hops, or filters. When a scan carries no `fileBytes` (legacy docs or historical snapshots), every curve
degrades cleanly to the baseline public-surface volume `(1 + symbols)^symbolScale`.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `NON_FILE_NODE_VALUE` {#symbol-non_file_node_value}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphNodeScale.ts#L20)

##### `NON_FILE_NODE_VALUE` — Summary
Directory hubs and hand-authored documents keep this constant volume in baseline units.

#### `ScaleMeasurableNode` {#symbol-scalemeasurablenode}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphNodeScale.ts#L23)

##### `ScaleMeasurableNode` — Summary
Minimum information needed to size a node or compute corpus medians.

#### `NodeScaleReference` {#symbol-nodescalereference}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphNodeScale.ts#L33)

##### `NodeScaleReference` — Summary
Corpus-level medians computed once over all real file nodes of a scan.

#### `NodeScaleCurve` {#symbol-nodescalecurve}
- Type: type
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphNodeScale.ts#L48)

##### `NodeScaleCurve` — Summary
Sizing strategies evaluated for the 3D Local Map (2026-12-07):
- `"surface"`: baseline `(1 + symbols)^symbolScale` (ignores `fileBytes`).
- `"bytes"`: pure median-normalized log byte size (`1 + 0.62 * log2(1 + bytes / medianBytes)`).
- `"weighted"`: 50/50 weighted average of median-normalized log surface and log bytes.
- `"envelope"`: smooth L3 envelope `cbrt(z_s^3 + z_b^3)` with sublinear power tail and soft `tanh` ceiling so
  both compact high-surface interfaces and multi-MB unsupported binaries read truthfully without swallowing the scene.

#### `DEFAULT_NODE_SCALE_CURVE` {#symbol-default_node_scale_curve}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphNodeScale.ts#L51)
- Returns: [`NodeScaleCurve`](#symbol-nodescalecurve)

##### `DEFAULT_NODE_SCALE_CURVE` — Summary
Default 3D node sizing curve.

#### `safeFileBytes` {#symbol-safefilebytes}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphNodeScale.ts#L68)

##### `safeFileBytes` — Summary
Validated non-negative finite byte size for a node, or `undefined` when absent or malformed.

#### `nodeScaleReferenceOf` {#symbol-nodescalereferenceof}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphNodeScale.ts#L87)
- Returns: [`NodeScaleReference`](#symbol-nodescalereference)

##### `nodeScaleReferenceOf` — Summary
Computes deterministic corpus-level positive medians from all file nodes in a graph.

Uses strictly positive counts for both medians so repositories where more than half of files are assets or
unsupported binaries (0 public symbols) never collapse `medianSymbols` to zero. Directory hubs, related
documents, and directory shells are excluded.

#### `nodeRadiusMultiplier` {#symbol-noderadiusmultiplier}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphNodeScale.ts#L106)
- Parameters: `node`: [`ScaleMeasurableNode`](#symbol-scalemeasurablenode); `reference`: [`NodeScaleReference`](#symbol-nodescalereference); `curve`: [`NodeScaleCurve`](#symbol-nodescalecurve)

##### `nodeRadiusMultiplier` — Summary
Radius multiplier relative to `tuning.nodeSize` at `symbolScale = 1` (always finite and `>= 1`).

#### `nodeScaleValue` {#symbol-nodescalevalue}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphNodeScale.ts#L152)
- Parameters: `node`: [`ScaleMeasurableNode`](#symbol-scalemeasurablenode); `reference`: [`NodeScaleReference`](#symbol-nodescalereference); `curve`: [`NodeScaleCurve`](#symbol-nodescalecurve)

##### `nodeScaleValue` — Summary
Sphere volume in baseline units for a node under the selected curve and `tuning.symbolScale`.

Directories and `related-doc` nodes always return {@link NON_FILE_NODE_VALUE} (`4`). When `symbolScale` is `0`,
every file returns `1` (uniform `nodeSize` radius). When `reference` carries no `medianBytes`, degrades cleanly
to `(1 + symbols)^symbolScale`.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`graph-helpers.isDocumentArchetypeLike`](../graph-helpers.ts.mdmd.md#symbol-isdocumentarchetypelike)
- [`types.ForceGraphTuning`](../types.ts.mdmd.md#symbol-forcegraphtuning) (type-only)
<!-- LIVE-DOC:END Dependencies -->
