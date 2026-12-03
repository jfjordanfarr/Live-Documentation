# `tests/integration/programs/csharp/procedures/App/Security/Permissions.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures/App/Security/Permissions.cs`
- Generated At: 2026-12-03T12:14:49.441Z

## Authored
### Purpose
A wrapper that runs the procedure it is given, called from its own class, which joins; and a wrapper that changes its parameter before it runs it, a trap the wrapper rule must not follow.

### Notes
- Written on 2026-12-03 for the C# reader's rules that join code to a stored procedure named by a bare name; what the fixture holds and why is in [its README](../../../../../../../../../tests/integration/programs/csharp/procedures/README.md), and the measurement behind the rules in [the record](../../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Permissions` {#symbol-permissions}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Security/Permissions.cs#L7)
- Extends: [`PermissionsBase`](./PermissionsBase.cs.mdmd.md#symbol-permissionsbase)

##### `Permissions` — Summary
Asks the database whether a role may act, through one wrapper that runs the procedure it is given.

#### `CanAudit` {#symbol-canaudit}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Security/Permissions.cs#L11)

#### `CanArchive` {#symbol-canarchive}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Security/Permissions.cs#L17)

##### `CanArchive` — Summary
A wrapper that changes the name it is given before it runs it: the call names no procedure it can be sure of.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`PermissionsBase`](./PermissionsBase.cs.mdmd.md#symbol-permissionsbase)
- [`dbo.AuditOrder`](../../Database/dbo.AuditOrder.sql.mdmd.md#symbol-dboauditorder) (contract)
<!-- LIVE-DOC:END Dependencies -->
