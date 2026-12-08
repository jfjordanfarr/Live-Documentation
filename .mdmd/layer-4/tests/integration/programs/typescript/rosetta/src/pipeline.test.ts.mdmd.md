# `tests/integration/programs/typescript/rosetta/src/pipeline.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/integration/programs/typescript/rosetta/src/pipeline.test.ts`
- File Bytes: 1963
- Generated At: 2026-12-08T20:42:28.436Z

## Authored
### Purpose
Integration tests for the TypeScript Rosetta data processing pipeline. Validates end-to-end processing through processor and models modules.

### Notes
Created as part of Goal 2 (Rosetta Tests) during [Dev Day 60](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/01/2026-01-16/2026-01-16.1.md). Exercises NON-name-matched test detection: `pipeline.test.ts` imports processor/models, so those files appear as "test-backed" without a directly name-matched test file.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Integration tests for the complete data processing pipeline.

This test file exercises NON-name-matched test detection:
pipeline.test.ts imports processor and models, so those files
should appear as "test-backed" in the Explorer even without
a directly name-matched test file.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`models.Record`](./models.ts.mdmd.md#symbol-record)
- [`models.Report`](./models.ts.mdmd.md#symbol-report)
- [`models.createRecord`](./models.ts.mdmd.md#symbol-createrecord)
- [`models.validateConfig`](./models.ts.mdmd.md#symbol-validateconfig)
- [`processor.run`](./processor.ts.mdmd.md#symbol-run)
- [`processor.summarize`](./processor.ts.mdmd.md#symbol-summarize)
- [`types.ProcessorConfig`](./types.ts.mdmd.md#symbol-processorconfig) (type-only)
<!-- LIVE-DOC:END Dependencies -->
