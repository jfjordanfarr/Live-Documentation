# `tests/integration/programs/typescript/rosetta/src/main.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/typescript/rosetta/src/main.ts`
- File Bytes: 775
- Generated At: 2026-12-08T20:42:28.430Z

## Authored
### Purpose
Entry point for the TypeScript Rosetta Stone fixture. Demonstrates runtime imports from processor and models modules.

### Notes
Part of the cross-language Rosetta Stone benchmark suite; see [2026-01-14.1.md](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/01/2026-01-14/2026-01-14.1.md). Mirrors the structure of main modules in Python, Java, C#, Rust, C, and Ruby fixtures.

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
- Source: [source](../../../../../../../../tests/integration/programs/typescript/rosetta/src/main.ts#L17)

##### `main` — Summary
Executes the Rosetta data pipeline.

##### `main` — Parameters
- `seed`: Starting seed value for generating records

##### `main` — Returns
Formatted summary of the processing results
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`models.Report`](./models.ts.mdmd.md#symbol-report)
- [`models.createRecord`](./models.ts.mdmd.md#symbol-createrecord)
- [`processor.run`](./processor.ts.mdmd.md#symbol-run)
- [`processor.summarize`](./processor.ts.mdmd.md#symbol-summarize)
<!-- LIVE-DOC:END Dependencies -->
