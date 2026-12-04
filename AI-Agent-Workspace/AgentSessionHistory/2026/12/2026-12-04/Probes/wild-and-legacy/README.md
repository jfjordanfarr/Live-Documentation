# Code from out in the wild, legacy code included, scanned as the owner will scan theirs

Historical: a measurement of 2026-12-04, made by a builder (Claude Opus 5.5, label `wild`) for the root (Claude Fable 5.2), on a worktree reset to `2b6ea2b3e`. It answers the brief of [the day's record, turn 1](../../2026-12-04.1.record.md#turn-1): six or so public repositories new to this project, at least two plainly legacy, each scanned as the owner will scan theirs, and what a colleague would meet written down plainly. It continues [yesterday's walk of the scanning page](../../../2026-12-03/Probes/scanning-page-journey/README.md) on other code, with its instruments.

One defect was mended at its cause, behind a test that failed first: the route reader threw on Bootstrap 4's `bootstrap.js` (`b9b36037a`). Seven corpora joined the standing run (`0ea8b739d`). Everything else here is measured and handed back, not mended.

## The repositories, and why each

Chosen for difference in kind, not for a guess at the owner's code. Each was fetched by the standing run's own `fetchCorpus` (anonymous, shallow, at the pinned commit) and copied without its `.git` folder, as a TFS folder has none.

| Corpus | Commit | Files | What it stands for |
| --- | --- | ---: | --- |
| WebsitePanel, `WebsitePanel/Trunk` | `eccd6a10beb9` (2011) | 3,965 | **Legacy.** .NET 3.5 to 4, exported from Subversion: a Web Forms portal calling ASMX services through generated SOAP proxies, projects joined by assembly references to a shared `Bin` folder, VB.NET providers, a 728 KB install script holding 373 procedures, batch files, committed DLLs |
| WebsitePanel, the whole export | the same | 45,252 | The same export as a person clones it: `Trunk`, `Branches` and `Releases` side by side |
| News Articles (Ventrian) | `7c2a88c3e283` | 774 | **Legacy.** VB.NET Web Forms, a DotNetNuke module: every control's code-behind in VB, web references, committed DLLs and `.suo` files, SQL Server scripts as `.SqlDataProvider` |
| eShopModernizing (Microsoft) | `63bc9ec4414d` | 1,299 | .NET Framework 4.7 Web Forms and MVC on Entity Framework 6; a WinForms client calling a WCF service through a generated service reference |
| BlogEngine.NET | `95c84261ed94` | 2,256 | .NET 4.5 Web Forms with Web API 2 controllers called by the page's own scripts; ADO.NET with a table prefix; setup and upgrade SQL for three engines and every past version, some saved as UTF-16 |
| lazywinadmin/PowerShell | `521a4e94bec4` | 178 | A compendium of standalone Windows PowerShell scripts, helpers copied into each, a profile that dot-sources by a path it builds |
| Bitwarden server, `src/Sql` | `72b095edc6e0` | 787 | A SQL Server database project kept as scripts and never built: one table, view, function, procedure or table type a file |

No source text of these repositories is in this folder: paths, names, counts and line numbers only.

## The table, read in a minute

Command line: `npm run proof:real-repositories` with the list above, heap 2,048 MiB, load average 4.8 to 7.3 on 20 threads. Lines sampled: twenty file pairs the map draws, chosen at random by a fixed seed, each read by hand in the source ([facts.mts](facts.mts) `--sample 20`, [lines-in-source.mjs](lines-in-source.mjs) to find the places).

| | WebsitePanel trunk | WebsitePanel whole | News Articles | eShop | BlogEngine | PowerShell compendium | Bitwarden SQL |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Files | 3,965 | 45,252 | 774 | 1,299 | 2,256 | 178 | 787 |
| Read by a reader (the page's first count) | 2,817 | — | 160 | — | — | — | — |
| Command line: ended | finished, 60 s | **out of heap at 543 s** | finished, 3 s | 10 files not mapped (mended) | finished, 18 s | finished, 3 s | finished, 5 s |
| Command line: peak | — | 2,474 MiB | 230 MiB | 628 MiB | 428 MiB | 553 MiB | 234 MiB |
| Largest kinds no reader reads | 563 `.resx`, 49 `.vb` | — | **229 `.SqlDataProvider`, 217 `.vb`** | 120 `.map`, 31 `.xml` | 74 `.scss`, 50 `.xml` | 3 `.preset` | 1 `.sqlproj` |
| Lines drawn (file pairs) | 9,064 | — | 111 | — | 3,133 | **0** | — |
| Of 20 drawn lines sampled, true | 20 | — | 20 | 20 | **7** | none to sample | 20 |
| The trail a colleague follows ends at | the generated SOAP proxy, and the shared `Bin` | — | the VB code-behind | the WCF service reference | the page's script | the profile's dot-source | a table type |

(The page's walks are in the section below; the dashes in the page rows are filled there.)

## What a colleague would meet, corpus by corpus

### WebsitePanel (legacy, Subversion export)

**The whole export: the command line ran out of memory.** 45,252 files, 32,078 of them of kinds a reader reads (285 MB of text), because `Branches/` and `Releases/` hold eleven copies of the source beside `Trunk/`. The generator stopped at its 2,048 MiB heap after 543 s ("Ineffective mark-compacts near heap limit"). The leave-out preview proposed nothing for `Branches/` or `Releases/`: those are a Subversion layout, not build output. A person who drops such a checkout and presses Scan meets this at the owner's scale; the trunk alone (25 MB of read text) took 60 s.

**The trunk, the request from the portal to the database**, read by hand (`UserDeleteUserAccount.ascx`, a page of the portal, down to the procedure `GetMyPackages`):

| Link | In the source | In the facts |
| --- | --- | --- |
| `UserDeleteUserAccount.ascx` → `.ascx.cs` | `CodeBehind=`, line 1 | yes |
| `.ascx.cs` → `Code/Framework/ES.cs` | `ES.Services.Packages.GetMyPackages(...)`, line 55 | yes |
| `ES.cs` → `EnterpriseServer.Client/PackagesProxy.cs` | `public esPackages Packages { get { return GetCachedProxy<esPackages>(); } }`, line 144 | **no**: the portal's project references the proxies' assembly as a DLL in a shared `Bin` folder (`<Reference Include="WebsitePanel.EnterpriseServer.Client"><HintPath>..\..\Bin\…dll`, `WebsitePanel.WebPortal.csproj` line 88), so its 30-odd proxy types are "declared only outside the project's reach" (3,586 such names on the trunk) |
| `PackagesProxy.cs` → `EnterpriseServer/esPackages.asmx.cs` | SOAP: the proxy's `SoapDocumentMethodAttribute("http://smbsaas/websitepanel/enterpriseserver/GetMyPackages")`, line 1122; the service's `[WebService(Namespace = "http://smbsaas/websitepanel/enterpriseserver")]`, line 41. `Sources/generate_es_proxies.bat` names each `.asmx` and the proxy file made from it | **no** |
| `esPackages.asmx` → `.asmx.cs` | `CodeBehind=`, line 1 | yes |
| `esPackages.asmx.cs` → `Code/Packages/PackageController.cs` | `PackageController.GetMyPackages(userId)`, line 162 | yes |
| `PackageController.cs` → `Code/Data/DataProvider.cs` | `DataProvider.GetMyPackages(...)`, line 284 | yes |
| `DataProvider.cs` → `Database/install_db.sql`, procedure `GetMyPackages` | `ObjectQualifier + "GetMyPackages"` after `CommandType.StoredProcedure`, line 1352; `CREATE PROCEDURE GetMyPackages`, line 20949 | **no**: `DataProvider.cs` passes 69 procedure names as a bare string, and they join; it passes 170 others as `ObjectQualifier + "Name"`, and none of those joins |

The same breaks at the second tier: `EnterpriseServer/Code/OperatingSystems/OperatingSystemController.cs` makes `new OS.OperatingSystem()` (line 54), the proxy in `Server.Client/OperatingSystemProxy.cs`, referenced through `..\..\Bin\WebsitePanel.Server.Client.dll` (`WebsitePanel.EnterpriseServer.csproj` line 65): no line.

**Other places a colleague expects a line and none is drawn:**

- The 49 VB.NET providers (`WebsitePanel.Providers.Mail.MailEnable/MailEnable.vb`: `Inherits HostingServiceProviderBase`, `Implements IMailServer`, lines 41-42): no reader. Their `.vbproj` files are read and do link their project references.
- `UserControls/PasswordControl.ascx.cs` loads `Scripts/RandomPassword.js` as an embedded web resource by its dotted name (line 68; `[assembly: WebResource("WebsitePanel.Portal.Scripts.RandomPassword.js", …)]` in `Code/AssemblyInfo.cs`, line 18). All six `.js` files stand alone.
- `Reports/OverusageReport.rdlc` and its typed DataSet `OverusageReport.xsd`; `build.xml` (MSBuild under an `.xml` name) and the `build-*.bat` files that run it: not read, and said so.

**Twenty sampled lines: all true.** Designer fields to the controls they declare, `Register Src=` to user controls, code-behind to helpers, a product add-on to `ServiceController` through its project reference.

### News Articles (legacy, VB.NET)

The leave-out screen opens with "160 files will be read · 542 unsupported · 72 with nothing to read". That is true and it is the whole story: the module's code is 217 `.vb` files and its database 229 `.SqlDataProvider` scripts, and no reader reads either.

- **Drawn:** each `.ascx` to its `.ascx.vb` code-behind and to the user controls it registers; each template `.html` to its images; the two `.vbproj` files to each other. Twenty sampled lines, all true.
- **The trail ends at the code-behind.** `ViewArticle.ascx` → `ViewArticle.ascx.vb` is drawn; the `.vb` file has no symbol and no line, so the controller, the data provider and the procedures behind it are not on the map. 165 of the 217 `.vb` files stand alone.
- Missed by kind: VB.NET (all of the code); `.SqlDataProvider` (all of the database; the [strangers' record](../../../2026-12-03/Probes/strangers-on-code-like-theirs/README.md) showed DNN's need the `{databaseOwner}{objectQualifier}` tokens stripped before the SQL reader draws anything); `Web References/` (`.wsdl`, `.disco`).

### eShopModernizing (WCF, Entity Framework)

- **Ten files were not mapped**, each "text.toUpperCase is not a function": every `bootstrap.js` and `bootstrap.bundle.js` of Bootstrap 4, which the 2017-2019 Web Forms and MVC templates ship. **Mended** (below). With the mend, 1,291 of 1,291 files map.
- **The WCF boundary is not drawn.** The WinForms client's `Connected Services/eShopServiceReference/Reference.cs` (`[ServiceContractAttribute(ConfigurationName="eShopServiceReference.ICatalogService")]`, line 498) is used by the client's controller, and the service's `eShopWCFService/ICatalogService.cs` (`[ServiceContract]`, line 12) is implemented by `CatalogService.svc.cs`, but no line joins the reference to the service. The `.svcmap`, `.wsdl`, `.xsd` and `.svcinfo` beside it are not read. This is the boundary of the owner's Web API 2 gateway to WCF.
- `CREATE SEQUENCE` scripts (12 `.sql` files) are read and give nothing; `CatalogDBInitializer.cs` names them by path with backslashes (`@"Models\Infrastructure\dbo.catalog_hilo.Sequence.sql"`, line 17) and `CatalogItemHiLoGenerator.cs` reads `NEXT VALUE FOR catalog_hilo` (line 19): no line.
- Twenty sampled lines, all true (solution to project, `.svc` to code-behind, Entity Framework contexts to their entities, Autofac registrations, a stylesheet to its fonts).
- Files with no extension each count as their own kind in the "not read" list: "2 schema484738234, 2 schema537093963, …" (Kubernetes schema files).

### BlogEngine.NET (Web Forms with Web API 2 and page scripts)

- **Thirteen of twenty sampled lines are false.** All thirteen run between SQL setup scripts: `setup/SQLServer/Setup.sql` is drawn to 40 files, the MySQL and SQL CE setups and every archived version among them, because each creates tables of the same names. Counted over the whole scan ([sql-self-lines.mts](sql-self-lines.mts)): **14,774 of the 17,264 SQL lines name a table or procedure the file itself creates.** Read by hand, such a line is not a use of the other file: a script that creates `be_Categories` and fills it uses its own table. On Bitwarden's one-object-a-file project the same count is 0 of 1,372.
- The other seven are true (C# types, `<script src>` in a Razor page).
- **The page's scripts have no symbols.** 954 `.js` files, none with a symbol. `admin/app/common.js` holds 11 top-level functions, and a classic script's global functions are not read as symbols (only an ES module's exports are). The owner's vanilla JS is of this kind.
- **The page's calls to its API are not drawn.** `admin/app/editor/posteditorController.js` calls `dataService.getItems('/api/lookups')` (line 21), a wrapper over Angular's `$http` (`admin/app/data-service.js`, line 4); the route reader knows `fetch`, `axios`, jQuery's `$.ajax` family and `XMLHttpRequest`, not `$http` nor a wrapper. And `AppCode/Api/LookupsController.cs`, served by Web API 2's convention route `api/{controller}`, carries only the route "PUT " (an empty path) among its symbols.
- `Providers/DbProvider/DbBlogProvider.cs` writes its SQL with the table prefix interpolated (`$"DELETE FROM {tablePrefix}Posts …"`, line 303): no line to `be_Posts`.
- Encodings, read by the tool and independently ([bytes-census.py](bytes-census.py)): 14 UTF-16 LE with a mark (SQL Server setup scripts), 4 Windows-1252. The same files, the same counts, and the UTF-16 scripts give their symbols.

### lazywinadmin/PowerShell (a compendium)

- **No line is drawn among its 142 scripts, and that is mostly true.** Each script stands alone and carries its own copy of its helpers (`Get-DefaultMessage` is defined in five files). Of the 16 places one script names a function defined in another, 3 are mentions in comment help, not calls.
- The other 13 are `_Profiles/Microsoft.PowerShell_profile.ps1` dot-sourcing its functions: `. (Join-Path -Path $currentpath -ChildPath "\functions\Show-Object.ps1")`, lines 103-111, `$currentpath` coming from a helper that returns `Split-Path $MyInvocation.MyCommand.Path`. The scan says so: "dot-sources and imports whose path the text does not fix, left unlinked: 13". Two Windows habits stand in the way of a rule: the backslash, and the case (`Show-Object.ps1` names the file `show-object.ps1`).

### Bitwarden `src/Sql` (a database project)

- **Twenty sampled lines, all true**: procedures to the tables, views and procedures they read and `EXEC`, views to tables, functions to tables.
- **`CREATE TYPE … AS TABLE` gives nothing.** The five files under `User Defined Types/` are read and hold no symbol; 88 files name `[dbo].[GuidIdArray]` as a parameter's type (`AccessLease_ReadManyActiveByCollectionIds.sql`, line 2) and none is drawn to it. A kind we have a reader for that silently gives nothing for one statement, as `CREATE SEQUENCE` above.
- `Sql.sqlproj`, the project that lists every script, is not read, and said so.

## The kinds of miss, by how often, and whether a plain rule closes it

Counted on these seven; "plain rule" means one a person could state in a sentence and check against a hand reading.

| Kind of miss | Where, how many | A plain rule? |
| --- | --- | --- |
| **A language with no reader: VB.NET** | 217 of News Articles' code files (all of it), 49 of WebsitePanel trunk's, 539 in its whole export | No: a reader |
| **SQL kept under another name: `.SqlDataProvider`** | 229 in News Articles (and DNN's 299) | Yes, with care: read as SQL once DNN's `{databaseOwner}{objectQualifier}` tokens are taken out |
| **Lines between scripts that each create the same objects** (false lines) | BlogEngine: 14,774 of 17,264 SQL lines, 13 of 20 sampled | Yes: a name a file creates resolves to that file; a name several other files create is left unlinked and said, as the C# reader already does for types |
| **Projects joined by a DLL in a shared `Bin` folder** (`<Reference>` with a `HintPath` to an assembly a project in the folder builds) | WebsitePanel: 3,586 type names left unlinked; both tier boundaries | Yes: a `HintPath` to `X.dll` where a project of the folder has `<AssemblyName>X</AssemblyName>` is a reference to that project |
| **A generated service proxy to its service** (ASMX, WCF service reference) | WebsitePanel: 32 proxies of the enterprise server and 20 of the server, at both tiers; eShop's WCF client | Yes, by the contract: the proxy's SOAP namespace and operation, or `ServiceContract` name, against the service's `[WebService(Namespace)]` or `[ServiceContract]`; the generator's address (`X.asmx`, `.svcmap`) says it too |
| **A procedure or table named behind a prefix** (`ObjectQualifier + "Name"`, `{tablePrefix}Posts`) | WebsitePanel: 170 procedure names, none joined; BlogEngine's provider | Census's: see the note to `census` below |
| **A classic script's global functions**, and calls through a wrapper or `$http` | BlogEngine: 954 scripts, no symbol; every admin call | Globals: yes (top-level `function` and `var x = function` in a non-module script). Wrappers: no |
| **A statement kind the SQL reader passes over** (`CREATE TYPE`, `CREATE SEQUENCE`) | Bitwarden 5 files, 88 users; eShop 12 | Yes |
| **A file named by a built path** (`Join-Path`, a C# path string with backslashes, a web-resource name) | compendium 13; eShop 3; WebsitePanel 2 | Partly: a literal relative path that names one existing file, compared without case and with either slash |
| **Web API 2 convention routes** (`api/{controller}`) | BlogEngine's controllers | Yes, from the `MapHttpRoute` template in `WebApiConfig.cs`; not checked here |

## The mend: a jQuery call named after an inherited property

- **What a person would see.** On eShop, ten `bootstrap.js` files listed as not mapped, "text.toUpperCase is not a function". Bootstrap 4's script calls `$.hasOwnProperty('…')`.
- **The cause.** The route reader (`packages/engine/src/live-docs/heuristics/routes.ts`) looked jQuery's verbs up in an object literal with `member in JQUERY_VERBS`, which finds `hasOwnProperty` through the prototype. The call's method became a function, and `isHttpMethod` called `toUpperCase` on it.
- **The test**, in `routes.test.ts`: every name an object inherits, called on `$` and `jQuery`, gives no route and does not throw. It failed before the mend and passes after it, with the 48 other cases of the route reader and of `openings.ts`.
- **The mend:** the verbs are a `Map`.
- Swept for the same pitfall: `csharp.ts` looks HTTP verb attributes up by the attribute's name in an object literal (`HTTP_VERB_ATTRIBUTES[attribute.name]`, line 1017); a C# attribute named `[Constructor]` or `[ToString]` would be found through the prototype. Not met in any corpus, not mended (the C# reader is `census`'s today), listed for root.

## Text and bytes

The independent census of every file of a read kind ([bytes-census.py](bytes-census.py), Python's own codecs, nothing of the product) agrees with what the tool said on every corpus, file for file where it named them: WebsitePanel trunk 3 Windows-1252; News Articles 2; BlogEngine 14 UTF-16 LE with a mark and 4 Windows-1252; the rest UTF-8, with or without a mark. The whole WebsitePanel export holds 35 Windows-1252 files and nothing the rule does not know. No defect was found in the reading of bytes on these seven.

## For `census` (how readers join code to SQL)

- `WebsitePanel/Trunk/Sources/WebsitePanel.EnterpriseServer/Code/Data/DataProvider.cs`: 171 calls `SqlHelper.ExecuteXxx(ConnectionString, CommandType.StoredProcedure, ObjectQualifier + "Name", …)`; `ObjectQualifier` is a private static property (line 52). The 69 names passed as a bare string in the same file join; none of the 170 behind the prefix does. Procedures in `Database/install_db.sql`, 373 `CREATE PROCEDURE`, both `Name` and `[dbo].[Name]` forms.
- `…/Code/Data/EcommerceProvider.cs`: the same form.
- BlogEngine `BlogEngine/BlogEngine.Core/Providers/DbProvider/DbBlogProvider.cs`: inline SQL with `{tablePrefix}` and `string.Format("… {0}Posts …", tablePrefix)` (lines 303, 584-586); tables `be_*` in `setup/SQLServer/Setup.sql` (UTF-16).
- eShop `eShopModernizedWebFormsSolution/src/eShopModernizedWebForms/Models/CatalogItemHiLoGenerator.cs`, line 19: `SqlQuery<Int64>("SELECT NEXT VALUE FOR catalog_hilo;")`, a sequence in `Models/Infrastructure/dbo.catalog_hilo.Sequence.sql`.
- The lazywinadmin profile's dot-sources (above) are the PowerShell reader's.

## Instruments

- [facts.mts](facts.mts): reads a stored form; `--summary` by kind, `--file` one file's lines out and in, `--sample n` drawn lines at random by a fixed seed, `--alone <kind>`.
- [lines-in-source.mjs](lines-in-source.mjs): for each sampled line, the first place the source names it and where the target declares it, to read by eye. It judges nothing.
- [sql-self-lines.mts](sql-self-lines.mts): counts SQL lines that name what the file itself creates.
- [bytes-census.py](bytes-census.py): encodings by Python's codecs.
- [walk.mts](walk.mts): yesterday's walk, with `--stop-after-sources`, a suggestion of no lines read and not pressed, a two-minute bound on every step, and a trace of its steps.
