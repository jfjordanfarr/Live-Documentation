# `tests/integration/programs/csharp/names/A/UseIt.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/names/A/UseIt.cs`
- File Bytes: 103
- Generated At: 2026-12-07T05:04:58.955Z

## Authored
### Purpose
Names `Thing` through `using Lib;`, where only `B/Thing.cs` declares one; with `A`'s reference commented out the compiler binds nothing, and the reader, which reads no element a comment holds, draws nothing.

### Notes
- Written on 2026-11-21 in the joining of the readers, from an independent review of the C# reader ([the work item](../../../../../../../../AI-Agent-Workspace/Work/readers-on-main.md)); what the program exercises is in [Sample Programs](../../../../../../../layer-3/sample-programs.mdmd.md#the-names-program).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `UseIt` {#symbol-useit}
- Type: class
- Source: [source](../../../../../../../../tests/integration/programs/csharp/names/A/UseIt.cs#L5)

#### `Item` {#symbol-item}
- Type: property
- Source: [source](../../../../../../../../tests/integration/programs/csharp/names/A/UseIt.cs#L7)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Left Unlinked -->
### Left Unlinked
- type names declared only outside the project's reach, left unlinked
  - `Thing`
<!-- LIVE-DOC:END Left Unlinked -->
