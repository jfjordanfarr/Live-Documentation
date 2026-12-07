# `tests/integration/programs/typescript/layered/src/index.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/typescript/layered/src/index.ts`
- File Bytes: 243
- Generated At: 2026-12-07T05:04:59.818Z

## Authored
### Purpose
Serves as the orchestration entrypoint for the `ts-layered` benchmark, exercising multi-hop runtime imports validated by the TypeScript oracle work in [2025-11-03 summary](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2025/11/Summarized/2025-11-03.SUMMARIZED.md).

### Notes
- Forces analyzer traces through services, repositories, and utils so transitive runtime edges surface in AST accuracy reports.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `run` {#symbol-run}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/typescript/layered/src/index.ts#L4)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`Widget`](./models/widget.ts.mdmd.md#symbol-widget)
- [`reportService.generateReport`](./services/reportService.ts.mdmd.md#symbol-generatereport)
<!-- LIVE-DOC:END Dependencies -->
