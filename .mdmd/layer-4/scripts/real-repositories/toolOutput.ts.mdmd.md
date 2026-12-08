# `scripts/real-repositories/toolOutput.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/real-repositories/toolOutput.ts`
- File Bytes: 10417
- Generated At: 2026-12-08T20:42:25.817Z

## Authored
### Purpose
Reads what the tool's commands printed, as a stranger would read it, into facts the standing run's table can hold: the counts, reasons and files `live-docs:generate` prints for a person, the JSON `live-docs:leave-out --json` prints, and how a scan ended (`endingOf`). Built on 2026-11-27 ([the first table](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/real-repositories/README.md)).

### Notes
- The generator has no structured output, and the run uses the command line alone, so its wording is what is read; `tests/integration/live-docs/real-repositories.test.ts` holds this reading to the command itself, so that a line reworded there leaves a count at nothing and fails.
- A line of the error stream this does not know is kept as a warning, so that nothing the tool says went wrong is lost. A reason's later lines stay with it and are never said apart, since they may quote what was read; the table's cut then marks it.
- No line of a corpus's ignore files is kept from the leave-out preview, only its counts, since such a line is a line of the corpus.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Reads what the tool's commands printed, as a stranger would read it, into facts the table can hold.

The run uses the command line and nothing else, so these are the lines `live-docs:generate` prints for a person
(`scripts/live-docs/generate.ts`) and the JSON `live-docs:leave-out --json` prints. A line this does not know is
kept as a warning when it was written to the error stream, and otherwise passed over: a new line of the tool's
cannot be lost silently where it says something went wrong. Pure: it is given text and returns facts.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `NamedFile` {#symbol-namedfile}
- Type: interface
- Source: [source](../../../../scripts/real-repositories/toolOutput.ts#L13)

##### `NamedFile` — Summary
One file the tool named with its reason: a path of the corpus and the tool's own words.

#### `GeneratorReport` {#symbol-generatorreport}
- Type: interface
- Source: [source](../../../../scripts/real-repositories/toolOutput.ts#L19)

##### `GeneratorReport` — Summary
What `live-docs:generate` said about one run, read from its two streams.

#### `LeaveOutReport` {#symbol-leaveoutreport}
- Type: interface
- Source: [source](../../../../scripts/real-repositories/toolOutput.ts#L44)

##### `LeaveOutReport` — Summary
What `live-docs:leave-out --json` said a scan of the folder keeps and leaves out.

#### `readGeneratorOutput` {#symbol-readgeneratoroutput}
- Type: function
- Source: [source](../../../../scripts/real-repositories/toolOutput.ts#L60)
- Returns: [`GeneratorReport`](#symbol-generatorreport)

##### `readGeneratorOutput` — Summary
Reads the two streams of one `live-docs:generate` run.

#### `Ending` {#symbol-ending}
- Type: type
- Source: [source](../../../../scripts/real-repositories/toolOutput.ts#L155)

##### `Ending` — Summary
How a scan ended, in words a pipeline can match: the first that holds of the list below.

#### `ChildEnd` {#symbol-childend}
- Type: interface
- Source: [source](../../../../scripts/real-repositories/toolOutput.ts#L166)

##### `ChildEnd` — Summary
How a child process ended, as far as {@link endingOf} needs it.

#### `endingOf` {#symbol-endingof}
- Type: function
- Source: [source](../../../../scripts/real-repositories/toolOutput.ts#L178)
- Parameters: `child`: [`ChildEnd`](#symbol-childend); `report`: [`GeneratorReport`](#symbol-generatorreport)

##### `endingOf` — Summary
How one `live-docs:generate` run ended, and the line that says why when it did not finish: stopped at a limit;
out of heap, by V8's own last words; finished; finished but for files it named as not mapped (its exit code 1 with
those files and no failure of its own); ended by a signal; or stopped with an error.

#### `readLeaveOutOutput` {#symbol-readleaveoutoutput}
- Type: function
- Source: [source](../../../../scripts/real-repositories/toolOutput.ts#L195)
- Returns: [`LeaveOutReport`](#symbol-leaveoutreport)

##### `readLeaveOutOutput` — Summary
Reads the JSON of one `live-docs:leave-out --json` run; throws when it is not that JSON.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
