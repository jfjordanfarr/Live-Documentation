# `tests/integration/programs/rust/stockroom/src/main.rs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/rust/stockroom/src/main.rs`
- Entry: program `main`
- File Bytes: 757
- Generated At: 2026-12-08T20:42:28.396Z

## Authored
### Purpose
The binary of the stockroom sample program: receives two items into a `Memory` inventory and prints the report, using the library by its package name.

### Notes
- Every path here starts with `stockroom`, the library crate, which the adapter resolves to `src/lib.rs` and then through its re-exports; a comment and a string mention `store::Inventory` and `stock::Item`, neither a reference.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Receives two items and prints the report.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`lib`](./lib.rs.mdmd.md)
- [`report.write`](./report.rs.mdmd.md#symbol-write)
- [`stock`](./stock.rs.mdmd.md)
- [`Item`](./stock/item.rs.mdmd.md#symbol-item)
- [`Quantity`](./stock/quantity.rs.mdmd.md#symbol-quantity)
- [`quantity.Unit`](./stock/quantity.rs.mdmd.md#symbol-unit-enum)
- [`Memory`](./store/memory.rs.mdmd.md#symbol-memory)
- [`store.Inventory`](./store/mod.rs.mdmd.md#symbol-inventory)
<!-- LIVE-DOC:END Dependencies -->
