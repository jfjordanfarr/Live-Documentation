# `tests/integration/programs/csharp/procedures/App/Traps/Traps.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures/App/Traps/Traps.cs`
- File Bytes: 2675
- Generated At: 2026-12-07T05:04:59.285Z

## Authored
### Purpose
Strings that equal a procedure's name and name none (a state key, a log's text, a resource's key) and commands that are not a procedure's (type text, the type set in another method, a second command put in the variable, a name built at run time), beside one command that is: each trap must draw nothing.

### Notes
- Written on 2026-12-03 for the C# reader's rules that join code to a stored procedure named by a bare name; what the fixture holds and why is in [its README](../../../../../../../../../tests/integration/programs/csharp/procedures/README.md), and the measurement behind the rules in [the record](../../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Traps` {#symbol-traps}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Traps/Traps.cs#L10)

##### `Traps` — Summary
Strings that equal a procedure's name and name none, and commands that are not a procedure's.

#### `Keys` {#symbol-keys}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Traps/Traps.cs#L18)

##### `Keys` — Summary
A state key, a log's text and a resource's key.

#### `Text` {#symbol-text}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Traps/Traps.cs#L26)

##### `Text` — Summary
A command of type text whose text is a bare name.

#### `SetText` {#symbol-settext}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Traps/Traps.cs#L34)

##### `SetText` — Summary
The text set here, the type in another method.

#### `SetType` {#symbol-settype}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Traps/Traps.cs#L39)

#### `Swap` {#symbol-swap}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Traps/Traps.cs#L45)

##### `Swap` — Summary
A second command put in the variable between the text and the type.

#### `Two` {#symbol-two}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Traps/Traps.cs#L54)

##### `Two` — Summary
Two commands in one method: the first a procedure, the second text.

#### `Built` {#symbol-built}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Traps/Traps.cs#L65)

##### `Built` — Summary
A name built at run time.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`Logger`](../Logging/Logger.cs.mdmd.md#symbol-logger)
- [`dbo.Traps.dbo.Swapped`](../../Database/dbo.Traps.sql.mdmd.md#symbol-dboswapped) (contract)
- [`dbo.Traps.dbo.TwoCommandsText`](../../Database/dbo.Traps.sql.mdmd.md#symbol-dbotwocommandstext) (contract)
- [`dbo.TwoCommandsProc`](../../Database/dbo.TwoCommandsProc.sql.mdmd.md#symbol-dbotwocommandsproc) (contract)
<!-- LIVE-DOC:END Dependencies -->
