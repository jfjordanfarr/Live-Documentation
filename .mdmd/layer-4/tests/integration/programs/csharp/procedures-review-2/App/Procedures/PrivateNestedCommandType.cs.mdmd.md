# `tests/integration/programs/csharp/procedures-review-2/App/Procedures/PrivateNestedCommandType.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review-2/App/Procedures/PrivateNestedCommandType.cs`
- File Bytes: 669
- Generated At: 2026-12-07T05:04:59.034Z

## Authored
### Purpose
`CommandType` here is `System.Data.CommandType`: the base's nested one is private, so C#'s lookup passes it by. The command is a stored procedure's, and the parameter's type is ADO.NET's. Written for the second adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md).

### Notes
Broken at 4fd9fd166: a miss: a base's private nested CommandType, which no derived type can see, taken to hide ADO.NET's. Broken at 4fd9fd166: a base's private nested type, which no derived type can see. The compiler's binding of every name here is in compiler-truth.txt beside the record; the cases are in expected/review-cases.json.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `CustomerRepository` {#symbol-customerrepository}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/PrivateNestedCommandType.cs#L10)
- Extends: [`RepositoryBase`](./RepositoryBase.cs.mdmd.md#symbol-repositorybase)

##### `CustomerRepository` — Summary
`CommandType` here is `System.Data.CommandType`: the base's nested one is private, so C#'s lookup passes it
by. The command is a stored procedure's, and the parameter's type is ADO.NET's.

#### `Run` {#symbol-run}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/PrivateNestedCommandType.cs#L12)
- Parameters: `connection`: `SqlConnection`; `kind`: [`CommandType`](./RepositoryBase.cs.mdmd.md#symbol-commandtype)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`RepositoryBase.CommandType`](./RepositoryBase.cs.mdmd.md#symbol-commandtype)
- [`RepositoryBase`](./RepositoryBase.cs.mdmd.md#symbol-repositorybase)
- [`dbo.PrivateNestedMiss`](../../Database/dbo.PrivateNestedMiss.sql.mdmd.md#symbol-dboprivatenestedmiss) (contract)
<!-- LIVE-DOC:END Dependencies -->
