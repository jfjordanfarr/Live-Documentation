# `tests/integration/programs/go/rosetta/src/main/pipeline_test.go`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/integration/programs/go/rosetta/src/main/pipeline_test.go`
- File Bytes: 2280
- Generated At: 2026-12-08T20:42:28.140Z

## Authored
### Purpose
Integration tests for the Go Rosetta data processing pipeline.

### Notes
Created as part of Goal 2 (Rosetta Tests) during [Dev Day 60](../../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/01/2026-01-16/2026-01-16.1.md). Exercises NON-name-matched test detection through imports of `rosetta/src/processor` and `rosetta/src/models` packages.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Package main integration tests for the complete data processing pipeline.

This test file exercises NON-name-matched test detection:
pipeline_test.go imports processor and models, so those files
should appear as "test-backed" in the Explorer even without
a directly name-matched test file.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `TestPipelineIntegration` {#symbol-testpipelineintegration}
- Type: function
- Source: [source](../../../../../../../../../tests/integration/programs/go/rosetta/src/main/pipeline_test.go#L17)
- Parameters: `t`: `T`
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`models.CreateRecord`](../models/models.go.mdmd.md#symbol-createrecord)
- [`models.Record`](../models/models.go.mdmd.md#symbol-record)
- [`models.ValidateConfig`](../models/models.go.mdmd.md#symbol-validateconfig)
- [`processor.Run`](../processor/processor.go.mdmd.md#symbol-run)
- [`processor.Summarize`](../processor/processor.go.mdmd.md#symbol-summarize)
- [`types.ProcessorConfig`](../types/types.go.mdmd.md#symbol-processorconfig)
<!-- LIVE-DOC:END Dependencies -->
