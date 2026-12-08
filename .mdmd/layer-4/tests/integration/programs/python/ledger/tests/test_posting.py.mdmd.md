# `tests/integration/programs/python/ledger/tests/test_posting.py`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/integration/programs/python/ledger/tests/test_posting.py`
- File Bytes: 692
- Generated At: 2026-12-08T20:42:28.293Z

## Authored
### Purpose
Tests for posting in the ledger sample program, written through the module import form and the package's wildcard export.

### Notes
- `from ledger import *` is the wildcard case: the adapter links only the public names the file uses (`Account`, `Money`), and the oracle attributes those calls to the barrel itself.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Exercises posting through the module import form and the package's wildcard export.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `test_transfer_balances_both_accounts` {#symbol-test_transfer_balances_both_accounts}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/python/ledger/tests/test_posting.py#L10)

#### `test_transfer_rejects_non_positive_amount` {#symbol-test_transfer_rejects_non_positive_amount}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/python/ledger/tests/test_posting.py#L18)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `ledger`
- `ledger.services` - `posting`
- `ledger.storage.repository` - `Repository`
- `pytest`
<!-- LIVE-DOC:END Dependencies -->
