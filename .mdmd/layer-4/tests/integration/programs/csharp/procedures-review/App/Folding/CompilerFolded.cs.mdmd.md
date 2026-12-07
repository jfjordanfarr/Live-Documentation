# `tests/integration/programs/csharp/procedures-review/App/Folding/CompilerFolded.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review/App/Folding/CompilerFolded.cs`
- File Bytes: 2059
- Generated At: 2026-12-07T05:04:59.165Z

## Authored
### Purpose
Names the compiler folds to a constant that the reader does not: a const made of a concatenation, a const of the base class, a const brought in by using static, and a local const. Written for the adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review/README.md); its cases are in expected/review-cases.json.

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ReviewProcedures` {#symbol-reviewprocedures}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Folding/CompilerFolded.cs#L9)

##### `ReviewProcedures` — Summary
Procedure names as constants, imported by `using static`.

#### `Imported` {#symbol-imported}
- Type: field
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Folding/CompilerFolded.cs#L11)

#### `CompilerFoldedBase` {#symbol-compilerfoldedbase}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Folding/CompilerFolded.cs#L15)

##### `CompilerFoldedBase` — Summary
A base class whose constant its derived class names unqualified.

#### `Inherited` {#symbol-inherited}
- Type: field
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Folding/CompilerFolded.cs#L17)

#### `CompilerFolded` {#symbol-compilerfolded}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Folding/CompilerFolded.cs#L24)
- Extends: [`CompilerFoldedBase`](#symbol-compilerfoldedbase)

##### `CompilerFolded` — Summary
Names the compiler folds to a constant string, each a procedure's name: a `const` made of a concatenation, a
`const` a base class declares, and a local `const`.

#### `FromConcatenation` {#symbol-fromconcatenation}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Folding/CompilerFolded.cs#L31)

#### `FromBase` {#symbol-frombase}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Folding/CompilerFolded.cs#L37)

#### `FromUsingStatic` {#symbol-fromusingstatic}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Folding/CompilerFolded.cs#L43)

#### `FromLocal` {#symbol-fromlocal}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Folding/CompilerFolded.cs#L49)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `Microsoft.ApplicationBlocks.Data`
- [`dbo.RvInheritedConst`](../../Database/dbo.RvInheritedConst.sql.mdmd.md#symbol-dborvinheritedconst) (contract)
- [`dbo.RvLocalConst`](../../Database/dbo.RvLocalConst.sql.mdmd.md#symbol-dborvlocalconst) (contract)
- [`dbo.RvUsingStatic`](../../Database/dbo.RvUsingStatic.sql.mdmd.md#symbol-dborvusingstatic) (contract)
<!-- LIVE-DOC:END Dependencies -->
