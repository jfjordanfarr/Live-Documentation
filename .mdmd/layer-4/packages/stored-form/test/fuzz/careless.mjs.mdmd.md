# `packages/stored-form/test/fuzz/careless.mjs`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/stored-form/test/fuzz/careless.mjs`
- File Bytes: 1687
- Generated At: 2026-12-08T20:42:24.991Z

## Authored
### Purpose
A deliberately careless reader of the stored form: it trusts every count and length a file declares, inflates without a limit and reads past a section's end. It exists only so that the fuzz test can show the fuzzer failing a reader that is not careful.

### Notes
Never to be used to read anything.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
A deliberately careless reader of the stored form, kept so that the fuzzer is seen to fail. It trusts every count
and length a file declares, inflates without a limit and reads past a section's end; the fuzz test holds that the
fuzzer finds it out. Never use it for anything else.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `readScan` {#symbol-readscan}
- Type: function
- Source: [source](../../../../../../packages/stored-form/test/fuzz/careless.mjs#L19)

#### `resumeFrom` {#symbol-resumefrom}
- Type: function
- Source: [source](../../../../../../packages/stored-form/test/fuzz/careless.mjs#L37)

#### `textOf` {#symbol-textof}
- Type: function
- Source: [source](../../../../../../packages/stored-form/test/fuzz/careless.mjs#L41)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
