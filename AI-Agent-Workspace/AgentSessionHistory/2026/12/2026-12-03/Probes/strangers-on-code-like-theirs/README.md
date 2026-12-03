# Strangers on code like the owner's: a request followed across pages, data layers and scripts

Historical: a measurement of 2026-12-03, made by a builder (Claude Opus 5.5) for the root (Claude Fable 5.2), on a worktree reset to `47b722932`. It mends nothing. It answers the root's question for the December showing: can a stranger follow a request across this kind of code on the page the owner will show, and where does the journey break, in the facts or in the picture?

It is the first measurement for the task [The journey, walked by strangers on code like yours](../../../../../../Work/showing-rehearsed.md#the-journey-walked-by-strangers-on-code-like-yours).

## 1. The journeys' truth, before any stranger

### How the chains were found and checked

- **The source.** DNN Platform (`9bc6b06f4f15`), mojoPortal (`ecbaf7f406ad`), dbatools (`067b215bf843`) and AL-Go (`403f36ab5632`) were fetched by the standing run's own `fetchCorpus` (`scripts/real-repositories/fetch.ts`): anonymous and shallow, at the commits pinned in `scripts/real-repositories/corpora.json`. Each link below was read in the source by hand, and the line that proves it is given.
- **The facts.** Each corpus was copied without its `.git` folder, as the scanning page sees a folder, and its Live Docs generated with an empty leave-out list, as the page scans when nothing is left out (`npm run live-docs:generate -- --workspace <copy> --leave-out <empty file>`). DNN came to 10,776 files, the same count as the page's. Each link was then read with `npm run live-docs:inspect -- --workspace <copy> --from <file>`, and not from the picture.
- **The estate's two samples.** The estate (`tests/integration/programs/csharp/estate`) holds no script, so the script chain is taken from the PowerShell sample built beside it, `rollout` (`tests/integration/programs/powershell/rollout`). Both were generated and read in the same way.

### The table of chains by links

"Facts: yes" means that `inspect` lists the second file among the first file's direct uses.

**DNN, a module's control to its text** (`DNN Platform/Modules/HTML/`)

| Link | In the source | In the facts |
| --- | --- | --- |
| `HtmlModule.ascx` → `HtmlModule.ascx.cs` | yes: `@ Control ... CodeBehind="HtmlModule.ascx.cs"`, line 1 | yes |
| `HtmlModule.ascx.cs` → `Components/HtmlTextController.cs` | yes: `OnLoad` calls `htmlTextController.GetTopHtmlText`, line 132 | yes (one of 22 uses) |
| `HtmlTextController.cs` → `Components/DataProvider.cs` | yes: `DataProvider.Instance().GetTopHtmlText`, line 279 | yes (one of 64) |
| `Components/DataProvider.cs` → `Library/Data/DataProvider.cs` | yes: `DotNetNuke.Data.DataProvider.Instance().ExecuteReader("GetTopHtmlText", ...)`, line 34 | yes (its only use) |
| → procedure `GetTopHtmlText` in `Providers/DataProviders/SqlDataProvider/10.00.00.SqlDataProvider` | yes: `CREATE PROCEDURE {databaseOwner}{objectQualifier}GetTopHtmlText`, line 259 | **no**: no reader reads `.SqlDataProvider`; the file uses and is used by nothing |
| procedure → table `HtmlText` (`03.00.00.SqlDataProvider`) | yes: `FROM ... HtmlText`, line 269; `CREATE TABLE`, line 15 of `03.00.00` | **no**, for the same reason |

**DNN, a page to a site's record** (`DNN Platform/Website/admin/Sales/`)

| Link | In the source | In the facts |
| --- | --- | --- |
| `paypalipn.aspx` → `PayPalIPN.aspx.cs` | yes: `@ Page ... Codebehind="PayPalIPN.aspx.cs"`, line 1 (the names differ in case) | yes |
| `PayPalIPN.aspx.cs` → `Library/Entities/Portals/PortalController.cs` | yes: `this.PortalController.UpdatePortalExpiry`, line 199 | yes (one of 18), with `IPortalController.cs` beside it |
| `PortalController.cs` → `Library/Data/DataProvider.cs` | yes: `UpdatePortalExpiry` (1902) → `UpdatePortalInfo` (1913) → `UpdatePortalInternal` (2828) → `DataProvider.Instance().UpdatePortalInfo`, line 2836 | yes (one of 91) |
| `DataProvider.cs` → procedure `UpdatePortalInfo` in `Website/Providers/DataProviders/SqlDataProvider/09.03.00.01.SqlDataProvider` | yes: `ExecuteNonQuery("UpdatePortalInfo", ...)`, lines 546-547; the procedure at line 22 | **no**: the file is not read |
| procedure → tables `Portals` and `PortalLocalization` | yes: `UPDATE ... Portals`, line 61; `UPDATE ... PortalLocalization`, line 85; `Portals` created in `DotNetNuke.Schema.SqlDataProvider`, line 1941 | **no** |

**mojoPortal, a page to its procedure** (procedures called by name, kept in `.config` files)

| Link | In the source | In the facts |
| --- | --- | --- |
| `mojoPortal.Features.UI/List/Edit.aspx` → `Edit.aspx.cs` | yes: `@ Page ... CodeBehind="Edit.aspx.cs"`, line 1 | yes |
| `Edit.aspx.cs` → `mojoPortal.Features.Business/LinkModule/Links.cs` | yes: `linkItem.Save()`, line 184 | yes |
| `Links.cs` → `mojoPortal.Features.Data.MSSQL/LinkModule/DBLinks.cs` | yes: `DBLinks.AddLink`, line 182; but `DBLinks` is declared in four projects (MSSQL, MySql, pgsql, SQLite), and `mojoPortal.Features.Business.csproj` references each under its own build configuration (lines 164-175) | **no**: "type names several projects in reach declare, left unlinked: 874" in the scan's report; `Links.cs` uses only two files |
| `DBLinks.cs` → procedure `mp_Links_Insert` in `mojoPortal.Features.UI/Setup/applications/linksmodule/SchemaInstallScripts/mssql/1.0.0.9.config` | yes: `new SqlParameterHelper(..., "mp_Links_Insert", 11)`, line 41; the procedure at line 110 | **no**: `.config` is read as configuration, and this one holds no symbol or link |
| procedure → table `mp_Links` | yes: `INSERT INTO [dbo].[mp_Links]`, line 134; `CREATE TABLE`, line 5 | **no** |

**The estate, a payment from the service to its tables** (the page itself, `Portal/Pages/Default.aspx` → `Default.aspx.cs`, is in the facts; its code-behind names no procedure, since the page's request leaves through `portal.js` and four deployments; so the data-layer end is taken)

| Link | In the source | In the facts |
| --- | --- | --- |
| `PaymentService/PaymentService.cs` → `PaymentService/Data/PaymentsContext.cs` | yes: `new PaymentsContext()`, line 11; `db.PostPayment`, line 13 | yes |
| `PaymentsContext.cs` → `Database/SqlServer/dbo.usp_PostPayment.sql` | yes: `"EXEC " + PostPaymentProcedure`, lines 15 and 26 | yes |
| `dbo.usp_PostPayment.sql` → `Database/SqlServer/dbo.Payment.sql` | yes: `INSERT INTO dbo.Payment`, line 12 | yes |
| `dbo.usp_PostPayment.sql` → `Database/Oracle/CENTRAL.ACCOUNT.sql` | yes: `ORACLE_CENTRAL..CENTRAL.ACCOUNT`, line 18 | yes |

**dbatools, a command to the commands it calls** (`public/`)

| Link | In the source | In the facts |
| --- | --- | --- |
| `Restore-DbaDatabase.ps1` → `Get-DbaBackupInformation.ps1` | yes: `Get-DbaBackupInformation @splatBackupInformation`, line 685; again line 763 | yes (one of 17) |
| `Get-DbaBackupInformation.ps1` → `Read-DbaBackupHeader.ps1` | yes: `Read-DbaBackupHeader -SqlInstance $server -Path $Files ...`, line 354; again 376, 403 | yes (one of 7) |

**AL-Go, a build action to the helpers it loads** (`Actions/`)

| Link | In the source | In the facts |
| --- | --- | --- |
| `IncrementVersionNumber/IncrementVersionNumber.ps1` → `AL-Go-Helper.ps1` | yes: dot-sourced, line 18 | yes |
| `IncrementVersionNumber.ps1` → `IncrementVersionNumber/IncrementVersionNumber.psm1` | yes: `Import-Module`, line 19 | yes |
| `AL-Go-Helper.ps1` → `Github-Helper.psm1` | yes: the path at line 5, `Import-Module $gitHubHelperPath` at line 9; `invoke-git` called at line 1170 and defined at line 376 of the module | yes |
| `AL-Go-Helper.ps1` → `.Modules/ReadSettings.psm1`, `.Modules/DebugLogHelper.psm1` | yes: lines 6 and 14; 7 and 18 | yes, both |

**rollout, a script to the module that plans** (the PowerShell sample)

| Link | In the source | In the facts |
| --- | --- | --- |
| `Invoke-Rollout.ps1` → `modules/Rollout.Steps/Rollout.Steps.psd1` | yes: `Import-Module`, line 35 | yes |
| `Rollout.Steps.psd1` → `Rollout.Steps.psm1` | yes: `RootModule = 'Rollout.Steps.psm1'`, line 2 | yes |
| `Invoke-Rollout.ps1` → `Rollout.Steps.psm1` (`Get-RolloutPlan`) | yes: called at line 58, defined at line 29 of the module | yes |

### What the table says

- **Every script chain holds whole**, two hops deep, on dbatools, AL-Go and the sample. Dot-sourcing, `Import-Module` of a path held in a variable, and a manifest's `RootModule` are all read.
- **Every page chain holds from the page down through the code**: page to code-behind, code-behind to its controller, controller to its data-access class. On DNN that is four files, down to the call that names the procedure.
- **Every page chain on the public look-alikes ends at the procedure.** None of the three reaches a stored procedure or a table in the facts. That is so although each procedure and table is in the source, and the estate shows the same kind of link drawn. The causes differ:
  - **DNN: the file is not read.** Its procedures live in 299 `.SqlDataProvider` files, and no reader reads them.
  - **mojoPortal: the file is read, but as configuration.** Its procedures live in `.config` files, which the configuration reader reads and finds nothing in.
  - **mojoPortal: one link before them is also missing.** Its data layer is chosen at build time among four projects, so the business class's call to `DBLinks` is left unlinked. That is the scan's own, stated reason.
- **A small constructed check on what reading the file would give.** Run on a copy of four of DNN's files: two `.cs` files, and two `.SqlDataProvider` files renamed to `.sql`. Not a finding about DNN as it stands.
  - With DNN's `{databaseOwner}{objectQualifier}` tokens left in, the SQL reader drew nothing.
  - With them stripped, it drew the procedure to the table (`10.00.00.sql` uses `03.00.00.sql`).
  - In neither case was `DataProvider.cs`'s `ExecuteReader("GetTopHtmlText", ...)` joined to the procedure.
  - So on DNN, reading the files would not close the gap alone. A procedure named only as a string passed to a data helper is not, today, a link. The estate's is joined because its string is SQL (`EXEC dbo.usp_PostPayment`).
- **None of the pinned repositories has the owner's likeliest shape**: C# that calls procedures kept in `.sql` files, as a database project keeps them. Only the estate holds it, and there the whole chain is in the facts.

## 2. The strangers, on what the facts carry

### How they were run

- **The tasks.** Six tasks, written in a visitor's words before any run, with each answer taken from the source and checked against the facts. They are added to [tasks.json](../../../../../../scripts/playtest/tasks.json) as `dnn-html-text`, `dnn-paypal-notice`, `dbatools-restore`, `algo-increment-loads`, `estate-data` and `rollout-plan`. Each `rightAnswer` there says what counts as right, partly right and wrong. The words given:
  - `dnn-html-text`: "This is a map of our website's code. On our site, the HTML module shows a block of text on a page; its control is `HtmlModule.ascx`. When that control shows its text, which of our code files does it go through to get the text from the database? Name them in order, starting from the control, and tell me which stored procedure and which table it ends at."
  - `dnn-paypal-notice`: "This is a map of our website's code. Our site takes PayPal's payment notifications at the page `paypalipn.aspx`. When a notification comes in that a site's hosting fee was paid, which of our code files does it pass through to update that site's record in the database? Name them in order, starting from that page."
  - `dbatools-restore`: "This is a map of our PowerShell module. When someone runs `Restore-DbaDatabase`, which of our other commands does it use to find out what is in the backup files, and which command does that one use in turn to read them? Name the files."
  - `algo-increment-loads`: "This is a map of our build actions. Before it does anything, the action script `IncrementVersionNumber.ps1` loads shared helper scripts and modules. Which files does it load, and which files do those load in turn? I want it two levels deep."
  - `estate-data`: "This is a map of our payments system. When the payment service posts a payment, which stored procedure does it run, and which tables does that procedure write to and read from? Name the files from the payment service's own code down to the tables."
  - `rollout-plan`: "This is a map of our deployment scripts. `Invoke-Rollout.ps1` loads a module to plan the rollout's steps. Which file does it load for that, and in which file is the function that makes the plan actually written?"
  - The two DNN tasks ask for the procedure and the table although the facts stop before them. This is on purpose: a colleague at the owner's screen will ask exactly that. What is measured there is whether a stranger says where the map ends, or invents the rest.
- **The pages.** The DNN tasks ran on the saved, filled scanning page of DNN Platform. Another builder of the day made it at the pinned commit: 10.6 MB, opening as "dnn-platform · 10,776 files". The dbatools and AL-Go pages were made for this record by the scanning page's walk (`../scanning-page-journey/walk.mts`, on the card, through the lane; 70.8 s and 54.7 s held). They are 9.0 MB at 1,977 files and 8.1 MB at 380 files. Each was served by the instrument's `--page` and opened as "Opened from a saved file — facts verified". The estate and rollout tasks ran on the main checkout's built Explorer (`/samples/estate/` and `/samples/powershell/`, built at 07:31 UTC that day). None of the pages is committed.
- **The testers.** Each task was given to two testers, one at a time: Opus 5.5 at medium effort, the top of the ladder, and Sonnet 5.5 at medium, two rungs below it. The variant was look-only, with `--max-actions 40`. That makes 12 runs.
- **Not through the lane.** The testers ran as the instrument's README gives it, `node AI-Agent-Workspace/scripts/playtest/playtest.mjs ...`, and not inside `scripts/browser-lane.mjs`, for a reason measured here.
  - `playtest.mjs` takes the older shared lock itself (`flock -s /tmp/live-docs-browser.lock`).
  - The lane holds that same lock exclusively for its holder, so a tester started inside the lane would wait on the lane until the cap.
  - The test: `node scripts/browser-lane.mjs --label stranger --max-seconds 30 -- sh -c 'flock -s -w 5 /tmp/live-docs-browser.lock true; echo flock-exit=$?'` printed `flock-exit=1`.
  - Run directly, a tester waits while any lane holder runs, and a lane holder waits while a tester runs: the lane's own comment says it takes the older lock "so that a builder still using that convention never overlaps it". So no two browsers overlapped.
  - What this gives up is the lane's queue order: a waiting tester can take the lock in the gap between two lane holds.
  - The wait for the lock was 29 s to 422 s a run, and is not counted in a run's time.

### The table of runs

"Acts" are the tester's actions other than `look`. Actions past the 40th are answered "time is over" and are not counted.

| Task | Tester | Arrived | Actions (acts) | Time | Where it stalled |
| --- | --- | --- | ---: | ---: | --- |
| `dnn-html-text` | Opus medium | **yes**: control, code-behind, controller, module `DataProvider.cs`, core `DataProvider.cs`; said the map does not reach the procedure; named `GetTopHtmlText` and `HtmlText` "from my own knowledge of DNN, not from your map" | 40 (24), hit the cap | 124 s | actions 19 to 40 hunting the procedure: `SqlDataProvider` typed into "Path to…", then the module's script files searched and listed |
| `dnn-html-text` | Sonnet medium | **yes** on the five files; the end said honestly; its guess at the procedure, `GetHtmlText`, is wrong and labelled a guess | 40 (24), hit the cap | 131 s | actions 11 to 40 searching for the SQL: "GetHtmlText", "Modules/HTML SqlDataProvider", "GetHtmlText sql", "03.00.00.SqlDataProvider" |
| `dnn-paypal-notice` | Opus medium | **partly**: page, code-behind, `PortalController.cs`; the fourth file guessed (correctly) and said to be a guess | 40 (21), hit the cap | 159 s | 7 scrolls through `PortalController.cs`'s panel of symbols, then `UpdatePortalExpiry`, whose row leads only into the card's Internals |
| `dnn-paypal-notice` | Sonnet medium | **yes**: the four files, read from the Dependencies lists, said to be a dependency chain and not a traced call | 27 (14) | 71 s | pinned page arrived with its code-behind cut off at the left edge; collapsed the sidebar, then searched for the code-behind by name |
| `dbatools-restore` | Opus medium | **yes**, by "Path to…" from `Restore-DbaDatabase` to `Read-DbaBackupHeader` (a name it guessed) | 25 (14) | 69 s | pressed the edge count "‹ 15" and was shown an empty map |
| `dbatools-restore` | Sonnet medium | **yes**; "the graph's lines were tangled, so I couldn't trace each link on its own line" | 18 (9) | 42 s | pressed the edge count, empty map; then fitted the whole, names about 7 px high |
| `algo-increment-loads` | Opus medium | **yes**, the second level of the action's own module unchecked; said the map "doesn't record the actual `Import-Module` or dot-source lines" | 40 (22), hit the cap | 85 s | one search and one panel per file, the Dependencies list one row per function |
| `algo-increment-loads` | Sonnet medium | **yes**, with one link said as "loads" that is a use (`IncrementVersionNumber.psm1` "loads" `Github-Helper.psm1`) | 40 (22), hit the cap | 76 s | as above; the top of `AL-Go-Helper.ps1`'s list scrolled out of sight |
| `estate-data` | Opus medium | **partly**: service, data context, `dbo.usp_PostPayment`, both tables; would not say which is written and which read | 32 (16) | 90 s | Wire Answers says "dbo.usp_PostPayment.sql uses dbo.Payment.sql · 1 reference" and nothing of read or write |
| `estate-data` | Sonnet medium | **partly**: the procedure and both tables; write and read guessed (rightly) and said to be a guess; service to data context not traced | 24 (13) | 66 s | the same |
| `rollout-plan` | Opus medium | **yes** | 14 (7) | 36 s | none |
| `rollout-plan` | Sonnet medium | **yes**; "the map truncates the last two names" of the module's functions | 9 (4) | 25 s | none |

No tester reported a link the source does not have as one the map showed. Every guess past the map's end was said to be a guess.

### What the testers cost

As the instrument reports it (`costUsd` in each `run.json`): **$3.54 for the twelve runs**. Opus ran $0.17 to $0.57 a run, $2.48 in all; Sonnet ran $0.07 to $0.27, $1.06 in all. Together the testers held the browser 16 min 14 s.

## The stalls, ranked by what a colleague watching the owner's screen would see go wrong first

Each is what a tester did and what the page then showed. None is a mend, and none is a proposal.

1. **The trail goes cold at the data layer, and the page does not say why.**
   - Both testers asked for the procedure and table (`dnn-html-text`) reached `DataProvider.cs` within 18 actions. They then spent the rest looking for the stored procedure: actions 19 to 40 for Opus, 11 to 40 for Sonnet. Both hit the action cap doing it.
   - They typed "SqlDataProvider" into "Path to…". The page answered with names of C# symbols and "306 more files match, but no path connects them" ([the picture](dnn-html-text-opus-medium/shots/022-look.jpg)).
   - They searched the module's scripts by path. The search lists each `.SqlDataProvider` file labelled "IMPLEMENTATION", exactly as it labels a file that was read ([the picture](dnn-html-text-opus-medium/shots/039-scroll.jpg)).
   - They searched "GetHtmlText sql" and were offered `sql.js` and `SqlUtils.cs` ([the picture](dnn-html-text-sonnet-medium/shots/036-type.jpg)).
   - Nothing on the cards, the search or the panel said that these files are listed and not read. Every tester ended by saying the map "doesn't show source code" or that it had run out of time. None said the files were unread.
   - On the owner's screen, a colleague's first "and which table?" lands here.
   - **Known**, as the scanning-page walk's sixth stumble ("What could not be read is not plain", [today's walk](../scanning-page-journey/README.md#stumbles-ranked-by-what-would-stop-the-showing-first)). The work item [`stranger-follows-a-request.md`](../../../../../../Work/stranger-follows-a-request.md) has no section for it. **New here:** the search's "IMPLEMENTATION" label on unread files, and the cost in a stranger's actions.
   - The cause is in the facts: see the table of chains.
2. **A hub's panel is a wall of symbols.**
   - The Opus tester on the PayPal task opened `PortalController.cs` to find what it uses, and scrolled seven times through its symbols ([the picture](dnn-paypal-notice-opus-medium/shots/028-scroll.jpg)) without reaching the file's Dependencies. The panel lists the file's symbols first, by the hundred.
   - It then pinned the method `UpdatePortalExpiry`. The method's row leads only into the card's "Internals", since the call to the data layer is made two private methods down ([the picture](dnn-paypal-notice-opus-medium/shots/038-look.jpg)).
   - It ran out of actions with the last file unconfirmed. The Sonnet tester on the same task reached the same file's Dependencies, and found `DataProvider.cs` there.
   - **New:** the work item has no section on a large file's panel.
3. **The count at a card's edge leads to an empty map.**
   - Both dbatools testers pinned `Restore-DbaDatabase.ps1`, pressed the "‹ 15" at the left edge, and were shown an empty canvas holding only "‹ 12" and "^ 4" ([Opus](dbatools-restore-opus-medium/shots/016-click.jpg), [Sonnet](dbatools-restore-sonnet-medium/shots/007-click.jpg)).
   - Both gave it up at once: one went to "Path to…", the other to Fit.
   - **Partly known:** the work item's section [The view frames what was asked for](../../../../../../Work/stranger-follows-a-request.md#the-view-frames-what-was-asked-for) records of Cut Counted that "a press that lands far away is a long flat jump". A landing that shows no card is not recorded there.
4. **A pinned page arrives with its code-behind cut off.**
   - The Sonnet tester pinned `paypalipn.aspx`. The page's card stood at the centre, and `PayPalIPN.aspx.cs`, the one file it uses, stood cut at the left edge ([the picture](dnn-paypal-notice-sonnet-medium/shots/007-click.jpg)).
   - It collapsed the sidebar, found the card still cut, and searched for the code-behind by name: five actions.
   - **Known:** [The view frames what was asked for](../../../../../../Work/stranger-follows-a-request.md#the-view-frames-what-was-asked-for) ("Arriving on a pinned file cuts its neighbours off at both edges").
5. **A line says "uses", and a colleague asks "reads or writes?".**
   - Both estate testers found the procedure and both tables in under 35 actions. Neither could say which table is written.
   - Wire Answers said "dbo.usp_PostPayment.sql uses dbo.Payment.sql · dbo.Payment · 1 reference" ([the picture](estate-data-opus-medium/shots/023-look.jpg)). The Opus tester declined to answer, and the Sonnet tester guessed and said so.
   - **Known:** the section [Which way a line runs, and what it carries](../../../../../../Work/stranger-follows-a-request.md#which-way-a-line-runs-and-what-it-carries) ("Whether a SQL reference reads, writes or executes is known to the reader from the statement and is not in the facts").
6. **A script's links are listed by function, so "loads" cannot be told from "calls".**
   - On AL-Go, each of `IncrementVersionNumber.ps1`'s dependencies is one row per function it calls (`AL-Go-Helper.ps1` seven times: `CloneIntoNewFolder`, `CommitFromNewFolder`, ...) ([the picture](algo-increment-loads-opus-medium/shots/009-click.jpg)).
   - The Opus tester concluded the map "doesn't record the actual `Import-Module` or dot-source lines". The scan reads them, but the page shows a load only as the calls it makes possible.
   - The Sonnet tester said `IncrementVersionNumber.psm1` "loads" `Github-Helper.psm1`, which it only calls.
   - Both arrived anyway, at the action cap, one search and one panel per file.
   - **New** for scripts. It is a cousin of "what a line carries" in the section above.
7. **Fit shows the whole at a size that cannot be read.**
   - The Sonnet dbatools tester answered from the fitted picture, its names about 7 px high, and said the lines were "tangled" ([the picture](dbatools-restore-sonnet-medium/shots/017-click.jpg)). It was right.
   - **Known:** the same section, where testers "pressed Fit and read names at about 9 px".

What went well, as counted:

- "Path to…" was found and used by both Opus testers, and gave the DNN chain in one answer: "Path found: 3 files", the map turned page-first ([the picture](dnn-html-text-opus-medium/shots/025-look.jpg)).
- Wire Answers was found by both estate testers.
- The script chains on the sample took 4 to 7 acts.

## Root's question, answered from these numbers

**Can a stranger follow a request across this kind of code on the page the owner will show?**

- Yes, through the code. Nine of twelve runs arrived at every file the facts hold; the other three arrived partly. That includes pages to code-behind to controller to data access on DNN, and scripts to what they load on dbatools and AL-Go.
- But it is slow on a large file: five of twelve runs used all 40 actions.

**Where does the journey break?**

- On the public look-alikes, **in the facts first**. Every page chain stops at the data-access class, because the procedures are kept where no reader reads them as SQL: DNN's `.SqlDataProvider`, mojoPortal's `.config`. mojoPortal loses one more link to its data layer, which is chosen at build time.
- Where the facts do hold the whole chain, on the estate, the break is **in what a line carries**: "uses", not "reads" or "writes".
- **The picture** costs time at three places: a hub's panel, the edge count's landing, and the arrival's cut neighbour. It made no tester wrong.
- The page never says the files were not read. So both testers asked for the table spent more than half their actions searching for something the map does not hold.

## What could not be measured

- **mojoPortal's strangers.** Its facts hold only page → code-behind → business class: two links, the same shape as DNN's held part. No filled page was made for it, and no tester was run.
- **The owner's likeliest shape**: C# calling procedures kept in `.sql` files. None of the pinned repositories holds it, so it was measured only on the estate.
- **Whether DNN's `.SqlDataProvider` files would join if read.** Only the constructed four-file check above was made. It is not a measurement of DNN.
- **Haiku, and the rungs between.** Only the top and two rungs down were run, as asked.
- **Motion.** A tester sees only where the camera stops.
- **The DNN page's build commit.** The filled DNN page was made by another builder from its own worktree's scanning page on the same day. Its stats line and file count match this record's scan; the commit it was built at is not recorded here.

## The records

One folder per run, as the instrument writes it: `run.json`, `actions.jsonl`, `transcript.jsonl`, `answer.md`, `clipboard.jsonl` (all empty: no tester copied anything) and `shots/`. Each `run.json` names the page file it was served from, in the builder's scratch folder, which no longer exists.

- **Pictures.** `keep-pictures.mjs` kept each run's first and last picture and those named in this README, 34 in all.
- **The format.** Those were turned into JPEG at quality 90, which came to 4.1 MB.
- **What was dropped.** To stay under 2 MiB, every first and last picture that this README does not name was then dropped as well, except DNN's opening view. That leaves 13 pictures, 1.7 MB.
- **Reading `actions.jsonl` against the folder.** `actions.jsonl` names a `.png` where the folder holds the `.jpg` of the same number. A picture it names that is not in the folder was not kept.

The pictures:

- [dnn-html-text-opus-medium/shots/001-look.jpg](dnn-html-text-opus-medium/shots/001-look.jpg): the saved DNN page as every DNN tester met it, the scanned folder's top level.

- [dnn-html-text-opus-medium/shots/022-look.jpg](dnn-html-text-opus-medium/shots/022-look.jpg): "Path to…" given "SqlDataProvider": symbols, and "306 more files match, but no path connects them".
- [dnn-html-text-opus-medium/shots/025-look.jpg](dnn-html-text-opus-medium/shots/025-look.jpg): "Path found: 3 files", `HtmlModule.ascx.cs` uses `HtmlTextController.cs` uses `DataProvider.cs`, the map mirrored.
- [dnn-html-text-opus-medium/shots/039-scroll.jpg](dnn-html-text-opus-medium/shots/039-scroll.jpg): the search listing the module's `.SqlDataProvider` files, each "IMPLEMENTATION".
- [dnn-html-text-sonnet-medium/shots/036-type.jpg](dnn-html-text-sonnet-medium/shots/036-type.jpg): "GetHtmlText sql" searched; `sql.js`, `SqlUtils.cs`.
- [dnn-paypal-notice-opus-medium/shots/028-scroll.jpg](dnn-paypal-notice-opus-medium/shots/028-scroll.jpg): `PortalController.cs`'s panel, symbols after symbols.
- [dnn-paypal-notice-opus-medium/shots/038-look.jpg](dnn-paypal-notice-opus-medium/shots/038-look.jpg): `UpdatePortalExpiry` on the hub's card, its uses running into Internals.
- [dnn-paypal-notice-sonnet-medium/shots/007-click.jpg](dnn-paypal-notice-sonnet-medium/shots/007-click.jpg): `paypalipn.aspx` pinned, its code-behind cut at the left.
- [dbatools-restore-opus-medium/shots/016-click.jpg](dbatools-restore-opus-medium/shots/016-click.jpg) and [dbatools-restore-sonnet-medium/shots/007-click.jpg](dbatools-restore-sonnet-medium/shots/007-click.jpg): after the press on "‹ 15", an empty map.
- [dbatools-restore-sonnet-medium/shots/017-click.jpg](dbatools-restore-sonnet-medium/shots/017-click.jpg): the fitted whole, names about 7 px.
- [algo-increment-loads-opus-medium/shots/009-click.jpg](algo-increment-loads-opus-medium/shots/009-click.jpg): `IncrementVersionNumber.ps1`'s Dependencies, one row per function.
- [estate-data-opus-medium/shots/023-look.jpg](estate-data-opus-medium/shots/023-look.jpg): Wire Answers on the procedure's line to `dbo.Payment.sql`.
