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
| Proxies kept by the contract's name (no service in the scan) | 32 classes (PayPal, Nettica, CRM 2007, SmarterMail, SmarterStats), each a name a later join can find | 0 |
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

## Instruments

- [census.mjs](census.mjs) `<folder> [--all] [--pairs]`: the census and the pairs by the rule above, by text patterns.
- [places.mjs](places.mjs) `<folder> <proxy> [<service>]`: each side's naming lines, to read by eye.
- [contract-lines.mts](contract-lines.mts) `<scan.fpk>`, from the repository root: a scan's contract doors and its lines named by a contract, linked and kept, from the stored form the standing run writes.
