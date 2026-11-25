# Wave 4 Visual & Motion Evidence: 3D Salience, Occlusion, Holistic Forces & Dual 2D Halos

Captured on `day/2026-11-25` in headless Chromium (`1280×760`, ANGLE SwiftShader) against freshly built `dist/explorer` and `dist/explorer/samples/estate` following the owner's Turn 5 & Turn 6 visual critique.

## Summary of Changes Verified

1. **Green `Test` / Purple `Document` swap (`Graphite Vivid`) + Dual 2D Card Halos:**
   - Swapped `Test` (`#80b83a` meadow-green) and `Document` (`#a95ec9` amethyst-purple) in `palette.ts` (`shortfalls === []` across all four palettes; `Test` vs. `Implementation` = `32.5` OKLab, `Test` vs. `Document` = `35.3` OKLab).
   - Added symmetric `hasDocs` tokens + `buildDocCoverageMap(relatedDocLinks)` + 2D `.doc-backed` purple glow (`::after`), split cleanly top-purple (`Documented`) / bottom-green (`Test-backed`) when a card has both, with perceptually equalized purple wash/border/glow (`0.24 / 0.62 / 0.48`) and a matching `Documented` swatch in the 2D legend.
2. **Straight Linear 3D Wires + Occlusion, Dynamic Cluster-Calibrated Depth Fog & Peer-Chord Hiding:**
   - Deleted curved `Bundled` routing (`forceGraphBundles.ts`, `Wire Routing` Tuning lever) and directional 3D wire tapering; restored fast single-quad straight round-capped wires (`LineSegmentsGeometry`).
   - Raised free-sphere base alpha (`0.75 → 0.94`) for real foreground occlusion; calibrated `uFogNear` / `uFogFar` dynamically to visible cluster depth on both spheres (`0.52` max color blend) and straight wires (`0.76` color blend + `0.70` alpha fade); hid unpinned peer-to-peer file chords at rest in `3D Connections` (revealing them immediately on hover/pin).
   - Graded direct neighbors (`0.95 / 0.76 / 0.56 / 0.50`) strictly brighter than direct wires (`0.13..0.46`), dimmed hop-2+ frontier directory shells (`0.38` + secondary context labels), and promoted up to 5 core direct partners to crisp primary landmarks on hubs with ≥ 10 direct neighbors.
3. **Holistic Motion-Informed 3D Force Tuning:**
   - Upgraded `springStrength` to count-weighted sub-linear degree normalization (`(1 + 0.8 * log2(count)) / minDeg^0.65`, with gentle `0.55×` pull and `1.35× linkGap` clearance on aggregate directory shell wires so frontier shells orbit outside the core).
   - Updated relaxed 3D defaults to `charge: 160`, `linkGap: 110`, `collisionGap: 8`, `coupling: 1.6`, `linkStrength: 0.30`, `gravity: 0.015` (reversing `liveDocumentationConfig.ts` radial salience from `0.98×` to `1.71×`, cutting 6-view projected overlaps `2.6×`, and settling `2hop-off` in `457` substeps vs. `632` prior against the unchanged `2,700` bound).

## Artifacts

- [01-3d-archipelago-all-filters.png](01-3d-archipelago-all-filters.png) — Root 3D archipelago with all four Display filters enabled: blue `Implementation`, green `Test`, and purple `Document` separate cleanly inside dense wrapped membranes.
- [02-3d-popped-hub-liveDocumentationConfig.png](02-3d-popped-hub-liveDocumentationConfig.png) & [02b-3d-popped-hub-orbited.png](02b-3d-popped-hub-orbited.png) — Direct match to the owner's Screenshot 2 (`liveDocumentationConfig.ts`, 1 hop, 93 files) plus an orbited angle: zero peer-chord cobweb, crisp straight rays to core partners (`generatorCore.ts`, `generate.ts`, `resolve.ts`, `computeHistory.ts`), visible outer leaf orbs, solid foreground occlusion + back-half depth fog, and frosted outer directory shells (`explorer/src · 28`, `oracle · 9`).
- [03-3d-popped-hub-hover-partner.png](03-3d-popped-hub-hover-partner.png) — Hovering `generatorCore.ts` reveals its incident peer chords and role-tagged partner pills cleanly while fading background clutter to `0.14`.
- [04-3d-generator-1hop.png](04-3d-generator-1hop.png) — Medium hub (`generator.ts`, 1 hop): thick straight spine to `generatorCore.ts` leads immediately over quiet 1-ref leaves and outer directory shells.
- [05-3d-estate-1hop.png](05-3d-estate-1hop.png) — Estate sample (`Contracts/IPaymentService.cs`, 1 hop) showing depth separation and frosted `Data · 3` shell.
- [06-2d-dual-halos-word-seams-reading.png](06-2d-dual-halos-word-seams-reading.png) & [06b-2d-dual-halos-word-seams-fit.png](06b-2d-dual-halos-word-seams-fit.png) — 2D Local Map showing plain, green-only (`Test-backed`), purple-only (`Documented`), and split top-purple / bottom-green dual cards side-by-side alongside both 2D legend swatches.
- [07-2d-dual-halos-reading.png](07-2d-dual-halos-reading.png) — Close-up reading-scale view of dual-halo cards (`forceGraphLayout.ts`, `forceGraphWrappers.ts`).
- [motion-3d-pop-and-orbit.webm](motion-3d-pop-and-orbit.webm) — Live pop, settle, orbit, and partner-hover motion recording.
