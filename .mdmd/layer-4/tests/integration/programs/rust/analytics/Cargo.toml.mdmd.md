# `tests/integration/programs/rust/analytics/Cargo.toml`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/rust/analytics/Cargo.toml`
- Entry: tooling
- File Bytes: 77
- Generated At: 2026-12-07T05:04:59.730Z

## Authored
### Purpose
The `programs/rust/analytics` sample's manifest: it names the crate `rust-analytics-fixture` and depends on nothing. Its presence is what makes `oracle:index` choose rust-analyzer for the sample.

### Notes
- Plain on purpose; it is read by the Cargo adapter as a Live Doc since 2026-10-16 and must not change, since the sample's `expected/compiler-edges.json` is the indexer's output over it and names this file among its documents.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `rust-analytics-fixture` {#symbol-rust-analytics-fixture}
- Type: package
- Source: [source](../../../../../../../tests/integration/programs/rust/analytics/Cargo.toml#L1)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
