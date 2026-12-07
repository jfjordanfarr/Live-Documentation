# `tests/integration/programs/java/rosetta/src/com/rosetta/processor/Processor.java`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/java/rosetta/src/com/rosetta/processor/Processor.java`
- File Bytes: 2229
- Generated At: 2026-12-07T05:04:59.460Z

## Authored
### Purpose
Core processing logic for the Java Rosetta Stone fixture. Tests import and static usage patterns.

### Notes
See [2026-01-14.1.md](../../../../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/01/2026-01-14/2026-01-14.1.md). Exercises both direct imports and type-only references.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Processor` {#symbol-processor}
- Type: class
- Source: [source](../../../../../../../../../../../tests/integration/programs/java/rosetta/src/com/rosetta/processor/Processor.java#L20)

##### `Processor` — Summary
Core processing logic for the Rosetta benchmark fixture.

##### `Processor` — Remarks
This module exercises multiple import patterns:
- Wildcard import: `import com.rosetta.models.*`
- Selective imports from helpers
- Type imports from types package

#### `run` {#symbol-run}
- Type: method
- Source: [source](../../../../../../../../../../../tests/integration/programs/java/rosetta/src/com/rosetta/processor/Processor.java#L38)
- Returns: [`Report`](../models/Report.java.mdmd.md#symbol-report-class)
- Parameters: `records`: `List`; `config`: [`ProcessorConfig`](../types/ProcessorConfig.java.mdmd.md#symbol-processorconfig-class)

##### `run` — Summary
Processes a batch of records and generates a report.

##### `run` — Remarks
Uses wildcard import (models.*) to access Record and Report types,
demonstrating how adapters should handle wildcard imports.

##### `run` — Parameters
- `records`: Records to process
- `config`: Processing configuration (optional, uses default if null)

##### `run` — Returns
Summary report of processed records

##### `run` — Exceptions
- `IllegalArgumentException`: if configuration is invalid

#### `summarize` {#symbol-summarize}
- Type: method
- Source: [source](../../../../../../../../../../../tests/integration/programs/java/rosetta/src/com/rosetta/processor/Processor.java#L63)
- Parameters: `report`: [`Report`](../models/Report.java.mdmd.md#symbol-report-class)

##### `summarize` — Summary
Creates a formatted summary string from a report.

##### `summarize` — Parameters
- `report`: Report to summarize

##### `summarize` — Returns
Human-readable summary
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`Helpers`](../helpers/Helpers.java.mdmd.md#symbol-helpers)
- [`ModelFactory`](../models/ModelFactory.java.mdmd.md#symbol-modelfactory)
- [`Record`](../models/Record.java.mdmd.md#symbol-record-class)
- [`Report`](../models/Report.java.mdmd.md#symbol-report-class)
- [`ProcessorConfig`](../types/ProcessorConfig.java.mdmd.md#symbol-processorconfig-class)
<!-- LIVE-DOC:END Dependencies -->
