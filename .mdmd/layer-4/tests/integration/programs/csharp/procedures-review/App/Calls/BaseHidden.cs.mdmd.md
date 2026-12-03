# `tests/integration/programs/csharp/procedures-review/App/Calls/BaseHidden.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review/App/Calls/BaseHidden.cs`
- Generated At: 2026-12-03T12:53:33.300Z

## Authored
### Purpose
A class that hides its base's Exec with a wrapper of its own and calls base.Exec: the call reaches the base's method, which writes a trace, and the reader takes it for the wrapper. Written for the adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review/README.md); its cases are in expected/review-cases.json.

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Journal` {#symbol-journal}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Calls/BaseHidden.cs#L8)

##### `Journal` — Summary
A journal whose `Exec` only writes a trace.

#### `Exec (method overload 1)` {#symbol-exec-method-overload-1}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Calls/BaseHidden.cs#L10)

#### `BaseHidden` {#symbol-basehidden}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Calls/BaseHidden.cs#L20)
- Extends: [`Journal`](#symbol-journal)

##### `BaseHidden` — Summary
A class that hides the base's `Exec` with a wrapper of its own: `base.Exec` reaches the base's, which
runs nothing.

#### `Note` {#symbol-note}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Calls/BaseHidden.cs#L24)

#### `Exec (method overload 2)` {#symbol-exec-method-overload-2}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review/App/Calls/BaseHidden.cs#L29)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dbo.RvBaseCall`](../../Database/dbo.RvBaseCall.sql.mdmd.md#symbol-dborvbasecall) (contract)
<!-- LIVE-DOC:END Dependencies -->
