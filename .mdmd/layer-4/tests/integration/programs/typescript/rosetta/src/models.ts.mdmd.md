# `tests/integration/programs/typescript/rosetta/src/models.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/typescript/rosetta/src/models.ts`
- File Bytes: 923
- Generated At: 2026-12-08T20:42:28.433Z

## Authored
### Purpose
Data models for the TypeScript Rosetta Stone fixture. Defines Record and Report types with factory functions.

### Notes
See [2026-01-14.1.md](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/01/2026-01-14/2026-01-14.1.md) for Rosetta Stone design. This module is imported by both main.ts and processor.ts, testing multi-consumer dependency detection.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Domain models for the Rosetta benchmark fixture.

Defines Record and Report types used throughout the pipeline.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Record` {#symbol-record}
- Type: interface
- Source: [source](../../../../../../../../tests/integration/programs/typescript/rosetta/src/models.ts#L10)
- Extends: [`Entry`](./types.ts.mdmd.md#symbol-entry)

##### `Record` — Summary
A data record to be processed.

#### `Report` {#symbol-report}
- Type: interface
- Source: [source](../../../../../../../../tests/integration/programs/typescript/rosetta/src/models.ts#L16)

##### `Report` — Summary
Summary report produced by the processor.

#### `createRecord` {#symbol-createrecord}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/typescript/rosetta/src/models.ts#L24)
- Returns: [`Record`](#symbol-record)

##### `createRecord` — Summary
Factory for creating records with sensible defaults.

#### `validateConfig` {#symbol-validateconfig}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/typescript/rosetta/src/models.ts#L35)
- Parameters: `config`: [`ProcessorConfig`](./types.ts.mdmd.md#symbol-processorconfig)

##### `validateConfig` — Summary
Validates configuration is within acceptable bounds.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`types.Entry`](./types.ts.mdmd.md#symbol-entry)
- [`types.ProcessorConfig`](./types.ts.mdmd.md#symbol-processorconfig)
- [`types.Status`](./types.ts.mdmd.md#symbol-status)
<!-- LIVE-DOC:END Dependencies -->
