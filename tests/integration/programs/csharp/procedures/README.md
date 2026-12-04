# Procedures fixture

Current: a made fixture of 2026-12-03, written for the C# reader's rules that join code to a stored procedure it names by a bare name, measured first in [the record of that day](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md). Nothing in it is copied from the repositories that record read; every file is written here, small, one form or one trap at a time.

`Database/` creates the procedures, one a file, in the schemas `dbo` and `sales`; `Database/dbo.Traps.sql` creates a procedure for every name a trap writes, so that a rule which read a trap would draw a wire to that file and the test would see it.

`App/` names them. What each C# file must join, and the names it must keep with no wire, are written in `expected/procedure-edges.json`, each with the form or the trap it holds. `tests/integration/live-docs/procedures.test.ts` generates the docs over a copy and compares every C# file's lines to a `.sql` file, and its unmatched names, with that file.

The forms joined:

- the command's own text, on a command the same method sets to `CommandType.StoredProcedure`: a constructor's first argument, `CommandText =` as a statement and in an initializer, a data adapter's `SelectCommand` set in a nested initializer, both literal branches of a conditional, a name held in a `const`, a name with its schema and in brackets;
- the `commandText` beside `CommandType.StoredProcedure` given to a `SqlHelper` the workspace does not declare, or to a helper of the workspace whose own body sets one command's type and text from those two parameters, in either order (so the helper given the name before the type joins too).

Added on 2026-12-04, after [the census of that day](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/sql-naming-census/README.md): a plain string given to a call that also passes `CommandType.StoredProcedure`, wherever it stands among the call's arguments (Dapper's `commandType:` and its place after the other arguments, in `App/Orders/DapperReader.cs`; the helper given the name before the type, `Prepare` in `TaxProvider.cs`, now joins), and Enterprise Library's `GetStoredProcCommand("…")` (`App/Orders/EnterpriseReader.cs`); and a file's top-level statements, read as the one method they compile into (`Tools/Nightly/Program.cs`). Since the second milestone of that day a procedure named in one of those places, and created by nothing of the scan, is kept as written (`MissingOrder`, `ListArchivedLines`), and a string constant's value never is (`Unused`). Their traps: a bare name run as text through Dapper and through `GetSqlStringCommand`, and a procedure's name inside the parameters' object.

Known misses, said as such since the wrapper rule came out on 2026-12-03 after its review: a wrapper whose own body hands its parameter on, called from its own class, from a partial peer, and from a derived class.

The traps, each of which must draw nothing: a string equal to a procedure's name used as a state key, a log's text and a resource's key; a logger given `CommandType.StoredProcedure` and a string; a command of type text whose text is a bare name; the type set in another method; a second command put in the variable between the text and the type; two commands in one method, one a procedure and one text (the first joins, the second does not); a name built at run time; a procedure created nowhere, kept as a name with no wire; a one-part name where `dbo` and `sales` both create the name, which binds to `dbo`'s alone.
