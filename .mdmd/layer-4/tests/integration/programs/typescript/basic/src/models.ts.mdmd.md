# `tests/integration/programs/typescript/basic/src/models.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/typescript/basic/src/models.ts`
- File Bytes: 196
- Generated At: 2026-12-07T05:04:59.810Z

## Authored
### Purpose
Produces runtime widget instances that feed the `ts-basic` benchmark’s import graph, anchoring the oracle-aligned updates recorded in [2025-11-03 summary](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2025/11/Summarized/2025-11-03.SUMMARIZED.md).

### Notes
- Couples runtime creation with enum imports so regressions that demote these edges to “type-only” status are immediately caught by AST accuracy reports.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `createWidget` {#symbol-createwidget}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/typescript/basic/src/models.ts#L3)
- Returns: [`Widget`](./types.ts.mdmd.md#symbol-widget)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`types.Widget`](./types.ts.mdmd.md#symbol-widget)
- [`types.WidgetState`](./types.ts.mdmd.md#symbol-widgetstate)
<!-- LIVE-DOC:END Dependencies -->
