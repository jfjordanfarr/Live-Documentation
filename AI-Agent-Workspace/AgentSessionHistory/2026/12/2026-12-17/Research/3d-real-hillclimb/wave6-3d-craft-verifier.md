# Wave 6 3D & Craft Blind Visual Verification (`f0fa58a6`, 2026-12-17)

Fresh disposable Neon verifier (`f0fa58a6-9a70-4c1a-8de0-87f558342d49`) auditing 10 lossless `1280×800` PNGs (`Control/01, 02, 03, 06, 10, 11, 13`, `VarA/10, 11, 14`) after Wave 6 (**`0 FAIL`s: `4 PASS`, `2 PARTIAL`, zero new regressions**).

---

### Summary
1. **World Map Row-2 `32 px` flush alignment (`Control/01`, `Control/06`):** **`PASS`** — `Search`, `Read-only snapshot`, `share`, `export`, and appearance toggle all span `y=57..88` (`32 px`), uniform `12 px` gaps, divider exact `y=97` across all 10 PNGs (**`0 px` header jump**).
2. **2D viewport programmatic `:focus-visible` ring (`Control/02`):** **`PASS`** — **`0`** bright focus-ring pixels anywhere on the perimeter (`2560/2560` exact `#1e1e1e`).
3. **2D `Post` cyan `→` badge border & glyph (`Control/02`):** **`PARTIAL`** — glyph `#64c8ff` **`6.15:1`** (`5.78–6.35:1` vs warm row); top/right/left `1 px` borders **`3.31–3.69:1`**; only subpixel-AA bottom edge `#4c8aab` slips to **`2.93–2.98:1`** (`0.02–0.07` below `3.0:1`) against the warmer left half of the row gradient.
4. **3D same-name file & pinned-symbol disambiguation (`Control/03`):** **`PASS`** — focused pill (`348×28 px`) renders `Gateway/Controllers/PaymentsController.cs · Post` + pin icon on a **single line**, zero wrapping/clipping, `8 px` gap from sphere, `267 px` right margin. *(Scope note: `Web.config` not present in frame.)*
5. **Dotted leader stem occlusion (`Control/13` `img · 52`, `VarA/10` `scripts · 190`):** **`PASS`** — `Control/13` `img · 52` placed cleanly above the pink hull with 3 unobstructed vertical dashes straight to the rim (zero occlusion behind `eShopModernizedNTier · 151`); `VarA/10` `scripts · 190` renders 2 crisp dashes (`4.45:1` / `4.04:1`) across its `8 px` gap.
6. **3D wire visibility & shadow separation (`Control/03`, `Control/11`, `VarA/11`, `VarA/14`):** **`PARTIAL`** — Flow wires clearly legible (`Control/11` **`6.08–11.49:1`**, `VarA/11` **`5.12–12.95:1`**, `VarA/14` **`4.47–7.20:1`**); **zero** resting light shafts; **zero** hard-sliced doorways at `y=97` (fade cleanly to flat wall by `y=114`). *Weak spot:* `Control/03` single-edge entry-focus wires (`Payments -> HubProxy` **`1.74:1`**, `Contracts` **`2.08–2.46:1`**, `GatewayClient -> Payments` **`2.91:1`**) share the same neutral grey hue and luminance as room wireframe seams (`1.60–2.18:1`).
7. **`Control` vs `VarA` delta (`10`, `11`, `14`):** Slight edge to `VarA` on `10` (cleaner branch separation, 7 vs 8 labels, dropping `.agents/skills/live-documentation · 2`) and `11` (both keep `client (112/148)`; `VarA` moves `e2e` clear of central wires, 10 vs 11 labels, dropping `shelf · 66`).

### Top 3 Remaining Defects
1. `Control/03` dim single-edge entry wires (`1.74–2.91:1`) matching neutral grey room wireframe seams (`1.60–2.18:1`).
2. Label-over-doorway (`Control/13` `eShopLegacyMVCSolution · 283`, `VarA/14` `CatalogItem · 31`) and label-over-wire (`Control/11` `e2e`, `VarA/11` `live-docs`) overlaps.
3. Subpixel-dimmed `1 px` badge borders in `Control/02` (`2.77–2.98:1` on bottom/split edges vs warm row gradient).
