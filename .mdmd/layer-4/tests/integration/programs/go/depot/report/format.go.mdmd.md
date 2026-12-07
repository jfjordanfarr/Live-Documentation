# `tests/integration/programs/go/depot/report/format.go`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/go/depot/report/format.go`
- File Bytes: 295
- Generated At: 2026-12-07T05:04:59.389Z

## Authored
### Purpose
`Line` and the unexported `format` for the depot sample program's reports.

### Notes
- `report.go` uses `format` from here; `count.go` has a local variable of the same name, which must not link back.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Line` {#symbol-line}
- Type: struct
- Source: [source](../../../../../../../../tests/integration/programs/go/depot/report/format.go#L6)

##### `Line` — Summary
Line is one line of a report.

#### `Item` {#symbol-item}
- Type: field
- Source: [source](../../../../../../../../tests/integration/programs/go/depot/report/format.go#L7)

#### `OnHand` {#symbol-onhand}
- Type: field
- Source: [source](../../../../../../../../tests/integration/programs/go/depot/report/format.go#L8)

#### `format` {#symbol-format}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/go/depot/report/format.go#L12)
- Parameters: `line`: [`Line`](#symbol-line)

##### `format` — Summary
format renders a line; count.go has a local variable of the same name.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`Item`](../stock/item.go.mdmd.md#symbol-item)
- [`Quantity`](../stock/quantity.go.mdmd.md#symbol-quantity)
<!-- LIVE-DOC:END Dependencies -->
