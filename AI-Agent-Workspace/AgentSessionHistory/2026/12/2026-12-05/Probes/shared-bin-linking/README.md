# Linking C# projects that share compiled DLLs across scans, independent review, and legacy .NET measurements

Historical: measurements, independent review, and mends of 2026-12-05, carried out on branch `subagent-Shared-DLL-Linking-Builder-self-fca13ea6` (cut from `day/2026-12-05` at `4f2c8ad52`). This completes the work begun in [the 2026-12-04 shared-Bin probe](../../../2026-12-04/Probes/shared-bin/README.md) and merges yesterday's two commits from `worktree-agent-afae87bc84250ce31` (`3af5d3ad8` and `947369ffa`).

## Plain-language rule and owner decisions honoured

- **No `AssemblyVersion` matching.** Following the owner's 2026-12-04 Turn 3 decision ("Let's try to see how far we can get without needing to match versions. This is likely a case where the complexity incurred is not worth the benefit gained"), assembly-name linking does not parse or match `AssemblyVersion` attributes. A `<Reference>` carrying a version or `PublicKeyToken` without `<SpecificVersion>False</SpecificVersion>` stays unlinked and emits a plain notice. Across all 20 cached real repositories, all 600 versioned `HintPath` references point to NuGet or third-party vendor libraries and zero target a project built in the same repository, empirically confirming that version matching is not needed.
- **Cross-scan assembly linking rule.** When combining multiple scans in `estateGraph.ts`, an unresolved `<Reference>` assembly name from a `.NET` project (`.csproj`, `.vbproj`, `.fsproj`) links across scans only when:
  1. Exactly one `.NET` project across the combined estate builds that assembly name (case-insensitively, matching either `<AssemblyName>` or the project file stem).
  2. The referencing project's own scan does **not** already contain a project building that assembly name, and did **not** record that assembly under `Left Unlinked` (for example, because a conditional `<AssemblyName>` or misplaced `HintPath` in its own scan already matched a local project). This keeps an ambiguous or unbuilt reference inside one branch from being silently stolen by a neighbouring branch.
  3. Only real `.NET` project manifests participate (`PROJECT_KINDS`), never unrelated ecosystem manifests such as `package.json`, `pyproject.toml`, or `Cargo.toml`.
- **Visual Studio Web Sites without a `.csproj`.** A file-based ASP.NET Web Site listed in a `.sln` under Visual Studio's Web Site project GUID (`{E24C65DC-7377-472B-9ABA-BC803B73C61A}`) now forms its own project boundary in `dotnetProjects.ts`, reading `ProjectReferences` from `ProjectSection(WebsiteProperties)` (with `<Config>.AspNetCompiler.PhysicalPath` fallback when the solution header path is a virtual URL) and propagating transitive project reach.
- **No `.dll.refresh` guessing.** A scan of all 20 cached real repositories found **0 `.dll.refresh` files** anywhere in the corpora. Because no real inputs or oracle exist locally, `.dll.refresh` handling was intentionally not invented without ground truth.

## What was finished from 2026-12-04 (`764307105`)

After merging `worktree-agent-afae87bc84250ce31` cleanly (`805e257a5`), the remaining incomplete items from yesterday's work-in-progress checkpoint were finished:

- **Standing-run cache lock (`scripts/real-repositories/fetch.ts`, `fetch.test.ts`):** Fixed a file-handle leak when writing lock metadata fails, stamped each lock with a unique token verified before unlinking, and wrapped `headOf`, `pathsChanged`, and `gitVersion` in the same fetch lock (using internal unlocked helpers inside `asFetched`) so concurrent runs cannot collide on shared `git-home` or `empty.gitconfig`.
- **Unplaced and conditional output blocking (`packages/engine/src/live-docs/adapters/dotnetProjects.ts`):** Completed the unfinished `unnamedFolders` / `unnamedUnplaced` blocking logic, prevented a single project mixing placed and unplaced outputs from blocking itself, unified case-insensitive `<Reference>` `Include` and attribute/child `<HintPath>`/`<SpecificVersion>` parsing, added `%XX` URL-escape decoding on `Include`, added SDK-import awareness to `readProjectReferences`, and implemented `.sln` Web Site project reach.
- **C# and WCF config review mends (`csharp.ts`, `dotnetConfig.ts`):** Restored partial-class peer method calls inside the same class, added `labeled_statement` and `goto_statement` to member-name places, fixed LINQ `join` and `let` range-variable declarations, upgraded `textTypeName` to preserve generic arity and handle closed generic arguments before splitting on commas, and separated WCF `<service name>` from `<endpoint contract>` for `[ServiceContract(ConfigurationName)]`.
- **Cross-scan `.NET` linking (`estateGraph.ts`):** Added the own-scan project guard and case-insensitive `.NET` project stem matching.

## Independent adversarial review (`88aa2e1fc` -> `27a53364f`)

One independent review subagent (`Adversarial C# and MSBuild Reviewer`) audited all changed files and attempted to construct realistic C#, MSBuild, WCF, cross-scan estate, and cache-lock inputs that either draw a false line or miss a clear true line.

Every verified failing case was committed as a failing regression test **first** (`88aa2e1fc`, with all 6 new regression test blocks confirmed red), and then mended (`27a53364f`):

| Area | Failing case found by reviewer | Mend landed |
| --- | --- | --- |
| Cache lock (`fetch.ts`) | Two callers could both see a stale lock, delete each other's newly created lock, and enter concurrently; Windows `EPERM`/`EBUSY`/`EACCES` on `DELETE_PENDING` lock files threw instead of retrying. | Serialized stale-lock reclaim behind an exclusive `fetch.lock.reclaim` guard and added transient Windows permission/busy retries. |
| Cross-scan estate (`estateGraph.ts`) | A non-`.NET` manifest (`pyproject.toml`, `Cargo.toml`, `package.json`) with a matching package name could be falsely linked to a C# `<Reference>`; a conditional `<AssemblyName>` left unlinked in its own scan could still be stolen by another scan. | Restricted cross-scan `.NET` assembly joins to `PROJECT_KINDS` and checked `file.leftUnlinked` under the assembly-reference reason so own-scan unlinked references are never stolen across scans. |
| MSBuild reach (`dotnetProjects.ts`) | SDK projects with `<AppendTargetFrameworkToOutputPath>false</AppendTargetFrameworkToOutputPath>` or `<RuntimeIdentifier>` built into paths not predicted; `PublicKeyToken=` without `Version=` was not treated as strong-named; single-quoted `ReferenceOutputAssembly`/`ProjectReference`, `%XX` in `ProjectReference`, `Include="Lib.dll"`, non-global `<Aliases>`, `<Reference Update>` without `Include`, and non-`Debug` `AspNetCompiler.PhysicalPath` failed or mis-linked; Web Site `ProjectReferences` were not transitive. | Handled `AppendTargetFrameworkToOutputPath` and conditional/unconditional `RuntimeIdentifier` folders, treated `PublicKeyToken=` as strong-named, parsed single-quoted attributes and `%XX` paths, stripped `.dll`/`.exe` on `Include`, respected non-global `<Aliases>`, ignored `<Reference Update>` without `Include`, generalized `<Config>.AspNetCompiler.PhysicalPath`, and marked Web Site references transitive. |
| C# reader (`csharp.ts`) | `params` parameters and declared methods/local functions were missed when checking whether a name shadows a type; the `Color Color` rule leaked across namespaces; `(Status) - 1` and `(Status) + 1` misparsed as casts; bare generic calls `Box<int>()` and extended property patterns `{ Sub.Target: 2 }` misbehaved; generic type parameters (`<Target>`) shadowed outer types; partial `[ServiceContract(ConfigurationName)]` and `[ServiceBehavior(ConfigurationName)]` were missed; `this.field.Method()` failed because tree-sitter emits `this` rather than `this_expression`; `x is Target` constant patterns and `global::` were missed as type places; own object initializers / `this with` / `this is` dropped partial-class peer members; `using static` did not record a dependency on the imported static class. | Fixed all 12 cases with dedicated regression tests in `csharp.test.ts` and `dotnetConfig.test.ts`. The generic type-parameter shadowing fix also resolved a previously failing C# compiler-truth integration case (`tests/integration/programs/csharp/procedures-review-2` `App/Types/TypeParameter.cs`), which was moved from `broken` to `holds` in `expected/review-cases.json`. |
| WCF & EF config (`dotnetConfig.ts`) | `<endpoint contract>` outside `<system.serviceModel>` could trigger false contract links; `<service>` endpoints listed before `<host><baseAddresses>` or sharing multiple schemes (`http` + `net.tcp`) lost base addresses; EF `res://` duplicated `<AssemblyName>` parsing and broke on `$(MSBuildProjectName)`. | Scoped `<endpoint contract>` under `<system.serviceModel>`, pre-collected `<baseAddresses>` with binding-scheme matching, and switched EF assembly lookup to `reach.projectsBuilding()`. |

### Documented boundaries intentionally left unchanged

- **`packages/engine/src/live-docs/adapters/project.ts` (outside owned files):** A `<Project>` whose `<AssemblyName>` is `$(MSBuildProjectName)` still publishes the raw text in `project.ts`'s own manifest symbols, and single-quoted `ProjectReference`/`Reference` or `%XX` in `ProjectReference` are handled in `dotnetProjects.ts` (project reach and output indexing) rather than in `project.ts`.
- **Central Package Management (`<PackageReference Include="..." />` without `Version`):** Keeps a bare external label in the `.csproj` document; no real cross-scan collision was observed.
- **Inherited field shadowing across files and tree-sitter C# 8 var-tuple bug:** A field declared in `Base.cs` shadowing a workspace type inside `Derived.cs` requires cross-file type inheritance resolution, and tree-sitter's grammar misparses `if (x is var (Status, Other))`. Both are left honest rather than approximated by heuristics.
- **WCF `customBinding` transport lookup:** When a `<service>` uses `binding="customBinding"` with multiple `<baseAddresses>`, the transport element lives inside `<bindings><customBinding><binding name="...">`, not in the `binding` attribute name, so `baseAddressFor` falls back to the first declared base address (`http://...` in Microsoft's `Custom/Transport` sample).

## Multi-scan WebsitePanel branches (`estateGraph`)

Measured on the three scanned WebsitePanel branches (`1.1.1`, `1.2.0`, `SSL`) captured during the 2026-12-04 probe:

| Scans combined | False cross-branch project links before merge (`4f2c8ad52`) | On yesterday's WIP (`947369ffa`) | After review mends (`27a53364f`) |
| --- | ---: | ---: | ---: |
| `1.1.1` + `1.2.0` + `SSL` | 2 | 0 | **0** |
| `1.2.0` + `SSL` | 1 | 1 (`1.2.0/HyperVForPC.csproj -> SSL/Providers.Base.csproj`) | **0** |
| `1.2.0` + `1.1.1` | 1 | 1 (`1.2.0/HyperVForPC.csproj -> 1.1.1/Providers.Base.csproj`) | **0** |

In `1.2.0`, `WebsitePanel.Providers.Virtualization.HyperVForPC.csproj` references `..\WebsitePanel.Server\bin\WebsitePanel.Providers.Base.dll`, a copy left by another project's build rather than `Providers.Base`'s own output folder. Because `1.2.0` itself builds `WebsitePanel.Providers.Base`, the own-scan and `Left Unlinked` guards now stop `estateGraph.ts` from stealing that reference into `SSL` or `1.1.1`.

## Wild legacy Visual Studio Web Sites (`wcf-samples/framework/`)

All five real file-based Visual Studio Web Sites cached in `wcf-samples/framework/` were scanned and checked against their source files:

| Web Site sample | Dependency lines (before -> after) | Ambiguity notices (before -> after) | Hand-read verification |
| --- | --- | --- | --- |
| `PurchaseProcess` (`CodedWorkflow/CS/WebClient` + `DesignerWorkflow/CS/WebClient` side by side) | `0 -> 28` (`14 + 14`) | `32 -> 0` | **28/28 true** in `CreateRfp`, `Default`, `GetVendorProposal`, `ShowRfp`; **0** cross-copy false lines between `CodedWorkflow` and `DesignerWorkflow`. |
| `HiringRequestProcess/CS` (`CareersWebSite` + `InternalClient`) | `9 -> 9` | `0 -> 0` | All 9 lines preserved and cleanly bounded to `ContosoHR`. |
| `Scenario/DataBinding/WebForms/CS` (`client/`) | `3 -> 3` C# lines; `+1` WCF config contract line | `2 -> 0` on `App_Code/generatedClient.cs` | `Web.Config:6 -> App_Code/generatedClient.cs:74` (`ConfigurationName="Microsoft.Samples.WebForms.IWeatherService"`) verified **1/1 true**; `WeatherServiceClient` signature type links (`WeatherData`, `IWeatherService`) now bind cleanly to its own proxy declarations rather than colliding with `service/service.cs`. |

## Standing run across 12 cached .NET corpora (`--strict`)

Executed offline against the cached checkouts using `npm run proof:real-repositories -- --strict` (at `27a53364f`, 15m 25s wall clock):

- **Result:** Exit code `0`; **12/12 finished**, **0 strict findings**, **0 broken stored-procedure oracles**, **0 hand-read true lines lost**.
- **HintPath reach census parity:** Checked all 12 corpora plus `websitepanel-svn` (45,000+ files) against the independent plain-text census from 2026-12-04: **100% exact match** (`websitepanel-trunk`: 20 joined / 0 unlinked-built / 56 external; `websitepanel-svn`: 216 / 15 / 668; `dnn-platform`: 3 / 1 / 0; `appleseed`: 2 / 0 / 215; all other corpora: 0 joined).

### Linked dependency diff vs baseline (`0a0c2eb14` -> `27a53364f`)

Counts below measure resolved workspace file links in each file's `Dependencies` section (`scan.fpk` from the 2026-12-04 `0a0c2eb14` standing run vs `27a53364f`):

| Corpus | Linked dependencies (`0a0c2eb14` -> `27a53364f`) | Delta | Peak MiB | Hand-read summary |
| --- | --- | --- | ---: | --- |
| `dnn-platform` | `25,678 -> 25,633` | `+1 / -46` | 1,137 | `+1` is a real `using static DotNetNuke.Common.Globals` (`UserRegistrationEmailNotifier.cs:12`); 3/3 sampled removed lines were false object-initializer properties (`Validator =`, `Toolbar =`, `PackageType =`). |
| `mojoportal` | `11,394 -> 11,384` | `+2 / -12` | 830 | `+2` are real `using static` imports (`Avatar`, `WindowsLiveLogin`); 3/3 sampled removed lines (`AdminMenu.aspx.cs`) were false object-initializer properties (`PageTitle`, `PageHeading`, `ResourceFile`). |
| `bugnet` | `4,201 -> 4,199` | `+0 / -2` | 480 | Removed false object-initializer property `ProjectMailbox = pmbox` (`MailboxReader.cs:175`). |
| `appleseed` | `4,716 -> 4,716` | `+0 / -0` | 1,004 | Unchanged; 17/17 procedure oracle matches and 8/8 hand-read true lines intact. |
| `subtext` | `4,510 -> 4,505` | `+0 / -5` | 324 | 2/2 sampled removed lines were false (`EntryExtensionMethods.cs:45` object-initializer `Tags =`, `Comments.cs:145` method call `Link(...)`). |
| `websitepanel-trunk` | `13,970 -> 13,970` | `+0 / -0` | 831 | Unchanged; all 50/50 hand-read true lines intact, 0 false lines. |
| `websitepanel-branches` | `42,793 -> 42,791` | `+0 / -2` | 1,404 | Both removed lines were false object-initializer property `Quota = Quotas.WEB_VIRTUALDIRS` (`1.2.0/.../WebSitesEditSite.ascx.cs:58`), which had falsely pointed to `UserControls/Quota.ascx`. |
| `news-articles` | `111 -> 111` | `+0 / -0` | 229 | Unchanged; 20/20 hand-read true lines intact. |
| `eshop-modernizing` | `619 -> 620` | `+1 / -0` | 646 | `+1` is a true WCF contract link (`eShopWinForms/App.config -> Reference.cs` via `[ServiceContract(ConfigurationName)]`). |
| `blogengine` | `1,602 -> 1,602` | `+0 / -0` | 397 | Unchanged; 7/7 hand-read true lines intact. |
| `bitwarden-whole` | `37,591 -> 37,758` | `+240 / -73` | 1,045 | 7/7 sampled added lines are real `using static` imports (`StripeConstants`, `BitPayConstants`, `ValidationResultHelpers`, `BillingSubscription`, `Saml2CouldHandleTestHelpers`, `Saml2MessageBuilder`); 4/4 sampled removed lines were false object-initializer / property-pattern properties (`PublicKeyEncryptionKeyPairData`, `SignatureKeyPairData`, `RevocationReason`, `Storage`). |
| `wcf-samples` | `2,553 -> 2,595` | `+50 / -8` | 331 | 12 newly linked WCF client contracts (5/5 hand-read in source: `ObjectReferences`, `POCO`, `Discovery/Configuration`, `ServiceValidation`, `WebForms/Web.Config`); multi-scheme `baseAddresses` now exposes both HTTP and `net.tcp` endpoints on `TransactionFlow`; `Custom/Transport` falls back to its first base address (`http://localhost:8000/servicemodelsamples/service`, genuinely hosted there) instead of last-wins `net.pipe://`. |

Overall hand-read sample across the newly drawn and removed lines: **16/16** sampled newly drawn lines in the 12-corpus diff (1 DNN, 2 mojoPortal, 1 eShopModernizing, 7 Bitwarden, 5 WCF contracts) plus **28/28** newly drawn PurchaseProcess Web Site lines verified true in source (**44/44 true, 0 false**), and **15/15** sampled removed lines (3 DNN, 3 mojoPortal, 1 BugNET, 2 Subtext, 2 WebsitePanel branches, 4 Bitwarden) verified genuinely false in source.
