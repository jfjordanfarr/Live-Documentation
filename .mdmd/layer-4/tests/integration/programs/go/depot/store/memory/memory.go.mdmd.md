# `tests/integration/programs/go/depot/store/memory/memory.go`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/go/depot/store/memory/memory.go`
- File Bytes: 1311
- Generated At: 2026-12-08T20:42:28.129Z

## Authored
### Purpose
`Memory` for the depot sample program: an inventory kept in memory, in a package named `memstore` inside a directory named `memory`.

### Notes
- The package name differs from the directory name, so an importer refers to it as `memstore` unless it aliases the import; the adapter takes the name from the package clause. Embeds `store.Base`, which is recorded as an extends reference.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Package memstore is an inventory kept in memory. Its directory is named memory.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Memory` {#symbol-memory}
- Type: struct
- Source: [source](../../../../../../../../../tests/integration/programs/go/depot/store/memory/memory.go#L10)
- Extends: [`Base`](../base.go.mdmd.md#symbol-base)

##### `Memory` — Summary
Memory is a store.Inventory that forgets everything when the process ends.

#### `New` {#symbol-new}
- Type: function
- Source: [source](../../../../../../../../../tests/integration/programs/go/depot/store/memory/memory.go#L17)
- Returns: [`Memory`](#symbol-memory)

##### `New` — Summary
New makes an empty inventory.

#### `Receive` {#symbol-receive}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/go/depot/store/memory/memory.go#L22)
- Returns: [`Quantity`](../../stock/quantity.go.mdmd.md#symbol-quantity)
- Parameters: `item`: [`Item`](#symbol-item); `delta`: [`Quantity`](../../stock/quantity.go.mdmd.md#symbol-quantity)

##### `Receive` — Summary
Receive adds stock of an item.

#### `OnHand` {#symbol-onhand}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/go/depot/store/memory/memory.go#L38)
- Returns: [`Quantity`](../../stock/quantity.go.mdmd.md#symbol-quantity)

##### `OnHand` — Summary
OnHand is everything on hand, by SKU.

#### `Item` {#symbol-item}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/go/depot/store/memory/memory.go#L47)
- Returns: [`Item`](#symbol-item)

##### `Item` — Summary
Item is the item behind a SKU, if the inventory has seen it.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`Item`](../../stock/item.go.mdmd.md#symbol-item)
- [`Quantity`](../../stock/quantity.go.mdmd.md#symbol-quantity)
- [`Base`](../base.go.mdmd.md#symbol-base)
- [`Inventory`](../inventory.go.mdmd.md#symbol-inventory)
<!-- LIVE-DOC:END Dependencies -->
