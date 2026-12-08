# `tests/integration/programs/c/rosetta/src/types.h`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/c/rosetta/src/types.h`
- File Bytes: 740
- Generated At: 2026-12-08T20:42:27.737Z

## Authored
### Purpose
Type definitions header for the C Rosetta Stone fixture.

### Notes
See [2026-01-14.1.md](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/01/2026-01-14/2026-01-14.1.md). Contains struct typedefs included by other modules.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Shared type definitions for the Rosetta benchmark fixture.

This file defines base types that other modules depend on,
testing how adapters resolve header includes.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ROSETTA_TYPES_H` {#symbol-rosetta_types_h}
- Type: const
- Source: [source](../../../../../../../../tests/integration/programs/c/rosetta/src/types.h#L10)

#### `Status` {#symbol-status}
- Type: enum
- Source: [source](../../../../../../../../tests/integration/programs/c/rosetta/src/types.h#L22)

##### `Status` — Summary
Status enumeration for records.

#### `Entry` {#symbol-entry}
- Type: struct
- Source: [source](../../../../../../../../tests/integration/programs/c/rosetta/src/types.h#L31)

##### `Entry` — Summary
A timestamped entry in the data pipeline.

#### `ProcessorConfig` {#symbol-processorconfig}
- Type: struct
- Source: [source](../../../../../../../../tests/integration/programs/c/rosetta/src/types.h#L40)

##### `ProcessorConfig` — Summary
Configuration for processing operations.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `stdbool.h`
- `stdint.h`
<!-- LIVE-DOC:END Dependencies -->
