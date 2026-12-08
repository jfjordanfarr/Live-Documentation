# `tests/integration/programs/python/rosetta/src/test_pipeline.py`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/integration/programs/python/rosetta/src/test_pipeline.py`
- File Bytes: 1934
- Generated At: 2026-12-08T20:42:28.318Z

## Authored
### Purpose
Pytest integration tests for the Python Rosetta data processing pipeline.

### Notes
Created as part of Goal 2 (Rosetta Tests) during [Dev Day 60](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/01/2026-01-16/2026-01-16.1.md). Exercises NON-name-matched test detection through imports of processor, models, and core_types modules.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Integration tests for the complete data processing pipeline.

This test file exercises NON-name-matched test detection:
test_pipeline.py imports processor and models, so those files
should appear as "test-backed" in the Explorer even without
a directly name-matched test file.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `TestPipelineIntegration` {#symbol-testpipelineintegration}
- Type: class
- Source: [source](../../../../../../../../tests/integration/programs/python/rosetta/src/test_pipeline.py#L16)

#### `test_processes_records_through_complete_pipeline` {#symbol-test_processes_records_through_complete_pipeline}
- Type: method
- Source: [source](../../../../../../../../tests/integration/programs/python/rosetta/src/test_pipeline.py#L17)

#### `test_validates_configuration_before_processing` {#symbol-test_validates_configuration_before_processing}
- Type: method
- Source: [source](../../../../../../../../tests/integration/programs/python/rosetta/src/test_pipeline.py#L39)

#### `test_handles_edge_cases_in_pipeline` {#symbol-test_handles_edge_cases_in_pipeline}
- Type: method
- Source: [source](../../../../../../../../tests/integration/programs/python/rosetta/src/test_pipeline.py#L55)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `pytest`
- [`core_types.ProcessorConfig`](./core_types.py.mdmd.md#symbol-processorconfig)
- [`models.Record`](./models.py.mdmd.md#symbol-record)
- [`models.Report`](./models.py.mdmd.md#symbol-report)
- [`models.create_record`](./models.py.mdmd.md#symbol-create_record)
- [`models.validate_config`](./models.py.mdmd.md#symbol-validate_config)
- [`processor.run`](./processor.py.mdmd.md#symbol-run)
- [`processor.summarize`](./processor.py.mdmd.md#symbol-summarize)
<!-- LIVE-DOC:END Dependencies -->
