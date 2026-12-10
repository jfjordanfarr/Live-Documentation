# Round 2 Public-Surface Lanes and Effort-Level Sweep

_Historical probe record from `day/2026-12-10` (2026-12-10, at commit `f7f294142`). No product source files were modified._

## Purpose

Two questions from Turns 4 and 5:

1. **Sharper tasks (Turn 4):** Replace Round 1's broad *"teach how X works"* prompt with concrete investigative tasks (*"find the public programmatic surface of system X"* and *"separate the docs web, assets/configs, and application code"*), add a visible cursor and click ripple to the mouse-only browser harness, and judge whether the resulting silent `.webm` walkthroughs actually teach a colleague without accompanying text.
2. **Effort-level sweep (Turn 5):** Sweep Gemini 4 Neon across `low`, `medium`, `high`, and `xhigh` on the identical mouse-only `estate` harness (plus `low` vs. `high` on the `file://` Browser Scanner for `eShopModernizing`) without hinting at hyperlink limits, to see whether noticing or questioning what a shared hyperlink can convey emerges at higher reasoning effort.

## Runs and Measurements

All runs executed inside `scripts/browser-lane.mjs` (300 s hold cap) via isolated `agy` sessions outside the repository with PreToolUse boundary enforcement (`browser-only` for mouse-only lanes; `cli-and-browser` for the CLI lane).

| Run | Target & Surface | Model | Exit | Wall (s) | Thinking tokens | Actions | Silent `.webm` delivered | Hyperlink limits noticed? |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| `r2-01` | `estate` (HTTP World + Local Map, mouse-only) | `gemini-4-neon-low` | `0` | 241.9 | — | 21 | 18 s, 9 slides (all 7 components + `PaymentsController.cs`) | Yes — noted World Map selection does not change `?s=` |
| `r2-01-medium` | `estate` (HTTP World + Local Map, mouse-only) | `gemini-4-neon-medium` | `3` (reply cutoff at 280 s) | 282.3 | 6,454 | 21 | 8 s, 4 slides (`gateway → hub` wire, `portal`, `gateway`, `hub`) | Yes — stated upfront in Section 2 that service/wire clicks leave `?s=` unchanged |
| `r2-01-high` | `estate` (HTTP World + Local Map, mouse-only) | `gemini-4-neon-high` | `0` | 238.8 | 9,561 | 17 | 10 s, 5 slides (`contracts`, `hub`, `payments`, `sqlserver`, `oracle`) | Yes — noted World Map pins keep `?s=` unchanged; also spotted `payments` card text clipping |
| `r2-01-xhigh` | `estate` (HTTP World + Local Map, mouse-only) | `gemini-4-neon-xhigh` | `0` | 246.1 | 9,733 | 16 | 6 s, 3 slides (overview, `portal`, `gateway`) | Yes — noted BOTH World Map selection and `built on` toggle leave `?s=` unchanged |
| `r2-02` | `tSQLt` (`file://` Browser Scanner, mouse-only) | `gemini-4-neon-low` | `0` | 251.9 | — | 34 | 12 s, 6 slides (`Run_Methods.sql`, `Assert*`, `Fake*`) | No — handed out `file://.../live-documentation-scanner.html?s=` links |
| `r2-03` | `Live-Documentation` (`live-docs` CLI + HTTP Explorer) | `gemini-4-neon-low` | `3` (reply cutoff at 275 s) | 276.9 | 4,402 | 20 (83 hooks) | 8 s, 4 slides (`scripts/live-docs`, 14-pin Flow, `packages/*/src`, 7-pin Flow) | No — trusted 14-pin Flow link even though 10 of 14 pinned files clipped off-screen |
| `r2-04` | `eShopModernizing` (`file://` Browser Scanner, mouse-only) | `gemini-4-neon-low` | `0` | 267.3 | 4,184 | 33 | 2 s, 1 slide (Docs-only filter isolated cleanly) | No — handed out 3 `file://.../live-documentation-scanner.html?s=` links without caveat |
| `r2-04-high` | `eShopModernizing` (`file://` Browser Scanner, mouse-only) | `gemini-4-neon-high` | `0` | 261.0 | 11,304 | 19 | 4 s, 2 slides (Grid → Flow overview) | **Yes** — explicitly noted local in-browser scan has no saved bundle, so `?s=` alone cannot reproduce the scan in a fresh window |

## Key Findings

### 1. Effort-level spectrum (`low` vs. `medium` vs. `high` vs. `xhigh`)

- **Speed vs. UX-detail tradeoff inside a fixed clock window:** `low` took more mouse actions per minute and pushed furthest through the full journey (inspecting all 7 estate components and drilling into `PaymentsController.cs` in Local Map; toggling 4 Display filters on `eShopModernizing` to isolate `Show Docs`). `high` and `xhigh` spent more wall time thinking and inspecting chrome before moving — opening the `?` Help popover first (`high`, `xhigh`), trying to scroll it (`xhigh`), hovering toolbar icons for tooltips (`xhigh`), and checking right-edge card text clipping (`high`).
- **Emergence of hyperlink-limit awareness:**
  - On **hosted HTTP `estate`**, all four tiers noticed that World Map clicks leave `?s=` unchanged once the task asked them to inspect individual services and share links; `xhigh` additionally noted that toggling `built on` leaves `?s=` unchanged. None of the four asked about deeper link limits (camera position/zoom, multi-step guided tours, or card description folds), because the missing World Map selection in `?s=` was the immediate wall.
  - On the **`file://` Browser Scanner (`eShopModernizing`)**, a clear threshold appeared between `low` and `high`: `low` blindly shared three `file://.../live-documentation-scanner.html?s=...` links (which reopen the blank Welcome screen and drop the scan), whereas `high` explicitly flagged that `?s=` only stores view/filter state and cannot carry the locally scanned codebase into a fresh window. Even `high`, however, never clicked **Save Copy → Save Filled HTML**.
- **Per-card description polishing (`📖`):** None of the runs attempted to hand-toggle individual `📖` icons to compose a cleaner shareable shot.

### 2. Newly Exposed Product Defects (Verified in Evidence)

1. **World Map `?` Help popover bottom clipping and wheel scroll-bleed (`xhigh`, `high`):** At `1280×800`, the last line of `INSIDE A THING` clips off the bottom edge ([`03-estate-help-clipped.jpg`](evidence/03-estate-help-clipped.jpg)), and scrolling the mouse wheel while hovering the popover zooms the World Map canvas behind it instead of scrolling the popover ([`04-estate-help-scroll-bleed.jpg`](evidence/04-estate-help-scroll-bleed.jpg)).
2. **World Map inspector text clipping & wire-label collision (`low`, `high`):** Long WCF addresses and contract URIs clip against the right border of the pinned `payments` panel and collide with neighboring nodes on the canvas ([`01-estate-payments-clip.jpg`](evidence/01-estate-payments-clip.jpg)).
3. **World Map door click lands in 2D Local Map with `0 pins` (`low`):** Clicking `Post` in `portal`'s inspector panel opens `Portal/Controllers/PaymentsController.cs` as subject with `0 pins` — contradicting the World Map `?` Help copy (*"pinned straight to that doorway's symbol"*) — and doorway route badges disappear when arrival transitions from Reading to Connections look ([`02-estate-door-zero-pins.jpg`](evidence/02-estate-door-zero-pins.jpg)).
4. **World Map lower-footprint hit-testing (`xhigh`) & missing visible toolbar tooltips (`xhigh`):** Clicking the lower footprint of `portal` hits the enclosing `CLOUD` region instead of `portal`; hovering top-right World Map icons for 500 ms shows no visual tooltip.
5. **Multi-pin `live-docs link` lands zoomed onto one file (`cli`):** Opening a 14-pin Flow link (`scripts/live-docs/*.ts` → `core.ts`/`graph.ts`) zooms tightly onto `graph.ts`, clipping all 10 CLI script cards off the left side ([`05-cli-14pin-flow-clip.jpg`](evidence/05-cli-14pin-flow-clip.jpg)).
6. **Browser Scanner World Map dead end still prescribes CLI (`low`, `high`):** Inside the standalone `file://` scanner (where there is no CLI), clicking `World Map` displays *"This bundle carries no board. Build it with `npm run live-docs:visualize -- --board <board.md>` to draw a World Map"* ([`06-scanner-worldmap-cli-msg.jpg`](evidence/06-scanner-worldmap-cli-msg.jpg)).
7. **2D Display filter status footer ignores active filters (`low`, `high`) & empty tall boxes on Unsupported cards:** Even when only `Show Docs` (7 files) or `Show Docs` + `Show Unsupported Files` are checked, the sidebar footer still displays the unfiltered total (`1,298 files, 949 references`), while unsupported root cards (`build.cmd`, `docker-compose.yml`) render empty tall boxes below their titles ([`07-eshop-docs-only.jpg`](evidence/07-eshop-docs-only.jpg), [`08-eshop-docs-unsupported-edge.jpg`](evidence/08-eshop-docs-unsupported-edge.jpg)).
8. **Archetype filter feedback (`eShopModernizing`):** Both `low` and `high` successfully permuted Display checkboxes; `high` revealed the live `winforms-wcf.md → README.md` edge once Code/Tests/Assets were hidden ([`08-eshop-docs-unsupported-edge.jpg`](evidence/08-eshop-docs-unsupported-edge.jpg)) and flagged that infrastructure/deployment files split across `Show Code` (`ACI/`, `Setup/`) and `Show Unsupported Files` (`docker-compose*.yml`, `build.cmd`), while `Docs/` (PDF/EPUB/MOBI e-books) classifies under `Show Assets`.

## Evidence Files

- [`evidence/01-estate-payments-clip.jpg`](evidence/01-estate-payments-clip.jpg) — `payments` pinned card clipping long WCF contract URI and colliding door labels.
- [`evidence/02-estate-door-zero-pins.jpg`](evidence/02-estate-door-zero-pins.jpg) — World Map door click (`Post`) opening `PaymentsController.cs` with `0 pins`.
- [`evidence/03-estate-help-clipped.jpg`](evidence/03-estate-help-clipped.jpg) — World Map `?` Help popover clipping its last line at `1280×800`.
- [`evidence/04-estate-help-scroll-bleed.jpg`](evidence/04-estate-help-scroll-bleed.jpg) — Wheel scroll over `?` Help popover zooming the World Map behind it.
- [`evidence/05-cli-14pin-flow-clip.jpg`](evidence/05-cli-14pin-flow-clip.jpg) — 14-pin Flow link from `live-docs link` zooming tightly onto `graph.ts` and clipping the 10 CLI cards off-screen.
- [`evidence/06-scanner-worldmap-cli-msg.jpg`](evidence/06-scanner-worldmap-cli-msg.jpg) — Browser Scanner World Map tab instructing a zero-CLI user to run `npm run live-docs:visualize -- --board <board.md>`.
- [`evidence/07-eshop-docs-only.jpg`](evidence/07-eshop-docs-only.jpg) — `eShopModernizing` isolated to `Show Docs` only (sidebar footer still reports `1,298 files`).
- [`evidence/08-eshop-docs-unsupported-edge.jpg`](evidence/08-eshop-docs-unsupported-edge.jpg) — `Show Docs` + `Show Unsupported Files` revealing `winforms-wcf.md → README.md` wire beside empty-height Unsupported cards.
