# What a C# file sees: lines to files its project cannot see, held to the compiler

Historical: a measurement and a mend of the evening of 2026-12-04, made by a builder (Claude Opus 5.5, label `bin`) for the root (Claude Fable 5.2), on a worktree reset to `33da6034d`. It follows [the shared Bin record](../shared-bin/README.md). That record widened what a project sees where the text says so; this one is the other edge, where the reader drew a line by a type's name to a file the using file's project cannot see.

Three builders had reported this edge the same day, and none had followed it up:
- `proxies` saw WCF samples' clients and configurations linked to every sample that declares their contract.
- `bin` noted that a file no project holds sees the whole scan.
- `bin` noted that a local variable was bound to a lowercase class of its name.

The oracle and the hand readings were committed before the mends (`3fa7db9d8`).

## The oracle: the compiler, given the references the text gives

[unseen-lines.mts](unseen-lines.mts) first reads what each project sees by plain text, nothing of the product:
- its own project's folder;
- its `<ProjectReference>`s;
- a `<HintPath>` to a file another project builds (the shared Bin record's rule, reread);
- for an SDK-style project, what its references reach.

It hands exactly those references to Roslyn (`scripts/oracle/csharp-compiler.cs`, one compilation a project, each given the compilations it references). The compiler binds every simple name. Nothing is built or run: the files are compiled as text in memory, with no framework references. No project file is evaluated by MSBuild.

Every line the scan draws to a C# file is then sorted, leaving out the service contract rule's lines, which join a proxy to a service by its contract and bind no name:
- **Outside the project's reach**, by cause:
  - a file no project holds;
  - a target no project holds;
  - a line from a file that is no C# (a configuration);
  - a namesake, where the compiler binds the line's name in the same file to another declaration;
  - unbound, where the compiler binds the name to nothing of the folder;
  - lines the compiler draws too.
- **Within reach, but not drawn by the compiler**, by the same two classes (namesake or unbound), to be read for a variable or a member taken for a type.

Run it with `npx tsx --tsconfig ./tsconfig.base.json unseen-lines.mts <folder> <scan.fpk> [--sample n] [--rows]`, from the repository root. The scans are the standing run's own (`--cache` a folder of its own).

## The measurement, before

| Corpus | Projects | C# files in no project | Lines to C# files | Of them outside the project's reach | Within reach, not drawn by the compiler |
| --- | ---: | ---: | ---: | ---: | ---: |
| WCF samples (`framework/wcf`) | 397 | 3 | 29,297 | **28,049**: 25,845 unbound, 1,864 from configurations, 336 namesakes, 1 from a file in no project, 3 the compiler draws too | 6 |
| WebsitePanel trunk | 61 | 1 | 9,351 | 1 | 32 |
| DNN Platform | 82 | 1 | 21,047 | 6 | 335 |
| mojoPortal | 25 | 2 | 7,398 | 0 | 38 |
| Appleseed | 32 | 0 | 2,205 | 0 | 15 |

### The causes, read by hand

1. **A type named in a string went around the reach. This is nearly all of it.**
   - Every generated `Properties/Resources.cs` of the WCF samples writes `new ResourceManager("Properties.Resources", typeof(Resources).Assembly)`.
   - The reader takes a capitalised dotted name in a string literal for a type loaded by reflection. It looked such a name up in the whole scan at once and linked every declaration.
   - Result: each of the samples' resource classes was linked to the 158 others' (25,845 unbound lines and the 336 namesakes, `Resources.Designer.cs` beside `Resources.cs`).
   - The true answer, by the code: the string is a resource's base name, looked up in the assembly the second argument gives, the sample's own. The compiler binds `Resources` there to the sample's own class.
2. **A configuration's type or contract went around the reach** (1,864 lines).
   - `contract="Microsoft.ServiceModel.Samples.ICalculator"` in a client's `App.config` was linked to every one of the 24 samples that declare it (`resolveWorkspaceTypes`).
   - The true answer, by WCF: the client loads the contract type from its own assemblies. In `Basic/Binding/Custom/Transport/CS/client` that is `generatedClient.cs:18`, in the client's own project.
3. **But a type named in a string may truly live outside the reach.** DNN's six lines outside the reach are reflection too:
   - `ModuleControlFactory.cs:179` `Reflection.CreateType("DotNetNuke.Web.Mvc.MvcModuleControlFactory")`;
   - `DnnLog.cs:45` `Type.GetType("DotNetNuke.Services.Exceptions.Exceptions", false)`.

   Each loads, at run time, a type from an assembly the loader does not reference but which stands beside it in the website. These are true lines, and no narrowing may lose them. Two of them are held in the standing run's oracle (`dnn-platform.lines.json`).
4. **A variable taken for a type.** C# looks a name written where a value stands up among the variables in scope before any type. The reader did not:
   - WebsitePanel: `site.RecalculateStorageUsed()` in `HostedSharePointServerImpl.cs:77` (`SPSite site`, line 75) was drawn to the CRM proxy's class `site` (`CRMProxy.cs`, in the same project). Five such files on the trunk.
   - mojoPortal: `return layout;` (`private string layout`, `GoogleTranslatePanel.cs:94`) was drawn to the page class `layout`; `channel.Generator` (a local `RssChannel channel`) to the handler class `channel`. Seven files.
   - WCF samples: a field `client` drawn to a class `client`.

   13 lines across the corpora, all within reach. The compiler draws none of them.
5. **A file no project holds** (the brief's second cause): rare in these corpora.
   - [no-project.mjs](no-project.mjs) counts C# files under no project file: 3 of 1,652 in the WCF samples (one Web Site, `Scenario/DataBinding/WebForms/CS/client`, with an `App_Code` folder), 1 on WebsitePanel's trunk, 1 on DNN, 2 on mojoPortal, 0 on Appleseed, and 16 on WebsitePanel's whole export.
   - No `.dll.refresh` file exists in any of the seventeen corpora.
   - The Web Site's three files drew three lines among themselves (`Default.aspx.cs` → `App_Code/Global.asax.cs` and → `App_Code/generatedClient.cs`), which the compiler draws too.
   - Its one line out of the site, `App_Code/generatedClient.cs` → `service/service.cs`, is the proxy's contract line, which is the contract rule's. It also carried the name `IWeatherService`, read from the string `ConfigurationName="Microsoft.Samples.WebForms.IWeatherService"` as a type. After the mend that name is said as "several": the file declares it itself, and so does the service. The contract line stays.
   - So the corpora show no false line from a file no project holds, and give nothing to choose a Web Site's reach by. The reading is left as it is: the whole scan, unless there are several namesakes. Where the owner's code has Web Sites, the first scan of one is the measurement to make.
6. **The rest within reach** (DNN's 335) is the compiler's blindness, not the reader's fault: with no framework references the compiler cannot bind a member reached through a framework type. A sample of eight was read, and none is of the causes above. Not read further.

## The rules as they stand: the stop rule's readings

Both rules took three forms. Independent reviews broke the first two forms of each, by different means, so the third form of each (below) is the simplest reading that does not need the promise that was broken. The forms and their breaks are under the reviews further down.

**A type named as text is drawn only where the text itself places it** (`nearestFor` in `csharp.ts`, used by the reflection road and by `resolveWorkspaceTypes` for `dotnetConfig.ts`). Text means a string reflection loads by name, or a configuration's `service name` or `contract`.
- It is read by its full name as written, never relative to a namespace or a `using`, as reflection reads it.
- A name qualified by its assembly (`"DotNetNuke.Common.Globals, DotNetNuke"`, its first name in any case) is taken from a project that may build that assembly, and from no other.
- Any other name is taken from the file's own project, where a bare `Type.GetType` looks first. For a file no project holds, it is taken from the scan.
- A configuration's type is also taken from the projects its output holds, all at once, since WCF loads a service's and a contract's type from the program's own assemblies. A first draft of this form took a configuration's type from its own project alone, and the estate sample's gateway, hub and payment service lost their four true lines to their shared Contracts project. That step had not been what either review broke: the breaks fell at the whole scan, past code nobody read. A VB project or an out-of-scan reference in the output declares nothing the reader knows, and the name is said.
- A name the scan declares only elsewhere is said ("type names declared only outside the project's reach, left unlinked"), and so are several declarations at that place ("type names several projects in reach declare, left unlinked").
- A job's type written in code (`BackgroundJob.Enqueue<T>`) is bound as code is.
- Why: which other assembly a running program loads a bare name from depends on what is deployed beside it, which the text does not hold. A VB.NET project or one out of the scan, a vendor's DLL, an `.asmx` or a page's script may declare it, and no reader reads them.
- The price: DNN's library loading its MVC and Razor factories, and the instrumentation loading the library's `Exceptions`, by bare name from assemblies beside them. Those lines are now said. Two are held in the oracle as expected lines with that reason (`dnn-platform.lines.json`).

**A name standing as a value that the file also declares as a variable is said, not drawn** (`fileVariables`, `isTypePlace`, `VARIABLE_OR_TYPE_REASON` in `csharp.ts`).
- "Standing as a value" means a member access's first name, or an identifier anywhere but a type's place. A type's place is the type a declaration, creation or cast writes, the type after `as` and `is`, a type argument, an array's or nullable's element, a base list or a constraint.
- "Declares as a variable" means anywhere in the file and of any kind: a field, property, event, parameter, local, or a loop's, catch's, pattern's, lambda's or query's variable.
- C# takes the variable where one is in scope at the use, and a type of the name otherwise. The reader does not work out a variable's scope, so it draws neither and says it with a new reason: "names that may be the file's variable or a type, left unlinked".
- The exception is a variable whose declarations all write the type's own name (`Status Status`). C# lets that name stand for both, and the line is drawn.
- **The new notice's wording is new.** Root and `census` are told here, since `census` is moving the notices into each file's doc.

Tests in `csharp.test.ts`, under "a name in a string or a variable": five cases.
- The first three failed on the reader before the first mend.
- The last two hold the reviews' cases. The places a value stands are taken from the third and fourth reviews, Roslyn's answers.

In `dotnetConfig.test.ts`: the configuration's own project's declaration, and the notice for one only another project declares, for a VB project and for a `.svc`.


## The measurement, after

Generated by the standing run before and after (`npm run proof:real-repositories -- --only … --cache <own>`); file pairs compared with [new-lines.mts](../shared-bin/new-lines.mts); every lost pair asked of the compiler ([check-lost.mjs](check-lost.mjs), [lost-*.txt](.)).

| Corpus | Lines to C# files | Outside the reach | Within reach, not the compiler's | File pairs lost | Of them drawn by the compiler | Gained |
| --- | --- | --- | --- | ---: | ---: | ---: |
| WCF samples | 29,297 → 1,257 | 28,049 → 28 (25 from configurations, 3 the compiler draws too) | 6 → 5 | 27,945 | 10 | 0 |
| WebsitePanel trunk | 9,351 → 9,345 | 1 → 1 | 32 → 26 | 6 | 0 | 0 |
| DNN Platform | 21,047 → 21,028 | 6 → 6 (the true reflection lines kept) | 335 → 318 | 19 | 2 | 0 |
| mojoPortal | 7,398 → 7,388 | 0 → 0 | 38 → 28 | 10 | 0 | 0 |
| Appleseed | 2,205 → 2,204 | 0 | 15 → 15 | 1 | 1 | 0 |

**The 13 lost pairs the compiler draws, read:**
- **WCF, 10:** five samples whose client keeps two generated copies of one contract in one project (`generatedClient.cs` and `Connected Services/…/Reference.cs`), and one whose `Properties/Resources.cs` and `Resources.Designer.cs` both declare `Properties.Resources`.
  - Two declarations of one type in one project do not compile together. The classic project's `<Compile>` list chooses one, and the reader reads no `<Compile>` list.
  - The line between the copies is now said as "several", by the day's rule for several. The compiler, given every file of the folder, binds one arbitrarily.
- **DNN 2, Appleseed 1:** pairs the compiler draws by members only, reached through another variable (`Installer.cs` uses `Logger`'s members through `InstallerInfo.Log`).
  - The reader had drawn these by the name of a field: `private static readonly ILogger Logger` (`Installer.cs:32`), a framework logger, and Appleseed's property `Dictionary<…> PageSettings` (`Page.cs:566`). It read each field's name as the class.
  - The pair is real; the reason drawn was not. The reader does not draw a dependency through a variable's type, so these three are lost with their wrong reason.

The other 23 lost pairs on the four smaller corpora are variables taken for types (all five WebsitePanel files to `CRMProxy.cs`, mojoPortal's `layout` and `channel`, DNN's properties named like their classes, `PortalSettings`, `NavigationManager`, `SerializationManager`). The compiler draws none of them. Of WCF's 27,935 not drawn by the compiler, every 500th is listed; each runs between two samples.

**Lines read by hand in the standing run's oracle**, before and after:
- WCF samples: 3 false lines drawn → 0. The configuration's line to its own client's contract is still drawn (true).
- WebsitePanel trunk: 2 false drawn → 0, 50 true held.
- mojoPortal: 2 false drawn → 0.
- DNN: the 2 true reflection lines held.
- No true line read by hand lost.

**The shared Bin rule** (below) joins, says and leaves exactly as before on all eleven corpora with a `HintPath`, the trunk's `Sources` scanned alone included ([reach-census.mts](../shared-bin/reach-census.mts)).

## The second review of the shared Bin rule

A reviewer of this builder's tier was given the code and the rule's three sentences, and none of either record. It ran 15 made workspaces through the readers and used MSBuild's own evaluation (`dotnet msbuild -getProperty:TargetPath`) on project files it wrote, never on a corpus's. It broke the rule's first sentence, "what a project builds, as MSBuild takes it", a second time and by other means:
- an `AssemblyName` or an `OutDir` under a condition;
- a classic project with no `OutputType`, which builds an `.exe`;
- an SDK `Exe` on .NET Core, which builds a `.dll`;
- a `winmdobj`, which builds a `.winmd`;
- `TargetFramework` written beside `TargetFrameworks`;
- an empty `AssemblyName`;
- an SDK imported by `<Import Sdk=…>`.

**The stop rule.** The first review had broken the same promise (the `OutDir`, the runtime folder, the last `AssemblyName`). So it was not mended a third time. The simplest reading that does not need it was measured, then built:

*A project may build its assembly under every name it writes (the project file's name where it writes none, an empty one or `$(MSBuildProjectName)`), into every folder it writes for its output (every `OutputPath` and `OutDir` of any configuration, an SDK-style project's framework and runtime folders under them), its extension not asked.*

On every corpus it joins, says and leaves the same references as the reading it replaces. It also holds the reviewer's two checks of the resolver:
- the reference must name the file's own assembly (a `<Reference Include="Vendor.Core">` with a hint to `Core.dll` joins nothing);
- its last `HintPath` counts.

Every case the review made is now a test, in `csharp.test.ts` under "a DLL in a shared Bin folder".

What the simpler reading gives up: a project file that writes an `OutDir` and an `OutputPath` both, unconditionally, builds only into the `OutDir`, but a hint into the `OutputPath` joins it. Likewise a hint into a framework folder without the runtime folder an SDK project writes. Neither shape is in any corpus. Each needs a hint naming a folder the project's own file writes, and the reviewer's MSBuild runs found the opposite promise broken more often.

Not mended, and for root:
- **The join of several scans** (`estateGraph.ts`, not this builder's) draws an unjoined assembly reference, said or a vendor's, to every project of that name in another scan. The reviewer drew branch 1.2.0's said reference to both Trunk's and Release 1.1.0's `Providers.Base.csproj` with three scans side by side: the false cross-copy lines the shared Bin record set out to prevent, one layer up. It is the estate's join by name, older than this rule.
- **A path that climbs above the scan and comes back in by the scan folder's own name** is said, not joined.
- **A `<Reference Include="..\Bin\Core.dll">` with no `HintPath`** is not read.

## The third review: both new rules, and the shared Bin rule's new form

The same reviewer was given the three rules as written at `a632e17e3`, and none of this record.

**A, the shared Bin rule's new form, holds on real code:** the same counts on all eleven corpora. Its made-code breaks are mended and tested:
- a reference naming a version without `<SpecificVersion>False` is not joined, since MSBuild checks the file's version and the text does not give it;
- a project whose output the text does not place counts against the uniqueness of a placed one of its name.

Left, and said here:
- an `AssemblyName` written with another property gives no name, so a reference to it is a vendor's;
- a hint to `Core.exe` joins a library that builds `Core.dll`, which is the price of not asking the extension.

**B broke on real code.**
- 23 VB samples' configurations fell through to their C# twins, and one service's contract sat in its `.svc`.
- The assembly-qualified form was not read at all. DNN's `Type.GetType("DotNetNuke.Common.Globals, DotNetNuke")` and `"…PortalController, DotNetNuke"`, from a project that does not reference the library, drew nothing.
- A string was read relative to the file's namespaces, as reflection does not read it.
- The search between the compiler's tiers and the output set matches no loader.

Each is mended as the rule above now says. This was the first break of B, so it was mended rather than redesigned.

**C broke in made code.** Reading for the file, not the scope, lost three kinds of true line, Roslyn's:
- a local in another method;
- a property of another class in the file;
- a `var` local of the type's own name.

Six value places were missing: `?.`, a lambda's body, `foreach … in`, a cast, `is`, `new { }`. Mended to the variable in scope, as the rule above now says. On WebsitePanel's trunk the old form also gave wrong notices ("declared only outside the project's reach: list" for a `foreach … in list`); those places are now read as the variable.

The numbers in "The measurement, after" above were taken with the first form of B and C. The form after this review was run again on the five corpora (committed as `259f909b0`). Its files were later replaced by the stop rule's form, under the fourth review below.

| Corpus | Lines to C# files, before → after | Outside the reach | File pairs lost | Of them drawn by the compiler | Gained |
| --- | --- | --- | ---: | ---: | ---: |
| WCF samples | 29,297 → 1,233 | 28,049 → 4 (1 from a configuration, 3 the compiler draws too) | 27,969 | 10, the duplicated declarations above | 0 |
| WebsitePanel trunk | 9,351 → 9,341 | 1 → 0 | 10 | 0 | 0 |
| DNN Platform | 21,047 → 21,041 | 6 → 9 | 27 | 3 | **21** |
| mojoPortal | 7,398 → 7,391 | 0 → 0 | 7 | 0 | 0 |
| Appleseed | 2,205 → 2,204 | 0 → 0 | 1 | 1 | 0 |

- **DNN's 21 gained lines** are strings naming a type with its assembly. They were not read before. Among them are the reviewer's two (`DependencyInjection.cs` → `Globals.cs`, `ClientResourceSettings.cs` → `PortalController.cs`), a provider's default type (`ServerController.cs:29` `"DotNetNuke.Entities.Host.ServerWebRequestAdapter, DotNetNuke"`), the client resource providers named in `ClientResourceManager.cs`'s default configuration, and a test's fake controller named with its assembly. Each read in the source is a type the program loads by that name.
- **DNN's 3 lost pairs the compiler draws** are the two of `Logger` above and `DnnModuleDto.cs` → `ModuleInfo.cs`. The reader had drawn this last one by the string `"ModuleInfo.Text"`, a localisation key it took for a type. The compiler binds `ModuleInfo` through a `var`. The pair is real; the reason drawn was not.
- **WebsitePanel's 10 lost**: the five CRM proxy lines, `AWStats` from an application setting's key taken for a type, `Domains.ascx.cs` → `DomainType.cs` and `UserAccountChangePassword.ascx.cs` → `LoggedUserEditDetails.ascx.cs` by strings that are no type's full name, and `ExchangeServerHostedEdition.asmx.cs` → `ExchangeServer.asmx.cs` by a variable. The compiler draws none.
- **Lines read by hand in the standing run's oracle:** WCF 3 false drawn → 0, 6 true held; WebsitePanel trunk 2 false → 0, 50 true held; mojoPortal 2 false → 0; DNN's 2 true reflection lines held. No true line read by hand lost.

## The fourth review, and the stop rule

The same reviewer reviewed the third review's mends (`259f909b0`). Both guarantees broke again, by new means.

**B** fell through to the whole scan past code no reader reads, and nothing checked for it:
- a referenced VB or out-of-scan project, or a vendor's DLL, in the output;
- an `.asmx` or a page script in the own project.

It also drew a test's compared string, `Is.EqualTo("Dnn.Modules.Console.Components.BusinessController")` in `DesktopModuleInfoTests.cs:293`. And it still drew a bare `Type.GetType`, which loads only from its own assembly, to other projects.

**C** brought false lines back on real code: mojoPortal's `var channel = new RssChannel` (`FeedAggregate.aspx.cs:73`, `RecentContentRss.aspx.cs`) ran to the handler class `channel` again. Twelve made cases still drew a variable's line, Roslyn's answer:
- an initializer: the grammar writes no `equals_value_clause`, so every initializer was missed;
- a `for` or `do` condition, a switch arm, `site()`, `checked(site)`, `throw`;
- the `var` and lambda exceptions;
- tuple-typed, query and primary-constructor variables.

Two made cases lost a true line: a local in a sibling block, and a typed lambda parameter.

Mended a third time? No. By the stop rule, the simplest readings that do not need the broken promises were built: the two rules above. What each gives up is said with each. On the made cases they draw no variable's line, and they drop no type line in silence; what they cannot tell apart is said.

The mojoPortal lowercase qualified name (`"mojoPortal.Web.Caching.MemoryCacheAdapter, mojoPortal.Web"`) and `Type.GetType("…", true)` with a second argument are now read. A still says a project whose names it cannot read (`$(RootNamespace)`) nowhere.

**The stop rule's readings, measured on the five corpora**: the standing run, before (`33da6034d`) and after. The `lost-*.txt`, `gained-*.txt` and `unseen-*-after-review.txt` files are this form's.

| Corpus | Lines to C# files | Outside the reach | File pairs lost | Of them drawn by the compiler | Gained |
| --- | --- | --- | ---: | ---: | ---: |
| WCF samples | 29,297 → 1,228 | 28,049 → 4 (1 from a configuration, 3 the compiler draws too) | 27,974 | 10, the duplicated declarations | 0 |
| WebsitePanel trunk | 9,351 → 9,341 | 1 → 0 | 10 | 0 | 0 |
| DNN Platform | 21,047 → 21,033 | 6 → 3 | 35 | 3 | 21 |
| mojoPortal | 7,398 → 7,389 | 0 → 0 | 10 | 0 | 1 |
| Appleseed | 2,205 → 2,204 | 0 → 0 | 1 | 1 | 0 |

- **What the stop rule's B costs: DNN's four reflection lines.** These are DnnLog and DnnLogger to `Exceptions.cs`, and ModuleControlFactory to its MVC and Razor factories. Each is true at run time, the compiler draws none, and each is now said and not drawn. The other DNN losses are variables taken for types and strings that are no type's full name; the three the compiler draws are the member-only pairs above.
- **Gains:** DNN's 21 assembly-qualified lines (as before), and mojoPortal's `WebConfigSettings.cs:627` → `Caching/MemoryCache.cs` (`"mojoPortal.Web.Caching.MemoryCacheAdapter, mojoPortal.Web"`, a lowercase first name, now read).
- **mojoPortal's `var channel` lines** (`FeedAggregate.aspx.cs`, `RecentContentRss.aspx.cs`), which the third form brought back, are gone again, and said.
- **Lines read by hand:**
  - WCF 6 false undrawn, 6 true held;
  - WebsitePanel 11 false undrawn, 50 true held;
  - mojoPortal 9 false undrawn;
  - DNN's 2 reflection lines now expected and missing (held so with the reason), by the trade above.
  - No other true line lost.

**The standing run, whole**, `npm run proof:real-repositories -- --strict` at `130ce8186`, all nineteen corpora, with a cache folder of its own: exit 0, no strict finding.
- Every corpus held to lines read by hand lost no true line:
  - WebsitePanel trunk 50 true drawn and 11 false undrawn;
  - WCF samples 6 and 6;
  - mojoPortal 9 false undrawn;
  - WebsitePanel's branches 4 true and 3 false undrawn;
  - DNN's two reflection lines expected, as above.
- The three procedure oracles broke no place.
- WebsitePanel's whole export finished this time, in 902 s at a peak of 2,053 MiB.

## Not this builder's, read for root

**Review-2's `Binary/Site/Report.cs`:** its `SqlCommand` binds, since the shared Bin rule, to `Lib.Data.SqlCommand` (`LoggedCommand.cs`), the workspace's own class. The procedure rule still draws the line to `dbo.BinaryCommandProc` that the case forbids. The rule reads a string "where a command's text is set" (`new …Command("…")` in a member that writes `CommandType.StoredProcedure`) and does not ask what the command's type binds to.

The mend would be one question of the reach: does `SqlCommand` here bind to a type of the scan? But the answer does not settle the case. A project's own command class is as often a wrapper that does run the procedure (a logging `SqlCommand` around ADO.NET's) as one that runs nothing, and the text says which only inside its body. So it is not built here; it is `sql`'s to measure.

## Instruments

- [unseen-lines.mts](unseen-lines.mts): the measurement above.
- [no-project.mjs](no-project.mjs) `<folder>`: C# files no project holds, and Web Site roots.
- [check-lost.mjs](check-lost.mjs) `<diff> <compiler record>`: each lost pair, with whether the compiler draws it.
- From the shared Bin record: [new-lines.mts](../shared-bin/new-lines.mts), [check-lines.mts](../shared-bin/check-lines.mts) and [reach-census.mts](../shared-bin/reach-census.mts).
