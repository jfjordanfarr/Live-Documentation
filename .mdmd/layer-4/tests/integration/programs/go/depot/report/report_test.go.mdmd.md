# `tests/integration/programs/go/depot/report/report_test.go`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/integration/programs/go/depot/report/report_test.go`
- File Bytes: 633
- Generated At: 2026-12-07T05:04:59.393Z

## Authored
### Purpose
Tests of the depot sample program's reports, using a dot import of `stock`.

### Notes
- `Item`, `Quantity`, `Each` and `Kilogram` are used unqualified through the dot import and resolve to the `stock` files that declare them.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `TestWriteListsEveryItemInOrder` {#symbol-testwritelistseveryiteminorder}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/go/depot/report/report_test.go#L11)
- Parameters: `t`: `T`
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`Count`](./count.go.mdmd.md#symbol-count)
- [`report.Total`](./report.go.mdmd.md#symbol-total)
- [`report.Write`](./report.go.mdmd.md#symbol-write)
- [`Item`](../stock/item.go.mdmd.md#symbol-item)
- [`quantity.Each`](../stock/quantity.go.mdmd.md#symbol-each)
- [`quantity.Kilogram`](../stock/quantity.go.mdmd.md#symbol-kilogram)
- [`Quantity`](../stock/quantity.go.mdmd.md#symbol-quantity)
- [`memory.New`](../store/memory/memory.go.mdmd.md#symbol-new)
<!-- LIVE-DOC:END Dependencies -->
