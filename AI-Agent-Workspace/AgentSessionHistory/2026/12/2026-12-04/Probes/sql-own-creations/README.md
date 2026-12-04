# SQL scripts that create the same names: the false lines measured by cause, a rule chosen, and types and sequences read

Historical: a measurement of 2026-12-04, made by a builder (Claude Opus 5.5, label `sql`) for the root (Claude Fable 5.2), on a worktree reset to `196213b4a`. It answers the brief of [the day's record, turn 1](../../2026-12-04.1.record.md#turn-1), which started from the morning's [wild and legacy code](../wild-and-legacy/README.md): on BlogEngine.NET thirteen of twenty sampled lines were false, all between SQL setup scripts that each create tables of the same names. No source text of any corpus is in this folder: paths, names, counts and line numbers only.

## In short

- **The cause of the false lines** was one thing seen two ways: the SQL reader drew a script's name to *every* script that created an object of that name, even when the script created it itself. Measured by class on seven corpora (below), every line drawn for a name the script creates itself was false, and most lines drawn for a name two or more other scripts create were false too.
- **The rule built**, in the sentence a colleague would be told: *a name a script creates is its own; a name exactly one other script creates is drawn to it; a name two or more other scripts create is drawn to none, and the scan says how many.* The count appears at the end of a run as "names several scripts create, left unlinked", the form the C# and ASP.NET readers already use. It is `sqlCreators` in `packages/engine/src/live-docs/openings.ts`.
- **What it removes and what it costs**, by the hand reading: on BlogEngine 1,585 false lines go and 15 true ones with them; on mojoPortal 131 false and 41 true; on tSQLt about 63 false and about 75 true; on dbatools 11 false and 13 true. Bitwarden's database project, one object a file, is untouched (1,372 lines before and after). No rule measured removed the false lines without losing some true ones; this one is the only one measured that draws no false line at all.
- **Types and sequences** are symbols now (`sql-type`, `sequence`), and their uses are drawn: a parameter's, a variable's or a column's type, and `NEXT VALUE FOR`. Graded by ScriptDom, Bitwarden's 103 lines from procedures to the table types they take are all drawn, and tSQLt's six.
- **Two silent faults found and mended on the way**, each a use lost: an `UPDATE` or `DELETE` right after `SET NOCOUNT ON` (64 lines on Bitwarden), and a `CASE … END` in an `UPDATE`'s `SET` (an alias kept as a name). Bitwarden now agrees with Microsoft's parser on 1,542 of 1,542 lines, tSQLt on 837 of 837, DNN on 29 of 29, nothing invented.
- **The larger design is what would win the lost true lines back**, and is not built: see [What would recover the true lines](#what-would-recover-the-true-lines).

## The instruments

- [sql-rules.mts](sql-rules.mts) reads every `.sql` file of a folder with the checkout's own reader (`readSql`, `bindSqlName`) and, for each name a script uses that binds to something, sorts it into a class (*own*: the script creates it itself; *unique*: exactly one other script creates it; *several*: two or more other scripts do), then counts the file pairs each candidate rule would draw and draws seeded samples of each class for reading by hand. Its count of today's pairs on Bitwarden, 1,372, is the scan's own.
- [create-kinds.mts](create-kinds.mts) counts each kind of `CREATE` statement in a folder against the symbols the reader gives, to find a kind read and silently dropped.
- Microsoft's T-SQL parser through `npm run oracle:sql`, the ANTLR PL/SQL grammar through `npm run oracle:plsql`, SQLite through `npm run oracle:sqlite`.

## The false lines by their cause

File pairs drawn between SQL scripts, by the class of the uses that draw them, with the scan of `196213b4a` (before any change):

| Corpus | SQL scripts | Pairs drawn | by an own name only | by names several others create | by unique names |
| --- | ---: | ---: | ---: | ---: | ---: |
| BlogEngine.NET | 51 | 1,600 | 1,065 | 535 | 0 |
| mojoPortal | 46 | 172 | 24 | 148 | 0 |
| tSQLt | 281 | 798 | 7 | 131 | 660 |
| dbatools (its `bin/maintenancesolution`) | 25 | 35 | 11 | 13 | 11 |
| DNN Platform | 12 | 6 | 0 | 0 | 6 |
| utPLSQL | 78 | 9 | 0 | 0 | 9 |
| Bitwarden `src/Sql` | 784 | 1,372 | 0 | 0 | 1,372 |
| *Bitwarden, the whole repository (not in the standing run)* | 1,377 | 11,269 | 920 | 10,343 | 6 |

(A pair drawn by uses of more than one class is counted under "several" when any of its uses is of that class, else under "unique" when any is; tSQLt's 131 include 11 pairs that a unique name also draws, and that every rule keeps.)

**Read by hand.** Each class was sampled (seed 20261204, up to fifteen a class a corpus) and read in the source; the lines kept as the standing run's oracle are in `scripts/real-repositories/expectations/{blogengine,mojoportal,tsqlt,dbatools}.lines.json`, committed before the mend (`2e3f4456a`) and held then as read: every false line drawn, every true line drawn.

- **An own name: false, every one read** (BlogEngine 13 + 15, mojoPortal 5, tSQLt 10, dbatools 11). A script that creates `be_Categories` and fills it uses its own table, not another engine's setup or an archived version's; a bundle that creates every procedure again uses its own copies. The neighbours the brief named fall here: `IF NOT EXISTS … CREATE` and a script that drops and recreates both create the name themselves.
- **A name several others create: mostly false, sometimes true.**
  - *Another engine's script, or an archived version's*: false. BlogEngine's upgrades drawn to the setups of the other two engines and of every past version (15 of 15 sampled false); mojoPortal's 127 pairs across its four engine folders.
  - *A scratch, experiment or test copy*: false. tSQLt's `Source/testoutput.sql`, `Experiments/` and `Tests/tSQLt.AssertNotEquals.ssp.sql` create objects the build creates from other scripts (`Source/BuildOrder.txt` lists what the build runs); about 56 pairs.
  - *True with a namesake*: an upgrade to the setup of the version it upgrades from (BlogEngine: exactly 15, counted by name, e.g. `MSSQLUpgradeFrom3.0to3.1.sql` to `MSSQLSetup3.0.0.0.sql`); an upgrade to its own engine's create script (mojoPortal 41); a caller to the build's own script for the object (tSQLt about 75); a procedure to the single-object script beside the bundle that creates everything again (dbatools 13, and the procedure's own error message names that script).
- **A unique name: true**, every one read (tSQLt, dbatools, DNN, Bitwarden's twenty of the morning).

## The rules weighed

Pairs drawn under each candidate, from the same reading:

| Corpus | Today | own: a script's own names draw nothing | **own + unique (built)** | own + nearest folder | own + named for it |
| --- | ---: | ---: | ---: | ---: | ---: |
| BlogEngine | 1,600 | 535 | **0** | 0 | 0 |
| mojoPortal | 172 | 148 | **0** | 31 | 0 |
| tSQLt | 798 | 791 | **671** | 678 | 700 |
| dbatools | 35 | 24 | **11** | 11 | 16 |
| DNN, utPLSQL, Bitwarden `src/Sql` | unchanged by every rule |  |  |  |  |
| Bitwarden whole repository | 11,269 | 10,349 | **11** | 2,324 | 3,717 |

- **own alone** removes only the own class: BlogEngine keeps 535 pairs, 520 of them false. Not enough.
- **own + unique** (built) draws no line to a name with a namesake, so it can draw no false line of this kind. Its cost is every true line with a namesake, listed above, said as known misses in the standing run's oracles (truth `expected`, with why), never dropped.
- **own + nearest folder** (of several, the one sharing the longest folder path, when only one does) keeps mojoPortal's 31 same-engine lines and Bitwarden's 1,372 database-project lines, but draws false lines in tSQLt: four callers in `Tests/` to the copy `Tests/tSQLt.AssertNotEquals.ssp.sql` and one experiment to another experiment's copy of `tSQLt.TestResult`. A folder is not a database: tSQLt's `Tests/` and `Source/` are one. Not built.
- **own + named for it** (of several, the one script whose file name, split at its dots, holds the object's name, as `tSQLt.TableToText.ssp.sql` or `CommandExecute.sql`, when only one does) keeps 34 more true lines on tSQLt and dbatools, every one read true, and 3,675 on the whole Bitwarden repository. But it keeps 31 false ones there: Bitwarden's MySQL and SQLite helper scripts drawn to SQL Server's `src/Sql` table scripts, another engine's. Not built; it is the best candidate if the owner prefers fewer lost lines to none false, and it changes what a person is shown, so it is theirs to choose.

## What a person is told

The run's last lines, and the standing run's table, carry "names several scripts create, left unlinked: N": 89 on BlogEngine, 190 on mojoPortal, 77 on tSQLt, 5 on dbatools, 4,064 on the whole Bitwarden repository. Nothing is written into a file's doc for such a name (as for the C# reader's type names several projects declare). The review below says plainly that a person meeting a near-empty SQL map on BlogEngine or mojoPortal is not told *why* beyond that count. The guidance given on 2026-11-21, one database to a scan, is what that count points to; on the whole Bitwarden repository, a database project scanned beside its migrations, it would say to scan `src/Sql` alone.

## What would recover the true lines

Every true line lost has a namesake in another database: another engine (BlogEngine, mojoPortal, Bitwarden's MySQL and SQLite helpers), another version (BlogEngine's archive), a migration history (Bitwarden), a scratch or test copy (tSQLt), or a second installation form (dbatools' bundle). Telling them apart is "a dialect and a database for each SQL script", the design held in direction.md: the scripts' bounds from a project file (Bitwarden's `Sql.sqlproj` lists `src/Sql`; tSQLt's `Source/BuildOrder.txt` lists the build's scripts), a dialect read from the text, and a database named in it (eShop's scripts open with `USE [Microsoft.eShopOnContainers.Services.CatalogDb]`). Measured here as the reason for that design, not built.

## Types, sequences, and the sweep of statement kinds

[create-kinds.mts](create-kinds.mts) on the standing run's SQL corpora, `CREATE` statements the reader gave no symbol before this work:

| Kind | Where | Now |
| --- | --- | --- |
| `TYPE` | Bitwarden 5, tSQLt 17 (9 at the script's level), mojoPortal 90 (PostgreSQL), utPLSQL 4 (117 with its `.tps` files) | **a symbol, `sql-type`**; its uses drawn |
| `SEQUENCE` | eShop 12, mojoPortal 34, utPLSQL 6 | **a symbol, `sequence`**; `NEXT VALUE FOR` drawn |
| `TRIGGER` | tSQLt 1 | known since 2026-11-19 (the ScriptDom register's one entry); not mended |
| `SYNONYM` | utPLSQL 3 | not mended: a synonym's use and its target are a reading step of their own |
| `PACKAGE`, `PACKAGE BODY` | utPLSQL 5 each | held for the owner since 2026-11-19 |
| `INDEX`, `SCHEMA`, `ROLE`, `USER`, `LOGIN`, `DATABASE`, `CERTIFICATE`, `ASSEMBLY`, Service Broker's `QUEUE`, `SERVICE`, `CONTRACT`, `MESSAGE TYPE`, `EVENT SESSION` | across all | not objects a query names; not mended |

How a type is read: the types `@p [AS] type` declares in a procedure's or function's parameters, a `DECLARE`'s variables, and a column of `CREATE TABLE`, `CREATE TYPE … AS TABLE` or a table variable. A type binds to types alone (SQL Server keeps `sys.types` apart from `sys.objects`), by the user's default schema and then `dbo`, never the module's (Microsoft Learn, CREATE TABLE, *type_schema_name*). A type nothing in the scan creates keeps no name: `INT`, `sysname`, `hierarchyid` and Oracle's `VARCHAR2` are written as any other. Oracle's `CREATE TYPE BODY` makes no symbol. A source language's SQL strings read neither a type nor `NEXT VALUE FOR` yet (see *For census*).

Graded after the work: Bitwarden `src/Sql` 784 of 784 objects and 1,542 of 1,542 lines (types 103 of 103); tSQLt 1,534 of 1,535 objects (the trigger) and 837 of 837 lines (types 6 of 6); DNN 51 of 51 and 29 of 29; utPLSQL's types 117 of 117 and sequences 4 of 4 found, its dependency lines exactly as before (337 right, 370 invented, the packages held); mojoPortal's SQLite script 40 of 40 tables. eShop's sequences are symbols, but the line its C# expects is still undrawn (below).

## The independent review

One subagent of the builder's tier, given the code and the rules' sentences and none of these conclusions, made 48 cases and swept all 1,857 cached `.sql` files. What it broke, and what became of it:

- **Mended, its cases now tests:** a `DECLARE` with no `;` ran into the next statement, so `SELECT @n AS Total, @Done AS Flag` drew a line to a type `Flag` (a fault of this work's own reading of declarations); a type written without its schema was bound by its procedure's schema (this work's choice, and the oracle's, against the documentation it then cited; both now bind it by `dbo`); `UPDATE TOP (n)`, `DELETE TOP (n)` and `INSERT TOP (n)` read nothing (an older fault, met in Bitwarden's migrations).
- **Found and not mended, each older than this work and listed for the next SQL round:** MySQL's `#` comments and backslash-escaped apostrophes read as SQL (BlogEngine's `MySQLSetup2.6.0` to `2.8.0`, line 491); `TRIM(' ' FROM x)`, `EXTRACT(… FROM x)`, `IS DISTINCT FROM x` and `REVOKE … FROM principal` read as table sources; MySQL's `ON DUPLICATE KEY UPDATE`; Oracle's `ON COMMIT DELETE ROWS` (utPLSQL, three files) and a SQL*Plus `PROMPT` after `SET` (utPLSQL `examples/RunUserExamples.sql:6`); PostgreSQL's `public.` names, never read since `PUBLIC` is reserved in T-SQL (mojoPortal's pgsql functions and types); a PostgreSQL or MySQL function's body and schema carried to the end of the file, which has no `GO`; a subquery's `FROM` hiding an `UPDATE`'s or `DELETE`'s target; a common table expression's name hidden for its whole batch; a multi-statement function's `RETURNS @t TABLE (…)` columns; DNN's `{databaseOwner}{objectQualifier}` names opening no body; the engine's own `inserted`, `deleted`, `sp_rename`, `dual` kept as names; `CREATE INDEX … ON t`, a synonym's target, `SELECT … INTO` and `GRANT` drawing no line.
- **Against the rule itself:** a name a procedure's body creates when it runs counts as the script's own, so another procedure of the same file draws nothing to the script that really creates it. Said here as a cost; not mended.
- **Against the oracle's independence:** the review found two places the ScriptDom grading shared a choice with the reader (the type's schema, now mended on both sides from the documentation; a subquery's alias read as the statement's own table source, not mended).

By the brief's rule, the review was one round: it broke the type reading by two means, both mended; it was not run again.

## For census (how C# and PowerShell join code to SQL)

`sqlStringObjects` and the C# reader's procedure names still draw a name to *every* script that creates it ("One procedure, however many scripts create it … Each script that creates that procedure is joined", `csharp.ts`). On mojoPortal or eShop that draws C# to every engine's or every solution's copy. Proposed, not done: the same `sqlCreators` rule, minus the own case. Also proposed: reading `NEXT VALUE FOR` in a string (eShop's `CatalogItemHiLoGenerator.cs:19`, `SELECT NEXT VALUE FOR catalog_hilo`, has no verb the C# reader takes for SQL; and four solutions each create `catalog_hilo`, so the rule would leave it unlinked anyway, unless the C# project's reach chose the copy in its own project).

## Verified

See the handback of this builder for the gate's result; the oracle figures are above. The standing run on the six SQL corpora after the work: every false line read by hand no longer drawn (BlogEngine 17, mojoPortal 6, tSQLt 5, dbatools 2), every true line lost one the reading predicted (BlogEngine 2, mojoPortal 5, tSQLt 4, dbatools 2, now `expected` with why), Bitwarden's table-type line drawn (now `true`), eShop's 20 true lines held.
