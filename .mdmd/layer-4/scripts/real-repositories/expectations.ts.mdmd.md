# `scripts/real-repositories/expectations.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/real-repositories/expectations.ts`
- File Bytes: 9523
- Generated At: 2026-12-08T20:42:25.737Z

## Authored
### Purpose
Holds the standing run's scan of a corpus to that corpus's oracle of the places its C# names a stored procedure, each place read by hand: joined to a file that creates the procedure, rightly joined to nothing, a known miss said with why, or broken. The run's table reports the verdict per corpus, so that a change to the C# reader's procedure rules is judged on real code and an expectation is never trimmed to fit the reader.

### Notes
- Written on 2026-12-03 with the C# reader's procedure rules; the oracles were drawn and read in [the record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md), and moved here as the standing run's expectations that day.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
What the standing run holds a corpus to, beyond finishing: for a corpus with an oracle of the places its C# names a
stored procedure (`expectations/<name>.procedures.json`, each place read by hand in the source), whether the scan's
stored form joins each place's file to a file that creates the procedure, by the procedure's name; and for a corpus
with lines read by hand (`expectations/<name>.lines.json`, since 2026-12-04), whether each is drawn as it was read.

The oracles were drawn and read on 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/
csharp-to-procedures/README.md). Their truth is never trimmed to fit the reader: a place the reader is known to miss
is listed as a known miss, with why, and is said as a miss in the table; it is not dropped. Pure: it reads nothing.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `OraclePlace` {#symbol-oracleplace}
- Type: interface
- Source: [source](../../../../scripts/real-repositories/expectations.ts#L16)

##### `OraclePlace` — Summary
One place of the oracle: where it is, and what was read there by hand.

#### `ProcedureOracle` {#symbol-procedureoracle}
- Type: interface
- Source: [source](../../../../scripts/real-repositories/expectations.ts#L34)

##### `ProcedureOracle` — Summary
A corpus's oracle of procedure places, with the misses the reader is known to have.

#### `ProcedureVerdict` {#symbol-procedureverdict}
- Type: interface
- Source: [source](../../../../scripts/real-repositories/expectations.ts#L42)

##### `ProcedureVerdict` — Summary
What the scan did at each place, held to the oracle.

#### `LinePlace` {#symbol-lineplace}
- Type: interface
- Source: [source](../../../../scripts/real-repositories/expectations.ts#L85)

##### `LinePlace` — Summary
One line between two files of a corpus, read by hand in the source (2026-12-04, AI-Agent-Workspace/
AgentSessionHistory/2026/12/2026-12-04/Probes/wild-and-legacy/README.md):
- `true`: a line the map drew, chosen at random, and a use in the source;
- `false`: a line the map drew that is no use of the other file, said as a false line while the map draws it, and
  counted as rightly undrawn once it no longer does; the entry stays, so that the line drawn again is said again;
- `expected`: a use in the source that a colleague expects a line for and the map did not draw, said as a known miss
  with why while it stays undrawn.

#### `LineOracle` {#symbol-lineoracle}
- Type: interface
- Source: [source](../../../../scripts/real-repositories/expectations.ts#L95)

##### `LineOracle` — Summary
A corpus's lines read by hand.

#### `LineVerdict` {#symbol-lineverdict}
- Type: interface
- Source: [source](../../../../scripts/real-repositories/expectations.ts#L103)

##### `LineVerdict` — Summary
What the scan drew, held to the lines read by hand.

#### `checkLines` {#symbol-checklines}
- Type: function
- Source: [source](../../../../scripts/real-repositories/expectations.ts#L120)
- Returns: [`LineVerdict`](#symbol-lineverdict)
- Parameters: `oracle`: [`LineOracle`](#symbol-lineoracle)

##### `checkLines` — Summary
Holds a scan's stored form to a corpus's lines read by hand. A line is drawn when `from` links any dependency to `to`.

#### `strictFindings` {#symbol-strictfindings}
- Type: function
- Source: [source](../../../../scripts/real-repositories/expectations.ts#L145)
- Parameters: `corpora`: `ReadonlyArray`

##### `strictFindings` — Summary
What `--strict` holds a run to: each corpus whose oracle says a place broken, or a true line read by hand no longer
drawn, as one line a person can read. Empty when every oracle holds. Known misses, said as misses, are no finding.

#### `checkProcedures` {#symbol-checkprocedures}
- Type: function
- Source: [source](../../../../scripts/real-repositories/expectations.ts#L155)
- Returns: [`ProcedureVerdict`](#symbol-procedureverdict)
- Parameters: `oracle`: [`ProcedureOracle`](#symbol-procedureoracle)

##### `checkProcedures` — Summary
Holds a scan's stored form to a corpus's procedure oracle.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@live-documentation/stored-form` - `StoredFile` (type-only)
<!-- LIVE-DOC:END Dependencies -->
