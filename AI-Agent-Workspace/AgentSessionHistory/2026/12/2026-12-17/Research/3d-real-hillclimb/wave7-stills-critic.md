# Wave 7 Stills & Mobile Visual Audit (`635b5278`)

17 Lossless PNGs (strictly from pixels + stdlib RGB/WCAG luminance checks; no Memory/history/JSON read).

Score summary:
1. KC scroll fade, thin scrollbar & light drawer (`d04`, `m04`): **PARTIAL**
2. Mobile scroll fades, `m01` book button & contrast (`m01`, `m02`, `m03`): **PARTIAL** (**FAIL** on `m03` wire contrast)
3. Scanner home (`d01`): **PASS**
4. Dark World Map (`d03`): **PASS**
5. Paper 3D (`d05`): **PARTIAL**
6. 2D `.type-badge` borders (`02`): **PASS** (razor-thin / subpixel-split caveat on `Post` green)
7. 3D focused directional `□`/`○` endpoints & entry wire contrast (`03`): **FAIL**
8. 3D Hybrid Structure (`10`, `13`, `15`) & Flow (`11`, `14`, `16`): **PARTIAL**

---

### 1. KC bottom scroll fade, thin scrollbar & light drawer (`d04`, `m04`) — PARTIAL
- `d04` light drawer: **PASS**. Matches light shell (`#fdfefe` header, `#ffffff` body, `#8d95a1` outer border at `x=816..1273, y=106..793`, floating with `8 px` `#95979b` top scrim gap and `6 px` right/bottom margins). `Copy for agent` is `#0f141b` on `#e3e6eb` (`14.77:1`).
- `d04` zero upward shadow bleed at `y=94..96`: **PASS**. `y=90..96` is uniformly `#fdfefe` across `x=400..1270` (`diffs=[]`) and `y=97` is uniformly `#c3cad4` — pixel-identical to `d02`.
- Bottom scroll fade (`d04`, `m04`): **PASS**.
  - `d04`: `Left out by configuration exclude` (`y=721..732`) is `#0f141b` (`18.48:1`); `History` fades smoothly from `#b9bbbc` (`1.93:1`, `y=772`) to `#ebecec` (`1.18:1`, `y=780`). Inner card border (`x=1258`) fades `#c3cad4` (`y=748`) -> `#ffffff` (`y=784`).
  - `m04`: `Contracts.csproj` fades `#aaaeb7` (`y=806`) -> `#717379` (`y=817`); `Contracts` fades `#464648` (`y=822`) -> `#323235` (`y=829`) -> `#232326` (`y=830`). Card border (`x=375`) fades `#2f2f34` (`y=800`) -> `#232326` (`y=836`).
- Thin right-edge scrollbar (`d04`, `m04`): **FAIL**. Completely absent in both screenshots (`0` non-`#ffffff` pixels in `d04` `x=1259..1272`; flat `#232326` in `m04` `x=377..389`).
- `m04` touch targets `>= 44 px`: **PASS**. `Copy for agent` spans `y=182..225` (`44 px`). `Open history (.fpk)` spans `y=433..476` (`44 px`, `#c9ced8` fill). Note: `Open history (.fpk)` sits only `4 px` below `none (not included in this snapshot)` descenders (`y=428`, gap `y=429..432`), visually colliding with the `History` row.

### 2. Mobile scroll fades, `m01` book button & contrast (`m01`, `m02`, `m03`) — PARTIAL
- `m01` top-left book button: **PASS** on size/origin (`44×44 px`, `x=8..51, y=170..213`). Minor alignment: `.world-tools` capsule is `50 px` tall (`y=170..219`), so the `44 px` book button is top-aligned (`3 px` off vertical center).
- `m01` `.world-tools` capsule, dividers & fade: **PASS**. Clean `#fcfcfd` capsule (`x=60..381, y=170..219`), `20 px` dividers, smooth right-edge fade. Adjacent: (a) capsule bottom border (`y=219`) touches white board (`y=220`) with `0 px` gap; (b) `IPsec tunnel · declared` (`6.01:1`) starts `3 px` from `hub` dashed green circle, sits over the tunnel loop, and spills `~72 px` past the right board edge.
- `m02` bottom toolbar right-edge fade, `2D` active pill (`11.77:1`), `"Gateway/Web.config"` subtitle (`7.02–8.47:1`): **PASS**.
- `m03` bottom toolbar right-edge fade: **PASS** (no `1 px` sliver).
- `m03` dark-3D wires `>= 3.0:1`: **FAIL**. `Web.config -> HubProxy.cs` `1.99:1–2.21:1`; `GatewaySettings.cs -> Web.config` `2.22:1–2.56:1`.

### 3. Scanner home (`d01`) — PASS
- Folder-plus emblem: `50×50 px` white disc, `#0f141b` glyph (`18.48:1`).
- Trust card balance: `420 px` wide centered on `639.5`, balanced 4+4 headline, muted note `4.84:1`.
- Button hierarchy (`36 px` tall): `Choose folder` (`18.48:1`), `Open saved scan (.fpk)` (border `3.96:1`, text `13.11:1`), `Browser folder dialog` (border `3.28:1`, text `5.77:1`).

### 4. Dark World Map (`d03`) — PASS
- Board `#232832` vs `#0b0d11` sky = `1.32:1`, rim `3.45–3.50:1`, smooth `~36 px` drop shadow, `GITHUB`/`LOCAL` balanced, dashed virtual pieces `5.38:1`, `w-moon` `5.07:1`.
- Minor: top board apex (`y=194..202`) slices directly through `·` of `repository · 2,095 files` under `live-documentation`.

### 5. Paper 3D (`d05`) — PARTIAL
- `Save Copy`: **PASS** (`7.45:1` text, `6.59:1` border).
- Dotted leader stems: **PASS** (`5.38–6.43:1`).
- Nested translucent skins: **PASS** (clean, light, not milky plastic).
- Containment wires: **FAIL** (`1.42:1–1.97:1`).
- Bottom bar outer border `>= 3.0:1`: **FAIL** (`2.93–2.96:1` over right floor, `2.45–2.50:1` over floor creases, `2.07–2.14:1` subpixel `.5 px` split on vertical edges from odd `417 px` width; `0 pins` remains `#cfc8ba` = `1.20–1.37:1`).
- `0 px` header jump at `y=97`: **PASS**.
- Compact upper-arc root starburst (no grey tentacles): **FAIL** (18 loose root files still radiate in a full 360-degree starburst wrapped in grey translucent metaball tubes).

### 6. 2D `.type-badge` borders (`02`) — PASS (subpixel-split caveat)
Every straight edge's peak pixel clears `>= 3.0:1`; `Post` green `←` (`13×13`) is slightly smaller than `Post` cyan `→` (`18×14`) and splits `.5 px` on bottom/left (`3.00–3.28:1` vs `7.33–7.92:1` top/right).

### 7. 3D focused directional `□`/`○` endpoints & entry wire contrast (`03`) — FAIL
- 6 of 7 visible markers sliced in half by depth-testing against their spheres (`)`, `]`, `⊓`, `[`, `(`, `∪`). Only `Contracts · 2` `□` is intact (`8×8 px`) because it sits in open space on the metaball neck.
- Entry wires: `Payments -> HubProxy` `1.55–2.67:1` (**FAIL**), `Payments -> Contracts` `1.55–1.87:1` (**FAIL** — dimmer than adjacent `2.34–2.46:1` room floor edge), `Payments -> GatewayClient` `3.95–4.16:1` (**PASS**), `Payments -> GatewaySettings` `5.12–5.23:1` (**PASS**).

### 8. 3D Hybrid Structure (`10`, `13`, `15`) & Flow (`11`, `14`, `16`) — PARTIAL
- `10` & `13` (Structure): loose root files still encased in grey translucent metaball tentacles/tubes; `13` wraps 360° with `eShopLegacyNTier · 158` overlapping `eShopLegacyWebFormsSolution`.
- `11` (Repo Flow): 7 mixed-community pills have `3 px` dash / `2 px` gap + crisp 3-node glyph, but dashed border (`1.69:1`) vs solid (`1.97:1`) is barely distinguishable at 100% scale; `e2e (140/183)` right end clips `localView` wire bundle (`x=645..670`).
- `14` (`eShop` Flow — 5 labels only): **FAIL** — zoomed in too tightly around the 2 connected pairs, slicing 4 outer clusters off the viewport edges, and leaving 3 prominent unwired clusters unlabeled.
- `15` & `16` (`BugNET`): `15` has clean hierarchy (`src · 2,690`), 4 loose root files form 4-armed grey metaball octopus; `16` slices 2 top clusters (`y=100`) and stamps `BugNET.Entities + ... · 112` over an unlabeled far-left cluster.

### 9. Top 8 remaining concrete visual/UX defects
1. 3D directional `□`/`○` endpoint markers depth-clipped in half by their spheres (`03`, `m03`).
2. 3D entry wires drop below `3.0:1` — dimmer than the room's own floor edge (`03`, `m03`).
3. Flow-mode camera framing and label placement break on `eShop` (`14`) and `BugNET` (`16`).
4. Thin right-edge scrollbar is completely missing in both KC drawers (`d04`, `m04`).
5. Grey translucent lollipop tentacles around root files remain across all 4 Structure frames (`d05`, `10`, `13`, `15`), plus faint containment wires in Paper 3D (`d05`, `1.42–1.97:1`).
6. Paper 3D (`d05`) bottom-bar and `0 pins` borders still fail `3.0:1`.
7. Unlabeled floating amber rectangles on 3D room walls (`d05`, `10`, `11`, `13`, `15`).
8. Mixed-pill border contrast & overlapping `e2e` pill (`11`), plus tight chrome/badge polish gaps (`m01`, `m04`, `02`, `d03`).
