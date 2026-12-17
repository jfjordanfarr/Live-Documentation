<!-- Fresh blind Gemini 4 Neon XHigh critic 1c79f877-36bf-44a7-acd8-6259174df0df (2026-12-17T03:00:50Z, 19 lossless PNGs ~6.3 MB, withheld README). -->

Blind visual & UI/UX audit of the 19 PNGs in `/workspaces/Live-Documentation/dist/.tmp-proto-shots/` (strictly from rendered pixels; no docs read, no files edited).

---

### 1. Distinct paradigms or minor reskins?
**Verdict:** One shared layout and shell with **moderately distinct 3D representations**, **minor reskins in World**, and a **single identical 2D overlay**. None of the three changes the underlying spatial layout or node positions.

- **World (`01-initial`, `04-world-scaled`):**
  - All three use the exact same 7-system positions (and 6×4 grid in scaled), identical `CLOUD`/`ON-PREM` regions, identical wire topology, and identical chrome.
  - **A vs. B are near-duplicates:** Same raised beveled slab sloping down to the right, same flat library slab for `contracts`, same 3-ring cylinders for `oracle`/`sqlserver`. The only glyph difference on the service boxes is thin vertical louvers on A vs. an inset double-door entryway on B (plus B's slab is slightly cooler grey-blue and slightly thicker-edged). In `04-world-scaled`, A routes `accounts→vendor`, `search→queue`, and `metrics→help` with orthogonal elbows; B and C use straight diagonals.
  - **C is visually distinct in glyph and board:** Removes the raised white slab (zones sit directly on a faint thin grid), tilts slightly the *opposite* way (up to the right), replaces buildings/libraries/cylinders with translucent oval bubbles filled with glossy shaded spheres (blue and teal-green), and adds a `Dark` / `Paper` toggle in the top-right pill (`Dark Fit Files` vs. `Fit Files` on A/B).
- **3D (`02-3d-estate`, `05-3d-scaled`):** Genuinely different node metaphors on the same board:
  - **A (Diorama):** Stepped translucent rectangular floor slabs with small rounded file tiles (blue/purple/orange-tan, each with a tiny horizontal dash) and faint internal lines. Bottom-left hint flips to `Left orbit 0 · Right / Shift pan 0`.
  - **B (Continuous):** Vertically stacked transparent glass shelves (1 sphere perched on the front-right edge of each shelf) with thin vertical corner struts rising from base/shelf edges. Zoomed in far closer than A/C (severely cropped on right/bottom). Hint stays `Left pan 0 · Right / Shift orbit 0`.
  - **C (Membrane lens):** Translucent oval/circular glass membranes with smaller nested inner circles for subfolders, containing glossy spheres (recolored to blue/purple/orange-tan) where cross-system wires pierce inside to individual spheres. Hint stays `Left pan 0 · Right / Shift orbit 0`.
- **2D (`03-2d-estate`):** **Identical foreground across A, B, and C** — same cards, wires, counts, and floating action pill. Only the dimmed 3D background, top-left title/icon, and C's `Paper` button change.
- **Did `04-world-scaled` and `05-3d-scaled` switch away from the 7-system estate?**
  - **Yes, all 6 shots switched** (`Scaled estate | 24 systems / 120 files / 131 synthetic references`, 6×4 grid `store`…`support`, 12 paired folder groups `Commerce/`…`Support/` in 3D). However, **B's `05-3d-scaled` is heavily zoomed-in and cropped** (only ~12 of 24 systems visible, 4 clipped at the bottom) and rendered on a lighter, washed-out mid-slate grey background with a dark focus box around `Scaled estate`.

---

### 2. World Map (7-system estate & 24-system scaled)

**7-system estate (`01-initial`):**
- **Systems & hierarchy:** All 7 are visible and legible (`portal` 11, `gateway` 5, `contracts` 6, `hub` 4, `payments` 6, `oracle` 1, `sqlserver` 2).
  - *Count mismatch:* The 7 label subtitles sum to **35 files**, while the header says `7 systems / 43 files / 51 selected references` (8 files unaccounted for on-canvas).
  - *A & B* preserve type silhouettes (service box vs. flat `contracts` vs. cylindrical databases). *C* erases those distinctions—every node is a bubble of balls, and `oracle` (1 file) has no outer bubble at all. In C, sphere diameter also shrinks with file count, making `oracle` and `sqlserver`'s spheres ~3× wider than `portal`'s (reads misleadingly as "bigger/more important files"), and its two sphere colors (blue vs. teal-green) have no legend.
- **`gateway` `POST` and `GET` inlets:** Immediately visible and distinguishable **without hovering** in all three (two large rounded white pills with dark-blue borders and `□` icons above `gateway`).
  - *Defects:* Completely **untethered** (no stem/wire linking them to `gateway`; they float over the top edge of the board, relying on proximity alone). Oversized relative to system pills. Fixed width with left-aligned content leaves noticeably awkward empty space to the right of `GET`.
- **`CLOUD` / `ON-PREM` & `IPsec tunnel`:**
  - `CLOUD` (pale blue, holding `portal`/`gateway`), `ON-PREM` (pale peach/tan, holding `hub`/`payments`/`oracle`/`sqlserver`), and neutral space around `contracts` are clear and legible in all three.
  - `IPsec tunnel` (warm pale-yellow pill, dark border, crisp dark text) has high contrast and sits cleanly on the `gateway–hub` border crossing (though the wire itself shows no tunnel styling, and in dark 3D the bright yellow pill is the single loudest element on screen).
- **Raw `net.tcp://` URI soup:** **None** anywhere across all 19 images.
- **Overlaps / clipping / stray artifacts (`01-initial`):**
  - No viewport clipping on desktop.
  - **`hub / 4 files` hides the `2` count badge** on the dashed `contracts→payments` wire beneath it in **all three** (only a thin left arc peeks out in A/B; the bottom semicircle peeks out in C).
  - **`gateway / 5 files` hides or clips the `4` count badge** on the dashed `contracts→gateway` wire (completely hidden in A/C; clipped to a tiny semicircle sliver against the left edge of `gateway` in B).
  - System labels (`gateway`, `payments`) sit directly over vertical/angled wires (hiding the `payments→sqlserver` `Offers`/`Uses` markers in A/B).
  - In **all 18 prototype screenshots**, the bottom-left gesture hint prints **literal `0`s**: `Left pan 0 · Right / Shift orbit 0` (and `Left orbit 0 · Right / Shift pan 0` in A 3D).

**24-system scaled (`04-world-scaled`):**
- **No collision pile among the 24 systems:** Because they sit on a uniform 6×4 grid with file counts dropped, every system icon and label is cleanly separated and readable in A, B, and C.
- **Defects:**
  - **`CLOUD` and `ON-PREM` labels are buried behind `archive` and `help` in all three** — only a stray `C` (left of `archive`) and `ON` (left of `help`) peek out.
  - **Busy edge "beading":** ~40–50 tiny `□`/`○` endpoint markers line the short grid segments.
  - **C looks stamped:** Every single one of the 24 nodes is an identical 5-ball bubble (4 blue + 1 teal-green, same arrangement); `cache` and `archive` no longer stand out as databases as they do in A/B.
  - **Routing:** A's orthogonal stepped elbows (`accounts→vendor`, `search→queue`, `metrics→help`) look cleaner than B/C's straight diagonals, which graze closely beneath/past neighboring label pills.

---

### 3. 3D view (estate & scaled)
- **Containment + cross-group flow at rest (no opaque marble jars, no wire spaghetti):**
  - **Proto A:** Shows both cleanly without wire spaghetti or viewport clipping. Translucent stepped floor plates hint at nested folders, though sub-plates are unlabeled and read close to decorative pedestals. Cross-system wires run cleanly across the board, stopping *underneath* slab bases rather than at specific file tiles. In `05-3d-scaled`, all 12 labeled folder boxes (`Commerce/`…`Support/`) and 24 systems fit cleanly.
  - **Proto B:** Weak hierarchy, **broken framing**. Vertical stacks of flat transparent shelves with spheres perched on the front-right edge don't read cleanly as *nested* containment (they read like tall racks), and in `05-3d-scaled` the 5-shelf stacks repeat identically. Wires stay un-tangled on the floor, and ironically `hub`'s `2` badge is exposed here—but framing fails (details below).
  - **Proto C:** **Best 3D clarity at rest.** Transparent oval membranes with visible nested inner circles (`portal`, `gateway`, `payments`) clearly show containment without hiding contents, and cross-system wires pierce straight through the membranes to terminate at **specific individual spheres**. Both `02-3d-estate` and `05-3d-scaled` fit cleanly without clipping. *Weakness:* `oracle` (1 file) lacks a glass dome and instead sits on a flat, dark-filled oval disc with a pale outline (looks like a stray pawn/puddle).
  - *All three:* No legend explains the 3D file colors (blue, purple, orange-tan) or solid vs. dashed wires. In `05-3d-scaled`, the middle folder groups (`Identity/`, `Content/`, `Reports/`, `Systems/`) visually straddle the `CLOUD`/`ON-PREM` seam.
- **Lumpy blobs, stray debris, leader lines, clipped/overlapping labels:**
  - *Lumpy dark-outlined blobs:* **None.**
  - *Stray debris:* Literal `0`s in the gesture hint pill (all 3); exposed `C` and `ON` slivers of buried `CLOUD`/`ON-PREM` labels in A & C `05-3d-scaled`; untethered floating `POST`/`GET` pills in `02-3d-estate`.
  - *Thin white leader lines mimicking wires:* **Yes in Proto B** — thin vertical white/light-grey struts rise from the corners of base slabs and shelf stacks in the exact same thin stroke weight as internal file wires (e.g., lone vertical antenna on `oracle`'s left corner in `02-3d-estate`). **No** in A or C.
  - *Clipped/overlapping labels:*
    - **A:** `hub` and `gateway` still bury edge-count badges (`02`); `CLOUD`/`ON-PREM` buried behind `archive`/`help` (`05`).
    - **B (`02-3d-estate`):** `payments` is almost entirely cropped off the right edge (label gone); `sqlserver` is half-cropped right and its label reads `sqlserve` clipped at the bottom-right under `Offers / Uses`; `contracts`'s bottom-right corner tucks under `World | 3D | 2D`; `oracle` kisses the bottom viewport edge; the `4` badge on `contracts→gateway` is half-covered by a blue sphere in `contracts`.
    - **B (`05-3d-scaled`):** Severely cropped — `journal, tax, vendor, orders, queue, worker, help, support` (off right) and `cache, archive, config, events` (off bottom) are completely missing; `fraud, audit, reports, metrics` labels are cut off along the bottom edge. Additionally, **every visible system label (`store`…`search`) overlaps the top-left corner of the shelf stack below it.**
    - **C:** `hub` still covers most of the `2` badge (`02`); `CLOUD`/`ON-PREM` buried behind `archive`/`help` (`05`).
- **Shell polarity harmony:**
  - **Good across World and dark 3D/2D.** World pairs a white canvas with soft translucent white pills and a single deep-navy active `World` tab (not a brutal black bar). 3D/2D switch smoothly to dark-navy translucent pills with subtle light-slate borders and a bright white active tab.
  - *Exception:* **B `05-3d-scaled`** has a flat, washed-out mid-slate grey canvas (looks mid-transition or poorly contrasted) with a darker navy rectangle behind the `Scaled estate` dropdown.

---

### 4. 2D view (`03-2d-estate`)
- **Shared component** (identical foreground in A, B, and C).
- **Front card legibility:** `Gateway/Controllers/PaymentsController.cs` (selected, cyan border, `Post` highlighted, monospace signature + plain-English description) and `Portal/Services/GatewayClient.cs` are crisp, sharp, and readable, as is the `gateway / Post  Inspect  Pin` bar and `5 direct references · 38 files outside` pill.
- **Defect 1 — Collapsed overlapping left card deck:** At least 3–4 connected cards on the left are stacked directly on top of one another with only ~12–16 px vertical offset. Only `Contracts/PaymentRequest.cs` is readable; two blank dark top strips peek out above it, and a taller hidden card protrudes below showing only an orphaned `○ Internals □` row. The hidden cards' filenames and symbols are unreadable.
- **Defect 2 — Wires bypass symbol ports:** Every row draws `○` (`Uses`, left) and `□` (`Offers`, right) ports, **yet all cyan wires ignore them** and attach to the **outer top-left / top-right corners of the card rectangles** (3 curves fanning out of `PaymentsController.cs`'s top-left corner into the 3 stacked card headers; 1 straight line to `GatewayClient.cs`'s top-left corner). You cannot tell which symbol wires to which.
- **Defect 3 — Spatial flip vs. World/3D:** In World/3D, `portal` is to the **left** of `gateway`. In 2D, `Portal/Services/GatewayClient.cs` jumps to the **right** of `PaymentsController.cs` (while `Contracts/PaymentRequest.cs` sits on the left), reversing left-to-right call flow against the dimmed 3D map directly behind it.
- **Background & minor polish:** Cards sit slightly low (leaving ~45% empty dark space on top). The dimmed 3D background provides continuity, but the dimmed `POST` pill turns into an opaque muddy-grey block with barely legible dark text, dimmed 3D labels (`contracts`, `sqlserver`, `hub`, `IPsec tunnel`) poke behind card borders, and in C `gateway`'s bright-ish white wire triangle stays distracting right behind the 3 cyan wire stubs. The bottom-left hint still reads `Left pan 0 · Right / Shift orbit 0` in 2D.

---

### 5. Controls & Mobile (`06-mobile`, `390×844`) and `00-index.png`
- **`00-index.png`:** Clean, calm, generous whitespace, crisp typography, well-aligned card dividers (even though Diorama wraps to 3 lines vs. 2 for the others), no clipping or `0` bugs. Minor nit: the three card diagrams promise slightly more divergence than the actual World/2D screens deliver, and `↗` normally implies an external link.
- **Bottom `World | 3D | 2D` bar:**
  - Rock-steady position across desktop World/3D/2D (and centered at the bottom on mobile without overlapping other bars).
  - **Mobile bug (all 3):** The active dark `World` pill is too tight/off-center on the right — the **`d` in `World` touches/clips against the right edge of its own dark pill** (`3D` and `2D` have normal padding).
- **Top bar on mobile (all 3):**
  - Left pill collapses to `Payments estate ▾`, but the **`▾` chevron overlaps the final `e` of `estate`**.
  - Right pill (`Fit Files` on A/B; `Dark Fit Files` on C) fits cleanly on one line with no overlap or wrap.
- **Canvas & overlays on mobile (all 3):**
  - **Severe horizontal clipping:** The right ~35–40% of the estate is cropped off-screen. `payments` and `sqlserver` icons are completely off-screen in all three (`sqlserver` label clips to `s` in A, `sq` in B, and disappears completely in C).
  - **`IPsec tunnel` overlaps system labels:** The yellow pill sits directly over the right side of `gateway` in all three (blocking `a`/`y`), touches `hub` in A/B, and chops across the top of `h` in `hub` in C.
  - **`□POST` icon collision:** On mobile, the square icon touches `P` with zero gap (`□POST`), while `□ GET` keeps a gap and extra right padding.
  - **Dropped cues & stranded desktop hint:** `Offers / Uses` legend, `CLOUD`/`ON-PREM` labels, and edge-count badges disappear on mobile (dropping file-count subtitles is good, dropping the legend/zone names is a loss). Meanwhile, the desktop mouse hint `Left pan 0 · Right / Shift orbit 0` remains visible, stranded in empty whitespace with huge blank vertical margins above (~35%) and below (~30%) the clipped diagram.

---

### 6. Cold ranking & Top 3 defects

| Criterion | 1st | 2nd | 3rd | Why |
| :--- | :--- | :--- | :--- | :--- |
| **(a) Initial visual craft & legibility** (`01-initial`) | **A (Diorama)** | **B (Continuous)** | **C (Membrane lens)** | A & B are close and preserve building/library/database silhouettes; A edges B with cleaner louvers (vs. fiddly miniature doors), a crisper white slab, and no half-clipped badge sliver beside `gateway`. C drops type silhouettes, scales sphere sizes inversely with file count, leaves `oracle` un-bubbled, and lacks a color legend. |
| **(b) 3D hierarchy + wiring readability** (`02`/`05`) | **C (Membrane lens)** | **A (Diorama)** | **B (Continuous)** | C clearly shows nested subfolder circles and terminates cross-system wires on *individual spheres*, with clean framing. A frames cleanly and stays tidy, but stepped plates are weaker as nesting and wires stop under slab bases. B fails on viewport clipping (`payments`/`sqlserver` in estate; ~half the nodes in scaled), label-on-shelf overlap, vertical antenna lines, and washed-out grey backdrop in scaled. |
| **(c) 24-system scaling** (`04`/`05`) | **A (Diorama)** | **C (Membrane lens)** | **B (Continuous)** | A fits cleanly in both World and 3D, keeps `cache`/`archive` database cylinders, and uses tidier orthogonal elbows. C also fits cleanly in both views, but its 24 World bubbles look like identical copy-pasted 5-ball stamps and diagonals are slightly noisier. B's 3D scaled view is severely over-zoomed/cropped and unreadable as an overview. |

**Top 3 defects to fix before showing the owner:**
1. **Broken shared 2D view (`03-2d-estate`, all 3):** Left-hand neighbor cards collapse into an unreadable stacked deck behind `Contracts/PaymentRequest.cs` (leaving an orphaned `Internals` row peeking below), and cyan wires bypass all symbol `○`/`□` ports to hook onto outer card corners.
2. **Severe viewport clipping & framing failures (mobile `06` on all 3; 3D on Proto B):** Mobile cuts off `payments` and `sqlserver` (~35–40% of the estate), drops `IPsec tunnel` directly onto `gateway`/`hub`, clips `d` inside the active `World` pill, overlaps `Payments estate` with `▾`, and touches `□` to `P` in `POST`. On desktop, Proto B's 3D crops `payments`/`sqlserver` (estate) and ~half of the 24-system grid (scaled), with labels colliding into the shelves below.
3. **Leaked literal `0`s & systematic label/badge collisions (all 3):** `Left pan 0 · Right / Shift orbit 0` (and `Left orbit 0 · Right / Shift pan 0`) prints raw `0` placeholders on every single prototype screenshot (18/18, including mobile). `archive` and `help` bury `CLOUD`/`ON-PREM` down to `C`/`ON` in 24-system views, and `hub`/`gateway` bury or clip the `2` and `4` edge-count badges in 7-system views.

*(Bonus strategic note: as rendered, A/B/C are not yet three distinct paradigms in World or 2D—A and B's World differ mainly by louvers vs. doors, and 2D is identical across all three.)*
