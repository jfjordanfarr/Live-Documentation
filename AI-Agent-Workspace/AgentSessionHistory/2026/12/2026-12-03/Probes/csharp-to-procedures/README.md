# From C# to its stored procedures: the forms, today's reader, and rules measured on paper

Historical: a measurement of 2026-12-03, made by a builder (Claude Opus 5.5) for the root (Claude Fable 5.2), on a worktree reset to `9f33af2ad`. No reader and no product code changed. It answers the root's question after [the strangers' journey of the same day](../strangers-on-code-like-theirs/README.md), where every page chain on public code stopped at the database: in real .NET Framework code that keeps its procedures in SQL files, by which forms does the code name a procedure, how many does the reader join today, and what is the narrowest set of rules that would join the rest without one false wire?

## In short

- **Today the reader joins none of them.** 174 sampled calls name a procedure that a `.sql` file in the same repository creates; the scan joins **0** of them. It joins a C# string to SQL only when the string holds a verb (`EXEC`, `FROM`, …), and none of these 174 does.
- **The SQL side is nearly whole.** The SQL reader finds **1,622 of 1,622** `CREATE PROCEDURE` statements in the three repositories' `.sql` files, including 231 created inside dynamic SQL (`EXEC sp_executesql N'CREATE PROCEDURE …'`). Every file that holds just one procedure uses at least one other file it names (219 of 219).
- **Three rules, each fixed by syntax, join 114 of the 174 with no false wire on the oracle**: BugNET 59 of 59, Appleseed 55 of 55, Subtext 0 of 60. Subtext is lost twice over, for reasons the rules do not touch: its wrapper hands the name through a lambda, and its procedures' schema is written as a Management Studio template parameter (`[<dbUser,varchar,dbo>]`), to which a one-part name does not bind.
- **A share of the calls name procedures no file creates.** In Appleseed 101 of the 296 calls the command rule would read (34 %) name a procedure that exists nowhere in the repository, because its script was commented out or never committed. Those stay names, as the reader keeps unmatched names today, and draw no wire.
- **One procedure, several files.** BugNET's procedures are each created in about three files: the database project's own file, and the install and upgrade scripts. The binding the reader uses today wires a call to every one of them (3.2 wires a joined call in BugNET, 2.2 in Appleseed). That is a fact the code makes, but it is a question for the picture.

## 1. The look-alikes, chosen by measurement

Each was fetched by the standing run's own `fetchCorpus` (`scripts/real-repositories/fetch.ts`): anonymous, shallow, exactly the commit below, the head asked for with the same environment. A first count over each ([`census.mjs`](census.mjs), and a coarser survey before it) gave:

| Repository | Files | `.cs` | `.aspx` / `.ascx` | Framework | `CREATE PROCEDURE` in `.sql` | Shape |
| --- | ---: | ---: | ---: | --- | --- | --- |
| **BugNET** (kept) | 2,706 | 810 | 39 / 62 | 4.5, 4.5.2, 4.0 | 751 in 196 files, 276 names | Web Forms; a SQL Server database project (`BugNET.Database.sqlproj`), one procedure a file; the same procedures again in install and upgrade scripts |
| **Appleseed portal** (kept) | 6,693 | 845 | 73 / 107 | 4.6, 4.0 | 764 in 95 files, 432 names (and 174 written in comments) | Web Forms portal of the IBuySpy line; procedures in install and upgrade scripts; ADO.NET commands written out by hand |
| **Subtext** (kept) | 2,894 | 871 | 57 / 544 | 4.0, 3.5 | 107 in 2 files | Web Forms blog; one generated class of calls through the project's own wrappers |
| Elmah (rejected) | 182 | 134 | 3 / 0 | 4.5 | 0 | No `.sql` file at this commit: its procedures are no longer in the repository |
| SolidCP (rejected) | 11,571 | 4,161 | 14 / 808 | 141 of 146 projects on `net10.0` | 7,048 in 498 files | Not .NET Framework at its head. Its form was counted and is worth knowing: `SqlHelper.ExecuteReader(…, CommandType.StoredProcedure, ObjectQualifier + "GetUserByIdInternally", …)`, a name built from a runtime prefix |

Also tried and not fetched: `dubeaud/bugnet`, `websitepanel/websitepanel` and an AspDotNetStorefront repository, which the host would not serve anonymously.

The entries, as `scripts/real-repositories/corpora.json` writes one (not added to that file):

```json
{ "name": "bugnet", "url": "https://github.com/rhessinger/bugnet", "commit": "cfab4aeacc7224425db86f0e1f94cf24e22acf2a", "licence": "MS-PL, in README.md", "standsFor": ".NET Framework 4.5 Web Forms with a SQL Server database project: one procedure a .sql file, called by constants through the data provider's own helper" },
{ "name": "appleseed", "url": "https://github.com/Appleseed/portal", "commit": "d2d8e825d590b9aac19b32ab7fee390c338b3737", "licence": "Apache 2.0, in LICENSE", "standsFor": ".NET Framework 4.6 Web Forms portal: SqlCommand with CommandType.StoredProcedure written out by hand, procedures in install and upgrade .sql scripts" },
{ "name": "subtext", "url": "https://github.com/haacked/Subtext", "commit": "87a2d90dae02022471cd52aa5f3004f778cc4c0b", "licence": "MIT, in LICENSE", "standsFor": ".NET Framework 4.0 Web Forms: procedures called by name through the project's own wrappers, created in .sql scripts whose schema is a Management Studio template parameter" }
```

## 2. The forms, counted

A **place** is where C# names a procedure, or may. [`census.mjs`](census.mjs) takes a wider net than any rule below:
- any string, or `const` string folded as the compiler folds it, whose value equals the name of a procedure some non-C# file creates (outside a comment; SQL Server's names ignore case);
- any string holding `EXEC`;
- the name given to every `CommandType.StoredProcedure` in the same call, or to the command it is set on in the same method, even when no file creates that procedure.

It lexes C# with comments and preprocessor lines removed, and is an approximation: where it fell short of a form, the sample below says so. Places by form, whole repositories:

| Form | BugNET | Appleseed | Subtext |
| --- | ---: | ---: | ---: |
| SQL text with `EXEC` | 1 (`sp_executesql`) | 1 (`sp_columns`) | 0 |
| A bare name as the command's text, `CommandType.StoredProcedure` set on the same command in the method (constructor, `CommandText =`, initializer) | 0 | 296 (and 3 more the census put elsewhere: a nested initializer, and the two branches of a conditional) | 0 |
| A helper given the name right after `CommandType.StoredProcedure` | 175 (the project's own `SetCommandType(cmd, CommandType.StoredProcedure, SP_…)`) | 0 | 1 (Microsoft's `SqlHelper`, in a test) |
| A project's wrapper given the name, no command type at the call, whose own body sets it | 0 | 32 (`GetPermissions(id, "rb_GetAuthEditRoles", "@EditRoles")`) | 107 (`GetReader("subtext_GetConfig", p)`, through a lambda) |
| Dapper `commandType:`; Entity Framework `SqlQuery`, `ExecuteSqlCommand`; Enterprise Library `GetStoredProcCommand`; typed DataSet `.xsd`; LINQ to SQL `[Function(Name = …)]` | 0 | 0 | 0 |
| A string that equals a procedure's name and names none (log text, resource, cookie and state keys) | 0 | 15 | 0 |

How the name is held, across all places: BugNET 175 in `const` strings and 1 literal; Appleseed 344 literals and 4 `const`; Subtext 108 literals. Names held only at run time, where `CommandType.StoredProcedure` stands beside a value no rule can read: Appleseed 3 (the conditional above; `BuildSiteMapQuery()`, a method that returns `"rb_GetPageTree"`; a wrapper's internal variable), plus the wrappers' own bodies (Appleseed 9, Subtext 4), which are not call sites. No name was found held in configuration or a resource, but the net would see one only where C# hands it to a command; that is not measured.

## 3. The oracle

For each repository, a sample drawn by [`draw.mjs`](draw.mjs) with the seed `20261203` (mulberry32), stratified by the census's form: every form at least one place, the rest in proportion. 60 places for BugNET and Subtext, 72 for Appleseed, whose forms are more varied. Every sampled line, and the `CREATE` line of every procedure it names, was printed and read by me; the places where the truth differs from the draft's default are written by hand in [`judgments.json`](judgments.json), each with what was read. [`make-oracle.mjs`](make-oracle.mjs) writes the result:

*Moved the same day, at root's word:* the three oracles are now the standing run's expectations for these corpora, `scripts/real-repositories/expectations/<name>.procedures.json`, held by `scripts/real-repositories/expectations.ts`; Subtext's gained the list of its known misses and why. The links below point there.

- [`oracle-bugnet.json`](../../../../../../../scripts/real-repositories/expectations/bugnet.procedures.json): 60 calls, 59 to procedures created in the repository (each in 1 to 5 files), 1 to SQL Server's own `sp_executesql`.
- [`oracle-appleseed.json`](../../../../../../../scripts/real-repositories/expectations/appleseed.procedures.json): 69 calls and 3 names that are no call (`WriteToEventLog(e, "DeleteUser")`, `GetString("ADDTAB")`, `ViewState["addModule"]`); of the calls, 55 to procedures created in the repository, 13 to procedures created nowhere (their scripts commented out or absent, checked by search) and 1 to SQL Server's `sp_columns`. Three procedures are created only inside `sp_executesql` strings.
- [`oracle-subtext.json`](../../../../../../../scripts/real-repositories/expectations/subtext.procedures.json): 60 calls, all to procedures created in `StoredProcedures.sql`.

Each entry holds the file and line of the call, the form as read, how the name is held, the syntax the census recorded, and the truth: the procedure named and every file and line that creates it, or none. The rest of a census, unsampled, was not read by hand.

## 4. Today's reader against the oracle

Each repository was copied without `.git` and generated as the strangers' record did (`npm run live-docs:generate -- --workspace <copy> --leave-out <empty file>`). [`score-today.mjs`](score-today.mjs) read each sampled file's direct uses with `npm run live-docs:inspect -- --from <file> --json`, and counted a join only when a file that creates the procedure is among them and the file's Live Doc names it. Results in `reader-today-*.json`.

| | Joined rightly | Joined wrongly | Not joined | Created nowhere | No call, rightly left alone |
| --- | ---: | ---: | ---: | ---: | ---: |
| BugNET | 0 | 0 | 59 | 1 | 0 |
| Appleseed | 0 | 0 | 55 | 14 | 3 |
| Subtext | 0 | 0 | 60 | 0 | 0 |

**The SQL reader** ([`sql-coverage.mjs`](sql-coverage.mjs), against each `.sql` file's Live Doc):
- BugNET 751 of 751, Appleseed 764 of 764 (one at a different line than the census's), Subtext 107 of 107, including 146 and 85 created inside dynamic SQL strings, which the reader reads as SQL.
- Every file holding one procedure uses another file it names: BugNET 183 of 183, Appleseed 35 of 35, Subtext 1 of 1. Files of many procedures are joined file to file, so which of their procedures reads which table is not separable from the facts; that is the reader's grain, not a miss.
- What makes it stumble:
  - **The same procedure created twice in one file** (upgrade scripts that drop and create again) is found, and written in the doc as `rb_GetSolutions (procedure overload 2)`. Whether the workspace's symbol index holds that suffix, so that no call could bind to it, was not checked.
  - **Subtext's schema is a template parameter.** All 107 are recorded as `<dbUser,varchar,dbo>.subtext_…`. Inside the script one-part names bind (to the procedure's own schema), but a name written `dbo.subtext_Content` there is kept as an unmatched name, and a one-part name from C# binds to `dbo` and so to nothing.
  - Seen beside: `dbo.sysobjects` is kept as an unmatched contract name in Subtext's procedures, though the SQL reader's head says the catalog is never kept. Not looked into.

## 5. The rules, measured and not built

Each rule only **proposes** a name. The name then binds as the C# reader binds one today (`matchSqlObject`, `bindSqlName` in `openings.ts`): a one-part name to procedures in `dbo` or with no schema, a two-part name to its schema's. Every rule below also binds **only to symbols of kind `procedure`**, a narrowing of today's binding, which matches tables and views too. A rule that wires a string to a procedure by its name wherever it stands is refused, and was not measured: Appleseed's 15 strings that equal a procedure's name and name none are what it would draw.

**R1. The argument after `CommandType.StoredProcedure`, where the callee says it is command text.**
- *Contract:* in an invocation whose argument *i* is the member access `CommandType.StoredProcedure` (`CommandType` resolving to `System.Data.CommandType`), argument *i + 1* names a procedure if:
  - it is a string literal, or a `const` string expression the compiler folds; and
  - the callee is either Microsoft's Data Access Application Block `SqlHelper` (its published `commandText` parameter), or a workspace method whose own body assigns that parameter to a command's `CommandText` (BugNET's `SetCommandType`: `sqlCmd.CommandText = cmdText`).
- *Why the second condition:* the position is a convention, not syntax. Appleseed's own `DatabaseHelper` passes `ExecuteNonQuery(spName, CommandType.StoredProcedure, ConnectionState.CloseOnExit)`, the name *before* the type. Without the callee's word, `Log(CommandType.StoredProcedure, "Saving")` would wire to a procedure named `Saving`.
- *Score on the oracle:* BugNET 59 right, 0 wrong, 0 missed; Subtext 1 proposed that binds to nothing (template schema); Appleseed nothing proposed. Over the whole census, BugNET 175 proposed, 174 bind, 1 names `BugNet_IssueRevision_DeleteIssueRevision`, which no file creates.

**R2. The command's own text, on a command the same method sets to `StoredProcedure`.**
- *Contract:* in one method body, an ADO.NET command or data adapter (a constructed type resolving to `System.Data.*` `…Command` or `…DataAdapter`) has its text named by a string literal or folded `const`, given either as:
  - the first argument of its constructor;
  - `x.CommandText = …`;
  - `CommandText = …` in its initializer; or
  - each branch of a conditional `c ? "a" : "b"` whose branches are both literals.

  The same object is set `CommandType = CommandType.StoredProcedure`: by `x.CommandType =` or `x.SelectCommand.CommandType =` in that method, or in its initializer, nested initializers included. A variable is the same object by its name within the method; a reassignment between the two breaks it.
- *Score:* Appleseed 49 right, 0 wrong, 6 missed (all six are R3's), 13 named and created nowhere; 2 of the 49 (a nested initializer, a conditional) are counted by hand, since the census's approximation did not see them. Over the whole census: 296 proposed, 195 bind to a created procedure.

**R3. A wrapper whose body, read once, hands its parameter to R1 or R2.**
- *Contract:* a workspace method with a `string` parameter *p* whose own body passes *p* unchanged to an R1 or R2 position, or to another such wrapper's name parameter, makes *p* a procedure's name parameter. A call names a procedure when:
  - the call resolves to that method: no receiver or `this`, to a method its own type declares, a partial peer of it, or a base type, with one overload of that number of arguments; and
  - its argument at *p* is a literal or folded `const`.
- *What it needs to know:* which parameter of which method is a name. *Where that honestly comes from:* the wrapper's own body, read once. For a wrapper the workspace does not hold (a compiled `.dll`), from nothing, so no wire.
- *Score:* Appleseed 6 right, 0 wrong. Over the census, 32 proposed, 32 bind, every one an unqualified call within the same class.
- *Subtext's 60 are missed.* Its `GetReader(sql, p)` hands `sql` to `ExecuteQueryAndLogError(lambda, sql, p)`, whose body calls `query(sql, parameters)`, and only the lambda's body passes its own parameter to `SqlHelper` after `CommandType.StoredProcedure`.
  - Following that is a flow through a delegate across two methods. I recommend against building it: it is a second, interprocedural reader for one house style.
  - Even followed, every one would bind to nothing until the template schema is read (below).

**Together (R1, R2 and R3, with today's `EXEC` rule):**

| | Joined rightly | Joined wrongly | Missed | Created nowhere | Binds to nothing |
| --- | ---: | ---: | ---: | ---: | ---: |
| BugNET | 59 | 0 | 0 | 1 | 0 |
| Appleseed | 55 | 0 | 0 | 14 | 0 |
| Subtext | 0 | 0 | 59 | 0 | 1 |

[`score-rules.mjs`](score-rules.mjs) computes the table from the oracles; [`population.mjs`](population.mjs) applies R0 to R3 to each whole census, which is a count and not an oracle.

**What they would still miss:**
- names held at run time: Appleseed's method that returns its name (`BuildSiteMapQuery()`), and SolidCP's whole style of `ObjectQualifier + "Name"`;
- names handed through a delegate (Subtext);
- a call to a wrapper on another object, `helper.ExecuteReader("rb_X")`: none in these three, but the reader today infers no receiver's type through `var` or a return;
- anything in a compiled helper.

**The template schema, a question for the SQL reader and not the C# one:** `[<dbUser,varchar,dbo>]` is Management Studio's "specify values for template parameters" syntax, `<name, type, default>`. Reading it as its default would bind all 107 of Subtext's. It is a dialect of script, the held design's "a dialect and a database for each SQL script", and is not proposed here.

## 6. What it would cost in `adapters/csharp.ts`

- **R1:**
  - in `visitExpression`'s `invocation_expression` case (beside `HTTP_CLIENT_METHODS`), record the argument after `CommandType.StoredProcedure` as a new `procedureUses` list in `FileFacts`, with the callee's name and arity;
  - in `contractDependencies`, fold it with `foldString` (an unfoldable part drops it), read it as one name with `sqlObjectName` (not `sqlReferences`), and bind it with `matchSqlObject` narrowed to `location.kind === "procedure"`, then `bindSqlName`;
  - the callee check needs one new member fact (a parameter that a body assigns to `CommandText`) and the table of types the reader already builds, which holds members but not their parameters' names.
- **R2:** the visitor walks expressions flat with their scope. It would need, per method body, the commands constructed or assigned and the `CommandType` assignments on them: new state in the visit of a member's body. `stringParts` would take `conditional_expression`. Moderate.
- **R3:** a member fact "parameter *i* is a procedure's name", computed when a file's facts are built and closed over the workspace's types (a wrapper may sit in a partial peer, as Subtext's do). Then call resolution for calls with no receiver, to the enclosing type, its partial peers and bases, which the reader already walks for type names. The largest of the three.
- **The symbol index already holds what binding needs.** Each procedure is under the name the SQL reader records, with the schema when the script writes one: `dbo.BugNet_Issue_GetIssueById`, `rb_GetPortals`, `<dbUser,varchar,dbo>.subtext_GetConfig`. `matchSqlObject` matches by the last part and `bindSqlName` by schema, so no new index is needed. What is not checked: whether a name created twice in one file is indexed with its overload suffix.
- **Nothing here reads what a comment or a string holds by name alone.** Each rule reads a string only in a position the syntax makes a stored procedure's command text, the same footing as the ruling of 2026-11-19 that "a SQL string executed whole is read as SQL" ([direction.md](../../../../../../Memory/direction.md)).

## If the owner's code is like these

If their C# names its procedures as BugNET and Appleseed do, the map they would show today draws **none** of the lines from code to a procedure: 0 of 114 sampled in those two. With R1, R2 and R3 it would draw **all 114**, and no false wire was found among the 132 places sampled there.

If their code is like Subtext, it draws none either way: 0 of 60, until a wrapper's delegate is followed and the template schema read. Across all three, today **0 of 174**, with the rules **114 of 174 (66 %)**.

Two things would show on their screen besides:
- a call drawn to every script that creates the procedure, three on average in BugNET's shape, one if their procedures live only in a database project;
- calls to procedures their repository does not hold, kept as names with no wire: a third of Appleseed's.

## What could not be measured

- **The owner's own house style.** Three public repositories stand for it. None uses Dapper, Entity Framework's procedure calls, Enterprise Library, typed DataSets or LINQ to SQL, so those forms have no score.
- **Names held in configuration or resources.** The net would not see them.
- **The rules as built.** They are scored by the census's syntax, which approximates the contracts above. Two Appleseed places the census missed are counted by hand (`STATED` in `score-rules.mjs`).
- **The unsampled places.** A sample of 60 is a third of BugNET's 176 places and over half of Subtext's 108, each nearly all one form; Appleseed's 72 are a fifth of its 348. They were not read by hand.
- **Whether a duplicate procedure's overload suffix reaches the symbol index**, and the reason for `dbo.sysobjects` being kept.

## Commands refused

- One `grep -rn` with a pattern holding `${` and backticks, a search of the engine for how a duplicate name is suffixed, was refused by the harness's removal check, though it removed nothing. It was not sent again in that form. A plainer search (`grep -rn "overload" … -l`) ran.

## 7. Built, the same day: the oracle as tests, then R2, R1 and R3

*Added later on 2026-12-03 by the same builder, at root's word that the hold on reader work was lifted for this piece alone.* Each rule is its own commit; the oracle's tests came first and were seen failing.

**The tests.**
- `tests/integration/programs/csharp/procedures/`: a made fixture, nothing copied from the three repositories. Every form the rules join, and every trap root listed, each written once: a state key, a log's text and a resource's key; a helper given the name before the type; a logger given the type and a string; a command of type text; the type set in another method; a second command put in the variable between; two commands in one method; a name built at run time; a procedure created nowhere; a name in two schemas. Building R3 added one more trap, below.
- `Database/dbo.Traps.sql` creates a procedure for every trap's name, so a trap read shows as a line to that file.
- `tests/integration/live-docs/procedures.test.ts` holds every C# file's lines to `.sql` files, and its kept names, to `expected/procedure-edges.json`. It failed before R2 on the two cases that need the rules.
- **The standing run** now holds BugNET, Appleseed and Subtext to the oracles (`scripts/real-repositories/expectations.ts`), and its table says, per corpus: joined, rightly left alone, known misses with why, broken.

**R3 meets its contract's word "unchanged".**
- Appleseed's `hasPermissions` does `procedureName = procedureName + "Recycler"` before it runs the procedure. My hand reading of milestone 1 missed that line.
- So the reader now follows a parameter only if the body never assigns it, increments it, or hands it on by `ref` or `out`. The fixture holds this as a trap (`HasArchived`); without the check, that trap's line to `dbo.Traps.sql` appears, and the test fails.
- The two oracle places through `hasPermissions` keep their truth (a call, which names one of two procedures at run time). They are listed as known misses, with why.

**Appleseed's other four wrapper places stay unjoined.**
- `GetPermissions` and `getPermissions` belong to `PortalSecurity`, which two files declare in one project.
- The project's `.csproj` compiles only one of them. The reader reads no `Compile` list, so it takes the two declarations as an ambiguity and resolves neither, as it does for a type name.
- They are listed as known misses.

**Scores as built** (`rescore.mts`, run on the standing run's own stored forms):

| | BugNET | Appleseed | Subtext |
| --- | --- | --- | --- |
| Before | 0 of 59 | 0 of 55 | 0 of 60 |
| R2 | 0 of 59 | 49 of 55 | 0 of 60 |
| R1 | 59 of 59 | 49 of 55 | 0 of 60 |
| R3 | 59 of 59 | 49 of 55; 6 known misses | 0 of 60; 60 known misses |
| Joined wrongly, at any step | 0 | 0 (of 3 strings that name none, and 14 calls to procedures created nowhere) | 0 |

**Lines added across the ten pinned repositories** (`edge-diff.mts`, every line of each corpus's stored form before and after):
- **R2: 380 lines** (Appleseed 376, tSQLt 4), and 100 names kept with no wire, all Appleseed's. A seeded sample of 40 was read by hand, with the source line of each call and the procedure's file: no false wire. The 4 of tSQLt were all read: `TestDatabaseFacade.cs` sets `cmd.CommandText = "tSQLt.Fail"` and the type to `StoredProcedure`.
- **R1: 560 lines, all BugNET's**, and 34 names kept. 40 were read by hand. All 560 were checked by a script: each names a procedure that some `SetCommandType(…, CommandType.StoredProcedure, constant)` call in those files names. Of the names kept, 32 are mojoPortal's `SqlHelper` calls, whose procedures live in `.config` files that no SQL reader reads. They are true names, with no wire.
- **R3: none.**
- No step removed a line.

**The two things left open in section 5:**
- **A procedure created twice in one file.** The symbol index registers it under its bare name (`buildWorkspaceIndexes` registers `symbol.name`). The "(procedure overload 2)" suffix is only the doc heading's and anchor's, so a call finds it. Not a fault.
- **`dbo.sysobjects` kept as a name.** The SQL reader treats a name as the catalog's only when its schema is `sys` or `INFORMATION_SCHEMA`. SQL Server 2000's compatibility views (`sysobjects`, `syscolumns`, …) still resolve when written `dbo.sysobjects`, so they fall outside that rule. Mending it means choosing a list of compatibility views, a dialect question, so it was not mended.

## 8. A finding of its own: the reader does not read a project's `Compile` list

*Added on 2026-12-03, at root's word, while the rules were under independent review.*

A classic `.csproj` (one without `Sdk=`) compiles only the files its `<Compile Include=…>` items name. The C# reader reads none of those lists: every `.cs` file under the project's folder counts as the project's.

Most of the time that changes nothing. Where a file is left out of the list but still committed, the reader treats it as live code. Appleseed's `Security - No Corta Sesion.cs` is such a file. It declares `PortalSecurity` a second time beside the compiled `Security.cs`; the reader takes the two declarations as an ambiguity and resolves neither, so four oracle places through `GetPermissions` stay known misses.

**Counted by [`compile-lists.mjs`](compile-lists.mjs)** over the ten pinned checkouts. A file is counted when every project in its nearest project folder is classic and none of them names it or matches it by a wildcard:

| Corpus | `.csproj` (classic) | `.cs` files only classic projects hold | Left out of every Compile list |
| --- | ---: | ---: | ---: |
| dnn-platform | 82 (23) | 752 | 3 |
| mojoportal | 25 (25) | 1,898 | 19 |
| bugnet | 23 (23) | 809 | 13 |
| appleseed | 32 (32) | 845 | 18 |
| subtext | 11 (11) | 869 | 12 |
| tsqlt | 4 (0) | 0 | 0 |
| dbatools, azurestack-tools, al-go, utplsql | 0 | 0 | 0 |

So **65 files in the ten repositories** are committed but compiled by no project. Examples:
- Appleseed: `Security - No Corta Sesion.cs`, `DAL/Modules/MonitoringDB.cs`.
- Subtext: `Subtext.Extensibility/Plugins/*.cs`; its `.csproj` names no `Plugins` file.
- BugNET: `BugNET.MailboxReader/MailBoxReaderJob.cs`.

The count is approximate:
- `Remove` and `Link` items are not read.
- Neither are conditions on the items, nor imported `.props` and `.targets` files.

Not mended, and no design is proposed here.

## 9. Narrowed by refusal, after the review

*Added later on 2026-12-03 by the same builder, after [the independent review](../csharp-to-procedures-review/README.md) found fourteen false wires by nine means in made code. Root's ruling: the rules are not taught to resolve better; they refuse. A rule fires only where every name it leans on can be nothing else in the file and the workspace.*

What changed in `adapters/csharp.ts`. The three reader commits are on this branch after the merges of the review and the day's tip.

**1. The wrapper rule is deleted.** No rule follows a method that hands its parameter on.
- This fixture's three wrapper places, Appleseed's six and the review's three are known misses, said as such. The traps stay traps.

**2. The C# guard reads a constant condition whole.**
- A condition made only of `true`, `false`, `!`, `&&`, `||`, `==`, `!=` and brackets is evaluated.
- Every section no configuration compiles is written over: a constant false one, and every branch after a constant true one.
- A condition naming a symbol is read in every branch, as before.
- The guard is every C# reader's. Across the ten repositories no dependency line changed but the 39 names below, and the review's search found no `#if true` or `#if !true` in them. In this repository's own fixtures, the regenerated docs changed only where the commits name.

**3. The command's own text (R2).** It fires only on a command whose type, where it is made or its holder is declared, is one of the data providers' command or adapter types. That type name and `CommandType` must both find no workspace type from where they are written.
- A holder declared `var` from a call, such as `cn.CreateCommand()`, has no written type and draws nothing.
- A name a parameter, local, loop variable, lambda or local function declares anywhere in the member is never folded. A local `const` is read as its literal.
- A command set back to text keeps its later text joined. SQL Server runs a batch that is a procedure's bare name as that procedure, so the line is true. The reader's comment says so, and the review's case now holds it as a join.

**4. The argument after the type (R1).**
- `SqlHelper` is the Data Access Application Block's only where the name finds no workspace type. A workspace `SqlHelper` is not followed, since no call on another type is.
- Arguments are placed by position or by name. A name matching no parameter leaves the call unread.
- A workspace helper counts only where its own body sets one command's type and text from two of its parameters, unchanged, as statements of its body block. The pair is read in either order, so `Prepare(command, "NameFirst", CommandType.StoredProcedure)` now joins. This fixture's trap there is now a join, and the procedure has its own script.
- A call to a name the member declares is not followed. `base.` starts above the type's own level.

**5. The misses the contract promises.**
- A constant made of constants, and one of a base type, now fold. A member of that name that is no constant stops the search.
- A constant brought in by `using static` stays a known miss.
- No answer is cached past the scan it was made in: the wrapper's cache went with the wrapper.

**6. The older false line.** A signature's type is resolved from where it is written: whole, with its type arguments' count, through the file's `using` directives (aliases among them), its namespaces, its enclosing types and its project's reach. One type found links to the file that declares it; none or several leaves the name as text.

**The scores as built**, from the standing run's stored forms (`rescore.mts`): BugNET 59 of 59; Appleseed 49 of 55, 6 known misses (the wrapper's), none broken; Subtext 0 of 60, all known misses. Nothing changed but for the wrapper's places, which already joined nothing. No place was lost to a refusal.

**Procedure lines across the ten repositories** (`edge-diff.mts`, against a run of the merged reader before these commits):
- No line to a file was added or lost: the 940 lines stand.
- 39 names that were kept with no wire are no longer kept, each lost to a right refusal:
  - mojoPortal's 32 go through its own `SqlHelper` (`mojoPortal.Data.MSSQL/SqlHelper.cs`, a workspace type).
  - Appleseed's 7 are in `SchedulerDB.cs`, whose commands are `var cmd = this.cn.CreateCommand()`, a holder of no written type.

**Signature type links across the ten repositories** (`type-link-diff.mts`, the same two runs):

| Corpus | Type references | Links removed | Links moved | Links added |
| --- | ---: | ---: | ---: | ---: |
| dnn-platform | 18,474 | 1,691 | 1,258 | 19 |
| subtext | 2,539 | 127 | 392 | 0 |
| mojoportal | 5,096 | 158 | 149 | 0 |
| bugnet | 2,052 | 63 | 201 | 0 |
| appleseed | 2,146 | 90 | 64 | 0 |
| tsqlt | 67 | 0 | 0 | 0 |

**Read by hand:** a seeded sample of 40 of the 4,193 removed or moved links (seed `20261204`), each with its file's namespace and `using` directives.
- **19 removed:** each was false. The old lookup linked by simple name to any workspace symbol of that name, a property among them:
  - Microsoft's `ILogger` to log4net's;
  - `System.Web.UI.Control` to `CachedModuleControl.cs`;
  - `System.Data.CommandType` to log4net's `AdoNetAppender.cs`;
  - `TextWriter`, `Version`, `RequestContext` and `ViewContext` to files that only hold a member of that name.
- **21 moved:** each now lands on the type the file's directives find, and each was false before:
  - BugNET's `Priority` was linked to a resource property in `SharedResources.Designer.cs`;
  - DNN's `UserInfo` was linked to a property of `PortalModuleBase.cs`;
  - `ICommandRepository` now goes to `DotNetNuke.Abstractions.Prompt`'s, which the file imports;
  - `DnnHtmlHelper<TModel>` now goes to the generic type's file.
- **The 19 added**, all DNN's and all read: each is a name brought in by a `using` alias (`OldBrowserTypes`, `NewPerformanceSettings`), which the old lookup could not follow, linked to the aliased type's file.

## 10. Every signature link, graded by the compiler

*Added later on 2026-12-03 by the same builder, at root's word: the sample of 40 in section 9 was the builder's own reading. Here the compiler grades every signature link the binding of section 9 removed, moved or added, and every one the reader draws now. Nothing in the reader was changed.*

**What was asked of the compiler.** `npm run oracle:csharp -- <folder> --signatures <file>` is new. It prints no report. It writes, for each type a signature writes, what Roslyn binds it to there:
- the file, the line of the declared name, and the place: `base`, `constraint`, `returns` or a parameter's name;
- the name as the reader lists it;
- the outcome: bound, a type parameter, several candidates with Roslyn's reason, or unbound;
- the files that declare what it binds.

The signatures read are those of types (base lists, constraints, a record's parameters), methods, constructors and delegates, the same the reader lists. Without the flag the oracle's output is as it was. Two things change with the flag only, because without them the compiler gave wrong answers here:
- **A project sees every project its references reach,** not only those it names. A compilation handed to another as a reference does not carry its own references. Without this, a type two projects away (DNN's `DotNetNuke.Abstractions`, through `DotNetNuke.Library`) was bound to nothing. In the first grading that showed as 74 false links still drawn in DNN; with it there are 5.
- **A referenced project's folder is found whatever its case,** as Windows finds it. DNN's projects reference `..\DotNetNuke.Log4Net\DotNetNuke.Log4Net.csproj`, but the folder is spelled `DotNetNuke.Log4net`. On this Linux volume the reference was lost, and `DnnLogger : LoggerWrapperImpl` looked like a false link. *The oracle's default output, its edges and crefs, still loses that reference. That is a fault of the oracle on a filesystem that tells case apart, left for root to rule on, since the brief asked that output be left as it is.*

**The commands.** The two runs are the standing run's stored forms, made with `npm run proof:real-repositories -- --cache <cache> --output <folder> --only <corpus>`:
- *before* with `adapters/csharp.ts` as at `3fcab1c23`, the guard built and the binding not yet;
- *after* with it as at `4fd9fd166`.

Then, for each corpus:
- `npm run oracle:csharp -- <cache>/<corpus> --signatures <out>/<corpus>.json`
- then [`grade-signatures.mts`](grade-signatures.mts) with seed `20261205`: `npx tsx grade-signatures.mts <runs before> <runs after> <out> <cache> 20261205 graded.json dnn-platform subtext mojoportal bugnet appleseed tsqlt`.

Each of the reader's references is matched to the compiler's by file, line, place and name. The result, with every link listed below, is kept as [`signatures-graded.json`](signatures-graded.json). Every list was short enough to read whole, so no sample was drawn and the seed chose nothing.

**The corpora.** Six of the ten have C#, and a compilation was had for every project of each. Where MSBuild could not evaluate a project, its references were read from the project's XML:

| Corpus | Projects | Read from XML |
| --- | ---: | ---: |
| DNN | 82 | 34 |
| mojoPortal | 25 | 4 |
| Appleseed | 32 | 11 |
| BugNET | 23 | 1 |
| Subtext | 11 | 0 |
| tSQLt | 4 | 0 |

dbatools, azurestack-tools, AL-Go and utPLSQL have no C# and nothing to grade.

**Left out of the count.** Type parameters (`T` of `Get<T>`) are no types: 1,047 places, and the reader draws no link at any of them. Places the compiler gives no answer for are counted apart:
- They are all DNN's: 118 places, 88 of them drawn now.
- 116 are in log4net files whose code sits under `#if NET_2_0` and the like. The oracle compiles with one fixed set of symbols (`DEBUG`, `TRACE`, `NET48`, `NETFRAMEWORK`), not each project's `DefineConstants`.
- Of the 118, 8 are removed links and 2 moved ones. Those 10 account for the difference from section 9's 1,691 and 1,258.

**The table.**

| Corpus | Removed | Removed: no workspace type | Removed: true link lost | Removed: should have moved | Removed: compiler has several | Moved | Moved: now the compiler's file | Added | Added: the compiler's file | Drawn now, unchanged | Unchanged: false link still drawn | Undrawn where the compiler binds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| DNN | 1,683 | 1,669 | 6 | 8 | 0 | 1,256 | 1,256 | 19 | 17 | 10,488 | 5 | 8 |
| Subtext | 127 | 125 | 0 | 2 | 0 | 392 | 392 | 0 | 0 | 1,159 | 2 | 0 |
| mojoPortal | 158 | 156 | 1 | 0 | 1 | 149 | 149 | 0 | 0 | 1,574 | 1 | 0 |
| BugNET | 63 | 61 | 2 | 0 | 0 | 201 | 201 | 0 | 0 | 1,264 | 1 | 0 |
| Appleseed | 90 | 78 | 2 | 0 | 10 | 64 | 64 | 0 | 0 | 839 | 11 | 0 |
| tSQLt | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 |
| **All** | **2,121** | **2,089** | **11** | **10** | **11** | **2,062** | **2,062** | **19** | **17** | **15,331** | **20** | **8** |

No moved link names a file the compiler does not bind. Before the move, none of the 2,062 named the compiler's file.

The 11 removed where the compiler has several:
- Appleseed's 10 are all in `Helpers/MDFHelper.cs`, a file its project's Compile list leaves out (section 8). Handed it anyway, the compiler finds only a `SettingItem` of another arity.
- mojoPortal's one is an `RssFeed` declared in two of the projects it reaches.

**The causes.** Every link listed here was read in its file. The 43 are the 11 true links lost, the 10 that should have moved, the 2 added that the compiler does not take, and the 20 false links still drawn. One cause accounts for 39 of them.

*The base list keeps only the last name.* `baseListReferences` copies each base type's reference, keeping only its last identifier. That drops two things:
- the qualifier written before it;
- the count of its type arguments, which `writtenTypeNames` carries for every other signature type.

`boundReferences` then resolves the bare name, so a base list resolves differently from a parameter written the same way.

The case, run through the reader, where `A.cs` holds `namespace Other.Ns { public class A { } }`:

```csharp
// B.cs: the base is left as text (a true link lost)
namespace Mine { public class B : Other.Ns.A { } }
// P.cs: the same name as a parameter and a return links to A.cs
namespace Mine { public class P { public Other.Ns.A Make(Other.Ns.A a) { return a; } } }
// V0.cs and V1.cs: V<T>'s base links to its own file, not to V0.cs
namespace Mine { public class V { } }
namespace Mine { public class V<T> : V { } }
```

By that cause:
- **10 true links lost**, each a qualified base. The lookup rule `resolveChain` is not given is the qualified name: it is looked up whole, its first part through the file's namespaces and directives.
  - DNN: `Appender.IFlushable`, `CachedCountryList.Country` (a type argument), `Services.Tokens.BaseCustomTokenReplace`, `DotNetNuke.Entities.Modules.PortalModuleBase`, `Services.ClientCapability.ClientCapability`, `DotNetNuke.Services.ClientCapability.ClientCapability`.
  - mojoPortal: `mojoPortal.Web.UI.ISettingControl`.
  - BugNET: `UserInterfaceLayer.BasePage`, `BugNET.UserInterfaceLayer.BasePage`.
  - Appleseed: `Appleseed.Framework.UI.WebControls.SignInControl`.
- **9 should have moved.**
  - Seven are generic bases whose type-argument count was dropped. The name then finds both the generic type and its non-generic namesake, and is left as text:
    - DNN: `ModuleView<TModel>` (twice), `ISettingsView<TModel>`, `ModulePresenter<TView, TModel>`, `IModuleView<TModel>`.
    - Subtext: `BaseSyndicationWriter<T>` (twice).
  - Two are a qualified base: DNN's `DotNetNuke.Abstractions.Security.ICryptographyProvider`, written in two files.
- **20 false links still drawn**, each a base type linked to its own file or to a namesake:
  - A base qualified to a framework or package type of the same name, the class's own name in another namespace. 15 of them:
    - Appleseed's `System.Web.UI.WebControls.Button`, `BoundColumn`, `ButtonColumn`, `HyperLink`, `ImageButton`, `Label`, `LinkButton`, `Localize` and `TemplateColumn`, and `Osmosis.Web.UI.Controls.FlashMovie`;
    - the `System.Web.UI.WebControls.Adapters.MenuAdapter` of Appleseed and of mojoPortal;
    - BugNET's `System.Web.UI.WebControls.GridView`;
    - DNN's `System.Globalization.PersianCalendar`;
    - Subtext's `FredCK.FCKeditorV2.Uploader`.
  - A generic type whose base is its non-generic namesake, or the reverse. 4 of them:
    - DNN's `DnnHelper<TModel> : DnnHelper`, `DnnHtmlHelper<TModel> : DnnHtmlHelper` and `DotNetNukeWebPage<TModel> : DotNetNukeWebPage`;
    - Subtext's `BaseSyndicationWriter<T> : BaseSyndicationWriter`.
  - 1 more: DNN's `ModuleSettingsPresenter : ModuleSettingsPresenter<…>`, a generic base whose count was dropped, linked to its own file.

The remaining 4 have three other causes:
- **A `using` written inside a namespace names its namespace from there.** C# looks `using Massive;` inside `namespace Appleseed.Framework.DAL` up as `Appleseed.Framework.DAL.Massive`, then `Appleseed.Framework.Massive`. The reader takes it only from the global namespace.
  - 1 true link lost: Appleseed's `AppleseedDynamicModel : DynamicModel`.
  - Case: `namespace Other.Massive { public class M { } }` and `namespace Other.Dal { using Massive; public class E : M { } }`. `M` is left as text.
- **`using static`**: 1 should have moved. DNN's `Personalization.GetUserMode()` returns `Mode`, brought in by `using static DotNetNuke.Entities.Portals.PortalSettings;`. It is left as text. Before, it was linked to a namesake in `OAuthClientBase.cs`.
- **An alias under a symbol condition**: 2 added links the compiler does not take.
  - log4net's `NDC.cs` writes `using Stack = log4net.Util.ThreadContextStack.Stack;` under `#if NETCF_1_0`.
  - The reader reads every branch of a symbol condition, so `Stack` follows the alias. Without that symbol, the compiler takes `System.Collections.Stack`.
  - The link is true in the configuration that defines it, and is not the binding's fault.

*Undrawn where the compiler binds: 8, all read.* All are DNN's log4net, `PropertiesDictionary` (6) and `ReadOnlyPropertiesDictionary` (2). `PropertiesDictionary.cs` declares its class twice, once under `#if NETCF` and once under `#else`. The reader reads both, finds two declarations, and leaves the name as text. None of the brief's other causes was met:
- a project's reach;
- an inherited nested type;
- `global using`;
- the Compile list.

**What could not be measured.**
- *The framework and packages.* The oracle gives the compiler no framework or package references. "No workspace type" therefore means no workspace type in the project's reach. A workspace type that the real compiler would find ambiguous with a framework type of the same name is bound here as the workspace's.
- *The XML-read projects.* For the 50 projects read from their XML, every condition on a reference is taken as met.
- *Symbols.* The compiler reads one fixed set of symbols, so the 118 DNN places under other symbols have no answer.

**For root's ruling.** The true links lost and the links that should have moved are almost all one cause: the base list's lost qualifier and type-argument count. It has 39 places across five corpora: 10 true links lost, 9 that should have moved, 20 false links still drawn. The smallest case is `B.cs` above. The reader is not mended in this milestone.

## 11. The procedure rules taken out, and the literal design measured

*Added in the evening of 2026-12-03 by the same builder, at root's word. A second independent review ([its record](../csharp-to-procedures-review-2/README.md)) broke "no false line" again in made code, by twelve new means. Root's ruling, by the guide's rule for a guarantee broken twice: mending stops, the rules come out of the reader, and a simpler design is measured first.*

**The design measured.** A line from a C# file to a procedure is drawn only when all of these hold:
- a string literal, whole and uncomposed (regular, verbatim or raw), equals the name of one procedure the scan holds, bound as the SQL reader binds a name (one part to `dbo` or no schema, two parts to that schema);
- it stands where a command's text is set: the first argument of `new …Command(…)` or `new …DataAdapter(…)`, the value given to `CommandText`, or the argument written right after `CommandType.StoredProcedure`;
- the member it is in writes `CommandType.StoredProcedure`.

Nothing is folded, followed or resolved. Its claim is of the text, not of the run: "this file names that procedure where a command's text is set". A procedure created in several scripts, as BugNET's are, is one procedure, and the line goes to each script, as the binding does today.

**On paper, before the reader changed.** [`literal-design.mts`](literal-design.mts) runs the design over the ten checkouts and over the stored forms of the rules as built. [`literal-design-score.mjs`](literal-design-score.mjs) holds it to the three oracles; its result is [`literal-design-score.json`](literal-design-score.json).

| Repository | Hand-read calls | Joined by the rules as built | Joined by the design | Lost against the rules, by cause |
| --- | ---: | ---: | ---: | --- |
| BugNET | 59 | 59 | 0 | 59: a name held in a constant (`SetCommandType(cmd, CommandType.StoredProcedure, SP_X)`) |
| Appleseed | 55 | 49 | 47 | 2: a conditional (`useRecycler ? "A" : "B"`, `filter == "" ? "A" : "B"`) |
| Subtext | 60 | 0 | 0 | none: every name goes through a lambda, and every script writes its schema as a template parameter |
| **All** | **174** | **108** | **47** | **61** |

- **The design joins 47 of the 174, below root's 90.** It was not built.
- **Nothing it would join on the oracles is not a call.** No place on an oracle's sampled lines that is not a call binds.
- **Across the ten repositories, 370 of the 940 lines would stay:** tSQLt's 4 and Appleseed's 366. 570 would go:
  - BugNET's 560, each a constant;
  - Appleseed's 8 through conditionals and 2 through a constant (`StringsGetModulesInPage`).
- **It would draw no line to a file the rules did not.** It would draw 7 more lines to the second `CREATE` of a procedure that one Appleseed script creates twice. That is the same file and is true of the text.

**Both reviews' cases, by the design's own claim.** I ran it over the three fixtures with a regular expression standing in for the SQL reader.
- **Folding, interpolation, helpers and types draw nothing**, as root expected: `FieldHidesType`, `HelperField`, `InheritedMemberHidesOuterConstant`, `InterpolationAlignment`, `ConstantCondition`'s branches, the `Ledger` constants, and the first review's folding and helper cases.
- **Lines true of the text and false of the run**, as root expected:
  - a replaced text (`OverwrittenText`'s first text);
  - a replaced adapter's text;
  - a set-back (`SetBack`);
  - an overridden helper (`OverriddenCallee`'s base);
  - a callee that rewrites its text (`CalleeRewritesText`);
  - `ArityB`'s log helper;
  - a workspace `SqlCommand` reached through a built assembly (`Binary/Site/Report.cs`);
  - the first review's workspace command types (`OwnCommandTypes`).
- **One means where even the text's claim would be false:** a section no configuration compiles, which the shared guard does not see.
  - Each fixture's directive after a form feed, vertical tab or no-break space (`FormFeedProc`, `VerticalTabProc`, `NoBreakSpaceProc`).
  - `#undef DEBUG` (`UndefinedSymbolProc`).
  - `#if DEBUG || true`'s `#else` (`SymbolOrTrueElse`).
  - The literal sits in text that is never code, so the line is false even of the text. The fault is the guard's, shared by every C# reader and by the November rule, not this design's.
- Not read further, since the design was not built:
  - the fixture's regular expression also takes a procedure created only in a comment, so `RvCommentedOut`, `RvBlockCommented` and `RvPrinted` would bind there and not in the reader;
  - the seeded sample of 60 across the ten repositories was not drawn.

**The rules taken out (item 4).** They are deleted from `adapters/csharp.ts`, not disabled:
- the command's own text, `procedureCommands`, with the holder and type tracking;
- `SqlHelper`'s arguments;
- the helper whose body sets a command's type and text, `procedureCallNames` and `calledMethod`;
- the names a member declares, `declaredNames`, with its local constants;
- the conditional's branches;
- the type judged, `namesWorkspaceType`;
- each member's record of the parameters it so sets.

A procedure's bare name, with no SQL verb in its string, now draws nothing and keeps no name. The reader is left with the November rule alone: a string of SQL with a verb.

**Kept, a decision for root.** The constant folding grew deeper for the rules: a constant made of constants, one of a base type, and a stop at a member of that name that is no constant. It is kept, because the November rule, the routes and the configuration keys read through `foldString` too. Taking it out would set them back to the narrower fold of before. It was not measured either way.

**What the standing run said** (`edge-diff.mts`, the rules as built against the reader now, all ten repositories):
- every one of the 940 lines to a procedure is gone: Appleseed 376, BugNET 560, tSQLt 4;
- 95 names kept with no wire are gone: Appleseed 93, BugNET 1, Subtext 1;
- no other line changed.

The oracles' known misses are restated (`scripts/real-repositories/expectations/`): BugNET's 59 and Appleseed's 49 more, each with why. With them, `rescore.mts` finds none broken.

**The cases restated, none dropped.**
- *The first fixture (`procedures`).* Every line the rules joined, and the name they kept, is now `missedSinceTheRulesWentOut`, each an expected failure. Every trap still draws nothing.
- *The first review.* 11 cases changed their `today`. Each must join, so each is now a miss.
- *The second review.* 13 cases changed:
  - `Control` and `LineSeparatorDirective` must join, so they are now misses;
  - 9 false-line cases now hold, since nothing draws the line;
  - the two base cases of the type binding now hold (below).
- Together the three tests hold 50 plain cases and 44 expected failures.

**A declaration of the owner's, not a guess of ours (not built).** The owner may pass a procedure's name through a helper of their own that takes the name alone, like BugNET's `SetCommandType` or Appleseed's `hasPermissions`. Then the honest way to draw that line is for them to say so in `.live-docs.config.json`. For example: `"csharp": { "procedureNameParameters": [ { "method": "BugNET.DAL.SqlDataProvider.SetCommandType", "parameter": "commandText" } ] }`, the method named whole and the parameter by name.

The reader would then draw a line where a call to that method, as the file's directives name it, gives that parameter a whole literal. That is the literal design's claim, with the owner's word standing for the proof the rules tried to make. Two choices follow:
- Should a constant then be read? BugNET passes constants, so without that the declaration joins none of its 59.
- Is a method named whole enough, when an override or an overload stands between?

**The binding's one cause, mended.** `baseListReferences` now keeps the name as written, whole and with its type arguments' count, so a base is bound as a parameter of the same words is. The cases came first, failing:
- four unit cases in `adapters/csharp.test.ts`: the qualified base, beside a parameter and return of the same words; `V<T> : V`; `W<T> : V<T>`; and `Button : System.Web.UI.WebControls.Button`, which must stay text;
- the second review's two base cases (`QualifiedBase`, `Payments`), which now hold.

Graded again by the compiler ([`signatures-graded-after-base-mend.json`](signatures-graded-after-base-mend.json)), the reader before the mend against the reader after it:
- **Removed: 15, each to no workspace type.** These are the base qualified to a framework or package namesake that linked to its own file.
- **Moved: 5, each now to the compiler's file.** These are the generic and non-generic pairs.
- **Added: 19, each to the compiler's file.** These are the 10 true links lost and the 9 that should have moved.
- **Nothing new.** No link is drawn that the compiler does not take, but for the two below, and no type parameter is linked.

All 39 are gone. What remains, every one:
- **Drawn, and false of the default configuration: 2.** log4net's `NDC.cs` `Stack`, through an alias under `#if NETCF_1_0`. The reader reads every branch of a symbol condition. A known miss of the guard's design, not of the binding.
- **Not drawn where the compiler binds: 10.**
  - 8 are log4net's `PropertiesDictionary` and `ReadOnlyPropertiesDictionary`, declared once under `#if NETCF` and once under `#else` in one file, so two are found.
  - 1 is `using static`: DNN `Personalization.GetUserMode()` returning `Mode`. A known miss, with its unit case as an expected failure.
  - 1 is a `using` inside a namespace: Appleseed `AppleseedDynamicModel : DynamicModel` under `using Massive;` in `namespace Appleseed.Framework.DAL`. A known miss, with its unit case as an expected failure.
    - The mend would sit in `containersOf`: look each such directive's name up from its namespace outward, one check per enclosing namespace in the table's `namespacePrefixes`, and take the first that exists.
    - That is no second lookup, but it moves every name such a file resolves, its dependency lines too, not only signatures. It needs its own grading by the compiler, and was left.

**The second review's seven other type means** (its expected failures, left as they are):

| Means | Seen in the compiler's list of six corpora | The mend it would take |
| --- | --- | --- |
| a type parameter taken for a workspace type | none (no type parameter is linked) | hold a member's and a type's type parameters in `containersOf` before any type |
| a nested type inherited from a base the workspace does not declare | none | stop the search at a base outside the workspace when its name is not known, as the compiler cannot see it either |
| a base's private nested type | none | ask a nested type's accessibility in `resolveSegments` |
| an alias read before a nearer namespace member | none | read aliases at their namespace's level in `containersOf`, not before every search |
| an alias outside the namespace block that declares it | none | hold aliases by the namespace they stand in (`FileFacts.aliases` by namespace, as `usingsIn`) |
| `global::` dropped | none | keep `global::` in `identifierChain` and start the search at the global namespace |
| the longest prefix standing for the whole name | none | in `boundReferences`, take a chain only when every segment was used |

"None" means that none of the 2 drawn and 10 undrawn places the compiler disagrees with is of that means. A means that happens to land on the compiler's file would not show.

**The oracle's two corrections, as root ruled.**
- **A reference's folder is found whatever its case, by default.**
  - The fixtures' kept records (`expected/csharp-compiler.json` of `basic`, `estate`, `names`, `rosetta`, `webforms`) were written again. They changed only by each project's new `style`, and no edge moved.
  - Across the six corpora, exactly one reference is found only by ignoring case ([`reference-case.mjs`](reference-case.mjs)): DNN's `DotNetNuke.Instrumentation` to `DotNetNuke.Log4Net`. The default report on the five others cannot change by it.
- **References follow the project's own style.** An SDK-style project compiles against every project its references reach; a classic one against only those it names.
  - The projects by style: DNN 59 SDK-style and 23 classic; tSQLt 4 SDK-style; mojoPortal 25, BugNET 23, Appleseed 32 and Subtext 11, all classic.
  - **No link's grade changed by it.** The 4fd9fd166 reader, graded by the oracle that followed every project's references through, had 22 drawn links the compiler does not take and 29 it binds that were not drawn. Graded by the oracle that follows the style, they are the same 22 and 29.
- *Not rerun:* `npm run oracle:csharp`'s own default report on DNN and tSQLt, whose SDK-style projects now compile against the projects they reach. Its numbers will grow there, by the edges a type two references away makes.

**Commands.**
- The standing run, twice, into a scratch cache: `npm run proof:real-repositories -- --cache <cache> --output <table>`. Once with the rules as built (this branch after the merges) and once after both changes.
- `npm run oracle:csharp -- <cache>/<corpus> --signatures <out>/<corpus>.json` for the six corpora.
- `npx tsx literal-design.mts <cache> <runs> <out.json> <corpus>…` and `node literal-design-score.mjs <out.json> scripts/real-repositories/expectations`.
- `npx tsx grade-signatures.mts <runs before> <runs after> <out> <cache> 20261206 <graded.json> dnn-platform subtext mojoportal bugnet appleseed tsqlt`. Every list was short enough to read whole, so the seed chose nothing.
- `npx tsx edge-diff.mts <runs before> <runs after> <cache> 20261206 0 <out.json>` and `npx tsx rescore.mts <runs after>`.

**Commands refused.**
- A `node -e` that ended with `cd ../../.. && git diff`: the harness could not verify where it ran `git`. I wrote the script to a file and ran it plainly.
- A `git status` chained after `git log` and `npm ci`. Each was run alone.
- A heredoc appending this section. It was written with the file tool.

## 12. The by-name rule: a procedure's name as a plain string

*Added in the night of 2026-12-03 by the same builder, at root's word, after the owner agreed to a line only for what the text literally holds ("Shallow but at least reliable") and asked that how detection works be something a colleague can intuit and write their code toward. No declaration in the configuration is built; section 11's description of one stays an idea.*

**The rule, in one sentence:** *a C# file is joined to a stored procedure when the procedure's name stands as a plain string where a command's text is set, or is the whole value of a string constant.*

It has two positions:
- **The first** is section 11's literal design: a whole string literal as a command's text, in a member that writes `CommandType.StoredProcedure`.
- **The second** is a `const string` field or local, or a `static readonly string` field, whose initializer is one whole string literal. Its line is drawn from the file that declares the constant, and no use is followed.

Both bind as section 11 says. A procedure is one schema and name, `dbo` when none is written, however many scripts create it. A string naming no procedure, or several, draws nothing and keeps no name.

**On paper, before the reader changed.**
- [`literal-design.mts`](literal-design.mts) reads both positions over the checkouts. Its place forms say which: `constant NAME` for the second.
- [`constant-position-score.mts`](constant-position-score.mts) holds them to the three oracles; the result is [`by-name-score.json`](by-name-score.json).

| Repository | Calls | First position, from the calling file | Second position, the constant in the calling file | Second position, the constant in another file the calling file reaches by a C# line | Neither |
| --- | ---: | ---: | ---: | ---: | ---: |
| BugNET | 59 | 0 | 0 | 59: `SqlDataProviderConstants.cs`, from `SqlDataProvider.cs` (51) and `SqlDataProviderIssues.cs` (8), each a peer of one partial class | 0 |
| Appleseed | 55 | 47 | 0 | 0 | 8: the 6 wrapper places and 2 conditionals |
| Subtext | 60 | 0 | 0 | 0 | 60 |
| **All** | **174** | **47** | **0** | **59** | **68** |

- **From the calling file itself, the two positions join 47 of the 174.** Through one more C# line, which the reader already draws, they join 106.
  - I read root's rule as counting a call joined when its procedure's line stands in the file that declares the name the call passes, and the calling file reaches that file. On that reading the rule is met, and it was built. If root reads "join" as from the calling file alone, it is not met, and this section says so.
- **Every constant whose value equals a procedure's name, across the ten repositories, read by hand: 174.**
  - BugNET: 172, every one an `SP_…` field in `SqlDataProviderConstants.cs` under its comment "Stored Procedure Constants". Each is a procedure's name by intent.
  - Appleseed: 2, `StringsGetModulesInPage` in `ModulesDB.cs` and `StringsRbGetPortals` in `PortalsDB.cs`. Each is used as a command's text in its own file.
  - DNN, mojoPortal and Subtext hold no procedure a scan holds by a name a constant equals. The other four have no C# constants that bind.
  - **Not by intent: none.** None of the morning's fifteen Appleseed strings (log text, resource, cookie and state keys) is a constant.
- **A seeded sample of 60** of the 367 places either position would join ([`by-name-sample.mjs`](by-name-sample.mjs), seed `20261207`), each with its source line. 32 are BugNET's `SP_` constants and 28 are Appleseed's command texts. **All 60 are true of the text and procedures' names by intent.**
- **On the oracles nothing joined is a non-call.**

**Both reviews' cases, by the rule's claim** (the fixtures run through the reader).
- *Lines false of the run and true of the text*, each said on its case as `byName`:
  - the constants the folding cases declare (the first review's shadowing, `using static`, inherited and `static readonly` cases; the second review's `FieldHidesType`, `InheritedMemberHidesOuterConstant` and `ArityA`/`ArityB`);
  - the command texts of the helper, command-type and set-back cases (`OwnSqlHelper`, `OwnCommandTypes`, `TwoPathCallee`, `SetBack`, `HelperField`, `CalleeRewritesText`, `OverwrittenText`, `ReplacedSelectCommand`, `OverriddenCallee`);
  - `Binary/Site/Report.cs`.
- *False even of the text*:
  - **The guard's known fault:** a literal in a section no configuration compiles, which the guard does not see (`FormFeedProc`, `VerticalTabProc`, `NoBreakSpaceProc`, `UndefinedSymbolProc`, `SymbolOrTrueElse`).
  - **One fault of the rule's own, in made code:** the first fixture's `Logger.Write(CommandType.StoredProcedure, "Saving")` gives `"Saving"` right after `CommandType.StoredProcedure`, the place the rule takes for a command's text, though a logger sets none. It is held as `knownFaults` and an expected failure.
  - On the ten repositories the third place appears only as `SqlHelper`'s and BugNET's helpers', and no sampled place was of it.
- Restated, no case dropped:
  - the first fixture's joins and misses (`missedByTheByNameRule`: the conditional's two, `NameFirst` and the name kept with no wire);
  - the first review's `today`, 16 cases changed;
  - the second review's `today`, 14 cases changed.
  - The three tests hold 45 plain cases and 40 expected failures.

**Built** (`adapters/csharp.ts`, `procedureNamePlaces`). The rule's sentence is in the head comment and in `openings.mdmd.md`. A unit case holds both positions, a raw string, one procedure in two scripts, and what draws nothing.

**The folding, ruled: back to what `main` folded before the rules.**
- A one-part name is looked up in the enclosing types and a qualified one in the type it names, for a `const string` of literal value.
- The one stop kept is a type that declares a member of that name which is no such constant; it ends the search with nothing.
- Gone: constants made of constants, constants of a base type, and the depth guard.
- No dependency line changed by it on the ten repositories.
- **The reviews' three means of folding, tried through the November rule** (a string of SQL with a verb), each with `main`'s folding. **All three draw a false line,** and each is now an expected failure in `adapters/csharp.test.ts`, a known fault for root to weigh:
  - a field of the enclosing type named as a type of its name (`"SELECT * FROM " + Procs.Load` with a field `Procs` beside a class `Procs`);
  - a member a base outside the workspace declares (`Exception.Message`) hiding an outer type's constant;
  - `Ledger` and `Ledger<T>` taken as one enclosing type.
  - Each case names a table, so that no by-name line can stand in for the fold.

**The `using` inside a namespace, mended** (`usingTarget`, called from `containersOf`). Its name is looked up from that namespace outward, one check of `namespacePrefixes` at each level, as C# does. The unit case came first and failed; it passes now.
- Graded over the six corpora, it changes **one signature link**: Appleseed's `AppleseedDynamicModel : DynamicModel` now links to `DAL/DynamicModel.cs`. That is the file the compiler binds (section 10's grading lists it).
- It changes **no dependency line** on the ten repositories. Against the compiler's default comparison on DNN, the reader's C# file pairs are 20,874 before and after, 20,533 of them the compiler's.

**The oracle's default report on DNN and tSQLt**, rerun with the compiler program before and after its corrections of section 11:
- **DNN.**
  - The compiler's C# file pairs went from 24,837 to 25,160.
  - The pairs both draw went from 20,376 to 20,533.
  - The reader's own went from 498 to 341, and the compiler's own from 4,461 to 4,627.
  - Simple names bound went from 409,254 to 412,125.
  - Among documentation references, the class "the target's project is reached only through another project" (26) is gone, and "the compiler resolves the reference to nothing, and the reader links it" fell from 7 to 2.
  - So 157 of the reader's pairs that the oracle called its own were true, through an SDK-style project's reach.
- **tSQLt:** nothing moved (13 pairs, all both).

**The standing run**, against the run of this branch before these changes (`edge-diff.mts`, all ten):
- 947 lines are added and none removed: Appleseed 380, BugNET 563, tSQLt 4, each to a procedure.
- No other line on any repository changed.
- Against the rules as built (section 9's 940 lines):
  - 372 stay: tSQLt 4 and Appleseed 368;
  - BugNET's 560 now stand as 563 lines from `SqlDataProviderConstants.cs`, not from the calling files;
  - Appleseed loses 8 to its conditionals and gains 12: the second `CREATE` of procedures one script creates twice, and its two constants;
  - the 95 names kept with no wire stay gone.
- The oracles' known misses are restated:
  - BugNET's 59 now say their line stands one step away;
  - Appleseed's by-name entry keeps only the conditional's 2.
  - `rescore.mts`: Appleseed 47 joined, BugNET 0 and Subtext 0 joined, none broken.

**Commands.**
- The standing run three times into a scratch cache:
  - the branch as merged;
  - the rules as built, `adapters/csharp.ts` of `86dee6116` put in place for BugNET, Appleseed and tSQLt and then restored;
  - after these changes.
- `npx tsx literal-design.mts <cache> <runs> <out.json> <corpus>…`.
- `npx tsx constant-position-score.mts <design.json> scripts/real-repositories/expectations <runs> <out.json>`.
- `node by-name-sample.mjs <design.json> <cache> 20261207 60`.
- `npm run oracle:csharp -- <folder> --write`, with each compiler program, for the default reports.
- `edge-diff.mts`, `type-link-diff.mts` and `rescore.mts` as before.

**Commands refused.**
- One chain that swapped the compiler program, ran the oracle and called `git status`. It was written as a script file and run plainly.

## 13. No folding at all, measured; and the same question asked of PowerShell

*Added in the night of 2026-12-03 by the same builder, at root's word, on the branch at `b234bb59c`. Nothing in the product changed: the measurement's one-line switch was taken out after its run.*

### No folding at all

**What was read.** The November rule reads the strings it reads today, and no other:
- every string literal, interpolation or `+` concatenation whose literal text holds a SQL verb (`EXEC`, `INSERT INTO`, `DELETE FROM`, `UPDATE`, `FROM`, `JOIN`, `MERGE INTO`, `TRUNCATE TABLE`);
- a constant's own literal among them, read where it is declared, as it always was.

"No folding" means a name in such a string is never looked up. A concatenation with a name in it draws nothing; its literal pieces, each read on its own, still draw what they name. The switch also took folding away from the routes, the `Table` attribute and the configuration keys, since root's rule takes the folding out whole.

**The run** (`edge-diff.mts`, the merged reader against the same reader with `constantValue` returning nothing, all ten repositories):

| | Lines |
| --- | ---: |
| SQL lines unchanged | all of them; none lost, moved or gained on any repository |
| Route and `Table` lines | none changed |
| Configuration lines lost | 3 |
| Gained | 0 |

The three lost lines are true. Each is a configuration key held in a constant declared in the same file, which no plain position reads:
- DNN `Tests/DotNetNuke.Tests.Integration/Data/PetaPocoDataContextTests.cs` to `Tests/App.config` (`connectionStringName = "PetaPoco"`, read through `ConnectionStrings[connectionStringName]`);
- mojoPortal `mojoPortal.Data.MySql/ConnectionString.cs` to its `app.config`, twice (`AppSettings[writeString]`, `AppSettings[connectionString]`).

**Root's rule says stop.** Three true lines would be lost, not moved, so nothing is built. On the SQL rule alone, folding gives no line on the ten repositories, while the reviews' three means show it can give false ones. A configuration rule of its own shape would carry those three: a key read where it is used, or a constant's whole value read where it is declared. That design is left for root.

### The logger's position (item 3)

Of the 367 real places the by-name rule joins, **none** is of the position "the argument written right after `CommandType.StoredProcedure`":
- BugNET passes constants there;
- Appleseed never writes it.

Across the C# repositories the position holds 274 literals, none binding a procedure the scan holds:
- mojoPortal 269, every one its own `SqlHelper.ExecuteReader(connectionString, CommandType.StoredProcedure, "i7_…", …)` (the data-access helper's shape root expected), whose procedures no script in the checkout creates;
- DNN 4, names with `{databaseOwner}` templates;
- Subtext 1.

**Does the position earn its fault?** The helper shape is real and common: 269 places in one repository, each a procedure's name by intent. The logger's fault was found only in made code. I would keep it, with the fault held as it is.

### PowerShell: a census, nothing built

**Which repositories.** Of the ten, only dbatools and tSQLt hold PowerShell beside SQL that names objects the scan holds. AzureStack-Tools and AL-Go hold PowerShell and no SQL. The others' PowerShell is build scripting that names no object the scan holds.

I did not fetch a public repository nearer the owner's kind of code. Root's gate window was near, and no candidate could be chosen with confidence without a search; I name it as not done.

**How it was counted.** [`ps-census.mts`](ps-census.mts) lexes PowerShell's strings (single quotes with `''`, double quotes with `` ` `` escapes, both here-strings, comments skipped). It keeps every string that names a procedure, table or view the scan holds, whole or inside SQL with a verb, by the position it stands in, with what the PowerShell reader draws today.

| Repository | Form | Position | Places | Drawn today | Three examples |
| --- | --- | --- | ---: | ---: | --- |
| tSQLt | inside SQL with a verb | a hashtable's `Query = "…"` or a function's argument | 16 | 0 | `Query = "EXEC tSQLt.Reset;"`; `RunCommand = "EXEC tSQLt.SetVerbose @Verbose = 1;EXEC tSQLt.RunNew;"`; `Copy-SQLXmlToFile … "EXEC [tSQLt].[XmlResultFormatter]"` |
| tSQLt | a bare name | an argument of `.Replace(…)` | 1 | 0 | `.Replace("tSQLt_testutil.CreateBuildLog", …)` |
| dbatools | inside SQL with a verb | `$dbSQL = "SELECT … FROM tempdb.[STIG].[…]"` | 5 | 0 | `$serverSQL = "SELECT 'SERVER LOGINS' … FROM tempdb.[STIG].[server_role_members]"` |
| dbatools | a bare name | `[ValidateSet(…)]`, `-in`, `-contains`, `-eq`, `Should -Be`, `@{ procName = … }` | 31 | 0 | `[ValidateSet('IndexOptimize', "DatabaseBackup", …)]`; `Where-Object Name -in 'CommandExecute', …`; `$results.Name \| Should -Be "CommandLog"` |

**What the PowerShell reader draws today: nothing**, for every one of the 53 places. It reads no string as SQL and no string as a name.

**A proposal, not built.**
- *One sentence:* "A PowerShell script is joined to a procedure, table or view when a string of its own holds SQL with a verb naming it, or holds the procedure's name where a command's text is set (`$cmd.CommandText = 'usp_X'` in a script that sets `CommandType` to `StoredProcedure`)."
- *The first position*, the November rule's twin, joins all 21 SQL places above. By reading every one, each is the object's name by intent and true of the text. Writing toward it (an `EXEC dbo.usp_X` in the query, not a name built at run time) makes a script plainer.
- *The second position* joins none here. Neither repository sets a command's text to a bare name, which is the owner's kind of code ("a bunch of SP names just by string name"). It is measured at zero and would be measured again on code of that kind.
- **A bare name anywhere else must not be read.** Every one of dbatools' 31 bare names is a parameter's allowed value, a comparison or a test's expected value, not a call. A rule reading bare names wherever they stand would draw 31 unintended lines out of 32 bare names.

### Verification and commands
- `npm run proof:real-repositories` was run twice into a scratch cache: once as merged, once with the one-line switch (an environment variable read in `constantValue`). The switch was taken out with `git checkout HEAD --` on that one file.
- Then `edge-diff.mts` (seed `20261208`, no sample), `literal-design.mts` and `ps-census.mts`.

**Commands refused.**
- A `for` loop with `find` and `grep -v '/.git/'`, refused as naming git. The census script replaced it.
- A `sed -i` that inserted the switch, chained with a print. It was made with the file tool.

## 14. Folding out of SQL strings, and PowerShell reads its strings of SQL

*Added in the night of 2026-12-03 by the same builder, at root's word. The cases were written in the gate's quiet window, and everything was run after it.*

**One function for a string of SQL, shared by both readers.** `sqlStringObjects` in `openings.ts`, with `SQL_STRING_VERB`, takes a string as its own literal pieces, with a hole for each part the language fills in when it runs.
- A hole is never resolved. A name a hole touches (`Orders_{x}`, `{x}.Orders`) is no name.
- A string with no SQL verb in its own text is not read.
- Names are bound as before (`bindSqlName`).

The shared part ends at the pieces. Each reader makes its own:
- C# from its string parts: a literal, an interpolation's expression, a concatenated name.
- PowerShell from its literal: quotes off, `""` and backtick escapes read, here-strings' lines kept, `$var` and `$(…)` as holes.

What to do with a name nothing declares is each reader's own choice:
- C# keeps one, but only from a string with no hole. An interpolated English sentence reads like SQL around its holes, and its words are no names.
- PowerShell keeps none, since a script's messages are English.

**C#: no folding, but for one place.** At first no constant was folded into anything, by root's ruling on section 13. The gate then found a true line lost, and root ruled the one place a name is read (below).
- SQL strings, configuration keys, routes and `Table` attributes are all read from their own text.
- `constantValue`, `foldString` and the types' table of constants are deleted.
- The three folding cases of section 12 are plain cases now.

**The configuration key's constant position.** It was measured first, by root's count. [`config-constants.mts`](config-constants.mts) finds every C# string constant whose whole value, without regard to case, equals a setting, connection string or WCF endpoint a configuration file of the scan declares. Across the ten repositories there are **six, each read by hand, every one a configuration key by intent, none unintended**:
- DNN: `connectionStringName`/`ConnectionStringName = "PetaPoco"` in `PetaPocoDataContextTests.cs`, `PetaPocoIntegrationTests.cs` and `PetaPocoRepositoryTests.cs`, each given to `PetaPocoDataContext` or `Database`.
- mojoPortal: `connectionString = "MSSQLConnectionString"`, `"MySqlConnectionString"` and `"PostgreSQLConnectionString"` in the three data projects' `ConnectionString.cs`, each read through `AppSettings[...]` or `ConnectionStrings[...]`.

So it is built: such a constant is that key where it is declared.

**A correction to section 13.** Of the three configuration lines no folding would lose, only DNN's is true: `Tests/App.config` declares `PetaPoco`. mojoPortal's two went to `mojoPortal.Data.MySql/app.config`, which declares neither key, because the configuration rule draws to the nearest configuration file. One key, `MySqlConnectionString`, is declared in `Web/Web.config`, and the other, `MySqlWriteConnectionString`, in no file the scan holds. With the constant position:
- DNN's line stands, and two more PetaPoco test files gain the line their constants hold;
- `MySqlConnectionString` keeps its line, to the nearest file as the rule always drew it;
- the `MySqlWriteConnectionString` line is gone, since no configuration file declares it.

**A route held in a constant** (`$"{Receipts}/{id}"`, `Receipts = "api/receipts"`) is a known miss, an expected failure in `csharp.test.ts`. A URL made only of holes now names no route; it did when it was a kept name `GET {}/{}`. On the ten repositories no route line changed.

**PowerShell, built** (`adapters/powershell.ts`, `sqlDependencies`): *a PowerShell script is joined to a procedure, table or view when a string of its own holds SQL with a verb naming it.*
- The fixture `tests/integration/programs/powershell/sql-strings/` was written first and seen failing against the reader as committed. The lines that must be drawn were missing, and the known fault passed.
- It holds forms modelled on the census, and every bare-name form that must draw nothing (`ValidateSet`, `-in`, `-contains`, `-eq`, `Should -Be`, a hashtable value, `.Replace`), a variable inside the string, comments, and English with no object of that name.
- Its known fault is English that names a table the scan holds ("Update Shipments from the old list"; its table was first named Orders, and renamed so that no other fixture's SQL in this repository joins to it).
- The `CommandText` position is not built until it is measured on code that writes it.

**The standing run** (`edge-diff.mts`, the merged reader against the reader after these changes, all ten repositories): every line gained was read.
- **PowerShell, 18 lines:**
  - tSQLt: 14, its build scripts' `EXEC tSQLt.Reset`, `tSQLt.SetVerbose`, `tSQLt.RunNew`, `[tSQLt].[XmlResultFormatter]`, `tSQLt.SetSummaryError` and five `tSQLt_testutil` procedures;
  - dbatools: 4, `Get-DbaUserPermission.ps1`'s queries of the four `STIG` views in `bin/stig.sql`.
  - These are the census's 21 places, as distinct lines. No other PowerShell line was gained.
- **C#, 18 lines:**
  - DNN: 2, the PetaPoco constants above.
  - mojoPortal: 16, from interpolated SQL in three files. It now names its tables (`mp_Pages`, `mp_ModuleDefinitions`, `mp_ModuleSettings`, `mp_Sites`) in the legacy create scripts of each dialect, as a string with no hole always did. Each is true of the text, which holds the name whole beside the holes.
    - My handback called the holes "only a separator or a parameter". Read again, they are a separator, a sort direction, an `OFFSET` clause and, in one place, a whole sub-query. Two of them, quoted:

    `Plugins/SuperFlexi/SuperFlexiData.MySql/DBItems.cs`, `GetForDefinition`: the holes are a sort direction and an `OFFSET` clause; the table is written whole.
    ```csharp
    string sqlCommand = $@"
        SELECT i.*, ms.SettingValue AS GlobalViewSortOrder, Count(i.*) AS `TotalRows`
        FROM `i7_sflexi_items` i
        LEFT JOIN mp_ModuleSettings ms ON ms.ModuleGuid = i.ModuleGuid
        WHERE DefinitionGuid = ?DefGuid AND i.SiteGuid = ?SiteGuid AND ms.SettingName = 'GlobalViewSortOrder'
        ORDER BY GlobalViewSortOrder {sortDirection}, i.ModuleID {sortDirection}, SortOrder {sortDirection}, CreatedUtc {sortDirection})
        LIMIT ?PageSize {(pageNumber > 1 ? "OFFSET ?OffsetRows" : string.Empty)};";
    ```

    `mojoPortal.Data.MSSQL/dbSiteSettings.cs`, `GetSiteIdByFolder`: the hole is a whole sub-query, held in a variable whose own text names `mp_SiteFolders`. The line drawn is to `mp_Sites`, which the string itself names twice. The sub-query's table is read only where its own string stands.
    ```csharp
    var sqlCommand = $"""
        SELECT COALESCE(
            ({siteFoldersSelect}),
            (SELECT TOP(1) SiteID FROM mp_Sites WHERE IsServerAdminSite = 1 ORDER BY SiteID),
            (SELECT TOP(1) SiteID FROM mp_Sites ORDER BY SiteID)
        ) AS SiteID
        """;
    ```
    The third file, `mojoPortal.Features.Data.MySql/Blog/DBBlog.cs`, has a separator as its hole: `GROUP_CONCAT(c.Category SEPARATOR '{UnitSeparatorExtensions.UNIT_SEPARATOR}')`.
- **Lost, 1:** mojoPortal's `MySqlWriteConnectionString`, said above.
- The first after-run also kept 28 names with no wire. They were words of interpolated sentences ("please", "a", "sending", "page"), plus a few real names inside holed strings (`ItemsToGet`, `i7_sflexi_field`). The rule that keeps a name only from a string with no hole took them out. The second run of DNN, mojoPortal and BugNET finds the same 18 C# lines gained and the same one lost, and **no name gained**.

**What the gate found: a true line lost in the estate scanned in parts.** `safe:commit` failed on `estate.test.ts`: scanned as seven things, the estate lost `payments -> sqlserver . dbo.usp_PostPayment (procedure) [contract]`.
- `PaymentService/Data/PaymentsContext.cs` declares `const string PostPaymentProcedure = "dbo.usp_PostPayment"` and runs `"EXEC " + PostPaymentProcedure + " @AccountNumber, @Amount"`.
- With the constant folded, the string kept `dbo.usp_PostPayment` as a name with no wire, and the join of separate scans matched it to the SQL Server's scan.
- With no folding, the string names nothing.
- The by-name rule's constant position sees the constant, but it joins only a procedure its own scan holds and keeps no name, so scanned alone the payments service draws nothing.
- The ten repositories could not have shown this, since none is scanned in parts. Root's rule, "no true line lost but by moving", held folding back.

**Root's ruling: the one place a name is read.** *Inside a string of SQL, a constant the same class declares is read with its value* (`ownConstantValue`). A hole that is a single identifier is read with a constant's value when both hold, each checked on the syntax of the one file:
- The identifier names a `const string` of whole literal value declared in the body of the innermost type that encloses the use. An outer type's, a base's, and a constant reached through a qualified name do not count. Two types of one qualified name in the file, such as `Ledger` and `Ledger<T>`, have their constants read by neither.
- Nothing else in the file declares that identifier (`declarationCounts`): no parameter, local, local function, field, property, method, pattern, lambda or query variable, and no type or member of a nested type. A declaration under `#if` and another under `#else` are two.

Every false line the reviews drew through folding came through a qualified name, an outer type or an inherited member, and this excludes each by construction. The one thing that could still make it false, a nearer declaration of the same name, is excluded by the second condition, without resolving anything. Configuration keys, routes and `Table` attributes stay as built: read from their own text, and from a constant where it is declared.

The cases are plain cases in `adapters/csharp.test.ts`. I wrote the reading first and the cases after it in this round; the case that failed first was `estate.test.ts`.
- The estate's shape is kept as a name when no scan of its own holds the procedure, and joined when one does.
- Each of these draws nothing: a parameter, a local, or a lambda's implicit parameter of the constant's name; a nested type using an outer type's constant; a type whose base has a member of that name; a qualified name; and the constant declared twice under `#if` and `#else`.
- The reviews' three folding cases stay plain.
- `estate.test.ts` passes.

**Larger than this milestone, written down and not built: the by-name rule across scans.** The by-name rule joins only a procedure its own scan holds and keeps no name, so a workspace scanned in parts joins nothing across scans by it, in either position.
- *Where a command's text is set:* the place is strong evidence that the string is a procedure's name. Of the 274 real literals standing right after `CommandType.StoredProcedure`, 269 are procedure names by intent (section 13), and the command and adapter places are of the same kind. Keeping the name as an opening when no procedure of the scan matches would take one change: draw the name with no wire, as a string of SQL does, so that the join of separate scans can match it. The cost is a kept name for every literal there that is no procedure's, and the census of section 11 found none on the oracles.
- *A constant's whole value:* its place says nothing of what it is. Most constants are no procedure's names, and keeping each as a name would fill the map with words. Joining it across scans would need the constant's value carried as a fact of the stored form, such as a file's string constants, with the join of scans matching them against the other scans' procedures, the same way it matches names today. That is a new fact in the stored form, and a decision for root.

**Commands.**
- The standing run into a scratch cache: once with the reader as committed, once after the changes, and once more for DNN, mojoPortal and BugNET after the names rule. After the ruling, the same scratch was removed, and the standing run was run again from a fresh cache, before and after.
- `edge-diff.mts` (seed `20261209`) and `config-constants.mts`.
