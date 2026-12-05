# Real Open-Source Endpoint Audit (REST, WCF, ASMX, SignalR, SQL)

Historical: read-only empirical audit conducted on 2026-12-05 against commit `de242c2b3` across the real open-source repositories cached in `~/.cache/live-documentation/real-repositories` and their current `scan.fpk` outputs. No production files were modified.

---

## 1. What Our Engine Currently Detects vs. Misses

Across `packages/engine/src/live-docs/`, three adapters currently emit opening symbols (`OPENING_KINDS` in `openings.ts`: `route`, `address`, `service-contract`, and the six SQL kinds `procedure`, `table`, `view`, `sql-function`, `sequence`, `sql-type`):

| Adapter | What it emits today | What it misses today on real repos |
| --- | --- | --- |
| **`adapters/csharp.ts`** | Attribute-routed HTTP actions (`[Route]`, `[RoutePrefix]`, `[RouteArea]`, `[HttpGet("...")]`–`[HttpOptions("...")]`, `[AcceptVerbs]`) as separate `route` symbols beside each C# `method`; hand-written WCF `[ServiceContract]` (without `[GeneratedCode]`) as `service-contract`; `.asmx`-backed services (with `CodeBehind`) as `service-contract`; outbound `HttpClient`, generated WCF/ASMX proxy, and SQL callers. | ASP.NET Core Minimal APIs (`MapGet`/`MapPost`/etc. + `MapGroup`); convention-routed Web API 2 / MVC controllers; WCF REST (`[WebGet]`/`[WebInvoke]`, `ServiceRoute`); WCF `[OperationContract(Name/Action = "...")]` & self-hosted `ServiceHost`; SignalR hubs (`MapHub<T>`); gRPC / GraphQL / Razor `@page`; inline-code `.asmx`. |
| **`adapters/aspnet.ts`** | Reads `CodeBehind`, `CodeFile`, `Src`, `MasterPageFile`, `<script src>`, `<asp:ScriptManager>`, and links `.asmx` to `.asmx.cs`. | **`.svc` files** are read only for `CodeBehind="..."`, never `Service="Namespace.Type"` or `Factory="..."`, and emit **zero** openings/entries — even though **89% of real `.svc` files omit `CodeBehind`**; `.ashx` HTTP handlers emit no openings; `.cshtml`/`.razor` `@page` directives emit no routes. |
| **`adapters/dotnetConfig.ts`** | WCF `<service><endpoint address="...">` + `<baseAddresses>` as `address` openings, plus client `<client><endpoint>` links, `appSettings`, `connectionStrings`, `packages.config`, EF `.edmx`. | IIS-hosted WCF `<endpoint address="">` (empty address, e.g. `eShopWCFService/Web.config:39`) emits zero `address` doors; `<system.webServer>` handlers and `<serviceActivations>` are unread. |
| **`adapters/sql.ts`** | `.sql` files only: `CREATE` (and `CREATE OR ALTER/REPLACE`) of `procedure`, `table`, `view`, `sql-function`, `sequence`, `sql-type`, plus references and `.sqlproj` `sameDatabase` scoping. | Non-`.sql` database scripts (DNN `.SqlDataProvider`, mojoPortal `.config` SQL scripts, Oracle `.pks`/`.pkb`/`.trg`); `CREATE TRIGGER`, `CREATE PACKAGE`, `CREATE SCHEMA`, `CREATE SYNONYM`, `CREATE INDEX`; `ALTER`-only migrations; EF Core / EF6 C# `Migration` classes. |
| **TypeScript / JS** | Outbound callers (`fetch`, `axios`, `$.ajax`/`$.get`/`$.post`/`$.getJSON`, `XMLHttpRequest.open`) linked to C# `route` symbols. | Server-side route extraction (Express, Fastify, NestJS, Next.js, etc.; none of the 19 cached real repos currently host a Node/TS HTTP server). |

### Why fusing `OPENING_KINDS === DOOR_KINDS` as standalone sibling symbols hurts real codebases

- **`bitwarden-whole`:** Its **115** attribute-routed controllers have **707** public C# methods and **689** separate `route` symbols — literally **doubling** every controller card (`CiphersController.cs` balloons to **140 symbols** and **69 `Entry: opening` lines** for 69 actions). Across all 115 controllers, **0 of 707** C# methods have inbound symbol-level links (C# callers link at the class level), while **215 of 689** `route` symbols are linked by HTTP callers, leaving **474 unreferenced route symbols** beside **707 unreferenced method symbols**.
- **`wcf-samples`:** Emitting `service-contract` as an entry/door on every hand-written `[ServiceContract]` creates **22 false client-side entries** (`client/` folders and unmarked proxies) and **91 unreferenced contract symbols**.
- **`estate`:** Shared `Contracts.csproj` (a class library) falsely claims two World Map `offers` doors.

---

## 2. Empirical Counts Across Real Open-Source Repositories

### 2.1 Public symbols that are also API endpoints whose external route diverges from the symbol name

External routes diverging from C# symbol names are the **92% norm**, not an edge case:

- **`bitwarden-whole`:** **634 of 689 (92.0%)** extracted routes diverge from their C# method name (and 0 of 110+ non-test controllers use `[ApiController]` — our adapter already catches them without requiring `[ApiController]`):
  - `src/Api/Vault/Controllers/CiphersController.cs` (`[Route("ciphers")]` L41): `Get(Guid id)` (L261) → `GET ciphers/{id}`; `GetAdmin` (L274) → `GET ciphers/{id}/admin`; `GetFullDetails` (L310) → `GET ciphers/{id}/full-details`; `GetAll` (L316) → `GET ciphers`.
  - `src/Api/Auth/Controllers/TwoFactorController.cs` (`[Route("two-factor")]` L27): `GetOrganization` (L96) overrides the class prefix with **`GET organizations/{id}/two-factor`** (`~/...`); `GetAuthenticator` (L116) is actually **`POST two-factor/get-authenticator`** despite starting with `Get*`.
  - **1-to-N (one C# method serving multiple routes — 9 real cases in `bitwarden-whole`):** `src/Admin/Controllers/InfoController.cs` (and 6 sibling `InfoController`s) put both `[HttpGet("~/alive")]` and `[HttpGet("~/now")]` on `GetAlive()` (L7–9); `bitwarden_license/src/Sso/Controllers/HomeController.cs` puts `[Route("~/Error")]` and `[Route("~/Home/Error")]` on `Error(string errorId)` (L22–25), colliding with its own method name today.
- **`eshop-modernizing`:** 5 of 6 extracted routes diverge (`PicController.Index` → `GET items/{catalogItemId}/pic`; `BrandsController.Index` → `api/Brands`).
- **`mojoportal`:** `UserProfileController.Get` → `GET api/UserProfile/Property/{key}`; `BetterImageGalleryController.GetItems` → `GET api/BetterImageGallery`.
- **`wcf-samples`:**
  - **13 WCF REST files** with `[WebGet]`/`[WebInvoke]` (`AddCustomer` → `POST ""`, `DeleteCustomer` → `DELETE {id}`, `GetCustomerForm` → `GET Form`, `CreateFeed` → `GET *`).
  - **2** `[ServiceContract(Name = "...")]` renames and **13** `[OperationContract(Action = "...")]` renames.
- **`websitepanel-trunk`:** All **53** `.asmx` services map class `esPackages` → SOAP contract `{http://smbsaas/websitepanel/enterpriseserver}esPackagesSoap` and HTTP path `esPackages.asmx`; 0 of 1,142 `[WebMethod]`s override `MessageName`.

### 2.2 Host-level endpoints currently missed on real repositories

| Missed host-level endpoint kind | Real repository counts | Key finding |
| --- | --- | --- |
| **WCF `.svc` files (`Service="..."` / `Factory="..."`)** | `wcf-samples` **130** (`118` without `CodeBehind`), `eshop-modernizing` **2**, `mojoportal` **2** (no `CodeBehind`), `appleseed` **1** (**135 total**) | **120 of 135 (89%) omit `CodeBehind`** and declare only `Service="Namespace.ClassName"`. A `.svc` reader cannot rely on `CodeBehind` alone; it must resolve `Service="..."` in the project/output reach. |
| **ASP.NET Core Minimal APIs (`MapGet`/`MapPost` + `MapGroup`)** | `bitwarden-whole` **35 files** (100+ endpoints across `Pam`, `Api`, `Billing`, `OrganizationKeys`) | Endpoints use anonymous lambdas (no 1:1 public method), split `MapGroup` prefixes across files (`PamEndpointsExtensions.cs` → `LeaseEndpoints.cs`), and live inside class library `Pam.csproj` mounted by `src/Api/Startup.cs:330`. |
| **Convention-routed Web API 2 / MVC controllers** | `dnn-platform` **87** Web API 2 + **14** MVC, `blogengine` **27**, `appleseed` **24**, `eshop-modernizing` **8**, `bitwarden-whole` **8**, `subtext` **8**, `mojoportal` **7** (**~183 total**, excluding BLL `*Controller` classes) | Intentionally omitted after 2026-12-04 shadowing reviews; DNN's JS makes 52 unlinked route calls against those 87 API controllers. |
| **WCF self-hosted `ServiceHost` & `ServiceRoute`** | `wcf-samples` **81** `ServiceHost`/`WebServiceHost` files; **1** `Global.asax.cs` with `new ServiceRoute(...)` (`movies`, `channels`) | `ServiceRoute` mounts WCF REST services with zero `.svc` or `Web.config` `<service>` entries. |
| **WCF REST `[WebGet]` / `[WebInvoke]`** | `wcf-samples` **13 files** (30+ operations) | HTTP verbs and `UriTemplate` paths are currently unread. |
| **ASP.NET `.ashx` HTTP handlers** | `mojoportal` **32**, `websitepanel-trunk` **5**, `news-articles` **4**, `dnn-platform` **3**, `appleseed` **2**, `subtext` **1** (**47 total**) | `aspnet.ts` reads `CodeBehind` links only; emits zero openings/entries. |
| **SignalR Hubs (`: Hub` / `MapHub<T>`)** | `bitwarden-whole` **2** (`NotificationsHub` at `/hub`, `AnonymousNotificationsHub` at `/anonymous-hub` in `src/Notifications/Startup.cs:120-129`), `appleseed` **1**, `wcf-samples` (top-level) **1** | `Notifications.csproj` shows **0 openings** today even though hosting those two SignalR hubs is its entire job. |
| **Inline-code `.asmx` (no `CodeBehind`)** | `blogengine` **1** (`setup/upgrade/Updater.asmx`) | Rejected by `noCodeBehind` despite `Updater.js` calling 7 methods on it. |
| **Razor Pages (`@page`)** | `dnn-platform` **1**, `wcf-samples` (top-level) **44** | `@page` routes unread. |
| **gRPC / GraphQL** | **0** across all 19 cached real repos | Not present in current real-repo cache yet. |

### 2.3 SQL database openings on real repositories

SQL declared symbols (`procedure`, `table`, `view`, `sql-function`, `sequence`, `sql-type`) are **already 1:1 with their real declared symbol** (zero method-vs-route card duplication), but real repos expose multiplicity and format gaps:

- **`bitwarden-sql` (`src/Sql`):** 784 `.sql` files = 784 symbols (**100% 1:1**, textbook SSDT).
- **`bitwarden-whole`:** 1,377 `.sql` files = 2,688 symbols (up to 144 symbols in `2017-08-19_00_InitialSetup.sql`), plus 3 `ALTER PROCEDURE`-only and 14 `ALTER TABLE`-only migration scripts (0 symbols), plus **521 EF Core C# `Migration` classes** (0 SQL symbols).
- **`websitepanel-trunk`:** All **489** SQL symbols live inside a single 728 KB file (`Database/install_db.sql`); the other 4 `.sql` files declare 0 symbols.
- **`dnn-platform`:** Only 51 symbols from 4 `.sql` files, while the real schema lives in **299 unread `.SqlDataProvider` files** containing **3,526 procedures + 410 tables + 155 views + 83 functions** (229 of which use `{databaseOwner}[{objectQualifier}]` placeholders).
- **`appleseed`:** 918 symbols across 219 `.sql` files, missing **33 `CREATE TRIGGER`** statements (not in `SQL_DECLARED_KINDS`) and 20 `ALTER`-only scripts.
- **`utplsql` (Oracle):** 27 symbols in `.sql`, while **434** `.pks`/`.pkb`/`.tps`/`.tpb`/`.syn`/`.trg` Oracle PL/SQL files are unread.

---

## 3. Architectural Implications for the "Third Way"

1. **Separate three concepts currently mashed into one `OPENING_KINDS` symbol bucket:**
   - **Symbol-attached endpoint bindings (1-to-N per symbol):** `CiphersController.GetFullDetails` carries `GET ciphers/{id}/full-details`; `InfoController.GetAlive` carries `[GET alive, GET now]`; `ICatalogService` carries SOAP contract `{http://tempuri.org/}ICatalogService`. Eliminates the 2× card bloat (689 duplicate route symbols in Bitwarden; 91 unconnected WCF contract rows in `wcf-samples`) while keeping route/proxy matching and World Map doors intact.
   - **Host/registration-level endpoints with no 1:1 named method:** `.svc` (`Service="..."`), `.asmx` (including inline), `.ashx`, `App.config`/`Web.config` `<service>` addresses, Minimal API `MapGet`/`MapPost`/`MapGroup`, SignalR `MapHub<T>`, and WCF `ServiceRoute`. These genuinely live on the host/registration file — and are where almost all real-repo blind spots sit today.
   - **Hosting vs. Declaration (Entry/Door ownership):** A `[ServiceContract]` in a shared `Contracts.csproj` or a `client/` folder records contract identity for proxy matching without pretending to host a server. Actual entries/doors follow hosting evidence (`.svc`, `<service>` config, `ServiceHost`, `ServiceRoute`, `.asmx`, mounted controllers/Minimal APIs/hubs, SQL objects).
2. **Expect cross-file & cross-project composition:** Feature class libraries (`bitwarden-whole`'s `Pam.csproj`, `mojoportal`'s `SuperFlexiUI`, `appleseed`'s `PortableAreas`) define real endpoints that a separate web host mounts at startup, and Minimal APIs split `MapGroup` prefixes from leaf routes across files.
3. **Database objects already fit the single-symbol model:** The real SQL questions are scale on monolithic install scripts (489 symbols on one file card in WebsitePanel) and honest coverage of non-`.sql` formats (`.SqlDataProvider`, triggers, Oracle PL/SQL, EF migrations).
