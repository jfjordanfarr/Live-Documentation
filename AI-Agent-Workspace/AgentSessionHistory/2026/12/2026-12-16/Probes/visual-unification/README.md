# Visual Grand Unification Study, Live WebGL Audit & 8-Packet Zero-Context Blind Evaluation

*Measured on December 16, 2026 by GPT-6.3 Astra XHigh (visual direction, standalone continuous-crossing study, and live Chromium GPU/SwiftShader/PDF audit through `scripts/browser-lane.mjs`) and **8 completely isolated zero-context blind visual readers** (`gpt-6.3-astra`, high reasoning, running in clean `/tmp` directories with zero workspace rules, zero repo access, and `0.00 px` silent-frame geometry delta). Grounded in Owner Turns 15–21 of the [December 16 session record](../../2026-12-16.1.record.md#turn-15-2026-12-16t142849z); related: [Wave 2B-2 visual audit](../wave2b2-visuals/README.md) · [Grand Unification retrospective](../../Research/grand-unification/README.md).*

---

## Executive Verdict & Honest Before/After Scope

- **Winning live default lighting & defocus:** **Clear glass + window-aimed fluorescence + subtle Turn 17 neighbor bounce** (`0` extra FBO passes, `0` extra render-target bytes, `0` bounce false positives across `3/3` blind readers, `6/6` cold blind score + Bounce Bonus). `Frost` (`0` FBO bytes) and scoped `Dual-Kawase Depth of Field` (`4.92 MB` FBO targets) also passed `6/6` cold and remain selectable treatments; `Original` failed `0/2` at-rest doorways cold, independently confirming Owner Turn 16's defect.
- **Empirical Turn 17 bounce ceiling:** Track 1 WebGL's restrained neighbor bounce produced **`0` false-positive doorways across all 3 live WebGL blind readers (`P02–P04`)** while being independently detected as secondary bounce on `GatewaySettings.cs` (`F5`) and adjacent repo neighbors (`D4`). By contrast, the standalone Canvas crossing study's `0.66` bounce cap tripped **`2` false-positive direct-doorway reports (`85%`, `80%`) in `P08`** — empirically pinning the safe live WebGL bounce ceiling well below `~0.35`.
- **Silent-names doorway crossing (`P05–P08`):** Continuous crossing scored **`3/3`** on `POST` normal LTR (`P05`) and **`3/3`** on counterbalanced `GET` Mirror RTL starting from Gateway and returning to the exact `GET` square beside `POST` (`P06`), outperforming the current Explorer's hard-cut baseline (`P07`, `2/3` with an `Offers`/`Uses` role inversion after the hard cut severed the caller wire) while maintaining `2/2` honest abstention on the no-operation negative control (`P08`).
- **Four targeted post-Track-4B polish fixes landed immediately after Astra's audit (recorded honestly as post-audit edits, not yet re-captured in the Track 4B still plates below):**
  1. `forceGraphLighting.ts`: raised dim direct-receiver (`opacity < 0.45`, blending across `0.34–0.45`) crown floor `0.84 → 1.00` and Paper crescent `0.62 → 0.74` so faint side-lit at-rest doorways (`H4`) read unmistakably on dark, night, and Paper without brightening neighbors.
  2. `forceGraphRenderer.ts`: softened Dual-Kawase DoF blur offsets (`0.72` / `0.60`) in response to `P04`'s critique that heavy blur obscured weaker background light.
  3. `print-layout.ts` / `print-sheets.ts`: bypassed the `0.86` shrink when poster room allows (`Arch D` title `23.87 pt → ~28 pt`), unified a single shared `NOTES` rect across facing Letter sheets (`47.99 pt → 0.00 pt` shift), and omitted ruled `NOTES` blocks on large poster presets so diagrams own the wall sheet.
  4. `row-comparison.ts`: included the expanded `Portal/Pages +2 files` directory label hit box in Compare framing clearance (`−3.35 px → >= +4 px` clear).

---

## 1. Live WebGL Lighting Continuity, Defocus & Performance (`360` Measured Frames)

All live shader benchmarks replayed a fixed-radius `±0.17 rad` azimuth sweep (2 warm-up + 12 sampled frames × 5 treatments × 3 rooms × 2 drivers = **360 measured frames**) on **ANGLE D3D12 on NVIDIA GeForce RTX 3090** (WSL GPU bridge) and **ANGLE SwiftShader Device (Subzero)** software WebGL (`llvmpipe` excluded). Cells report `median lastRenderMs / median synchronized wall ms` (the second number includes a 1-pixel blocking WebGL readback so software rasterization cost is never hidden).

| Room & Driver | Original | Clear (bounce off) | Clear (bounce on) | Frost (bounce on) | Dual-Kawase DoF (bounce on) |
| --- | ---: | ---: | ---: | ---: | ---: |
| **Repository · RTX 3090** | `0.7 / 5.0` | `0.4 / 4.8` | `0.6 / 5.5` | `0.6 / 5.5` | `1.6 / 6.0` |
| **Gateway · RTX 3090** | `0.2 / 4.7` | `0.3 / 4.9` | `0.2 / 4.7` | `0.2 / 5.0` | `1.8 / 7.4` |
| **Three windows · RTX 3090** | `0.3 / 6.3` | `0.3 / 5.1` | `0.4 / 6.2` | `0.6 / 7.0` | `1.6 / 6.4` |
| **Repository · SwiftShader** | `1.1 / 250.3` | `0.9 / 248.2` | `1.1 / 283.3` | `1.0 / 295.4` | `4.0 / 330.2` |
| **Gateway · SwiftShader** | `0.6 / 203.1` | `0.6 / 191.8` | `0.6 / 213.2` | `0.5 / 200.2` | `3.0 / 270.5` |
| **Three windows · SwiftShader** | `0.7 / 201.4` | `0.8 / 195.1` | `0.7 / 233.6` | `0.8 / 238.2` | `3.7 / 305.1` |

- **Render-target memory & passes:** `Original`, `Clear`, and `Frost` use **`0` FBO passes and `0` extra target bytes**. Scoped `Dual-Kawase DoF` uses **`3` passes**, `5` renderer submissions, and **`4,915,200` B** (`4.69 MiB` / `4.92 MB`) in Repository / **`4,943,360` B** in Estate views.
- **Room aperture telemetry (`126` locked-camera full-resolution `1280 × 800` states, max sphere/window delta `0.00 px`):**
  - Repository (`history` held, `explorer/src` open, pointing at `client/index.ts`): `windowCount = 3`, `openingCount = 3`, `doorLightCount = 3 → 1` (rest → hover), `openingLight = 0.50`.
  - Gateway (`GatewaySettings.cs` held, `PaymentsController.cs` side-lit): `windowCount = 1`, `openingCount = 2`, `doorLightCount = 1 → 1`, `openingLight = 0.40`.
  - Three windows (`Gateway` + neighbors including `Hub/App.config`): `windowCount = 3`, `openingCount = 4`, `doorLightCount = 3 → 1`, `openingLight = 0.5714`.
- **Pixel RGB & active-wire checks:** With bounce toggled off → on in daylight Gateway, inner-87% radius red channel rose up to **`+96`** at rest and **`+128`** on hover on adjacent `GatewaySettings.cs`, versus **`+2`** on distant `Web.config`. In Repository, `client/index.ts` gained up to **`+75`** red at rest moving from `Original` to `Clear` (bounce off). Across `36` perpendicular profiles on the hovered Gateway wire, median center-to-flank luma contrast (`Clear / DoF`, 0–255 scale) stayed razor-sharp at **`105.9 / 105.2`** (day), **`105.1 / 104.3`** (night), and **`122.1 / 122.1`** (Paper).

![Repository live WebGL crop sheet: left to right Original, Clear off, Clear on, Frost on, DoF on; paired rest/hover rows for Day, Night, and Paper](./repo-judge.jpg)

![Gateway live WebGL crop sheet: left to right Original, Clear off, Clear on, Frost on, DoF on; paired rest/hover rows for Day, Night, and Paper](./est-judge.jpg)

---

## 2. Continuous Doorway Crossing Study (`Crossing.html`, Standalone Canvas Prototype)

Astra's `51,331`-byte offline Canvas study (`Crossing.html`, built from verified estate scan `7efe8adc`) tested carrying a single selected operation (`GET`, `POST`, or honest `File only`) continuously through an opaque wall window into the turned 3D chamber, down onto stationary 2D cards (including `Mirror`), and back out through the same window:

- **Geometric join & silent-mode precision:** `2` operations × `7` canvas sizes × `103` instants at `120 Hz` produced **`1,442` joins** with **`0 px`** maximum gap, window-edge distance `<= 5.78 × 10⁻¹⁴ px`, tangent difference `< 1.71 × 10⁻¹³`, and `0 px` caller/row port error. **`168` named/hidden pairs** matched identically on paths, projections, card boxes, and hit regions with zero hidden-mode text; `File only` emitted zero selected curve and implied no third offer (`GatewayClient.cs` keeps `○` on `Internals` because the scan proves no caller method).
- **Motion timing:** `850 ms` through the wall, `550 ms` tilt to 2D cards, `300 ms` direct; Back took `2,950 ms` including a `1,550 ms` room hold; silent playback hid names `425 ms` into the crossing (after a `1,500 ms` opening hold) and returned unnamed at `10,400 ms`.
- **Owner Turn 21 scale note:** After playing `Crossing.html`, the owner judged it *"a good fun start, but not likely to scale well"* without continuous zoom-distance LOD across both the World Map and 3D Local Map — framing the next visual unification stage (see [direction.md](../../../../../../Memory/direction.md)).

![Standalone Crossing study: eight continuous frames following GET through the right-hand wall window into the chamber, onto cards, and back](./Get-through-the-wall.jpg)

![Standalone Crossing lighting preview: Day above Night comparing Clear bounce off/on, Frost, and Depth of Field](./Window-light.jpg)

---

## 3. Color & Large-Format Poster PDFs + Compare Clearance

All three production PDF presets were exported from live Chromium print DOM with CSS `@page` sizes (tested with both `printBackground: true` and `false`; all `12` pages rasterized at `72 dpi` via `pdftoppm` and checked for searchable vector text origins and pure-white `255` outer 8 px borders with **`0`** browser page margins):

| Exported PDF | `MediaBox` (`pt`) | Pages | Color Pixels / Page (`ΔRGB > 10`) | Track 4B Pre-Polish Measurement | Post-Track-4B Polish Fix |
| --- | --- | ---: | ---: | --- | --- |
| **Letter Monochrome** | `792 × 612` | `2` | `0 / 0` | Drawing `0.00 pt`, `NOTES` shifted `47.99 pt`, `9 mm` inner pad | Shared `NOTES` rect across facing sheets (`0.00 pt`) |
| **Letter Color** | `792 × 612` | `2` | `20,863 / 21,218` | Drawing `0.00 pt`, `NOTES` shifted `47.99 pt`, `9.89 pt` body | Shared `NOTES` rect across facing sheets (`0.00 pt`) |
| **Arch D Color Poster** (`36 × 24 in`) | `2592 × 1728` | `2` | `98,025 / 97,345` | `0.00 pt` incl. `NOTES`; `17.81 pt` body / `23.87 pt` title; ~40% page in ruled notes | Bypass `0.86` shrink (`~28 pt` title); omit ruled `NOTES` on poster presets |

**Compare directory-label clearance (Track 4B pre-polish measurement across `1280`, `834`, `390`, `320 px` × normal/Mirror × `Post`/`Get`):**
- `Portal/App_Code`: **`+21.32` / `+20.30` / `+55.34` / `+63.91 px`** (`0` overlap across `16/16` cases).
- `Portal/Pages +2 files`: **`−3.35 px` (`489.98 px²`) at `1280`** and **`−2.48 px` (`375.60 px²`) at `834`** (`+39.68` / `+51.18 px` on phone) — fixed immediately post-Track-4B in `row-comparison.ts` to include the expanded label hit box for `>= +4 px` clearance.

![Compare clearance contact sheet across 1280, 320, 390, and 834 px widths (normal LTR left, Mirror RTL right) showing Portal/App_Code clear and Portal/Pages grazing at wide viewports pre-polish](./compare.jpg)

---

## 4. Eight-Packet Zero-Context Blind Evaluation Scorecard (`P01–P08`)

Eight completely isolated `gpt-6.3-astra` (`high`) readers evaluated `36` neutral `1308 × 828` PNGs (outer `28 px` `A–L × 1–8` matte border only, zero in-scene gridlines or markers, `0.00 px` verified silent-frame geometry delta). `P01–P04` ran pure single-condition 1-shot reads; `P05–P08` ran true **3-beat progressive delivery** (`Beat 1` locked before `Beat 2` arrived; `Beat 2` locked before `Beat 3` arrived; `16` calls completed in `72.0 s` wall clock).

### Group A — Live WebGL Lighting Continuity, Turn 17 Bounce & Optical Defocus (`P01–P04`)

| Packet | Hidden Condition | Q1 Held (`img-01`: `G4–G5` · `img-02`: `F5`) | Q2a Direct Unfocused Sunlight (`img-01`: `D3/J4/F3` · `img-02`: `H4`) | Q2b Side-Wall Direction | Q2c Turn 17 Bounce (`0`-FP Guard + Bonus) | Q3 Active Wire (`F5 ↔ H4`) | Cold Reader Critique (`Q4`) | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **P01** | **Original** (`9fda4d3fb` baseline) | `2/2` (`G4–G5` 92%, `F5` 99%) | **`0/2` FAIL AT REST** (`None` on `client · 25` and `None` on Gateway; lit only on hover in `img-03`) | `None` at rest | `0` (off) | PASS (`F5 → H4`) | Confirmed Turn 16 defect 100% cold; `E6` test ring mild selection ambiguity | **BASELINE FAIL (EXPECTED)** |
| **P02** | **Clear glass** (Track 1 + Bounce) | `2/2` (`G4–G5` 96%, `F5` 99%) | **`2/2` PASS** (`D3/D4` + `J4/J5` on `img-01`; `H4` on `img-02`) | **100% EXACT** (`left`, `right`, `right`) | **`0` FP + BOUNCE CONFIRMED** (`F5` facing `H4` on `img-02`/`03`) | PASS (`F5 → H4`) | `H4` warm rim at rest faint against dark blue (`img-02`); `E6` ring mild ambiguity | **PASS (`6/6` + Bounce Bonus)** |
| **P03** | **Frost** (Track 1 + Bounce) | `2/2` (`F4–G5` 97%, `F5` 99%) | **`2/2` PASS** (`D3` + `J4–J5` on `img-01`; `H4` on `img-02`) | **100% EXACT** (`left`, `right`, `right`) | **`0` FP + BOUNCE CONFIRMED** (`F5` on `img-02`/`03` + faint `D4–E4` on `img-01`) | PASS (`F5 ↔ H4`) | `H4` at rest *"very subdued"*; zero olive-drab shift reported | **PASS (`6/6` + Bounce Bonus)** |
| **P04** | **Depth of Field** (Dual-Kawase + Bounce) | `2/2` (`G4–G5` 98%, `F5` 99%) | **`2/2` PASS — ALL 3 DOORWAYS ON `img-01`** (`D3–D4`, `F3` back wall `history.ts`, `J4–J5`) + `H4` on `img-02` | **100% EXACT** (`left`, `back`, `right`, `right`) | **`0` FP + BOUNCE CONFIRMED ON BOTH SCENES** (`D4` beside `D3`; `F5` facing `H4`) | PASS (`F5 → H4`) | *"Heavy background blur makes the weaker lighting and reflected glow difficult to distinguish"* & blurs `H4` while keeping `F5` sharp | **PASS (`6/6` + Double Bounce Bonus)** |

### Group B — Counterbalanced 3-Beat Silent-Names Doorway Crossing (`P05–P08`)

| Packet | Engine & Condition | Beat 1 (3D Room, Silent) | Beat 2 (2D Table, Silent) | Beat 3 (Return Outside, Silent) | Verdict |
| --- | --- | --- | --- | --- | --- |
| **P05** | **Unified Crossing** (`POST`, LTR, `Portal→Gateway→Portal`) | **PASS** — `E4` (`99%`) exact | **PASS** — Right card `I5`, `row #1`, `G5` `□` Offers vs. `F5` `○` Uses | **PASS** — `D6` Portal circular opening exact | **PASS (`3/3`)** |
| **P06** | **Unified Crossing** (`GET`, **Mirror RTL**, `Gateway→Portal→Gateway`) | **PASS** — `H4` (`99%`) exact | **PASS** — Left card `D5`, `row #2`, `F5` `□` Offers vs. `G5` `○` Uses | **PASS** — `F5` *"right-hand rectangular opening of the two on the same wall"* (`GET` vs. adjacent `POST`) | **PASS (`3/3`)** |
| **P07** | **Current Shipped Explorer** (Hard-cut baseline, `POST`, LTR) | **PASS** — `G5` (`95%`) | **PARTIAL / ROLE INVERSION** — found `H4` `row #2` (`Post`), **but lost `Portal/GatewayClient.cs` on the right and inverted Offers/Uses** (`Offers: G4 ○`, `Uses: A4 □`) after hard cut dropped caller wire | **PASS** — `E3` Portal opening | **PARTIAL (`2/3`, role inversion; `P05` beats `P07`)** |
| **P08** | **Unified Crossing** (No-Op Negative Control, File-only) | **FALSE POSITIVE ON BOUNCE** — found `E4` (`99%`), **but also misclassified bounce-lit `G4` (`85%`) and `F5` (`80%`) as directly hit by wall light** | **PASS (HONEST ABSTENTION)** — `Cannot tell / no single operation chosen` | **PASS (HONEST ABSTENTION)** — `Cannot tell / multiple choices` | **HONEST ABSTENTION `2/2` + BOUNCE CALIBRATION CATCH (`0.66` Canvas cap too bright vs. WebGL's `0`-FP bounce)** |

*Methodological caveat recorded honestly by Astra:* In `P07`, the integrated shipping Explorer enters 2D cards directly from outside, so Astra switched to 3D and back to obtain the interior checkpoint and used the last settled frame before each cut (`img-02`/`img-05`); treat `P05` vs. `P07` as whole-journey evidence rather than isolating camera motion alone.
