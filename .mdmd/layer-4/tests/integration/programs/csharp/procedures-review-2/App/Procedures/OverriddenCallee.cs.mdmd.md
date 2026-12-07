# `tests/integration/programs/csharp/procedures-review-2/App/Procedures/OverriddenCallee.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review-2/App/Procedures/OverriddenCallee.cs`
- File Bytes: 1057
- Generated At: 2026-12-07T05:04:59.031Z

## Authored
### Purpose
An abstract store whose only concrete kind overrides the helper and never calls the base's: the base's body, which would run the name `Save` passes, is never reached. Written for the second adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md).

### Notes
Broken at 4fd9fd166: a virtual helper whose every override replaces it: the call is read as the base's body. The compiler's binding of every name here is in compiler-truth.txt beside the record; the cases are in expected/review-cases.json.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `StoreBase` {#symbol-storebase}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/OverriddenCallee.cs#L10)

##### `StoreBase` — Summary
An abstract store whose only concrete kind overrides the helper and never calls the base's: the base's body, which
would run the name `Save` passes, is never reached.

#### `Run (method overload 1)` {#symbol-run-method-overload-1}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/OverriddenCallee.cs#L12)
- Parameters: `type`: `CommandType`

#### `Save` {#symbol-save}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/OverriddenCallee.cs#L20)

#### `AuditedStore` {#symbol-auditedstore}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/OverriddenCallee.cs#L26)
- Extends: [`StoreBase`](#symbol-storebase)

#### `Run (method overload 2)` {#symbol-run-method-overload-2}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/OverriddenCallee.cs#L28)
- Parameters: `type`: `CommandType`
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.AuditedRun`](../../Database/dbo.AuditedRun.sql.mdmd.md#symbol-dboauditedrun) (contract)
- [`dbo.BaseRunNeverReached`](../../Database/dbo.BaseRunNeverReached.sql.mdmd.md#symbol-dbobaserunneverreached) (contract)
<!-- LIVE-DOC:END Dependencies -->
