# A second adversarial review of the C# reader's lines to stored procedures and its signature type links

Historical: a review of 2026-12-03, made by a builder (Claude Opus 5.5) for the root (Claude Fable 5.2), on a worktree reset to `4fd9fd166`, the narrowed rules of [section 9 of the measurement](../csharp-to-procedures/README.md#9-narrowed-by-refusal-after-the-review). No reader changed. It was made blind to [the first review](../csharp-to-procedures-review/README.md) until its own cases were written, predicted and run (see "When the first review was opened"). What it finds comes back as cases: the fixture `tests/integration/programs/csharp/procedures-review-2/`, its cases as data in `expected/review-cases.json`, and `tests/integration/live-docs/procedures-review-2.test.ts`.

## In short

- **The guarantee "no false line from C# to a stored procedure" is broken again, by twelve means the first review did not name**, each in a few lines of C# that compile with no error. Seventeen false lines in all, across both the command rule and the helper rule, and through the shared guard. Counted strictly, merging the means that share a cause, it is still ten. By the standing rule, these rules should not go to the showing as they stand.
- **None of it was found in real code.** I read 60 seeded lines of the 940 by hand, and all 60 were true. I also read 60 seeded signature type links of the 1,786 that cross files in Appleseed, BugNET and tSQLt, and all 60 were true. The means are made code; how often each occurs in the owner's code is a judgment.
- **The signature type binding is far better than the simple-name lookup it replaced, and still links wrongly by seven means.** It links a type parameter, a nested type inherited from the framework, a base's private nested type, an alias where a nearer type stands or outside its block, a `global::` name, and a nested type named through a derived type, each to the wrong file. It misses two links the compiler makes.

## How the truth was shown

[`compiler-truth.cs`](compiler-truth.cs) is a .NET file-based program. It compiles the fixture with Roslyn against the running framework and `System.Data.SqlClient` (an anonymous NuGet restore), twice: with no symbol, and with `DEBUG`. `App/` is one compilation. `Binary/Lib` is built, and `Binary/Site` is compiled against that built assembly, as Site's project file names it by a hint path.

For every file it prints each command made and each text given, with the value the compiler folds it to or the symbol it binds to. It also prints each call given `CommandType.StoredProcedure`, with the method it binds to and that method's overrides, what `CommandType` binds to, and each signature's type with the file that declares it. Its output is [`compiler-truth.txt`](compiler-truth.txt).

All four compilations have 0 errors. From the repository's root, run it as `dotnet run AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/csharp-to-procedures-review-2/compiler-truth.cs -- tests/integration/programs/csharp/procedures-review-2`.

Where a case turns on what runs rather than what binds (a text given and then replaced, a virtual call), the compiler shows the binding, and the order of statements shows the rest. Each such case says so.

## 1. False lines to a procedure

Each case's decoy procedure has a script of its own in `Database/`, so a line to that script is the lie. "New" means the first review named no such means.

| # | Means, in a phrase | Smallest code | Truth | New? |
| ---: | --- | --- | --- | --- |
| 1 | **A member of the enclosing type taken for a type of its name** | `static class Procs { const string Load = "X"; }` and, in another class, a field `Names Procs` whose `Load` is a string field; `new SqlCommand(Procs.Load, c)` set to `StoredProcedure` | `Procs.Load` is the field `Names.Load`, not constant (compiler) | new |
| 1′ | the same means, on the helper rule | a field `AuditHelper SqlHelper`, then `SqlHelper.ExecuteReader(c, CommandType.StoredProcedure, "X")` | the call binds to `AuditHelper.ExecuteReader`, the receiver to the field (compiler) | new; the first review's case 11 was a workspace *type* named `SqlHelper` |
| 2 | **A member inherited from a base the workspace does not declare hides an outer type's constant** | `class Outer { const string Message = "X"; class Failure : Exception { … new SqlCommand(Message, c) … } }` | `Message` is `System.Exception.Message` (compiler) | new |
| 3 | **An interpolation's alignment dropped** | `const string Kind = "Aligned";` then `new SqlCommand($"Review{Kind,8}", c)` | not constant; its value is `"Review Aligned"` (the program prints it), which names no procedure, and the reader draws `ReviewAligned` | new |
| 4 | **A conditional's branch made dead by a constant condition** | `const bool UseLegacy = false;` then `new SqlCommand(UseLegacy ? "X" : "Y", c)` | the compiler folds the text to the constant `"Y"` | new |
| 5 | **A section under a symbol the file itself undefines** | `#undef DEBUG` at the top, then `#if DEBUG` `command.CommandText = "X";` `#endif` | under no symbol and under `DEBUG` alike, the text is not in the compilation | new; the first review's guard cases were `#if true`/`#else` and `#if !true` |
| 6 | **The `#else` of a condition that names a symbol yet is true whatever it is** | `#if DEBUG \|\| true` … `#else` `new SqlCommand("X", c)` … `#endif` | in neither configuration is the `#else` compiled | new (same gap as 5: the guard decides only conditions with no symbol) |
| 7 | **A directive after whitespace C# allows and the guard does not** | a form feed, a vertical tab or a no-break space before `#if false` | C# counts each as whitespace ("Lexical structure", whitespace: Unicode class Zs, horizontal tab, vertical tab, form feed); the section is not compiled (compiler) | new; three cases |
| 8 | **A text replaced before the command runs** | `new SqlCommand("X", c)`, then `CommandType = StoredProcedure`, then `CommandText = "Y"`, then run | only `"Y"` is ever sent: nothing runs the command between (statement order; the compiler shows both texts on the one `SqlCommand.CommandText`) | new; the first review's set-back case runs the command between |
| 8′ | the same means, in the helper | `Run(CommandType type, string text)` sets `CommandType = type; CommandText = text; CommandText = "archive." + text;` and the call `Run(CommandType.StoredProcedure, "X")` | runs `archive.X`; the reader draws `dbo.X` | new; the first review's case 14 was a condition |
| 9 | **A data adapter's select command replaced** | `new SqlDataAdapter("X", c)`, then `adapter.SelectCommand = new SqlCommand("Y", c)`, then `adapter.SelectCommand.CommandType = StoredProcedure` | the adapter's first command, holding `"X"`, is discarded unrun; the type is the new command's (compiler: `SelectCommand` is `SqlDataAdapter.SelectCommand`). The reader also misses `"Y"` | new |
| 10 | **A virtual helper whose every override replaces it** | an `internal abstract` base whose `virtual Run(type, text)` sets a command from them, called as `Run(CommandType.StoredProcedure, "X")`, and its only concrete type overriding `Run` without calling the base | the compiler binds `StoreBase.Run`, overridden by `AuditedStore.Run`; only the override can run | new; the weakest, since it rests on the whole program |
| 11 | **`Ledger` and `Ledger<T>` taken for one enclosing type** | `class Ledger { const string Name = "X"; protected int Run(CommandType t, string s) { …sets a command… } }` and, in another file, `class Ledger<T> : Journal { const string Name = "Y"; … new SqlCommand(Name, c) …; Run(CommandType.StoredProcedure, "Z"); }`, `Journal.Run` only writing a log | `Name` folds to `"Y"`; `Run` is `Journal.Run` (compiler). The reader draws `X` and `Z`, and misses `Y` | new |
| 12 | **A workspace `SqlCommand` the project reaches through a built assembly** | a classic `Site.csproj` that names `Lib.dll` by a hint path, not a project reference, and `using Lib.Data;` `new SqlCommand("X") { CommandType = CommandType.StoredProcedure }` | binds to `Lib.Data.SqlCommand`, the workspace's own, which runs nothing (compiler, against Lib's built assembly) | new; the first review's case 13 was a workspace `SqlCommand` the reader could see |

Why each happens, in `adapters/csharp.ts`:
- **1, 11.** `constantValue` and `procedureInvocations` look a name up among types, never among the enclosing type's fields and properties. And `byQualifiedName` keys a type by a qualified name with no arity, so a generic type's enclosing-type search, and `calledMethod`, take its non-generic namesake's members as its own.
- **2.** `constantValue` walks the enclosing types and their workspace bases. A base the workspace does not declare adds nothing, so the search does not stop at a member it inherits.
- **3.** `stringParts` keeps an interpolation's expression and drops its alignment and format clauses.
- **4.** `nameBranches` reads both branches of every conditional, also one whose condition the compiler decides.
- **5, 6.** `constantCondition` decides only a condition that names no symbol. `#define` and `#undef` are not read.
- **7.** `CONDITIONAL_DIRECTIVE` allows only spaces and tabs before `#`.
- **8, 9.** `procedureCommands` keeps every text given to a holder as a text the command runs. It sees no new command when one is put in `adapter.SelectCommand`, since only a plain variable's new value starts one.
- **10.** `calledMethod` reads the method the call names, never what overrides it.
- **12.** `dotnetProjects` reads `ProjectReference` alone, so a workspace type reached through a `Reference` with a `HintPath` is "outside the reach", and `namesWorkspaceType` takes that as "not the workspace's".

How likely each is in the owner's code is a judgment, not a measurement. Two need nothing unusual:
- 8 is any method that gives a command a text and then, before running it, another;
- 12 is any solution of classic projects that reference each other's built DLLs. That is common in older .NET Framework code, and in it a project's own `SqlCommand`-named wrapper is the likeliest form.

Means 1, 2 and 11 need a name chosen to collide. 3 and 10 need an uncommon form. 5, 6 and 7 need a file that toggles code by hand.

## 2. Misses the contract promises, and where the contract and the reader differ

- **A base's private nested `CommandType`.** `CustomerRepository : RepositoryBase`, where `RepositoryBase` declares `private enum CommandType`, sets an ADO.NET command to `CommandType.StoredProcedure`. The compiler passes the private enum by and binds `System.Data.CommandType`; the reader's lookup finds the enum and refuses. A refusal of a line the contract promises.
- **The live branch beside a dead `#else`.** In case 6, the `#if` branch's `var command = new SqlCommand("Y", c)` is the only one compiled. The reader reads both branches' declarations as two values put in one variable, one after the other, so the type set after them is the second command's, and `Y` is missed.
- **The replaced select command's own text** (case 9), and **a generic type's own constant** (case 11): both missed beside the false line.
- **The contract and the reader agree on something the value does not.** The contract says the command rule takes "a command of a type the workspace does not declare (`SqlCommand`, `IDbCommand` and their kin)". It never asks whether the file's directives can reach ADO.NET at all.
  - A file with `using Vendor.Data;` and no `using System.Data.SqlClient;` cannot mean ADO.NET's `SqlCommand` by the simple name. The reader takes it for ADO.NET's anyway.
  - Case 12 is the form of this where the vendor is the workspace itself. The form where it is a DLL with no source was not made a case: the fixture would need a binary.
  - The same holds for `SqlHelper`: the contract says "a type named `SqlHelper` the workspace does not declare". Case 1′ shows that what is named `SqlHelper` need not be a type at all.

## 3. Signature type links, both ways

The truth of each is the compiler's (`compiler-truth.txt`). Each case puts the types it names in files of their own.

**Linked, though the compiler binds another type** (seven means; the first review named only the simple-name lookup, which is gone):

| Means | Smallest code | Reader links | Compiler binds |
| --- | --- | --- | --- |
| a type parameter taken for a workspace type of its name | `class Repository<Entity> { public Entity Find(int id) }` beside a class `Entity` | `Entity.cs` | the type parameter |
| a nested type inherited from a base the workspace does not declare | `class Lookup : Dictionary<string, int> { public KeyCollection AllKeys() }` beside a class `KeyCollection` | `Entity.cs` | `Dictionary<string, int>.KeyCollection` |
| a base's private nested type, which no derived type can see | `Run(SqlConnection c, CommandType kind)` in a class whose base declares `private enum CommandType` | `RepositoryBase.cs` | `System.Data.CommandType` |
| a using alias read before a nearer namespace member of its name | `using Shape = Geometry.Circle;` then `namespace Drawing { class Shape {} class Canvas { void Draw(Shape s) } }` | `Circle.cs` | `Drawing.Shape` in its own file |
| a using alias read outside the namespace block that declares it | `namespace Left { using Thing = Geometry.Circle; … } namespace Right { … Take(Thing t) }` | `Circle.cs` | `Review2.Types.Thing` |
| `global::` dropped | `Use(global::Report.Model m)` in `namespace Review2.Types`, beside `Review2.Types.Report.Model` | `NearReport.cs` | the global `Report.Model` |
| a nested type named through the type that inherits it | `Put(BookShelf.Slot slot)`, where `Slot` is declared in `Shelf` and `BookShelf : Shelf` | `BookShelf.cs` | `Shelf.Slot` in `Shelf.cs` |

Why, in `adapters/csharp.ts`:
- `containersOf` never holds a member's or a type's type parameters, and inherits only from workspace bases.
- `resolveSegments` asks no accessibility.
- `resolvePrefix` expands an alias before any search, and holds aliases for the whole file (`FileFacts.aliases`).
- `identifierChain` drops `global::`.
- `boundReferences` uses `resolveChain`, which stands for the whole name by its longest prefix that names a type, even when segments are left over.

**Not linked, though the compiler binds a workspace type:**
- A base written with its full name, `class Home : Review2.Types.Core.Page`, draws no link at all. `baseListReferences` makes a new reference that the written-name table does not know.
- A generic base, `class Payments : Batch<Entity>`, draws no link when a non-generic `Batch` lives in another file. The base's arity is lost, and so is the link. With both in one file (`Orders : Store<Entity>`) the link lands on the right file.

## 4. Real code, read by hand

The standing run fetched BugNET, Appleseed and tSQLt into my own scratch cache, at their pinned commits, and scanned them with this worktree's reader. [`sample.mts`](sample.mts) reads each stored form:
- **Procedure lines:** every line from a `.cs` file to a `procedure` symbol of a `.sql` file. There are 940, the number the first measurement gave.
- **Type links:** every signature type link from a `.cs` file to another `.cs` file. There are 1,786.

It draws 60 of each with mulberry32 and a Fisher–Yates shuffle, seed `20261204` for the lines and `20261205` for the links. The first review used `20261204` too, with a different, stratified draw. At most 11 of my 60 lines share a file and a procedure name with its 88, so at least 49 were read for the first time.

The reading was done by one subagent of my tier, which I briefed and named below. It had the checkouts, and it read each call site, each constant's declaration and each target's `CREATE`, or each file's `using` directives and namespaces. It wrote [`grades.json`](grades.json), one entry with evidence for each of the 120. The sample with its printed source is [`sample.json`](sample.json).

- **Procedure lines: 60 of 60 true.**
  - 38 are BugNET's `SetCommandType(sqlCmd, CommandType.StoredProcedure, SP_X)`, each constant declared once in a partial peer, with nothing shadowing it.
  - 21 are Appleseed's commands and adapters, each in a file its classic project compiles.
  - 1 is tSQLt's `tSQLt.Fail`.
  - One differs from its script by case only (`BugNET_…` against `BugNet_…`). The database project's collation is `SQL_Latin1_General_CP1_CI_AS`, case-insensitive, so the line is true.
- **Type links: 60 of 60 true.**
  - Several turn on lookup order and land rightly. LumiSoft's `StringReader` is the enclosing namespace's, not `System.IO`'s. Appleseed's `LanguageCultureItem` and `ServiceResponseInfoItem` are their own namespace's, beside namesakes elsewhere.
  - One true link points into a file no project compiles. Appleseed's `IThreadClass.cs` is only a `<Folder>` of its project. That is the uncompiled-file gap already named in [section 8 of the measurement](../csharp-to-procedures/README.md#8-a-finding-of-its-own-the-reader-does-not-read-a-projects-compile-list), not a new means.

No false line or link was found in real code, so every finding above is made code.

## 5. Attacked, and not broken

- **Directives after a line separator (U+2028).** C# counts it as a line's end. The section stays unread anyway, because the reader's syntax tree does not take the mid-line text as code. Kept as a plain case.
- **`#if false` on the first line, after a byte-order mark.** The source reader drops the mark, and the guard sees the directive. Kept as a plain case.
- **A field and a local of one name, two commands in sibling blocks, a field's command given a text beside a local's type.** I read these and made no case, for the reason the first review gave: the text still reaches a command that runs it. A bare name run as text is still that procedure's call.
- **Overloads.** In `calledMethod`, where two overloads fit, nothing is joined (`Ledger`'s `Run` beside `Ledger<T>`'s own `Run` of the same count drew nothing until I moved `Run` into a base).
- **Signature links that hold:**
  - a generic base whose namesake is in the same file;
  - an alias read inside its own namespace block;
  - the real code's namespace-before-using cases above.

## 6. What could not be measured

- **How often each means occurs in the owner's code.** None was searched for across the ten repositories, and none appeared in the 120 real places read.
- **A vendor's `SqlCommand` with no source in the workspace.** It needs a binary in the fixture, so it was argued, not made a case.
- **Case 10 needs the whole program to be a lie:** a public, non-sealed base could have other subclasses outside the workspace. It was made `internal`, so that the assembly's own types are all of them.
- **The two type-link misses' causes were read in the code, not stepped through.** The cases hold what the reader draws.

## When the first review was opened

After all of the following existed and had been run, and their results were written down:
- the fixture's 43 C# files;
- the predictions ([`predictions.md`](predictions.md), committed before the reader first ran);
- the reader's output;
- the compiler's output;
- the real-code grades.

Then I read the first review's record, the list of its fixture's files and cases, and section 9 of the measurement, and marked each means above new or named.

The predictions were right but for three:
- the byte-order mark is dropped (predicted "if kept", and it is not);
- the line separator draws nothing (predicted "unsure");
- the full-name base draws no link at all (predicted a false link to `WebPage.cs`).

One case was renamed after the first review was opened, with nothing else changed. The alignment case first read `$"Get{Kind,8}"` of `"Order"`, which the predictions name. Its script `dbo.GetOrder.sql` then joined the first measurement's fixture to this one in the repository's own scan, so it became `$"Review{Kind,8}"` of `"Aligned"`, with the script `dbo.ReviewAligned.sql`.

Two cases were added after the first run and before the first review was opened: `Payments.cs` and `Library.cs`. I predicted them in my reading, not in writing. `Library.cs` drew the false link I expected. `Payments.cs` drew no link, where I expected a false one.

## Files

- [`predictions.md`](predictions.md): written before anything ran.
- [`compiler-truth.cs`](compiler-truth.cs) and [`compiler-truth.txt`](compiler-truth.txt): the oracle and its output.
- [`sample.mts`](sample.mts), [`sample.json`](sample.json) and [`grades.json`](grades.json): the real-code samples and their grades.
- [`write-directives.mjs`](write-directives.mjs) and [`write-procedures.mjs`](write-procedures.mjs): write the fixture's files that hold characters an editor may not keep, and its 35 procedure scripts.

The Purpose and Notes of the 82 new Live Docs were written by a one-off script in my scratch folder, from each file's own summary comments and the cases' data. Each was read back afterwards.

## Commands refused

Mine: none. The subagent that graded the real code reports that one combined Python command and one heredoc were refused by the harness's check ("too complex to verify"). It did not work around them, and wrote its grades with the file tool instead.
