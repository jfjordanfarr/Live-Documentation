# `tests/integration/programs/csharp/procedures-review-2/App/Procedures/InterpolationAlignment.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/csharp/procedures-review-2/App/Procedures/InterpolationAlignment.cs`
- File Bytes: 574
- Generated At: 2026-12-07T05:04:59.021Z

## Authored
### Purpose
An interpolation with an alignment pads its value: the text is `"Review Aligned"`, which names no procedure. Written for the second adversarial review of 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/README.md).

### Notes
Broken at 4fd9fd166: an interpolation's alignment dropped: {Kind,8} pads the value to "Review Aligned". The compiler's binding of every name here is in compiler-truth.txt beside the record; the cases are in expected/review-cases.json.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `InterpolationAlignment` {#symbol-interpolationalignment}
- Type: class
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/InterpolationAlignment.cs#L7)

##### `InterpolationAlignment` — Summary
An interpolation with an alignment pads its value: the text is `"Review Aligned"`, which names no procedure.

#### `Run` {#symbol-run}
- Type: method
- Source: [source](../../../../../../../../../tests/integration/programs/csharp/procedures-review-2/App/Procedures/InterpolationAlignment.cs#L11)
- Parameters: `connection`: `SqlConnection`
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
