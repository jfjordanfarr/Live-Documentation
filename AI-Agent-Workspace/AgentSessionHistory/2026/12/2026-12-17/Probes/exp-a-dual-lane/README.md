# Experiment A — Dual-Lane Blind Study (Mouse-Only Astra vs. Text-Centric Neon)

_Date: 2026-12-17 · Target: immutable copy of `dist/VisualUnification/Estate.html` (from `main` `f6766c5bd`, prior to December 17 polish edits) · Prompt: [prompt.md](./prompt.md)._

## Question & design

Give two independent, blind first-time operators (zero reads of `packages/`, `tests/`, `docs/`, or `AI-Agent-Workspace/`) the **same** plain-English task on the `Payments estate` bundle — follow `POST` into `gateway`, inspect and keep it pinned beside one thing it uses, check whether `GET` also reads the payments-enabled setting (stating what the map proves vs. leaves unproven), and return to the outer board:

- **Operator 1 (Spatial / Mouse-Only):** Codex CLI `gpt-6.3-astra` (`medium` reasoning effort, `--ephemeral`, isolated empty `cwd`, `1280×800`, RTX 3090 D3D12 hardware WebGL `ANGLE (Microsoft Corporation, D3D12 (NVIDIA GeForce RTX 3090), OpenGL ES 3.1)`). No keyboard, no shortcuts, search clicks blocked and logged; every intended `(x, y)` pixel logged before moving. Full report: [astra-report.md](./astra-report.md). Pixel audit of 17 lossless PNGs by a fresh disposable Gemini 4 Neon subagent (`c8823739`, `~3 MB`, 0% Codex quota): [vision-audit.md](./vision-audit.md). Full native `V_VP8` recording (gitignored): `dist/VisualUnification/ExpA-Astra-MouseOnly.webm` (`11 MB`).
- **Operator 2 (Text / Keyboard / Search / A11y):** Fresh Gemini 4 Neon XHigh subagent (`17d05437`, `1440×900` headless Chromium, text/ARIA only, zero images loaded, zero raw `<script>` parsing, zero reads of Operator 1 files). Full report: [text-operator-report.md](./text-operator-report.md).

> **Prompt-bias & ground-truth note:** `PaymentsEnabled` lives exclusively upstream in **`Portal/`** (`Portal/Web.config: Portal.PaymentsEnabled`, `Portal/App_Code/Globals.cs: PaymentsEnabled`, used by `Portal/Controllers/PaymentsController.cs · Post` and `Portal/Pages/Default.aspx.cs · Page_Load`), **not** in `Gateway/` (which only reads `Gateway.Workload` and `Gateway.Environment`). Because the prompt directed operators into *"the gateway"* first, Operator 1 stayed inside `Gateway` — and honestly reported finding no payments-enabled flag there rather than hallucinating.

## Side-by-side comparison

| Dimension | Operator 1 — Mouse-Only Astra (`gpt-6.3-astra`) | Operator 2 — Text-Centric Neon (`17d05437`) |
| --- | --- | --- |
| **Zero-bleed check** | `0` `/workspaces/` touches in `codex-events.jsonl`; `0` blocked search clicks | `0` repo reads, `0` images loaded, `0` `/tmp/exp-a/astra-*` reads |
| **Elapsed browser time** | **`170.0 s`** (`204.1 s` total lane hold including Codex turns) | **`291.6 s`** across 12 exploratory holds (max `42.3 s`, incl. a11y probes); **shortest verified route: `8.3 s`** (`1.1 s` cold load + `7.2 s` interaction; `~9.3 s` incl. async wire settle) |
| **Actions** | `22` actions (`15` clicks, `4` drags, `0` wheels, `2` hovers, `1` wait) | First-attempt: `28` searches (`2–3` needed for core task), `21` clicks, `~38` key/shortcut activations, `24` panel reads; **shortest route: `10` actions** |
| **Found `Gateway` `POST`/`GET`?** | Yes (`PaymentsController.cs` `L15`/`L24`, `Workload`/`Environment` → `Web.config`) | Yes (plus disambiguated `Portal` vs. `Gateway` duplicate `PaymentsController.cs`) |
| **Found `PaymentsEnabled`?** | **No** (stayed in `Gateway`; wanted search; honestly reported unproven) | **Yes** (`Ctrl+K` `PaymentsEnabled` → 9 results, all in `Portal/`; proved neither `Gateway` nor `Portal` `GET` has a scanned edge to it) |
| **Kept 2 pins beside each other?** | Yes (`PaymentsController.cs` + `Environment`, step 18, after 1 miss + 1 accidental unpin) | Yes (`PaymentsController.cs` + `GatewaySettings.cs`, `2 pins`), though single-file Reader dialog cannot show two docs side-by-side and `PaymentsController.cs` clipped at `y = -37` before `Fit` |
| **Returned to outer board?** | Yes (step 24, `2 pins` retained; zero marker on `gateway`, stale `Environment` + `Path to...`) | Yes (breadcrumb `World Map`, `7` systems, pins retained and labeled `Local Map` in tray) |
| **Proof stops noted** | No method bodies; shared config edges do not prove runtime checks | No method bodies/config values; file-level `Internals` edges (`Globals`, `HubProxy`); unlinked `portal.js` → `PaymentsEnabledHidden`; missing `Get` route params; `10` ignored folders + `15` external deps + `1` unanswered WCF endpoint |
| **Quota / cost note** | `2,016` output / `841,117` input (`813,308` cached) Codex tokens | Antigravity Neon XHigh (0% Codex quota) |

## Empty-ground mouse-drag evidence (`n = 1` inspection task)

| View | Step | Drag | Operator intent | Actual outcome | Mode error? |
| --- | :---: | --- | --- | --- | :---: |
| **World Map** (`svg`) | 2 | Left `605,585 → 665,600` | Pan outer board | Panned | No |
| **World Map** (`svg`) | 3 | Right `395,512 → 448,512` | Orbit for port angle | Orbited | No |
| **3D Interior** (`canvas`) | 14 | Left `542,505 → 435,534` | **Pan left** (matching outer board) | **Orbited** — pushed `PaymentsController.cs` under right inspector (`x=919`, `~5 px` clipped, `⋯` hidden) | **Yes** |
| **3D Interior** (`canvas`) | 15 | Right `573,508 → 390,508` | **Pan left** to recover | Panned left (`~222 px`) | Recovery |

- Totals on this task: World Map `1` intended pan / `1` intended orbit; 3D `2` intended pans / `0` intended orbits (`0` wheels).
- *Harness caveat:* `/tmp/exp-a/driver.mts`'s `detectView()` logged `"world"` on every line of `telemetry.jsonl` (so raw `summary.json.stats.dragsByView` and `dragKind` are wrong for steps 14–15). Actual view and outcome above come from `hit` target (`svg` vs. `canvas`), operator notes, and [vision-audit.md](./vision-audit.md) screenshots.

## Key failure strip (Operator 1 — 16 of 24 lossless frames)

![Experiment A mouse-only key frames](./astra-mouse-only-strip.jpg)

## Defects uncovered (grouped by lane)

### Caught by **both** lanes independently
1. **`?` Help vanishes in 2D and 3D** (and on World Map `?` is a no-op when focus is on `BODY`).
2. **Duplicate target-file links in Reader `DEPENDENCIES`** (e.g., `Gateway/GatewaySettings.cs` listed twice with identical link text, separated only by sibling symbol text).
3. **2D card clipping after pinning / entry** (`PaymentsController.cs` header above viewport `y = -37` and `Web.config` at `x = -547` in `1440×900`; `expected/*.json` clipped right and `Contracts` off-screen left with no off-screen indicators in `1280×800`).

### Caught **only** by the spatial mouse-only lane (+ pixel audit)
1. **Live 3D mouse-drag mode error (Step 14)** with no on-screen binding hint; clipped sphere + completely hidden `⋯` under the right inspector.
2. **`±40 px` `2D`/`3D` pill shift + `152 px` inspector-open jump (Steps 7, 10→12, 20):** Toggling `2D ↔ 3D` adds/removes 2 buttons *left* of `2D`/`3D` inside a centered pill (`x=391..888` ↔ `431..848`), leaving the cursor on the 4-squares grid or filter/sliders; opening the inspector shifts it another `152 px` (`431..848 → 279..695`). Toolbar also switches before the canvas finishes transitioning.
3. **2D → 3D drops `Post`/`Get` and all dependencies (Steps 7–8):** Only 2 spheres remain (`PaymentsController.cs` + `Gateway/Controllers`) plus an unlabeled glowing golden rectangle, while the top bar still says `Post` / `1 pin`.
4. **Silent 3D click unpin + symbol-to-file downgrade (Steps 9–10):** Clicking dead-center `(641, 422)` dropped `1 pin → 0 pins` and cleared search/`Path to...`; re-pinning pinned the whole file instead of `Post`.
5. **Exact-aim moving-target miss on floating `[pin]` (Steps 16–17):** Cursor landed at `(35.3, 393.5)` (dead center of `[pin]` `(35.5, 393.5)` in `016`), but `GatewaySettings.cs` drifted `(+93, -82) px` (`68,430 → 161,348`) between frames, hitting empty canvas and dismissing the toolbar.
6. **Indistinguishable gateway inlets (`001`):** Both are pixel-identical `11×11 px` blue-outlined squares; `portal → gateway` wire hides behind `gateway`'s left edge. Clicking `005` silently increments `0 → 1 pin` with no pin marker inside the card.
7. **World Map return (`024`):** `2 pins` badge has **zero visual marker** on `gateway`; search box holds stale `Environment` + stuck `Path to...` with no clear `×`.
8. **Extra pixel-audit defects (`c8823739`):** Top-right summary (`43 files, 181 references, 15 dependencies outside th...`) truncated despite `~680 px` empty header space; inspector tabs scroll out of view; top-left `←`/`→` arrows very low contrast; 3D `Gateway` label vanishes on orbit (`012 → 014`); in 2D (`022`–`023`), bright white floating pill `[pin] PaymentsController.cs` overlaps its own card header, and `Gateway` splits into a labeled `Web.config` box + an unlabeled bare gray rounded rectangle; mid-word wrap `GET api/payments/{payme` / `ntId}`; `hub` right-face dashed green circle overlaps solid green circle; 3-click hidden door to inspect in 3D (`sphere → ⋯ → Inspect`).
- *(Scope filter: Operator 1's request to embed raw C# method bodies inside the Explorer is out of scope — `Internals` is the intentional IDE boundary per `Memory/owner.md`.)*

### Caught **only** by the text/keyboard/a11y lane
1. **Routes aren't searchable:** `api/payments` returns `0` results; `POST api/payments` returns the same 32 results as `POST`.
2. **Test fixtures outrank exact paths:** Searching `Gateway/Controllers/PaymentsController` ranks `expected/csharp-compiler.json` #1–#3 ahead of the `.cs` file #4.
3. **Flat `listbox` with duplicate `"Post"` names** (4 identical options with no `role="group"` or filename context).
4. **Focus drops to `BODY`** on `Escape` in `#search-subject` and on selecting a search result (World → 2D); both visible `role="status"` regions stay empty while hidden splash `h1[role="status"]` keeps stale `"Opening saved scan on your machine…"`.
5. **Missing spaces in `.world-evidence` accessible text:** `"gatewayweb · CLOUD"`, `"portal uses gatewayfrom a service contract"`, `"POST api/paymentsprovides"`.
6. **WCAG/ARIA mismatches:** Double-negative pin toggle (`"Unpin PaymentsController.cs" [pressed]`); Label-in-Name mismatches (`Payments estate` visible vs. `aria-label="World Map"`, `Show pins` hides count); `Reset layout` exposes `aria-pressed="false"`; duplicate `Show +3 unconnected symbols` button names; duplicate wire `img` `aria-label`s (3×); Reader `Pin symbol` footer label after following a file dep link; Reader `Post`/`Get` links snap focus back to `#detail-close`; `board.md` drawer lacks `aria-expanded` and puts `h2` before `h1`.
7. **Broken/surprising text flows:** Opening `README.md` via search yields an empty `#detail-panel` (works via Knowledge Center); `#search-destination` pathfinder emits no status when no path exists; `Enter` on `POST api/payments` chip jumps straight back to World Map; `gateway` tile `Enter` opens panel despite label `"opens Gateway"`; World Map wires are non-focusable (`vis: false` labels); async SVG wire `aria-label`s lag `> 300–600 ms` (present by `1,200 ms`).

## Takeaway

The two-proxy split worked **exactly** as predicted: the text lane finished the cross-system lookup in `8.3 s` / `10` actions (and exposed 7 clusters of search/ARIA bugs invisible in screenshots), while the spatial mouse-only lane exposed 8 clusters of physical/motor/orientation failures — including a live drag mode error, a `±40 px` + `152 px` shifting toolbar, a moving-target floating pin miss, and dropped pins/symbols on 2D → 3D transition — that no selector-based test ever felt.
