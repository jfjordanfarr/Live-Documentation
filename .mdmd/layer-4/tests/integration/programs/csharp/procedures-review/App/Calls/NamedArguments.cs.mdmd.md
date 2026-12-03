# `tests/integration/programs/csharp/procedures-review/App/Calls/NamedArguments.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review/App/Calls/NamedArguments.cs`
- Generated At: 2026-12-03T12:53:33.304Z

## Authored
### Purpose
Named arguments written in another order than the parameters, to a wrapper, through a method that hands its parameter on by name, and to Microsoft's SqlHelper: the reader reads arguments by where they are written. Written for the adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review/README.md); its cases are in expected/review-cases.json.

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `NamedArguments` {#symbol-namedarguments}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Calls/NamedArguments.cs#L8)

##### `NamedArguments` — Summary
Named arguments, which the compiler matches to parameters by name and not by where they are written.

#### `Reordered` {#symbol-reordered}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Calls/NamedArguments.cs#L14)

##### `Reordered` — Summary
The note written first, the procedure second: `Run` runs `RvNamedReal`.

#### `Audit` {#symbol-audit}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Calls/NamedArguments.cs#L20)

##### `Audit` — Summary
A wrapper that hands its parameter on as the note, by name: it runs `RvForwardFixed` whatever it is given.

#### `AuditNow` {#symbol-auditnow}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Calls/NamedArguments.cs#L25)

#### `Helper` {#symbol-helper}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Calls/NamedArguments.cs#L31)

##### `Helper` — Summary
Microsoft's SqlHelper with every argument named, the text before the type.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `Microsoft.ApplicationBlocks.Data`
- [`dbo.RvForwardNote`](../../Database/dbo.RvForwardNote.sql.mdmd.md#symbol-dborvforwardnote) (contract)
- [`dbo.RvNamedNote`](../../Database/dbo.RvNamedNote.sql.mdmd.md#symbol-dborvnamednote) (contract)
<!-- LIVE-DOC:END Dependencies -->
