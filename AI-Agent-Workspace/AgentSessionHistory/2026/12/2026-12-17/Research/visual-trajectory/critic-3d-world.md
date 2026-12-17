<!-- Disposable fresh Gemini 4 Neon XHigh research subagent 2b9e2a56-b3bf-47d4-8b1c-e4f0ae6da771 (2026-12-17T02:25:11Z, ~1.54 MiB inline media, zero Codex quota). -->

# Cold Visual Critique — `3d-trajectory.jpg` & `world-trajectory.jpg`

*Inspected both 3×3 plates (`~1.54 MiB` total) before opening `draft-ledger.md` (lines 1–48 only).*

---

## Plate 1 — 3D Local Map (`3d-trajectory.jpg`)

### 1. Tile-by-Tile Visual Check (1–9)
1. **2026-09-28 (`07-force-graph.png`):** Pitch-navy void with faint pinprick dots and nearly invisible threads; zero labels, zero hierarchy, indistinguishable from a default 3D force-graph demo.
2. **2026-10-22 (`defaults-first-picture.png`):** Zoomed-in cyan/blue spiderweb filling the canvas; slightly varied sphere sizes, zero labels, pure unreadable cobweb hairball.
3. **2026-11-06 (`repo-skin.png`):** First faint translucent rings/shells appear, **but** it is a focused view (`forceGraphView.ts`), clipped off the top edge, with a chaotic white/blue/amber straight-wire starburst cutting straight through the dark-pill labels.
4. **2026-11-25 (`02-3d-popped-hub-liveDocumentationConfig.png`):** Matte charcoal backdrop and clean straight neutral wires make the focused 1-hop hub (`liveDocumentationConfig.ts`) tidy only because ~90% of the repo is culled—leaving ~75% dead black space and dim, barely legible gray-on-black neighbor labels (`oracle · 9`, `explorer/src · 28`).
5. **2026-11-27 (`client-directory-0-hops.png`):** Focused `client · 276` becomes a lumpy translucent amoeba stuffed with glossy blue/green marbles; strong containment figure-ground, but zero internal hierarchy/naming, barely visible connections to satellites, and terrible low-contrast gray-on-black labels on every satellite (`e2e · 79`, `layout-lab · 18`, `engine/src · 18`, etc.).
6. **2026-12-06 (`repo-all6-recommended-4096-graphite.png`):** Back at `Scan root`, the whole repo stacks vertically like a gray soap-bubble snowman (`tests · 1,063`, `packages · 596`, `AI-Agent-Workspace · 223`), wasting ~75% of the widescreen frame in flat black, showing **almost zero visible inter-cluster wires**, and ballooning the left legend to ~12 rows—reads like cell biology, not a software dependency map.
7. **2026-12-07 (`after-04-repo-flow-graphite.jpg`):** Exploded Dippin' Dots ballpit of harshly lit, over-saturated confetti marbles (blue, cyan, lime, magenta, violet, white) bridged by chalky-white wire fuzz with no readable direction; the `Terrarium` chamber is invisible against flat black, and single-file cluster labels (`coreTypes.ts · 501`, `index.ts · 93`) look like a bug.
8. **2026-12-14 (`slice2b2-scanroot-flow-dark.png`):** **Visual regression into lumpy cellophane-wrapped blobs:** SDF membranes look like glossy blue soap-foam inside harsh dark-rimmed sausage skins, tiny stray boxy/capsule-like amber and blue specks drift near the top like debris/artifacts, and thin white label leader lines (`index.ts · 84`, `dbo.Parcels.sql · 31`, `estate/expected/compiler-edges.json · 45`, `rosetta-manifest.json · 75`) are visually indistinguishable from the tangled white dependency wires across the bottom.
9. **2026-12-16 (`picker-press-list.png`):** **Wrong specimen scope (extreme close-up):** One frosted-white, overexposed lightbulb-shaped shell (`history`) packed with ~15–20 nicely shaded matte/satin spheres over a warm dark perspective floor grid, overlaid by a floating dark HTML dropdown (`1 explorer/src · 26` / `2 history · 32`); best *material craft* on the plate, yet zero wires, zero file names, and completely hides what the repo-scale 3D map looks like.

### 2. Real Progress vs. Oscillation / Stagnation
- **Genuine leaps:**
  - *Containment silhouette (T2 → T5/T6):* Wrapping raw starfields into translucent shells solved "where are the groups?" immediately.
  - *Background & material maturity (T1–T3 navy / T7 harsh plastic → T9):* Dropping the neon navy backdrop and harsh specular plastic dots for matte/satin spheres, warm-cool palette balance, and a grounded subtle floor grid is the only tile that looks art-directed rather than programmer-shaded.
- **Oscillation (trading one mess for another):**
  - *Visibility vs. connectivity:* **T4/T5/T6** achieve calm purely by hiding or near-erasing wires/neighbors (you see marbles in jars, not how code talks). **T7/T8** bring density and wires back, instantly collapsing into chalky white spaghetti. Across 2.5 months, 3D *never once* shows readable hierarchy **and** readable wiring in the same frame.
  - *Shell geometry:* T3 spherical wire-rings → T5/T6 smooth translucent soap bubbles → T8 lumpy, dark-outlined "electron-density" blobs (a regression in geometric discipline and elegance) → T9 smooth frosted glass bulb.
- **Stagnation:** The pinned dark left sidebar (~17–22% of frame width) never yields an inch of canvas across all 9 tiles, and the legend grows monotonically while the 3D scene still requires guessing what anything means.

### 3. What the Model Missed (Pixels vs. Ledger/Owner)
- **Representative-filename cluster naming is actively broken/misleading (T7–T8):** Labeling 45–501 files as `index.ts · 93`, `index.ts · 84`, `coreTypes.ts · 501`, `dbo.Parcels.sql · 31`, or `estate/expected/compiler-edges.json · 45` destroys meaning (and violates "the map does not lie"—neither a barrel file nor a test fixture names a subsystem). The owner's reaction in T8 only noticed the *"odd"* electron clouds, not that the labels themselves are nonsensical.
- **Leader lines collide with and mimic dependency wires (T5, T7, T8):** Both are thin pale straight strokes crossing dark blobs, so the eye cannot separate UI callout lines from actual code edges.
- **Ledger-vs-pixel contradictions (text-only captioning drift):**
  - *T6:* Paired with the owner's praise for **Leiden Scan-root Flow** (*"an absolute joy"*), even though T6 is **directory-based** veiling (`tests`/`packages`/`AI-Agent-Workspace`), not Leiden Flow.
  - *T7:* Notes *"resting wires later turned off"*, yet **T8 (a week later) still has a dense web of resting white wires** across the lower half. Also pairs the *"big WASM modules"* praise with a frame where no WASM module is labeled or discernible inside the confetti.
  - *T9:* Pairs a floating HTML picker dropdown screenshot with the owner's **hover direct-sunlight** quote—which is not shown in T9 at all.
- **Widescreen composition & grounding:** Macro views either collapse into a vertical snowman with 75% dead sidebars (T6) or float aimlessly in a black void (T1–T7); T8 adds a faint diagonal line plus a muddy brownish smear underneath rather than a crisp ground plane.
- **Low-contrast dim labels & overbright rims:** Secondary labels repeatedly drop below readable contrast (T4, T5), while T9's white frosted shell rim blows out into a bright milky halo that steals focus from the spheres inside.

### 4. Already-Tried Dead Ends NOT to Repeat
- **Bare 3D force-directed starfields / all-wire resting hairballs (T1, T2, T7):** Tuning forces or wire straightness does not make 500+ concurrent 3D edges readable.
- **Lumpy SDF "electron-density" blobs with dark cellophane outlines (T8):** Look organic/arbitrary (like kidney stones or soap foam in plastic wrap) rather than architectural, and spawn stray floating micro-debris fragments around the perimeter.
- **Harsh-specular neon "Dippin' Dots" marbles for every file (T7):** Packing hundreds of glossy multicolored spheres inside a shell yields pure visual confetti with zero internal structure or scannability.
- **Naming Leiden/flow clusters after one dominant or arbitrary filename (T7, T8):** `index.ts · 84` and `rosetta-manifest.json · 75` fail instantly for both humans and non-technical readers.
- **Thin white straight leader lines floating over dark-pill callouts across a wireframe graph (T8):** Indistinguishable from dependency edges.
- **Hiding complexity via 0-hop/dimmed-void "bags of marbles" with zero wiring (T5, T6):** Makes screenshots look tidy by abandoning the core purpose ("how files talk to files").

### 5. Single Sharpest Design-Level Question
> **In a 3D map of 1,000+ files, what spatial/visual encoding shows *both* nested containment and cross-group data flow at rest—without turning clusters into sealed jars of unreadable marbles or drowning the frame in white wire spaghetti?**

---

## Plate 2 — World Map (`world-trajectory.jpg`)

### 1. Tile-by-Tile Visual Check (1–9) — World
1. **2026-09-28 (`board-01-at-rest.png`):** Clean, airy, charming white isometric board with varied 2D spatial layout (7 pieces across 2 faint pastel pads), no sidebar, and gentle teal wires—but severely low-contrast white-on-white cubes, illegible yellow `IPSec tunnel · declared` text, raw text toolbar buttons, and a bulky bottom-left prose box.
2. **2026-09-29 (`world-map-estate-01-at-rest.png`):** Shoved beside a **jarring pitch-black left sidebar** (~22% width) that clashes violently with the blinding white board; pieces are squeezed into a tiny rigid diagonal queue (`portal → oracle`) surrounded by massive empty space, with soft blurred pastel "built-on" ribbons underneath and illegible yellow tunnel text over the wire.
3. **2026-10-10 (`repository-board-at-rest.png`):** **The only non-toy dataset (15 pieces), and the layout immediately collapses:** dense diagonal clump of identical pale white cubes/tiles, severe label collisions (`generator`/`explorer`/`engine`, `live-docs`/`action`/`GITHUB`, `scripts`/`tests`/`programs`), tangled faint cyan wires, and poor figure-ground on the white slab.
4. **2026-11-12 (`04-estate-first-load.png`):** Six weeks after T2, the board itself looks **nearly identical** to T2—same tiny chalk-white diagonal queue, same flat pale fog, same illegible yellow `IPSec tunnel · declared` (just nudged below the line), same stark black sidebar; only the top icon toolbar and local label separation improved.
5. **2026-12-06 (`03-estate-light-flow.png`):** **Virtually indistinguishable from T4** (and 10-week-old T2)—only tiny nudges to `CLOUD`, `portal`, and `IPSec tunnel · declared` (bounced *back* above the wire) plus one blue-highlighted toolbar icon; neither `Structure` mode nor dark moon nor animated flow is visible.
6. **2026-12-12 (`1280-start.jpg`):** Collapsing the sidebar finally gives breathing room, **but** a giant opaque black modal card (`Payments — A walkthrough of the source files`) sits straight over the dimmed board, **occluding `contracts`, `hub`, `ON-PREM`, and `sqlserver`**—plus a cluttered ~11-item top-right toolbar.
7. **2026-12-13 (`world.jpg`):** **Single real visual leap on the plate:** sidebar gone, minimal floating bottom switcher (`2D Symbols | 3D Files | World Systems`), zoomed-in framing, dark slate backdrop framing the crisp tilted board, and rich **matte slate-blue/steel blocks** with real shading, shadows, and bright cyan selection on `gateway`—marred only by `hub`'s label intersecting the faint amber-brown wire/shadow between `contracts` and `hub`, and overly faint inter-system wires. *(Note: shows **no** "Frost" interior glimpse—only the upgraded board.)*
8. **2026-12-15 (`02-world-map-multihop-trail.jpg`):** **Harsh regression** right back to T2/T4/T5's tiny washed-out chalk-white cubes and pitch-black left sidebar; turning on `Show Connections` splatters long raw URIs (`net.tcp://payments-staging.onprem.example:8732/PaymentService`, `net.tcp://hub.onprem.example:8731/PaymentHub`) across cubes, wires, and labels, fades `sqlserver`/`oracle` into ghosts, and drops a dense white text card (`hub · Clear 3 pins`) over the bottom-left.
9. **2026-12-16 (`Get-through-the-wall.jpg`):** **Wrong format & scope:** A square `2×4` (8-frame) transition prototype (`Crossing.html`) pillarboxed inside one tile so each frame is postage-stamp tiny; frames 2–6 hint at a vastly more cohesive warm-lit architectural doorway → dark interior art direction, **but frames 7–8 (bottom row) are virtually blank/featureless dark-gray fog** at this resolution, and nothing here shows the shipped World Map.

### 2. Real Progress vs. Oscillation / Stagnation — World
- **Severe visual stagnation in the shipped product (T1 → T2 → T4 → T5 → T8):** Strip away the top toolbar icons and raw URI overlay, and the live World Map board on **Dec 15 looks functionally identical to Sept 29**—same washed-out white-on-white isometric Lego blocks, same tiny diagonal queue, same vast empty diamond, same illegible yellow `IPSec tunnel · declared`, same brutal black-sidebar / white-canvas split.
- **The lone leap never replaced the default (T7 → T8 regression):** T7 (Dec 13) dramatically upgraded figure-ground, zoom, material shading, framing, and chrome restraint—yet 48 hours later T8 regressed completely back to the timid Sept 29 visual shell while piling raw-URI label soup on top of it.
- **Toy-dataset retreat (T3 → T4–T8):** The sole time a realistic 15-piece multi-region board was shown (T3, Oct 10), it choked on collisions and wire clutter. Every subsequent tile retreats to the 7-piece `Payments estate` linear chain, masking whether the layout actually scales.

### 3. What the Model Missed (Pixels vs. Ledger/Owner) — World
- **The yellow `IPSec tunnel · declared` label has been unreadable for 79 straight days (T1, T2, T4, T5, T8):** It gets moved down in T4 and back up in T5, yet stays low-contrast yellow/amber on bright white/cream—never actually fixed.
- **Chronic dark-chrome / bright-board clash (T2, T3, T4, T5, T8):** Slamming a pitch-black sidebar or opaque black modal (T6) onto a blinding white/pale-gray board creates harsh visual friction and undermines "light-outside / dark-inside" coherence. T7 solved this effortlessly by putting the crisp tilted board on a quiet dark slate ground with tiny floating pills.
- **Raw URI dumping breaks visual legibility (T8):** Printing full 60-character `net.tcp://...` endpoints straight over a compact isometric diagram (and repeating them in a white popup card) replaces a visual map with colliding monospace-like clutter—and clashes directly with keeping the map readable at a glance.
- **Ledger-vs-pixel contradictions:**
  - *T2:* Describes *"four dotted built-on dependency lines"*; visually they read as soft blurred pastel ribbons beneath the pieces rather than distinct dotted dependency lines.
  - *T5:* Titled *"Light Flow + Structure Modes"* and paired with the owner's *wish* for sunlight/moonlight on doors—neither mode comparison nor door lighting is visible; it's just a static T4 lookalike.
  - *T7:* Titled *"Frost Study"* and paired with Frost praise, yet `world.jpg` depicts **zero** Frost interior (the Frost effect lives in companion `frost.jpg`).
  - *T8:* Paired with *"D, Hybrid, appeared the best candidate..."* (which was about interaction/mode selection, not visual craft), masking a blatant visual regression relative to T7.
  - *T9:* Paired with *"the ergonomics are so extra crazy good"* (live World Map), despite showing a static, miniaturized 8-frame transition study whose last two frames look blank.
- **Wasted canvas & rigid linear packing:** On every `Payments estate` shot except T7, the 7 pieces occupy a tiny diagonal strip (<15–20% of the viewport), surrounded by blank white polygon and dead gray fog.

### 4. Already-Tried Dead Ends NOT to Repeat — World
- **Pale white/off-white cubes on a bright white board inside a flat pale-gray void (T1–T6, T8):** Zero figure-ground punch; looks washed-out, wireframe-thin, and half-finished compared to T7's shaded slate-blue blocks on a framed dark ground.
- **Low-contrast yellow/amber floating text directly on white/cream board surfaces (T1–T2, T4–T5, T8):** Unreadable at normal viewing distances regardless of placement tweaks.
- **Permanent pitch-black 22% left sidebar + ~11-icon toolbar welded onto a light isometric canvas (T2–T5, T8):** Competes with the board for attention and shrinks the usable map; T7's floating pill chrome is strictly cleaner.
- **Opaque dark modal cards parked directly on top of the active graph (T6):** Hides the exact nodes the guided journey is explaining.
- **Printing full raw endpoint URIs inline across the 3D/isometric canvas (T8):** Guarantees text collisions the moment two adjacent services connect.
- **Validating World Map layouts solely on the 7-piece diagonal `Payments estate` (T1–T2, T4–T8):** Hides scaling failures that already broke at 15 pieces in T3.
- **Static flat isometric tile piles with identical undifferentiated white silhouettes (T3):** At 15+ nodes, all hierarchy vanishes into a gray jumble.

### 5. Single Sharpest Design-Level Question — World
> **How does the World Map keep the tactile, high-contrast "wargame maquette" clarity of Tile 7's shaded blocks when a real estate has 15–40 branching systems, live multi-hop connections, and endpoint details—without collapsing into Tile 3's collision pile or Tile 8's raw-URI soup?**

---

## Cross-Plate Pattern & Plate-Audit Swap List (Before Finalizing `Visual-Trajectory.md`)

**Shared blind spot:** Both plates kept the **~20% permanent dark sidebar** frozen across months while celebrating probes (World T7, World T9, 3D T9) that still haven't delivered a unified, cohesive *macro* product view.

### Recommended Tile Swaps / Fixes

| Plate | Tile | Problem | Recommended Action |
| :---: | :---: | :--- | :--- |
| **3D** | **T3** | Focused view, **top of cluster clipped off**, not comparable to root tiles. | Note explicitly as *focused 2-hop* (or replace with an unclipped Nov 6/7 root/deep-shell capture). |
| **3D** | **T6** | Ledger quote praises *Leiden Scan-root Flow*, but pixels show *directory veiling*. | Fix the quote/caption to match directory veiling (don't reuse Leiden praise here). |
| **3D** | **T7** | Caption claims *"resting wires later turned off"* (contradicted by T8) and cites unseen WASM modules. | Reconcile resting-wire claim with T8; swap only if a cleaner WASM-visible or post-wire-off Flow shot exists. |
| **3D** | **T9** | **Wrong specimen scope:** extreme close-up of 1 shell + HTML picker dropdown; hides Dec 16 macro 3D state and mismatches the paired hover-sunlight quote. | Swap to **`turn16-shell-hover-sunlight.jpg`** or **`Window-light.jpg`** (or a Dec 16 `Scan root` still) — or if keeping T9 strictly to showcase the HTML picker, move the quote and explicitly tag it *"interaction detail, not overview"*. |
| **World** | **T4 or T5** | **Visually redundant:** T5 is almost pixel-identical to T4 (and T2); neither `Structure` mode, dark moon, nor door lighting is visible. | **Drop T5** (or replace with a split/dark-moon or `Structure`-mode still, or a real **15+ node** late-Nov/Dec board if one exists) and remove the unrelated door-lighting quote. |
| **World** | **T7** | Caption calls it *"Frost Study"*, yet shows no Frost interior. | Keep this image (it's the strongest board shot on the plate!), **relabel it accurately** as *"Shaded Board + Minimal Chrome Study"* (and add an inset or note pointing to `frost.jpg` for the actual Frost glass). |
| **World** | **T9** | **Unreadable sub-grid & wrong scope:** square 8-frame `Crossing.html` prototype pillarboxed into 1/9 tile; bottom 2 frames are virtually blank dark gray; mismatches live-World-Map ergonomics quote. | Replace with a **single full-bleed Dec 16 shipped World Map capture** (e.g., an `L0–L3` board frame from `world-lod-strip.jpg`, or the single best doorway frame—e.g., frame 2 or 4—if showing the crossing), and move the 8-frame strip below the plate alongside the other companion strips. |
