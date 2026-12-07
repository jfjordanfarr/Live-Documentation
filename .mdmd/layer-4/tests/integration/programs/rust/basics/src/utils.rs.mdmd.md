# `tests/integration/programs/rust/basics/src/utils.rs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/rust/basics/src/utils.rs`
- File Bytes: 219
- Generated At: 2026-12-07T05:04:59.755Z

## Authored
### Purpose
Utility functions module for the `rust-basics` polyglot benchmark fixture. Provides `is_even` and `clamp` helpers with no external dependencies, serving as a leaf node in the dependency graph.

### Notes
- Created on [2025-10-31](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2025/10/2025-10-31/2025-10-31.md) as the foundational leaf module for the `rust-basics` fixture's dependency chain.
- Being a leaf node (no dependencies), this module is critical for testing that the Live Documentation system correctly identifies terminal nodes in the graph.
- The `is_even` function is consumed by both `main.rs` and `math.rs`, making it a high-fan-in artifact useful for change impact analysis testing.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `is_even` {#symbol-is_even}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/rust/basics/src/utils.rs#L1)

#### `clamp` {#symbol-clamp}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/rust/basics/src/utils.rs#L5)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
