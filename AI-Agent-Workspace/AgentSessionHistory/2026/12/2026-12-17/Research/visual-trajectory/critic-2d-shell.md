<!-- Disposable fresh Gemini 4 Neon XHigh research subagent fc9bd8d5-3c78-4b69-807b-6d1f5942a6f9 (2026-12-17T02:26:03Z, ~1.68 MiB inline media, zero Codex quota). -->

# Cold Visual Critique — `2D Local Map` & `Shell / Scanner / Paper / Print`

*Coverage & order: Inspected both `3×3` plates in full before reading any prose (`2d-trajectory.jpg` `0.98 MiB`, `shell-trajectory.jpg` `0.70 MiB`; total media `~1.68 MiB`), then read `draft-ledger.md` (lines 1–85, focusing on Plates 3 and 4). No files edited. Because `draft-ledger.md` was assembled text-only (`zero pixels opened`), several captions disagree with what is actually on screen; flagged below.*

---

## Plate A — `2D Local Map` (`2d-trajectory.jpg`, Plate 3 in ledger)

### 1. Tile-by-tile visual check (1–9)
1. **2026-09-28 — Early 2D Local Map:** Classic 3-column hub-and-spoke layout with towering 25–30-row skyscrapers (`connection-geometry.ts`, `state.ts`), a screaming bright-cyan `Find Path` button, a truncated sidebar (`Live Docs Explor...`), and **`state.ts` literally duplicated** (both left and clipped bottom-right) with bare floating folder headings and thick neon cyan/green wire ribbons.
2. **2026-10-05 — Solved Placement (Wire Length):** Cleaner freeform placement on a tiny C# slice, but directory boxes are near-invisible hairlines with faint dim labels, left-edge cards clip mid-word (`...bProxy.cs`, `waySettings.cs`), the blue `Find Path` pill still out-shouts the glowing selected card, and wires still cross in the gutters (note: rounded-elbow routed wires, not bare "straight pin-to-gutter").
3. **2026-10-06 — Rounded Directory Membranes:** Rounded membranes improve grouping slightly, yet `PaymentService.cs` is jammed against the far-right edge via a long horizontal freeway of ~4 neon wires across dead space, bottom cards clip off-screen, and a bottom-right banner nags **`"Dense picture: the Force Graph may read better"`** on only ~6 visible cards.
4. **2026-11-05 — Fixed-Slot Portrait Cards:** Huge chrome cleanup (3 nav modes, compact `walk (function) | Path to...` bar, crisp readable 5-slot prose card), **wrecked** by wildly looping teal/cyan/purple wires that cross straight through the translucent `pathfind.ts` card body right behind its text; also a single-card extreme close-up (`+24 symbols / 45 connections outside this view`).
5. **2026-11-30 — Graphite Vivid + Backing Marks:** Unreadable micro-PCB gridlock of ~25+ tiny cards, `palette.ts` clipped at *both* top and bottom as a 40+-row monolith, and impenetrable 90°-crossing orthogonal neon green/cyan wire walls; the `Test-backed` ring and `Documented` edge claimed by the ledger are **below perceptual resolution** here.
6. **2026-12-06 — Closed-Folder Hip Pins (Opt 1):** ~85% empty dark void with ~7 tiny, ultra-low-contrast dark-gray collapsed pills (`Contracts` through `Estate.sln`) strung in one flat horizontal line and barely visible hip-pin arrows; the blinding white-bordered `Scan root` pill (`Nothing connects to Scan root`) dominates the whole screen.
7. **2026-12-11 — Pure-GPU Monotonic Zoom:** **Wrong specimen for its label**—a single static reading-scale still cannot show zoom smoothness; visually it shows the same unbounded skyscraper card (`export.ts` fills 100% height with ~15 dense prose rows), a solid neon-green vertical wire waterfall dropping into a clipped left neighbor, and **peak sidebar bloat** (5 checkboxes, 6 legend items, `TUNING 2`, `BLANK COPY` buttons).
8. **2026-12-15 — Quiet Isolate + Card Hop:** Biggest real-Explorer visual leap—`PaymentsController.cs` is crisp and calm with a muted amber/orange wire (replacing neon green/cyan) into `GatewayClient.cs`—**but** dimmed neighbor cards are crushed into barely legible dark-gray ghost smudges, leaving only ~10–15% of the viewport readable alongside a wide black sidebar and an 11-icon bottom dock.
9. **2026-12-16 — Stationary Isolate + Branch Badge:** **Apples-to-oranges trap**—by far the sharpest, cleanest diagram on the plate (5 stripped 1–3-row white cards, quiet wires, zero crossings), but it is an **unreviewed standalone light-mode probe harness** (`Estate | Side by side | One controller | Declaration | 199`, `Short | Reserved bend | In badge`, custom footer caption `"The pane opens the declaration."` with no pane open), with zero Explorer chrome.

### 2. Real progress vs. oscillation / stagnation
- **Real progress:** Retiring the screaming `FROM / TO / Find Path / Clear` bar (Tiles 1–3 → 4–8) and cutting 5 nav modes to 3; replacing bidirectional-cloning 3-column layout with solved placement + directory membranes (Tiles 2–3); and replacing always-on neon green/cyan wires with **Quiet Isolate + muted amber/blue role contrast** (Tile 8) plus concise 1–3-row cards (Tile 9).
- **Oscillation (trading one mess for another):**
  - *Wire geometry:* neon bezier ribbons (1) → rounded-orthogonal routed lines (2–3) → chaotic curved loops cutting *through* card text (4) → orthogonal PCB bus gridlock (5) → neon waterfall trunk (7). Changing curve geometry never fixed wire noise; **hiding resting wires** (8) did.
  - *Density whiplash:* unreadable 25-card PCB (5) ↔ 1-card tunnel vision (4, 7) ↔ 85%-empty low-contrast pill bar (6) ↔ 85%-murky-ghost isolate (8). Across all 8 live Explorer tiles, **not once** is there a calmly legible, *medium-density* (8–15 card) working view.
  - *Chrome ping-pong:* sidebar shrinks (4) → stays (5) → disappears (6) → returns fatter than ever (7) → drops `BLANK COPY` (8); meanwhile the bottom dock bloats from 0 (1) → 3-item pill (2–3) → 6 items (4) → **11+ icons + `0 pins`** (5–8).
- **Stagnation / regression:** The **unbounded skyscraper card** (`connection-geometry.ts` → `palette.ts` → `export.ts`) never went away in the real Explorer; adding inline prose per row (7) only made it taller. Tile 4's wire routing over card text was a clear regression vs. Tiles 2–3. Inactive-context legibility regressed in Tiles 6 and 8 (crushed into dark charcoal).

### 3. What the model missed (recurring structural failure modes)
- **Routing cannot solve an information-density problem.** Agents spent two months optimizing math (Network Simplex, `0 crossings`, GPU zoom) while dumping every symbol of every file and every resting wire at once. `0 crossings` yielded a barren low-contrast strip (6); exact placement yielded an unreadable PCB (5).
- **The zoom-to-read / blind-to-context paradox.** Because cards expand vertically to 15–40 rows, overview zoom hides both text and vouching marks (5), while reading zoom makes one card swallow the viewport so every wire exits into off-screen oblivion (4, 7).
- **Cherry-picked probes masking live Explorer complexity.** Tile 9 wins because it drops the Explorer shell, flips to white paper, caps cards at 1–3 rows, writes a bespoke caption sentence, and isolates `One controller` of `199`. Putting it as Tile 9 creates the illusion of an overnight Explorer leap that isn't proved at scale.
- **Over-dimming breaks spatial exploration.** Tile 8 kills clutter by crushing neighbors to unreadable ~15% ghost boxes—forcing users back to text search to know where to click next.
- **Premature self-grading & empty-focus artifacts:** Tile 3's `"Dense picture: the Force Graph may read better"` fires on 6 cards (clearly grading total scan size, not what's drawn); Tile 6 elevates an empty `"Nothing connects to Scan root"` notice into the single brightest element on screen.

### 4. Already-tried dead ends NOT to repeat
- 3-column hub-and-spoke layouts that clone bidirectional files (Tile 1).
- Drawing all resting wires at full opacity in saturated neon—whether beziers, orthogonal PCB buses, or curved loops (Tiles 1–5, 7).
- Unbounded vertical symbol-table cards, especially with inline prose on every row (Tiles 1, 5, 7).
- Routing wires behind/across translucent card bodies (Tile 4).
- Flat 1D horizontal strips of low-contrast collapsed-folder pills with no visual massing (Tile 6).
- Optimizing purely for graph-theory metrics (`0 crossings`, min wire length) without contrast, occupancy, and legibility floors (Tiles 5–6).
- Evaluating a 2D card grammar solely on a chrome-less, 5-card, 2-row light-mode probe (Tile 9) and comparing it to dense dark-mode Explorer captures.
- Heuristic banner nags advising the user to switch views (Tile 3).

### 5. Single sharpest design-level question
> **How does a 2D map let a person read a real 30-symbol file, see where its active wires actually land, and still skim 10–25 neighboring files to choose where to click next—without collapsing into an unreadable PCB (Tile 5), a single-card skyscraper tunnel (Tile 7), an illegible ghost void (Tile 8), or a curated 5-card diagram (Tile 9)?**

---

## Plate B — `Shell / Scanner / Paper / Print` (`shell-trajectory.jpg`, Plate 4 in ledger)

### 1. Tile-by-tile visual check (1–9) — Shell
1. **2026-09-29 — Old Sidebar + Knowledge Sources:** Boilerplate dark admin dashboard with truncated `Live Docs Explor...` sidebar, 5 nav modes, and 7 amber `Graph Health Warnings` scolding files as `"potential barrel file"` and `"heavily depended-upon"` (the product grading the codebase).
2. **2026-10-14 — Omnisearch as Pathfinder:** Crisp, readable folder-grouped pathfinder dropdown (`CONTRACTS`, `GATEWAY/CONTROLLERS`, `HUB`), but it covers ~40% of the canvas, repeats a loud electric-blue `IMPLEMENTATION` badge on every single file row, and keeps the truncated `Live Docs ...` sidebar.
3. **2026-11-30 — First Local Scanning Page:** Calm, legible centered dark launch card with a green local-first trust banner, marred by **two unexplained near-synonymous buttons side by side** (`Pick Folder` in blue vs. `Choose Folder` in gray) and a generic file-uploader feel.
4. **2026-12-02 — Light Paper Palette Trial:** Warm ivory `Paper` shell delivers immediately sharper prose legibility and lower eyestrain than dark mode (confirming the owner's reaction), yet thin orange/blue wires, nested directory borders, the search input, and the 11-icon bottom dock wash out to low contrast while the exact same dense micro-card crowding remains.
5. **2026-12-05 — Blank Copy Everywhere:** Removes the scolding health warnings for clean bundle tables, **but** blasts a blazing solid-white `Download Blank Copy (.html)` hero card that duplicates the sidebar's `BLANK COPY` buttons on the same screen, strands the map search bar above a static document, and leaks raw `npm run live-docs:history` CLI copy.
6. **2026-12-10 — Bottom Dock + Share Popover:** **Mislabeled & visually fractured**—there is **no bottom dock** anywhere in frame (`Share view` is anchored top-right); pitch-black dark sidebar/topbar/Share popover clash harshly against a stark white World Map and white `gateway` card (whose center map labels collide/overlap), while 5 file-level `DISPLAY` checkboxes sit irrelevant beside a 7-piece estate view.
7. **2026-12-12 — Evidence Reader Panel:** Clean, readable `App.config` reader with exact line numbers and honest `"No match in this scan"`, **but** it is a **centered floating modal** (not a side drawer) blocking ~50% of the map and dimming away a major new double-stacked top bar (truncated breadcrumbs + 5 filter chips + `Path found: 12 files` banner) that replaced the sidebar.
8. **2026-12-15 — Scanner Welcome + Trust Box:** **~99% redundant duplicate of Tile 3**—15 days later, the *only* visible change is a tiny two-line muted `"Your browser may say 'Upload'..."` footnote, while the confusing twin `Pick Folder` / `Choose Folder` buttons remain completely untouched.
9. **2026-12-16 — Browser-Native Export to PDF:** Razor-sharp, genuinely printable Letter sheet with blank handwritten `NOTES` lines and honest omission footer (`38 files in scan / Folded rows omitted`), **but** tests only a trivial 2-card/1-wire pair, inverts reading direction (`Globals.cs` left → `PaymentsController.cs` right vs. headline `Post uses PaymentsEnabled`), and vertically misaligns the two cards into an awkward steep curve inside ~70% empty space.

### 2. Real progress vs. oscillation / stagnation — Shell
- **Real progress:** Deleting `"Graph Health Warnings"` self-grading (1 → 5); unifying `FROM / TO` into grouped omnisearch (2); shipping a calm local-first single-file scanner with plain-English trust copy (3); proving warm `Paper` readability for 2D text (4); sharp Evidence Reader typography with line numbers and explicit `"No match in this scan"` (7); and clean monochrome-legible `window.print()` typography using shape marks (square/circle) (9).
- **Oscillation (relocation, not reduction):**
  - *Chrome shuffling:* Removing the bloated left `#sidebar` (1, 2, 4, 5, 6 → 7) traded it for **two stacked horizontal top bars** (truncated breadcrumbs + 5 filter pills + path banner) *plus* the bottom dock. Instead of cutting chrome, it rotated 90° and split across opposite edges.
  - *Overlay inconsistency:* Top dropdown blocking center (2) → mixed black top-right popover + white bottom-center card (6) → giant centered dimmed modal burying the graph (7).
- **Stagnation / regression:**
  - *Split-theme schizophrenia (6):* Locking `"light-outside / dark-inside"` on the canvas while keeping a fixed pitch-black shell and pitch-black popover creates a broken, half-dark/half-light Frankenstein frame—with a black popover and white card simultaneously floating on the same white map.
  - *Frozen blank launch (3 → 8):* Zero visual or interaction evolution in 15 days; `Pick Folder` vs. `Choose Folder` survives verbatim. (If Dec 16 shipped an empty-building blank launch, this plate never shows it.)
  - *Unfinished `Paper` theme:* No follow-up polish after Tile 4's Dec 2 trial—wires, borders, and chrome remained washed out in the real Explorer.

### 3. What the model missed (recurring structural failure modes) — Shell
- **Additive chrome creep from every product invariant.** `"Blank copy everywhere"` produced a giant white hero banner *plus* duplicate sidebar buttons (5, leaking into 2D Tile 7). Five file archetypes turned into 5 permanent checkboxes even on the World Map (6), then 5 top-bar chips (7).
- **No polarity contract between shell, popovers, and canvas.** Tile 6's dark-chrome-on-white-canvas clash (with mismatched popover polarity) breaks visual coherence; Tile 4 flips the shell to light while Tile 6 refuses to.
- **Browser/developer plumbing leaking to non-software users.** `Pick Folder` vs. `Choose Folder` exposes two browser APIs as two ambiguous buttons (3, 8); `IMPLEMENTATION` screams on every search row (2); `npm run live-docs:history` + `Copy` sits in the Knowledge Sources UI (5); `http://127.0.0.1:40861/...` shows as the share link (6).
- **Inspection surfaces that destroy spatial context.** Both omnisearch (2) and the Evidence Reader modal (7) plant themselves dead-center over the focal node, disconnecting evidence from the map.
- **Trivialized print validation & inverted prose/diagram order.** Printing 2 of 38 files with 1 unaligned wire proves typography and margins, not that a real map is printable—and naming the sheet `Post uses PaymentsEnabled` while placing `PaymentsEnabled` left and `Post` right fights left-to-right scanning.
- **Text-only curation blind spots.** Without opening pixels, `draft-ledger.md` mislabeled Tile 6 (`Bottom Dock` absent), misdescribed Tile 7 (`drawer` vs. centered modal), and failed to catch the Tile 3 / Tile 8 duplicate (`std >= 10` cannot catch a 2-line footnote diff).

### 4. Already-tried dead ends NOT to repeat — Shell
- Scolding `"Graph Health Warnings"` (`"potential barrel file"`, `"heavily depended-upon"`, Tile 1).
- Duplicating the same action (`Blank Copy`) in both persistent chrome and page body simultaneously (Tile 5).
- Two near-synonymous folder buttons (`Pick Folder` / `Choose Folder`) instead of one primary action with silent fallback (Tiles 3 & 8).
- Fixed pitch-black shell chrome + black popovers wrapping a bright-white canvas alongside white cards (Tile 6).
- View-agnostic chrome: file-level `DISPLAY` checkboxes on World Map (Tile 6) and a map search bar stranded above a static metadata page (Tile 5).
- Centered dimmed modals for inspecting a node's source evidence (Tile 7).
- Loud repetitive per-row archetype pills (`IMPLEMENTATION`) in search dropdowns (Tile 2).
- Swapping a wide sidebar for a stacked multi-row top bar + 11-icon bottom dock (Tiles 4 & 7).
- Proving print/PDF export solely on a 2-card, 1-wire sheet with 95% of files omitted (Tile 9).

### 5. Single sharpest design-level question — Shell
> **How can one surface-adaptive, nearly invisible shell host scanning, searching, filtering, reading evidence, sharing, and printing across *both* sunlit/Paper and dark interiors—without mixed-polarity overlays, duplicated controls, centered modals that bury the focal node, or leaked browser/CLI plumbing?**

---

## Tile-Swap & Ledger-Fix Checklist (before finalizing `Visual-Trajectory.md`)

### `2d-trajectory.jpg`
- **Tile 9 — MUST SWAP OR EXPLICITLY MARK `[PROBE]`:** Unreviewed standalone light-mode prototype harness (`Probes/wave1b-visuals/stills/single-branch-badge.png`) on a 5-card slice with no Explorer chrome; misleads as a finale next to live dark Explorer tiles. Swap to a **live Dec 16 Explorer 2D capture** (e.g., from Wave 3 or `type-badge-menu.png` / live Isolate), or pair with a real Explorer shot and explicitly badge the probe + show `single-one-of-199.png` if keeping scale honest.
- **Tile 7 — SWAP (wrong specimen for caption):** A single static reading-scale still cannot demonstrate `"Pure-GPU Monotonic Zoom"` (and visually duplicates Tile 4's tall-card theme). Replace with a compact 3–4-step horizontal zoom strip from that probe showing overview → mid → reading.
- **Tile 5 — KEEP (honest failure) OR ADD INSET:** Keep only if relabeled honestly as the dense PCB limit; if meant to show `Test-backed` ring + `Documented` edge, add a cropped close-up inset or swap, because neither mark is visible at this resolution.
- **Tile 6 — TIGHTEN OR RELABEL:** Honest depiction of a low-contrast, 85%-empty frame; if the goal is inspecting Option 1 hip-pin routing, crop tighter on the pill band (or explicitly caption the contrast/void flaw).
- **Tile 2 ledger copy fix:** Change `"straight pin-to-gutter wires"` → `"rounded-elbow routed wires"`.

### `shell-trajectory.jpg`
- **Tile 8 — MUST SWAP (redundant):** Visually identical to Tile 3 except a 2-line footnote (wasting 22% of the plate). Swap in the **missing unobstructed Dec 16 sidebar-less live shell** (single-frame crop from `ui-wave2-check.jpg` or `standalone-and-ui-strip.jpg`) **or** the **Dec 16 empty-building blank launch**—the ledger claims `#sidebar` was retired Dec 16, yet the plate never clearly shows it.
- **Tile 6 — MUST SWAP OR RELABEL (wrong caption):** Contains **no bottom dock** (Share popover is top-right). Swap to a capture that actually displays the bottom dock + Share popover, or relabel honestly as `"Share Popover + Dark/Light Shell Seam"`.
- **Tile 7 ledger copy fix:** Change `"Evidence Reader drawer"` → `"centered floating modal"` and note it is a `Probes/panels/` capture whose dim backdrop partially hides the sidebar-less top bar.
- **Tile 9 — CONSIDER UPGRADING/PAIRING:** Replace or pair the trivial 2-card/1-wire sheet with a **non-trivial printed map** (e.g., rendered page 1 of `Print-WorldMap-Estate-Color.pdf` or a denser multi-card Local Map sheet), or explicitly label `"2-card pair; 36/38 files omitted"`.
- **Plate-level structure note:** Packing 4 separate arcs (`Shell`, `Scanner`, `Paper`, `Print`) into 9 tiles leaves none with a true before→after progression (only 7 effective tiles once Tile 8 is dropped). Rebalance to e.g. **4 Shell** (ending on live Dec 16 retired-sidebar shell), **2 Scanner/Empty** (Nov 30 dropzone vs. Dec 16 empty-building lot), **2 Paper/Evidence**, **1 Print** (non-trivial slice).
