# Hand-Written `[ServiceContract]` Files: Regular Files vs Entries & Doors

Historical: a measurement, visual side-by-side comparison, and design-fork sketch made on 2026-12-05 on commit `744f95da1` for [yesterday's Turn 3 decision](../../../2026-12-04/2026-12-04.1.record.md#turn-3).

Asked whether hand-written WCF `[ServiceContract]` interfaces and classes (excluding `[GeneratedCode]` proxies) should be treated as entry points and World Map doors, the owner said:

> "We'll want to see both and compare side by side. It is entirely possible that this could be an option for the user themselves, say, at scan time or perhaps even on the world map board?"

All seven matched side-by-side Explorer screenshots are catalogued in [Screenshots/service-contract-entries-vs-doors/README.md](../../Screenshots/service-contract-entries-vs-doors/README.md).

---

## 1. What the Code Does Today (`744f95da1`)

On `744f95da1`, **hand-written `[ServiceContract]` files already count as both entry points and World Map doors**. That happened as a side effect of adding SOAP proxy linking on 2026-12-04 ([`Probes/service-proxies/README.md`](../../../2026-12-04/Probes/service-proxies/README.md#the-mend-and-what-the-map-then-shows)):

- In [`csharp.ts`](../../../../../../../packages/engine/src/live-docs/adapters/csharp.ts#L1769-L1786) and [`toSymbols`](../../../../../../../packages/engine/src/live-docs/adapters/csharp.ts#L3038-L3066), both ASMX services (classes named by an `.asmx` directive) and hand-written WCF `[ServiceContract]` interfaces/classes (anything without `[GeneratedCode]`) emit a public symbol of kind `service-contract` named `{namespace}Name`.
- In [`openings.ts`](../../../../../../../packages/engine/src/live-docs/openings.ts#L47-L49), `SERVICE_CONTRACT_KIND` sits inside `OPENING_KINDS`.
- Because one set (`OPENING_KINDS`, reused verbatim as `DOOR_KINDS` in [`board.ts`](../../../../../../../packages/engine/src/live-docs/board.ts#L94)) drives four distinct behaviors at once, every hand-written `[ServiceContract]` file automatically gets all four:
  1. **Proxy binding target** — generated WCF proxies (`Reference.cs`, `generatedClient.cs`) resolve to it within a scan ([`serviceContractDeclarers`](../../../../../../../packages/engine/src/live-docs/openings.ts#L314-L317)) and across separate scans ([`estateGraph.ts`](../../../../../../../packages/engine/src/live-docs/estateGraph.ts#L124)).
  2. **Entry point status** — [`compose.ts`](../../../../../../../packages/engine/src/live-docs/compose.ts#L919-L923) writes `- Entry: opening ({namespace}Name)` into the Live Doc, placing the file in Knowledge Sources' **Entry points → Openings served** and starting the reachability walk from it.
  3. **World Map `offers` door** — [`boardGraph.ts`](../../../../../../../packages/engine/src/live-docs/boardGraph.ts#L251-L258) adds the contract to `BoardThing.doors`, so whatever piece holds the file claims `offers {namespace}Name · service-contract` on the World Map (even if that piece is a shared class library).
  4. **Extra public symbol on the file card** — the `{namespace}Name` symbol appears alongside the C# interface/class itself, showing up as **`+1 unconnected`** on the 2D Local Map card and inside Knowledge Sources' **Symbols nothing references** whenever callers use the C# interface directly via `ChannelFactory<T>` instead of a generated proxy.

Meanwhile, `.svc` files are currently read only for their `CodeBehind="..."` file path ([`aspnet.ts`](../../../../../../../packages/engine/src/live-docs/adapters/aspnet.ts#L36-L48)), not for their `Service="Namespace.Type"` class name, and `.svc` files emit no opening or entry line of their own.

---

## 2. Real-World Census Across `estate` and Five Cached `.NET` Repositories

Every repository below was measured offline from the local checkout (`tests/integration/programs/csharp/estate`) and the local standing-run cache (`~/.cache/live-documentation/real-repositories`), with fresh `744f95da1` stored-form scans for `estate`, `eshop-modernizing`, and `wcf-samples` (the three target corpora that contain `[ServiceContract]`), and the standing-run scans plus direct source inspection for `websitepanel-trunk`, `dnn-platform`, and `bitwarden-whole`.

A quick sweep across all 19 cached corpora confirmed that outside these corpora, only `appleseed` contains a single WCF `[ServiceContract]` file (`Master/Appleseed/WebSites/Appleseed/API/IPortalServices.cs`, sitting beside `Portal.svc` and `Portal.svc.cs`); all other cached `.NET` repositories (`websitepanel-trunk`, `websitepanel-branches`, `dnn-platform`, `bitwarden-whole`, `mojoportal`, `bugnet`, `blogengine`, `subtext`, `news-articles`) have **zero** WCF `[ServiceContract]` files.

### 2.1 Source classification of `[ServiceContract]` files

| Corpus | Total files | Generated proxies (`[GeneratedCode]`) | ASMX `.asmx`-backed doors | Hand-written `[ServiceContract]` files (WCF `service-contract` symbols) | Interface vs Class | (a1) Same project/folder has `.svc` or `<service>` config | (a2) Shared library referenced by `<service>` in another project | (a3) Self-hosted (`ServiceHost`, no `.svc`/`<service>`) | (b1) Client-side hand-written copy (no impl in scan) | (b2) Unhosted / other (unmarked proxies, `ServiceRoute`, shared) |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| `estate` | 41 | 0 | 0 | **2** (2 symbols) | 2 interface, 0 class | 0 | **2** (`Contracts/IPaymentHub.cs`, `Contracts/IPaymentService.cs`) | 0 | 0 | 0 |
| `eshop-modernizing` | 1,291 | 2 | 1 | **2** (2 symbols) | 2 interface, 0 class | **2** (both `eShopWCFService/ICatalogService.cs`) | 0 | 0 | 0 | 0 |
| `wcf-samples` | 4,206 | 135 | 1 | **198** (219 symbols) | 194 interface (156 with impl in same file), 4 class | **143** | **3** (`Shared/ICalculator.cs` x2, `ServiceContract/IProcessDataService.cs`) | **21** | **15** | **16** (incl. 7 unmarked client proxies/clients) |
| `websitepanel-trunk` | 3,965 | 0 | 53 | **0** (0 symbols) | — | 0 | 0 | 0 | 0 | 0 |
| `dnn-platform` | 10,750 | 0 | 0 | **0** (0 symbols) | — | 0 | 0 | 0 | 0 | 0 |
| `bitwarden-whole` | 8,715 | 0 | 0 | **0** (0 symbols) | — | 0 | 0 | 0 | 0 | 0 |

**Key observation from the source census:**

- **98% of hand-written WCF `[ServiceContract]` declarations are interfaces**, not classes (`194` of `198` in `wcf-samples`; `2/2` in `estate`; `2/2` in `eshop-modernizing`).
- **Client-side false entries are common in real WCF code:** in `wcf-samples`, **22** of the 198 hand-written `[ServiceContract]` files are client-side copies (`15` hand-written `ChannelFactory<T>` copies inside `client/` folders plus `7` client proxies/clients in `(b2)` such as `proxy.cs`, `generatedProxy.cs`, `orderprocessorclient.cs`, `GenericClient.cs` x2, `metadataResolverClient.cs`, and `ClientSideService.cs`). None of them hosts a service, yet today all 22 claim to be `Openings served` and World Map doors.
- **Shared contract libraries are never servers:** in `estate`, both `[ServiceContract]` files live in `Contracts/` (`Contracts.csproj`), which has no `.svc` and no `<service>` config; the actual runtime hosts are `Hub/App.config` and `PaymentService/App.config`. The same pattern appears in 3 shared libraries in `wcf-samples`.

### 2.2 Entries, Doors, Reachability, and Unreferenced Symbols: Side-by-Side Numbers

In the table below:

- **Regular files** = hand-written WCF `[ServiceContract]` files are **not** `Entry: opening` and **not** World Map doors (ASMX `.asmx`-backed services remain entries and doors).
- **Entries & doors (current `744f95da1`)** = every hand-written WCF `[ServiceContract]` file is an `Entry: opening` and a World Map `service-contract` door.

| Corpus | Treatment | Entry points (Openings served) | Door symbols (WCF / ASMX / other) | Reached files | Total covered (starts + reached) | Unreachable from any entry | Unreferenced WCF contract symbols |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `estate` (41 files) | **Regular files** | **14** (7) | **9** (0 / 0 / 9) | 17 | 31 | **10** | 0 |
| `estate` (41 files) | **Entries & doors (current)** | **16** (9) | **11** (2 / 0 / 9) | 15 | 31 | **10** (0 gained) | **2 / 2** |
| `estate` — standalone `Contracts/` scan (6 files) | **Regular files** | **1** (0) | **0** | 0 | 1 | **5** | 0 |
| `estate` — standalone `Contracts/` scan (6 files) | **Entries & doors (current)** | **3** (2) | **2** (2 / 0 / 0) | 3 | 6 | **0** (+5) | **2 / 2** |
| `eshop-modernizing` (1,291 files) | **Regular files** | **64** (18) | **19** (0 / 1 / 18) | 61 | 125 | **900** | 0 |
| `eshop-modernizing` (1,291 files) | **Entries & doors (current)** | **66** (20) | **21** (2 / 1 / 18) | 59 | 125 | **900** (0 gained) | **0 / 2** (both linked by `Reference.cs`) |
| `wcf-samples` (4,206 files) | **Regular files** | **1,180** (71) | **125** (0 / 1 / 124) | 536 | 1,716 | **1,489** | 0 |
| `wcf-samples` (4,206 files) | **Entries & doors (current)** | **1,311** (268) | **344** (219 / 1 / 124) | 426 | 1,737 | **1,468** (-21) | **91 / 219** |
| `wcf-samples` (4,206 files) | *Class-only `[ServiceContract]`* | *1,184* | *129* | *534* | *1,718* | *1,487* (-2) | — |
| `websitepanel-trunk` (3,965 files) | **Both identical** | **139** (54) | **542** (0 / 53 / 489) | 485 | 624 | **2,666** | 0 (ASMX: 1/53) |
| `dnn-platform` (10,750 files) | **Both identical** | **659** (4) | **51** (0 / 0 / 51) | 1,580 | 2,239 | **6,859** | 0 |
| `bitwarden-whole` (8,715 files) | **Both identical** | **3,251** (1,410) | **3,377** (0 / 0 / 3,377) | 3,116 | 6,367 | **1,933** | 0 |

### 2.3 Forensic breakdown of the 21 files in `wcf-samples` that lose reachability under Regular files

Across all six whole-repository scans, **zero** files lose reachability in `estate`, `eshop-modernizing`, `websitepanel-trunk`, `dnn-platform`, or `bitwarden-whole`. Only **21 files** in `wcf-samples` (18 WCF files plus 3 attribute/selector files referenced by `AdvancedDispatchByBody/CS/service/service.cs`) move from covered to unreachable when hand-written `[ServiceContract]` files stop being entries:

- **14 of the 18 WCF files** sit directly beside an IIS `.svc` file (`service.svc` or `Calculator.svc`) that declares `<%@ ServiceHost Service="Namespace.ClassName" ... %>` (6 Ajax services, `ChannelFactory`, `KnownAssemblyAttribute`, 2 `AnalyticTrace` samples, `InlineCode`, `Interop/ASMX`, `CustomServiceHost`, `AdvancedDispatchByBody`). They only needed `[ServiceContract]` as an entry because `.svc` files are not yet read as entries or linked via their `Service="..."` class directive.
- **2 of the 18** (`WebRoutingIntegration/CS/Service/IService1.cs`, `AspNetCachingIntegration/CS/Service/Service.cs`) are WCF REST services registered in `Global.asax(.cs)` via `RouteTable.Routes.Add(new ServiceRoute(...))`.
- **1 of the 18** (`MSMQIntegration/WcfToMsmq/CS/Client/proxy.cs`) is a **false entry** — a `svcutil` proxy whose `[GeneratedCode]` attribute was stripped.
- **1 of the 18** (`Scenario/Federation/CS/Common/ISecurityTokenService.cs`) is an interface in a shared `Common` library.

In other words, turning 198 WCF files into entries in `wcf-samples` adds **22 client-side false entries** and **91 unreferenced contract symbols** in order to rescue **16 real services**, 14 of which actually belong to unread `.svc` endpoints.

### 2.4 World Map Board Impact (Single-Scan and Multi-Scan Split)

Comparing `estate` and `eShopLegacyNTier` (from `eshop-modernizing`) exposes two sharply different World Map consequences:

| Scenario | Regular files (without `service-contract` doors) | Entries & doors (current `744f95da1`) |
| --- | --- | --- |
| **`estate` (`board.md`) — single scan AND 7-folder split scan** | **11 wires** (identical). `contracts` (`library`) has **0 doors** — only `under gateway, hub, payments`. `hub` and `payments` keep their `net.tcp://` address doors. | **11 wires** (identical). `contracts` (`library`) claims **`offers` 2 `service-contract` doors** (`IPaymentHub`, `IPaymentService`), whose long URIs also clip past the right edge of the World Map evidence card. |
| **`eShopLegacyNTier` (`winforms` + `wcf-service`) — single scan** | Wire `winforms → wcf-service` still flies (from `basis: "contract"`), but loses its door label (`from winforms` instead of `{http://tempuri.org/}ICatalogService`), and `wcf-service` lists **0 doors** (because IIS `Web.config` uses `address=""`, producing no `address` door). | Wire `winforms → wcf-service` lands on the named door **`{http://tempuri.org/}ICatalogService`**, and `wcf-service` lists `offers {http://tempuri.org/}ICatalogService · service-contract in ICatalogService.cs`. |
| **`eShopLegacyNTier` — 2-folder split scan (separate repos joined via `deriveEstateGraph`)** | **Wire breaks completely (1 → 0 wires):** `winforms` gets a dashed ghost `{http://tempuri.org/}ICatalogService`, and `wcf-service` sits alone with 0 doors and 0 callers — *because `estateGraph.ts` currently only matches cross-scan contracts against `DOOR_KINDS`!* | **Cross-scan wire succeeds:** `deriveEstateGraph` matches `winforms`'s kept `(contract, service-contract)` line to `wcf-service`'s door and draws the live call wire between them. |

---

## 3. What the Matched Side-by-Side Screenshots Show

Every pair below was rendered from genuine `buildStaticExplorer` bundles (no hand-mocked UI) and inspected at full size in [Screenshots/service-contract-entries-vs-doors/README.md](../../Screenshots/service-contract-entries-vs-doors/README.md):

1. **[`01-estate-knowledge-sources.jpg`](../../Screenshots/service-contract-entries-vs-doors/01-estate-knowledge-sources.jpg)** — On `estate`, Entry points drop from `16` to `14` and Openings served from `9` to `7` (`IPaymentHub.cs` and `IPaymentService.cs` disappear from the top of the list), while Unreachable stays `10` on both sides.
2. **[`02-estate-world-map.jpg`](../../Screenshots/service-contract-entries-vs-doors/02-estate-world-map.jpg)** — On `estate`'s World Map with `contracts` pinned, the regular side keeps `contracts` cleanly as a library (`20 symbols`, no `offers`), whereas the current side adds an `offers` block with two service-contract doors (`22 symbols`) whose long URIs clip at the card's right edge.
3. **[`03-estate-local-2d.jpg`](../../Screenshots/service-contract-entries-vs-doors/03-estate-local-2d.jpg)** — On `estate`'s 2D Local Map focused on `Contracts/IPaymentHub.cs`, the regular card shows only its 3 connected C# symbols; the current card gains a `+1 unconnected` pill that, when expanded, stretches the card width dramatically to fit `{http://estate.example/payments/hub}IPaymentHub`.
4. **[`04-wcf-samples-summary.jpg`](../../Screenshots/service-contract-entries-vs-doors/04-wcf-samples-summary.jpg)** — On `wcf-samples` (4,206 files), Entry points drop `1,311 → 1,180` and Openings served drop `268 → 71`, while Unreachable moves only slightly (`1,468 → 1,489`, +21 files).
5. **[`05-wcf-samples-openings-list.jpg`](../../Screenshots/service-contract-entries-vs-doors/05-wcf-samples-openings-list.jpg)** — Expanding Openings served on `wcf-samples` shows clean `App.config` listening addresses on the left vs `service.cs` and client-side copies (`client.cs` at the bottom row claiming `opening {http://Microsoft.ServiceModel.Samples}ICalculator`) on the right.
6. **[`06-eshop-world-map.jpg`](../../Screenshots/service-contract-entries-vs-doors/06-eshop-world-map.jpg)** — The strongest visual counterpoint: on a split-scan World Map of `eShopLegacyNTier`, removing `service-contract` doors turns the live `winforms → wcf-service` call wire into a dashed ghost and leaves `wcf-service` isolated with 0 doors and 0 callers.
7. **[`07-eshop-knowledge-sources.jpg`](../../Screenshots/service-contract-entries-vs-doors/07-eshop-knowledge-sources.jpg)** — On full `eshop-modernizing`, removing WCF `[ServiceContract]` entries drops Entry points `66 → 64` (removing both `ICatalogService.cs` rows) while preserving ASMX `PicUploader.asmx.cs` in Openings served and keeping Unreachable unchanged at `900`.

---

## 4. Design Sketch: Where Should User Control Live?

### The prerequisite architectural split

Whichever option is chosen, the measurements above show that **one coupling in the current code should be undone first**:

1. **Keep ASMX `.asmx`-backed services separate from bare WCF `[ServiceContract]` declarations.** An `.asmx` file is an actual IIS HTTP endpoint (53 in WebsitePanel, 1 in eShopModernizing, 1 in WCF samples) and never appears in a shared contracts library or client copy. ASMX services should always remain entries and doors.
2. **Decouple proxy-binding identity from entry/door status.** Recording `{namespace}Name` in the Live Doc so generated WCF proxies (`Reference.cs`) can link within a scan and across scans in `estateGraph.ts` does **not** require the file to carry `Entry: opening`, claim an `offers` door on a `library` tile, or add an unconnected `{namespace}Name` row to the 2D Local Map card when nobody links to it by proxy.

With proxy binding decoupled, the remaining question is strictly: **how should a hand-written WCF `[ServiceContract]` become an Entry point or a World Map `offers` door?**

---

### Option 1: Scan-time setting (`.live-docs.config.json`, CLI flag, scanning-page toggle)

**Shape:** Add a scan option such as `"wcfContractsAsOpenings": false | true` (or `"serviceContracts": "binding-only" | "entries-and-doors"`) to `.live-docs.config.json`, `live-docs:generate --wcf-contracts-as-openings`, and the scanning page's options.

| Aspect | Assessment |
| --- | --- |
| **One source of facts & same bytes** | Deterministic: same folder + same config produces byte-identical Live Docs and `.fpk` scans. Explorer, World Map, and `inspect --reachable` automatically agree without extra UI state. |
| **Pros** | Simple to explain; works identically for pipelines, CLI agents, and static single-file Explorer exports; lets a team scanning a standalone `Contracts/` library choose whether contracts count as entries. |
| **Cons** | **Requires rescanning** to compare or switch — slow on large corpora. **Wrong granularity:** a single scan often holds *both* a shared `Contracts` library (should not be an entry/door) and an IIS-hosted WCF service with `address=""` (should be a door); a repo-wide boolean gets one of them wrong. Adds a WCF-specific knob to top-level scan configuration that non-WCF users never touch. |
| **Design values** | Serves *It is yours* (explicit config) and *As simple as possible* (one derived graph). Pays in *It meets you where you are* (rescan friction, WCF-specific config clutter) and *The map does not lie* (coarse repo-wide toggle still misclassifies either shared libraries or client copies when both sit in one repo). |

---

### Option 2: Explorer & World Map board control (no rescanning)

**Shape:** Every scan always records the contract fact on hand-written `[ServiceContract]` files (enough for single-scan and cross-scan proxy binding, without inflating `Entry: opening` or adding an unconnected symbol row on the 2D card by default). User control lives in the two places where the distinction actually matters:

1. **On the World Map board (`board.md` + World Map UI):**
   - A board **already has** `- Serves: \`{...}ICatalogService\` (service-contract)` per `Thing` ([`board.ts`](../../../../../../../packages/engine/src/live-docs/board.ts#L119-L120)), and a board already knows each `Thing`'s `Kind` (`library` vs `service` / `web`).
   - A `Thing` whose `Kind` is `service` or `web` (or whose wire lands on a `service-contract` binding, as `winforms → wcf-service` does on `eShopLegacyNTier`) shows the served contract door on the board — while a `library` tile like `estate`'s `contracts` does not claim `offers` doors unless the author explicitly declares them on the board (or toggles "Show contract doors on libraries" on the board).
   - Because the board file (`board.md`) is plain versioned markdown read identically by the Explorer and `live-docs:board`, **the page and the CLI stay in full parity with zero rescanning**.
2. **In Knowledge Sources ("Reachable from") + CLI (`inspect --reachable`):**
   - Hand-written `[ServiceContract]` files default to regular files (fixing `estate`'s 14 entries and `wcf-samples`'s 22 client-side false entries).
   - A user scanning a standalone contracts library (or a self-hosted WCF solution without `.svc`/config) can include them without rescanning via Knowledge Sources' existing **"Reachable from"** field (e.g. picking `Contracts/` and copying `"entryPoints": ["Contracts/**"]` into `.live-docs.config.json`) — or via an optional, reversible **"Include `[ServiceContract]` files"** checkbox beside "Reachable from" paired with `inspect --reachable --include-service-contracts`.

| Aspect | Assessment |
| --- | --- |
| **One source of facts & same bytes** | Live Docs carry the pure code fact once; the board carries the architectural declaration ("this thing is a library, that thing is a service"); exploration controls are reversible and never mutate the scan. |
| **Pros** | **Zero rescanning**; **per-thing granularity** on the World Map (`contracts` stays a library while `wcf-service` shows its door!); reuses `board.md`'s existing `- Serves:` and `Kind:` vocabulary and Knowledge Sources' existing `"entryPoints"` declaration helper; keeps `estateGraph.ts` cross-scan proxy linking intact. |
| **Cons** | If an ephemeral UI checkbox is added in Knowledge Sources, it must also exist as a CLI flag (`inspect --reachable`) and share-link parameter so the Explorer and CLI never disagree; slightly more moving parts than a fixed automatic rule if both a board rule and a Knowledge Sources toggle are built. |
| **Design values** | Strongest match for *A person can see it* (clean cards, accurate library vs service roles), *It is yours* (reversible, user's word honoured on the board), and *It meets you where you are* (works on cold scans and multi-repo boards alike). Pays a small cost in *As simple as possible* only if we add an extra UI toggle beyond `board.md` and `entryPoints`. |

---

### Option 3: Fixed automatic rule (no extra user option)

Four concrete automatic rules, judged against the measured corpora:

| Variant | What happens on `estate` | What happens on `eshop-modernizing` | What happens on `wcf-samples` | Verdict |
| --- | --- | --- | --- | --- |
| **3a. Always entries & doors** *(current `744f95da1`)* | `contracts` library falsely claims 2 doors; `+1 unconnected` stretches `IPaymentHub.cs` card; 0 reachability gain. | `wcf-service` gets its door; 0 reachability gain. | 22 client-side copies become fake `Openings served`; 91 unreferenced symbols; rescues 16 real services. | Fails *The map does not lie* on libraries and client copies. |
| **3b. Never entries / doors** *(proxy binding kept)* | Clean `contracts` library, clean card, 14 entries, 0 reachability loss. | Clean 64 entries, 0 reachability loss; `wcf-service` has no `offers` door unless wired. | Removes all 22 client-side false entries; 18 WCF files (+3 downstream) lose reachability. | Cleanest simple rule, but drops `.svc`-hosted WCF services until `.svc` is read. |
| **3c. Class-only `[ServiceContract]`** | Identical to 3b (0 classes). | Identical to 3b (0 classes). | Only 4 files in all 4,206 match; rescues 2 of 21 files. | Almost a no-op; WCF idiom puts `[ServiceContract]` on interfaces (98%). |
| **3d. Hosted-at-its-cause rule** *(read `.svc` `Service="..."` as an opening/entry, just like `.asmx` `Class="..."`; bare `[ServiceContract]` is a contract-binding symbol only, not an entry/door)* | `Hub/App.config` and `PaymentService/App.config` remain the true doors; `contracts` has 0 doors; 14 entries; 0 reachability loss; compact 2D card! | `CatalogService.svc` becomes the real IIS entry/door on `eShopWCFService`, linking to `CatalogService.svc.cs` → `ICatalogService.cs`! | Eliminates **all 22 client-side false entries** and **3 shared-library false entries**, while rescuing **14 of the 18** `.svc`-hosted WCF services at their true cause! | Solves the root cause cleanly with a one-sentence rule any colleague intuits. |

---

## 5. Recommendation

**Combine Option 3d (fix the root cause) with Option 2's board-level control — and do not add a WCF-specific scan-time toggle (Option 1).**

Specifically:

1. **Decouple proxy binding from entry/door status** so hand-written `[ServiceContract]` files stay **regular files** by default (no `Entry: opening`, no fake `offers` doors on shared `Contracts` libraries, and no unconnected `{namespace}Name` symbol pill stretching 2D cards), while keeping their `{namespace}Name` contract identity available for single-scan and cross-scan proxy linking (`Reference.cs` → `ICatalogService.cs` never breaks, including on split-scan World Maps).
2. **Read `.svc` `Service="..."` directives as real IIS WCF openings** (the direct twin of the `.asmx` `Class="..."` rule built on 2026-12-04). That fixes the real cause behind 14 of the 18 `wcf-samples` reachability misses and gives `eShopWCFService` its genuine World Map door on `CatalogService.svc` instead of mislabelling bare interfaces in `Contracts/` or `client/` folders.
3. **Leave user override on the World Map board (`board.md` `- Serves:`) and existing `entryPoints` configuration** (which Knowledge Sources' "Reachable from" field already offers to copy). If the owner later wants a quick interactive check on standalone WCF contract libraries without editing config, a reversible toggle beside Knowledge Sources' "Reachable from" (with a matching `inspect --reachable` flag) can layer cleanly on top of the same recorded contract fact without any rescanning or format change.

**Which values win and which pay:**

- **Gains:** *The map does not lie* (libraries stop claiming they serve endpoints; 22 client copies in `wcf-samples` stop claiming `Openings served`), *A person can see it* (compact 2D cards without `+1 unconnected` URI stretch; World Map doors sit on servers, not libraries), *Do it the right way* (`.svc` hosting fixed at its cause rather than masked by making every `[ServiceContract]` interface an entry), and *As simple as possible* (no WCF-specific scan-time flag multiplying scan outputs).
- **Pays:** *Coverage claimed* on self-hosted or `ServiceRoute`-only WCF services that have neither a `.svc`, a `<service>` config, nor a `Main` program in the scan (2 of 198 files in `wcf-samples`, plus standalone `Contracts/` library scans until the user chooses them in "Reachable from" or declares them in `entryPoints` / `board.md`).
