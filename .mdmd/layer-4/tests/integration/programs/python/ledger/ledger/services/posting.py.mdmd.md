# `tests/integration/programs/python/ledger/ledger/services/posting.py`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/python/ledger/ledger/services/posting.py`
- File Bytes: 1499
- Generated At: 2026-12-08T20:42:28.281Z

## Authored
### Purpose
`PostingService` and `open_account` for the ledger sample program: a balanced transfer between two accounts, recorded in a repository.

### Notes
- Carries most of the shapes the program exists for: a multi-line parenthesized import through the `ledger.models` barrel, `import ledger.util.money as money`, an import under `if TYPE_CHECKING:`, an import inside a function, and the words `import os` inside its docstring and a commented-out import, neither of which is a dependency.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Posting moves money between two accounts as a balanced pair of entries.

Note for readers: the text ``import os`` in this docstring is not an import,
and neither is the commented one below.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `PostingService` {#symbol-postingservice}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/python/ledger/ledger/services/posting.py#L23)

##### `PostingService` — Summary
Posts balanced transfers and records them in a repository.

#### `transfer` {#symbol-transfer}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/python/ledger/ledger/services/posting.py#L29)
- Parameters: `source`: [`Account`](../models/account.py.mdmd.md#symbol-account); `target`: [`Account`](../models/account.py.mdmd.md#symbol-account); `amount`: [`Money`](../util/money.py.mdmd.md#symbol-money)

##### `transfer` — Summary
Debit ``target`` and credit ``source`` by ``amount``.

#### `transfer_units` {#symbol-transfer_units}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/python/ledger/ledger/services/posting.py#L36)
- Parameters: `source`: [`Account`](../models/account.py.mdmd.md#symbol-account); `target`: [`Account`](../models/account.py.mdmd.md#symbol-account)

##### `transfer_units` — Summary
Like :meth:`transfer`, taking a decimal amount.

#### `open_account` {#symbol-open_account}
- Type: function
- Source: [source](../../../../../../../../../tests/integration/programs/python/ledger/ledger/services/posting.py#L41)
- Returns: [`Account`](../models/account.py.mdmd.md#symbol-account)

##### `open_account` — Summary
Create an empty account and record it, importing the repository lazily.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`models`](../models/__init__.py.mdmd.md)
- [`Account`](../models/account.py.mdmd.md#symbol-account)
- [`Entry`](../models/entry.py.mdmd.md#symbol-entry)
- [`entry.EntryKind`](../models/entry.py.mdmd.md#symbol-entrykind)
- [`Repository`](../storage/repository.py.mdmd.md#symbol-repository)
- [`Money`](../util/money.py.mdmd.md#symbol-money)
- `typing` - `TYPE_CHECKING`
<!-- LIVE-DOC:END Dependencies -->
