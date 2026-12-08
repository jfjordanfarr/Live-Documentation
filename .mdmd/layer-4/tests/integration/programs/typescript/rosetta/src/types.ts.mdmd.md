# `tests/integration/programs/typescript/rosetta/src/types.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/typescript/rosetta/src/types.ts`
- File Bytes: 591
- Generated At: 2026-12-08T20:42:28.444Z

## Authored
### Purpose
Type definitions for the TypeScript Rosetta Stone fixture. Contains ProcessorConfig and Status types.

### Notes
See [2026-01-14.1.md](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/01/2026-01-14/2026-01-14.1.md). This module is consumed via `import type` in processor.ts, testing type-only import edge detection.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Shared type definitions for the Rosetta benchmark fixture.

This file defines base types that other modules depend on,
testing how adapters resolve type-only imports.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Status` {#symbol-status}
- Type: enum
- Source: [source](../../../../../../../../tests/integration/programs/typescript/rosetta/src/types.ts#L9)

##### `Status` — Summary
Status enumeration for records.

#### `Entry` {#symbol-entry}
- Type: interface
- Source: [source](../../../../../../../../tests/integration/programs/typescript/rosetta/src/types.ts#L16)

##### `Entry` — Summary
A timestamped entry in the data pipeline.

#### `ProcessorConfig` {#symbol-processorconfig}
- Type: interface
- Source: [source](../../../../../../../../tests/integration/programs/typescript/rosetta/src/types.ts#L23)

##### `ProcessorConfig` — Summary
Configuration for processing operations.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
