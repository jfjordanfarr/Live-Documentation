# `1:54–2:05` Floor-Blob Diagnosis (`ExpA-Astra-MouseOnly.webm`)

_Date: 2026-12-17 · Trigger: Owner Turn 4 ([2026-12-17.1.record.md](../../2026-12-17.1.record.md#turn-4-2026-12-17t062516z)) · Source: gitignored `dist/VisualUnification/ExpA-Astra-MouseOnly.webm` (`00:02:52.44`, `1280×800`, `V_VP8`)._

![Stepped 2x2 frames at 1:52, 1:54, 1:58, and 2:02 showing the two pale-grey flat floor ovals popping in alongside the expanded Gateway cluster and real dark contact shadows](./exp-a-152-202-strip.jpg)

## What is on the ground (pixel- and code-verified)

Blind inspection of 8 lossless PNG frames (`1:52`–`2:06`, disposable Neon `research` subagent `b51e0bf5`) plus `packages/explorer/src/client/views/forceGraphChamber.ts` and the archive (`59ea1fe5`) confirms **two separate floor layers** (plus a floating 3D membrane above):

1. **`computeClusterFootprints` (`forceGraphChamber.ts:808–892`, shader `L1119–1153`) — the weird blobby ovals:**
   - **0** at `1:52`; **2** pale-grey, crisp-rimmed flat ovals pop in abruptly at `1:54` (`RGB ~55,56,61` flat fill, `~3–5 px` `RGB ~95,94,97` rim — *brighter* than the `RGB ~29,30,35` charcoal floor) and grow/shrink (`53×34 → 98×65 → 201×165 → 174×144 px`) as the greedy XZ loose-sphere grouper (`L833–887`, merging `>= 2` spheres within `clamp(bounds.radius * 0.32, 42, 160)`) recomputes during motion.
   - Projected **straight down** at `(x, z)` with **no** solar offset, **no** drop-lines, **no** labels, and **no** legend. Shares the same neutral-grey hue as the floating 3D `Spatial membranes` metaball wrapping `Gateway`.
   - **Provenance:** `0 / 4,094` owner turns ever asked for floor footprints. Proposed inside an agent-side synthesis on 2026-12-16 (`6a69fc826`) and brightened for sparse scenes (`<= 8` footprints) in `7e54723ce` (`Night 0.27/0.34`, `Day 0.21/0.27`, tinted with `uApertureWashColor`).
2. **`computeContactShadows` (`forceGraphChamber.ts:728–801`, shader `L1187–1253`) — the actual shadows:**
   - Soft, dark, heavily feathered radial Gaussian discs (`RGB ~17,18,22`) present in all 8 frames, offset diagonally down-right opposite `skyDir`.
   - Composited **on top of** the pale-grey ovals (`renderOrder = 2` vs `1`), darkening the oval interior (`57 → 26`) and dimming its bright rim (`95 → 51`) — which makes the pair read as broken cutouts / malformed shadows.
   - **Provenance:** Requested and liked by the owner on 2026-12-06/07 (`3ceb8ca11` / `060d90f13`: *"Having shadows on the ground and walls around has been helpful!"*).

## Fix direction

Remove or disable `computeClusterFootprints` while **preserving** `computeContactShadows` (and tune soft dark shadow legibility + check whether `floorY` snap of `~54 px` on expansion should ease smoothly).
