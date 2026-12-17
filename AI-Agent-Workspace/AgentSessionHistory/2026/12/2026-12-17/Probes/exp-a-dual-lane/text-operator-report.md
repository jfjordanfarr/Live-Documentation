<!-- Blind text-centric Neon XHigh subagent 17d05437-4446-475c-b9f2-a4f2972f9c15 (2026-12-17T02:30:26Z, text/ARIA only, zero images, zero repo reads). -->

## Operator 2 Report (Text-Centric / Keyboard / Search / A11y Lane)

**Compliance:** Interacted exclusively with the rendered app at `/tmp/exp-a/site/index.html` served over local HTTP via Playwright inside `node scripts/browser-lane.mjs --label exp-a-text --max-seconds 180` (1440×900 headless Chromium, text/ARIA only, zero images loaded, zero raw `<script>` parsing, zero reads of `packages/`, `tests/`, `docs/`, `AI-Agent-Workspace/`, or any other file in `/tmp/exp-a/`). All scratch scripts were deleted before handback. All individual browser-lane holds were `<= 42.3 s`.

---

### 1. Answers & Evidence

#### A. Payment submission (`POST`) route entering the gateway
- **Route entering `gateway`:** `POST api/payments` (from `portal` → `gateway`, labeled *"from a service contract"*, `1 reference in this scan`).
  - Caller: `Portal/Services/GatewayClient.cs` (note: both `GatewayClient.cs uses Gateway/Controllers/PaymentsController.cs: Post` and `: Get` are 1 ref each; not attributed to `PostPaymentAsync` vs `GetPaymentAsync`).
  - Implementation file & symbol: **`Gateway/Controllers/PaymentsController.cs`** → **`Post`** (`method`, `L15`, `Opening: POST api/payments (route)`, `Returns: IHttpActionResult`, `Parameters: request: PaymentRequest`), inside class `PaymentsController` (`L9`, `Extends ApiController`: *"Bridges the portal's REST calls into WCF calls on the on-prem hub."*).
  - **Disambiguation:** There are **two** identically named `PaymentsController.cs` files exposing the **exact same** two route strings (`POST api/payments` and `GET api/payments/{paymentId}`):
    - `Portal/Controllers/PaymentsController.cs` (`Post` `L16`, `Get` `L28`) — receives browser calls from `Portal/Scripts/portal.js` and forwards them via `GatewayClient`.
    - `Gateway/Controllers/PaymentsController.cs` (`Post` `L15`, `Get` `L24`) — receives calls from `Portal/Services/GatewayClient.cs` (this is the one entering the gateway).
- **What `Gateway/Controllers/PaymentsController.cs` (`Post`) connects to:**
  - *Method-level (`Post`) wires:*
    - `Gateway/GatewaySettings.cs: Workload` (`property`, `L11`, 1 ref) → `Gateway/Web.config: Gateway.Workload` (`setting`, `L4`, 1 ref)
    - `Gateway/GatewaySettings.cs: Environment` (`property`, `L12`, 1 ref) → `Gateway/Web.config: Gateway.Environment` (`setting`, `L5`, 1 ref)
    - `Contracts/PaymentRequest.cs: PaymentRequest` (1 ref)
  - *File-level (`Internals`) wires on `Gateway/Controllers/PaymentsController.cs` (not attributed to `Post` or `Get`):*
    - `Gateway/Wcf/HubProxy.cs: HubProxy` (`class`, `L12`, 1 ref) → `Gateway/Web.config: PaymentHub` (`endpoint`, `L15`, `net.tcp://hub.onprem.example:8731/PaymentHub`) → `Hub/App.config`
    - `Contracts/PaymentRequest.cs: PaymentRequest` (1 ref)
    - `Contracts/PaymentQuery.cs: PaymentQuery` (1 ref)
  - *Dependents (non-fixture):* `Portal/Services/GatewayClient.cs` (plus fixture files `expected/compiler-edges.json`, `expected/csharp-compiler.json`, `expected/hand-verified-edges.json`).
  - *5th file in `Gateway` (initially hidden in `1 file hidden in Gateway` pill):* `Gateway/Gateway.csproj`.
- **Keeping it pinned/open beside one thing it uses:**
  - Selecting `Gateway/Controllers/PaymentsController.cs` auto-pinned it (`1 pin`). Activating `Pin GatewaySettings.cs` kept **both** pinned (`2 pins` in `"Pinned items"` tray: `Gateway/GatewaySettings.cs` and `Gateway/Controllers/PaymentsController.cs`) and surfaced `Gateway/Web.config` with its two wires (`Gateway.Environment`, `Gateway.Workload`). Neither unpinned.
  - **Two caveats:**
    1. *Single-file Reader:* `#detail-panel` is a single modal dialog (`role="dialog"`, `aria-modal="true"`), so you cannot keep two Reader documents open side-by-side (following the `Gateway/GatewaySettings.cs` link replaces `PaymentsController.cs`).
    2. *Viewport clipping right after pinning (1440×900):* `Gateway/Controllers/PaymentsController.cs` sat at `[548, -37, 344, 352]` (header clipped above/behind the `0..108 px` top chrome), `Gateway/GatewaySettings.cs` at `[-27, 279, 374, 263]` (left edge clipped), and `Gateway/Web.config` at `[-547, 347, 336, 256]` (completely off-screen left). Clicking `Fit current scope` brought both inside the viewport (`[630, 407, 189, 193]` and `[314, 580, 205, 144]`), though zoomed far out (~189–205 px wide) because `expected/*.json` and `Contracts/*` neighbors are included in the scope.

#### B. Does looking up a payment (`GET`) read `PaymentsEnabled` (or any payments-enabled setting)?
- **Does `PaymentsEnabled` exist anywhere in the map?** **Yes — exclusively in `Portal/`, NOT in `Gateway/`, `Hub/`, or `PaymentService/`.**
  - Exact `Ctrl+K` results (9 options, identical for `"PaymentsEnabled"`, `"Enabled"`, and `"enabled"`):
    1. `Portal/Web.config` → `Portal.PaymentsEnabled` (`setting`, `L5`)
    2. `Portal/App_Code/Globals.cs` → `PaymentsEnabledKey` (`field`, `L12`), `PaymentsEnabled` (`property`, `L15`)
    3. `Portal/Pages/Default.aspx` → `PaymentsEnabledHidden` (`variable`)
    4. `Portal/Pages/Default.aspx.designer.cs` → `PaymentsEnabledHidden` (`field`, `L14`)
  - `"Feature"` → `Nothing found` (0). `"Flag"` → `Nothing found` (0). `"Setting"` → only `Gateway/GatewaySettings.cs` (+ `expected/csharp-compiler.json`). `"Config"` → only `Gateway/Web.config`, `Hub/App.config`, `PaymentService/App.config`, `Portal/Web.config`.
  - Checked all 4 configs + downstream handlers:
    - `Gateway/Web.config`: only `Gateway.Workload` (`L4`), `Gateway.Environment` (`L5`), `PaymentHub` (`L15`).
    - `Hub/App.config`: `Estate.Hub.PaymentHub`, `PaymentService.Consumer.Production`, `PaymentService.Consumer.Staging` (`No match in this scan`).
    - `PaymentService/App.config`: `PaymentsDb` (`connection-string`, `L4`), `Estate.Payments.PaymentService`.
    - `Hub/PaymentHub.cs`, `Hub/ServiceRouting.cs`, `PaymentService/PaymentService.cs`, `PaymentService/Data/PaymentsContext.cs`: no `PaymentsEnabled` dependency.
- **What the map proves:**
  - **Gateway `GET` (`Gateway/Controllers/PaymentsController.cs · Get`, `GET api/payments/{paymentId}`, `L24`):** Uses `GatewaySettings.cs: Environment` (1 ref) and `Workload` (1 ref) — the same two settings as `Post`. Has **no** scanned edge to `PaymentsEnabled` or any payments-enabled setting (and `GatewaySettings.cs` has only `GatewaySettings`, `WorkloadKey`, `EnvironmentKey`, `Workload`, `Environment`).
  - **Portal `GET` (`Portal/Controllers/PaymentsController.cs · Get`, `GET api/payments/{paymentId}`, `L28`):** `Portal/App_Code/Globals.cs` has only two non-fixture dependents:
    1. `Portal/Controllers/PaymentsController.cs`:
       - `PaymentsController.cs · Post uses Globals.cs: PaymentsEnabled, 1 reference` *(method-level — `Post` only)*
       - `PaymentsController.cs uses Globals.cs: Globals, 1 reference` *(file-level)*
    2. `Portal/Pages/Default.aspx.cs`:
       - `Default.aspx.cs · Page_Load uses Globals.cs: PaymentsEnabled, 1 reference` (and `GatewayBaseUrl`, 1 ref), writing `Default.aspx.designer.cs: PaymentsEnabledHidden` (and `GatewayBaseUrlHidden`).
    - **`Portal/Controllers/PaymentsController.cs · Get` has NO scanned edge to `Globals.cs: PaymentsEnabled`.** Using `Pin only Get` dropped the `PaymentsController.cs · Post uses Globals.cs: PaymentsEnabled` wire; adding `Pin only Post` restored it.
    - **Answer per the map:** **No** — neither Gateway `GET` nor Portal `GET` shows any dependency on `PaymentsEnabled` (only Portal `Post` and Portal `Default.aspx.cs · Page_Load` do).
- **Where the map's proof stops (explicit gaps):**
  1. **No source code bodies or config values:** Reader displays only extracted public symbol metadata, line numbers, doc comments, openings, and edges (not C# method bodies or `Web.config` values like `true`/`false`). You cannot inspect `Get` (`L28+` in Portal, `L24+` in Gateway) or verify *how* `Post` handles `PaymentsEnabled`.
  2. **File-level (`Internals`) attribution & unreferenced symbols:** Reader's `DEPENDENCIES` list is file-level (does not separate `Post` vs `Get`). On the map, `Portal/Controllers/PaymentsController.cs uses Globals.cs: Globals, 1 reference` is unattributed (`Internals`), as is `GatewayClient (class)`; on Gateway `PaymentsController.cs`, `HubProxy`, `PaymentRequest`, and `PaymentQuery` are file-level. Knowledge Center lists `HubProxy.PostPayment`/`GetPayment`, `GatewayClient.PostPaymentAsync`/`GetPaymentAsync`, `IPaymentHub.*`, `IPaymentService.*`, `PaymentHub.*`, and `PaymentService.Post`/`Get` as unreferenced symbols (method-level call edges don't cross class/interface fields).
  3. **Known unlinked browser/JS read of `PaymentsEnabledHidden`:** Both `Default.aspx.cs` and `Portal/Scripts/portal.js` explicitly state in their descriptions that *"portal.js reads the [hidden] fields and talks to the portal's own Web API from then on."* Yet `portal.js` is wired only to `Default.aspx: paymentForm` and `paymentStatus` — **not** `PaymentsEnabledHidden` or `GatewayBaseUrlHidden` (both appear under *Unreferenced symbols* in Knowledge Center). Thus whether `portal.js` reads `PaymentsEnabledHidden` to gate/alter its `GET api/payments/{paymentId}` call is **unproven**. (Similarly, `GatewayClient.cs` states its base URL comes from `Web.config`, yet has no scanned edge to `Portal.GatewayBaseUrl` or `Globals.GatewayBaseUrl`.)
  4. **Private members & missing parameters:** Only `PUBLIC SYMBOLS` are listed. Both `Get` methods omit `Parameters` despite route `GET api/payments/{paymentId}`. Dynamic/reflection/raw `ConfigurationManager.AppSettings[...]` reads, ASP.NET filters/middleware/`WebApiConfig`, or IIS/proxy rules are not shown (no `Global.asax` or `WebApiConfig` in the scan).
  5. **Scan omissions in Knowledge Center:**
     - **10 folders left out whole by Git ignore rules** (*"not looked inside"*) — folder names are not listed.
     - **15 dependencies outside the scan** (stated in the top-bar Knowledge Center button label) — not listed inside Knowledge Center's expanded text (only package counts appear on World Map cards, e.g. `gateway`: `1 package, 2 references`).
     - **1 unanswered reading stop:** `Hub/App.config` → `net.tcp://payments-staging.onprem.example:8732/PaymentService` (*"No match in this scan"*).
     - **No history:** *"none (not included in this snapshot)"*.
     - `Default.aspx`, `Default.aspx.cs`, `Default.aspx.designer.cs`, and `portal.js` are listed as **Unreachable** (no entry-point opening covers the WebForms page).

#### C. Navigating back to the outer multi-system board
- Activating the `World Map` breadcrumb button returned cleanly to `body.world-active` showing all **7 systems** (`portal`, `gateway`, `contracts`, `hub`, `payments`, `sqlserver`, `oracle`), keeping focus on `World Map` and **preserving pins** (each labeled `Local Map` in the pin tray so you can jump back).

---

### 2. Action Count & Path (First-Attempt + Friction)

#### A. Actual first-attempt logical path (deduplicated across our progressive exploratory runs; excludes automated script replays & extra robustness probes)
1. **Load** `index.html` → lands on `Payments estate` World Map (7 systems, 0 pins, focus on `BODY`).
2. **Click** `Read Payments estate` *(1 click, 1 panel read — **wrong turn #1**)*: opened authored `board.md` (`complementary`), which shows only the declared `CLOUD to ON-PREM over IPsec tunnel` edge, not scanned HTTP routes.
3. **Shortcut + Search #1:** `Ctrl+K`, type `POST` *(1 shortcut, 1 search)*. Returned 30+ options (`PostPaymentRow.cs` first; `Gateway/Controllers/PaymentsController.cs` around row 24).
4. **Key:** `Escape` *(1 key — **wrong turn #2**)*: cleared search and dropped focus to `BODY`.
5. **Shortcut + Search (re-open):** `Ctrl+K`, type `POST`, **click** `2 more files in other directories: show them` *(1 click)* → revealed `Portal/Controllers/PaymentsController.cs` and `Portal/Services/GatewayClient.cs`.
6. **Click** `Gateway/Controllers/PaymentsController.cs` option *(1 link/option click)* → entered 2D Local Map, auto-pinned (`1 pin`), focus dropped to `BODY`.
7. **Click** `Gateway/Controllers/PaymentsController.cs` card header *(1 click, 1 panel read)* → opened Reader modal (`#detail-panel`).
8. **Click** `Show +1 unconnected symbol` *(1 failed click — **wrong turn #3**)*: intercepted by open modal Reader dialog.
9. **Click** `Post` then `Get` links inside Reader *(2 clicks — **wrong turn #4**)*: stayed on `PaymentsController.cs` and snapped focus back to `#detail-close`.
10. **Click** `Gateway/GatewaySettings.cs` dep link inside Reader *(1 link click, 1 panel read)* → replaced Reader with `GatewaySettings.cs` (footer button labeled `Pin symbol`).
11. **Click** Reader `Back`, then **press** `Escape` *(1 click, 1 key)* → closed Reader, focus cleanly returned to `PaymentsController.cs` header.
12. **Click** `Show +1 unconnected symbol` on `PaymentsController.cs` *(1 click)* → revealed `PaymentsController` class.
13. **Click** `Pin GatewaySettings.cs` *(1 click)* → `2 pins`, surfaced `Gateway/Web.config` (wires appeared after >600 ms / by 1,200 ms).
14. **Click** `Show pins` *(1 click, 1 panel read)* → confirmed both files pinned.
15. **Click** `Show +3 unconnected symbols` *(1 failed locator clash — **friction**; two cards share identical accessible name)*, then scoped to `GatewaySettings.cs` *(1 click)* → revealed `GatewaySettings`, `WorkloadKey`, `EnvironmentKey`.
16. **Click** `1 file hidden in Gateway` *(1 failed pointer click — clipped at `x = -10.8`)*, then **focus + `Enter`** *(1 key)* → revealed `Gateway.csproj`.
17. **Focus + `Enter`** on off-screen `Gateway/Web.config` header *(1 key, 1 panel read)* → confirmed only `Gateway.Workload`, `Gateway.Environment`, `PaymentHub`; `Escape` *(1 key)*.
18. **Focus + `Enter`** on `POST api/payments` route chip *(1 key — **wrong turn #5 / surprise jump**)* → exited 2D Local Map back to World Map (`3 pins`, `.world-evidence` card for `POST api/payments`).
19. **Searches #2–#12 (`Ctrl+K`):** `PaymentsEnabled` (9), `Enabled` (9), `enabled` (9), `Feature` (0), `Flag` (0), `Setting` (5), `Config` (4), `api/payments` (0 — **wrong turn #6**), `POST api/payments` (32 — same as `POST`), `Gateway` (31), `GET` (16), plus `Portal` (24) *(12 searches)*.
20. **Read `Internals`** on `Gateway/Controllers/PaymentsController.cs` & **`Gateway/Wcf/HubProxy.cs`** *(2 panel reads)*.
21. **Search + Read Portal & downstream files** (`Portal/Web.config`, `Portal/App_Code/Globals.cs`, `Portal/Controllers/PaymentsController.cs`, `Portal/Services/GatewayClient.cs`, `Portal/Pages/Default.aspx`, `Portal/Pages/Default.aspx.cs`, `Portal/Pages/Default.aspx.designer.cs`, `Portal/Scripts/portal.js`, `Hub/PaymentHub.cs`, `Hub/ServiceRouting.cs`, `Hub/App.config`, `PaymentService/PaymentService.cs`, `PaymentService/App.config`, `PaymentService/Data/PaymentsContext.cs`) *(14 searches/navigations, 14 panel reads)*.
22. **Verify `Pin only Get` vs `Pin only Post`** on `Portal/Controllers/PaymentsController.cs` *(after **wrong turn #7**: searching exact path `Gateway/Controllers/PaymentsController` / `Portal/Controllers/PaymentsController` ranked `expected/csharp-compiler.json` ahead of the `.cs` file)* *(2 key activations)*.
23. **Open `Knowledge Center`**, inspect `Unanswered 1` and `README.md` *(after **wrong turn #8**: opening `README.md` via search produced empty `#detail-panel` text; opening via KC worked)* *(4 clicks, 2 panel reads)*.
24. **Discover World Map keyboard route:** on World Map, pressed `?` *(1 key — **no-op** because focus was on `BODY`)*, clicked `Help` *(1 click)*, focused `gateway` + `Enter` *(1 key)* → opened `gateway` `.world-evidence` panel showing `POST api/payments` & `GET api/payments/{paymentId}` entering gateway; clicked `Show portal → gateway · POST api/payments` *(1 click)* → clicked `Show GatewayClient.cs → PaymentsController.cs · Post in Local Map` *(1 click)*.
25. **Return to World Map:** `Fit current scope` *(1 click)*, then clicked `World Map` breadcrumb *(1 click)* → all 7 systems visible, pins preserved.

**First-attempt totals (logical, excluding extra replays/a11y probes):**
- **Searches:** 28 (`POST` ×1 + 12 probe/settings searches + 14 file lookups + 1 exact-path retry) — core task only needs **2–3** (`POST`/`PaymentsController`, `PaymentsEnabled`, optional `Enabled`/`Config`).
- **Button/link/option clicks:** 21 (including 3 failed pointer clicks behind modal / off-screen / strict clash).
- **Keyboard activations/shortcuts:** ~38 (28 `Ctrl+K` + `Escape`/`Enter`/`?`).
- **Panel reads (Reader / `board.md` / `README.md` / KC / pins / World evidence):** 24.
- **Wrong turns / dead ends:** 8 (listed inline above).
- **Disappeared subjects:** None — pins stayed intact when adding a 2nd pin and when returning to the World Map. However, after pinning `GatewaySettings.cs`, `PaymentsController.cs`'s header slid off-screen (`y = -37`) and `Gateway/Web.config` spawned completely off-screen (`x = -547`). Also clicking the `POST api/payments` route chip unexpectedly switched the whole view from 2D Local Map to World Map.

#### B. Keyboard & Accessibility Friction Observed
1. **Focus drops to `BODY`:** Both pressing `Escape` inside `#search-subject` and selecting a search option (World Map → 2D Local Map) leave `document.activeElement` on `BODY` instead of the input or newly focused card/map.
2. **Silent live regions on transitions:** Both visible `role="status"` regions stayed empty after navigating to `PaymentsController.cs` and pinning it (while a hidden splash `h1[role="status"]` retains stale text `"Opening saved scan on your machine…"`).
3. **Reader (`#detail-panel`) details:**
   - *Good:* `role="dialog"`, `aria-modal="true"`, `#view-map` gets `inert: true`, `Shift+Tab` wraps cleanly inside `#detail-panel` (`#reader-back` → `#copy-agent-btn` → `#download-doc-btn` → `Centre`), and `Escape` restores focus to the triggering card button.
   - *Friction:* Clicking `Post`/`Get` symbol links inside Reader resets focus to `#detail-close` (`×`). Following a `Gateway/GatewaySettings.cs` dependency link changes the footer button to `Pin symbol` even though the dialog title only says `GatewaySettings.cs`. Two identical `<a>` links named `Gateway/GatewaySettings.cs` appear in `DEPENDENCIES` (differentiated only by sibling non-link text `Environment`/`Workload`).
4. **`Read Payments estate` drawer (`board.md`):** Trigger lacks `aria-expanded`/`aria-pressed`; opening it leaves focus on the trigger button; heading hierarchy has `h2 "board.md"` before `h1 "Payments estate"`.
5. **World Map keyboard surprises:**
   - World Map tile is labeled `"gateway, web, opens Gateway, 5 files"`, yet `Enter` opens the pinned evidence panel (not `Gateway`), and a second `Enter` stays on the World Map; you must activate the `Open gateway` or `Controllers/PaymentsController.cs` link inside the panel.
   - World Map wires have hidden `<text>` labels (`vis: false`) and **no** focusable/interactive wire elements; keyboard users must discover wires through a system tile's evidence panel.
   - Help shortcut `?` does nothing on `BODY` (Help text notes keys only work once the board itself has focus). In the 2D Local Map, there is no visible `Help` button and `?` did not open Help.
   - Missing spaces in `.world-evidence` accessible names/text: `"gatewayweb · CLOUD"`, `"portal uses gatewayfrom a service contract"`, `"POST api/paymentsprovides"`.
   - Clicking `.world-evidence a[data-file="Gateway/Controllers/PaymentsController.cs"]` via Playwright `.click()` timed out in `scrolling into view if needed`; `focus()` + `Enter` worked cleanly.
6. **Search & ranking friction:**
   - **Routes aren't searchable:** `"api/payments"` returns `Nothing found`; `"POST api/payments"` returns the same 32 results as `"POST"`.
   - **Test fixtures outrank exact paths:** Searching `"Gateway/Controllers/PaymentsController"` puts `expected/csharp-compiler.json` (`declared:...`, `sources:...`) in positions 1–3 and the real `.cs` file in position 4.
   - **Duplicate option accessible names:** Flat `listbox` (directory headers are plain text, not `role="group"`) exposes 4 distinct options all named `"Post"` with no file context in the option's accessible name.
7. **Other minor a11y items:**
   - *Double-negative pin toggle:* `button "Unpin PaymentsController.cs" [pressed]` flips both label and `aria-pressed="true"`.
   - *Label-in-Name mismatches:* Top breadcrumb button shows visible text `Payments estate` with `aria-label="World Map"`; `Show pins` hides the `0 pins` / `2 pins` count from its accessible name.
   - *Duplicate disclosure button names:* `Show +3 unconnected symbols` lacks the filename (two cards on screen matched simultaneously, though inside distinct `role="group"` cards).
   - *Duplicate wire `img` nodes:* 2D map SVG repeats identical `aria-label` wire descriptions (e.g. `GatewaySettings.cs is used by ... 3 references` 3×).
   - *World Map `Reset layout` button* exposes `aria-pressed="false"` (toggle semantics on a one-shot action).
   - *Async wire lag:* Immediately after pinning `GatewaySettings.cs` (600 ms) or `Globals.cs` (300 ms), newly added wire `aria-label`s were not yet present in the DOM; they appeared by ~1,200 ms.
   - *`Pin only Get` still kept file-level and `Post → PaymentRequestModel` wire `img`s* in the SVG DOM (though it did drop `Post → Globals.cs: PaymentsEnabled`).
   - *Path-finding box (`#search-destination`):* Entering `PaymentsEnabled` from `Gateway/Controllers/PaymentsController.cs` produced no visible path/no-path banner in the status/live regions and left the same card set on screen.

---

### 3. Elapsed Browser Time & Shortest Route (Separate)

- **First-attempt session (with full exploration & cross-checks):**
  - Sum of browser-lane holds: **`291.6 s`** across 12 short stateless replay holds (`4.1, 19.5, 21.1, 35.3, 19.1, 19.9, 42.3, 30.3, 41.4, 27.8, 14.4, 16.4 s`; max single hold `42.3 s`). This includes repeated cold loads (~2 s each), ~34 s of Playwright pointer-click timeout stalls (30 s modal interception + 4 s off-screen click), one ~15 s initial HTTP keep-alive close delay before adding `closeAllConnections()`, and extra reads of downstream files + a11y probes.
  - Core first-attempt milestones (within individual runs): initial load `~2.0 s`; reaching `Gateway/Controllers/PaymentsController.cs` from World Map `~4.9 s`; opening Reader `~4.6–4.8 s`; reading `GatewaySettings.cs` + pinning it `~8.5 s`.
- **Shortest verified route (measured separately from cold load in one fresh session — Route A):**
  - **10 discrete actions:**
    1. Focus `gateway` on World Map → press `Enter` *(sees `portal → gateway` `POST api/payments` & `provides` links)*.
    2. Focus `Controllers/PaymentsController.cs` link under `POST api/payments` → press `Enter` *(steps into 2D Local Map, auto-pins `Gateway/Controllers/PaymentsController.cs`)*.
    3. Focus `Gateway/Controllers/PaymentsController.cs` header → press `Enter` *(reads `Post`/`Get` & dependencies)*.
    4. Click `Gateway/GatewaySettings.cs` dependency link inside Reader *(reads `Workload`/`Environment` → `Gateway/Web.config`)*.
    5. Press `Escape` *(closes Reader)*.
    6. Focus `Pin GatewaySettings.cs` → press `Enter` *(holds both pinned: `2 pins`)*.
    7. Press `Ctrl+K`, type `PaymentsEnabled` *(sees 9 results, all in `Portal/`)*, click `Portal/App_Code/Globals.cs` *(pins `Globals.cs`; wire labels show only `Post` and `Page_Load` use `PaymentsEnabled`)*.
    8. Focus `Portal/App_Code/Globals.cs` header → press `Enter` *(reads `Globals.cs` dependents)*.
    9. Click `Portal/Controllers/PaymentsController.cs` link → read → press `Escape` *(confirms Portal `Post`/`Get`)*.
    10. Click `World Map` breadcrumb button *(returns to 7-system board with pins preserved)*.
  - **Measured elapsed browser time (Route A):** **`8,294 ms`** total (**`1,137 ms`** cold load + **`7,157 ms`** interaction). *(Note: add ~`1,000 ms` settle time if waiting for `Globals.cs`'s newly added SVG wire `aria-label`s to finish rendering — at 300 ms the array was still empty; total ~`9.3 s`. Also note Route A ended with `3 pins` because `Globals.cs` was added alongside the two Gateway pins.)*
