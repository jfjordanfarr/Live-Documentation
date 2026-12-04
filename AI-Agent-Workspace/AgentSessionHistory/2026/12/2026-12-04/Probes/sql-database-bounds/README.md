# What in a SQL script's text bounds its database: three candidates measured, one built

Historical: a measurement of 2026-12-04, made by a builder (Claude Opus 5.5, label `sql`) for the root (Claude Fable 5.2), on a worktree reset to `7fb4525cb`. It is the second milestone of [the record of SQL scripts that create the same names](../sql-own-creations/README.md). That milestone's rule leaves a name two or more other scripts create unlinked, and it costs true lines wherever a project keeps several copies of one name: the whole Bitwarden repository, a database project beside its migrations, fell from 11,269 SQL lines to 11. The design held since 2026-11-21, "a dialect and a database for each SQL script", is what would win those lines back. This record measures what the text gives for it. No source text of any corpus is in this folder: paths, names, counts and line numbers only.

## In short

- **Built**, in the sentence a colleague would be told: *a script a SQL Server database project lists uses the one creator its own project lists, when no other project lists one.* Everywhere else, a name several scripts create stays unlinked and counted, as before. The rule is `sameDatabase` in `openings.ts`; the projects are read by `packages/engine/src/live-docs/sqlDatabases.ts`.
- **What it wins back:** the whole Bitwarden repository goes from 11 lines to 1,550. That is every one of the 1,539 lines its database project draws when it is scanned alone. No line is drawn on any other corpus, and no hand-read false line is drawn.
- **Measured and not built:**
  - **A dialect read from each script's own syntax.** It won back 13 true lines on mojoPortal and 13 on Bitwarden, and drew no false line on any real corpus. The independent review then drew 11 false lines with it in made SQL, in two kinds:
    - marks misread: a column named `Engine` or `Delimiter`, a `/` alone on an arithmetic line, nested comments, `--` inside a string, a backslash in a T-SQL string;
    - flaws in the rule itself: engines meeting through a mark two engines share, an unmarked creator winning by elimination, any project's script standing for any script.
  - **A migration drawn to its project's script** ("the project is the database as it now stands"). It won back about 2,450 true lines on Bitwarden. But nothing in a script's text says it runs on the project's database rather than a sample or another engine's: the review drew a sample database's report and an SQL CE upgrade to a project's table.
  - **`USE`.** It gives nothing: no corpus names a real database in it, only `master`, `tempdb` and placeholders.
- **The coordinator's question, answered by the reading.** When a database project's script and migrations create one name, the true line from the project's own scripts is the one to the project's script. From a migration, the project's script is also true by the hand reading: the six read lines all hold.
  - The guess "the project is the database as it now stands" is right about what the lines mean.
  - What is missing is any fact in the migration's text that ties it to that project.
  - So migrations stay unlinked and counted until such a fact is read, and that is the larger design's next piece (see [Next](#next)).
- **Later the same day, for callers outside SQL:**
  - The caller's product as a bound was measured and failed its bar (the fifth milestone).
  - [Whether products write down their scripts' run order](#whether-products-write-down-the-order-their-scripts-run-in-seventh-milestone) was counted (the seventh): each product writes its own, and only one of nineteen in a file the text can follow.
  - [Built, reviewed and taken back, the eighth](#a-procedure-several-scripts-create-joined-to-the-one-a-database-project-lists-eighth-milestone): a procedure or function code runs, which several scripts create, joined to the one creator a database project lists among those the caller's solution holds. The review broke its one guarantee twice, so by the stop rule it stands on the branch `sql-trial-project-creator`, not in the product.
  - A project's own list of its files was measured and is kept as a trial on a branch (the sixth). [Its section](#a-projects-own-list-of-its-files-as-the-tie-measured-sixth-milestone) also answers what the trail from code to a database's history needs to arrive at: the last script the installer runs.

## The instruments

- [bounds.mts](bounds.mts) reads every `.sql` file of a folder with the checkout's reader. For every use of a name that two or more other scripts create, it applies each candidate bound in turn. It counts the file pairs each would draw and lists every pair one adds, for reading by hand. Its `built` rule calls the product's own `sqlCreators` and `projectScripts`.
- [bitwarden-whole.readings.json](bitwarden-whole.readings.json) holds the hand reading of the whole Bitwarden repository, committed before the mend (`8e10cc38a`): six true lines and four false ones. mojoPortal's two new readings are in the standing run's `scripts/real-repositories/expectations/mojoportal.lines.json`.

## The candidates, and what each draws

File pairs drawn between SQL scripts. "Today" is the first milestone's rule; each other column adds one bound to it:

| Corpus | Today | dialect | project (own) | listed (any project) | dialect + listed, for SQL Server scripts | **own project, no other (built)** |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| tSQLt (9 `.sqlproj`, one a folder) | 675 | 675 | 682 | 675 | 675 | **675** |
| mojoPortal (four engines, a folder each) | 0 | 13 | 0 | 0 | 13 | **0** |
| dbatools, DNN, utPLSQL, BlogEngine, eShop | as today | as today | as today | as today | as today | **as today** |
| Bitwarden `src/Sql` alone | 1,539 | 1,539 | 1,539 | 1,539 | 1,539 | **1,539** |
| Bitwarden, the whole repository | 11 | 24 | 1,550 | 4,046 | 4,012 | **1,550** |

### What each candidate drew, read by hand

- **Own project** on tSQLt draws 7 lines, 5 of them false by the first milestone's hand reading:
  - four test classes drawn to `Tests/tSQLt.AssertNotEquals.ssp.sql`, a stray copy in the tests' folder that the build leaves out (`Build/tSQLt_BuildTests.ps1` takes only `*.class.sql`);
  - one experiment drawn to another experiment's copy of `tSQLt.TestResult`.
  - tSQLt's nine SDK-style projects each take a folder whole, so a project's glob there is an editor's folder, not a deployment.
  - **Requiring that no other project list a creator** removes all seven: `Source.sqlproj` lists the other copy.
- **Listed by any project** draws, on Bitwarden, every migration to the project's script (true by the reading) and also 16 lines from MySQL and SQLite helper scripts to SQL Server's tables, which are false: another engine.
- **Dialect** draws mojoPortal's 13 lines from an engine's upgrades to that engine's create script, and Bitwarden's 7 from migrations to the initial migration's `dbo.U2f` (a table the project no longer holds) and 6 among MySQL's scripts. All 26 are true by the reading.
- **Dialect plus listed for SQL Server scripts** was the candidate first built (not merged). It held every hand reading of both milestones, and the standing run's 13 to 28 readings a corpus. It drew no false line on the reviewer's sweep of all eight cached repositories.

## The independent review, and why the smaller rule was built

One subagent of the builder's tier was given the code and the rule's sentences and none of these conclusions. It made 11 false lines in made SQL and found none in real SQL:

- **Six were marks misread by a pattern over text:**
  - a column named `Engine` compared with `=`;
  - a column named `Delimiter` on its own line;
  - a `/` alone on a line of T-SQL arithmetic;
  - a nested block comment, legal in T-SQL and PostgreSQL;
  - `--` inside a string (`PRINT '-----'`, common in T-SQL), which hid a `GO`;
  - a backslash in a T-SQL string read as an escape.
- **Five broke the rule itself:**
  - backticks (MySQL or SQLite) and brackets (SQL Server or SQLite) let a MySQL and a SQL Server script meet through SQLite;
  - a creator with no marks won by elimination once the marked ones were dropped;
  - any project's script stood for a script of another project;
  - every SQL Server script outside a project, a sample database's or an SQL Server Compact setup's, adopted the project's database.

By the brief's stop rule, a guarantee broken by that many means is not mended piece by piece. The simplest rule that needs none of those guarantees was built instead. It reads only the projects' XML, and only for a script a project lists. Every one of the 11 cases draws no line under it. The shapes of the rule-level cases are now tests in `adapters/sql.test.ts`: two projects, a migration outside the project, another engine's script, and tSQLt's stray copy. The cost against the candidate is said plainly: mojoPortal's 13 lines and Bitwarden's 2,462 migration lines stay unlinked and counted.

## Where the true lines are now

| Hand reading | Read | Drawn by the built rule |
| --- | --- | --- |
| Bitwarden whole, true | 6 (4 migrations to the project's script, 1 migration to the initial migration, 1 MySQL helper to MySQL's schema) | **0**: a script no project lists is in no database the text names |
| Bitwarden whole, false | 4 (MySQL and SQLite helpers to SQL Server's or MySQL's tables) | 0 |
| mojoPortal, expected | 2 new (an upgrade to its own engine's create script) | 0, as before |
| tSQLt, BlogEngine, dbatools | as the first milestone read them | unchanged |

What a person is told is unchanged: "names several scripts create, left unlinked: N", at the end of a run and in the standing run's table. On the whole Bitwarden repository that number falls from 4,064 to the names the migrations and helper scripts use.

## Callers outside SQL: a database's history against alternatives

This was measured after `be751065f`. There, the one joining rule (`soleCreator`: to the one script that creates a name, and to none when two or more do) broke 30 of Appleseed's hand-read procedure joins. Appleseed keeps its install and its versioned upgrades side by side, each creating the procedure again.

[callers.mts](callers.mts) reads a scan made with every creator joined (a measurement switch, never committed). It sorts each name that code outside SQL is joined to two or more scripts for: do the creators' texts mark one engine or several, and do they stand in one folder or several?

| Corpus | Names joined to several scripts | Creators | Lines "every creator" draws |
| --- | ---: | --- | ---: |
| Appleseed | 140 | one engine (SQL Server), in one folder (92) or several (48: `Setup/Scripts` and the modules' `install.sql`) | 363 |
| BugNET | 204 | one engine; 152 partly unmarked, the unmarked ones being `BugNET.Database.sqlproj`'s scripts | 689 |
| mojoPortal | 327 | engines differ, one folder each | 1,521 |
| BlogEngine | 3 | engines differ (MySQL, SQL Server, SQL CE) | 60 |
| Subtext, eShop, WebsitePanel's trunk, DNN | 0 | none | 0 |

What each reading does:
- **Every creator** (`main` since 2026-12-03): true on Appleseed and BugNET, and false on mojoPortal and BlogEngine wherever the caller's engine differs from the script's. Most of mojoPortal's 1,521 lines are such (the hand reading committed as `88e1cfb34`: the MySQL data layer to SQL Server's script).
- **None** (merged): keeps Appleseed's 30 hand-read joins broken (363 lines), and BugNET's 689 lines undrawn.
- **The best rule found:** "every creator, when each is known to be written for one and the same engine, by its own marks or by a SQL Server project listing it; else none". It was built and not shipped; it is kept as [same-engine-history.patch](same-engine-history.patch).
  - On the standing run it held every reading: Appleseed 47 joined and none broken, mojoPortal's new false line not drawn, BlogEngine and Subtext unchanged.
  - **The independent review then found it drawing false lines in real code.** WebsitePanel's whole export keeps ten Releases and Branches beside `Trunk`, each a complete copy of the product with its own `Database/install_db.sql`. The trunk's `Sources/WebsitePanel.EnterpriseServer/Code/Data/DataProvider.cs`, line 2103, is joined to all eleven; ten of those lines are false. That one file has 694 such lines, and every one of the repository's 489 multi-creator names is joined across copies.
  - The review also made the rule fail in made code: two solutions' identical scripts; two database projects, which the rule made one engine; SQL Server Compact read as SQL Server; a three-part name in another database; an archived copy; and an unmarked PostgreSQL script under an SDK project.
  - **The cause is one:** the same engine is not the same database.

**So no rule that tells a sequence from alternatives was found that the text supports.** Neither the engine, the folder (BlogEngine's archive is one folder; Appleseed spans several) nor a project (Appleseed and WebsitePanel have none) does it. What does tell them apart in every case read is which copy of the product the caller belongs to: the solution or project tree that holds both the C# and the script. WebsitePanel's trunk `DataProvider.cs` and the trunk's `Database/install_db.sql` sit under one `Trunk/`; each Release's under its own folder. That is the C# reader's project reach, extended to the scripts a solution's folder holds. It is the next measurement, not built.

**Root's ruling, 2026-12-04 (the owner's to reverse).** A caller outside SQL whose name two or more scripts create is joined to none. The cost is said plainly: on a layout of install and upgrade scripts the trail from code to database is not drawn, 363 true lines on Appleseed and 689 on BugNET.
- Appleseed's 30 hand-read joins stay in its procedure oracle as known misses, each with that reason.
- Every reader now says such a name as the SQL reader does: the C# reader, the PowerShell reader and the designer readers. The run counts them under one reason, "names several scripts create, left unlinked".
- `npm run proof:real-repositories -- --strict` exits 2 when an oracle says a place broken or a true line lost.

**What I would measure next.** For each name that code outside SQL uses and two or more scripts create, read whether exactly one of the creating scripts shares the tree of the caller's own product. That tree is the folder of the nearest solution (`.sln`) above the caller, or failing one, the C# project's folder. Read it together with the engine, as a second fact and not a substitute: of the creators inside that tree, join every one when all are written for one engine (one database's history); join none when they are written for two, or when none or more than one copy of the product's tree holds them.
- **The bar:**
  - Appleseed's 30 joins come back, and BugNET's provider scripts with its database project.
  - WebsitePanel's whole export joins its trunk only to the trunk's `install_db.sql`.
  - mojoPortal's data layers still join nothing across engines.
  - Every one of the second review's made cases draws nothing: two solutions' copies, two projects, SQL Server Compact, a three-part name, an archived copy.
- **Hand readings first:** Appleseed's and BugNET's oracles as they stand, a seeded draw on the WebsitePanel export (it runs out of heap whole, so its folders one at a time), and mojoPortal's.
- **What the measurement must say:** where a product keeps its scripts outside the solution's folder, the tree does not hold them and the name stays unlinked. How common that is in the owner's estate is the number that decides whether this rule is worth its machinery.

## The caller's product as a database's bound, measured (fifth milestone)

I measured the paragraph above against the bar it set, on `1074dad90`, and **did not build it: no reading clears the bar.** [trees.mts](trees.mts) applies two readings of "the caller's own product" to every name code outside SQL is joined to two or more scripts. The input is a scan made with every creator joined. Each reading is a second fact beside the engine:
- **solution:** a file's product is the folder of the nearest `.sln` or `.slnx` above it, else of the nearest project;
- **nearest:** the creators sharing the longest folder path with the caller.

Either way, the counted creators are joined when all are written for one engine and at most one database project lists them. [outside-solutions.py](outside-solutions.py) counts the scripts that stand under no solution's folder.

| Corpus | Names joined to several | solution: names / lines | nearest: names / lines | Names none of whose creators stand in the caller's solution folder |
| --- | ---: | ---: | ---: | ---: |
| Appleseed | 140 | 140 / 363 (all 30 oracle rows back, none to a file the oracle does not name) | 140 / 360 (all 30 back) | 0 |
| BugNET | 204 | 204 / 689 | 204 / 689 | 0 |
| mojoPortal | 327 | 0 | 51 / 65, each a data layer to its own engine's script (true) | 0 |
| BlogEngine | 3 | 0 | 0 | 0 |
| eShop, Subtext, DNN, WebsitePanel's trunk | 0 | 0 | 0 | 0 |
| WebsitePanel, the whole export | 2,222 | **0**: every script stands outside every solution's folder | 2,222 / 2,336: the trunk to the trunk's `install_db.sql` (true), but **121 false lines** (the installer's own branch to every copy of the product) | 2,222 |

Scripts under no solution's folder, every corpus:
- WebsitePanel's whole export: 52 of 52 (`Database/` stands beside `Sources/`, which holds the `.sln`);
- its trunk: 5 of 5;
- tSQLt: 281 of 281;
- dbatools and utPLSQL: all (no solution);
- Subtext: 1 of 14;
- Appleseed, BugNET, mojoPortal, BlogEngine, eShop, DNN and Bitwarden (a `.slnx` at its root): 0.

Against the bar:
- **solution** brings back Appleseed's 30 joins and BugNET's lines, and joins nothing across mojoPortal's engines. **It fails WebsitePanel**, joining the trunk to nothing rather than to its own script, because that product keeps its scripts beside the solution's folder, not under it.
  - It draws none of the second review's made cases. That is only because those cases have no solution. With a solution above them, SQL Server Compact read as SQL Server, a three-part name in another database, and an unmarked PostgreSQL script under an SDK project would each draw a false line, as they did against the engine rule.
- **nearest** passes WebsitePanel's trunk and mojoPortal, but draws 121 false lines on the whole export. It also fails the made SQL Server Compact case outright.

**A solution read by its folder, not its list.** A solution lists projects, not scripts. A script belongs to a solution only through a database project it lists, which `sqlDatabases.ts` already reads, or by standing in its folder. So this reading takes the folder, and says so for `proxies`, who is reading a solution as a contract's bound. One reading of a solution in the engine would be: its folder for what stands in it, and its list for the projects it builds.

**What would clear the bar:** the tie between a product's code and its scripts written somewhere in the text. On WebsitePanel it is the installer's and build's own files, which name `Database\install_db.sql` relative to the product; on Bitwarden it is the Migrator project. That is the C# and build readers' territory.

## A project's own list of its files as the tie, measured (sixth milestone)

I measured on `c42a30d9e`, with `proxies`' solution module merged (`2ade1e894`). The question was whether the list of files a project keeps is the written tie between code and the scripts it runs. The paragraph above asked for that tie. **It clears on real code and fails on made cases, so it is built on a branch as a trial and not in the product:** branch `sql-trial-project-members`, at `98c56bbce`. The owner can compare three forms in [the stills](../../Screenshots/project-lists/README.md).

Against the bar the fifth milestone set:
- It brings back Appleseed's 30 joins and BugNET's lines.
- It joins nothing across mojoPortal's engines or BlogEngine's.
- It draws no false line on any real corpus, WebsitePanel's whole export included.
- It falls short of one part of the bar: WebsitePanel's trunk is not joined to its own `install_db.sql`, since nothing a project or solution holds names that script. That is a true line not drawn, not a false one drawn, so I count it as clearing on real code with the shortfall said.
- It fails three of the made cases.

[members.mts](members.mts) reads three things:
- every project file of any kind (`.csproj`, `.vbproj`, `.sqlproj`), with the scripts it lists as items of any kind (`Content`, `None`, `EmbeddedResource`, `Build`, `PostDeploy`…, globs read, `Remove` taken out);
- the files under an SDK-style project's folder;
- the projects each solution lists.

Its input is a scan made with every creator joined, as before. For each name that code outside SQL is joined to two or more scripts, it applies three readings:
- **all:** every creator that a project of the caller's own solutions lists;
- **one engine:** the same, when their texts mark no two engines;
- **module:** the trial's rule. Every creator that shares a solution with the caller by the module's `shareSolution` (a project by its folder, a solution by its list), when each is known to be written for one and the same engine: by its marks, read from the reader's own tokens, or as SQL Server's when a `.sqlproj` lists it.

| Corpus | Scripts: listed by a project / under an SDK project only / by none | Names joined to several | all: names / lines | one engine | module (the trial) | Left for "one of these" under the trial: names, scripts listed, scripts kept by the bound applied first |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| Appleseed | 217 / 0 / 2 | 140 (363 candidates) | 140 / 363 | 140 / 363 | 140 / 363; all 30 oracle rows back, none to a file the oracle does not name | 0 |
| BugNET | 276 / 0 / 2 | 204 (689) | 170 / 587 | 170 / 587 | 204 / 689 | 0 (the items reading leaves 34 names, 102 scripts, and keeps none of them) |
| mojoPortal | 0 / 0 / 46 | 327 (1,518) | 0 | 0 | 0, engines differ | 327, 1,518, 1,518 |
| BlogEngine | 51 / 0 / 0 | 3 (60) | 3 / 60, **all false** (three engines) | 0 | 0 | 3, 60, 60 |
| Subtext | 13 / 0 / 1 | 0 | 0 | 0 | 0 | 0 |
| eShop | 12 / 0 / 0 | 0 | 0 | 0 | 0 | 0 |
| DNN | 4 / 8 / 0 | 0 | 0 | 0 | 0 | 0 |
| WebsitePanel's trunk | `install_db.sql` in no project | 0 | 0 | 0 | 0 | 0 |
| WebsitePanel, the whole export | 0 / 0 / 52 | 2,222 (24,486) | 0 | 0 | 0: no false line to another copy, and the trunk not joined to its own `install_db.sql` either | 2,222, 24,486, 0 |

**WebsitePanel's script is listed by nothing a project or solution holds.** No project, solution or installer project names `Database/install_db.sql`. The one file that does is `Trunk/build.xml`, an MSBuild file of the build's own. Its targets `Copy` and `Exec` `Database\install_db.sql` beside `MSBuild` runs of `Sources/*.sln`. That is a written tie, but it belongs to a build file, not to a project's list, and no reader in the engine reads build targets today.

**The made cases, against the trial's rule:**
- **SQL Server Compact beside SQL Server: fails.** Its scripts carry no mark of their own, so a `.sqlproj` listing them makes them SQL Server's. This is held as an `it.fails` case in `adapters/sqlCallers.trial.test.ts` on the trial branch.
- **A three-part name in another database: fails by prediction.** The rule reads the procedure's last part only, so a call into another database meets this one's scripts.
- **An unmarked PostgreSQL script under an SDK project: fails by prediction.** With no mark the script's engine is unknown, so the rule draws none when it stands with a marked one. It draws every line when the scripts it stands with are unmarked too and a `.sqlproj` holds them.
- **mojoPortal's engines: pass.** Different marks, so none is joined.
- **A copy of the product in another solution: passes.** The module's folder reading keeps a copy out.
- **Two solutions' identical scripts: pass.** Neither shares a solution with the other's code.

**What is left for "one of these", and how much smaller its lists get.** Under the trial, only the names whose creators are written for different engines are left: mojoPortal's 327 and BlogEngine's 3. The bound shrinks none of their lists, because every creator stands in the caller's solution folder or project. So applying the bound first saves "one of these" nothing on any corpus measured. Where it does shrink a list, it shrinks it to nothing and loses the true script:
- WebsitePanel's whole export: 2,222 lists of 24,486 scripts, every one of which stands outside every solution's folder, would all be emptied, the trunk's own `install_db.sql` with the rest.
- Under the stricter items reading, BugNET's 34 lists, whose scripts are true lines the trial draws.

**The standing run on the trial branch** (`proof:real-repositories -- --strict`, 7 corpora with code naming SQL): exit 0.
- Appleseed: 47 joined, 8 known misses, 0 broken. Its 30 known misses now read as joined again, the signal that the entries are out of date.
- BugNET, Subtext, mojoPortal, BlogEngine, eShop and WebsitePanel's trunk: unchanged, none broken.
- A caveat: I switched the worktree back to the product branch while that run was still going. Appleseed, BugNET and mojoPortal were scanned with the trial's code; Subtext, the trunk, eShop and BlogEngine with the product's. By the measurement above the trial gives those four the same result (no name joined to several, or engines that differ), so the table stands. It was not run again.

**Where a project's item list should be read.** Once, in `adapters/dotnetProjects.ts`, which already reads every `.csproj` and `.vbproj` for the C# reader's reach. Its `ProjectReach` would gain "the files this project lists", and `sqlDatabases.ts` would take a `.sqlproj`'s scripts from there instead of reading the XML a second time. The solution module stays as it is: its folder reading of a project is what the trial uses, and nothing measured needs it changed for scripts. I have not built that reading. The trial needs only the module, and the item reading did not do better than the folder on any corpus. It does worse on BugNET, where the web project does not list the provider scripts that stand in its folder.

### The smaller items, built in the product, and their review

- **`88e46726f`, a script SQLCMD's `:r` runs belongs where the script that runs it belongs.** BugNET's six seed scripts, run from its post-deployment script, are now its database project's. tSQLt has two `:r` targets that no project lists.
- **`31e2a3433`, a one-part procedure name that only another schema creates is kept by its name, as a procedure** (root's ruling). The census's case that held the old behaviour, `Ship` in `openings.test.ts`, now expects the name kept, with the reason beside it.
- **`477f30f6c` and `8253afdb5`, kinds.** Every kept name the readers write carries a `KEPT_NAME_KINDS` kind, by the verb that names it (`sqlKeptKind`). The SQL reader and C# strings used to write any object for an EXEC.
- **The review.** One subagent of my tier (Claude Opus 5.5) reviewed the four commits with the code and the intents, without these conclusions. It showed three faults, mended in `43e941c3d` with a test each:
  - a `/*` inside a line comment, a string or a bracketed name hid every later `:r`; the reading now uses the SQL reader's own tokens;
  - a path from the disk's root was read as relative;
  - in C#, a name two strings name by different verbs took the first one's kind.
- **What the review suspected and did not show:**
  - a `:r` followed by a trailing comment is not read; whether sqlcmd accepts one is unverified;
  - an `EXEC` of a scalar function is kept as a procedure;
  - a column's method call (`g.Location.STDistance`) is kept as a function, as it was kept before as an object;
  - a one-part procedure name whose namesake in `dbo` is a table is neither linked nor kept, as before.

### Are lines to each script of one database's history true? What does the trail need to arrive at?

Appleseed's thirty rows were read by hand as every creator: an install script and each upgrade that creates the procedure again. The installer's own files say more than the oracle took from them:
- `Projects/Appleseed.Framework.Core/Update/Services.cs` loads `~/Setup/Scripts/History.xml`.
- History.xml lists every one of the 157 scripts in `Setup/Scripts`, in order, under a release number.
- Services.cs runs each release whose number is above the database's version, in the list's order. Line 133 of Services.cs holds that comparison.

So the procedure the code calls is the one the last script in that order created.

Measured with [history-order.py](history-order.py), over `members.mts --list` on Appleseed. Of Appleseed's 140 names:
- **92** are created only by scripts History.xml lists. Each has **exactly one last script** in its order. In 57 of them, that script drops the procedure and creates it again in its own text. The other 35 create it without dropping it in the same text; 30 of those are `1.2.8.1601_01_Procedures.sql`.
- The other **48** have a creator outside History.xml, a module's `install.sql` reached through an `install.xml` that History.xml names. Their order is not read.
- Lines to the earlier scripts of the 92 names come to **148** of the trial's lines. Each of the 148 is true as history ("a procedure of this name was created here") and false as the definition the code runs.

So **lines to every script of the history are true about the past and do not answer the question a person following the trail is asking**: which text runs when this line of code runs. The stills show the cost on one file: `DiscussionDB.cs` draws 17 lines to three scripts, and nothing says that `1.2.8.1727.sql` holds the current definition of all seven procedures. The trail needs to arrive at **the last script that creates the name, in the order the installer runs them**, with the earlier ones as its history behind it.

That order is written in the corpus: in Appleseed's `History.xml`, and in the version numbers its file names carry. But the reader of that order is a product's own installer, and so far one product's. Reading it in general is the next design question, not a rule I can build from what was measured.

## Whether products write down the order their scripts run in (seventh milestone)

A measurement and nothing built, on `33da6034d`. The question: is there a fourth form beside "none", "one of these" and lines, namely **a line to the last script that creates the name, in an order the product itself writes, with the earlier creators as its history**? Read as text only: no installer was run and no script executed.

**The instruments:**
- [run-order.py](run-order.py) sorts every `.sql` script of a corpus by what could give it a place in a run order. Given `members.mts --list` output from a scan made with every creator joined, it also asks of each name code outside SQL is joined to two or more scripts for:
  - does a kind of order place every creator;
  - is there exactly one last;
  - how does that last script create the name;
  - does a later script in the same order alter or drop it.
- [order-sample.py](order-sample.py) lays out a seeded sample for reading by hand. The reading is [appleseed-order.readings.json](appleseed-order.readings.json).
- [project-agrees.py](project-agrees.py) compares a database project's definition of a name with a history's last.

**The corpora:**
- All nineteen of the standing run's corpora were read. Five hold no `.sql` script: AzureStack-Tools, AL-Go, LazyWinAdmin, `wcf-samples` and News-Articles; News-Articles has 229 `.SqlDataProvider` files only.
- `wcf-samples` was fetched for this measurement. Its first fetch failed (`unable to write new index file`, most likely a fetch of the same checkout running at the same moment) and the second succeeded.
- Bitwarden was also read whole, beside the standing run's `src/Sql`, since its Migrator is an installer.
- I fetched no further products, for two reasons:
  - Nine products already write their order in seven different ways. Two or three more could only add ways, and the answer is the number of ways.
  - The three products where callers meet names several scripts create (Appleseed, BugNET, Bitwarden) are all in hand.

### Where a run order is written, by kind

Corpora and scripts are counted from `run-order.py` and the naming files, each read by hand to see whether it is a run order.

| Kind | Corpora (scripts covered) | A fact of the text, or a convention? |
| --- | --- | --- |
| A list in a file the installer or build reads | Appleseed: `Setup/Scripts/History.xml`, 157 scripts, read by `Update/Services.cs`, which runs each release whose ID is above the database's version, in the list's order. tSQLt: `Source/BuildOrder.txt` and five other build-order lists, 146 scripts, concatenated by `Build/tSQLt_Build.ps1` and `tSQLt_BuildTests.ps1`. | A fact. Appleseed's release IDs are not always rising (1516, then 1115), so which entries a given database runs also depends on its version. tSQLt's list also *selects*: it names `tSQLt.LogCapturedOutput.ssp.sql`, not the stray `testoutput.sql` that creates the same procedure. |
| A master script that runs others | utPLSQL: 24 SQL*Plus scripts with `@`/`@@`, covering 35. BugNET: its post-deployment `:r`, 6. tSQLt: `:r`, 2. | A fact, and the only kind the product already reads (`:r`). |
| A build or shell file naming scripts in turn | WebsitePanel: `build.xml` runs `install_db.sql` then `update_db.sql` in each of its 11 copies. Subtext: a developer's `tools/Testing/InstallDatabaseLocally.bat`, 10. utPLSQL: install shell scripts. dbatools: two PowerShell files, 10. | A fact, in each tool's own syntax (MSBuild `Exec`, `sqlcmd -i`, `sqlplus @`). |
| Code naming scripts in turn | eShop: `CatalogDBInitializer.cs`, 3 scripts in each of 4 copies. BugNET: `Install.aspx.cs` runs `BugNET.Schema…` then `BugNET.Data…`. WebsitePanel's installer: `install_db`, then `update_db`. | A fact, written as file names in a string, the order being the order of the calls. |
| Code that sorts a folder's files by the version in their names | BugNET: 37 `SqlDataProvider/*.sql` (`Install.aspx.cs`, lines 308 to 335). Subtext: 12 embedded `Installation.*.sql` (`SqlInstaller.ListInstallationScripts`), then `StoredProcedures.sql` always last. DNN: 247 `*.SqlDataProvider` (`Upgrade.GetUpgradeScripts`, `Array.Sort`). mojoPortal: 1,780 `*.config` under `SchemaUpgradeScripts` and `SchemaInstallScripts` (`Setup/Default.aspx.cs`, `Array.Sort` with its own comparer). | A convention the product's code relies on. The order lives in one call of each product's code, each sorting its own way: BugNET sorts the path strings, DNN requires `##.##.##`, mojoPortal brings a comparer of its own. **DNN's and mojoPortal's histories are not `.sql` files, so the product reads none of them as SQL.** |
| A library's order by name | Bitwarden: the Migrator runs `util/Migrator/DbScripts`, 572 scripts named by date and sequence, through DbUp's default order of script names. | A convention of a library, not written in the corpus. |
| A database project's pre- or post-deployment | BugNET: 1. | A fact. A project otherwise lists a state, not an order. |
| A version in the name, with nothing that runs them in turn | BlogEngine: each engine's `Archive` holds `…Setup2.6…` to `…Setup3.1…`, each a whole install, and `UpgradeFrom2.5To2.6`-style scripts run by hand; the current one is `Setup.sql`, with no version. | A guess, and a wrong one here: by the names, the last is an archived 3.1 setup, not the `Setup.sql` in force. |
| Folders named for releases | WebsitePanel: `Releases/1.0` to `1.1.3` and `Branches/…`, 42 scripts. | Copies of the product, not a history. Ordering them would join every caller to the newest release's copy. |
| Nothing | mojoPortal's 46 legacy `.sql`; Bitwarden's `src/Sql` (784, a state); tSQLt's tests (133); dbatools (15). | |

**Where a written order and the names' versions both exist, they agree.** This was measurable only in Appleseed: 153 of History.xml's 154 consecutive pairs follow the versions in the names (the one that does not is `1.2.8.1516` then `1.1.7.1115_00`), and both pick the same last creator for all 92 names. To use the names alone, a reader must assume:
- that the product sorts them at all;
- how it sorts: as strings (BugNET), as versions (DNN), or by dates with a sequence (Bitwarden);
- that every way of making the database runs the same list.

The last assumption fails in BugNET and Bitwarden, below.

### Under each kind, the names several scripts create

The names counted are those code outside SQL is joined to two or more scripts for, in scans made with every creator joined (a temporary switch, removed).

| Corpus | Names | What orders their creators | One last | How the last creates it, and what comes after |
| --- | ---: | --- | ---: | --- |
| Appleseed | 140 | History.xml places every creator of **92**. Of the other 48, 47 have a creator History.xml does not list (mostly a module's `install.sql`, reached through an `install.xml`) and are not ordered; 1 is ordered by its file names alone. | 92 of 92 | The last drops and creates the name, or uses CREATE OR ALTER: 58. It creates it outright after an earlier script made it, which fails on a database that ran the earlier one: 29. It creates it only IF NOT EXISTS, so the first that ran stays: 5. **A later script alters it in place: 10**, which the scan does not count as creating it. Last certainly in force by the text: **51 of 92**. |
| BugNET | 204 | **Three ways to one database**, each its own creator: the database project `BugNET.Database` (exactly one creator for 203 names), the install script `BugNET.Schema.SqlDataProvider.sql` (203), and the upgrade scripts that code sorts by name (1 to 4 per name). | Within the upgrades: 54 of 54 with two or more | On the upgrade path, **75 of 199 names are last defined by a later ALTER**, not by a creator. The project's definition equals the upgrade path's last in 125 of 160 comparable names and the install script's in 149 of 160. I read two differences by eye, and both are real (columns and a join one path has and the other lacks). |
| Bitwarden, whole | 228 | Every name has **exactly one creator in the database project** `src/Sql`, and 1 to 49 dated migrations, in DbUp's order. 28 names also have a MySQL or SQLite helper script. | Within the migrations: 45 of 45 with two or more | Every last migration drops the name first or uses CREATE OR ALTER. **The project's definition equals the migrations' last in 184 of 184 comparable names.** In one of those, the last is a later ALTER. 43 were not compared (another schema or kind). |
| mojoPortal | 327 | Nothing: the engines' legacy scripts. The real history is in `.config` files the product does not read. | none | |
| BlogEngine | 3 | Nothing written. By the names, the last would be another archive, and on other engines. | none | |
| WebsitePanel, branches / whole export | 603 / 2,222 | Release folders place only the numbered copies. Ordering copies is false. | none | |
| tSQLt | 1 | `BuildOrder.txt` lists one of the two creators. | 1 | The listed one is in force. |
| The rest | 0 | | | |

**The hand reading.** Fifteen of Appleseed's 92, seed 20261204, each read in the scripts at their lines and against History.xml's IDs ([appleseed-order.readings.json](appleseed-order.readings.json)):
- 9: in force;
- 1: in force and amended after (a table a later script alters);
- 2: not in force (a later ALTER PROCEDURE; a table created IF NOT EXISTS);
- 3: not settled by the text (CREATE without a drop after an earlier creation).

That agrees with the instrument's 51 of 92.

### What a general reader would be

**There is no general reader of "run order": each product writes its own.** Nine products write it in seven ways:
- an XML list;
- build-order text files;
- SQL*Plus and SQLCMD masters;
- MSBuild and shell files;
- code that names files;
- code that sorts a folder by a version in the names, three of them each sorting its own way;
- a library's default.

The one shared thread is a version or a date in the file name. Where checked it agrees with the written order, but it is a convention, and it fails where nothing runs the scripts in turn (BlogEngine). Only one product of nineteen, Appleseed, writes an order in a file the text alone can follow from code to list. Even there, the last creator is certainly the definition in force for only 51 of its 92 names.

Two things the count found that matter whatever is chosen:
- **An ALTER redefines.** A later `ALTER PROCEDURE` holds the definition in force, and the product does not count it as creating the name. Without it, the last creator is wrong for:
  - Appleseed: 10 of 92;
  - BugNET's upgrade path: 75 of 199;
  - Bitwarden: 1 of 184.
- **A product can keep its procedures as they now stand, apart from their history.** Bitwarden's database project equals the last migration for every name compared. BugNET's database project does not keep pace with its own upgrade scripts in 35 of 160 names.

**The sentence of a rule, with its numbers.** "A caller whose name several scripts create is joined to the one creator a SQL Server database project lists, when exactly one does; the others are its history." The rule reads the project as the database as it now stands, not an order. It would join:
- Bitwarden's 228 names, true by the comparison in 184 of 184 comparable;
- BugNET's 203, true for a database deployed from its project and differing from the upgrade path in 35 of 160;
- nothing on Appleseed, mojoPortal, BlogEngine or WebsitePanel, which have no such project.

A rule "the last in a written order" has one product to stand on, and is right there by the text 51 times in 92.

### What the earlier creators could become

The docs can carry, without any order, that a script's procedure is also created in other scripts: that is a fact of the text. Where an order is written, they can also carry which one is earlier.

What my eye says, from the stills:
- A person following code to the database needs **one line**, to the definition in force.
- The history belongs to the procedure, not to the caller: "created before in 3 scripts", on the joined script's symbol in the reader panel, opened on request.
- Lines from the caller to every earlier script are what made the seventeen-line card unreadable.
- Where nothing written settles which is in force (Appleseed's 29 re-creations without a drop, BugNET's three paths), "one of these" is the honest form, and a line would be a guess.

## A procedure several scripts create, joined to the one a database project lists (eighth milestone)

Built on `0674693b2`, from the coordinator's sentence: *a caller whose name several scripts create is joined to the one creator a database project lists, when exactly one does; the others are its history*. Hand readings were committed first (`9b21eb780`), the rule after (`a6f8063a9`), the review's mend (`db75ea26d`). **The second review broke the same guarantee by other means, so by the stop rule the rule was taken back out of the product** (the next commit restores the code of `9b21eb780`) and stands on the branch `sql-trial-project-creator` at `db75ea26d`, for the coordinator to choose.

**The rule as built on the trial branch, in one sentence:** *a caller outside SQL that names a procedure or function two or more scripts create is joined to the one creator a SQL Server database project lists, among the creators that share a solution with the caller, and to none when no creator shares its solution, when two are listed, or when an unlisted creator stands in the caller's own project.* It lives in `soleCreator` (`openings.ts`), so the C#, PowerShell and designer readers gain it together; each reads where its file stands (`sqlCallerPlace` in `sqlDatabases.ts`: the database projects and the solutions, once a run) only when the file names SQL.

**The guarantee it needs, and why the text does not give it.** The rule takes every creator a database project does not list as that project's history. Both rounds of the review broke that by showing another product's own script in the same place: first through a fallback to every creator, then through a solution that holds both products (or an unrelated solution above them, which `solutionsOf` gives a file in no listed project). The last layout the second round found (one solution listing a database project of product A and two C# projects of product B, one of them holding B's own script) is the same text as Bitwarden's: one solution listing a database project, the callers' project and a project that holds scripts creating the same names. No reading of the text tells the two apart; a rule that joins Bitwarden's 185 joins that layout too.

### What the measurement changed in the brief

[project-creator.mts](project-creator.mts) applies readings of the rule to a scan made with every creator joined (the switch, never committed).

- **"Which project, where there are several."** The coordinator's shape, among the listed creators those that share a solution first and else every listed one, and the reading that looks at every creator's solution first, drew the same joins on every corpus. They differ on a made case: a caller whose own product creates the name outside any project, beside another product's project. On two copies of Bitwarden side by side (each copy its callers, its database project, its migrations and its own solution file), every one of 386 names joined its own copy.
- **Tables and views are not joined.** On Bitwarden's whole repository the rule joins 228 names: 185 procedures and functions and 43 tables. Of the tables, 28 are named by the Entity Framework migrations for MySQL, PostgreSQL and SQLite, whose tables those migrations make without any script; a line to SQL Server's table is false. The text says nothing of a caller's engine there (the migrations' projects reference Entity Framework, which references every provider), and a table's name stands in every database a product keeps. A procedure stands only where a script creates it. So the rule takes procedures and functions only. The cost: 15 true table lines on Bitwarden and 44 tables and views on BugNET stay unlinked (two of them held as known misses in the oracles).
- **The review broke the fallback.** The reviewer (below) joined a caller to another product's project in six layouts. The fallback to every creator where none shares the caller's solution was removed, and an unlisted creator in the caller's own project now stops the join. The real corpora are unchanged by it.

### Numbers by corpus

Names code outside SQL is joined to two or more scripts for, before (every one left unlinked, as the product stands) and with the trial's rule (joined to the project's script):

| Corpus | Names | Joined after | Left unlinked after | Why |
| --- | ---: | ---: | ---: | --- |
| Bitwarden, whole (a new corpus) | 228 | 185 | 43 | tables; 28 of them other engines' |
| BugNET | 204 | 155 | 49 | tables and views, and one name no project lists |
| Two copies of Bitwarden's callers, project and migrations | 386 | 368 | 18 | tables; every join to its own copy |
| Appleseed, mojoPortal, BlogEngine, tSQLt, WebsitePanel | 140, 327, 3, 1, as measured before | 0 | all | no database project, or two |

**The oracles, held by the standing run** (in the product they stay as committed before the rule, every new line "expected"; with the trial's rule, by `--only bitwarden-whole --only bugnet --strict`):
- Bitwarden whole: 21 lines read by hand. With the rule, 17 procedures drawn as read; 2 tables expected and still undrawn (known misses of the kind bound); 2 false lines from other engines' migrations not drawn.
- BugNET: 8 lines added. With the rule, 6 procedures drawn as read; a table and a view expected and undrawn.
- BugNET's procedure oracle: its 59 known misses stay known misses. Each place is a call whose own file holds only a constant's name; the rule now joins `SqlDataProviderConstants.cs`, which holds the name, to the project's script (the 6 lines above), one step away from the place. For 50 of the 59 the hand reading named every creator (the project's script, the install script and the upgrades), for 6 the project's script alone and for 3 the project's and the install script; the rule's script is one the hand named in every case, so the two readings do not disagree. Neither is changed.
- Appleseed and every other oracle: unchanged.

### The independent review

One subagent of my tier (Claude Opus 5.5) was given the code, the sentence and none of these conclusions.
- **First pass:** one false line, shown in six layouts, all one cause: the fallback to every creator joined a caller to another product's database project when its own product's script stood outside any project, outside its solution's folder, in no solution at all, or (through one solution holding both products) inside its own project. Mended as above, with three of the layouts as cases that must join none. A minor one: `EXEC` of a name a project creates as a function joins the function (procedure and function are one class here, as a single creator already was).
- **Suspected, not shown:** a database project abandoned while migrations go on would be joined though stale. That the project is the database as it now stands is how a repository is kept, not a fact its text states; the rule's comment says so.
- **Second pass, on the mend:** the six layouts join none. Four new ones draw the same false line: a solution over both products with the caller's own script outside its project (g); an unrelated solution above both products, from C# (h) and PowerShell (i); a solution listing A's database project and two of B's projects, one holding B's script (j). Costs it said rather than hid: a caller in the Migrator's own project, beside the Migrator's scripts, joins none (l); a database-only repository with no solution joins none (m).
- **The stop rule.** One guarantee broken twice by different means: I stopped mending and measured the simplest designs that might not need it. *Explicit listing*: every creator, and the caller, must stand in a project a solution names (no nearest solution above), a creator in no listed project stops the join, and creators of other solutions only are set aside as copies. It keeps every real join (Bitwarden 185, BugNET 155, the side-by-side copies 368, by [project-creator.mts](project-creator.mts)'s `explicitBuilt`) and refuses g, h and i, but not j, which is Bitwarden's own shape. So it too needs the guarantee, and the only design that needs none is the product's: none, or the census's "one of these". Layouts g and h are now cases in `csharp.test.ts` that must join none, beside the first round's; j is not, since it would forbid Bitwarden's join by text alone.

### An ALTER, and what the trail shows of it

The SQL reader reads `ALTER PROCEDURE x` in a script that does not create `x` as a use: a line from the altering script to the one script that creates `x`, which is true, and none where several do. A person following the trail from a caller arrives at the creating script; the script that changed the definition since stands one step further, as a file that uses it. [alter-count.py](alter-count.py) counts what counting an ALTER as creating would cost: names created by one script today that would become "several" are 23 on Appleseed, 20 on BugNET, 3 on tSQLt and 0 on Bitwarden whole; names already several and altered elsewhere are 16, 99 and 5. I would change nothing in the joining: an ALTER as a creator would lose those lines where no database project settles them (Appleseed has none). What would help is on the creating script's symbol, "altered in N scripts", the owner's question with "also created in".

### SQL under another extension

[other-extensions.py](other-extensions.py) counts what reading as SQL the files that hold SQL under another name would bring:

| Corpus | Files | What names them one by one | Objects they create | Created by two or more of them |
| --- | ---: | --- | ---: | ---: |
| DNN | 299 `.SqlDataProvider` | 51 by their module's `.dnn` manifest; the core's 247 by `Upgrade.GetUpgradeScripts`, which sorts a folder | 1,372 (1,102 procedures) | 1,077 |
| News-Articles | 229 `.SqlDataProvider` | 228 by its `.dnn` manifest | 113 | 113 |
| mojoPortal | 1,780 `.config` under `Schema*Scripts` | 1,023 listed as content by a project; the installer sorts each engine's folder (`Setup/Default.aspx.cs`) | 1,352 | 1,049 |

A DNN manifest's `<script type="Install|UnInstall|Upgrade">` is a statement in the text that the file is a SQL script; mojoPortal's is only its installer's code. DNN's scripts write `{databaseOwner}{objectQualifier}` before each name, which a reader would have to read as nothing. Of the 2,837 objects, 2,239 are created by two or more of the files (every upgrade re-creates them, and mojoPortal keeps one folder per engine), and none of the three keeps a database project: read as SQL today, they would add about 2,200 names left unlinked and few lines.

## Next

- **A dialect read from the reader's own tokens**, so that comments, strings, nested comments and backslashes are the tokenizer's matter, not a pattern's. A script would be taken as one engine's only when its marks name that engine alone. A creator with no marks would be no candidate at all, rather than a winner by elimination. That is what would win back mojoPortal's 13 and the like. It is a second measured design, to be reviewed again before it is built.
- **What ties a migration to its database.** Bitwarden's `util/Migrator` is a C# project that runs `DbScripts` against the database whose project is `src/Sql`; that tie is in the C# project's text, not in any script. It belongs with the readers of C# and the census of how code names SQL.
- **One joining rule for every reader that binds a SQL name** (the brief's item 2), held until `census` lands: see this builder's handback.
