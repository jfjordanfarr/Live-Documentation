# `tests/integration/programs/c/rosetta/src/processor.h`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/c/rosetta/src/processor.h`
- File Bytes: 1160
- Generated At: 2026-12-08T20:42:27.704Z

## Authored
### Purpose
C Rosetta Stone fixture source/header file. Part of the cross-language benchmark suite.

### Notes
See [2026-01-14.1.md](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/01/2026-01-14/2026-01-14.1.md). Tests C #include and function call graph detection.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Core processing logic for the Rosetta benchmark fixture.

This module exercises multiple include patterns:
- Direct header includes
- Transitive includes through models.h
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ROSETTA_PROCESSOR_H` {#symbol-rosetta_processor_h}
- Type: const
- Source: [source](../../../../../../../../tests/integration/programs/c/rosetta/src/processor.h#L11)

#### `run_processor` {#symbol-run_processor}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/c/rosetta/src/processor.h#L25)

##### `run_processor` — Summary
Processes a batch of records and generates a report.

##### `run_processor` — Parameters
- `records`: Array of records to process
- `count`: Number of records
- `config`: Processing configuration (may be NULL for defaults)
- `out_report`: Output report structure

##### `run_processor` — Returns
0 on success, -1 on error

#### `summarize_report` {#symbol-summarize_report}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/c/rosetta/src/processor.h#L40)

##### `summarize_report` — Summary
Creates a formatted summary string from a report.

##### `summarize_report` — Parameters
- `report`: Report to summarize
- `buffer`: Output buffer
- `size`: Buffer size

##### `summarize_report` — Returns
Number of characters written

#### `free_report` {#symbol-free_report}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/c/rosetta/src/processor.h#L46)

##### `free_report` — Summary
Frees resources allocated by a report.

##### `free_report` — Parameters
- `report`: Report to free
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`models.Record`](./models.h.mdmd.md#symbol-record)
- [`models.Report`](./models.h.mdmd.md#symbol-report)
- [`types.ProcessorConfig`](./types.h.mdmd.md#symbol-processorconfig)
<!-- LIVE-DOC:END Dependencies -->
