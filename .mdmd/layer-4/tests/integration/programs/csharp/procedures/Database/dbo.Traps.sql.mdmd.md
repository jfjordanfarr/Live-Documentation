# `tests/integration/programs/csharp/procedures/Database/dbo.Traps.sql`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures/Database/dbo.Traps.sql`
- Entry: opening [`dbo.OrderState`](#symbol-dboorderstate)
- Entry: opening [`dbo.OrderSaved`](#symbol-dboordersaved)
- Entry: opening [`dbo.OrderTitle`](#symbol-dboordertitle)
- Entry: opening [`dbo.NameFirst`](#symbol-dbonamefirst)
- Entry: opening [`dbo.Saving`](#symbol-dbosaving)
- Entry: opening [`dbo.TextOnly`](#symbol-dbotextonly)
- Entry: opening [`dbo.OtherMethod`](#symbol-dboothermethod)
- Entry: opening [`dbo.Swapped`](#symbol-dboswapped)
- Entry: opening [`dbo.TwoCommandsText`](#symbol-dbotwocommandstext)
- Entry: opening [`dbo.Built`](#symbol-dbobuilt)
- Entry: opening [`dbo.BuiltNow`](#symbol-dbobuiltnow)
- Entry: opening [`dbo.HelperText`](#symbol-dbohelpertext)
- Entry: opening [`dbo.Changed`](#symbol-dbochanged)
- Generated At: 2026-12-03T12:14:49.460Z

## Authored
### Purpose
A procedure (or table) of the made procedures fixture: it creates a procedure for every name a trap writes, so that a trap the reader wrongly read would show as a line to this file. It exists so that a C# file of the fixture has something real to join to, by the rule that file holds.

### Notes
- Written on 2026-12-03 for the C# reader's rules that join code to a stored procedure named by a bare name; what the fixture holds and why is in [its README](../../../../../../../../tests/integration/programs/csharp/procedures/README.md), and the measurement behind the rules in [the record](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `dbo.OrderState` {#symbol-dboorderstate}
- Type: procedure
- Source: [source](../../../../../../../../tests/integration/programs/csharp/procedures/Database/dbo.Traps.sql#L2)

#### `dbo.OrderSaved` {#symbol-dboordersaved}
- Type: procedure
- Source: [source](../../../../../../../../tests/integration/programs/csharp/procedures/Database/dbo.Traps.sql#L4)

#### `dbo.OrderTitle` {#symbol-dboordertitle}
- Type: procedure
- Source: [source](../../../../../../../../tests/integration/programs/csharp/procedures/Database/dbo.Traps.sql#L6)

#### `dbo.NameFirst` {#symbol-dbonamefirst}
- Type: procedure
- Source: [source](../../../../../../../../tests/integration/programs/csharp/procedures/Database/dbo.Traps.sql#L8)

#### `dbo.Saving` {#symbol-dbosaving}
- Type: procedure
- Source: [source](../../../../../../../../tests/integration/programs/csharp/procedures/Database/dbo.Traps.sql#L10)

#### `dbo.TextOnly` {#symbol-dbotextonly}
- Type: procedure
- Source: [source](../../../../../../../../tests/integration/programs/csharp/procedures/Database/dbo.Traps.sql#L12)

#### `dbo.OtherMethod` {#symbol-dboothermethod}
- Type: procedure
- Source: [source](../../../../../../../../tests/integration/programs/csharp/procedures/Database/dbo.Traps.sql#L14)

#### `dbo.Swapped` {#symbol-dboswapped}
- Type: procedure
- Source: [source](../../../../../../../../tests/integration/programs/csharp/procedures/Database/dbo.Traps.sql#L16)

#### `dbo.TwoCommandsText` {#symbol-dbotwocommandstext}
- Type: procedure
- Source: [source](../../../../../../../../tests/integration/programs/csharp/procedures/Database/dbo.Traps.sql#L18)

#### `dbo.Built` {#symbol-dbobuilt}
- Type: procedure
- Source: [source](../../../../../../../../tests/integration/programs/csharp/procedures/Database/dbo.Traps.sql#L20)

#### `dbo.BuiltNow` {#symbol-dbobuiltnow}
- Type: procedure
- Source: [source](../../../../../../../../tests/integration/programs/csharp/procedures/Database/dbo.Traps.sql#L22)

#### `dbo.HelperText` {#symbol-dbohelpertext}
- Type: procedure
- Source: [source](../../../../../../../../tests/integration/programs/csharp/procedures/Database/dbo.Traps.sql#L24)

#### `dbo.Changed` {#symbol-dbochanged}
- Type: procedure
- Source: [source](../../../../../../../../tests/integration/programs/csharp/procedures/Database/dbo.Traps.sql#L26)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
