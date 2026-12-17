# Wave 6 Mobile & Themes Blind Visual Verification (`1cc13fad`, 2026-12-17)

Fresh disposable Neon verifier (`1cc13fad-f53c-483e-ba06-a0af8996502b`) auditing 9 lossless PNGs (`816 KB`) in `dist/.tmp-w6-audit/` after Wave 6 (including the **first real** dark World Map `d03` and Paper light 3D `d05`).

> **Root architectural notes:** (a) In `d05`, the outer bottom bar is centered at `x=619.0` (`-20.5 px`) because `2D | 3D` itself is pinned to exact viewport midpoint `x=640.0` (`0.0 px` toggle shift). (b) In `d05`, the floating amber rectangle is a real 3D `Chamber` exterior doorway aperture under DoF. (c) `export` (PDF) is currently World Map / 2D only, and in 2D/3D the palette switcher lives inside the bottom `Key` popover (`#frame-key`).

---

### 1. Verification of Targeted Polish Fixes

- **`d01-scanner-home.png` (Scanner home, dark) — `PASS` on all 6 checklist items (2 adjacent defects remain):** stuck `1 px` `0`-radius box gone; `40 px` clean gap to title; exact centered `center_x = 640.0`; `Choose folder` `152×40 px` `20 px` below tray; bottom secondary buttons `36 px` (`#3f3f46` border `1.70:1`, `#cccccc` label `11.04:1`); trust copy balanced with no orphan (`15.67:1` / `9.76:1` / `5.10:1` / shield `10.90:1`). *Remaining:* dark `#0f141a` folder-plus icon collapses to `1.19:1` on the `#242426` dark tray floor; `480 px` trust card has `146 px` empty right space vs `49 px` left.
- **`d02–d05` Desktop Row 2 — `0 px` step across all 4 views (`PASS` alignment):** Row 1 divider `y=48`, Row 2 divider `y=97`, every visible control spans `y=[57..88]` (`32 px`). `Scan` has `6 px` gap after `Save Copy` vs `12 px` elsewhere. In `d05`, `Save Copy` (`#0066af` on `#cbd1cf`) drops to **`3.85:1`** (fails AA `4.5:1`).
- **`d04-repo-kc.png` (Desktop KC over light World Map) — `FAIL` (overflow & drawer theme):** Header stays light (`PASS`), dimmed scrim `#95979b` (`PASS`), disambiguated `Left out by Git ignore rules (files)` / `(folders)` (`PASS`), `"unsupported 35"` on one line (`PASS`), calm secondary `Copy for agent` `109×28 px` (`PASS`). *Fails:* KC drawer itself remains dark (`#111111`/`#232326`) over light header/map, and its top drop shadow bleeds `3–4 px` onto the light header (`y=94..96`); **zero scrollbar and zero bottom fade** (`Open history` bright button sliced to a `5 px` strip at `y=788..792`). Also note `Unsupported 33` vs `unsupported 35`.
- **`m04-kc.png` (Mobile KC, dark) — `PARTIAL`:** Full-screen edge-to-edge (`PASS`), hairline at `y=68` (`PASS`), `By directory` / `By extension` `332×46 px` with right-aligned counts (`PASS`). *Fails:* zero scrollbar and zero bottom fade (`"Contracts"` sliced in half at `y=843` at `5.22:1`); `Copy for agent` `109×28 px` and `Open history (.fpk)` `332×40 px` (`< 44 px`).
- **`m01-world.png` (Mobile World Map, light) — `PARTIAL`:** `?` `44×44` flush-right above `0 pins` (`PASS`), `Search` unclipped (`PASS`), `Read-only snapshot` `44 px` flush (`PASS`), single-row `44×44` toolbar. *Fails:* 7th toolbar button peeks `12 px` with no scroll fade; toolbar overlaps top rim of tilted white board with bare `44 px` separators; top-left book button (`Read Payments estate`) is `32×32 px` at `x=6` (`12 px` short, `2 px` left); `IPsec tunnel · declared` collides with `hub`'s port ring and spills `23 px` right onto `#e3e6eb`; `gateway` crosses its wire.
- **`m02-2d.png` (Mobile 2D, dark) — `PARTIAL`:** `44 px` tall toolbar/zoom/pin controls (`PASS`), `?` `44×44` `10 px` clear above `y=716` divider (`PASS`), inline pin/`···` `3.46:1` / `3.28:1`. *Fails:* `3D` is hard-clipped at `x=381` with no scroll fade; `"Gateway/Web.config"` subtitle `#939393` on `#2f2f33` = **`4.34:1`** (`< 4.5:1`); active `2D` outline matches active document toggle.
- **`m03-3d.png` (Mobile 3D, dark) — `PARTIAL`:** `44 px` tall toolbar (`PASS`), stray `2 px` white sliver beneath header **gone** (`PASS`), `Gateway/Web.config` label **`14.37:1`** (`PASS`). *Fails:* next icon after `3D` sliced to `1 px` sliver at `x=380` (no scroll fade); dark-3D wires peak at **`2.27:1`** near `HubProxy.cs` (`< 3.0:1`).

---

### 2. First Full Critique: `d03-repo-night-world.png` (Dark World Map)
- **Strong:** Header switches cleanly to dark `#111111` (`0 px` jump), crisp 3-face shading on `live-documentation`, dashed wireframe pieces `4.11:1`, bright mint-green (`12.48:1`) and cyan wires/ports, tasteful crescent moon (`#80858a`) on banding-free `#0b0d11` sky, crisp `Dark board (D)` tooltip (`14.43:1`).
- **Weakest:** Crushed depth — board fill `#14171d` vs sky `#0b0d11` = **`1.08:1`**, board rim `#272f3f` = **`1.29:1`**, `GITHUB` zone `#17202c` = **`1.09:1`**, `LOCAL` zone `#212327` = **`1.14:1`**, `?` rim `1.25:1`. Only 3 tiny `2×2 px` specks near the moon (`1.17–1.82:1`). Grounding shadows under `web-tree-sitter`/`grammars` disappear on `#212327`. Duplicate dark-mode moon toggle `44 px` below header half-moon appearance toggle.

### 3. First Full Critique: `d05-repo-3d-paper.png` (Paper Light 3D)
- **Strong:** Cohesive warm parchment palette (`#ede9e0` corners, `#f1eee5` right wall, `#e6e1d6` floor), crisp opaque label chips (`#fffefb` / `#2a2824` = **`14.59:1`**), pleasing sphere saturation and nested hulls, `0 px` header jump (`#e3ded3`).
- **Weakest:** **`Save Copy` `#0066af` on `#cbd1cf` = `3.85:1`** (fails AA `4.5:1`); dotted leader stems `#928f87` vs `#f1eee5` = **`2.78:1`** (`< 3.0:1`); thin light-grey wires washed out against `#ece8df`/`#f1eee5` and close in tone to room corner crease lines; `Live-Documentation` sits over central origin tangle and `.github · 7` overlaps hub/wires; 3rd bottom button carries a `2 px` solid `#1d1b18` focus ring (`41×38 px`); bottom bar outer border `#cfc8ba` vs `#e6e1d6` ≈ `1.2:1`.

---

### 4. Top 8 Remaining Defects
1. Missing scrollbars/bottom fade + hard-clipped content in Knowledge Center (`d04`, `m04`).
2. Dark KC drawer over light World Map/header + `3–4 px` upward shadow bleed (`d04`) + `Unsupported 33` vs `unsupported 35`.
3. `export` and appearance/theme toggle consistency across views (`d05`, `m02`, `m03`) + duplicate moon toggle in `d03`.
4. Hard-clipped mobile horizontally scrollable bottom toolbars with zero right-edge fade (`m02`, `m03`).
5. Sub-`44 px` mobile touch targets: `m04` `Copy for agent` (`28 px`) & `Open history` (`40 px`); `m01` top-left book button (`32×32 px`, `x=6`).
6. WCAG contrast failures: `d01` folder-plus icon (`1.19:1` on dark tray floor), `m03` dark-3D wires (`2.27:1`), `d05` `Save Copy` (`3.85:1`), `d05` dotted stems (`2.78:1`), `m02` card subtitle (`4.34:1`).
7. Mobile World Map `IPsec tunnel · declared` / `gateway` label collisions and toolbar overlapping top rim of tilted board (`m01`).
8. `d05` Paper 3D `2 px` focus ring on 3rd bottom button & faint bar/wire borders.
