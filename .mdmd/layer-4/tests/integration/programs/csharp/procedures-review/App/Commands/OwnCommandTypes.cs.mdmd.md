# `tests/integration/programs/csharp/procedures-review/App/Commands/OwnCommandTypes.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review/App/Commands/OwnCommandTypes.cs`
- File Bytes: 1597
- Generated At: 2026-12-08T20:42:27.996Z

## Authored
### Purpose
A scheduler with its own nested enum named CommandType, its own job with a text and a type, and its own class named SqlCommand, none of them ADO.NET's: the reader takes each for a command set to a stored procedure. Written for the adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review/README.md); its cases are in expected/review-cases.json.

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
A namespace of its own, so that no other file of the fixture finds these types before System.Data's.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Scheduler` {#symbol-scheduler}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Commands/OwnCommandTypes.cs#L9)

##### `Scheduler` — Summary
A scheduler with its own kinds of job, one of which happens to be called `StoredProcedure`, its own job with a
text and a type, and its own class named `SqlCommand`, a command of a chat bot: none is ADO.NET's, and no
`System.Data` is in sight. They are nested, so that no other file's `CommandType` is taken for them.

#### `CommandType (enum)` {#symbol-commandtype-enum}
- Type: enum
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Commands/OwnCommandTypes.cs#L11)

#### `Job` {#symbol-job}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Commands/OwnCommandTypes.cs#L17)

#### `CommandText (property overload 1)` {#symbol-commandtext-property-overload-1}
- Type: property
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Commands/OwnCommandTypes.cs#L19)

#### `CommandType (property overload 1)` {#symbol-commandtype-property-overload-1}
- Type: property
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Commands/OwnCommandTypes.cs#L20)

#### `SqlCommand (class)` {#symbol-sqlcommand-class}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Commands/OwnCommandTypes.cs#L23)

#### `SqlCommand (constructor)` {#symbol-sqlcommand-constructor}
- Type: constructor
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Commands/OwnCommandTypes.cs#L25)

#### `CommandText (property overload 2)` {#symbol-commandtext-property-overload-2}
- Type: property
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Commands/OwnCommandTypes.cs#L30)

#### `CommandType (property overload 2)` {#symbol-commandtype-property-overload-2}
- Type: property
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Commands/OwnCommandTypes.cs#L31)

#### `Nightly` {#symbol-nightly}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Commands/OwnCommandTypes.cs#L34)

#### `Reply` {#symbol-reply}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Commands/OwnCommandTypes.cs#L42)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.RvOwnCommand`](../../Database/dbo.RvOwnCommand.sql.mdmd.md#symbol-dborvowncommand) (contract)
- [`dbo.RvOwnJob`](../../Database/dbo.RvOwnJob.sql.mdmd.md#symbol-dborvownjob) (contract)
<!-- LIVE-DOC:END Dependencies -->
