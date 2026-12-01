# Moonlit Ink holistic revision — three matched candidates

_Current as of 2026-12-01. Companion visual comparison for the owner's instruction on [2026-11-30 Turn 6](../../../../11/2026-11-30/2026-11-30.1.record.md#turn-6) ("holistic revision on Moonlit Ink") before switching `DEFAULT_PALETTE` in [palette.ts](../../../../../../../packages/explorer/src/client/palette.ts). Candidate A (Twilight Sapphire) is currently checked into `MOONLIT_INK`; `DEFAULT_PALETTE` stays `graphiteVivid` until the owner chooses among A, B, and C._

## Why a holistic revision was needed

The original `MOONLIT_INK` palette (from the 2026-11-25 trial) paired **warm ivory documents (`#fcecd2`)** with **lavender-violet tests (`#9c7ef5`)**. When [2026-11-30 Turn 5](../../../../11/2026-11-30/2026-11-30.1.record.md#turn-5) tried making it the default, the backing-marks browser check failed deterministically on Overview:

- The warm ivory documented edge hit **~14.5:1** contrast against the dark card ground, whereas the translucent lavender test ring reached **~2.65:1** — making the test ring less than a quarter as strong as the documented edge (`0.18×`, failing the `>= 0.90×` parity rule established on 2026-11-27).
- Under Machado protanopia and deuteranopia, lavender tests also collapse toward blue implementation/offering tones unless implementation is shifted far lighter (as in Candidate B's ice-periwinkle) or test shifts into the yellow-green range.
- Nudging one token breaks either overview parity, OKLab/CVD separation (`>= 15` full, `>= 8` protanopia/deuteranopia), or 3D marble identity.

## Comparison sheets (958 KB total across 4 JPEG sheets)

Every tile was rendered in the real Explorer with verified computed CSS custom properties (`--ground-page`, `--kind-implementation`, `--kind-document`, `--kind-directory`) and stitched 2×2 beside the current default (`Graphite Vivid`):

- [2D Reading — `packages/explorer/src/client`](moonlit-candidates-2d-reading.jpg) (285 KB)
- [2D Overview — test rings vs documented edges & closed cells](moonlit-candidates-2d-overview.jpg) (284 KB)
- [3D Connections — `types.ts` 1-hop, Tests + Related Docs ON](moonlit-candidates-3d-connections.jpg) (213 KB)
- [3D Structure — directory shells & kind distribution](moonlit-candidates-3d-structure.jpg) (176 KB)

## Token & metric comparison

All three candidates pass every check in [palette.test.ts](../../../../../../../packages/explorer/src/client/palette.test.ts) (23/23): OKLab identity separation `>= 15`, protanopia/deuteranopia `>= 8`, WCAG `>= 3:1` over page/card/3D grounds, linear-light 3D marble identity preservation across every connection count, `doc/sel >= 25`, `doc/wire >= 30`, `impl/test >= 28`, and Overview `ring >= 0.92× edge`.

| Token / Metric | Graphite Vivid (current default) | Candidate A — Twilight Sapphire *(recommended, in `MOONLIT_INK`)* | Candidate B — Moonlit Ice *(heritage ice-blue impl)* | Candidate C — Midnight Apricot & Violet *(deeper indigo-navy)* |
| --- | --- | --- | --- | --- |
| 2D Page / Card | `#18181a` / `#232326` | `#13151b` / `#1d2028` | `#13151b` / `#1d2028` | `#0f1422` / `#1b2337` |
| 3D Space Ground | `#0c0d10` | `#070a12` | `#070a12` | `#050814` |
| Offers / Uses Wires | `#5ed6f7` / `#50f2a8` | `#52d4fb` / `#48f2a8` | `#009cf2` / `#34f6b8` | `#4ed2ff` / `#34f6b8` |
| Implementation | `#008dfe` (electric blue) | `#0486fc` (twilight sapphire) | `#b8ddff` (ice-periwinkle) | `#0480fe` (cobalt) |
| Test & Test Ring | `#80b83a` | `#84be36` (fresh meadow) | `#74b61c` (vivid meadow) | `#84c026` (meadow leaf) |
| Document & Doc Edge | `#a95ec9` | `#ad58c2` (moonlit amethyst) | `#a654bc` (amethyst) | `#c87024` (warm apricot) |
| Directory | `#c66a08` | `#c46806` (warm amber) | `#c66806` (warm amber) | `#a454c4` (royal violet) |
| Asset | `#fe4986` | `#fc4686` | `#f24486` | `#f83e88` |
| Selection / Changed | `#c9ced8` / `#ffe638` | `#dfe5ef` / `#ffe638` | `#dfe5ef` / `#ffe638` | `#e2eaf6` / `#ffe83c` |
| OKLab `doc / sel` | `35.4` | `35.8` | `37.2` | `34.0` |
| OKLab `doc / wire` | `43.2` | `43.3` | `44.8` | `39.3` |
| OKLab `impl / test` | `33.2` | `34.9` | `28.2` | `37.4` |
| Overview Ring vs Edge | `3.97:1` vs `3.79:1` (`1.05×`) | `4.13:1` vs `3.84:1` (`1.08×`) | `3.86:1` vs `3.58:1` (`1.08×`) | `4.17:1` vs `4.32:1` (`0.96×`) |

## Visual judgment

- **Candidate A — Twilight Sapphire (recommended):** Preserves Moonlit Ink's exact cool nocturnal surfaces (`#13151b` / `#1d2028` / `#070a12`) and crisp silver selection while giving balanced green test rings and amethyst documented edges at Overview (`1.08×`). In 3D Connections and Structure, sapphire implementation spheres separate cleanly from white connection wires and silver-blue shells, and readers switching from Graphite Vivid do not have to re-learn file-kind colours.
- **Candidate B — Moonlit Ice:** Keeps the heritage frosted ice-periwinkle implementation colour (`#b8ddff`) from the original Moonlit Ink trial. Visually unmistakable in 3D Structure where frosted spheres stand apart from Graphite Vivid, with balanced 2D Overview marks (`1.08×`). Trade-off: in 3D Connections, bright ice-blue spheres sit closer in luminance to white connection wires than sapphire does, and `impl/test` OKLab margin is narrower (`28.2` vs `34.9`).
- **Candidate C — Midnight Apricot & Violet:** The only candidate whose 2D cards immediately read as deep indigo-navy rather than charcoal; warm apricot documented edges contrast crisply against green test rings on navy cards, and violet 3D directory shells/wires read as one coherent nocturnal theme. Trade-off: changes document and directory kind colours relative to Graphite Vivid and gives 2D cards a stronger blue tint.
