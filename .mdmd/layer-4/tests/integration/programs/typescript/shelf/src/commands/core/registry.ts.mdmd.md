# `tests/integration/programs/typescript/shelf/src/commands/core/registry.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/typescript/shelf/src/commands/core/registry.ts`
- File Bytes: 890
- Generated At: 2026-12-07T05:04:59.892Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `register` {#symbol-register}
- Type: function
- Source: [source](../../../../../../../../../../tests/integration/programs/typescript/shelf/src/commands/core/registry.ts#L8)
- Returns: [`Command`](./types.ts.mdmd.md#symbol-command)
- Parameters: `command`: [`Command`](./types.ts.mdmd.md#symbol-command)

##### `register` — Summary
Adds a command under its name; a name already taken is refused.

#### `lookup` {#symbol-lookup}
- Type: function
- Source: [source](../../../../../../../../../../tests/integration/programs/typescript/shelf/src/commands/core/registry.ts#L16)
- Returns: [`Command`](./types.ts.mdmd.md#symbol-command)

##### `lookup` — Summary
The command of a name, or an error naming it.

#### `allCommands` {#symbol-allcommands}
- Type: function
- Source: [source](../../../../../../../../../../tests/integration/programs/typescript/shelf/src/commands/core/registry.ts#L23)
- Returns: [`Command`](./types.ts.mdmd.md#symbol-command)[]

##### `allCommands` — Summary
Every registered command, by name.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`errors.DuplicateCommandError`](./errors.ts.mdmd.md#symbol-duplicatecommanderror)
- [`errors.UnknownCommandError`](./errors.ts.mdmd.md#symbol-unknowncommanderror)
- [`types.Command`](./types.ts.mdmd.md#symbol-command) (type-only)
- [`logging.log`](../../util/logging.ts.mdmd.md#symbol-log)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`tests/integration/programs/typescript/shelf/README.md`](../../../../../../../../../../tests/integration/programs/typescript/shelf/README.md)
<!-- LIVE-DOC:END Cited By -->
