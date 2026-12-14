# 3D Flow Semantic Electron Density vs. Resting Wires Trial (`A / B / C / D`)

_December 14, 2026 · Locked-camera, locked-layout matched comparison on `day/2026-12-14` (`e3cce4d0f` baseline + reversible trial hook, default `"a"` unchanged)._

## Question Tested

In [Turn 14](../../2026-12-14.1.record.md#turn-14-2026-12-14t185948z), the owner asked what electron density should encode quantitatively in the 3D Local Map (inbound hub density, multi-symbol bond thickness vs. 1-symbol reaching blebs) and how far electron density can replace resting wires. Every scene below was settled **once** and captured on the exact same frozen sphere coordinates and locked camera across variants:

| Variant | Node Halo | Edge Bond Geometry (3D Flow only) | Intra-Group Resting Wires |
| --- | --- | --- | --- |
| **A (Baseline)** | Uniform Slice 1 padding | Uniform capsule neck | Full shipping resting wires |
| **B (Bond Strength)** | Uniform | `refCount >= 2` covalent tunnel (`0.72 + 0.28 * log2(refCount)` capped `1.65×`); `refCount === 1` opposing Nyquist-safe reaching blebs across open gaps | Hidden (hover, pin, active path, and inter-group/shell wires kept) |
| **C (+ Inbound Halo)** | `inDegree === 0` lean `0.68×`; `inDegree >= 1` swells up to `2.05×` via `0.86 + 0.34 * log1p(inDegree) + 0.15 * log1p(inboundRefs)` | Same as **B** | Hidden (same as **B**) |
| **D (+ Whispered Wires)** | Same as **C** | Same as **B** | Ultra-quiet whispered hairlines (`alpha = 0.105`, `0.72×` width) |

## Real Scene Distributions & Build Times (`1` WebGL Draw Call)

| Scene | Visible Graph | `refCount` Spread | Top Inbound Hubs (`inDeg`, `inRefs`) | Build Time |
| --- | --- | --- | --- | --- |
| **C Rosetta** (Dark) | `12` files, `22` edges | `1..4` (`9/22 = 41%` are `1`-ref; `13` are `>= 2`) | `models.h (5, 15)`, `processor.h (4, 12)`, `helpers.h (3, 11)` | `8.6–26.0 ms` |
| **Estate Whole** (Dark) | `38` files, `65` edges | `1..4` (`34/65 = 52%` are `1`-ref; `31` are `>= 2`) | `PaymentRequest.cs (6, 12)`, `PaymentQuery.cs (6, 11)`, `PaymentResult.cs (5, 15)` | `13.1–20.8 ms` |
| **`engine/history` Hub** (Dark & Paper) | `32` files, `73` edges (`20` code files in close-up) | `1..20` (`25/73 = 34%` are `1`-ref; `23` are `>= 4`; `format.ts ↔ sequence.ts = 20`, `derive.ts/queries.ts ↔ shape.ts = 8`) | `shape.ts (14, 50)`, `format.ts (12, 52)`, `sequence.ts (9, 38)`, `rows.ts (7, 42)` | `6.4–26.6 ms` |

## What the Eye Sees (Cold Review)

- **C Rosetta (`c-rosetta-{A,B,C,D}.png`):** In **A**, `compile_commands.json`'s 1-ref metadata edges draw two thick tubes across to `helpers.c` and `test_helpers.c`, masking the architecture. In **B / C / D**, those recede and the true covalent waist through `processor.c → helpers.h` reads immediately.
- **Estate Whole (`estate-whole-{A,B,C,D}.png`) — decisive `C` vs `D` trade-off:** Hiding internal resting wires completely (**B / C**) splits the bottom-right 6-file `.sln`/`.csproj` island (all `1`-ref ties) and the middle 3-file chain into disconnected floating teardrops that misstate connectivity. **D** restores honest connectivity with gossamer hairlines while letting the fused covalent highway dominate.
- **`engine/history` Overview, Close-Up & Paper (`repo-hub-{A,D}.png`, `repo-hub-closeup-{A,D}.png`, `repo-hub-paper-{A,D}.png`):** In **A**, peripheral `1`-ref callers (`contact-sheet.ts`, `directories.ts`, `nodeSource.ts`) pull heavy uniform trunks out of the `history` core. In **D**, they become clean reaching teardrops anchored by whispered hairlines while `shape.ts` swells into a dense provider cloud—legible on both dark `Graphite Vivid` and `Paper`. The legacy convex wrapper around `explorer/src · 25` sitting right beside the organic cloud also illustrates why bottom-up leaf-to-root electron-density imposters are needed next.
- **Two imperfections observed:** (1) On wide multi-cluster AABB grids (`estate-whole-D.png`), tiny detached 1-ref teardrops span only ~3–4 voxels and look slightly faceted compared to the smooth close-up `directories.ts` bleb; (2) the `B → C` inbound halo swell is subtle at wide zoom and may benefit from a gentle shader density/opacity lift on high-inbound hubs if chosen.
