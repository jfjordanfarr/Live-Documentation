# `tests/integration/programs/python/rosetta/src/main.py`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/python/rosetta/src/main.py`
- Entry: program
- File Bytes: 825
- Generated At: 2026-12-08T20:42:28.309Z

## Authored
### Purpose
Entry point for the Python Rosetta Stone fixture. Demonstrates runtime imports from processor and models modules.

### Notes
Part of the cross-language Rosetta Stone benchmark suite; see [2026-01-14.1.md](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/01/2026-01-14/2026-01-14.1.md). Mirrors TypeScript's main.ts structure.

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
- Source: [source](../../../../../../../../tests/integration/programs/python/rosetta/src/main.py#L12)

##### `main` — Summary
Executes the Rosetta data pipeline.

##### `main` — Parameters
- `seed`: Starting seed value for generating records
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`models.Report`](./models.py.mdmd.md#symbol-report)
- [`models.create_record`](./models.py.mdmd.md#symbol-create_record)
- [`processor.run`](./processor.py.mdmd.md#symbol-run)
- [`processor.summarize`](./processor.py.mdmd.md#symbol-summarize)
<!-- LIVE-DOC:END Dependencies -->
