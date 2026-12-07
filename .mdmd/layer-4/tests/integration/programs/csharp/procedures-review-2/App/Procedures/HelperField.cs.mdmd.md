# `tests/integration/programs/csharp/procedures-review-2/App/Procedures/HelperField.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review-2/App/Procedures/HelperField.cs`
- File Bytes: 1144
- Generated At: 2026-12-07T05:04:59.016Z

## Authored
### Purpose
The workspace's own helper, which writes every call into an audit procedure of another schema. `SqlHelper` here is a field of the workspace's `AuditHelper`, not the Data Access Application Block's type: a member of the enclosing type is found before any type of that name. Written for the second adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md).

### Notes
Broken at 4fd9fd166: a member of the enclosing type taken for a type of its name: the field SqlHelper read as the Data Access Application Block. The compiler's binding of every name here is in compiler-truth.txt beside the record; the cases are in expected/review-cases.json.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `AuditHelper` {#symbol-audithelper}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/HelperField.cs#L7)

##### `AuditHelper` — Summary
The workspace's own helper, which writes every call into an audit procedure of another schema.

#### `ExecuteReader` {#symbol-executereader}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/HelperField.cs#L9)
- Returns: `SqlDataReader`
- Parameters: `connection`: `SqlConnection`; `commandType`: `CommandType`

#### `HelperField` {#symbol-helperfield}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/HelperField.cs#L22)

##### `HelperField` — Summary
`SqlHelper` here is a field of the workspace's `AuditHelper`, not the Data Access Application Block's
type: a member of the enclosing type is found before any type of that name.

#### `Read` {#symbol-read}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/HelperField.cs#L26)
- Returns: `SqlDataReader`
- Parameters: `connection`: `SqlConnection`
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.HelperFieldNeverRun`](../../Database/dbo.HelperFieldNeverRun.sql.mdmd.md#symbol-dbohelperfieldneverrun) (contract)
<!-- LIVE-DOC:END Dependencies -->
