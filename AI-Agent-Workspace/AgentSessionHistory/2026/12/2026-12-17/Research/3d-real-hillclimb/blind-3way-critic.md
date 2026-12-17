# Blind 3-Way Variant Visual Critique (`f6c0efbf`, 2026-12-17)

_Independent zero-Memory, zero-code blind critic (`f6c0efbf-17bf-434c-8af2-ff0011b27590`, Gemini 4 Neon XHigh). Read ONLY `plate-03-blind-repo.jpg`, `plate-04-blind-eshop-estate-bugnet.jpg`, and 12 anonymized lossless `1280×800` PNGs (`10`, `11`, `12`, `14` × `{A,B,C}`, ~4.8 MB total). Withheld `blind-key.json`, all labeled plates, and `meta.json`._

## Unblinded Summary (Root key decoded from `dist/.tmp-compare/plates/blind-key.json`)

| # | Plate / Scene | Blind 1st > 2nd > 3rd | Unblinded 1st > 2nd > 3rd | VarA | Control | VarB |
|---|---|---|---|---:|---:|---:|
| 1 | `plate-03` R1: Repo Root 3D Structure (`10`) | `Mid_2 > Right_3 > Left_1` | **Control > VarA > VarB** | 10.5 | **11.0** | 7.0 |
| 2 | `plate-03` R2: Repo Root 3D Flow (`11`) | `Mid_2 > Left_1 > Right_3` | **VarA > Control > VarB** | **11.5** | 10.0 | 8.0 |
| 3 | `plate-03` R3: Repo `forceGraphView` 3D Flow | `Left_1 > Mid_2 = Right_3` | **VarA > VarB = Control** | **14.0** | 12.0 | 12.0 |
| 4 | `plate-03` R4: Repo `forceGraphView` 3D Structure | `Mid_2 > Left_1 = Right_3` | **VarA > VarB = Control** | **12.5** | 9.5 | 9.5 |
| 5 | `plate-04` R1: eShop 3D Structure (`13`) | `Mid_2 > Right_3 > Left_1` | **VarA > Control > VarB** | **12.0** | 10.0 | 8.0 |
| 6 | `plate-04` R2: eShop 3D Flow (`14`) | `Mid_2 > Right_3 > Left_1` | **VarB > VarA > Control** *(all fail)* | 6.5 | 6.5 | **7.0** |
| 7 | `plate-04` R3: Estate Gateway 3D Flow (`04`) | `Right_3 > Mid_2 > Left_1` | **VarB > Control > VarA** | 11.5 | 13.0 | **13.5** |
| 8 | `plate-04` R4: BugNET 3D Structure (`15`) | `Left_1 > Right_3 > Mid_2` | **VarB > Control > VarA** | 11.0 | 13.0 | **15.0** |
| 9 | `plate-04` R5: BugNET 3D Flow (`16`) | `Mid_2 > Left_1 > Right_3` | **VarA > Control > VarB** | **10.5** | 10.0 | 8.0 |
| | **Total (out of 180.0)** | | **Wins: VarA 5 · VarB 3 · Control 1** | **100.0** | **95.0** | **88.0** |

*Lossless `12` (`blind-hi` key: `A = VarA`, `B = VarB`, `C = Control`): `VarA > Control > VarB` — both `Control` and `VarB` had a centered folder balloon accidentally selected by the orbit drag (`scripts · 190` in `VarB`, `packages · 700` in `Control`), dimming the rest to ~15–20% and hiding 7 labels.*

## Key Blind Findings (condensed from delivered report of `f6c0efbf`)

1. **No candidate is dramatically better yet** because the largest flaws are shared renderer/camera/labeler issues:
   - Symmetrical 3D "alone"-dot snowglobe burying connected cores (`11`, `14`, `16`; `14` is `6.5–7.0/20` across all three — `VarA` shrunk the core to a `~66×16 px` sliver while thinning the shell).
   - **Zero visible leader lines** on detached label pills (`packages · 700` over `tests`, `.agents/... · 2` over `scripts`, `e2e`/`live-docs` appearing swapped).
   - Major folders dropped while tiny ones stay (`VarB` `10` dropped `scripts · 190` keeping `.agents/... · 2`; `VarA` `13` dropped `eShopLegacyNTier · 158` keeping `ACI · 4` and `VM · 9`).
   - **Structure framing & `VarA` fan trade-off:** `Control` `10` sits tiny (`23%×32%`) with `30.6%` top void; `VarA` `10` has best silhouette/scale (8 labels) but slices `tests · 1,147` off at the `y=13.4%` header, creates a jagged gray metaball broom on ~10 single root files, and wastes 75% width on BugNET `15` (where `VarB` scored `15.0/20`, the highest single score, with a horizontal `src · 2,690` — `folder` — `Logos · 6` spread).
   - **Orbit-drag accidental selection (`12`):** Dragging across a centered balloon selected/dimmed/zoomed `scripts · 190` (`VarB`, with its `[folder | crosshair | ...]` bar directly covering the blob center) and `packages · 700` (`Control`).
   - **Typography & lighting:** Orphan `· 44` wrap on `eShopModernizedWebForms / CatalogItem` in all 3; dim unfocused neighbor labels (`04`, `08`); pitch-black floor shadow puddles (`x≈43–79%, y≈71–100%`) in all `11`/`14`/`16`; clipped gold wall sconces at `y=13.4%`.
