# Projects joined by a DLL in a shared Bin folder: the census, the hand readings and the rule

Historical: a measurement and a mend of 2026-12-04, made by a builder (Claude Opus 5.5, label `bin`) for the root (Claude Fable 5.2), on a worktree reset to `099b199e8`. It answers one end of [the colleague's trail](../wild-and-legacy/README.md#websitepanel-legacy-subversion-export) that stayed open after [the service proxies were joined](../service-proxies/README.md): `ES.cs` → `EnterpriseServer.Client/PackagesProxy.cs`, **no**, because WebsitePanel's portal references the proxies' assembly as a DLL by a `HintPath` into a shared `Bin` folder, not as a project, and the C# reader read only `ProjectReference`.

The census and the oracle were committed before the rule was built (`e655ec928`).

## What a HintPath names: the census

[hintpaths.mjs](hintpaths.mjs) reads every project file of a folder by plain text, nothing of the product. For each `<Reference>` with a `<HintPath>` it records three things. First, the projects that build the very file the path names: the project's `OutputPath` or `OutDir`, joined with its `AssemblyName` (else the project file's name) and `.dll` or `.exe`, with an SDK-style project's target-framework folder. Second, the projects whose assembly has the file's name. Third, what nearness (the most folders shared) and the solutions (`.sln` lists naming both projects) would choose among them. Paths are resolved from the project's folder as Windows reads them. Its rows, one a reference, are `hintpaths-<corpus>.txt`. Run it again with `node hintpaths.mjs <folder> --rows`.

| Corpus | HintPaths | One project builds that file | Several do | None does: one project has that name | several have it | none has it (a vendor's: in the scan / under `packages\` / elsewhere) |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| WebsitePanel trunk | 76 | **20** | 0 | 0 | 0 | 56 (51 / 0 / 5) |
| WebsitePanel, the whole export | 899 | **216**, each among the 11 projects of that name | 0 | 0 | **15** | 668 (604 / 0 / 64) |
| DNN Platform | 4 | 3 | 0 | 1 | 0 | 0 |
| Appleseed | 217 | 2 | 0 | 0 | 0 | 215 (193 / 0 / 22) |
| mojoPortal | 124 | 0 | 0 | 0 | 0 | 124 (32 / 92 / 0) |
| BugNET | 73 | 0 | 0 | 0 | 0 | 73 (0 / 70 / 3) |
| Subtext | 55 | 0 | 0 | 0 | 0 | 55 (52 / 0 / 3) |
| BlogEngine.NET | 27 | 0 | 0 | 0 | 0 | 27 (4 / 23 / 0) |
| eShopModernizing | 308 | 0 | 0 | 0 | 0 | 308 (0 / 308 / 0) |
| News Articles | 8 | 0 | 0 | 0 | 0 | 8 (1 / 0 / 7) |

The other seven corpora of the standing run hold no project file with a `HintPath`. No `OutputPath` of any corpus uses a property. No `AssemblyName` of any corpus uses one either.

What this says:

- **The path settles it wherever it can.** Every reference that names one project's build names it among copies. On the whole export each of the 216 has eleven namesakes, and the path names the copy's own `Bin` (`Releases/1.1.0`'s portal → `Releases/1.1.0/Bin/…`). None of the 241 built files is committed to the scan: each path names a file only a build makes.
- **What the path does not settle**, the 15 on the whole export, read by hand:
  - Branch 1.2.0's `HyperVForPC` references `..\WebsitePanel.Server\bin\WebsitePanel.Providers.Base.dll`. That is a copy which the server project's build leaves in its own `bin`; `Providers.Base` builds to `..\..\Bin\`.
  - Release 1.0.1's five tool references name `..\..\..\Build\`, which only `build.xml` fills.
  - The installer's references name its own checked-in `Lib\` copies. Some name a `Trunk\Bin` one `..` short of the layout they were written in.
  - DNN's one: `DotNetNuke.Instrumentation` is SDK-style and builds into `bin\netstandard2.0\` and `bin\net48\`, while the reference names `bin\`. The referencing provider uses none of its names.
- **Nearness was never wrong, but it is a guess.** It chose one project in 6 of the 15: the HyperV copy, which by hand is its own branch's, and the five 1.0.1 tools, plausibly their own release's. It tied in the other 9. In all 9 references where the path named a project but nearness tied (the installer's releases naming `WebsitePanel/Releases/1.1.2/Bin`), the path was right. Nearness adds 6 joins on a whole export of 899 references, and none on any one copy. Not built: the brief's rule of the day is that what the text does not fix is said, not guessed.
- **The solution file does not tell copies apart here; it would lose every join.** All 216 joined references run from a project to one that its own solutions do not list. The portal's `WebsitePanel.WebPortal.sln` does not list `WebsitePanel.EnterpriseServer.Client`: the tiers are built by separate solutions into one `Bin`. So the `proxies` builder's solution reader (`dotnetSolutions.ts`) is not what this rule needs, and is not used.
- **A Web Site project's `.refresh` files: none in any of the seventeen corpora.** So they were not measured and are not this milestone. Today a file no project holds sees every declaration of the scan, unless several namesakes stand (`narrowFor` in `csharp.ts`).

## The oracle, read by hand before the rule

- **WebsitePanel trunk** (`scripts/real-repositories/expectations/websitepanel-trunk.lines.json`). Of the 3,587 names left unlinked as "declared only outside the project's reach", 24 were sampled by a fixed seed ([sample-outside.mjs](sample-outside.mjs) `--sample 24`, seed 20261204) and each was read in the source:
  - **14 are types a project referenced by a HintPath declares**, held as expected lines: `BusinessErrorCodes`, `CrmErrorCodes`, `UserRole`, `PackageInfo`, `Quotas` and others, in the portal's modules, the enterprise server and the import tools. The morning's two, `ES.cs` → `PackagesProxy.cs` and `OperatingSystemController.cs` → `OperatingSystemProxy.cs`, were already held.
  - **10 are not uses of a type at all.** Each is a local variable, parameter or property that shares its name with one of the lowercase classes generated in `Providers.HostedSolution/CRMProxy.cs` (`service`, `template`, `email`, `account`, `list`, `site`, `contact`, `Response`). Nine file pairs are held as false lines, which must never be drawn. No reference reaches `Providers.HostedSolution`, so the rule cannot draw them; but a wider reach would, which is why they are held.
- **The whole export** (`websitepanel-svn.lines.json`), for the copies:
  - Branch 1.2.0's `ES.cs` → its own `PackagesProxy.cs`: expected.
  - → Trunk's, and Trunk's → the branch's: false.
  - The HyperV copy-in-a-`bin` case: expected, and said, not drawn.
  - The installer's `ES.cs` → any release's `SystemProxy.cs`, through a checked-in DLL: false.

## The rule, in three sentences

1. A project builds the file named by its last `AssemblyName` (else its file's name), with `.exe` for an `Exe` or `WinExe` output type and `.dll` otherwise. It builds that file into each folder an `OutDir` of the file names, else each folder its `OutputPath`s name. An SDK-style project builds into a target framework's folder under that, and under it a `RuntimeIdentifier`'s, unless it says not to.
2. A `<Reference>` whose `<HintPath>` names the very file one project of the scan builds is a reference to that project. The path is compared as text without regard to case, above the scanned folder too. The project's folder joins the referencing project's direct tier and its output set, and passes nothing of its own on.
3. A path that names no one project's build joins nothing. Where a project of the scan builds an assembly of that name, even one whose output folder the text does not place, the project file's doc says so ("assembly references whose HintPath names no one project's build, of an assembly a project of the scan builds, left unlinked"). The names that then cannot be bound are counted as before. Nothing is guessed by name or by nearness.

It is built once, in `dotnetProjects.ts`. Every consumer of `ProjectReach` gains it there:
- the C# reader's tiers;
- the configuration reader's output set (`res://*`);
- the project reader (`project.ts`), which draws the project file's line to the project that builds the DLL and says the unsettled references.

The project reader now asks for the assembly name and output type through the same `projectProperty`, so a project's name and the file it builds are one reading.

[reach-census.mts](reach-census.mts) asks the product the same question as the census, on every corpus. Joined, said and vendor's agree with the plain-text census on all ten: trunk 20 / 0 / 56, whole export 216 / 15 / 668, DNN 3 / 1 / 0, Appleseed 2 / 0 / 215, the rest none joined. With the shared `Bin` above the scanned folder (the trunk's `Sources` scanned alone), 20 are joined, the same as from `Trunk`.

## What the map then shows

**WebsitePanel trunk**, generated alone with the standing run's (empty) leave-out list and `--verbose`, before (`e655ec928`) and after:

| | Before | After |
| --- | ---: | ---: |
| File pairs drawn | 9,133 | 10,704 (+1,571, none lost) |
| Into `Providers.Base` / `EnterpriseServer.Base` / `EnterpriseServer.Client` / `Server.Client` / `EnterpriseServer` | — | 842 / 596 / 69 / 47 / 17 |
| Type names "declared only outside the project's reach" | 3,587 | 1,352 |
| Lines read by hand: true drawn / false drawn / expected missing | 26 / 0 / 18 | 42 / 0 / 2 (the 16 HintPath lines brought from expected to true) |
| Of 20 added lines sampled by seed ([new-lines.mts](new-lines.mts)), true by hand | — | 20 |

The 1,352 names still unlinked were not read further. Ten of the twenty-four sampled before the rule were no type uses (the CRM proxy's lowercase classes), and those stay unlinked, as they should.

**Five copies side by side.** This is the whole export with six releases and three side products left out ([copies.leave-out.txt](copies.leave-out.txt)): Trunk, three Branches, Release 1.0 and the installer's own trees, 21,435 files. It finished within the standing run's 2,048 MiB heap. Before ran from `e655ec928`, exported apart; after ran from this worktree. Held by [check-lines.mts](check-lines.mts) against `websitepanel-svn.lines.json`:

| | Before | After |
| --- | ---: | ---: |
| File pairs drawn | 50,342 | 58,365 (+8,023, none lost) |
| Added lines that cross from one copy into another | — | 51, all from the installer's trunk into WebsitePanel's trunk, whose `HintPath`s name `..\..\..\..\WebsitePanel\Trunk\Bin\`: what the text says; no line from one copy of the product into another |
| Type names "declared only outside the project's reach" | 18,887 | 7,508 |
| Assembly references said as left unlinked | — | 16: the installer's branches and releases (its own `Lib\` copies, or a `Trunk\Bin` path one `..` short), and the HyperV copy-in-a-`bin` |
| Lines read by hand | branch 1.2.0 `ES.cs` → its own `PackagesProxy.cs` not drawn | drawn; the four false lines across copies not drawn; the HyperV line not drawn (said) |

The 20 added lines sampled by seed (`new-lines-copies.txt`) each run within one copy, from a file to a type of the same copy's referenced project. They were not each read in the source; the trunk's 20 were.

**The standing run**, `npm run proof:real-repositories -- --strict`, all seventeen corpora, at `7c03268b8`, with a cache folder of its own (the corpora linked in, so that other builders' runs in the shared cache were not overwritten), at load average 15 to 30. Exit 0, no strict finding. Every corpus held to lines read by hand lost no true line: WebsitePanel's trunk 42 true drawn, 0 false drawn and 2 known misses; eShop 20; BlogEngine 7 with 17 false no longer drawn; Bitwarden 21 of 21. The three procedure oracles broke no place: Appleseed 17 joined, BugNET and Subtext 0. WebsitePanel's whole export ran out of its 2 GiB heap after 1,004 s, as it did this morning.

Type names "declared only outside the project's reach": WebsitePanel trunk 3,587 → 1,352; Appleseed 22 → 20. Unchanged: DNN 1, BugNET 35, Subtext 35, BlogEngine 356. The "before" figures for Appleseed and the others are the shared cache's last runs of the day, made by others from trees without this rule. Assembly references said as left unlinked: DNN 1 (`DotNetNuke.Instrumentation`); no other corpus the standing run finishes.

## The colleague's trail, read again

`UserDeleteUserAccount.ascx` down to the procedure, each step as the after-scan of the trunk draws it ([trail.lines.json](trail.lines.json), held with check-lines.mts):

| Step | In the source | Drawn |
| --- | --- | --- |
| `UserDeleteUserAccount.ascx` → `.ascx.cs` | the `CodeBehind` directive | yes |
| `.ascx.cs` → `Code/Framework/ES.cs` | names `ES`, line 55 | yes |
| `ES.cs` → `EnterpriseServer.Client/PackagesProxy.cs` | `esPackages`, line 144, through the `HintPath` `..\..\Bin\WebsitePanel.EnterpriseServer.Client.dll` | **now yes** (no before) |
| `PackagesProxy.cs` → `EnterpriseServer/esPackages.asmx.cs` | the SOAP binding, by the contract rule | yes |
| `esPackages.asmx` → `.asmx.cs` | the `CodeBehind` directive | yes |
| `esPackages.asmx.cs` → `Code/Packages/PackageController.cs` | line 162 | yes |
| `PackageController.cs` → `Code/Data/DataProvider.cs` | line 284 | yes |
| `DataProvider.cs` → `Database/install_db.sql`, `GetMyPackages` | line 1352, behind `ObjectQualifier +` | the file pair yes, by 69 procedures named as bare strings; **not this procedure**, as this morning |

At the second tier `OperatingSystemController.cs` → `Server.Client/OperatingSystemProxy.cs` is now drawn too.

## What is still not reached

- **The procedure behind the prefix.** On the trunk, 170 procedure names are passed as `ObjectQualifier + "Name"`. This is the SQL census's ground, not this rule's.
- **References whose path settles on no one project**: 15 on the whole export and 1 on DNN, said and not drawn. Among them is a copy of a DLL another project's build leaves in its `bin`. MSBuild finds that copy only because a build ran first, and the text does not say which project made it.
- **A default output the project file does not write**, such as an SDK-style project's `bin\Debug\net48\`. None is referenced in any corpus. Such a reference is said, not joined.
- **Two project files in one folder that both build the file** (`Lib.csproj` beside `Lib.VS2010.csproj`): said, not joined. One folder is the unit the tiers use, so joining it would be exact. No real case was found, so it is left.
- **Local variables read as type names**: the CRM proxy's lowercase classes, as above. This belongs to the C# reader, not this rule. It is held by the false lines, so that it is said if a reach ever makes it a line.
- **`.refresh` files of Web Site projects**: in no corpus.
- **The test program of yesterday's review** (`tests/integration/programs/csharp/procedures-review-2/Binary/Site`) is this very case. `Report.cs` now links its `SqlCommand` to `Lib`'s, as the compiler binds it. The procedure line that case forbids is still drawn by the procedure rule, which reads the command's text, so that case stays a known failure.

## The independent review

One reviewer of this builder's tier was given the code, the three sentences and the corpora, and none of this record. It found the joins right on real code: its counts matched the census, and none of the 241 joined files is committed. It broke the first form in five ways, each now mended and a test (`csharp.test.ts`, "a DLL in a shared Bin folder"; `project.test.ts`):

- **A shared `Bin` above the scanned folder was clamped away by the path lookup.** Scanning the trunk's `Sources` alone, the folder that holds the solutions, gave 1 join instead of 20 and called WebsitePanel's own DLLs vendors'. Now the path is compared as text.
- **A project whose output the text does not place was no namesake**, so a reference to it was taken for a vendor's and said nothing. Now it is said.
- **`OutputPath` was read beside `OutDir`.** MSBuild builds into `OutDir` where one is written.
- **The runtime identifier's folder was not read.**
- **The first `AssemblyName` was taken where MSBuild takes the last**, and the project reader read it by a second pattern. Now one reading, `projectProperty`, serves both.

`%XX` escapes in a path are decoded. Two project files of one folder building one file are left unjoined, as above. One round was run; a second, against the mends, was not.

*Added the evening of the same day:* a second review broke the first sentence, the build as MSBuild chooses it, a second time by other means. By the stop rule the reading became the simplest that does not need it: every name and every folder the project file writes, the extension not asked. It joins, says and leaves the same on every corpus ([what a file sees](../what-a-file-sees/README.md#the-second-review-of-the-shared-bin-rule)).

## Instruments

- [hintpaths.mjs](hintpaths.mjs) `<folder> [--rows]`: the plain-text census.
- [reach-census.mts](reach-census.mts) `<folder>`: the product's own answer to the same question.
- [sample-outside.mjs](sample-outside.mjs) `<generate --verbose output> <folder> [--sample n]`: the unlinked names, sampled.
- [new-lines.mts](new-lines.mts) `<before.fpk> <after.fpk>`: the lines a change adds and loses, sampled.
- [check-lines.mts](check-lines.mts) `<scan.fpk> <lines.json>`: a scan held to lines read by hand.
- [copies.leave-out.txt](copies.leave-out.txt): the leave-out list for five copies side by side.

Run the `.mts` files from the repository root with `npx tsx --tsconfig ./tsconfig.base.json`.
