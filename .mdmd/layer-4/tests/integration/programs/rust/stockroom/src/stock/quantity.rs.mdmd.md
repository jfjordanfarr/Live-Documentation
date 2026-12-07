# `tests/integration/programs/rust/stockroom/src/stock/quantity.rs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/rust/stockroom/src/stock/quantity.rs`
- File Bytes: 1348
- Generated At: 2026-12-07T05:04:59.794Z

## Authored
### Purpose
`Quantity` and `Unit` for the stockroom sample program, with an inline `#[cfg(test)]` module.

### Notes
- The inline test module's `use super::*` names this same file, so it is no dependency. The compiler's edge from here to `lib.rs` comes from the expansion of `format!`, which the adapter does not see.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Unit (enum)` {#symbol-unit-enum}
- Type: enum
- Source: [source](../../../../../../../../../tests/integration/programs/rust/stockroom/src/stock/quantity.rs#L3)

##### `Unit (enum)` — Summary
How a quantity is counted.

#### `Each` {#symbol-each}
- Type: variant
- Source: [source](../../../../../../../../../tests/integration/programs/rust/stockroom/src/stock/quantity.rs#L4)

#### `Kilogram` {#symbol-kilogram}
- Type: variant
- Source: [source](../../../../../../../../../tests/integration/programs/rust/stockroom/src/stock/quantity.rs#L5)

#### `Quantity` {#symbol-quantity}
- Type: struct
- Source: [source](../../../../../../../../../tests/integration/programs/rust/stockroom/src/stock/quantity.rs#L10)

##### `Quantity` — Summary
An amount of stock in a unit.

#### `amount` {#symbol-amount}
- Type: field
- Source: [source](../../../../../../../../../tests/integration/programs/rust/stockroom/src/stock/quantity.rs#L11)

#### `unit (field)` {#symbol-unit-field}
- Type: field
- Source: [source](../../../../../../../../../tests/integration/programs/rust/stockroom/src/stock/quantity.rs#L12)

#### `none` {#symbol-none}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/rust/stockroom/src/stock/quantity.rs#L17)
- Parameters: `unit`: [`Unit`](#symbol-unit-enum)

##### `none` — Summary
A quantity of nothing, in the given unit.

#### `plus` {#symbol-plus}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/rust/stockroom/src/stock/quantity.rs#L22)
- Parameters: `other`: [`Quantity`](#symbol-quantity)

##### `plus` — Summary
This quantity plus another of the same unit.

#### `label` {#symbol-label}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/rust/stockroom/src/stock/quantity.rs#L29)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
