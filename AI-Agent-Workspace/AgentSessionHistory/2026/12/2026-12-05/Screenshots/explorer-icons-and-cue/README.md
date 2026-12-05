# Explorer Iconography, 3D Unsupported Mark, and Amber 3D Cue (2026-12-05)

Visual evidence for three legibility improvements requested on 2026-12-04:

## 1. Flow icon comparison (`icon-button.ts`)

- [flow-icon-comparison-graphite.jpg](flow-icon-comparison-graphite.jpg) — Current 1-to-2 fan ("Share"-like) vs three distinct 18×18 candidates rendered inside the real Explorer toolbar beside `STRUCTURE_ICON` at 1× and 3× on **Graphite Vivid**.
- [flow-icon-comparison-paper.jpg](flow-icon-comparison-paper.jpg) — The same matched comparison on **Paper**.

**Visual judgment:** Candidate B (**Stepped Stream**) is clearest at real 1× toolbar size in both palettes. Its two staggered boxes match `STRUCTURE_ICON`'s stroke weight and negative space while directional left-to-right arrows remove all "Share" ambiguity and stay legible even when the quiet neutral corner dot is shown on Flow.

## 2. Hollow 3D mark for `unsupported` files (`containedSphere.ts`, `forceGraphBatches.ts`, `spatial-legend.ts`)

- [3d-unsupported-graphite.jpg](3d-unsupported-graphite.jpg) — 3D Flow view on **Graphite Vivid** showing free hollow `unsupported` spheres (`.gitattributes`, `.nvmrc`), contained hollow `unsupported` cells inside shells (`workflows · 5` and `Invoice.xsd` beside solid `Billing.xsd` in `Billing · 2`), solid `implementation` marbles (`eslint.config.js`, `explorer/src`), solid `document` spheres, and a test-backed + documented sphere (`spatial-legend.ts`), alongside the matching hollow `Unsupported` mark in the 3D legend.
- [3d-unsupported-paper.jpg](3d-unsupported-paper.jpg) — The exact same 3D scene and legend on **Paper**.
- [3d-unsupported-closeup-graphite.jpg](3d-unsupported-closeup-graphite.jpg) & [3d-unsupported-closeup-paper.jpg](3d-unsupported-closeup-paper.jpg) — Zoomed-in close-ups centered on `.gitattributes` beside `Billing · 2` and `2026-09-26.1.SUMMARIZED.md`, verifying a uniform, unlit hollow rim with no dark-side dropout or beading on either palette.

**Visual judgment:** Hollow neutral circles read unmistakably as unread/unsupported on both dark Graphite Vivid and light Paper grounds, never blend into solid `other`/`implementation` spheres, and stay visually distinct from floating test-backed and documented backing rings. The 3D legend key now matches 2D's hollow cell as a twin sign.
