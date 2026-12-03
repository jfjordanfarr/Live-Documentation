# Procedures fixture

Current: a made fixture of 2026-12-03, written for the C# reader's rules that join code to a stored procedure it names by a bare name, measured first in [the record of that day](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures/README.md). Nothing in it is copied from the repositories that record read; every file is written here, small, one form or one trap at a time.

`Database/` creates the procedures, one a file, in the schemas `dbo` and `sales`; `Database/dbo.Traps.sql` creates a procedure for every name a trap writes, so that a rule which read a trap would draw a wire to that file and the test would see it.

`App/` names them. What each C# file must join, and the names it must keep with no wire, are written in `expected/procedure-edges.json`, each with the form or the trap it holds. `tests/integration/live-docs/procedures.test.ts` generates the docs over a copy and compares every C# file's lines to a `.sql` file, and its unmatched names, with that file.

The forms joined:

- the command's own text, on a command the same method sets to `CommandType.StoredProcedure`: a constructor's first argument, `CommandText =` as a statement and in an initializer, a data adapter's `SelectCommand` set in a nested initializer, both literal branches of a conditional, a name held in a `const`, a name with its schema and in brackets;
- the argument after `CommandType.StoredProcedure` given to Microsoft's `SqlHelper`, or to a helper of the workspace whose own body assigns that parameter to `CommandText`;
- a wrapper whose own body hands its parameter to one of the two, called with no receiver from its own class, from a partial peer, and from a derived class.

The traps, each of which must draw nothing: a string equal to a procedure's name used as a state key, a log's text and a resource's key; a helper given the name before the type; a logger given `CommandType.StoredProcedure` and a string; a command of type text whose text is a bare name; the type set in another method; a second command put in the variable between the text and the type; two commands in one method, one a procedure and one text (the first joins, the second does not); a name built at run time; a procedure created nowhere, kept as a name with no wire; a one-part name where `dbo` and `sales` both create the name, which binds to `dbo`'s alone.
