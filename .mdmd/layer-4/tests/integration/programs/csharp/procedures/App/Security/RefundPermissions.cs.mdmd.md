# `tests/integration/programs/csharp/procedures/App/Security/RefundPermissions.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures/App/Security/RefundPermissions.cs`
- File Bytes: 330
- Generated At: 2026-12-07T05:04:59.282Z

## Authored
### Purpose
A derived class that calls its base's wrapper with a procedure's name, so that the wrapper rule is held across inheritance.

### Notes
- Written on 2026-12-03 for the C# reader's rules that join code to a stored procedure named by a bare name; what the fixture holds and why is in [its README](../../../../../../../../../tests/integration/programs/csharp/procedures/README.md), and the measurement behind the rules in [the record](../../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `RefundPermissions` {#symbol-refundpermissions}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Security/RefundPermissions.cs#L6)
- Extends: [`PermissionsBase`](./PermissionsBase.cs.mdmd.md#symbol-permissionsbase)

##### `RefundPermissions` — Summary
A derived class that calls its base's wrapper.

#### `Refund` {#symbol-refund}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures/App/Security/RefundPermissions.cs#L8)
- Parameters: `connection`: `SqlConnection`
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`PermissionsBase`](./PermissionsBase.cs.mdmd.md#symbol-permissionsbase)
<!-- LIVE-DOC:END Dependencies -->
