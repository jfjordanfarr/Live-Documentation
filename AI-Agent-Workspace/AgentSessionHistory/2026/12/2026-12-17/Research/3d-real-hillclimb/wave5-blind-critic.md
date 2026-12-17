# Wave 5 Blind Craft & 3-Way Critique (`4627e048`, 2026-12-17)

## Unblinded Summary (decoded from `blind-key.json`)

| # | Scene | Unblinded 1st > 2nd > 3rd | VarA | Control | VarB |
|---|---|---|---:|---:|---:|
| 1 | Repo Root Structure (`10`) | **VarA > Control > VarB** | **16.1** | 11.7 | 7.4 |
| 2 | Repo Root Flow (`11`) | **Control > VarA > VarB** | 12.5 | **13.7** | 11.8 |
| 3 | Repo `fgv` Flow (`08`) | **VarA > Control > VarB** | **15.8** | 15.1 | 6.5 |
| 4 | Repo `fgv` Structure (`09`) | **VarA > Control > VarB** | **13.9** | 13.6 | 12.0 |
| 5 | eShop Structure (`13`) | **VarA > Control > VarB** | **15.0** | 14.0 | 13.4 |
| 6 | eShop Flow (`14`) | **Control > VarB > VarA** | 13.0 | **15.2** | 14.8 |
| 7 | Estate Gateway Flow (`04`) | **VarA > Control > VarB** | **16.3** | 15.0 | 10.5 |
| 8 | BugNET Structure (`15`) | **VarB > Control > VarA** | 13.3 | 15.9 | **16.5** |
| 9 | BugNET Flow (`16`) | **Control > VarA > VarB** | 15.0 | **15.5** | 13.8 |
| | **Total (/180)** | **Wins: VarA 5 · Control 3 · VarB 1** | **130.9** (+30.9) | **129.7** (+34.7) | **106.7** (+18.7) |

---

The following is a <SYSTEM_MESSAGE> not actually sent by the user. It is provided by the system as important information to pay attention to.

<SYSTEM_MESSAGE>
[Message] timestamp=2026-12-17T08:37:15Z sender=4627e048-e3d1-4a19-95ce-770cc16425cf priority=MESSAGE_PRIORITY_HIGH content=Blind visual UI/UX critique complete (20 listed image files inspected; exact RGB/pixel checks run read-only directly on the 18 lossless `1280×800` PNGs; zero workspace docs/code/keys read).

---

### 1. Per-Row Cold 3-Way Ranking Table (All 9 Plate Rows)

Columns map to plate labels: `Left_1` = `Option 1`, `Mid_2` = `Option 2`, `Right_3` = `Option 3`. Axes (`1.0–5.0` each, `/20.0` total): **Mem** (membrane/silhouette quality), **H/F** (hierarchy, framing, figure-ground), **Lbl** (label legibility, placement, attachment), **Occ** (occlusion/clutter).

| Row (Plate) | 1st (`Mem/H/F/Lbl/Occ` = Total) | 2nd (`Mem/H/F/Lbl/Occ` = Total) | 3rd (`Mem/H/F/Lbl/Occ` = Total) | Critical Anomalies / Notes |
| --- | --- | --- | --- | --- |
| **1. Repo Root 3D Structure** (`plate-03` r1) | **`Right_3`** (`10-A`) — `4.1/3.9/3.8/4.3` = **16.1** | `Mid_2` (`10-C`) — `2.3/3.3/3.1/3.0` = **11.7** | `Left_1` (`10-B`) — `1.5/2.2/2.0/1.7` = **7.4** | Only `Right_3` (`10-A`) collapses root files into a compact starburst. `Left_1` is a giant jagged grey sausage-tube broom with `packages`/`scripts` stacked in depth; `Mid_2` still has long radiating grey sausage tubes. |
| **2. Repo Root 3D Flow** (`plate-03` r2) | **`Left_1`** (`11-B`) — `3.6/3.4/3.1/3.6` = **13.7** | `Mid_2` (`11-C`) — `3.4/3.2/2.8/3.1` = **12.5** | `Right_3` (`11-A`) — `3.3/3.2/2.7/2.6` = **11.8** | All three slice a top doorway aperture at header `y=101`. `Left_1` fans the wired core widest (`x≈37–63%`); `Right_3` compresses core to `x≈42–57%`, burying green `e2e`. |
| **3. Repo forceGraphView 3D Flow** (`plate-03` r3) | **`Left_1`** — `3.8/3.6/4.1/4.3` = **15.8** | `Right_3` — `4.0/4.1/3.5/3.5` = **15.1** | `Mid_2` — `1.5/1.0/2.0/2.0` = **6.5** | **`Mid_2` is zoomed absurdly far out** — entire 4-node graph + room box sits inside `~15%×20%` dead center (`~80%` empty void); `explorer/src · 43` is an unreadable smudge. `Left_1` beats `Right_3` narrowly on separation (`Right_3` crowds `explorer/src · 43` tightly against `forceGraphView.ts`). |
| **4. Repo forceGraphView 3D Structure** (`plate-03` r4) | **`Mid_2`** — `3.4/3.8/3.4/3.3` = **13.9** | `Right_3` (`ctrl-09`) — `3.3/3.1/3.7/3.5` = **13.6** | `Left_1` — `3.2/2.9/2.9/3.0` = **12.0** | **`Left_1` and `Right_3` (`ctrl-09`) slice the top of the ruffled membrane flat at header `y=101`**; `Mid_2` barely clears it (`~8–12 px` margin). `Right_3` has slightly cleaner label spacing around the central blue node. |
| **5. eShop 3D Structure** (`plate-04` r1) | **`Mid_2`** — `3.7/4.1/3.5/3.7` = **15.0** | `Right_3` (`ctrl-13`) — `3.5/3.6/3.1/3.8` = **14.0** | `Left_1` — `3.5/3.5/3.0/3.4` = **13.4** | `Mid_2` has symmetrical rosette framing, no header-clipped doorway, and closest/least-ambiguous labels. `Right_3` (`ctrl-13`) slices a doorway at `x≈23%, y=101` and creates `eShopModernizedNTier · 151` vs `img · 52` ambiguity. |
| **6. eShop 3D Flow** (`plate-04` r2) | **`Left_1`** (`≈14-B`) — `3.8/3.9/3.4/4.1` = **15.2** | `Mid_2` (`≈14-C`) — `3.8/3.9/3.2/3.9` = **14.8** | `Right_3` (`14-A`) — `3.6/3.4/2.9/3.1` = **13.0** | **`Left_1` and `Mid_2` are near-identical** (same layout, camera shifted `~1–4 px`; see `14` below). `Right_3` (`14-A`) crosses the central wires into an X, drops the `eShopLegacyMVCSolution · 3` label, and leaves a `~45 px` pink orb right above the core. |
| **7. Estate Gateway 3D Flow** (`plate-04` r3) | **`Left_1`** — `3.9/3.9/4.1/4.4` = **16.3** | `Mid_2` — `3.8/3.7/3.7/3.8` = **15.0** | `Right_3` — `3.2/1.9/2.8/2.6` = **10.5** | **`Right_3` is clipped at BOTH top and bottom**: `GatewayClient.cs` hull/pill hits header `y=101`, `GatewaySettings.cs` hull is cut off behind the bottom toolbar, and `HubProxy.cs` stacks directly under `PaymentsController.cs`. |
| **8. BugNET 3D Structure** (`plate-04` r4) | **`Left_1`** — `4.1/4.1/4.0/4.3` = **16.5** | `Right_3` — `4.0/3.9/3.9/4.1` = **15.9** | `Mid_2` — `3.6/2.9/3.5/3.3` = **13.3** | `Mid_2` is zoomed noticeably too far out with `bugnet` and `Logos · 6` stacked vertically under `src · 2,690`. `Left_1` and `Right_3` are close mirrors; `Left_1` gives slightly cleaner horizontal separation and no distracting aperture beside `src · 2,690`. |
| **9. BugNET 3D Flow** (`plate-04` r5) | **`Left_1`** (`ctrl-16`) — `3.9/4.1/3.4/4.1` = **15.5** | `Mid_2` — `3.8/3.9/3.5/3.8` = **15.0** | `Right_3` — `3.7/3.6/3.1/3.4` = **13.8** | `Left_1` and `Mid_2` have zero wall apertures/streaks; `Right_3` has 2 apertures + warm streaks and tighter label crowding. `Left_1` (`ctrl-16`) separates the wired core best, though it shows 7 labels vs 8 in `Mid_2` (missing `BugNET.Models (33/51)`). |

*(Note: Stuck bright-white `:focus` box on the active breadcrumb leaf is present across all 3 columns of `plate-03` Rows 3–4 and `plate-04` Row 7.)*

---

### 2. Full-Resolution (`1280×800`) Verdicts on `10`, `11`, `12`, `14`

#### `10` — Repo Root Structure (`A` > `C` > `B`)
- **`10-A` (1st, `16.1`):** Top void eliminated without slicing `tests · 1,147` — top bright text is at `y=155` (pill top `~y=147`, **`~46 px`** clear below header divider `y=101`), bottom text `y=642` (`~98 px` above toolbar `y=740`). `packages · 700` (bottom-left), `scripts · 190` (top-center), `tests · 1,147` (top-right), `docs · 28`, `.github · 7`, and `.devcontainer · 4` are all cleanly separated and unambiguous. **No jagged grey broom** — root files sit in a compact central starburst (`x≈42–59%, y≈40–64%`). Remaining flaws: `.agents/skills/live-documentation · 2` is missing/unlabeled (occluded inside hub); far left (`x≈0–28%`) and far right (`x≈68–100%`) remain dark empty margin; visible muddy-brown light shaft from the left aperture (`x≈12%, y≈31%`).
- **`10-C` (2nd, `11.7`):** Still has a **giant grey sausage-tentacle broom** (~12 thick radiating tubes spanning `y≈25–88%, x≈40–74%`, several slicing behind `scripts · 190`). Moderate top void (`bright text y=258`, `156 px` below header). All 7 folders (`tests · 1,147`, `packages · 700`, `scripts · 190`, `docs · 28`, `.devcontainer · 4`, `.github · 7`, `.agents/skills/live-documentation · 2`) are visible and unclipped, but `packages · 700` floats at `x≈31–39%, y≈36–39%` directly above `tests`'s green dome with no leader stem, causing brief attachment ambiguity.
- **`10-B` (3rd, `7.4`):** **Worst giant jagged grey broom/octopus** (~12 thick grey tentacles sweeping down/left to `x≈23%` and `y≈89%`, plus a lone naked blue bead at `x≈35%, y≈79%` on a thin orange line). Large top void (`bright text y=282`, `180 px` below header). `tests · 1,147` is unclipped bottom-right, **but** `scripts · 190` and `packages · 700` overlap squarely in depth (`x≈37–52%`), `packages · 700` pill is displaced down-left over tentacles, and `.devcontainer · 4` / `.github · 7` are buried/unlabeled.

#### `11` — Repo Root Flow (`B` > `C` > `A`)
- **Shadow puddle (`x=550..1011, y=568..735`, i.e. `x≈43–79%, y≈71–92%` excluding toolbar):**
  - `11-A`: `min=13.7, p5=17.3, p50=23.7, p90=31.7`, `0.0% < 12`, darkest `40×40` avg `17.1 @(770,628)`.
  - `11-B`: `min=11.7, p5=17.3, p50=21.7, p90=27.3`, `0.8% < 12`, darkest `40×40` avg `18.0 @(790,628)`.
  - `11-C`: `min=11.7, p5=16.3, p50=21.3, p90=29.7`, `2.9% < 12`, darkest `40×40` avg `17.0 @(790,608)`.
  - Not a pitch-black `rgb(0)` ink puddle anymore (soft feathered edges into `~rgb(30–36)` floor), **but** internal tonal separation is still flat (`~4–6` RGB steps from `p5` to `p50`), reading as one wide indistinct charcoal smudge in all three.
- **Light shafts:** Still visibly present and muddy-brown on upper walls (`left-wall R-B p99`: `11-A = +7`, `11-B = +5`, `11-C = +9` vs neutral wall `p50 = -2`). All three clip a doorway aperture at `y=101` (`11-A` `x≈46%`, `11-B` `x≈31%`, `11-C` `x≈68%`), and `11-B` shows an off-screen orphan diagonal beam entering at `x≈19%, y=102`.
- **Core readability:** `11-B` is best (clusters fan `x≈37–63%`, white wire bundles clearly legible); `11-C` is 2nd (`x≈36–64%`, but `live-docs (128/185)` sits directly over the middle of the core); `11-A` is 3rd (compressed `x≈42–57%`, green `e2e` cluster buried behind `tests + scripts + ... · 325`).
- **Dotted leader stems:** **Zero** in all three. *(Caution: in `11-B`, the solid 2 px vertical lines at `x=523–524, y=399–435` below `client (81/99)` and `x=684–685, y=390–415` below `live-docs (128/185)` are constant-luminance `rgb(121–138)` 3D dependency wires passing behind the opaque pills — not dotted stems.)*
- **Label overlap:** Zero pill-on-pill collisions, but pills sit on top of clusters/wires (`11-A`: `tests + scripts + ... · 325` covers `e2e`; `11-B`: `client` and `live-docs` sit over vertical core wires; `11-C`: `localView`, `live-docs`, and `tests + scripts` all sit atop core blobs).

#### `12` — Repo Root Structure After Orbit
- **Genuine matched orbits?** **Yes — all three.** All keep the unselected root view (`18 of 2,096 files shown · 93 groups, 192 alone`, `0 pins`, `Live-Documentation` breadcrumb) and orbit to a genuine underside/rear angle (no accidental 1-label selection). Note each reflects its own starting geometry (`12-B` matches `10-A`'s compact starburst; `12-A` matches `10-C`'s medium-long tentacles; `12-C` matches `10-B`'s giant octopus).
- **Which reveals the hidden side best?** **`12-C`** reveals the most information: all **7** folders (`docs · 28`, `packages · 700`, `.devcontainer · 4`, `tests · 1,147`, `.agents/skills/live-documentation · 2`, `.github · 7`, `scripts · 190`) are cleanly separated with zero depth pileup, exposing the `packages`/`scripts` overlap that was hidden in `10-B` — though its bloated grey sausage tentacles remain visually ugly (`y≈14–79%, x≈24–77%`). **`12-B`** has far cleaner geometry (compact starburst), but this orbit angle is zoomed too far out (`~75%` empty void), piles `packages · 700` + `tests · 1,147` + `docs · 28` together on the right (`x≈42–59%`), drops `.agents/skills/live-documentation · 2`, and leaves `packages · 700` touching a yellow wall aperture (`x≈61%, y≈54%`). **`12-A`** piles `packages · 700` and `tests · 1,147` together on the left, drops `.devcontainer · 4`, and floats `packages · 700` **`48 px`** left of its blob (`x=218–318` vs blob `x=366`) with zero leader stem.

#### `14` — eShop 3D Flow (`B` ≈ `C` > `A`)
- **1,006 alone files:** **Fixed.** Rendered as tiny (`~2–4 px`), dim, translucent pink/blue pinhole rings/dots forming a quiet background nebula — not opaque gumballs. *(Caveat: one remaining standalone `~32–45 px` opaque pink sphere sits right above the connected core in `14-A` at `x≈46%, y≈38%`, still drawing the eye like a stray gumball; in `14-B`/`14-C` it sits down at `x≈47%, y≈79%` out of the way.)*
- **Connected MVC/WebForms clusters readable?** **Yes** in `14-B` and `14-C`: both small wired subgraphs (`CatalogDBContext · 8 ↔ CatalogItem · 12` and `Global.asax · 11 ↔ ICatalogService · 11 ↔ MVCSolution · 3`) plus the 3 larger `CatalogItem` clusters are immediately legible. Weaker in `14-A`: the central wires cross into an X (`x≈40–50%, y≈53–57%`), `eShopLegacyMVCSolution · 3` label is missing (7 labels vs 8), and `eShopPorted / CatalogDBContext · 8` hovers far above its target.
- **`eShopModernizedWebForms / CatalogItem · 44` orphan check:** **Cleanly glued in all three (`A`, `B`, `C`).** Line 1 reads `eShopModernizedWebForms /`, line 2 reads `CatalogItem · 44` — no orphaned `· 44`. *(Minor polish issue: the outer pill box stays overly wide at `~280 px`, leaving large empty black flanks inside the rectangle.)*
- **Duplicate/near-identical anomaly (`14-B` vs `14-C`):** Same 3D layout and nearly identical camera (bottom pink blob centroid `(601.1, 631.2)` vs `(600.7, 632.6)`; right aperture shifted `3 px` left, `4 px` down; `mean_abs_diff = 2.72/255`). The only visible layout difference is `eShopLegacyMVC / ICatalogService · 11` sitting at `y=433–440` in `14-B` (clean gap below `MVCSolution · 3`) vs `y=408–416` in `14-C` (`25 px` higher, crowding the wire and shrinking vertical gap to `~15 px`). `14-B` edges `14-C` on that single pill (`15.2` vs `14.8`); both clearly beat `14-A` (`13.0`).

---

### 3. 12-Item Craft Checklist (`5 PASS` / `3 PARTIAL` / `4 FAIL`)

1. **`Read-only snapshot` chip height flush with row-2 search input (`ctrl-01`, `ctrl-02`, `ctrl-06`, `ctrl-09`) — `FAIL`**
   In all 4 PNGs, the search input (`x=200`) and `Path to...` input (`x=500`) span `y=59..91` (**`33 px`** tall), and the right-hand icon buttons (`x=1150`/`1200`) span `y=59..90` (**`32 px`** tall), whereas `Read-only snapshot` (`x=450`/`820`) spans `y=57..92` (**`36 px`** tall) — protruding **`2 px` above** and **`1 px` below** the search input.
2. **No stuck bright-white `:focus` rectangle around active breadcrumb leaf (`ctrl-09`) — `FAIL`**
   A solid **`2 px`** bright-white rounded rectangle (`rgb(201, 206, 216)` on `rgb(17, 17, 17)`, **CR `12.0:1`**) surrounds `forceGraphView.ts` at `x=386..509, y=6..41` (top border `y=6..7`, bottom border `y=40..41`, `756` pixels with lum `> 200`).
3. **Disabled `← →` arrows legible in light & dark mode (`ctrl-01`, `ctrl-02`, `ctrl-09`) — `PASS`**
   Peak contrast exceeds 3:1 in both themes: `ctrl-01` (bg `rgb(253,254,254)`): `←` `rgb(117,125,135)` (**`4.12:1`**), `→` `rgb(93,102,115)` (**`5.75:1`**). `ctrl-02` & `ctrl-09` (bg `rgb(17,17,17)`): enabled `←` `rgb(218,218,218)` (**`13.51:1`**), disabled `→` `rgb(141,147,170)` (**`6.19:1`**). *(Caveat: thin `1 px` stroke looks slightly faint visually despite solid peak RGB.)*
4. **`ctrl-09` middle breadcrumb collapsed to `…` AND header stats completely untruncated — `PASS`**
   Breadcrumb reads `Live-Documentation / … / views / forceGraphView.ts`. Stats read completely untruncated: `2,096 files, 14,111 references, 2,069 dependencies outside the scan · 86 of 2,096 files shown` (rightmost bright pixel `x=1253`, **`26 px`** right margin; `~185 px` gap between breadcrumb and stats icon).
5. **`ctrl-13` & `ctrl-16` breadcrumb and 3D root show `eshop-modernizing` and `bugnet` (NOT `folder`) — `PASS`**
   `ctrl-13` shows `eshop-modernizing` in both breadcrumb and 3D amber-bordered root pill. `ctrl-16` shows `bugnet` in the breadcrumb (Flow view intentionally has no 3D root pill; `plate-04` Row 8 confirms the 3D root pill reads `bugnet`).
6. **`ctrl-01` `hub` stub dot clears `payments` roof border cleanly; `sqlserver` two left squares & wires cleanly separated without grazing — `PARTIAL`**
   Zero overlap/grazing on both requested checks: `hub`'s stub dot (`x=709..716, y=386..392`) clears `payments`'s upper-left roof border (`(730,390)→(715,398)`) by **`~6–7 px`**, and `sqlserver`'s lower wire (`x≈799` at `y=474`) clears the upper square (`x=810..822, y=465..477`) by **`~10 px`**. However, the stub dot straddles `hub`'s own right vertical edge (`x=711`) and sits `1 px` from `hub`'s dashed green port (`y=386`), and `sqlserver`'s two `13×13 px` blue squares (`y=465..477` and `y=480..492`) are separated by only **`2 px`** vertically (`y=478..479`), with the lower wire entering the bottom corner (`y=489..491`) rather than the center.
7. **`ctrl-06` `github-actions` two green ports have zero X-crossing; `live-documentation` underside root strands look capped/tidy — `PASS`**
   `github-actions` upper-right port (`~457,360`) exits down-right (`y=365..370`) to `live-documentation`; lower-left port (`~446,368`) exits down-right (`y=373..384`) strictly below it to `github-pages` — **zero X-crossing** (`~7–10 px` separation). `live-documentation` has ~9 symmetric vertical strands (`y=269..284`) following the cube's V-base with subtle `~2 px` darker terminal caps *(caps are very tiny inside the drop shadow, but tidy and not ragged)*.
8. **`ctrl-02` inline pin square on `PaymentsController.cs` is calm; tiny `Get`/`Post` type badges are legible/crisp — `PARTIAL`**
   Inline active pin square on `Post` (`x=848..862, y=342..356`, `15×15 px`) is calm — muted `rgb(72,68,61)` fill, `rgb(176,180,187)` `1 px` border, `rgb(158,159,165)` glyph (**CR `3.67:1`**), not a glaring white slab (card header pin is an unboxed faint grey outline). However, among the `14 px`-tall type badges (`~5×5 px` glyphs), `Post`'s cyan `→` glyph (`rgb(85,144,170)` on `rgb(71,79,70)`) drops to **CR `2.41:1`** (below WCAG 3:1), vs `Get`'s cyan `→` (`3.60:1`) and `Post`'s green `←` (`5.00:1`). Edges are crisp, but the glyphs are borderline microscopic at 1×.
9. **`ctrl-09` `worldMap · 15` 100% opaque backdrop (no wire bleed) and `localView · 116` clearly legible — `PASS`**
   Both pills (`worldMap · 15` `y=289..311`, `localView · 116` `y=329..351`) have a **100% uniform `rgb(10, 10, 10)` interior** with zero bleed-through from crossing bright wires (`R=64–89` above/below `worldMap`, `R=100–146` above/below `localView`). Peak text is `R=178` on `R=10` (**CR `~9.3:1`**). *(Tiny nuance: `localView`'s `1 px` outer border at `y=329` is slightly translucent, brightening to `R=95` over wires.)*
10. **Dotted detached-label leader stems (`force-graph-leaders`) — `FAIL`**
    **None rendered/visible** across all 15 3D PNGs. Flat background pixel checks between detached pills and target hulls show zero stem pixels: `12-A` `packages · 700` (`48 px` gap, `x=320..361, y=380..499`: `0` pixels deviating `> 3` from `rgb(27–28)`), `ctrl-13` `Kubernetes · 24` (`43 px` gap: `0` pixels deviating `> 2` from `rgb(25)`), `10-A` `docs · 28` / `scripts · 190` / `packages · 700` (`0`), `11-A` `powershell-wires · 34` (`0`), `11-B` `oracle (24/32)` (`0`).
11. **Stacked floor contact shadows (`11`, `14`, `ctrl-16`) bounded with tonal separation, not pitch-black ink puddle — `PARTIAL`**
    Pitch-black `rgb(0)` crush is fixed (`min 40×40` avg luminance: `11-A = 17.1`, `11-B = 18.0`, `11-C = 17.0`, `14-A = 15.7`, `14-B = 21.3`, `14-C = 21.5`, `ctrl-16 = 16.7`; `0.0–2.9% < 12` inside floor; `14-A`'s `8.0% < 12` includes dark void outside the rotated floor edge). However, in dense Flow scenes the shadows still merge into a single wide, low-contrast charcoal cloud (`~5–7` RGB steps between `p5` and `p50`) with minimal per-cluster separation.
12. **Light shafts & wall apertures (`ctrl-09`, `10`, `11`, `ctrl-13`, `14`, `ctrl-16`) — `FAIL`**
    Muddy-brown diagonal streaks persist wherever apertures appear (`left-wall R-B p99`: `10-A = +8`, `11-A = +7`, `11-B = +5`, `11-C = +9`, `ctrl-13 = +6`, `14-A = +5`, vs clean `ctrl-09 = -3` and `ctrl-16 = -2`). Off-screen orphan beams enter with no visible doorway in `11-B` (`x≈19%, y=102`) and `14-A` (`x=0–15%, y=25–40%`). Doorway apertures are sliced against header `y=101` in `11-A` (`x≈46%`), `11-B` (`x≈31%`), `11-C` (`x≈68%`), and `ctrl-13` (`x≈23%`); grazing side-wall apertures collapse into bright vertical slivers in `11-B` (`x≈90–92%`) and `14-B`/`14-C` (`x≈97%`).

---

### 4. Top 5 Remaining Visual Defects (in the *Best* Tiles)

1. **Missing dotted leader stems (`#10`):** Floating labels up to `48 px` off-target cause genuine misattribution (`ctrl-13` `eShopModernizedNTier · 151` vs `img · 52`, `ctrl-16` `MIME_Entity · 77` vs `Administration (86/144)`, `11-B` `live-docs` vs `localView`, `10-C` `packages · 700` vs `tests · 1,147`), while solid white wires exiting behind opaque pills (`11-B` `client`, `live-docs`) falsely read as solid stems.
2. **Muddy-brown light shafts, orphan beams, and header-sliced doorways (`#12`):** Every frame with apertures shows dirty diagonal streaks (`R-B p99 = +5 to +9`), off-screen orphan beams (`11-B`, `14-A`), or apertures cut in half at `y=101` (`11-A/B/C`, `ctrl-13`). Removing them (as naturally happens in `ctrl-16`) immediately cleans up the backdrop.
3. **Header chrome regressions (`#1` & `#2`):** Permanently stuck `2 px` bright-white `:focus` box (`12.0:1`) on active breadcrumb leaves (`ctrl-09`, `plate-03` r3–4, `plate-04` r7) plus `Read-only snapshot` chip sticking `3 px` taller (`36 px` vs `33 px`) than adjacent row-2 inputs on every screen.
4. **High auto-framing / camera-angle variance:** Even excluding the worst candidate, `ctrl-09` slices its top membrane at `y=101`, `12-B` leaves `~75%` black void and piles `packages` onto `tests`, `plate-03` r3 `Mid_2` shrinks to `~15%×20%`, `plate-04` r7 `Right_3` clips both top and bottom, and `14-B`/`14-C` duplicate the same camera within `~1–4 px`.
5. **Minor sizing & contrast rough edges:** Over-wide `~280 px` 2-line pill border around `eShopModernizedWebForms / CatalogItem · 44` (`14-A/B/C`); `Post` cyan `→` badge dropping to `2.41:1` contrast inside a `14 px`-tall box (`ctrl-02`); `sqlserver` left squares spaced only `2 px` apart vertically (`ctrl-01`); `~32–45 px` stray standalone pink orb competing with the core in `14-A`; and ensure the compact root-file starburst (`10-A`) wins permanently over the grey sausage-tentacle brooms (`10-B`/`10-C`).

---

### 5. Overall Verdict

- **Best candidate (by blind labels only — rows were independently randomized):**
  - Across **lossless scenes**: **`10-A`** (by a huge margin over `10-C` and `10-B` because of the compact root starburst), **`11-B`** (widest core fan), **`12-C`** for hidden-side discovery vs **`12-B`** for clean membrane geometry (none wins outright), and **`14-B`** (barely ahead of near-identical `14-C`; both clearly ahead of `14-A`).
  - Across the **9 randomized plate rows**: `Left_1` placed 1st in Rows 2, 3, 6, 7, 8, 9 (6 rows); `Mid_2` placed 1st in Rows 4, 5 (2 rows); `Right_3` placed 1st in Row 1 (1 row). Because `ctrl-09` = Row 4 `Right_3`, `ctrl-13` = Row 5 `Right_3`, and `ctrl-16` = Row 9 `Left_1`, decode against `blind-key.json` using the row-by-row table above. Note the single biggest structural differentiator is the **compact root-file starburst** (`Row 1 Right_3` / `10-A` / `12-B`), which eliminates the sausage-tentacle broom completely (+4.4 to +8.7 points in Row 1).
- **Real leap over a typical cluttered 3D force graph?** **Yes on core legibility in Flow views (`14-B`, `ctrl-16`, `11-B`) and compact Structure (`10-A`, `Row 8 Left_1`)** — shrinking 1,006–1,524 alone files into quiet `2–4 px` translucent rings plus translucent enclosing membranes and 100% opaque `rgb(10,10,10)` label pills lets the wired architecture read immediately instead of collapsing into a hairball. **No on polish and consistency yet** — `4/12` craft checks failed (zero dotted leader stems, persistent light shafts + header-sliced apertures, stuck `2 px` white breadcrumb focus ring, `3 px`-too-tall snapshot chip) and framing still varies wildly (`6.5` to `16.5/20.0`). Closing those 4 failures plus tightening auto-framing bounds is what completes the leap.
</SYSTEM_MESSAGE>
