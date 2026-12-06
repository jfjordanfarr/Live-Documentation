# The "Third Way" for Endpoints & `.svc` Hosting — Real-Repo Before/After Report

Historical: empirical verification conducted on 2026-12-06 comparing commit `9fe61ce16` (**Before**) against the "Third Way" engine & stored-form implementation (**After**) across `tests/integration/programs/csharp/estate` and five real open-source `.NET` repositories cached in `~/.cache/live-documentation/real-repositories` (`bitwarden-whole`, `eshop-modernizing`, `wcf-samples`, `websitepanel-trunk`, `dnn-platform`).

---

## 1. Summary of What Changed in the Engine & Stored Form

1. **Symbol-attached 1..N bindings (`SymbolBlock.openings` / `SymbolBlock.contracts`, `- Opening:` / `- Contract:`):**
   - Attribute-routed HTTP actions (`[Route]`, `[HttpGet]`, …), ASMX services, hosted WCF service classes, SignalR hubs (`MapHub<T>`), and Minimal API endpoints with a uniquely named public handler method now attach their external route/contract bindings directly onto the real public symbol instead of emitting duplicate sibling `route` / `service-contract` symbols.
   - Standalone opening symbols remain ONLY where no named public symbol exists inside the file (WCF `<endpoint address="...">` in `.config`, anonymous Minimal API lambdas, custom-factory `.svc`, and SQL objects which are already 1:1).
   - Stored form (`packages/stored-form/src/storedForm.ts`) preserves both `openings` and `contracts` on `StoredSymbol` via backward-compatible `symbolMark` bits `2` and `3`, exposing them through `graphViewOf` / `graphOf` and text form without breaking legacy `.fpk` payloads.
2. **WCF `[ServiceContract]` identity decoupled from server hosting:**
   - Bare `[ServiceContract]` interfaces/classes record `contracts: [{ name, kind: "service-contract" }]` (enabling single-scan and cross-scan proxy binding) without emitting `Entry: opening` or claiming World Map `offers` doors on shared class libraries or client copies.
   - Real hosting sources grant openings: `.svc` `Service="Namespace.Type"` (without requiring `CodeBehind`) and `Factory="…"` directives in `adapters/aspnet.ts` + `adapters/csharp.ts`, plus IIS empty/relative-address WCF `<endpoint address="">` in `adapters/dotnetConfig.ts` (skipping `IMetadataExchange`).
3. **High-value real-world `.NET` endpoint coverage:**
   - ASP.NET Core Minimal APIs (`MapGet`/`MapPost`/`MapPut`/`MapDelete`/`MapPatch`/`MapMethods` + cross-file `MapGroup` extension-method composition) and SignalR hubs (`MapHub<T>`) in `adapters/csharp.minimalApis.ts` integrated into `adapters/csharp.ts` (filtering test-folder mounts so test harnesses do not inject synthetic prefixes onto production libraries).
   - Web API 2 / ASP.NET Core `const string` route folding (same-class, cross-type `Type.Const`, and `+` concatenation) and inherited `[RoutePrefix]` / `[Route]` / `[RouteArea]` resolution on base controllers.

---

## 2. Before vs. After Counts Across Real Repositories & `estate`

Every scan below ran cold via `live-docs:generate --stored-form … --stored-form-only` using the standing run's `leave-out.txt` lists; metrics were computed directly from the produced `.fpk` files and derived graphs.

### 2.1 Overall Symbol, Opening, Door, and Link Metrics

| Corpus (files) | State | Total symbols | Standalone `route` / `service-contract` | Attached openings (`route` / `service-contract`) | Attached `contracts` | Files w/ `Entry: opening` | Total doors | Resolved `contract` edges (kept) | `.svc` w/ links (w/ openings) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **`estate`** (41) | Before | 200 | 4 / 2 | 0 / 0 | 0 | 9 | 11 | 7 (0) | 0 (0) |
| **`estate`** (41) | **After** | **194** | **0 / 0** | **4 / 2** | **2** | **9** | **11** | **7 (0)** | 0 (0) |
| **`bitwarden-whole`** (8,715) | Before | 53,051 | 689 / 0 | 0 / 0 | 0 | 1,410 | 3,377 | 275 (140) | 0 (0) |
| **`bitwarden-whole`** (8,715) | **After** | **52,438** | **76 / 0** | **693 / 0** | 0 | **1,440** | **3,457** | **283 (138)** | 0 (0) |
| **`eshop-modernizing`** (1,291) | Before | 30,316 | 6 / 3 | 0 / 0 | 0 | 20 | 21 | 3 (3) | 2 (0) |
| **`eshop-modernizing`** (1,291) | **After** | **30,309** | **0 / 0** | **6 / 7** | **2** | **24** | **25** | **3 (3)** | **2 (2)** |
| **`wcf-samples`** (4,206) | Before | 12,331 | 0 / 220 | 0 / 0 | 0 | 268 | 344 | 136 (7) | 12 (0) |
| **`wcf-samples`** (4,206) | **After** | **12,208** | **0 / 0** | **0 / 272** | **219** | **327** | **404** | **136 (7)** | **97 (97)** |
| **`websitepanel-trunk`** (3,965) | Before | 53,616 | 0 / 53 | 0 / 0 | 0 | 54 | 542 | 253 (82) | 0 (0) |
| **`websitepanel-trunk`** (3,965) | **After** | **53,563** | **0 / 0** | **0 / 53** | 0 | **54** | **542** | **253 (82)** | 0 (0) |
| **`dnn-platform`** (10,750) | Before | 42,846 | 0 / 0 | 0 / 0 | 0 | 4 | 51 | 3 (68) | 0 (0) |
| **`dnn-platform`** (10,750) | **After** | **42,846** | **0 / 0** | **0 / 0** | 0 | **4** | **51** | **3 (68)** | 0 (0) |

### 2.2 Concrete Highlights Verified in the `.fpk` Outputs

- **`bitwarden-whole` — 2× controller card bloat eliminated + Minimal API & SignalR coverage gained:**
  - Across all **113** attribute-routed `*Controller.cs` files, symbol rows dropped from **1,558 → 877** (**−681** duplicate `route` sibling rows, **0** standalone route rows left on controllers) while all **681** controller routes stay attached directly on their C# methods.
  - `src/Api/Vault/Controllers/CiphersController.cs`: **140 → 71 symbols** while keeping all **69** openings attached to its C# methods.
  - `src/Admin/Controllers/InfoController.cs`: **4 → 2 symbols**, with `GetAlive` carrying both `{ name: "GET alive", kind: "route" }` and `{ name: "GET now", kind: "route" }` (1-to-N attachment).
  - Minimal APIs & SignalR hubs now detected across production files (**76** anonymous-lambda standalone `route` symbols across PAM/Subscriptions/Notifications/EventsProcessor/Server plus attached routes on named handlers/hubs):
    - `bitwarden_license/src/Services/Pam/Api/Endpoints/LeaseEndpoints.cs`: `GET leases/active`, `GET leases/mine`, `POST leases/{id}/revoke`, `POST leases/{id}/extend` (cross-file composed from `PamEndpointsExtensions.cs`).
    - `src/Notifications/` (`Notifications.csproj`): **0 → 5 openings** (`NotificationsHub` carries attached opening `hub`, `AnonymousNotificationsHub` carries `anonymous-hub`, `InfoEndpoints.cs` serves `GET alive` & `GET now`, `SendEndpoint.cs` serves `POST send`).
  - Outbound HTTP contract links improved: **275 → 283** resolved (`+8`), kept unlinked **140 → 138** (`−2`).
- **`estate` fixture — shared `Contracts/` library stops claiming false World Map doors:**
  - `Contracts/` doors dropped **2 → 0**; `Contracts/IPaymentHub.cs` and `Contracts/IPaymentService.cs` carry `contracts` identity only, while `Hub/PaymentHub.cs` and `PaymentService/PaymentService.cs` carry the server openings granted by `Hub/App.config` and `PaymentService/App.config`.
  - `Gateway/Controllers/PaymentsController.cs` dropped **5 → 3 symbols** (`PaymentsController`, `Post`, `Get`) with `POST api/payments` and `GET api/payments/{paymentId}` attached to `Post` and `Get`.
  - All **7** contract edges and **2** configuration edges remain intact; `board.test.ts` and `estate.test.ts` wires match 100%.
- **`eshop-modernizing` — IIS-hosted `.svc` + empty-address `Web.config` become real server doors, proxy linking intact:**
  - `ICatalogService.cs` (both Legacy and Modernized copies) no longer claim `Entry: opening`; instead `CatalogService.svc`, `CatalogService.svc.cs`, and `Web.config` (`<endpoint address="">`) each honestly host `{http://tempuri.org/}ICatalogService`.
  - Both `Reference.cs` WCF generated proxies continue linking directly to their own solution's `ICatalogService.cs#symbol-icatalogservice` (anchored directly on the `ICatalogService` interface symbol instead of a duplicate sibling symbol).
- **`wcf-samples` — `.svc` rescue & client-copy false-door cleanup:**
  - `.svc` files with resolved dependencies & openings jumped from **12 → 97** linked and **0 → 97** with openings (the remaining 33 of 130 `.svc` files are VB-hosted `.svc` services, intentionally unlinked to C# classes).
  - Hand-written client-side `[ServiceContract]` copies in `client/` folders that host no server dropped from **20 false entries → 0** (the only 2 remaining `client/client.cs` entries are genuine duplex MSMQ callback servers configured with `<services><service name="…OrderStatusService">` in their own `client/App.config`).
  - Proxy contract links preserved identically: **136** resolved, **7** kept.
- **`websitepanel-trunk` — ASMX 1:1 preservation with zero duplicate rows:**
  - All **53** ASMX services dropped their 53 duplicate sibling `service-contract` symbols (**53,616 → 53,563** total symbols) while keeping all **53** ASMX doors attached directly onto the `*Soap` service classes and preserving **253 / 253** resolved proxy contract edges identically.
- **`dnn-platform` — zero false positives on 87 internal/convention BLL `*Controller` classes:**
  - Exact **0** change (**42,846** symbols, **51** SQL openings, **0** spurious HTTP routes).

---

## 3. Data-Model Fields Added for Explorer Sunlit / Moonlit Doorway Rendering

For `packages/explorer` (and CLI consumers), every symbol in `LiveDoc` (`SymbolBlock`), `LiveDocGraph` (`GraphFile.symbols`), `PublicSymbolEntry`, and `StoredSymbol` / `graphViewOf` now carries:

- `openings?: Array<{ name: string; kind: string }>` — 1..N external endpoints served directly by this symbol (e.g. `{ name: "GET ciphers/{id}", kind: "route" }` on a controller method or SignalR hub class, `{ name: "{http://tempuri.org/}ICatalogService", kind: "service-contract" }` on a hosted WCF/ASMX service class or `.svc`/`Web.config` `<service>`). **This is the exact predicate for rendering sunlit (light mode) / moonlit (dark mode) doorway styling on a symbol row** alongside standalone opening symbols where `OPENING_KINDS.has(symbol.kind)`.
- `contracts?: Array<{ name: string; kind: string }>` — 1..N contract identities declared by this symbol without hosting a server (e.g. a hand-written WCF `[ServiceContract]` interface in a shared `Contracts` library). Used for proxy binding; NOT a doorway/opening.
- Helper `symbolDoors(symbol)` in `packages/engine/src/live-docs/board.ts` returns the unified `Door[]` list (both standalone opening symbols and symbol-attached `openings`).
