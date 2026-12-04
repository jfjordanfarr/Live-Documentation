# SQL strings fixture

Current: a made fixture of 2026-12-03, written for the PowerShell reader's rule that a script is joined to a procedure, table or view when a string of its own holds SQL with a verb naming it. Its forms are modelled on the real places a census of dbatools and tSQLt found ([the record, section 13](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md#13-no-folding-at-all-measured-and-the-same-question-asked-of-powershell)); nothing is copied from them.

- `Database/` creates every object, one a file, so that a line to a file says which object was named.
- `scripts/Run.ps1` holds each form that must draw: a hashtable's `Query`, a function's argument in single quotes, a variable given two statements, and a here-string of several.
- The other scripts hold each form that must draw nothing:
  - `BareNames.ps1`: a name standing alone, as an allowed value, a comparison, a test's expectation, a hashtable's value, or a `.Replace` argument;
  - `Variable.ps1`: an object's name only as a variable inside the string;
  - `Comment.ps1`: SQL in a comment;
  - `English.ps1`: a sentence of English that begins with a verb SQL also has.
- `scripts/ProcedureText.ps1` (added 2026-12-04) holds the by-name position the C# reader shares: a procedure's name, whole, as a command's text (`$cmd.CommandText = 'GetActions'`) where the same function, or the script's own level, sets the command to run a stored procedure; each must draw. Its forms are modelled on the real places of [the census of 2026-12-04](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/sql-naming-census/README.md). `scripts/ProcedureTextTraps.ps1` holds its traps, each of which must draw nothing: the type set to `Text`, the type set only in another function, a table's name, a text with a variable, a text in a comment.
- `EnglishNamed.ps1` is that sentence naming an object the scan holds. It is the rule's known fault: the text holds a verb and a name, and no reading of the text alone tells English from SQL.

What each must draw is in `expected/sql-lines.json`, read by `tests/integration/live-docs/powershell-sql.test.ts`.
