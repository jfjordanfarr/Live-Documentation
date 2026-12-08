# `tests/integration/programs/rust/rosetta/src/pipeline_test.rs`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/integration/programs/rust/rosetta/src/pipeline_test.rs`
- File Bytes: 2055
- Generated At: 2026-12-08T20:42:28.383Z

## Authored
### Purpose
Integration tests for the Rust Rosetta data processing pipeline.

### Notes
Created as part of Goal 2 (Rosetta Tests) during [Dev Day 60](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/01/2026-01-16/2026-01-16.1.md). Exercises NON-name-matched test detection through imports of processor and models modules.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Integration tests for the complete data processing pipeline.

This test file exercises NON-name-matched test detection:
pipeline_test.rs imports processor and models, so those files
should appear as "test-backed" in the Explorer even without
a directly name-matched test file.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`main`](./main.rs.mdmd.md)
- [`models.Record`](./models.rs.mdmd.md#symbol-record)
- [`models.validate_config`](./models.rs.mdmd.md#symbol-validate_config)
- [`processor.run`](./processor.rs.mdmd.md#symbol-run)
- [`processor.summarize`](./processor.rs.mdmd.md#symbol-summarize)
- [`types.ProcessorConfig`](./types.rs.mdmd.md#symbol-processorconfig)
<!-- LIVE-DOC:END Dependencies -->
