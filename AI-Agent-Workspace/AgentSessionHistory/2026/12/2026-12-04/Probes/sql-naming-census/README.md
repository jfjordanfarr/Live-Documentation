# How real code names SQL, and what share the readers can join without a false line

Historical: a census of 2026-12-04, made by a builder (Claude Opus 5.5, label `census`) for the root (Claude Fable 5.2), on a worktree reset to `2b6ea2b3e`. It answers the owner's ask of that day ([the day's record, turn 1](../../2026-12-04.1.record.md#turn-1)): find public projects, legacy ones included, that show the different ways code names SQL, and measure what proportion of those ways the readers can pick up "without sacrificing on accuracy", and which are "plausibly right" but uncertain, the ones the owner is mulling asking a person to confirm in the World Map. It builds on [the measurements of 2026-12-03](../../../2026-12-03/Probes/csharp-to-procedures/README.md) and does not rebuild what was taken out there (no name is followed through code).

## In short

- **23 public repositories were read**, 16 chosen for PowerShell and 7 for legacy .NET, beside the 4 of yesterday's measurement that graded the mend. Their commits are in section 1.
- **Where code names an object its own scan creates, in a place that names SQL** (a string of SQL, a command's text, a designer file's mapping): **2,231 places**.
  - **Joined by today's readers: 1,658 (74.3 %).** Of these, **12 are false**: English sentences whose words read as SQL (section 4).
  - **Added by today's mend: 415 (18.6 %)**, every one read or sampled by hand and true of its text: Enterprise Library's `GetStoredProcCommand` (403), Dapper's calls that pass `CommandType.StoredProcedure` (11), a program's top-level statements (1). Joined after the mend: **2,073 (92.9 %)**.
  - **Certain from the text and not built: 137 (6.1 %)**, all in designer files no reader reads: typed DataSets' `.xsd` (42), LINQ to SQL's `.dbml` (53), Entity Framework's `.edmx` (42).
  - **Plausible, uncertain: 13 (0.6 %)**: a table's name in a constant, a function called as a procedure, Entity Framework's function imports, names in `.config` values.
  - **Not read at all: 8 (0.4 %)**, all VB.NET, which the engine has no reader for.
  - Enterprise Library's own test suite is 1,606 of the 2,231. Without it: 625 places, 455 joined before (72.8 %), 467 after (74.7 %), 137 certain and not built (21.9 %).
- **Beside those, 1,666 bare names** (C# and PowerShell) equal an object the scan creates and stand anywhere else. A seeded sample of 40 (drawn from 1,639 of them, before dbatools' and tSQLt's were counted) read by hand: **8 are a use of the object** (7 only through a variable, which no rule follows), 3 an ORM mapping, 3 a migration, **26 no use at all** (24 of them an in-memory DataSet table's name). These are what a rule reading bare names anywhere would draw: about four false lines in five.
- **PowerShell rarely names an object its own repository creates.** Of the PowerShell places that name SQL, 171 name an object of the same scan, 1,895 name a name no script of the scan creates and 887 the engine's catalog. The owner's kind of script (a procedure called by its name) was met in two repositories, 8 places, each a procedure's name by intent, **none** created by a script of the same repository. So for PowerShell the join across separately scanned parts matters more than the brief supposed (section 6).
- **No `.sql` file is run by a path the text alone fixes.** 88 places hand a `.sql` file to `Invoke-Sqlcmd -InputFile` or `sqlcmd -i`; every one builds the path at run time (`Get-Location`, a parameter, a variable set in another file, a loop over `Get-ChildItem`). Not built.
- **Today's readers draw false lines on real code**, which the reviews of 2026-12-03 found only in made code:
  - dbops: **72 false lines** from 11 PowerShell test names and messages ("… from a …") to the twelve scripts that create a table named `a`;
  - SQL Server's samples: 1 false line from a C# log message ("… from time …") to a table named `Time`;
  - and **51 of the 106 names C# keeps** with no line, the doors a map of several scans would match, are words of English (`successful`, `process`, `date`, `operations.`), a type, a method call or empty.

**The second milestone, in the evening** (sections 9 to 11):
- **English read as SQL is mended by measurement.** Six readings of "a string of SQL" were compared on the readers' own strings in 37 repositories. The one built reads a statement only where a statement begins, and a query's fragment only when it begins in capitals with FROM, a JOIN, WHERE or UNION. It removes all 73 false lines of section 4, loses no true line, and drops 252 kept names, nearly all words of English. Its sentence: *begin each statement at the start of its string or line, or after `;` or a bracket; a piece of a query begins with FROM, JOIN, WHERE or UNION in capitals.*
- **A procedure's name is kept where the code says it runs one** and nothing of the scan is called so: 186 names on the 37 repositories, every one a procedure's name by intent, a ghost a map of several scans can join.
- **An independent adversarial review** found a concatenation read twice (a false line in made code), a hidden verb read as a name, and keeping in a call of two plain strings; all three are mended. What the text cannot tell from SQL (a sentence that begins like a statement, WMI's and Cosmos DB's query languages, other dialects) is held as known faults.

## 1. The repositories

Each was cloned anonymously, shallow, at its default branch's head on 2026-12-04; large ones were checked out sparsely (the folder or the file kinds named). No source text is kept here: paths, names, counts and line numbers only.

| Repository | Commit | Checked out | Chosen for |
| --- | --- | --- | --- |
| dataplat/dbatools (standing run) | `067b215b` | whole | PowerShell over SMO and `Invoke-DbaQuery` |
| tSQLt-org/tSQLt (standing run) | `4a921d0d` | whole | PowerShell build scripts beside SQL |
| dataplat/dbachecks | `948f90f8` | whole | Pester checks querying servers |
| marcingminski/sqlwatch | `7273c6cb` | whole | a SQL database project with PowerShell tests and C# |
| microsoft/tigertoolbox | `fe47c31e` | whole | DBA scripts, PowerShell beside SQL |
| dsccommunity/SqlServerDsc | `2980d8ce` | whole | a DSC module over SMO and `Invoke-Sqlcmd` |
| NikoNeugebauer/CISL | `fc702768` | whole | an installer that runs `.sql` files |
| amtwo/dba-database | `a873e823` | whole | an installer that runs `.sql` files |
| scriptrunner/ActionPacks | `0df05455` | whole | `SqlCommand` built by hand with `CommandType` set to a stored procedure |
| microsoft/SQL-Server-R-Services-Samples | `45d54372` | `*.ps1 *.psm1 *.sql *.cs` | setup scripts running SQL files and procedures |
| BrentOzarULTD/SQL-Server-First-Responder-Kit | `5d3a6811` | whole | procedures and the PowerShell that builds and tests them |
| dataplat/dbops | `bcdd0c54` | whole | a deployment module that packages and runs `.sql` files |
| RamblingCookieMonster/PowerShell | `cdf6cb57` | whole | the `Invoke-Sqlcmd2` era of community functions |
| lowlydba/lowlydba.sqlserver | `e8a83819` | whole | PowerShell modules behind an Ansible collection |
| Sitecore/docker-images | `93a4eba0` | `*.ps1 *.psm1 *.sql` | container build scripts calling ASP.NET membership procedures |
| microsoft/sql-server-samples | `26dc1258` | `*.ps1 *.psm1 *.sql *.cs *.xsd *.dbml *.edmx *.config *.vb` | many samples, old and new |
| saineshwar/Frapper | `051713f8` | whole | Dapper with `commandType:` |
| EnterpriseLibrary/data-access-application-block | `1ea83da6` | whole | Enterprise Library's `GetStoredProcCommand` |
| microsoftarchive/semantic-logging | `42bd7087` | whole | a procedure's name in a constant and in a resource |
| nival/Prime-World | `8de5df31` | `pw/branches/r1117/Tools/Billing` | typed DataSets and LINQ to SQL over one database script |
| martin-nikolov/Telerik-Academy | `8d18e925` | `Databases` | an EDMX with function imports, ADO.NET exercises |
| MicrosoftDocs/visualstudio-docs | `80c12ce8` | `docs/data-tools` | VB.NET and C# twins calling procedures |
| nhibernate/nhibernate-core | `c801429f` | `src/NHibernate.Test/SqlTest` | NHibernate mappings with native SQL |

Graded besides, at the standing run's pins: BugNET, Appleseed, Subtext (yesterday's oracles) and mojoPortal.

The candidates came from an outside search by a subagent of my tier (a general-purpose agent, web search and Sourcegraph's public search), which named them and one file each; every file it named was read again here.

## 2. How places were found

A **place** is where code may name SQL, found by a net wider than any rule:

- [`ps-places.mts`](ps-places.mts), PowerShell: a lexer of PowerShell's quoting (both here-strings, `$var` and `$(…)` as holes), comments skipped. Each string of SQL with a verb is read by the engine's own `readSql`, one place per name. Also: a string that is, whole, the name of an object the scan creates (a bare name), with the text before it; a path to a `.sql` file, with whether the text alone fixes it; `-InputFile` and `sqlcmd -i` given a variable; `CommandText` given a variable.
- [`net-places.mts`](net-places.mts), .NET: C# and VB.NET string literals (holes for interpolation), and a bare name's position (a command's constructor, `CommandText =`, after or in the same call as `CommandType.StoredProcedure`, `GetStoredProcCommand`, Entity Framework's calls, a constant); designer files read for what they name: `.xsd` `<CommandText>`, `.dbml` `<Function>` and `<Table>`, an `.edmx` storage model's `<Function>` and `<EntitySet>`, NHibernate's `<sql-query>` and its kin, `.config` values.
- Each name is classed against the objects the scan creates (from the stored form): created in the scan, the engine's catalog or a server's own (`sys.`, `msdb.`, `sp_…`), temporary, a name a hole touches, or not created in the scan.
- **Joined** means the stored form holds the line from that file to that object (by its anchor, not only its file), and the place stands where a rule reads; [`tally.mjs`](tally.mjs) makes the headline from both runs, [`tally.json`](tally.json) keeps it.
- Every repository was scanned as a stranger would (`live-docs:leave-out`, then `live-docs:generate --stored-form-only`), once with the readers at `2b6ea2b3e` and once after the mend.

## 3. The forms, with today's readers and a verdict

The verdicts: **1, certain from the text** (a one-sentence rule joins it and drew no false line on any place read); **2, plausible and uncertain** (probably true; no plain rule separates it from false cases met); **3, not knowable from the text**.

### PowerShell

| Form | Places (object of the scan / other) | Joined before → after | Verdict, with its evidence |
| --- | ---: | --- | --- |
| A string of SQL with a verb (`-Query`, a variable, a hashtable's `Query`, a here-string) | 171 / 1,895 not created, 887 catalog, 452 touched by a hole | 171 → 171 | **1**, the rule on `main`, *with a fault*: 11 of the 171 are English (dbops, section 4). Every other one was read in r-services-samples, sqlwatch, First Responder Kit, tSQLt, dba-database, dbatools: each a call or query by intent. |
| `$cmd.CommandText = 'name'` where the same level sets the type to a stored procedure | 0 / 8 | 0 → 0 | **1**, built today: 8 of 8 a procedure's name by intent (ActionPacks 6, Sitecore 2). None of their procedures is in a `.sql` file of the same repository (ActionPacks creates them inside a PowerShell string; Sitecore's are ASP.NET's), so on public code it joins nothing yet. |
| `Invoke-DbaQuery -Query 'name' -CommandType StoredProcedure` | 0 / 1 | — | **1** by the same claim, not built: one place (dbatools). |
| A path to a `.sql` file given to `-InputFile` or `sqlcmd -i` | 0 fixed by the text; 9 with a hole, 79 a variable | — | **2** where the path's leaf matches one file; **3** where it is a variable. False cases met: dbops' tests name `.sql` files they package, compare or expect, never run; dba-database names the files it downloads (`-OutFile`). |
| A `.sql` path anywhere else | 429 a file of the scan has its leaf, 274 none, 168 with a hole | — | **2** at best; mostly packaging, copying, listing, test expectations. |
| A bare name anywhere else (`-eq`, `ValidateSet`, a list of tables for `bcp`, a test's label) | 133 | 0 → 0 | **2** or no use: sqlwatch's 21 are Pester comparisons; r-services-samples' 20 are lists of tables to load through a variable; yesterday's dbatools 31 are allowed values and expectations. |

### .NET

| Form | Places (object of the scan / other) | Joined before → after | Verdict, with its evidence |
| --- | ---: | --- | --- |
| A string of SQL with a verb | 1,325 / 245 not created, 26 touched by a hole | 1,321 → 1,321 | **1**, the rule on `main`, *with a fault*: 1 false line (a log message, section 4). The 4 unjoined are VB.NET. |
| A command's constructor, `CommandText =`, the argument after `CommandType.StoredProcedure` | 170 | 164 → 165 | **1**, on `main` since 2026-12-03. The new one is `usp_PlaceBet` in a program of top-level statements (section 5). The rest unjoined: VB.NET (4), and a SQL function called as a procedure from a typed DataSet's generated code (1, **2**: the by-name rule binds procedures only). |
| **Any plain string of a call that also passes `CommandType.StoredProcedure`** (Dapper's `commandType:`, a helper given the name before the type) | 11 / 1 | 0 → 11 | **1**, built today: Frapper's 12 calls read by hand, each a procedure's name by intent; across 658 such calls in the C# of five repositories, none gives two plain names (`call-strings.mts`). |
| **Enterprise Library's `GetStoredProcCommand("name")`** | 403 / 78 | 0 → 403 | **1**, built today: a sample of 29 read, each a procedure's name; the method's name says it. 8 of the 35 lines are drawn from Oracle and SQL Server Compact fixtures to SQL Server scripts: true of the text, another database at run time (section 4). |
| A string constant whose whole value is a procedure's name | 2 (+2 tables' names) | 2 → 2 | **1** for procedures, on `main`; a table's name in a constant (semantic-logging's `DefaultTableName`) is **2**. |
| Typed DataSet `.xsd`: a `<DbCommand CommandType="StoredProcedure">`'s `<CommandText>` | 42 | 0 → 0 | **1**, not built: the designer file declares the call. Prime-World's 42 all name procedures its database script creates. No reader reads `.xsd`. |
| LINQ to SQL `.dbml`: `<Function Name>`, `<Table Name>` | 20 + 33 | 0 → 0 | **1**, not built, for the same reason. |
| Entity Framework `.edmx` storage model: `<Function Name Schema>`, `<EntitySet Schema Table>` | 5 + 37 (and 3 not created, 9 catalog) | 0 → 0 | **1**, not built. |
| NHibernate `.hbm.xml`: `<sql-query>`, `<sql-insert>` and their kin | 0 / 117 | — | **1** by the SQL rule, not built; nhibernate-core's procedures are created in its mappings' `<database-object>`, which no reader reads either. |
| Entity Framework's `ExecuteFunction("name")`, `SqlQuery` | 4 (+10) | 0 → 0 | **2**: `ExecuteFunction` names a function import, which the EDMX maps to a procedure; usually the same name, not by rule. |
| A `.config` value that is a procedure's name | 6 | 0 → 0 | **2**: read only through code no rule follows. |
| A bare name anywhere else | 1,533 | 0 → 0 | **2** or no use, by the sample of 40 in the summary (`hand-readings.json`). |
| VB.NET of any form | 8 | 0 → 0 | **Not read**: the engine has no VB.NET reader. |

### SQL naming SQL across a boundary

The SQL reader reads a three-part name `Db.dbo.Proc` as `dbo.Proc` and binds it within the scan, whatever the database; a four-part name through a linked server is a contract line by name; `OPENQUERY(…)`'s text is a string the reader does not read. Counted by [`cross-database.mjs`](cross-database.mjs) over the `.sql` files, comments and strings dropped, **a count and not a reading**:

- three-part names into a user's database: the First Responder Kit 210 (its test databases, `FRKLogHistory` and kin), dbatools 47 (a `<TargetDb>` template), SQL Server's samples 15 (`pubs`, `ProductCatalog`), Enterprise Library 12 (`Northwind`), Appleseed 7, and a few elsewhere; into the engine's own (`master`, `msdb`, `tempdb`) about 2,800, the catalog, never kept;
- `EXEC (…) AT` a linked server: the First Responder Kit 9; four-part names: 26 across five repositories; `OPENQUERY` and its kin: SQL Server's samples 6.

Verdicts, not read place by place: the four-part name is **1** as the reader keeps it (a name, no line); `OPENQUERY`'s inner text would be **1** by the rule for a string of SQL, not built; a three-part name bound by its last two parts is **2**: true when the scan's script creates the object in that database, which a script states only by a `USE` or by its deployment, and false where two databases hold the same name.

## 4. False lines the readers draw today

None of these is the mend's; each is on `main`.

- **dbops, PowerShell, 72 lines.** Ten Pester test names (`It`, `Context`) and one log message hold the words "from a", which the shared reading of a string of SQL takes as `FROM a`. dbops' test scripts create a table named `a`, in twelve scripts for four databases, so each of six PowerShell files draws twelve lines. This is the PowerShell rule's known fault (`EnglishNamed.ps1`), met in real code.
- **SQL Server's samples, C#, 1 line.** A message given to `logger.LogError` holds "from time"; a data-warehouse lab script creates `dbo.Time`.
- **Kept names in C#: 51 of 106 are no object.** A C# string of SQL keeps a name no script creates, from a string with no hole, so that a map of several scans can match it. Read by hand: 55 are database objects (tables of tests, system procedures, procedures of another database), 51 are words of messages, attributes and assertions (`successful`, `failed`, `process`, `formatter`, `the`, `a`, `date`, `amount`, `cache`, `DB`, `test`, `operations.`, `dataset.`, `arbitrary`, `C#`, `XML`), a type (`System.Object`), a method call (`Border.STArea`) and two empty names. Each would become a false line the day another scan creates a table of that name, which for `date`, `process`, `operations` or `test` is likely.
- **True of the text, another database at run time.** Enterprise Library's Oracle and SQL Server Compact fixtures name procedures that SQL Server scripts of the same repository create; the lines go there. Which database a piece of code talks to is not in its text.

**A narrowing measured on paper, not built** ([`statement-start.mjs`](statement-start.mjs)): read a string as SQL only when it begins with a word that begins a T-SQL statement (and an `UPDATE` only with a `SET`). It removes dbops' 11 and most kept English (e.g. 633 of dbatools' 1,015 names not created, 206 of the samples' 255), but on the census's own pieces it also loses true lines: strings that continue a query (`" UNION ALL SELECT …"`, `+= " FROM …"`), a `MERGE … USING (` fragment, and PowerShell command lines that hold a query in quotes (`" -Query "EXEC …`). At least 16 true places of the drawn ones. It is therefore not a rule that loses nothing true, and the choice is the owner's: it changes what "a string of SQL" means. A second candidate, not measured: a string given to a log, a message, an exception or a test's name is not read as SQL. Both are for root to weigh.

## 5. Built today

Each rule's cases were written into the fixtures first and seen failing; the real places of section 3 are their oracle.

1. **C#, a call that passes the type** (`adapters/csharp.ts`, `procedureNamePlaces`): any plain string argument of a call that also passes `CommandType.StoredProcedure`, by place or by name, where before only the argument right after it was read. Fixture: `App/Orders/DapperReader.cs` (named and positional `commandType`; traps: a bare name run as text, a name inside the parameters' object). `Prepare(command, "NameFirst", CommandType.StoredProcedure)`, a known miss since 2026-12-03, now joins, and the first review's "SqlHelper with named arguments, the text before the type" now holds.
2. **C#, Enterprise Library**: the first argument of `GetStoredProcCommand` (and its 2.0 name, `GetStoredProcCommandWrapper`), in any member. Fixture: `App/Orders/EnterpriseReader.cs` (trap: `GetSqlStringCommand("TextOnly")`).
3. **C#, top-level statements**: a file's top-level statements are read as the one method they compile into. Found by the census (`usp_PlaceBet`). Fixture: `Tools/Nightly/Program.cs`.
4. **PowerShell, a command's text** (`adapters/powershell.ts`, `procedureTexts`): *a PowerShell script is joined to a stored procedure when the procedure's name, whole, is a command's text (`$cmd.CommandText = 'usp_X'`) where the same function, or the script's own level, sets a command to run a stored procedure* (`[System.Data.CommandType]::StoredProcedure`, or `CommandType` given `'StoredProcedure'`). Fixture: `scripts/ProcedureText.ps1` and `scripts/ProcedureTextTraps.ps1` (traps: the type set to `Text`, the type set only in another function, a table's name, a variable, a comment, the script's own level where only a function sets the type).
5. **One binding**: `procedureByName` in `openings.ts`, the by-name rule's binding (one procedure by schema and name, procedures only, nothing kept when none or several match), now shared by both readers; unit cases in `openings.test.ts`.

The C# rule's sentence, as it now reads: *a C# file is joined to a stored procedure when the procedure's name stands as a plain string where a command's text is set (a command's constructor, `CommandText`, a call that also passes `CommandType.StoredProcedure`, or Enterprise Library's `GetStoredProcCommand`), or is the whole value of a string constant.*

**Graded on every repository** ([`edge-diff.mts`](edge-diff.mts), the stored forms at `2b6ea2b3e` against the mend, every line added and removed):

| Repository | Lines added | Removed | Read |
| --- | ---: | ---: | --- |
| Frapper | 32 | 0 | all: 11 Dapper calls, each to the three scripts that create its procedure |
| Enterprise Library DAAB | 35 | 0 | all: `GetStoredProcCommand` calls; 8 true of the text and run against Oracle or SQL Server Compact |
| SQL Server's samples | 2 | 0 | both: `usp_PlaceBet`, created in two scripts |
| BugNET, Appleseed, Subtext, mojoPortal | 0 | 0 | 8,422, 7,318, 5,318 and 15,617 lines, unchanged: BugNET passes constants, Appleseed sets a command's text (already read), mojoPortal passes the name right after the type (already read; its procedures are in `.config` files no reader reads), Subtext through a lambda |
| the other 19 | 0 | 0 | |

The standing run's oracles, after the mend: BugNET 0 joined, 59 known misses, 0 broken; Appleseed 47 joined, 8 known misses, 0 broken; Subtext 0 joined, 60 known misses, 0 broken. As before the mend.

## 6. What the census says about the open questions

- **The join across separately scanned parts.** For PowerShell it matters more than supposed: 171 places name an object of the same scan, against 1,895 names no script of the scan creates. The owner's form was met 8 times, never with its procedure in the same repository. Today the by-name rule keeps no name, so nothing joins across scans. Keeping the name where the text says a command's text is set (both readers' command positions) would be safe on what was read: 8 of 8 in PowerShell, Frapper's 12, and yesterday's 269 `SqlHelper` literals of mojoPortal, each a procedure's name by intent. Keeping names from PowerShell's strings of SQL would not: of dbachecks' 69 such names 6 are objects, of r-services-samples' 38 none, of ActionPacks' 122 about 15 (the rest English, JavaScript in HTML reports, WMI classes). Not built; root's to rule.
- **Asking a person "is this connection correct?"** The plausible forms that a later surface could show, each with the false cases met: a bare name held in a variable and then given to a command (`string spName = "X"`, `$dataFile = "PM_Score"`), whose false cases are the in-memory table names beside them; a `.sql` path whose leaf matches one file, whose false cases are downloads and packaging; Entity Framework's `ExecuteFunction`; a table's name in a constant. The certain-but-unread designer files (`.xsd`, `.dbml`, `.edmx`) need no question, only a reader.
- **How detection works, said to a colleague.** Every rule built today is one sentence: a procedure's name as a command's text, in a call that also says `StoredProcedure`, or given to `GetStoredProcCommand`. A colleague writes toward it by passing the name as a literal where the command is made, not through a variable.

## 7. Places builder `wild` met on the legacy repositories it scanned whole

Builder `wild` scanned seven legacy repositories whole the same day and noted these for the census (its record, `Probes/wild-and-legacy/README.md`, section "For `census`", at `196213b4a`; the repositories pinned in `scripts/real-repositories/corpora.json` there). One file was read again here; the rest are its readings, said as such.

- **A procedure's name behind a prefix: WebsitePanel** (`ShaneMcC/websitepanel` at `eccd6a10`), `WebsitePanel/Trunk/Sources/WebsitePanel.EnterpriseServer/Code/Data/DataProvider.cs`, read here: 236 lines write `CommandType.StoredProcedure`; 171 give `SqlHelper` the name as `ObjectQualifier + "Name"`, where `ObjectQualifier` is a private static property of the same class whose getter returns `""` (line 52). The procedures are created in `Database/install_db.sql`. `Code/Data/EcommerceProvider.cs` has the same form (wild's reading). The names given as a bare string in the same file join today; none behind the prefix does.
  - **Verdict 2**, and the clearest example the census met of the owner's "plausibly right and worth scanning for". The literal part is in the text, the prefix is not: it is a member's value, read only by following the name to its getter, which is the folding root ruled out on 2026-12-03 after the reviews. Here it is empty and every line would be true; in DNN the same idea is `{objectQualifier}`, a prefix an installation chooses, which makes another name; in BlogEngine's provider (wild's reading) a table prefix such as `be_` stands before `Posts`, so the literal alone names `Posts`, not `be_Posts`, and would draw a false line wherever another script creates a `Posts`. A rule that reads the last literal of a concatenation cannot tell these apart from the text; a person can, in one glance at the getter. 170 candidate lines in one file, each the same question, is what a "is this connection correct?" prompt could ask once for the whole prefix rather than once a line.
- **Table names behind a prefix in inline SQL: BlogEngine.NET** (`DbBlogProvider.cs`, lines 303 and 584 to 586, wild's reading): interpolated or `string.Format`-built SQL whose table names follow a prefix. Today a name a hole touches is no name, so nothing is drawn, rightly. Verdict 2 for the same reason.
- **Entity Framework's `SqlQuery` asking a sequence's next value: eShopModernizing** (`CatalogItemHiLoGenerator.cs`, line 19, wild's reading): `NEXT VALUE FOR catalog_hilo`. Verdict 1 from the text once two things exist: the sequence as a symbol (builder `sql`'s work in the SQL reader today) and `NEXT VALUE FOR` read as naming it by the reading of SQL the readers share, which is also builder `sql`'s to change. Nothing of it is in this census's files.
- **A dot-source by a path built from a variable and a literal: lazywinadmin's profile** (`_Profiles/Microsoft.PowerShell_profile.ps1` from line 103, wild's reading): twelve `Join-Path`s of a variable and `\functions\Show-Object.ps1`. Not SQL; the same shape as section 3's `.sql` paths: verdict 2 where the literal's trailing path names one file of the workspace (compared without case and with either slash, as Windows does), 3 where the variable could be anything. Not built.

## 8. What could not be done

- **The owner's own code.** Two public repositories (ActionPacks, Sitecore's) stand for a PowerShell script calling procedures by name; neither keeps the procedures' scripts beside it, so the new PowerShell position joined nothing measurable.
- **Readers for `.xsd`, `.dbml`, `.edmx`, `.hbm.xml`, VB.NET, SQL kept in `.config` files (mojoPortal) or inside PowerShell strings (ActionPacks)**: not my files; listed as certain and not built.
- **The kept-English fault and the false lines of section 4** are measured, not mended: the cure changes what "a string of SQL" means.
- DNN Platform was not rescanned after the mend: its 20 calls passing the type name procedures through `{databaseOwner}{objectQualifier}` templates, which bind to nothing.
- Seen beside: Frapper's scan could not map four `bootstrap.js` files (`text.toUpperCase is not a function`), the generator's own fault, not this census's.

## 9. English read as SQL, measured and mended

*Added later on 2026-12-04 (handed back at 08:09 UTC), the second milestone, at root's word: settle the false lines English draws by measurement, the owner's order of values first ("without sacrificing on accuracy (not getting tons of false positives", "Shallow but at least reliable"): no false line on any real place read, then the fewest true lines lost, then a sentence a colleague can be told.*

**How it was measured.** Thirty-seven repositories (the census's 21 clones and the standing run's 16 corpora, dbatools and tSQLt among them and `wild`'s seven; the commit of the measurement says 39, a miscount) were scanned once with a measurement switch in both readers, taken out after, that wrote every string of SQL the readers read, as they assembled it, where it stood, and what it named or kept. [`english-rules.mts`](english-rules.mts) then applied each candidate to those strings. Totals ([`english-rules-result.json`](english-rules-result.json); 2,527 lines from strings of SQL today, 726 names kept by C#):

| Candidate | Its sentence | Lines lost (of them true) | Kept names dropped (of them true) |
| --- | --- | ---: | ---: |
| A | a string is SQL only when it begins as a statement | 616 (543) | 257 |
| B | no SQL is read from a string given to a log, a message, an exception, an assertion, a test's name or an attribute | 80 (7: SQL kept in a custom attribute) | 140 |
| C | FROM and JOIN only in a string that also holds SELECT, DELETE or MERGE; UPDATE only with SET | 495 (422: StringBuilder fragments) | 238 |
| A+B, C+B | the two together | 623, 502 | 258, 242 |
| **F3, built** | **a statement only where a statement begins; a query's fragment only when it begins, in capitals, with FROM, a JOIN, WHERE or UNION** | **73 (0)** | **223 (7)** |

- **B fails the first value**: English stands in positions no list of names covers (custom event methods, `Assert.That`'s message, `string.Format`, `Description =`), and keeps words as names there.
- **A and C fail the second**: mojoPortal builds its SQL with `StringBuilder.Append("FROM mp_Pages ")`, piece by piece, and 410 of its true lines go.
- **F3** drops the 72 false lines of dbops and the one of SQL Server's samples, and no true line. The 7 true kept names it drops: `mp_letterInfo` (an UPDATE fragment whose SET is in the next string), `dbo.sysobjects` in a lowercase fragment, `Oops` (a test's deliberately misspelled query), three entities of NHibernate's own query language, and a test's garbled template. Every other name it drops is a word of English, a path or a type. Each is listed, with its file, in the JSON.
- **A sentence a colleague can write toward:** *begin each statement at the start of its string or line, or after `;` or a bracket; a piece of a query begins with FROM, JOIN, WHERE or UNION in capitals.*
- Also mended, found while reading the kept names: an empty name (`FROM [` before a hole) and a format's placeholder (`INSERT INTO [{0}]`) name nothing.

**Graded on every repository** ([`edge-diff.mts`](edge-diff.mts), the 37 stored forms of the readers at `a057ef89c` against the final readers', every line and kept name):
- **Lines to a file: 73 removed, 0 added.** The 73 are dbops' 72 and SQL Server's samples' one, the false lines of section 4. No true line is lost; this includes mojoPortal's StringBuilder fragments, dbatools' `UNION` pieces and the R Services samples' command lines.
- **Kept names: 252 removed**: the 223 of the measurement, and 29 more by the two mends of section 11 and of the placeholders: 3 empty names, 8 format placeholders (`{0}..sysusers`), a CTE's name, two names of a test's made SQL, the catalog's `sysobjects` and `sysusers` three times, and **13 true names DNN writes with its template token** (`dbo.{objectQualifier}Users` in its `SqlScripts.cs`), kept no more since a name with a placeholder names nothing a scan can hold; several of these were read only as a concatenation's pieces, which C#'s rule of 2026-12-03 (a name is kept only from a string with no hole) always meant not to read. **186 added**, section 10's.
- The readers' unit and fixture tests, both reviews' fixtures and the standing run's procedure oracles (BugNET, Appleseed, Subtext) pass; the integration suite passed but for `cli-twin.test.ts`, a 60-second timeout under load that passed alone (3 of 3).

## 10. A procedure's name kept where the code says it runs one

At root's ruling: where the code says outright that it runs a procedure (a command's constructor or text, `GetStoredProcCommand`, a call that passes `CommandType.StoredProcedure`, PowerShell's `CommandText` and `Invoke-DbaQuery -Query … -CommandType StoredProcedure`), and nothing of the scan is called by that name, the name is kept as written, as a string of SQL keeps one and as a route no scan serves is kept: a dependency with no file, `contract` (`procedureNameKept` in `openings.ts`). A constant's value is never kept: its place says nothing of what it is. No variable (`@id`), temporary object (`#work`) or reserved word (`RECONFIGURE`) is kept; from a call that passes the type, only its one plain string (so Dapper's `splitOn: "CustomerId"` keeps nothing, and the procedure's name beside it is not kept either, the cost said).

**What a person sees of such a name on a single scan today:** a line with no link in the file's Live Doc (`- usp_X (contract)`); on a board of the World Map, a ghost, a dashed door with a stub into the air, one per name; in the Local Map, nothing yet, the ghost "still to be drawn at the edge of a thing's own map" ([the World Map's open questions](../../../../../../../.mdmd/layer-3/world-map.mdmd.md#open-questions)). A map of several scans links it to the scan that creates the procedure (`estateGraph.ts`), as it does a string of SQL's kept name.

`Invoke-DbaQuery -Query 'name' -CommandType StoredProcedure` joins like a command's text (dbatools' `dbo.sp_WhoIsActive`, kept, since dbatools holds no script of it).

**What it keeps, on the 37 repositories: 186 names**, each read in its file: Appleseed 100 (`new SqlCommand("rb_…")` and `CommandText = "rb_…"`, procedures whose scripts are commented out or absent, as yesterday's oracle found), Enterprise Library 37 (procedures its tests create at run time or name to fail), mojoPortal 32 (`SqlHelper` calls whose procedures live in `.config` files no reader reads), ActionPacks 6 and Sitecore 2 (the owner's form), dbatools 2, Frapper 1, WebsitePanel 1, Prime-World 2 (a typed DataSet's generated code), SQL Server's samples 1 (`sp_generate_database_ledger_digest`, SQL Server's own), and the Visual Studio docs 2 (a snippet's placeholder `StoredProcedureName`, true of the text). Every one is a procedure's name by intent; none is a word.

## 11. The adversarial review, and what it found

A subagent of my tier (general-purpose, Opus), given the code and the rules' sentences and none of these conclusions, tried to draw a false line in made code and to find one in real code. Its failing cases came back as tests (`csharp.test.ts`, "the adversarial review of 2026-12-04"; `scripts/Concatenated.ps1`).

**Mended, each a plain case now:**
- **A concatenation read twice.** The C# reader read `"EXEC dbo.usp_Report" + period` whole (a hole after the name) and then each literal again alone, so the literal drew a line to `usp_Report` though the code runs `usp_Report<period>`; PowerShell read only the pieces. Both now read a `+` concatenation once, whole.
- **A verb put out of sight read as a name.** "Update Delete set" kept `_elete`; the hidden verb is now a `;`.
- **A reserved word kept as a procedure** (`RECONFIGURE` after the command was set back to text), and **two plain strings of one call** (a connection's name, Dapper's `splitOn`): no longer kept.

**Known faults, held as expected failures, each met only in made code or in a repository outside the census:**
- a sentence that begins as a statement would ("Select a file from the list", "Delete from cart?", "Execute command failed") keeps a word; with a table of that word in the scan it would draw a line;
- English with a verb right after a quote or a bracket (`Press "Update" to set the value from Settings`);
- query languages that look like SQL: WMI's (`Win32_Process`; hellzerg/optimizer keeps 14 such names), Cosmos DB's (`FROM c`, `FROM products p` in Azure-Samples/cosmos-db-nosql-dotnet-samples), Salesforce's, JPQL and HQL;
- other dialects' syntax read as names (`EXTRACT(YEAR FROM placed_at)`, `IS DISTINCT FROM`, `USING (col)`);
- the engine's own catalog kept by name (`sysobjects`, `DUAL`, `sqlite_master`);
- the by-name constant position of 2026-12-03 joining a route's constant to a procedure of the same name, and one procedure two databases' scripts create joined to both.

Tightening each verb to its statement's shape (WITH a name AS (, UPDATE a name SET, INSERT a VALUES or SELECT, MERGE a USING) was measured too: it changes no line, and drops 6 more true names of mojoPortal's fragments for no false name met in real code, so it was not built.

## Commands

- Clones: `git clone --depth 1 --filter=blob:limit=2m <url> <scratch>`, and for the sparse ones `--filter=blob:none --sparse` then `git -C <clone> sparse-checkout set …`.
- Scans: `npm run live-docs:leave-out -- --workspace <repo> --use-gitignore --write <run>/leave-out.txt --json`, then `npm run live-docs:generate -- --workspace <repo> --leave-out <run>/leave-out.txt --stored-form <run>/scan.fpk --stored-form-only`; before the mend, the three engine files of `2b6ea2b3e` were put in place for yesterday's repositories and mojoPortal, and restored after.
- `npx tsx --tsconfig ./tsconfig.base.json ps-places.mts <runs> <out.json> <name>=<checkout>…`, the same for `net-places.mts`, `kept-names.mts` and `edge-diff.mts <runs before> <runs after> <out.json> <name>=<checkout>…`; `node tally.mjs <out.json> <before.json>,<after.json>…`; `node sample-bare.mjs 20261204 40 <census.json>…`; `node statement-start.mjs <census.json>…`; `npx tsx call-strings.mts <out.json> <name>=<checkout>…`.
- The standing run for yesterday's three: `npm run proof:real-repositories -- --cache <scratch> --output <scratch> --only bugnet --only appleseed --only subtext`.

**Commands refused** by the harness, none worked around:
- a loop counting files per clone that named `.git` in a `grep -v` (a script, `survey.mjs`, did the count);
- `git -c filter.lfs.smudge= … clone`, to skip a repository's large-file filter (a sparse clone of the code and SQL only replaced it);
- a heredoc that wrote a debugging script, and one that wrote notes (both written with the file tool).
