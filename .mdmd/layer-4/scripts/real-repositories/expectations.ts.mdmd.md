# `scripts/real-repositories/expectations.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/real-repositories/expectations.ts`
- Generated At: 2026-12-03T12:02:37.275Z

## Authored
### Purpose
Holds the standing run's scan of a corpus to that corpus's oracle of the places its C# names a stored procedure, each place read by hand: joined to a file that creates the procedure, rightly joined to nothing, a known miss said with why, or broken. The run's table reports the verdict per corpus, so that a change to the C# reader's procedure rules is judged on real code and an expectation is never trimmed to fit the reader.

### Notes
- Written on 2026-12-03 with the C# reader's procedure rules; the oracles were drawn and read in [the record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md), and moved here as the standing run's expectations that day.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `OraclePlace` {#symbol-oracleplace}
- Type: interface
- Source: [source](../../../../scripts/real-repositories/expectations.ts#L15)

##### `OraclePlace` — Summary
One place of the oracle: where it is, and what was read there by hand.

#### `ProcedureOracle` {#symbol-procedureoracle}
- Type: interface
- Source: [source](../../../../scripts/real-repositories/expectations.ts#L33)

##### `ProcedureOracle` — Summary
A corpus's oracle of procedure places, with the misses the reader is known to have.

#### `ProcedureVerdict` {#symbol-procedureverdict}
- Type: interface
- Source: [source](../../../../scripts/real-repositories/expectations.ts#L41)

##### `ProcedureVerdict` — Summary
What the scan did at each place, held to the oracle.

#### `resolveDocLink` {#symbol-resolvedoclink}
- Type: function
- Source: [source](../../../../scripts/real-repositories/expectations.ts#L75)

##### `resolveDocLink` — Summary
The code path a dependency's link lands on. A link runs from one file's doc to another's, and a doc stands where
its file does with `.md` after the name, so the link resolved from the file's folder, its anchor and `.md` taken
off, is the target's code path.

#### `checkProcedures` {#symbol-checkprocedures}
- Type: function
- Source: [source](../../../../scripts/real-repositories/expectations.ts#L93)
- Returns: [`ProcedureVerdict`](#symbol-procedureverdict)
- Parameters: `oracle`: [`ProcedureOracle`](#symbol-procedureoracle)

##### `checkProcedures` — Summary
Holds a scan's stored form to a corpus's procedure oracle.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@live-documentation/stored-form` - `StoredFile` (type-only)
<!-- LIVE-DOC:END Dependencies -->
