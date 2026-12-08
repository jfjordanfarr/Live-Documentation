# `packages/stored-form/test/testScans.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/stored-form/test/testScans.ts`
- File Bytes: 7374
- Generated At: 2026-12-08T20:42:25.058Z

## Authored
### Purpose
Scans made for the stored form's tests: one that holds every field the layout has, each mark set and unset somewhere, and many made deterministically from a seed, with strings that repeat, Unicode, line breaks and links that land nowhere.

### Notes
Test support, kept in `test/` beside the tests since 2026-11-22 so that the package ships only the module (the root's ruling of that day); nothing but the tests and the fuzzer use it, and it imports nothing of ours.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Scans made for the stored form's tests: one that holds every kind of fact, and many made from a seed.

Test support, imported by the tests and by the fuzzer's worker, never by the module. It imports nothing, so that it
moves with the module.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `everyFact` {#symbol-everyfact}
- Type: function
- Source: [source](../../../../../packages/stored-form/test/testScans.ts#L14)
- Returns: [`Scan`](../src/storedForm.ts.mdmd.md#symbol-scan)

##### `everyFact` — Summary
A scan of three files that holds every field the layout has, each mark set and unset somewhere.

#### `random` {#symbol-random}
- Type: function
- Source: [source](../../../../../packages/stored-form/test/testScans.ts#L70)

##### `random` — Summary
A small deterministic generator of numbers from a seed (mulberry32).

#### `seededScan` {#symbol-seededscan}
- Type: function
- Source: [source](../../../../../packages/stored-form/test/testScans.ts#L82)
- Returns: [`Scan`](../src/storedForm.ts.mdmd.md#symbol-scan)

##### `seededScan` — Summary
A scan of `count` files made from a seed: names drawn from a small vocabulary, so strings repeat as real ones do.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`storedForm.Scan`](../src/storedForm.ts.mdmd.md#symbol-scan) (type-only)
- [`storedForm.StoredFile`](../src/storedForm.ts.mdmd.md#symbol-storedfile) (type-only)
- [`storedForm.StoredType`](../src/storedForm.ts.mdmd.md#symbol-storedtype) (type-only)
<!-- LIVE-DOC:END Dependencies -->
