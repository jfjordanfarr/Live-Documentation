# The designer files of .NET data access, read and joined to the database

Historical: a measurement and a build of 2026-12-04, by a builder (Claude Opus 5.5, label `designers`) for the root (Claude Fable 5.2), on a worktree reset to `a057ef89c` ([the day's record, turn 1](../../2026-12-04.1.record.md#turn-1)). It follows [the census of the same day](../sql-naming-census/README.md), whose section 3 found 137 places where code names an object its own scan creates, certain from the text and unread, all in designer files. The owner's reason: their work's code is .NET Framework 4.8 with WCF services over stored procedures and Entity Framework, and a request followed on the map should reach the database.

## In short

- **Three readers, one module** (`packages/engine/src/live-docs/adapters/designers.ts`), for a typed DataSet (`.xsd`), a LINQ to SQL model (`.dbml`) and an Entity Framework model (`.edmx`). Each rule is a sentence:
  - *a typed DataSet is joined to what each of its commands names*: a command for a stored procedure by the procedure's name (a function's where it is the select of a source whose object type is `Function`), a command for a table by the table's name, a command of SQL text by the names its SQL holds;
  - *a LINQ to SQL model is joined to the table or view each `<Table Name>` names, and to the procedure each `<Function Name>` names* (the function where it is composable);
  - *an Entity Framework model is joined to each table, view, procedure and function its storage model names*: an entity set by `Table`, else `Name`, in `Schema`, else its container's name, or by its defining query; a function by `StoreFunctionName`, else `Name`, in `Schema`, else the storage model's namespace, or by its command text; a built-in function never.
- **Bound as the other readers bind**: a procedure by `procedureByName` (shared with C# and PowerShell), a table or view and a function by `bindSqlName` over objects of that kind, SQL text by `sqlStringObjects`. A name nothing in the scan creates is kept as a name (a door), as the SQL reader and a C# `[Table]` attribute keep one: the designer says outright it is a database object.
- **The census's places, brought level by its own script**: on Prime-World and Telerik Academy, every designer place naming an object the scan creates is now joined, **134 of 134** (typed DataSet 42, `.dbml` tables 33 and functions 20, `.edmx` entity sets 34 and functions 5), from 0 ([`tally-designers.json`](tally-designers.json); the census's `tally.mjs` with `DESIGNERS_READ=1`). The census said 137; its instrument also counted 3 spaced procedures as not created (it keys a function by `Name`, not `StoreFunctionName`), which are joined; 3 entity sets it counted were not reproduced on my scan of the same folder.
- **Every line added on those two repositories** (the census's `edge-diff.mts`, before against after): 97 on Prime-World and 105 on Telerik, none removed, all from designer files, every one read in [`hand-readings.json`](hand-readings.json). None is false of the text. 7 on Telerik, and 70 of the 81 from mono's SQL Server model, go to a script of **another database or another engine** that creates the same name: the shared binding's rule (a name binds to every script creating it), which builder `sql` is changing for scripts that each create the same objects. My readers call `bindSqlName`, `matchSqlObject` and `procedureByName` and follow whatever those do; a change made only inside the SQL reader would not reach them.
- **The trail from a caller to the database** (section 4): through a typed DataSet it already runs, by the generated `.Designer.cs`, which holds the commands itself; through LINQ to SQL and Entity Framework it **breaks before the designer file**: the generated class names its tables in attributes no reader reads, and the context's connection string names the model in a way no reader joins. A project's `DependentUpon` is not read.
- **Cost**: linear, 150 to 210 ms per MB on this loaded machine, the largest real files (170 KB) in 15 to 60 ms. A shared XML step was quadratic (minutes on an 8 MB model) and is mended.
- **An independent review** broke two rules by made files (a function with no schema bound in `dbo`; an empty `Schema` read as none) and found five more faults; all mended, each a test (section 6). It found no false line in the real files.

## 1. The repositories

Cloned anonymously, shallow, at their default branch's head on 2026-12-04, the large ones sparsely.

| Repository | Commit | Checked out | What it holds |
| --- | --- | --- | --- |
| nival/Prime-World (census) | `8de5df31` | `pw/branches/r1117/Tools/Billing` | a typed DataSet of 44 stored-procedure commands, two `.dbml` with their `.designer.cs`, a 400 KB database script |
| martin-nikolov/Telerik-Academy (census) | `8d18e925` | `Databases` | two `.edmx` of version 3.0 (Northwind database first, with views, function imports, spaced store names), SQL scripts of several databases |
| dotnet/ef6tools | `bc631b9c` | `*.edmx` | 26 Entity Framework test models of versions 1.0, 2.0 and 3.0, prefixed elements, an Oracle model, function mappings; no SQL |
| mono/mono | `0f53e9e1` | `mcs/class/System.Data.Linq/examples`, `mcs/tools/sqlmetal` | `.dbml` from Microsoft's designer and from DbMetal, with and without `.designer.cs`, one UTF-16; Northwind scripts for seven engines |
| ShaneMcC/websitepanel (standing run) | `eccd6a10` | two `Trunk` folders | typed DataSets with no TableAdapters (a report's) |
| dotnet-architecture/eShopModernizing (standing run) | `63bc9ec4` | whole | `.xsd` of a WCF service reference; Entity Framework 6 code first, no `.edmx` |
| microsoft/sql-server-samples (census) | `26dc1258` | `*.xsd *.dbml *.edmx *.sql *.cs *.csproj *.config` | `.xsd` that are XML schemas of PHP vendors; no designer file |
| nhibernate/nhibernate-core (census) | `c801429f` | `src/NHibernate.Test/SqlTest` | 8 `.hbm.xml` with native SQL; not built (section 7) |

Not found in time: a real typed DataSet whose commands are SQL text (Prime-World's are all procedures); the fixture's `Billing.xsd` is made in the shape Microsoft's designer writes, from its documentation and Prime-World's file. An `.edmx` whose function import renames a procedure was met in ef6tools and is in the fixture; following a rename through code was not asked.

## 2. What each designer file names outright, and what it only implies

- **Typed DataSet**: the designer's own block (`xs:annotation/xs:appinfo/DataSource`) holds each TableAdapter's main source and extra sources and the queries component's sources; each source's `SelectCommand`, `InsertCommand`, `UpdateCommand`, `DeleteCommand` holds a `DbCommand` with `CommandType` (`StoredProcedure`, `Text`, `TableDirect`) and its `CommandText`. A source's `DbObjectType` and `DbObjectName` say what object it was made from (`Function` for a scalar function called as a procedure, Prime-World line 614). The DataSet's tables (`xs:element` under the element marked `msdata:IsDataSet`) are in-memory tables: they name no database object (the census's 24 of 40 sampled bare names were such names). The `.xsd` extension is shared by every XML schema: a service reference's or a document's names nothing.
- **LINQ to SQL**: `<Table Name>` names a table or view, `<Function Name>` a procedure, or a function where `IsComposable`; `Member`, `<Type Name>` and `Method` are the code's names. Associations imply foreign keys. At run time LINQ to SQL reads the attributes in the generated `.designer.cs`, not the `.dbml`.
- **Entity Framework**: only the storage model (SSDL) names the database: an `EntitySet` by `Table` (else `Name`) in `Schema` (else, as Entity Framework reads it, its container's name: ef6tools' `PubsMinimalWithFunctionMapping.edmx` names its container `dbo` for that reason), or by a `DefiningQuery` of SQL, which the designer writes for a view or a table without a key; a `Function` by `StoreFunctionName` (else `Name`) in `Schema` (else the namespace), not composable for a procedure, or by its own `CommandText`; `BuiltIn` for the engine's own. The `store:` attributes are the generator's notes and are not run. The conceptual model and the mapping imply which code calls what (a function import mapped to a store function); the `.edmx` is embedded in the assembly at build and read at run time, so it is the run-time truth.

## 3. What was built

- `packages/engine/src/live-docs/adapters/designers.ts`: an XML element walker (comments written over by the shared `withoutXmlComments`, CDATA, processing instructions and declarations passed over, a document type's internal subset included), the three readings, the binding and the three adapters; registered in `adapters/index.ts` and the readable extensions in `config/liveDocumentationConfig.ts`.
- Offered on a designer file's card: a DataSet's tables (`data-table`) and its queries component's queries (`query`); a `.dbml`'s entity classes (`entity`) and methods (`query`); an `.edmx`'s conceptual entity types (`entity`) and function imports (`query`). None is an opening kind, so a designer file is no entry and no name in code binds to it.
- Tests: `designers.test.ts` (the walker, each reading, the binding by kind, the review's cases); the fixture `tests/integration/programs/csharp/designers/` and `tests/integration/live-docs/designers.test.ts`, whose `expected/designer-edges.json` was written by hand before the readers were run on it, with `Database/dbo.Traps.sql` creating an object for every name no rule reads.

## 4. The trail from a caller through generated code to the database

Read on the scans with [`lines.mts`](lines.mts), as it stood at the first milestone; root ruled on the two breaks the same day and both were closed later that day ([section 8](#8-the-second-milestone)):

- **Typed DataSet, Prime-World**: `API/BL/Service.cs` and `User.cs` link to `apids.Designer.cs` by type (its TableAdapters and DataTables); `apids.Designer.cs` already joined to 41 procedures before this work, since its generated code sets `CommandText` and `CommandType.StoredProcedure` (the C# by-name rule). So the trail **caller → generated class → procedure** runs, and does not pass through the `.xsd`, which now draws the same lines beside it.
- **LINQ to SQL, Prime-World**: 17 files link to `Billing.designer.cs` by type (`BillingDataContext`, the entity classes); `Billing.designer.cs` draws no line to the database. It names each table in `[global::System.Data.Linq.Mapping.TableAttribute(Name="dbo.Accounts")]` and each procedure in `[Function(Name="dbo.sp_…")]`; the C# reader reads only Entity Framework's `[Table("X", Schema = "s")]`. **The trail breaks at the generated file.** The `.dbml` reaches the database, and nothing reaches the `.dbml`.
- **Entity Framework, Telerik**: callers link to `Model.Context.cs` (`NorthwindEntities`); it links to `App.Config`'s connection string by `base("name=NorthwindEntities")`; the connection string says `metadata=res://*/Model.csdl|res://*/Model.ssdl|res://*/Model.msl`, which is how Entity Framework finds the model embedded from `Model.edmx`, and no reader joins it. **The trail breaks between the configuration and the `.edmx`.** By name alone it is ambiguous there: 15 configurations say `Model.csdl` and two `.edmx` are named `Model.edmx`.
- **`DependentUpon`**: Prime-World's project file says `Billing.designer.cs` depends upon `Billing.dbml` and `apids.Designer.cs` upon `apids.xsd` (and `LastGenOutput` the other way). No reader reads it: the project reader lists no compiled file, by design ("a system is a folder").

What would close each, for root and the owner to weigh (none is mine to build; each changes what a reader shows):
1. **LINQ to SQL**: the C# reader reads `TableAttribute(Name=…)` and `FunctionAttribute(Name=…)` (with or without `global::System.Data.Linq.Mapping.` and the `Attribute` suffix) as it reads `[Table]`: the generated file is the run-time truth, and the trail then runs caller → generated class → table, as it does for a DataSet. Sentence: *a C# class is joined to the table its LINQ to SQL `Table` attribute names, and a method to the procedure its `Function` attribute names.* The C# reader's owners today are `census`, `routes` and `proxies`.
2. **Entity Framework**: the configuration reader joins a connection string's `metadata=res://…/X.csdl` to the `.edmx` whose name, as the build embeds it, is `X`, and only where one file answers; else keeps the name. That is `dotnetConfig.ts`.
3. **`DependentUpon`** is the project's word that a generated file belongs to its designer file. As a line it would run project → file, not generated file → designer file, so it would not mend the trail; it reads better as grouping (a generated file shown under its designer), which is a question of what the map shows.

## 5. Cost

[`cost.mts`](cost.mts), each reading without its binding, best of five, on the machine shared with seven builders:

| File | Size | Time | Grown to 7.6 MB |
| --- | ---: | ---: | --- |
| Prime-World `apids.xsd` | 170 KB | 15 to 61 ms | 1.1 s (150 ms per MB) |
| Prime-World `Billing.dbml` | 21 KB | 1.5 to 3 ms | 1.6 s (214 ms per MB) |
| Telerik `Model.edmx` | 123 KB | 12 to 17 ms | 1.2 s (159 ms per MB) |
| ef6tools `NorthwindModel.edmx` | 126 KB | 13.5 ms | 1.2 s (164 ms per MB) |
| mono `northwind.dbml` (UTF-16) | 14 KB | 1.9 ms | 1.5 s (202 ms per MB) |

Before the mend of `withoutXmlComments` (`dotnetXml.ts`, which every .NET XML reader shares), the Telerik model grown to 7.6 MB took 7.4 s and ef6tools' did not finish in three minutes: the pass searched the rest of the text for a CDATA section once per comment. The review then found the twin (many CDATA sections before one comment: 77 s for 40,000); both are now searched for again only once passed. The review read an `.edmx` of 80,000 entity sets (4.9 MB) in 0.65 s; nesting 20,000 deep costs seconds (depth squared), which no designer file nears.

## 6. The independent review

One subagent of my tier (general-purpose, Opus 5.5), given the code, the rules' sentences and the real clones, none of my conclusions, told to draw a false line with a made file and to find one in real files. Its files and scans were kept in scratch until the end. What it broke, and what was done:

| Case | Kind | Mend |
| --- | --- | --- |
| A store function that writes no `Schema` was bound in `dbo`; Entity Framework's SQL generation calls it in the storage model's namespace | false of the run, against the stated rule | schema from the namespace |
| `Schema=""` on an entity set read as written, so bound in `dbo`; `Table=""` drew nothing | false; missed | an empty attribute is none |
| A `>` inside an entity's value in a document type's internal subset ended the declaration, and what followed was read as elements | false of the text | the subset is passed over whole, its literals honoured |
| `IsComposable="1"`/`"0"`, `BuiltIn="1"`, `msdata:IsDataSet="1"` misread; a DataSet's attributes found by the prefix `msdata`, not its namespace | missed and misbound | read as `xs:boolean`; by namespace |
| A source's `DbObjectType="Function"` given to its insert command too | missed | the select alone |
| `CommandType="TableDirect"` drew nothing | missed | a table's name |
| `&#x110000;` threw, and the file went unmapped | robustness | left as written |
| Many CDATA sections before one comment: quadratic | cost | as section 5 |
| `dbo.[ Orders]` trimmed to `dbo.Orders` | tiny false | parts no longer trimmed |

Not mended, said: a file in Windows-1251 with an XML encoding declaration and no byte-order mark is read as Windows-1252, since the engine's one reading step (`sourceText.ts`, not mine) does not read XML's declaration; Visual Studio's designers write UTF-8 with its mark. `OPENQUERY(Linked, 'SELECT … FROM dbo.X')` inside a DataSet's or a model's SQL binds `dbo.X` in this scan: the shared SQL reading's, as everywhere. ODBC's `{ call dbo.usp(?) }` and a command text with no verb draw nothing. No rule was broken twice by different means, so the rules stand as the sentences above.

## 7. What was not done

- **NHibernate** (`.hbm.xml`): its 117 places in the census name no object of their scan (nhibernate-core creates its procedures inside the mappings' `<database-object>`). The registry reads a kind by its last extension, so `.hbm.xml` is `.xml`; reading it needs the registry, `hasReader`, the scan's kinds and the scanner page to know a compound extension. A second milestone.
- The census's whole tally was not re-run on its 23 repositories: only the two that hold designer files changed, and their rows are in `tally-designers.json`.
- `tally.mjs` now reads designer forms as read only with `DESIGNERS_READ=1`, so that the census's own numbers of that morning still come out of it unchanged.

## 8. The second milestone

Later the same day (handed back at 08:37 UTC), on root's rulings (merged as `7fb4525cb` first): the two breaks of section 4 closed, the configuration reader brought onto the one XML walker, and a second independent review.

### LINQ to SQL's generated classes

*A C# class is joined to the table its LINQ to SQL `Table` attribute names, and a method to the procedure its `Function` attribute names (the function where it is composable).* The attribute's `Name`, a string literal; LINQ to SQL's as the compiler binds it (below). Built in `csharp.ts` where `[Table]` was already read, the binding by kind beside it.

- **Read by hand first**: Prime-World's `Billing.designer.cs` and `BillingSP.designer.cs` hold 33 `TableAttribute(Name=…)` and 20 `FunctionAttribute(Name=…)`, every one written `global::System.Data.Linq.Mapping.…`, none composable; their 53 names are the same 53 the two `.dbml` give, read in section 2, each created by the database script. mono's DbLinq examples write `[Table(Name = …)]` and `[Function(Name = …, IsComposable = …)]` under `using System.Data.Linq.Mapping;` in each file.
- **Drawn**: `Billing.designer.cs` 25 lines and `BillingSP.designer.cs` 28, all to `Scripts/billing_database.sql`, as read. The trail **caller → `BillingDataContext` → table or procedure** now runs; 17 files link to `Billing.designer.cs` by type.
- **The review's two false lines, mended**: an attribute was judged LINQ to SQL's by whether the file anywhere opened the namespace. A project's own `TableAttribute` in an enclosing namespace (C# finds it before a `using`'s) and a `using` in a sibling namespace block both drew a line. Now the judgment is made where the workspace's types are known: no line where a type of the workspace answers the attribute's name from where it stands, and the namespace must be opened in the attribute's own namespace, an enclosing one, the file, or the project's `global using`, or written (an alias of the namespace or of the attribute counts). The same review's misses closed with it: the two aliases, a `global using`, `IsComposable = (true)`.
- **Still missed, said**: `[Table]` with no `Name`, which LINQ to SQL maps to the class's name (implied, not written); a `Name` given by a constant or a concatenation; an attribute chosen by `#if`.
- **Lines to other engines**: on mono's DbLinq examples, 242 of the 295 lines from the mapping classes go to another engine's script that creates the same name (seven engines' Northwind side by side, no project files). The shared binding's, which builder `sql` is bringing under its one rule for every reader.

### An Entity Framework connection string to its model

Root's ruling: joined when exactly one `.edmx` answers, to none and said when several do; whether "one" is counted in the whole scan or in the configuration's project was mine to measure. Telerik's 15 configurations naming `res://*/Model.csdl`, against its two `Model.edmx`:

| Counted in | Joined | Unlinked |
| --- | ---: | ---: |
| the whole scan | 0 | 15 (two answer) |
| the configuration's own project | 2 (the two model projects' own `App.Config`) | 13 (none answers) |
| **the configuration's project and every project it references** | **15**, each to the model its project references | 0 |

The third is what Entity Framework does: `res://*/` searches the assemblies of the running program's output folder, which holds every referenced project's assembly, references of references included. It is built on the project graph the C# reader already reads (`dotnetProjects.ts`, a new `outputOf` beside `tiersOf`, since a classic project's compiler sees only its direct references while its output folder holds them all). *A configuration file's connection string is joined to the Entity Framework model its `metadata` names where exactly one `.edmx` answers that name in the configuration's own project or a project it references, directly or not.* Unlinked, it is said in the run's last lines ("Entity Framework models several .edmx files in reach answer" or "no .edmx file in reach answers").

The review's three false lines, mended: `res://DataB/…` names one assembly, which is now searched alone (by the name the project file publishes); a quoted `metadata` value was read as a file path; `metadata=` inside another keyword's quoted value was read. The connection string is now read as ADO.NET's builder reads it (pairs, quotes, the last of a keyword winning). Its miss of the common layered case (Web → Business → Data in classic projects) closed with `outputOf`. Still missed, said: a model linked into a project from outside it (`<EntityDeploy Include="..\…"><Link>`), a web site with no project file, `res://*/` with several models (which Entity Framework loads together).

### One XML walker

`dotnetXml.ts` now holds the walker (`xmlElements`, `xmlText`, `xmlAncestor`, `xmlChild`) beside `withoutXmlComments`, and both the designer readers and the configuration reader use it; the configuration reader's own regex walker is gone. What the old one got wrong, each now a test: a `>` inside a quoted value ended its tag (WebsitePanel's `AWStats.Viewer/Web.config` loses a setting at line 10 in each of nine copies); tags inside a CDATA section were read; entities were left undecoded (`&quot;` in Entity Framework connection strings, `&amp;` in addresses). The review compared the two walkers on every fact the configuration reader takes over 567 real `.config` files: 28 differ, by those mends, and nothing else was lost or gained. Two differences it found and the commit had not named: a prefixed element (`<x:add>`) was read by the new walker, and is now skipped as .NET's configuration system would reject it; a malformed start tag (`<add … disabled />`, `<connectionStrings clear>`), which .NET refuses to load, is now passed over where the old walker read it.

### The stop rule

Each rule of this milestone was broken once by the second review and mended; none was reviewed again, so whether a mend holds against another means is not known. The standing run held after the mends on the corpora re-run (below).

## Commands

- Clones: `git clone --depth 1 --filter=blob:none --sparse <url> <scratch>` (or `--no-checkout` then `ls-tree` to find files), `git -C <clone> sparse-checkout set …`, `git -C <clone> checkout`.
- Scans: `npm run live-docs:generate -- --workspace <folder> --stored-form <run>/scan.fpk --stored-form-only`; the "before" scan of Telerik with the three adapters taken out of the registry for the run and put back.
- `npx tsx --tsconfig ./tsconfig.base.json lines.mts <scan.fpk> <regex> [--into] [--summary]`; `cost.mts <file>…`; the census's `net-places.mts`, `edge-diff.mts` and `DESIGNERS_READ=1 node tally.mjs`.
- **Refused by the harness**, none worked around: a `git clone` given a relative path (rerun with the full path); a loop over files whose filter named `.git`; a heredoc writing the fixture's scripts and one writing edits with Python (written with the file tool instead); the reviewer's `find` whose filter named `.git`.
