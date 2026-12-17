# Wave 5b Pixel Craft Verification (`6e0848d8`, 2026-12-17)

Fresh disposable Neon verifier (`6e0848d8-1370-4961-999a-dd526b025674`) auditing 12 lossless `1280×800` PNGs in `dist/.tmp-compare/{Control,VarA}` after Wave 5b (`0` FAILs: `4 PASS`, `3 PARTIAL`).

---

Pixel-level audit of all 12 lossless `1280×800` PNGs in `/workspaces/Live-Documentation/dist/.tmp-compare/{Control,VarA}` (plus read-only PNG pixel extraction, `meta.json` label metadata check, and a single read-only check of `forceGraphView.ts:2805–2848, 5603–5612` to confirm leader-SVG behavior). Zero files modified.

### Summary Scorecard
| # | Check | Verdict |
|---|---|---|
| 1 | Row-2 `32 px` flush alignment (`Control/01, 02, 06, 09`) | **PARTIAL** |
| 2 | Zero stuck `:focus-visible` ring on active breadcrumb (`Control/02, 09`) | **PASS** |
| 3 | 2D `Post` cyan `→` badge contrast (`Control/02`) | **PASS** |
| 4 | Dotted detached-label leader stems (`Control/10–13`, `VarA/10, 11, 14`) | **PARTIAL** |
| 5 | Resting light shafts `0.0` & header/grazing aperture fade | **PASS** |
| 6 | Contact-shadow tonal separation (`Control/11, 14`, `VarA/11, 14`) | **PARTIAL** |
| 7 | Top-edge framing (`Control/09`) & single-line `CatalogItem · 44` (`Control/14`, `VarA/14`) | **PASS** |
| 8 | Regressions / top-3 defects & `Control` vs `VarA` | See below (notable `Control/02` 2D-canvas ring) |

---

### Detailed Findings

#### 1. Row-2 `32 px` flush alignment — **PARTIAL**
- **`Control/02` (2D), `Control/09` (3D), `Control/10` (3D) — PASS:** Every Row-2 control is flush at exact `y=57..88` (`32 px` height), bottom header divider at `y=97`:
  - `#search-subject`: `x=16..375` (`360×32`) — note `1 px` `rgb(201,206,216)` active border on `02`/`09` when non-empty.
  - `Path to...`: `x=412..747` (`336×32`).
  - `Read-only snapshot`: `x=760..908` (`149×32`) on `02`/`09`; `x=388..536` (`149×32`) on `10`.
  - Right icon buttons: `x=1188..1219` (`32×32`) and `x=1232..1263` (`32×32`).
- **`Control/01`, `Control/06` (World Map) — FAIL:** `#search-subject` (`x=16..375`), `Read-only snapshot` (`x=388..536`), and the first two right icon buttons (`x=1140..1171`, `x=1184..1215`) are all flush at `y=59..90` (`32 px`), **but the rightmost theme-toggle button (`x=1228..1263`) is `36×36 px` (`y=57..92`)** — `2 px` taller on top, `2 px` taller on bottom, `4 px` wider. Because it is `4 px` taller, it inflates the World Map header divider from `y=97` to `y=101` and shifts the other Row-2 controls down `2 px` (`y=59..90` vs `y=57..88`), producing a `4 px` header jump when transitioning between World Map and 2D/3D.

#### 2. Zero stuck `:focus-visible` ring on active breadcrumb leaf — **PASS**
- Across `x=350..560` in `y=8..15` and `y=33..40` (above/below `PaymentsController.cs` in `Control/02` and `forceGraphView.ts` in `Control/09`), **0 pixels** differ by `> 3` from header bg `rgb(17,17,17)` (`ALL EXACT BG`). Zero horizontal runs `>= 25 px` or vertical bright runs `>= 14 px` in `y=0..47`.
- Breadcrumbs and stats remain intact and untruncated (`headerTruncated: false`, rightmost glyph `maxX=1254`):
  - `Control/02`: `estate / Gateway / Controllers / PaymentsController.cs` · `38 files, 105 references, 15 dependencies outside the scan`.
  - `Control/09`: `Live-Documentation / … / views / forceGraphView.ts` · `2,096 files, 14,121 references, 2,069 dependencies outside the scan · 86 of 2,096 files shown`.
- *(Note: the `2 px` bright-white `rgb(201,206,216)` focus rectangle IS still present around the entire 2D viewport in `Control/02` — see #8.)*

#### 3. 2D `Post` cyan `→` type badge contrast (`Control/02`) — **PASS** *(minor border caveat)*
- **`Post` cyan `→` (`x=811..828, y=341..354`, `18×14 px`):** peak arrow glyph is exact `rgb(100,200,255)` (4 solid shaft pixels `x=818..821, y=348`, matching `Get` row's `→` at `y=295` pixel-for-pixel) on darkened teal fill `rgb(43,60,67)` → **`6.15:1`** (up from `2.41:1`; clears `4.5:1`).
- **Border caveat:** the `1 px` cyan border `rgb(69,135,155)` measures `2.84:1` vs fill `rgb(43,60,67)`, `2.98:1` vs darker row bg `rgb(62,53,40)`, and `2.58:1` vs warmer row bg `rgb(74,62,43)` (slightly below `3.0:1` non-text boundary; fill vs row is `1.05:1`), though the arrow glyph itself is crisp and unambiguous.
- **Adjacent controls on `Post`:**
  - Green `←` badge (`x=831..843, y=341..353`, `13×13 px`): peak `rgb(100,255,200)` on `rgb(41,64,56)` → **`8.85:1`**.
  - Active inline pin square (`x=847..862, y=340..354`, `16×15 px`): calm neutral grey; icon `rgb(177,180,187)` on fill `rgb(49,44,39)` → **`6.65:1`**, border `rgb(176,180,187)` vs row `rgb(62,53,40)` → **`5.78:1`**.
  - Minor `1 px` alignment variance across the three: `18×14`, `13×13`, `16×15`; `←` shaft at `y=347` vs `→` shaft at `y=348`.

#### 4. Dotted detached-label leader stems — **PARTIAL**
- **Stroke & rendering — PASS:** Crisp `5 px` pitch (`~2–3 px` dash + `2–3 px` gap, matching `stroke-dasharray="2 3"`, `stroke-width="1.2"`, `stroke-opacity="0.58"`, `stroke-linecap="round"` in `forceGraphView.ts:5606–5610`). Peak `rgb(129,129,130)` (`4.60:1` vs dark wall `rgb(23,23,26)`, `5.02:1` vs `rgb(12,12,14)`). Clearly distinct from solid white WebGL dependency wires (peak `rgb(227,227,227)`). `z-index: 1` keeps all stems strictly behind pills — **zero** stems slice through pill text.
- **Verified clean hull connections:**
  - `Control/10`: `packages · 700`, `scripts · 190`, `tests · 1,147`, `docs · 28`.
  - `Control/11`: `shelf · 66`, `tidepool · 45`, `engine + tests + … · 119`, `e2e (147/168)`, `programs · 102`, `localView (104/143)`, `tests + scripts + … · 325`, `powershell-wires · 34`, `oracle (24/32)` (short 1–2 dot diagonal).
  - `Control/12`: `packages · 700`, `scripts · 190`, `.github · 7`.
  - `Control/13`: `Kubernetes · 24`, `eShopLegacyMVCSolution · 283`, `eShopModernizedMVCSolution · 166`, `eShopLegacyWebFormsSolution · 174`, `eShopModernizedNTier · 151`, `Docs · 9`.
  - `VarA/10`: `packages · 700`, `docs · 28`, `.github · 7`, `.devcontainer · 4`.
  - `VarA/11`: `oracle (24/32)`, `client (81/99)`, `live-docs (128/185)`, `e2e (147/168)`, `views (74/132)`, `shelf · 66`, `powershell-wires · 34`, `programs · 102`, `procedures · 31`, `tidepool · 45`.
  - `VarA/14`: `CatalogItem · 44`, `CatalogItem · 31`, `CatalogDBContext · 8`, plus `Control/14` `CatalogItem · 44`, `CatalogItem · 30`, `Global.asax · 11`.
- **Remaining blemishes (why PARTIAL):**
  1. **`Control/13` `img · 52` occluded stem:** its vertical dotted stem (`x=834, y=379..387`, 2 dots) hits the bottom border of `eShopModernizedNTier · 151` (`y=377`) and disappears behind it on its way to the pink `img` cluster above (`y=320..354`), so it visually reads as attached to the `NTier` pill.
  2. **`Control/11` `client (81/99)` & `live-docs (128/185)` wire-stem ambiguity:** both sit directly over solid vertical WebGL inter-cluster dependency wires that run into lower hull spheres with no clear dotted stem exposed — at a glance those solid vertical wires read like heavy solid leader stems. (Verified via `forceGraphView.ts:5603–5610` that only one `stroke-dasharray="2 3"` SVG exists, so these are WebGL wires, not un-dashed leaders.)
  3. **`VarA/10` `scripts · 190`:** `~7 px` horizontal gap (`x=570..576`) between pill right edge and hull with zero visible dots (all `gray=24`).

#### 5. Resting light shafts `0.0` & header-edge / grazing aperture fade — **PASS**
- **Light shafts:** 100% gone. Across all 7 requested 3D views (`Control/10, 11, 13, 14`, `VarA/10, 11, 14`), upper dark-bg (`y=100..450`) `R-B` **`p99 = -1`** (mean `-2.20` to `-2.81`, down from `+5..+9`). Empty left and right wall patches contain **`0 / 30,000+` pixels with `R-B > 0`** in every single frame (range `[-11, 0]`).
- **Header-edge fade (3D header divider at `y=97`):** **0** hard-sliced doorways at `y=97/98` (or `y=101`). The 3 closest apertures (`Control/11`, `Control/13`, `VarA/11`) drop to exact cool wall across `y=98..104/106` and fade smoothly in across `~20 px`.
- **Grazing right-wall slivers (`x=90–97%`):** **0** bright slivers in `Control/10, 11, 13, 14` or `VarA/10, 14`. `VarA/11`'s aperture at `x=1137..1159` (`88.8–90.5%`) is `23×29 px` (aspect `0.79`) — a full angled doorway, not a grazing sliver.

#### 6. Contact-shadow tonal separation (`x=550..1011, y=568..730`) — **PARTIAL**
Pure-floor sRGB grayscale stats (excluding pill interiors `rgb≈11,11,14`, saturated nodes, and bottom toolbar):
- `Control/11`: `min=17`, `p5=20`, `p25=22`, `p50=24`, `p75=26`, `p95=29`, `mean=24.2`, **`std=3.18`**, `IQR=4` (`==0: 0`, `<16: 0`).
- `Control/14`: `min=19`, `p5=22`, `p25=26`, `p50=29`, `p75=31`, `p95=33`, `mean=28.4`, **`std=3.51`**, `IQR=5` (`==0: 0`, `<16: 0`).
- `VarA/11`: `min=17`, `p5=19`, `p25=21`, `p50=23`, `p75=26`, `p95=30`, `mean=23.9`, **`std=3.66`**, `IQR=5` (`==0: 0`, `<16: 0`).
- `VarA/14`: `min=18`, `p5=22`, `p25=24`, `p50=27`, `p75=30`, `p95=33`, `mean=27.0`, **`std=3.67`**, `IQR=6` (`==0: 0`, `<16: 0`).
- *(Reference: Structure `Control/10` `std=4.15`, `VarA/10` `std=4.81` with crisp separate dark pools against `33–34` lit floor.)*

Solid-black clipping is completely gone (`0` pixels `< 16` in all 4 frames), and sparse `Control/14` / `VarA/14` show visibly separated soft pools. Dense `Control/11` and `VarA/11` still merge into one broad charcoal smudge across `x≈630..920, y≈590..660` with `4–5` sRGB steps of IQR.

#### 7. Top-edge framing & single-line `CatalogItem · 44` — **PASS**
- **`Control/09` membrane:** header divider is at `y=97`; faintest `mid-dome` edge starts at `y=107` (**`9 px`** clean wall gap below `y=97`); bright `left-dome` rim starts at `y=112` (**`14 px`** gap); `right-dome` starts at `y=118` (**`20 px`** gap). Full rounded contour preserved, zero flat slice.
- **`eShopModernizedWebForms / CatalogItem · 44`:**
  - `Control/14`: `288×22 px` inner border, **single line**, `padL=6 px`, `padR=7 px`.
  - `VarA/14`: `289×22 px` inner border, **single line**, `padL=7 px`, `padR=7 px`.
  - Zero oversized empty flanks; sibling pills (`CatalogItem · 30` `263×22`, `CatalogItem · 31` `255×22`) are identically tight single-line pills.

#### 8. Regressions, Top-3 Remaining Defects & `Control` vs `VarA`
**Top-3 remaining defects:**
1. **`Control/02` 2D viewport `2 px` bright-white focus ring:** `rgb(201,206,216)` frames the entire 2D canvas perimeter (`x=0..1, 1278..1279, y=98..99, 729..730`) at **`10.56:1`** vs `rgb(30,30,30)` canvas bg.
2. **World Map `36×36 px` theme-toggle button (`Control/01, 06`):** breaks Row-2 `32 px` flush alignment (`y=57..92` vs `y=59..90`) and creates a `4 px` header-height jump (`y=101` vs `y=97`) when switching between World Map and 2D/3D.
3. **Dense-graph label/stem occlusion & merged Flow shadows (`Control/11, 13`, `VarA/11`):** `Control/13` `img · 52` stem terminates behind `eShopModernizedNTier · 151`; `Control/11` `client (81/99)` and `live-docs (128/185)` sit atop solid vertical WebGL wires with no clear dotted stem; `Control/11` & `VarA/11` central floor shadows remain compressed into a `4–5`-step merged cloud.

*(Minor notes: `VarA/14` `eShopModernizedMVC / CatalogItem · 31` covers the bottom half of the golden aperture; `Control/10` `.agents/skills/live-documentation · 2` overlaps a purple tendril; `Control/01` `hub` right-face dashed green port touches the tiny adjacent icon; `Control/02` `Post` cyan border is `2.58–2.98:1` vs row bg.)*

**`Control` vs `VarA` (`10`, `11`, `14`) now that shafts/stems/shadows are fixed:**
- **`10` (repo root Structure) — `VarA` cleaner:** balanced radial fan avoids tendril–pill clutter and gives cleaner shadow separation (`std=4.81` vs `4.15`, 1 aperture vs 2), though `VarA` hides 1 label (`7` vs `8`, dropping `.agents/skills/live-documentation · 2`).
- **`11` (repo root Flow) — `VarA` clearly better for legibility:** `12` labels sit in open space with unambiguous dotted stems, eliminating `Control/11`'s `client`/`live-docs` solid-wire confusion. Trade-off: `VarA/11` shows `8` wall apertures (vs `4` in `Control/11`).
- **`14` (eshop Flow) — slight edge to `Control`:** keeps `8` labels (retains `eShopLegacyMVCSolution · 3` vs `VarA`'s `7`) with zero aperture overlap and cleaner separation around `CatalogDBContext · 8` / `Global.asax · 11`.
