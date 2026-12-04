# A generated service proxy joined to the service it speaks to: the census and the hand readings

Historical: a measurement of 2026-12-04, made by a builder (Claude Opus 5.5, label `proxies`) for the root (Claude Fable 5.2), on a worktree reset to `196213b4a`. It answers the brief of [the day's record, turn 1](../../2026-12-04.1.record.md#turn-1): a WCF service reference or an ASMX web reference joined to the service it was made from, where the text makes that certain. It follows [this morning's wild and legacy scans](../wild-and-legacy/README.md), whose table of misses lists "a generated service proxy to its service" on WebsitePanel (52 proxies) and eShopModernizing.

This first part was written and committed before the reader was changed: it is the oracle the mend is held to.

## How a client holds its side of a service: the census

Counted by [census.mjs](census.mjs), plain text patterns over the files and nothing of the product, then read by hand where a line says so. Comments are written over before a pattern runs, strings kept. The instrument misses an attribute list holding `typeof(X[])` (three proxies of WebsitePanel, read by hand below); it judges nothing.

| | WebsitePanel trunk | eShopModernizing | WCF samples (`dotnet/samples`, `framework/wcf`, `3810558800`) | mojoPortal | DNN Platform |
| --- | ---: | ---: | ---: | ---: | ---: |
| Files | 3,965 | 1,299 | 4,206 | 7,972 | 10,948 |
| ASMX proxies (a class deriving from `SoapHttpClientProtocol` or WSE's `WebServicesClientProtocol`, with `[WebServiceBinding(Name, Namespace)]`) | 85 classes in 60 files | 0 | 1 | 0 | 0 |
| ASMX services (a class with a `[WebMethod]` of its own) | 53, each beside its `.asmx` | 1 | 1 | 1 | 0 |
| Generated WCF client contracts (`[ServiceContract]` with `[GeneratedCode]`) | 0 | 2 | 137 | 0 | 0 |
| WCF service contracts (`[ServiceContract]` written by hand) | 0 | 2 | 199 | 2, behind `.svc` files | 0 |
| `ClientBase<T>` | 0 | 4 (2 generated, 2 hand-written over the service's own contract) | 149 | | |
| `ChannelFactory<T>` | 0 | 0 | 176 | | |
| `<client><endpoint contract>` in configuration | 0 | 2 | 220 | | |
| WCF routing service (`System.ServiceModel.Routing`, `<routing>`) | 0 | 0 | 2 samples | 0 | 0 |
| Files beside a reference: `.svcmap`, `.wsdl`, `.disco`, `.svcinfo`, `.xsd` | 2 `.xsd` | 1, 1, 1, 2, 4 | 4, 8, 4, 8, 13 | | |

What the forms are, read by hand:

- **A WCF service reference** (`Connected Services/<name>/Reference.cs` or `Service References/<name>/Reference.cs`, or `svcutil`'s `generatedClient.cs`): an interface marked `[GeneratedCode("System.ServiceModel", …)]` (or `Microsoft.Tools.ServiceModel.Svcutil` for `dotnet-svcutil`), carrying `[ServiceContract(Namespace = …, ConfigurationName = …)]`, each operation with its `Action` written out; a `…Client : ClientBase<thatInterface>` beside it. 142 of the 143 `[ServiceContract(ConfigurationName = …)]` interfaces in eShop and the WCF samples carry `[GeneratedCode]` directly above. The `Namespace` is left out when it is WCF's default, `http://tempuri.org/` (both of eShop's).
- **An ASMX web reference** (`wsdl.exe`, "Add Web Reference"): a class deriving from `SoapHttpClientProtocol` (or WSE 3's `WebServicesClientProtocol`, all of WebsitePanel's), carrying `[WebServiceBinding(Name = "<service>Soap", Namespace = "<the service's namespace>")]`, each method `[SoapDocumentMethod("<namespace>/<operation>", …)]`. The service is a class with `[WebMethod]` methods and `[WebService(Namespace = …)]`; ASMX names its binding and port type after the service's `Name`, by default the class's, followed by `Soap`.
- **A hand-written `ChannelFactory<IContract>` or `ClientBase<IContract>` over a contracts assembly both sides reference** (the estate sample's gateway and hub; eShop's `CatalogServiceClient.cs` in the service's own project; 176 `ChannelFactory` in the samples): the contract is one type, and the C# reader's binding of names already draws the line, as the compiler does (`npm run oracle:compare` on the estate: `Gateway/Wcf/HubProxy.cs` → `Contracts/IPaymentHub.cs` ← `Hub/PaymentHub.cs`). Nothing to add.
- **Configuration**: `<client><endpoint address contract>` and `<service><endpoint address>`, already read: the client's address joined to the listening service's (`configuration`). A WCF service hosted in IIS writes no address of its own (eShop's `Web.config`, `address=""`); its address is the site's, which the project file gives only for the developer's own server (`<IISUrl>`).
- **A router**: the WCF samples' `HelloRoutingService` routes by `<routing><filters>` to client endpoints named in its configuration, `contract="*"`. The client calls the router by address; the router calls the service by address; both already read. No hand-rolled hub was found in public; the estate sample's (`Hub/PaymentHub.cs`, a `ChannelFactory` per workload and environment over the shared contract) stands for the owner's.
- **Elsewhere**: WebsitePanel's 32 other proxy classes (PayPal, Nettica, Microsoft CRM 2007, SmarterMail, SmarterStats) speak to services outside the repository. mojoPortal's `.ashx` handlers carry `[WebService]` and `[WebServiceBinding(ConformsTo = …)]`, Visual Studio's template, and no `[WebMethod]`: no service.

## The rule, in a sentence each

One identity serves both kinds: **the contract's name in its namespace**, the name WSDL gives the service's port type, written `{namespace}name`.

1. **What a service declares.** *A WCF contract is declared by an interface with `[ServiceContract]`, by its `Name` (else the interface's name) in its `Namespace` (else `http://tempuri.org/`); an ASMX service by a class with a `[WebMethod]` of its own, by its `[WebService]` `Name` (else the class's name) followed by `Soap`, in its `[WebService]` `Namespace` (else `http://tempuri.org/`).* An interface the generator marked `[GeneratedCode]` is a client's copy and declares nothing.
2. **What a proxy names.** *A generated WCF client contract names its own `Name` and `Namespace` (as 1 reads them); an ASMX proxy, a class deriving from `SoapHttpClientProtocol` or `WebServicesClientProtocol`, names each `[WebServiceBinding]`'s `Name` in its `Namespace`.* Every value is read from a string literal written in the attribute; a constant or an expression is not followed.
3. **The join.** *A proxy is joined to the file that declares the contract it names, observed from a contract; when two or more files of the scan declare it, it is joined to none, and the scan says so; when none does, the doc keeps the contract's name, an opening a later join of another scan can find.*

*Brought level after the third milestone:* rule 1's ASMX half now reads the class an `.asmx` file's directive names (`<%@ WebService Class="…" CodeBehind="…" %>`), not "a class with a `[WebMethod]` of its own", and only `[GeneratedCode]` marks a client's copy. Rule 3's kept name was taken out after the second review (a contract's name, kept with no word of its kind, was read by the join of several scans as a route of three segments) and put back in the third with its kind on its line (`(contract, service-contract)`), so that the join matches it only against contract doors. The sections below say each step as it was taken.

Why "none" when several declare it, and not every one, as a route served twice keeps both: in a scan the same contract is declared twice when a repository holds copies side by side, and every such case met here is that. eShopModernizing holds its legacy and its modernized solution, each with a client and a service of `{http://tempuri.org/}ICatalogService`; the WCF samples hold 24 declarations of `{http://Microsoft.ServiceModel.Samples}ICalculator`, one a sample, which 13 samples' clients name; WebsitePanel's whole export holds the trunk beside ten branches and releases. Joining to every declarer would draw 4 lines on eShop, 2 of them false (each client to the other solution's service as much as to its own), 464 lines from the 44 such clients of the samples where at most 44 are true, and on WebsitePanel's whole export each proxy eleven times. The owner, 2026-11-19: "I'm not gonna even try and guarantee these things get linked together because we're going to get a hailstorm of false positive links". What a person can do about it is plain: scan one copy, or give the contract its own namespace, which WCF's own guidance asks for in place of `tempuri.org`.

## Read by hand: the oracle

- **WebsitePanel trunk** ([pairs-websitepanel.txt](pairs-websitepanel.txt), the census's proposal): every one of the 32 enterprise-server proxies and the 20 server proxies names the binding of exactly one `.asmx.cs` of the trunk, and that is the service it was made from (`Sources/generate_es_proxies.bat` and `generate_server_proxies.bat` name each `.asmx` and the proxy file made from it). Read line by line: `PackagesProxy.cs:56` and `esPackages.asmx.cs:41`; `TasksProxy.cs:56` and `esTasks.asmx.cs:45` (the instrument missed this one); `OCSProxy.cs:59` and `esOCS.asmx.cs:40` (`http://tempuri.org/`); `ecStorefrontProxy.cs:55` and `ecStorefront.asmx.cs:46`; `OrganizationProxy.cs:61` (`esOrganizationsSoap`) and `esOrganizations.asmx.cs:41`, beside the server's `OrganizationProxy.cs:58` (`OrganizationsSoap`) and `Organizations.asmx.cs:43`, both `http://tempuri.org/`, which must not cross; `FtpServerProxy.cs:55` (`FTPServerSoap`) and `FTPServer.asmx.cs:47`; `OperatingSystemProxy.cs:55` and `OperatingSystem.asmx.cs:47`; `DnsServerProxy.cs:55` (`DNSServerSoap`) and `DNSServer.asmx.cs:43`. The server tier's services derive from `HostingServiceProviderWebService`, not `WebService`; each has `[WebMethod]`s of its own, and the base has none. The other 33 proxy classes name services outside the repository. Five of these are held in the standing run's oracle (`expectations/websitepanel-trunk.lines.json`) beside the morning's `PackagesProxy.cs` → `esPackages.asmx.cs`.
- **eShopModernizing** ([pairs-eshop.txt](pairs-eshop.txt)): `eShopLegacyNTier/…/Reference.cs:498` and `eShopModernizedNTier/…/Reference.cs:366`, each `[GeneratedCode("System.ServiceModel", "4.0.0.0")]` and `[ServiceContract(ConfigurationName = …)]` with no namespace; each solution's `eShopWCFService/ICatalogService.cs:12`, `[ServiceContract]`, no namespace. A colleague expects each client joined to its own solution's service; by rule 3 neither is, and both are held in the standing run's oracle as expected and missing, with why. What would tell them apart is below, under what was not done.
- **The WCF samples** ([pairs-wcf-samples.txt](pairs-wcf-samples.txt)): of 138 client contracts and proxies, 87 name a contract exactly one file declares; 86 of those are the same sample's service, read from the path, a WCF client of an ASMX service among them (`Basic/Client/Interop/ASMX`, `{http://Microsoft.Samples.WCFClientInteropASMX}CalculatorServiceSoap`, the ASMX service's port type), and one (`SchemaValidation/…/GenericClient.cs`) a hand-written client contract of another sample, which rule 1 reads as a declaration since it carries no `[GeneratedCode]`. 44 name a contract several samples declare. Seven name none: an ASMX proxy made from a WCF service (`BasicHttpBinding_ICalculator`, the binding's name, not the contract's), and six not read by hand. Not in the standing run; counted, not held.

## The mend, and what the map then shows

Everything above this section was committed before the reader changed (`9eb8148af`). The rule was built in the C# reader (`recordServiceContracts` and `serviceContractDependencies` in `packages/engine/src/live-docs/adapters/csharp.ts`), the name and the count of declarers in `openings.ts` (`serviceContractName`, `serviceContractDeclarers`, a new opening kind `service-contract`), and the join across separately scanned folders in `estateGraph.ts` (`85c9348bf`); then mended where the review below broke it (`8ced3de30`). A served contract is an opening like a route, so its file is now an entry ("Entry: opening") and a door the board can name.

The standing run, `npm run proof:real-repositories -- --only eshop-modernizing --only websitepanel-trunk`, load average 12 to 34:

| | WebsitePanel trunk | eShopModernizing |
| --- | ---: | ---: |
| Contract doors (`service-contract` symbols) | 53, every one an `.asmx.cs` service | 3 (two `ICatalogService.cs`, one ASMX `PicUploader.asmx.cs`) |
| Proxies joined to their service | **50 of the 52** read by hand | 0 of 2 |
| Proxies kept by the contract's name (no service in the scan) | 32 classes (PayPal, Nettica, CRM 2007, SmarterMail, SmarterStats), each a name a later join can find (said and not kept between the second milestone and the third, kept again since with its kind) | 0 |
| Said as left unlinked, two or more declarers | 0 | 2 ("service contracts two or more files of the scan declare, left unlinked: 2") |
| Lines read by hand (`expectations/*.lines.json`) | 26 true drawn (20 sampled this morning and the 6 proxy lines, brought from expected to true), 0 false, 4 expected still missing, none lost | 20 true drawn, 0 false, 4 expected still missing (the two clients among them), none lost |
| Time, peak memory (before the change, same machine at another load) | 72.9 s, 874 MiB (203.1 s, 672 MiB at load 45) | 26.4 s, 637 MiB (23.6 s, 622 MiB) |

The two of WebsitePanel's 52 not joined are `EnterpriseServer.Client/BackupProxy.cs` and `ImportProxy.cs`: **the whole file reads as no C# at all**, 0 symbols, because a method's parameter is named `async` (`bool async`, line 131 of `BackupProxy.cs`), a contextual keyword C# allows as a name and the tree-sitter grammar does not: the root of the tree is an error. Seven files of the trunk name a parameter `async`. Not this rule's; found here and handed back.

The peak memory of the trunk's scan was 672 MiB before the change and 925 and 874 MiB in the two runs after, at lower load; eShop's did not move (622, 626, 637). The change keeps a few strings a file; whether the difference is the change or the machine was not measured on a quiet one.

**A colleague's trail on WebsitePanel**, `UserDeleteUserAccount.ascx` down to the procedure, as this morning's record read it: the page to its code-behind, to `Code/Framework/ES.cs`, then **missing** to `EnterpriseServer.Client/PackagesProxy.cs` (the portal reaches the proxies' assembly by a `HintPath` into a shared `Bin` folder, not this builder's), then **now drawn** `PackagesProxy.cs` → `EnterpriseServer/esPackages.asmx.cs` (`{http://smbsaas/websitepanel/enterpriseserver}esPackagesSoap`, observed from a contract), then `esPackages.asmx.cs` → `Code/Packages/PackageController.cs` → `Code/Data/DataProvider.cs`, as before. The same at the second tier: `OperatingSystemProxy.cs` → `Server/OperatingSystem.asmx.cs` is drawn; the hop into the proxy from `OperatingSystemController.cs` is the same `HintPath` miss.

**On eShop** the trail runs `eShopWinForms/Program.cs` (and the controller and views) → `Connected Services/eShopServiceReference/Reference.cs`, and stops: the contract `{http://tempuri.org/}ICatalogService` is declared by both solutions' services, and the scan says so. The service's own side is drawn as before, `CatalogService.svc` → `CatalogService.svc.cs` → `ICatalogService.cs`.

## The independent review

One reviewer of this builder's tier, given the code and the three sentences and none of these conclusions, asked to draw a false line in made code and to find one in real code. Its findings, and what became of each:

| Found | Kind | Now |
| --- | --- | --- |
| The estate's join no longer linked a kept SQL name that begins as a contract's does: `{0}..Orders`, from `string.Format("… FROM [{0}]..Orders", db)` (WebsitePanel's `MsSqlServer.cs:229` writes four such) | a true line lost, made by this change | mended: a name no contract door carries goes on to the routes and the objects; a test |
| A Web Forms page method, `[WebMethod] public static` on a `Page`, claimed as an ASMX service, and a proxy to a partner's service of the same class name joined to the page | a false line, made code | mended: only an instance `[WebMethod]` makes a service; a test |
| A half of a partial ASMX service, and an abstract base with the `[WebMethod]`s, claimed a door of the wrong name | a false door, made code | mended: neither declares; a test. Such a service is now a miss |
| `svcutil` output with its `[GeneratedCode]` taken off read as a second declaration (WCF samples, `MSMQIntegration/WcfToMsmq/…/proxy.cs:12`, `UserNamePasswordValidator/…/generatedProxy.cs:16`), suppressing a true line | a false door, real code | mended: the type argument of a `ClientBase<>` of the same file is a client's copy; a test |
| `@IEight`, `[WebService(Name = "My Service")]` (`My_x0020_Service` on the wire), a raw string, `[ServiceContract]` on a class | wrong names, misses | mended; one test |
| A client's hand-written copy of a contract (used through `ChannelFactory`) beside a generated reference, the service outside the scan: the reference joined to the client's copy | a false line, made code; about 30 such copies in the samples cause suppressions, no false line | **not mended**: no plain text says a hand-written interface is the client's. Said in the openings design as a limit |
| A declaration inside `#if NET45` is no symbol at all; `[WebMethod]`s inside `#if` in a class body are not read | misses, wider than this rule | not mended; the reader's handling of conditional sections |
| A contract-first service's contract carries `[GeneratedCode]` and reads as a client's; a proxy of the `Soap12` binding; a service's own named `[WebServiceBinding]` | misses | not mended |

On real code the reviewer drew 53 doors and 50 lines on WebsitePanel and 216 doors and 94 lines on the WCF samples, and read every line that crosses a folder: no false line. Its judgement of the rule: "Mostly yes", a colleague could be told it and rely on it, given the exclusions now built. One round was run; a second, against the mends, was not.

## Verified

`npm run safe:commit` at load average 12 to 30, beside other builders: Live Docs, lint, build and the tests' type-check passed; the unit stage failed 1 of 4,388, a timed case of `forceGraphLayout.test.ts` that then passed alone (51 of 51). The rest was run by hand: the markdown, asset and symbol audits passed; integration failed 3 of 693. Two were this change's, the estate's entries now counting its two WCF contracts (`estate.test.ts`, and the parity ledger's "Entry points: 14 files", now 16), brought level in `eebc9c570`; the third, `cli-twin.test.ts`, timed, passed alone. `npm run oracle:compare` on the estate: 37 of 37 compiler edges, 17 of 20 hand-verified, unchanged. The engine's tests of `live-docs`: 79 files passed.

## Not done

- **Telling eShop's two copies apart.** What the text holds: the legacy client's `App.config` endpoint and its `Reference.svcmap` both name `http://localhost:62314/CatalogService.svc`, and the legacy service's project names `<IISUrl>http://localhost:62314/</IISUrl>` beside `CatalogService.svc`; the modernized client names `http://localhost:5113/…` and its service `http://localhost:5200/`, which agree with nothing. A rule "where several services carry the contract, the one whose project's site serves the address the client's configuration gives" would join the legacy pair and leave the modernized one, honestly. It chains three readings (the proxy's `ConfigurationName` to its configuration's endpoint, the endpoint's address, a project's `<IISUrl>` and a `.svc`'s path), each an equality of text, and rests on a developer's own server address. It changes what the map shows for every IIS-hosted WCF service, so it is a comparison for root and the owner, not built.
- A constructed generated reference in the estate sample (the gateway calling the hub through "Add Service Reference" instead of a shared contract): its compiler oracle would need regenerating with the .NET SDK, which this builder did not run.
- A WCF routing service or hand-rolled hub of the owner's shape was not found in public; the samples' `HelloRoutingService` is configuration only.

## Second milestone: the memory rise, and a second review

The rest of this record was written after the merge `3f071bf8a`, at root's request ([the day's record](../../2026-12-04.1.record.md)).

### The peak memory on WebsitePanel: not a rise of what the scan holds

The first milestone reported the trunk's peak at 672 MiB before the change and 874 to 925 MiB after. Measured since then on three trees exported whole and installed apart from any worktree, each scanned in turn so that the machine's load fell on all three alike: `196213b4a` (this morning), `05684bbf1` (the day branch just before the contract reading merged, with the census's and the leave-out screen's merges) and `3f071bf8a` (with it). Each run is the generator over the trunk with the standing run's leave-out list and its 2,048 MiB heap cap, at load average 9 to 41. The raw lines are in [memory/](memory/) (`standing-runs.txt`, the standing run's own figure; `traced-runs.txt`, the generator under V8's GC trace with [maxrss.mjs](memory/maxrss.mjs) loaded).

| | `196213b4a` | `05684bbf1` | `3f071bf8a` |
| --- | --- | --- | --- |
| Peak resident memory, each run (MiB) | 699, 678, 885 (standing run); 668, 893, 778, 899, 694, 659, 657 | 901, 899, 864, 758, 862, 914 | 929, 725, 934 (standing run); 891, 892, 913, 924, 835, 920, 915, 732 |
| What the scan still holds when it ends, after a full collection (MiB) | 211, 211 | 211, 211, 211 | 212, 212, 209 |
| When the peak falls | the last second of the run, every run measured | the same | the same |
| V8's heap in use at the peak (MiB) | 350, 355 | 477, 553, 564, 601 | 453, 540, 619, 620 |

What this says:
- **The scan holds the same memory at every commit**: 211 MiB live at the end, to the MiB (209 to 212). No commit between `196213b4a` and `3f071bf8a` makes the scan keep more.
- **The peak is garbage not yet collected**, at the run's last second (the stored form being written), and V8's choice of when to run its last full collection decides it: V8's heap in use at the peak runs from 350 to 620 MiB over a live set of 211. The peaks fall in two modes, near 660 to 780 MiB and near 860 to 930, and each commit's runs fall in both: this morning's tree reached 899, the merged tree fell to 725 and 732.
- **The contract reading is not its cause**: the tree just before it (`05684bbf1`) and the tree with it (`3f071bf8a`) span the same range (758 to 914, 725 to 934).
- **A shift remains unproven, earlier**: this morning's tree ended in the lower mode in 7 of 10 runs, the later two trees in 3 of 17. If that is more than chance it lies between `196213b4a` and `05684bbf1` (the leave-out screen's merge `dbbbd080b`, which touches `workspaceFiles.ts`, `discoveryCore.ts` and `generatorCore.ts`, and the census's `1de5a55cb`), and it moves only the garbage, not what is held. Halving it would mean many runs a commit for a figure the collector's timing sets; not done.
- **For the weak machine**, the figure that matters is what the scan needs, not what V8 lets pile up under a 2 GiB cap. The merged tree under a **400 MiB** heap cap finished, its stored form byte for byte the same as an uncapped run's, at a peak of **591 MiB** resident (20 mark-compacts instead of 4 to 6; 167 s at load 35 against 91 s at load 13). The trunk needs about 250 MiB of heap at its fullest and 211 at the end; the rest of a 900 MiB peak is the collector's leeway. Whether the page's worker or the command line on the owner's machine sets a cap of its own is root's to weigh; the measurement says a cap of 400 MiB costs time, not the scan.

### The second review

A second reviewer of this builder's tier, given the code, the rule's sentences after the first review's mends and the corpora, and none of this record, wrote a generator of 64 made cases in one scan and 7 across separately scanned folders, read 89 contract lines of the WCF samples, 50 of WebsitePanel and eShop's, and joined four real scans as an estate. Its scripts are in its report to root; the cases that matter are now tests in `csharp.serviceContracts.test.ts` and `estateGraph.test.ts`.

**Two guarantees broken a second time, by new means: not mended a third time** (the stop rule):
- *The estate's join.* The first review found a true SQL line lost to the contract branch (`{0}..Orders`); its mend let names no contract door carries go on to the routes and objects; the second found a kept contract name drawn to a catch-all route in another scan (`{http://tempuri.org/}GoneSoap` reads as a route of three segments; `{urn:e04}IE04Gone` as one segment), and an empty namespace's `{}E05Svc` falling through as well. Now: **a contract no file of the scan declares is said, not kept as a line** ("service contracts no file of the scan declares, left unlinked"), and **a contract's door is matched by no other scan**. What is given up: a ghost for a service outside the scan, and the later join of a gateway scanned apart from its hub. Bringing it back needs a basis or a form of the docs' own for a contract, so that the join never reads it as a route or a table: a decision of the format, for root.
- *Telling a client's copy from a declaration.* The first review found `svcutil` output with its mark taken off read as a declaration; its mend read the type argument of a `ClientBase<>` of the same file as a copy; the second found that sign reading a service's own contract as a copy when a client over another interface of the same last name stands beside it (`c16`), which in a scan holding a second declarer draws a false line from the service's file. Now: **only `[GeneratedCode]` marks a copy**; an unmarked copy reads as a second declaration, which suppresses (the scan says so) and draws nothing.

**Known, held as known misses (`it.fails`), not mended**: three false doors of the ASMX sign "a class with a non-static `[WebMethod]` of its own": a non-static `[WebMethod]` on a page, which ASP.NET ignores (`a13`); a base class whose `[WebMethod]`s a service inherits, the base claiming the door and the service none (`a14`); a `[WebService]` attribute inside `#if … #else … #endif`, which the reader does not see, so the default namespace is claimed (`p13`). The ASMX sign is the one the first review also broke; a surer one is in the text and not yet read: **the class an `.asmx` file's directive names** (`<%@ WebService Class="…" %>`), which every one of WebsitePanel's 53 services has, and which none of the false doors above would carry.

**False lines on real code that follow the rule, for the owner's eye**:
- *A facade* (`Scenario/TrustedFacade` of the WCF samples): the client's generated copy is joined to the back-end service's contract, while the client speaks to a facade that serves the same contract through its own generated copy and forwards to the back end. By the rule the line says "made from the contract declared there", which is true; a colleague following it to who answers the call is misled past the facade. The owner's hub is this shape if it re-exposes its services' contracts.
- *A hand-written copy of a contract* used through `ChannelFactory<>` in a client claims a door and an "Entry: opening" (about 15 in the samples' client folders), and silences a true line by making a second declarer.
- *Template defaults collide*: a local `Service1` and a vendor's `Service1` proxy, both at `http://tempuri.org/`, are joined.

**Other findings**: `[WebServiceBinding(ns: …, name: …)]` (named constructor arguments) is read by position, swapped; a type wholly inside `#if DEBUG … #endif` has no symbol at all (the reader's, wider than this rule); SOAP 1.2 proxies (`…Soap12`), contract-first services marked `[GeneratedCode]`, and proxies over a hand-written `SoapHttpClientProtocol` base are not joined. The reviewer's sentence: a colleague could rely on the rule within one scan of conventionally generated code, not yet in an estate, nor for the facade, hand-copied contracts, or a `ClientBase<>` beside a contract of the same last name; the last and the estate are what this round took out.

### What could bound a contract's scope better than the whole scan

Three bounds the text gives, and what each would need measuring before it is built:

1. **The solution file.** A proxy's project and its service's project are often in one `.sln`: on WebsitePanel's trunk `WebsitePanel.EnterpriseServer.sln` holds both `WebsitePanel.EnterpriseServer` and `WebsitePanel.EnterpriseServer.Client`, and `WebsitePanel.Server.sln` both server projects (read for this record); each WCF sample ships its own solution; eShop's legacy and modernized N-tier solutions each hold their own client and service. Rule to measure: *among the declarers, those in a project a solution shares with the proxy's project*. Measure, on eShop, the WCF samples and WebsitePanel's whole export: how many of the "several" cases it narrows to one, whether that one is right by hand, and how many single joins it would lose (a gateway and a hub in different solutions, as the owner's are likely to be, must fall back to the whole scan, not to nothing).
2. **The client's endpoint address against the service's.** The proxy's `ConfigurationName` names an endpoint `contract` in its project's configuration, whose `address` a service's `<service><endpoint>` or a site's `<IISUrl>` plus the `.svc` path serves (eShop's legacy pair agrees on `http://localhost:62314/CatalogService.svc`; the modernized pair agrees on nothing). Measure how often the addresses agree at all in real configurations (developers' `localhost` ports, transforms per environment), and whether agreement ever picks a wrong copy.
3. **The generator's own record.** `Reference.svcmap`'s `MetadataSource Address` and a web reference's `Reference.map`/`.disco` name the address the proxy was made from. The same measurement as 2, and how many references keep the file (eShop's modernized reference has only `ConnectedService.json`).

The first is the only one that is a fact of the source tree rather than of a deployment; it is the one to measure first.

## Third milestone: a kept name says its kind, an ASMX service read from its `.asmx`, and the solution measured

Written after `main` stood at `1074dad90`, at root's request ([the day's record](../../2026-12-04.1.record.md)).

### A kept name says what kind of opening it names

**The growth of the format, the smallest that carries the fact.** A dependency line without a link, observed from a contract, now gives after its basis the kind of opening it names, one word of the opening kinds `openings.ts` already names (`KEPT_NAME_KINDS`), and `database-object` for a name SQL reads without saying which of a database's objects it is:

```
- `DELETE api/nothing/1` (contract, route)
- `dbo.usp_PostPayment` (contract, procedure)
- `{urn:hub}IPaymentHub` (contract, service-contract)
- `Srv...Orders` (contract, database-object)
```

The qualifier list is the doc's own place for words of this sort (`re-export`, `type-only`, `left out`, the basis), so nothing new is parsed: the Live Doc's grammar, the stored form's encoding and the history read the words as they read the others. A line written before, which says no kind, keeps its old meaning: a route or a database object, never a contract. Who writes which: the C# reader (routes `route`; a procedure kept where a command runs it `procedure`; a name in a string of SQL `database-object`; a `Table` attribute of one kind that kind; a service contract `service-contract`), the script reader's routes `route`, the SQL reader's and the designers' names `database-object`, the PowerShell reader's procedures `procedure`. The engine's graph (`graph.ts`) and the stored form's (`storedForm.ts`, which does not depend on the engine and keeps its own list, held equal by `tests/integration/live-docs/kept-name-kinds.test.ts`) read it into `edge.opening`.

**The join of several scans matches like to like** (`estateGraph.ts`): a kept service contract only against another scan's contract door by its whole name, and only where one file of the other scans declares it; a kept procedure only against procedures; a database object against any object of a database; a route only against routes; an old-form line against a route or a database object as before; a linked edge only against doors of its own door's kind (a database's objects one kind among themselves), a linked contract never. The second review's breaks become tests that pass by construction: `{http://tempuri.org/}GoneSoap` and `{urn:e04}IE04Gone`, kept with their kind, reach no catch-all or one-segment route; `{0}..Orders` written today says `database-object` and reaches a table only.

**The gateway-to-hub join across two scans is back.** WebsitePanel's `WebsitePanel.EnterpriseServer.Client` and `WebsitePanel.EnterpriseServer` copied into two folders, each generated alone, then joined ([join-scans.mts](join-scans.mts), [join-websitepanel-two-scans.txt](join-websitepanel-two-scans.txt)): **32 of the 32 proxies** cross into the service scan, each to its `.asmx.cs`, every crossing line `(contract, service-contract)` and nothing else crossing; the 200 names kept and unjoined are the service's procedures, whose database is in neither folder. The third reviewer split four projects of the trunk the same way and found 52 of 52.

**What a board shows for each kind's ghost.** A ghost is a dashed door with a stub into the air, named on hover; it now carries the kind of opening its line says (`Ghost.opening` in `boardGraph.ts`), so one name kept as two kinds is two ghosts, and the board's text says it: `ghost {urn:partner}PartnerSoap (contract, service-contract) from …`. The World Map draws every kind alike today: a route's, a procedure's, a contract's ghost all the same dashed door. Whether each kind should look different (an icon of the kind, as the key's doors) is a picture for root and the owner; the fact is in the graph for it.

**Room for a name kept with its candidates** (the census builder's trial): its candidates would ride in the line's symbols, `` - `dbo.X` - `a.sql`, `b.sql` (contract, procedure) ``, a form the grammar already reads for an external line; the kind is unchanged by it. Not built.

**Not carried:** the history (`history/codec.ts`, `summary.ts`) keeps a line's basis and not its kind, so `inspect history` shows `(contract)` where the doc says `(contract, procedure)`; the kind of a line of a past commit is not asked for by anything yet.

### The ASMX service read from its `.asmx`

*An ASMX service is the class an `.asmx` file's directive names* (`<%@ WebService Class="…" CodeBehind="…" %>`), declaring its `[WebService]` `Name` (else the class's) followed by `Soap` in its `[WebService]` `Namespace` (else `http://tempuri.org/`). Where the class is looked for: in the code-behind the directive names, when it declares the class; else in the `.asmx`'s project; else anywhere in the scan, as `Class="Ns.X, Assembly"` names a class of another assembly; `Outer+Inner` is read as a nested class; two classes of the name, not the halves of one partial class, give no door; a partial class's door stands on the half that carries `[WebService]`. In place of "a class with a `[WebMethod]` of its own", whose three known false doors (a page, an inherited service, the base claiming the door) are now passing tests. All 53 of WebsitePanel's trunk services carry the directive, and all 585 `.asmx` of its whole export use the plain form (the third reviewer's count). `[WebServiceBinding(ns: …, name: …)]` is read by parameter name, and an argument that names its parameter in its own place keeps the place.

**The third review** (one reviewer of this builder's tier, given the code and the sentences, comparing every case with `1074dad90` unpacked beside): the kinds and the join held on every case and on two real splits. The ASMX rule broke in five ways on its first round: an argument naming its parameter in place shifted the others (a lost line); `Class="Ns.X, Assembly"` with the class in another project, `Outer+Inner`, and a code-behind that does not declare the class (lost doors); a partial class's attribute on the other half (a false door); two distinct classes of the name where no project holds them (a false door). All mended at the first round (`cfb6eb6e4`), each a test. Not mended, and said: a `[WebService]` under `#if … #else` is not seen, so the default namespace is claimed (a known failing case since the second review, the reader's handling of conditional sections); an `.asmx` whose class gets no door says nothing; a kept contract two other scans declare is joined to none in silence; a service whose `[WebService]` stands only on a base class takes the default namespace (the reviewer's memory of ASMX reading it from the base was not verified). A second round on the mends was not run.

### The solution file as a contract's bound, measured

Measured by [sln-bound.mjs](sln-bound.mjs) over the census's pairs: *among the declarers, those in a project a solution shares with the proxy's project.* How it reads a solution: each `Project("{…}") = "name", "path\to.csproj"` line whose path ends in `.csproj` or `.vbproj`, resolved from the solution's folder and compared without case; a file belongs to the nearest project file above it; the bound holds where one solution lists both projects.

| | WCF samples ([sln-wcf-samples.txt](sln-wcf-samples.txt)) | eShopModernizing ([sln-eshop.txt](sln-eshop.txt)) | WebsitePanel's whole export ([sln-websitepanel-whole.txt](sln-websitepanel-whole.txt)) |
| --- | ---: | ---: | ---: |
| Solutions, projects | 242, 516 | 7, 11 | 116, 787 |
| Proxies the census pairs | 138 | 2 | 937 |
| Declared by several files: narrowed to one | **42 of 44**, each the proxy's own sample | **2 of 2**, each client to its own solution's service | **557 of 557**, each in the proxy's own copy (trunk, branch or release) |
| Declared by several: still several | 2 (two services of one sample) | 0 | 0 |
| Declared by one file: the join kept | 85 of 87 | — | 2 of 2 |
| Declared by one file: lost | 2: one a false join the first review found (`SchemaValidation/…/GenericClient.cs` to another sample's client) and one true join whose client is a Web Site project with no project file (`Scenario/DataBinding/WebForms`) | — | 0 |

Read so: on these three, the solution tells every copy from every other and loses one true join, which a fall-back to the whole scan for a proxy in no solution would keep. The owner's gateway and hub are likely in different solutions: there the bound finds nothing and the whole scan must stand, so the rule to build is *the declarers a solution shares with the proxy, else every declarer of the scan*. Not built.

**For one reading with the `sql` builder.** Theirs, as root put it: the nearest solution's folder holding both caller and script. Mine is by membership: the solution lists the projects. The two differ where a solution's folder holds projects it does not list (WebsitePanel's trunk keeps its three main solutions side by side in `Sources/`, each listing some of the same folder's projects: by folder every proxy there would share all three), and where a file is in no listed project (a `.sql` script outside any `.sqlproj`). One reading that serves both: *a file's solutions are those that list its project (`.csproj`, `.vbproj`, `.sqlproj`); a file in no listed project belongs to the nearest solution above its folder*.

### Numbers of the standing run

`npm run proof:real-repositories -- --strict`, all seventeen corpora, at `5ebda175c` for the first nine and at `cfb6eb6e4` (the ASMX mends) from WebsitePanel's trunk on; exit 0, no strict finding: every corpus held to lines read by hand lost no true line (WebsitePanel's trunk 26 true drawn, eShop 20, BlogEngine 7 and 17 false lines no longer drawn, Bitwarden 21 of 21), and the three procedure oracles broke no place. WebsitePanel's whole export ran out of its 2 GiB heap after 1,470 s, as it did this morning. The six corpora with C# scanned before the mends (dbatools, DNN Platform, mojoPortal, BugNET, Appleseed, Subtext) were run again at `cfb6eb6e4`, `--strict`: exit 0, every one mapped whole, the procedure oracles as before (17 joined on Appleseed, none broken).

## Fourth milestone: the solution file read once, the contract bound by it, the silences said

Written after root's brief of the evening (on `c42a30d9e`), which took the solution bound as measured above.

### One reading of a solution file (`packages/engine/src/live-docs/adapters/dotnetSolutions.ts`)

*A file belongs to the solutions that list its project* (whatever a solution lists: a `.csproj`, `.vbproj`, `.sqlproj`, any project file, or a Web Site listed by its folder); *a file in no listed project belongs to the solution files of the nearest folder above it.* `.sln` and `.slnx` alike, through the solution adapter's own parser; every written path read as Windows reads it; read once per scan and cached on the file index, as the project graph is. Its interface: `solutionIndex(workspaceRoot, fileIndex)` gives `solutions` (each `{ file, projects }`, projects as folders), `projectOf(file)`, `solutionsOf(file)`, `shareSolution(left, right)` and `filesOf(solution)`. Committed first (`2ade1e894`) for the `sql` and `bin` builders.

### The contract bound

*Among the files that declare a contract a proxy names, those in a project a solution shares with the proxy's project; where that leaves none, every declarer; then exactly one, joined; several, said and counted.* The hand readings were committed before the rule (`81d533de5`): two corpora joined the standing run for them, `wcf-samples` (Microsoft's WCF samples, `framework/wcf`) and `websitepanel-branches` (the export's three branches, which finish where the whole export runs out of heap), and eShop's two clients gained the other solution's service as a line read false. The samples' readings were chosen among clients the scan draws no line from by a type's name: in most samples a generated client and every sample's service share one C# namespace, and the C# reader draws lines between them by the type's name (`Basic/Binding/Custom/Transport/CS/client/generatedClient.cs` draws 28 such lines to other samples), and the configuration reader links an `App.config`'s `contract="…"` to the declaring files of every sample; both would hide the contract's line, and both are findings handed to root.

**Before and after, by corpus** (the stored forms of the standing run at `c42a30d9e` and at `35789d25c`, counted by [contract-lines.mts](contract-lines.mts); every contract line after read for whether it stays within its own sample or copy):

| | Contract doors | Proxies joined before | Proxies joined after | Every line within its own sample or copy | Lines read by hand |
| --- | ---: | ---: | ---: | --- | --- |
| eShopModernizing | 3 | 0 | **2** | yes | the 2 expected lines drawn, the 2 false undrawn |
| WCF samples | 220 | 94 | **136** | 136 of 136 | 3 expected drawn, 3 false undrawn, 2 true held; 2 clients still "several" (two services in one sample's solution) |
| WebsitePanel's branches | 161 | 2 | **158** | 158 of 158 | 4 expected drawn, 3 false undrawn |
| WebsitePanel's trunk | 53 | 52 | 52 | yes | 26 true held |

The nine expected lines were brought to true by the protocol of `expectations.ts`. `npm run proof:real-repositories -- --strict`, all nineteen corpora at `35789d25c`: exit 0, no true line lost, no place broken; WebsitePanel's whole export ran out of its heap after 1,055 s, as before.

### What was silent, now said

- **An `.asmx` whose class gives no door:** its own doc keeps the class by its name (a dependency line with no link), and the run says why, one of four reasons (`ASMX_REASONS` in `csharp.ts`): no code-behind of the scan; a code-behind that declares no class of the name, or two; a partial class whose code-behind half carries no `[WebService]`; a contract not written as a plain string, a proxy, a WCF contract. A person at the page meets the kept name on the `.asmx` file's card and in its doc; the run's reasons are said by the command line only, since the scanning page does not show the run's notices.
- **A kept contract, or a database object, that two or more files of other scans serve:** the join of several scans joins it to none (below) and keeps it on the estate's graph (`EstateGraph.unjoined`); the board's report says it, `a/Proxy.cs names {urn:a}SvcSoap (service-contract), which 2 files of other scans serve (b/Svc.asmx.cs, c/Svc.asmx.cs): joined to none`, which the World Map counts as wanting beside the board's title and lists, and the board command prints. Its ghost stays on the board.

### The join of several scans keeps the rule of one creator

The `census` builder's review found the join drawing a kept SQL name to every script of the other scans that creates it. Now a kept database object or service contract is joined only where exactly one file of the other scans creates or declares it, else to none and said; a name a scan joined at home gains no other scan's creator; a route still lands on every server of it, as within a scan. Cases in `estateGraph.test.ts`.

### The history and the kind

Not carried, and said in the codec (`history/codec.ts`, `encodeDependency`): what the history shows is which lines a file had and when they came and went, a kept name is the same line with or without its kind, and carrying it would mark every kept line of every past commit as changed at the commit the format grew; the join that reads the kind reads the present docs.

### The second review of the ASMX rule, and the stop rule

A second reviewer of this builder's tier, given the code, the rule's sentences and the corpora, ran 32 made cases: 15 failures, none in real code (161 `.asmx` of the branches, the samples' one, eShop's one, all plain). It broke "no false door" again by new means: a partial half whose `[WebService]` name is a constant left the other half to claim the default name; a VB or inline `.asmx` was drawn, through the search past the code-behind, to a C# class of the same name in another project, which got a door no `.asmx` serves. By the stop rule the search came out rather than a third mend (`35789d25c`): *an ASMX service is the class an `.asmx` names in the code-behind file it names, and nowhere else*; a partial class whose code-behind half carries no `[WebService]` gives no door; an empty `Name` is the class's (the reviewer's c01, a misreading of .NET); a name XML would have to escape declares nothing, in place of an imitation of `XmlConvert.EncodeLocalName` that got combining marks, `_x` sequences and astral letters wrong. Every real `.asmx` read keeps its door. What the narrower rule gives up, all synthetic so far: an assembly-qualified `Class` with no code-behind, a stale code-behind, a partial class's attribute on the other half. Left as the reviewer found them and arguable under the rule's words: a proxy deriving from its own base class of `SoapHttpClientProtocol`, a SOAP 1.2 proxy (`…Soap12`), a service's own named binding, a proxy's `[WebServiceBinding]` on another partial half, an attribute through a `using` alias.

## Instruments

- [census.mjs](census.mjs) `<folder> [--all] [--pairs]`: the census and the pairs by the rule above, by text patterns.
- [places.mjs](places.mjs) `<folder> <proxy> [<service>]`: each side's naming lines, to read by eye.
- [memory/gctrace.sh](memory/gctrace.sh) `<tree> <label>`: one generator run of a tree over WebsitePanel's trunk under V8's GC trace with [memory/maxrss.mjs](memory/maxrss.mjs) loaded, which samples memory every 50 ms and at exit prints the breakdown at the peak and the live heap after a full collection; [memory/alternate.sh](memory/alternate.sh) runs the standing run from several trees in turn. Their paths are this builder's scratch folder's, as run.
- [join-scans.mts](join-scans.mts) `<scanned folder>...`, from the repository root: folders generated alone, joined as a board's estate joins them, and the lines that cross between them counted by basis and kind.
- [sln-bound.mjs](sln-bound.mjs) `<folder> [--rows]`: the solution as a contract's bound, over the census's pairs.
- [contract-lines.mts](contract-lines.mts) `<scan.fpk>`, from the repository root: a scan's contract doors and its lines named by a contract, linked and kept, from the stored form the standing run writes.
