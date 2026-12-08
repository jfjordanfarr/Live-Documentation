# `tests/integration/programs/rust/rosetta/src/main.rs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/rust/rosetta/src/main.rs`
- Entry: program [`main`](#symbol-main)
- File Bytes: 1022
- Generated At: 2026-12-08T20:42:28.379Z

## Authored
### Purpose
Entry point for the Rust Rosetta Stone fixture. Demonstrates mod declarations and use statements.

### Notes
See [2026-01-14.1.md](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/01/2026-01-14/2026-01-14.1.md). Tests Rust's module system detection.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Entry point for the Rosetta benchmark fixture.

Demonstrates selective imports and serves as the
root node of the dependency graph.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `main` {#symbol-main}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/rust/rosetta/src/main.rs#L28)

##### `main` — Summary
Executes the Rosetta data pipeline.

##### `main` — Parameters
- `seed`: Starting seed value for generating records

##### `main` — Returns
Formatted summary of the processing results
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`helpers`](./helpers.rs.mdmd.md)
- [`helpers_test`](./helpers_test.rs.mdmd.md)
- [`models.Report`](./models.rs.mdmd.md#symbol-report)
- [`models.create_record`](./models.rs.mdmd.md#symbol-create_record)
- [`pipeline_test`](./pipeline_test.rs.mdmd.md)
- [`processor.run`](./processor.rs.mdmd.md#symbol-run)
- [`processor.summarize`](./processor.rs.mdmd.md#symbol-summarize)
- [`processor_test`](./processor_test.rs.mdmd.md)
- [`types`](./types.rs.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->
