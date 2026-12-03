# An adversarial review of the C# reader's three procedure rules

Historical: a review of 2026-12-03, made by a builder (Claude Opus 5.5) for the root (Claude Fable 5.2), on a worktree reset to `971a3f1f2`, the tip of the branch that built the rules and was not merged. No reader changed. It reviews R1, R2 and R3 of [the measurement of the same day](../csharp-to-procedures/README.md), section 7, as built in `packages/engine/src/live-docs/adapters/csharp.ts`. What it finds comes back as cases: the fixture `tests/integration/programs/csharp/procedures-review/`, its cases written by hand in `expected/review-cases.json`, and `tests/integration/live-docs/procedures-review.test.ts`.

## In short

- **False wires: 14 cases, by 9 means, none of them through a comment or a string.** Every case is made code; none of the 88 real lines read was false (section 4), and I did not search the ten repositories for each means. The guarantee of 2026-11-21 holds against comments, documentation comments, strings of every kind and `#if false`. It does not hold against two other sections no configuration compiles: the `#else` of `#if true`, and `#if !true`. That gap is in the guard of 2026-11-21 (`withoutFalseSections`), which these rules now turn into lines to procedures.
- **Missed: 8 cases a contract promises.** Named arguments; constants the compiler folds but the reader does not; and a wrapper reached through a cycle, whose answer depends on which wrapper is asked about first.
- **One gap between the contract and the reader.** A command set to a stored procedure, then set back to text, has its later text joined.
- **On real code: 88 lines read by hand, 88 true.** The standing run at `971a3f1f2` gives the builder's numbers: 940 lines from C# to a procedure (Appleseed 376, BugNET 560, tSQLt 4), and the oracles at 59 of 59, 49 of 55 and 0 of 60, none broken. No file gained a line without a command, no call was joined to two schemas, and the one test-like file is tSQLt's own facade. See section 4.
- **One false line outside these rules, met by the way.** A public parameter of ADO.NET's `CommandType` is linked to any workspace type of that simple name, even a private nested enum in another namespace. This fixture's enum drew such a line from the builder's own fixture (`procedures/App/Logging/Logger.cs`), committed with the regenerated docs, and a case holds it (section 6).

## 1. False wires, the smallest code that draws each

Each case creates the decoy procedure in a script of its own (`Database/dbo.<name>.sql`), so a line to that script is the lie.

| # | Rule | Smallest code | What the compiler does |
| ---: | --- | --- | --- |
| 1 | all | `#if true` … `#else` `new SqlCommand("X", c) { CommandType = CommandType.StoredProcedure };` `#endif` | skips the `#else` section unlexed |
| 2 | all | `#if !true` … the same … `#endif` | skips it: `!true` is false in every configuration |
| 3 | all (folding) | `const string Report = "X";` then, in a method, `string Report = Choose(); new SqlCommand(Report, c) { CommandType = … };` | `Report` is the local |
| 4 | all (folding) | `const string Step = "X";` then `foreach (var Step in steps) new SqlCommand { CommandText = Step, CommandType = … }` | `Step` is the loop's variable |
| 5 | R3 (folding) | `const string Export = "X";` then `string Export = "Export" + region; Run(Export);`, `Run` a wrapper | the wrapper is given the local |
| 6 | R3 | `Run(note: "X", procedure: "Y")`, `Run(string procedure, string note)` a wrapper | runs `Y`; the reader reads `X`, the first written |
| 7 | R3 | `void Audit(string reason) => Run(note: reason, procedure: "Y");` and `Audit("X")` | `reason` is the note; the reader takes `Audit` for a wrapper of its first parameter |
| 8 | R1, R3 | in a method, `Run("X"); void Run(string message) => Trace.WriteLine(message);`, the class also having a wrapper `Run(string procedure)` | the local function hides the method |
| 9 | R1, R3 | `Action<string> Execute = Trace.WriteLine; Execute("X");`, the class also having a wrapper `Execute(string)` | the local variable hides the method |
| 10 | R1, R3 | `base.Exec("X")` in a class whose own `new Exec(string procedure)` is a wrapper and whose base's `Exec` writes a trace | `base.` skips the class's own members |
| 11 | R1 | the workspace's own `static class SqlHelper { static void ExecuteNonQuery(string name, CommandType type, string category) { Trace… } }` and `SqlHelper.ExecuteNonQuery("Main", CommandType.StoredProcedure, "X")` | the call runs the workspace's method, which runs nothing |
| 12 | R2 | the workspace's `enum CommandType { Shell, StoredProcedure }`, `job.CommandText = "X"; job.CommandType = CommandType.StoredProcedure;` on a `Job` | `job` is no ADO.NET command |
| 13 | R2 | the workspace's own `class SqlCommand`, `new SqlCommand("X") { CommandType = CommandType.StoredProcedure }` | not ADO.NET's `SqlCommand` |
| 14 | R1 | `static void Configure(IDbCommand c, CommandType t, string text) { if (t == CommandType.Text) c.CommandText = text; else Trace.WriteLine(text); }` and `Configure(c, CommandType.StoredProcedure, "X")` | with `StoredProcedure` the text never reaches the command |

Why each happens, in the reader:
- **1, 2.** `withoutFalseSections` writes over a section only when its condition is the literal `false`; its own comment gives the reason, "no configuration compiles it", which is as true of these two.
- **3 to 5.** `constantValue` looks a one-part name up among the enclosing types' constants, and never asks whether a local, a loop variable or a lambda's parameter of that name stands nearer. `recordProcedures` keeps only the member's own parameters out of folding (`isParameter`). This was so for SQL strings before today; the rules carry it to bare names.
- **6, 7.** `procedureInvocations` drops an argument's name and keeps the order written. The callee's parameter names are known (`writtenParameters`), so the mend is to place each named argument at its parameter.
- **8 to 10.** `calledMethod` starts at the enclosing type for every call with no receiver, and for `base.` too. A local function or a local variable of the name is not looked for, and `base.` does not skip the type's own level.
- **11.** `SqlHelper` is known by the last part of its receiver's name. The workspace's own `SqlHelper` is in the type table, and its body could be read as any workspace method's is.
- **12, 13.** `isStoredProcedureType` matches the text `CommandType.StoredProcedure`; the statement form `x.CommandText = …` takes any holder, and `COMMAND_TYPES` is a set of last names. The contract says "a constructed type resolving to `System.Data`".
- **14.** A parameter counts as text when the body assigns it to `CommandText` anywhere, under any condition.

Two searches of the ten repositories' C# found neither of the likeliest means: no named argument called `commandText`, `commandType`, `spName` or `procedureName`, and no `#if true` or `#if !true`. How likely each is in the owner's code is a judgment, not a measurement: named arguments are the likeliest, legal in C# 4 and up and common in newer code; shadowing a `const` needs a local spelled with the constant's capital, rare in house style; `#if true`/`#else` is a toggle legacy code does keep; the rest need a name chosen to collide.

## 2. Missed, where the contract promises a wire

| Case | Why it is missed |
| --- | --- |
| A wrapper's procedure given by a named argument after another; a literal given by name beside a parameter handed on | the argument order, as in 6 and 7 |
| `SqlHelper.ExecuteNonQuery(connectionString: …, commandText: "X", commandType: CommandType.StoredProcedure)` | `procedureArgument === 1` is counted in written order |
| `const string Concatenated = Schema + "X";` | a `const` is held only when it is one literal (`visitMember`) |
| a `const` of the base class, named unqualified | `constantValue` looks in the enclosing types, not their bases |
| `const string local = "X";` in the method | local constants are not read |
| a `const` brought in by `using static` | `constantValue` does not look in `using static` types |
| `Ping(name)` hands `name` to `Pong`, and `Pong` runs it or hands it back | `procedureParametersOf` caches the answer for `Ping` that it computed while `Pong` was open. Which wrapper is asked about first decides it: swapping the two calls in `MutualRecursion.cs` joined both. The cache lives for the process, keyed by member, so across files the order the scan reads them could decide it too. |

The contract's word for R1 and R3 is "a string literal, or a `const` string expression the compiler folds"; the last four are such expressions.

## 3. The reader against its own contract

- **The type set back to text.** `SetBack.cs` sets a command to `StoredProcedure`, runs it, sets it to `Text` and gives it a new bare name. The reader joins both names: a command is "set to a procedure" if any assignment in the member sets it, whatever comes after. The rules' own fixture holds that a command of type text names no procedure (`TextOnly`, `TwoCommandsText`).
- **That trap is stricter than SQL Server.** A batch whose first statement is a procedure's bare name runs the procedure (Transact-SQL's `EXECUTE`: the keyword may be left out when the call is the batch's first statement). So `new SqlCommand("GetOrder", c)` of type text calls `GetOrder`. Leaving it out is a miss, never a lie; it is the reason the set-back case is not ranked a false wire.
- **The reader's comment says "Microsoft's `SqlHelper`"; the code takes any receiver whose last name is `SqlHelper`.** False wire 11.
- **The comment says R2's command is ADO.NET's; the code takes a type's last name, and any holder in the statement form.** False wires 12, 13.

## 4. Real code, read by hand

- **The run.** `npm run proof:real-repositories` at `971a3f1f2`, fetched afresh into a scratch cache, scanned all ten corpora: BugNET 59 joined, 0 known misses, 0 broken; Appleseed 49 joined, 6 known misses, 0 broken; Subtext 0 joined, 60 known misses, 0 broken.
- **The lines.** [`sample.mts`](sample.mts) reads each corpus's stored form and keeps every line from a `.cs` file to a symbol of kind `procedure` in a `.sql` file: 940 lines (Appleseed 376, BugNET 560, tSQLt 4). That is the builder's count of lines the rules added, and none of the 940 comes from an `EXEC` string, so all are the rules'. It sorts them by the form at the call site:

  | Corpus | Form | Lines | Read |
  | --- | --- | ---: | ---: |
  | Appleseed | data adapter's constructor (R2) | 26 | 26 |
  | Appleseed | `CommandText =`, statement, initializer or conditional (R2) | 36 | 20 |
  | Appleseed | command's constructor (R2) | 314 | 24 |
  | BugNET | `SetCommandType(…, CommandType.StoredProcedure, SP_…)` (R1) | 560 | 14 |
  | tSQLt | `cmd.CommandText =` (R2) | 4 | 4 |

  The weights lean away from the forms the builder's sample read most (BugNET's helper, Appleseed's constructor). The seed is `20261204`, against the builder's `20261203`.
- **How each was read.** [`verify.mjs`](verify.mjs) printed, for each line, the `CREATE PROCEDURE` line in the target script and the call site's lines up to where the type is set. I read each; where the printout did not settle it, I opened the file. The printout is [`reading.txt`](reading.txt), and the sample with its source lines is [`sample.json`](sample.json).
- **What the reading found.** 88 of 88 true: each call site's command is set to `CommandType.StoredProcedure`, and each script creates that procedure. Three things looked doubtful at first, and each was true:
  - For 16 of the 88 lines, the script creates the procedure only inside `EXEC dbo.sp_executesql @statement = N'CREATE PROCEDURE …'`. That is a real creation, and the SQL reader reads it as SQL (for example `2.0.0.1881_MembershipRoleProviders.sql:366`, `aspnet_Membership_GetUserByName`).
  - `WhosLoggedOnDB.cs:42` and `:93` set the type before the text, on one command used twice (`sqlComm1`), so both texts run as procedures.
  - BugNET's constants live in `SqlDataProviderConstants.cs`, a partial peer, and the calls in `SqlDataProvider.cs`. `SetCommandType` (`SqlDataProviderHelpers.cs:238`) assigns its third parameter to `CommandText`. The printout's windows for #71 to #73, #78, #82 and #83 point at the constants file's line numbers, a fault of my script, so those six were read at the call lines `sample.json` lists (2645, 566, 835, 865, 1812, 989).
- **The lines that should worry.** None was found:
  - no file gained a line though it holds no `CommandType.StoredProcedure`;
  - no call joins procedures in more than one schema, counting one written with no schema as `dbo`'s;
  - one test-like file has lines: tSQLt's `TestDatabaseFacade.cs`, the framework's own CLR code, which runs `tSQLt.Fail` and the like. True.
- **One procedure, several scripts.** Appleseed's `rb_GetMonitoringEntries` is joined from `Utility.cs` to three scripts, and BugNET's procedures to their database project and their install and upgrade scripts. That is the "every script that creates it" choice the measurement named, not a lie.
- **Appleseed's uncompiled twin.** `Security - No Corta Sesion.cs`, which the `.csproj` does not compile, holds two stored-procedure commands but draws no procedure line: its calls go through the ambiguous `PortalSecurity`.

## 5. Attacked, and not broken

Each is a case that holds today, kept as a guard:
- a command, a wrapper call and a `SqlHelper` call inside `#if false`;
- every form in a line comment, a block comment, a documentation comment's `<code>`, and between a constructor's arguments;
- every form held in a regular, verbatim, interpolated and `const` string that is only printed;
- a `static readonly` field (not folded, rightly: its static constructor may change it);
- a name written with a unicode escape (joined, rightly);
- a wrapper that changes its parameter by `+=`, by `??=` and a conditional, through `ref`, and inside a lambda (none followed);
- a procedure a script "creates" only in a comment, a block comment or a printed string (kept as a name, no wire);
- a one-part name of `dbo`'s table and another schema's procedure (joins neither, kept as a name);
- a name that differs by case alone (joins, as SQL Server's default, case-insensitive collation runs it).

Read and not made a case: sibling blocks and lambdas that reuse a command's variable name, a field and a local of one name, a loop that makes a new command each turn, `using` declarations, the type set from a variable. The reader's keying by name can join a text to the wrong command's type there, but the text is still a bare name a command runs, which SQL Server runs as the procedure; so no lie is drawn. Overloads by type with one count, optional and `params` parameters were read in `calledMethod`: where more than one overload fits, nothing is joined.

## 6. Remarks

- **A false line of the type reader, outside these rules.** A public method's Parameters line links its parameter's type by its simple name, to any workspace type of that name, even a private nested enum in a namespace the file does not import. `Audit.Record(CommandType type, …)`, with `using System.Data`, links to `Scheduler`'s private `CommandType`. The same line appeared on the builder's `procedures/App/Logging/Logger.cs` when this fixture was added. It is committed with the regenerated docs, as the generator writes it, and a case (`false line`) holds it. The reader's own comment on `parameterShape` says it "resolves no parameter's type", but that is about comparing documentation references; this one is a line on the map.
- **A name with a database part binds to this workspace's procedure.** Tried, then taken out of the fixture: `"Archive.dbo.X"` joined `dbo.X`'s script. The reader cannot know whether the workspace's scripts are the `Archive` database's. The binding (`bindSqlName`) is the one the `EXEC` rule shares. A question for the owner, not a case.
- **A name that differs by case alone joins.** Under a case-sensitive collation the call would fail rather than run the procedure; the line would then claim a call that errors. Kept as a trap that pins today's behaviour, which matches the default collation.
- **SQL Server's own procedures are kept as names** (`sp_helptext`), shown as procedures the workspace does not hold.
- **A file the project does not compile is read.** An old-style `.csproj` lists what it compiles. The reader reads no such list, so a stale `.cs` file left beside the compiled one draws its lines too. The measurement met one such pair in Appleseed (`PortalSecurity`). This is not new to these rules.
- **Calls on another type are not followed**, so `DbHelper.SetCommandType(cmd, CommandType.StoredProcedure, "X")`, a static helper on its own class, joins nothing. The contract says so; it is likely the commonest miss in code shaped like the owner's.

## 7. Judgment, rule by rule

None of the false wires is a comment or a string, and none was among the real lines read. But every one is a guess about meaning made from syntax, the class of fault the rules were meant to avoid. Each has a mend that stays within reading the file once.

- **R2, the command's own text: can become the product with named changes.** It is the rule that matters for Appleseed's shape, and on real code it read true 74 times of 74 (Appleseed 70, tSQLt 4).
  - Take a command only when its type is ADO.NET's: the constructed type, or the holder's declared type in the statement form, does not resolve to a workspace type (12, 13).
  - Do not fold a name a local, a loop variable or a lambda's parameter of the member declares (3, 4).
  - Mend the guard so that the `#else` of `#if true` and `#if !true` are written over (1, 2). The guard belongs to all readers, so this is not R2's alone.
  - The set-back case is a contract question, not a lie. Either let a later `CommandType = Text` end the procedure, or say that a bare name of type text is also a procedure call, as SQL Server runs it.
- **R1, the argument after `CommandType.StoredProcedure`: can become the product with named changes.** BugNET's 560 lines rest on it, and its 14 sampled lines read true.
  - Place named arguments at their parameters (the `SqlHelper` miss, and the same fault as 6, 7).
  - Do not take a workspace type named `SqlHelper` for Microsoft's: read its method's body as any workspace method's (11).
  - Find a call's method as the compiler does: a local function or a local variable of the name first (8, 9), and `base.` skips the type's own level (10).
  - Count an assignment to `CommandText` only when it is not under a condition on the type (14), or accept that case as a named risk.
- **R3, the wrapper: not as it stands.** It joins nothing more on the ten repositories, so holding it back loses no line there, and it carries the most means of a lie: named arguments (6, 7), locals hiding methods (8, 9), `base.` (10), and a cache whose answer depends on which wrapper is asked about first (the cycle). With those mended, and the cache computed after its cycle closes, it can come in. Its own trap `HasArchived` and this review's `ChangedParameters` show the "unchanged" check holds.

## Commands refused

None. Every command ran. Three were plain `node` and `npx tsx` runs of scripts in my scratch folder, none naming git: one wrote 38 of the fixture's three-line procedure scripts, one wrote the Purpose of the 64 new Live Docs in place of their pending line, and the third sampled the stored forms. The brief asked for edits with the file tools; those two writes were done by a script for their number, and each result was read back.
