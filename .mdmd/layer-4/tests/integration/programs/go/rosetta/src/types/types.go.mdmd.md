# `tests/integration/programs/go/rosetta/src/types/types.go`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/go/rosetta/src/types/types.go`
- File Bytes: 1104
- Generated At: 2026-12-08T20:42:28.149Z

## Authored
### Purpose
Foundational type definitions for the Go Rosetta Stone benchmark, establishing the Record struct and ProcessResult type.

### Notes
- Leaf node in the dependency graph (no imports from other Rosetta packages).
- Types consumed by models, helpers, and processor packages to form the complete dependency chain.
- Created 2026-01-15; see [2026-01-15.1.md](../../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/01/2026-01-15/2026-01-15.1.md) for context.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Package types provides shared type definitions for the Rosetta benchmark fixture.

This package defines base types that other packages depend on,
testing how adapters resolve package imports.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Status (type)` {#symbol-status-type}
- Type: type
- Source: [source](../../../../../../../../../tests/integration/programs/go/rosetta/src/types/types.go#L8)

##### `Status (type)` — Summary
Status represents the state of a record in the pipeline.

#### `StatusPending` {#symbol-statuspending}
- Type: constant
- Source: [source](../../../../../../../../../tests/integration/programs/go/rosetta/src/types/types.go#L12)

##### `StatusPending` — Summary
StatusPending indicates a record awaiting processing.

#### `StatusActive` {#symbol-statusactive}
- Type: constant
- Source: [source](../../../../../../../../../tests/integration/programs/go/rosetta/src/types/types.go#L14)

##### `StatusActive` — Summary
StatusActive indicates a record being processed.

#### `StatusComplete` {#symbol-statuscomplete}
- Type: constant
- Source: [source](../../../../../../../../../tests/integration/programs/go/rosetta/src/types/types.go#L16)

##### `StatusComplete` — Summary
StatusComplete indicates a processed record.

#### `Entry` {#symbol-entry}
- Type: struct
- Source: [source](../../../../../../../../../tests/integration/programs/go/rosetta/src/types/types.go#L20)

##### `Entry` — Summary
Entry represents a timestamped item in the data pipeline.

#### `ID` {#symbol-id}
- Type: field
- Source: [source](../../../../../../../../../tests/integration/programs/go/rosetta/src/types/types.go#L21)

#### `Timestamp` {#symbol-timestamp}
- Type: field
- Source: [source](../../../../../../../../../tests/integration/programs/go/rosetta/src/types/types.go#L22)

#### `Status (field)` {#symbol-status-field}
- Type: field
- Source: [source](../../../../../../../../../tests/integration/programs/go/rosetta/src/types/types.go#L23)

#### `ProcessorConfig` {#symbol-processorconfig}
- Type: struct
- Source: [source](../../../../../../../../../tests/integration/programs/go/rosetta/src/types/types.go#L27)

##### `ProcessorConfig` — Summary
ProcessorConfig holds configuration for processing operations.

#### `BatchSize` {#symbol-batchsize}
- Type: field
- Source: [source](../../../../../../../../../tests/integration/programs/go/rosetta/src/types/types.go#L28)

#### `Timeout` {#symbol-timeout}
- Type: field
- Source: [source](../../../../../../../../../tests/integration/programs/go/rosetta/src/types/types.go#L29)

#### `Strict` {#symbol-strict}
- Type: field
- Source: [source](../../../../../../../../../tests/integration/programs/go/rosetta/src/types/types.go#L30)

#### `NewProcessorConfig` {#symbol-newprocessorconfig}
- Type: function
- Source: [source](../../../../../../../../../tests/integration/programs/go/rosetta/src/types/types.go#L34)
- Returns: [`ProcessorConfig`](#symbol-processorconfig)

##### `NewProcessorConfig` — Summary
NewProcessorConfig creates a ProcessorConfig with the given parameters.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
