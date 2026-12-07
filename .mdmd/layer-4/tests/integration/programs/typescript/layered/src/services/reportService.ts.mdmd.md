# `tests/integration/programs/typescript/layered/src/services/reportService.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/typescript/layered/src/services/reportService.ts`
- File Bytes: 288
- Generated At: 2026-12-07T05:04:59.826Z

## Authored
### Purpose
Coordinates the service layer for the `ts-layered` benchmark so the analyzer proves it can follow chained runtime calls through data access and formatting, a requirement reinforced in [2025-11-03 summary](../../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2025/11/Summarized/2025-11-03.SUMMARIZED.md).

### Notes
- Keeps dependencies explicit (`loadWidgetMetrics`, `formatReport`) to highlight transitive edges the oracle compares against analyzer output.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `generateReport` {#symbol-generatereport}
- Type: function
- Source: [source](../../../../../../../../../tests/integration/programs/typescript/layered/src/services/reportService.ts#L5)
- Parameters: `widget`: [`Widget`](../models/widget.ts.mdmd.md#symbol-widget)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`Widget`](../models/widget.ts.mdmd.md#symbol-widget)
- [`dataService.loadWidgetMetrics`](./dataService.ts.mdmd.md#symbol-loadwidgetmetrics)
- [`format.formatReport`](../utils/format.ts.mdmd.md#symbol-formatreport)
<!-- LIVE-DOC:END Dependencies -->
