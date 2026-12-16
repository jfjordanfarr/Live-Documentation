# Wave 2B-2 Live Explorer Visual Audit, Recheck & Blind Probe Gallery

*Audited on December 16, 2026 by GPT-6.3 Astra XHigh (`03-astra-visual`) on production Explorer bundles in Chromium `149.0.7827.55` (Playwright `1.61.1`, Node `26.13.1`, through `scripts/browser-lane.mjs`), paired with **14 completely isolated zero-context blind visual probe packets** (39 neutral PNGs initially + 7 shuffled recheck PNGs run in clean `/tmp` directories with zero workspace rules or keys). Astra held sign-off **twice**, drove two targeted visual-polish rounds, and issued formal **SIGN-OFF** after every hold cleared and all **14 / 14** blind probe packets passed. Related: [Grand Unification retrospective](../../Research/grand-unification/README.md) · [Wave 1B visual study](../wave1b-visuals/README.md) · [session record](../../2026-12-16.1.record.md).*

## Sign-Off Summary & Residual Notes

- **Final verdict: SIGN-OFF (after 2 real holds cleared).**
  - *Initial audit hold:* caught 5 concrete production defects — Arrival misreporting a valid destination as absent when its start pin was missing; phone/short-height/mirrored Compare losing the controller offscreen & blocking the 3-hold case on a box-corner check; phone/long-crossing 199-wire answer panel covering `501/501` and `254/501` sampled wire points; Share leaving keyboard focus behind the dialog / Print overhanging 20 px at 320 px / short-height blank scanner clipping; and facing Letter/A4 PDF text shifting horizontally (`+10.37 / +10.92 pt` titles, `−18.08 / −19.04 pt` routes) plus short-crossing repeat-strip seam marking.
  - *First recheck hold:* verified all 5 defect families fixed (`0.00 pt` PDF text shift, `0/501` wire coverage, `12/12` Compare framing clearances), **and caught two more live defects** — a Share-popover rollback race copying a failed 4-pin Compare state after rollback, and a dark RGB `(18,18,18)` 6 pt strip at the bottom of page 2 when printing with `printBackground: true`.
  - *Final micro-recheck (SIGN-OFF):* cleared both remaining holds — `4/4` Share rollback clipboard copies matched the committed 3-pin Post request, bottom 12 pt of page 2 measured `0` dark pixels at 144 dpi on Letter (`1,584 × 24`) and A4 (`1,686 × 24`) with `printBackground: true` and zero page margins, and Arrival split actionable vs. indistinguishable counts cleanly.
- **Honest limits & small residuals kept visible:**
  - *Residual copy detail:* expanded Arrival details still read `"Choose a match"` with count `1` above a sole indistinguishable item when no button is available (`"Matches"` works for both states).
  - *Out of scope / unverified on hardware:* no physical printer or physical phone handset tested; full-motion 1280 repository 3D Flow did not reach its settled predicate in 60 s under SwiftShader (reduced-motion 960×640 verified clearing & recovery); hosted GitHub Pages starter cards were outside this local HTTP run; `199` wire bundles and synthetic overload/indistinguishable-edge fixtures used saved JSON fed into the production renderer.

---

## 1. Before / After Quantitative Verification

| Check | Initial Production Audit | After Recheck & Micro-Recheck (Sign-Off) |
| --- | --- | --- |
| Missing start at `390 px` | Details & Share counted `3` missing (misreporting valid `Globals.cs#PaymentsEnabled`) | `2` missing; `PaymentsEnabled` listed under `"Path not opened"` (*"Destination exists here, but its starting item is not in this scan."*), Share says `"2 names missing here"` |
| Synthetic duplicate `returns` | Two identical dead buttons | Separate `"1 needs a choice"` vs. `"1 could not be distinguished"`, noninteractive `"2 indistinguishable matches in this scan."`, picking `Get(int)` clears actionable count |
| 3-hold Compare (`Post`, `Get`, `PaymentsEnabled`) | `Default.aspx.cs` bounding box corner blocked mount | Mounted cleanly (`114.52 px` & `105.11 px` curve clearance across `501` samples); forced mount failure restores ordered 3 holds, destination, and history length |
| Share rollback race (copy while Compare pending & after rollback) | Copied stale failed 4-pin `Get` comparison on both link & view code | **`4 / 4` clipboard copies** (pending + post-rollback, both link & view code) match committed 3-pin `Post` request; rollback closes Share |
| `Post ↔ Get` stepped transition (`0 / 70 / 140 ms`) | New verdict appeared over fading outgoing line | Outgoing verdict+line at `0 ms`, midpoint clear (`0` simultaneous lines) at `70 ms`, incoming verdict+line at `140 ms`; **`0 CSS px` drift** across `43` live frames |
| `137 / 199` wire answer coverage | Phone covered **`501/501`** points; long crossing covered **`254/501`** | **`0/501`** covered on both (including both ends), `198` remaining |
| Compare framing across 6 viewports × normal/Mirror | `0 px` of source rows visible at `390` / `320`; Mirror pushed source to `−320.3 px` | **`12 / 12` settled frames** keep controller, both rows, and `Globals` above dock & outside panel (`8.0–210.1 px` min gap; `204/204` Globals buttons hit-tested cleanly) |
| Shell, focus & short heights | Share hid keyboard focus (`320–1280`); Print overhung `20 px` at `320`; only `14.8 / 36.8 px` map at `844×390` / `640×400`; blank scanner clipped `-23.25 / -18.25 px` | `8/8` Share keyboard exits unobscured; Print fits `310 / 295 px` inside `320`; `137.41 / 147.41 px` map before dock; blank scanner heading `+12 px` |
| Facing Letter & A4 PDF registration | Title shifted `+10.371 / +10.922 pt`; route lines shifted `−18.082 / −19.043 pt` | **`0.00 pt` horizontal & vertical shift** across all `18` corresponding card words on both Letter and A4 |
| Crossing coordinates & repeat-strip seam | Column cut to `"Colu…"`; short crossing missed `R137` seam mark | Full row/column coordinates on all `8` crossing pages; `"R137 → 2"` / `"1 ← R137"` on both short & long crossings |
| Last-page print background ink | Dark RGB `(18,18,18)` 6 pt band on page 2 with `printBackground: true` | **`0` dark pixels** in bottom `12 pt` at `144 dpi` on Letter (`1,584 × 24`) and A4 (`1,686 × 24`); zero page margins & zero local paths preserved |

### Contrast Audit Across All 7 Palettes (`61` text/placeholder + `32` focus samples each)

| Palette | Minimum text contrast | Authored focus | Native focus (raster peak) |
| --- | ---: | ---: | ---: |
| Graphite vivid | `5.43` | `9.93` | `15.67` |
| Moonlit ink | `5.67` | `12.87` | `16.29` |
| Slate structure | `6.33` | `9.95` | `12.75` |
| Legacy | `5.37` | `5.37` | `15.67` |
| Aurora night | `6.03` | `12.39` | `16.07` |
| Rosewood jade | `5.83` | `12.75` | `15.69` |
| Paper | `4.87` | `12.81` | `12.98` |

---

## 2. Zero-Context Blind Visual Probe Verdict (`14 / 14` Final Pass)

Ten packets passed cold on the initial run; the 4 packets that caught defects (`02`, `04`, `08`, `09`) were re-run blind on freshly shuffled neutral PNGs after the fixes and passed **`4 / 4`**.

| Packet | Specimen | Initial Blind Verdict | Recheck Blind Verdict |
| --- | --- | --- | --- |
| **01** | Desktop Compare (`Post` vs. `Get`) | **PASS** — 1 controller + 1 client; `Post uses PaymentsEnabled`; `Get` stops on header (`Recorded on Post`) | — |
| **02** | Phone Compare (`390×844` & `320×800`) | **FAIL** — line exited offscreen right (confirmed Defect #2) | **PASS** — traced line from `PaymentsEnabled` square to `PaymentsController.cs` header dot; read `"FROM Get · File path only · Recorded on Post"` cleanly |
| **03** | A4 Production PDFs (Facing + 199 crossing) | **PASS** — separated sets cold, rejoined `R137`/`R1`/`R6`, read `□`/`○` & `198 remaining` | — |
| **04** | Short-crossing repeat-strip Letter PDF | **PARTIAL / FAIL** — `R137` lacked seam markers (confirmed Defect #5) | **PASS** — ordered sheets cold, reconnected `R137 → 2` / `1 ← R137`, read `□ Offers` / `○ Uses`, `137 / 199`, `198 remaining`, `5 files` |
| **05** | Desktop Arrival Bar (`Different scan`, missing file, skipped setting) | **PASS** — separated established path from missing file & skipped setting | — |
| **06** | 2D Doorway Badge → World Map → Back | **PASS** — traced `GET api/payments/{paymentId}` to Gateway door & `1` caller (`portal`) | — |
| **07** | Share Popover (4 toggle combinations + Read-Only HTML) | **PASS** — deduced both orthogonal toggles & read-only code-only honesty | — |
| **08** | Synthetic Ambiguity (`Get(int)`/`Get(string)` + 2 identical `returns`) | **PARTIAL** — duplicate `returns` choices undecidable/clipped (confirmed Defect #1B) | **PASS** — cleanly separated actionable `Get(int)` / `Get(string)` buttons from noninteractive `"2 indistinguishable matches in this scan."` |
| **09** | Phone Arrival Bar (`390×844`, absent start pin) | **FAIL** — misread valid `PaymentsEnabled` as missing (confirmed Defect #1A) | **PASS** — read `"2 names missing here"` and `"Path not opened"` because `"Its starting item is not in this scan."` |
| **10** | Stepped Compare transition (`0 / 70 / 140 ms`) | **PASS** — stationary cards, clean midpoint clear, honest `Get` header landing | — |
| **11** | Letter Production PDFs (Facing + 199 crossing) | **PASS** — separated sets cold, matched `R137`/`R1`/`R6` & roles | — |
| **12** | Label-free shell (all text ink suppressed, including top-right count) | **SIGNAL** — bottom sliders = file types, list icon = omissions; top-right Knowledge Center invisible once count text was suppressed (confirms keeping live count visible as button label) | — |
| **13** | Label-free blank local scanner launch | **PASS** — clicked white button under folder-with-plus icon in central building (`85%` confidence) | — |
| **14** | 3D Contested-Press Picker (`history · 32` vs. `explorer/src · 28`) | **PASS** — identified `history · 32` opening while `explorer/src · 28` stayed shut | — |

---

## 3. Curated Visual Evidence Gallery (All 14 Keeper Stills)

### Arrival Bar & Synthetic Ambiguity

![Phone Arrival details separating 2 missing names from valid destination withheld by absent start](./arrival-details.png)

![Synthetic ambiguity separating actionable Get(int) and Get(string) choices from indistinguishable returns](./ambig-open.png)

### Stationary Compare Framing (Phone, Mirror & 70 ms Midpoint)

![Before fix: phone 390px Compare pushed controller completely offscreen right](./before-phone-390-compare.png)

![After fix: phone 390px Compare frames controller, Get header wire, and Globals cleanly above dock](./after-phone-390-compare-get.png)

![After fix: 640x400 mirrored Compare keeps both endpoints and panel clear](./after-640-mirror-compare.png)

![Compare 70ms midpoint: stationary cards with zero simultaneous lines and clean verdict handoff](./compare-midpoint-70ms.png)

### Share Rollback Race (Caught on Recheck #1, Fixed & Verified `4/4` on Micro-Recheck)

![Caught bug before micro-fix: sender view restored to 3-pin Post path while open Share held stale state](./before-share-rollback-bug.png)

![Caught bug before micro-fix: recipient opened stale 4-pin Get comparison from copied link](./before-share-rollback-receiver.png)

### 199-Wire Peeling Panel Placement on Phone (`501/501 → 0/501` Covered)

![Before fix: phone 199-wire answer panel obscured all 501 sampled points of the peeled wire](./before-wire-199-phone.png)

![After fix: phone 199-wire answer panel clears the peeled line and both ports completely](./after-wire-199-phone.png)

### Monochrome Facing Letter Print & Repeat-Strip Crossing (`0.00 pt` Shift)

![Facing Letter print sheet 1: Post trace with exact 0.00 pt registration](./print-facing-letter-1-post.png)

![Facing Letter print sheet 2: Get file-header stop with exact 0.00 pt registration](./print-facing-letter-2-get.png)

![Short-crossing Letter print sheet 1: R137 exit seam locator and complete row/column coordinates](./print-crossing-199-letter-1.png)

![Short-crossing Letter print sheet 2: R137 entry seam locator matching sheet 1 across repeat strip](./print-crossing-199-letter-2.png)
