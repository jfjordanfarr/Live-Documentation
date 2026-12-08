# `tests/integration/programs/python/ledger/ledger/models/account.py`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/python/ledger/ledger/models/account.py`
- File Bytes: 1161
- Generated At: 2026-12-08T20:42:28.273Z

## Authored
### Purpose
`Account` for the ledger sample program: a named account that accumulates entries and knows its balance, with a nested `Snapshot` class.

### Notes
- Imports `money` as a submodule through a two-dot relative import and uses it as `money.Money` and `money.total`; the adapter must bind the name to the module to link those.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
An account accumulates entries and knows its balance.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Account` {#symbol-account}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/python/ledger/ledger/models/account.py#L13)

##### `Account` — Summary
A named account with the entries posted to it.

#### `name` {#symbol-name}
- Type: field
- Source: [source](../../../../../../../../../tests/integration/programs/python/ledger/ledger/models/account.py#L16)

#### `entries` {#symbol-entries}
- Type: field
- Source: [source](../../../../../../../../../tests/integration/programs/python/ledger/ledger/models/account.py#L17)

#### `post` {#symbol-post}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/python/ledger/ledger/models/account.py#L19)
- Parameters: `entry`: [`Entry`](./entry.py.mdmd.md#symbol-entry)

##### `post` — Summary
Append an entry. Rejects an entry whose amount is not positive.

#### `balance` {#symbol-balance}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/python/ledger/ledger/models/account.py#L25)
- Returns: [`Money`](../util/money.py.mdmd.md#symbol-money)

##### `balance` — Summary
Debits minus credits over every entry.

#### `entries_of` {#symbol-entries_of}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/python/ledger/ledger/models/account.py#L29)
- Returns: `Iterable`
- Parameters: `kind`: [`EntryKind`](./entry.py.mdmd.md#symbol-entrykind)

#### `Snapshot` {#symbol-snapshot}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/python/ledger/ledger/models/account.py#L32)

##### `Snapshot` — Summary
The balance at a point in time, for reports.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `dataclasses` - `dataclass`, `field`
- [`Entry`](./entry.py.mdmd.md#symbol-entry)
- [`entry.EntryKind`](./entry.py.mdmd.md#symbol-entrykind)
- [`util`](../util/__init__.py.mdmd.md)
- [`Money`](../util/money.py.mdmd.md#symbol-money)
- [`money.total`](../util/money.py.mdmd.md#symbol-total)
- `typing` - `Iterable`
<!-- LIVE-DOC:END Dependencies -->
