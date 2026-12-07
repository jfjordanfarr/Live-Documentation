# `tests/integration/programs/typescript/layered/src/services/dataService.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/typescript/layered/src/services/dataService.ts`
- File Bytes: 274
- Generated At: 2026-12-07T05:04:59.824Z

## Authored
### Purpose
Provides the intermediate service layer for the `ts-layered` benchmark so dependency analysis must traverse repository classes before returning metrics, aligning with the TypeScript remediation captured in [2025-11-03 summary](../../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2025/11/Summarized/2025-11-03.SUMMARIZED.md).

### Notes
- Instantiates `StorageClient` at module scope to highlight runtime evaluation and ensure static analyzers respect constructor side effects.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `loadWidgetMetrics` {#symbol-loadwidgetmetrics}
- Type: function
- Source: [source](../../../../../../../../../tests/integration/programs/typescript/layered/src/services/dataService.ts#L5)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`storage.MetricRecord`](../repositories/storage.ts.mdmd.md#symbol-metricrecord)
- [`storage.StorageClient`](../repositories/storage.ts.mdmd.md#symbol-storageclient)
<!-- LIVE-DOC:END Dependencies -->
