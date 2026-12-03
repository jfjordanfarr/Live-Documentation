# Procedures review fixture

Current: a made fixture of 2026-12-03, written by an independent reviewer of the C# reader's rules that join code to a stored procedure it names by a bare name. The rules, and the fixture they were built to, are in `../procedures/` and [the record that measured them](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md); the review is [its own record](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review/README.md). Nothing here is copied from another repository.

`Database/` creates each procedure in a script of its own, so that a line from a C# file to a script names exactly one procedure. `App/` holds the attacks, one folder for each kind: code no configuration compiles, comments, strings, folding of constants, calls and their resolution, objects that look like commands, wrappers that change their parameter, and binding.

`expected/review-cases.json` holds each case by hand: the C# file, the scripts it must or must not draw a line to, what the compiler and SQL Server do, and whether the reader holds the case today. `tests/integration/live-docs/procedures-review.test.ts` generates the docs over a copy and runs each case; a case the reader fails today is an expected failure, which fails on the day it is mended.
