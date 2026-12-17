# Post-integration visual ruling

**Keep the Hybrid layout and pan-first controls.** The remaining problems are primarily framing, visual hierarchy and spatial continuity. Reopening the layout competition would be a mistake.

I inspected all ten attachments, sampled both VP8 recordings directly, and checked the relevant camera, endpoint and label-placement code. No files changed.

## 1. Feature verification

| Feature | Verdict | Visual judgment |
|---|---|---|
| Focused directional endpoints `03` | **PARTIAL** | Correct role colours and appropriate nominal size. Several marks are partially swallowed by their spheres. `GatewayClient.cs` has a crescent where a circle should be. The central controller's ports are particularly difficult to distinguish. |
| Mixed-community pills `11` | **PASS** | The connections glyph distinguishes mixed communities immediately. Dashed borders reinforce the distinction without competing with wires. Keep both. No membrane stippling. |
| Paper 3D `d05` | **PARTIAL** | Header, Save Copy and dotted leaders work. Nested skins still resemble cloudy plastic. Containment spokes lose contrast against the floor, especially below the root. The floating gold rectangle is disproportionately conspicuous. |
| Dark World Map `d03` | **PASS** | Board edges, zones and virtual objects are distinguishable. The repository and virtual systems have a clear visual hierarchy. The decorative moon remains redundant beside the moon button. |
| Light Knowledge Center `d04` | **PARTIAL** | Cohesive light surfaces and clean upper boundary. The bottom fade works, but the scrollbar is effectively invisible. The partially erased `History` row looks disabled. |
| Scanner home `d01` | **PASS** | The emblem is readable, the trust card is balanced and the primary action is unambiguous. `Browser folder dialog` is close to looking disabled. Avoid further demotion. |

### Endpoint correction

`forceGraphView.ts:1995–2006` places ports along the three-dimensional centre-to-centre vector. That puts them on the mathematical sphere surface, which can project **inside** its visible silhouette.

For focused wires, calculate the projected departure point along the wire toward its partner. Place the glyph centre approximately **5 CSS px outside the projected rim**, preserving depth testing against intervening objects. Retain the existing pooled geometry, palette and 10 px footprint.

Increasing glyph size alone would make the occlusion worse.

## 2. Walkthroughs

### Estate — ship after one correction

The 32.08-second recording communicates the intended journey.

| Beat | Verdict |
|---|---|
| World → Gateway → selected `Post` in 2D | PASS |
| 2D → focused 3D with directional ports | PARTIAL — clipped ports |
| Pan → orbit → return to 2D | PASS — the motions are visibly distinct |
| World return with Gateway roof badge | PASS |
| Portal zoom → selection with scale preserved | PASS |
| Portal 2D → two retained pins | PASS |

**The embarrassing frame is 23–24 seconds.** `+ Add another folder` overlaps the Portal information card at the lower left. At 25 seconds, it moves to the upper left once the expanded card opens. Apply the same exclusion rule while the compact hover card is visible.

I would re-record after that correction and the endpoint fix. Preserve the sequence and pacing.

### Repo — re-record after fixing return continuity

The 46.56-second recording establishes World, light Knowledge Center, dark board, Structure, orbit, Flow, mixed-community hover and both Paper views successfully.

**The Structure return fails the visual-memory test.**

Compare the actual recording at 24 seconds and 36 seconds:

- Before Flow, `packages` is high on the left, `scripts` is near the centre and `docs` is below them.
- Returning from Flow, `packages` is low on the left, `docs` is overhead and `scripts` is low on the right.

The camera may be restoring its saved pose. The **landmarks visibly move anyway**. A returning developer experiences the whole picture, including the simulation positions.

`forceGraphView.ts:1926–1964` saves the camera position and target. Check the node-position restoration separately. Reuse the existing pose-cache machinery for the last settled arrangement of each layout within the same scope.

The Paper transition itself is convincing. Keep it in the film.

## 3. eShop Flow — diagnosis

**The strongest evidence points to an automatic-framing regression.**

| Measurement | Current capture | Earlier eight-label capture |
|---|---:|---:|
| Camera position magnitude | 629.4 | 1,909.8 |
| Rendered node count | 685 | 1,031 |
| Visible labels | 5 | 8 |
| Camera quaternion | Identical | Identical |

Camera magnitude is measured from the world origin, so the approximately threefold difference is indicative rather than an exact zoom ratio.

The new capture has the five main communities at priorities `2.30–2.50`. The missing `44`, `31` and `30` communities previously had priorities `3.60–3.80`.

The code explains the discrepancy:

- `forceGraphView.ts:1954–1963` deliberately enables automatic core framing.
- `:2206–2223` removes isolates, then additionally removes detached communities beyond `haloLimit`.
- `:5104–5109` explicitly promotes those same large detached communities as landmarks.
- `:2420–2422` rejects off-screen centres before placement.
- `forceGraphLabels.ts:435–449` retains a wire-crossing fallback. The penalty cannot independently erase these labels.

**The framing policy contradicts the landmark policy.** Exact off-screen coordinates would still require projection telemetry.

### Minimal fix

Compute the existing top-four detached communities of at least 25 files once. Include those IDs in both automatic framing and priority labelling.

```ts
const core = spheres.filter(s =>
  flowRootMainIds.has(s.id) ||
  secondaryLandmarkIds.has(s.id) ||
  withinHalo(s)
);
```

Keep genuine isolates excluded. Preserve explicit Fit, manual navigation and saved user poses.

Do not restore wholesale all-node framing. The current connected core is much easier to inspect. Recover the three missing landmarks with the smallest fit that contains them.

## 4. Owner-prediction audit

These are my five predicted first objections, ranked by likelihood and consequence. Coordinates refer to the supplied 1280 × 800 captures unless otherwise indicated.

| Rank | Predicted objection | Evidence | Smallest effective correction |
|---|---|---|---|
| **1** | “I just switched back. Why did everything move?” | Repo film, 24 s → 36 s. `packages` moves roughly from `(570,280)` to `(440,430)`. | Restore settled node positions alongside the per-layout camera pose. |
| **2** | “Where did the other big CatalogItem groups go?” | `14`, cropped groups at `(720,100)`, `(1275,275)` and the lower boundary. A three-file group gets a name while the largest detached groups disappear. | Include the existing secondary landmarks in automatic framing. |
| **3** | “What are those little gold rectangles floating around?” | `10` at `(170,172)` and `(177,263)`, `d05` at `(316,199)`, multiple windows across `11`. | Reduce resting aperture emission and rim contrast. Restore full treatment on relevant hover, focus or approach. Preserve functional doors. |
| **4** | “Are those supposed to be circles? Why are they half buried?” | `03` at `(404,303)`, `(624,410)`, `(646,434)` and `(687,555)`. | Position focused ports from projected sphere silhouettes with half-glyph clearance. |
| **5** | “Why does this still look like a bunch of transparent plastic bags?” | `03` elongated membrane from `(380,295)` through `(640,420)` to `(690,570)`. `d05` nested packages around `(565,285)`. | Attenuate redundant outer skins as their projected occupied area increases. Preserve the silhouette rim and interior file colours. |

The fifth issue deserves restraint. Try a single opacity adjustment derived from existing projected bounds before introducing the proposed 32×32 coverage calculation. The focused Estate membrane is the clearest specimen for judging whether that additional machinery earns its cost.

## Final release recommendation

**Fix before the full gate:** Structure return continuity, secondary-landmark framing, endpoint clipping and the Portal card collision.

**Polish if time permits:** Resting door contrast, Paper containment-wire contrast and Knowledge Center scroll affordance.

**Defer:** New layout forces, additional community encodings, another interaction experiment and a replacement membrane renderer.

My strongest pushback is against calling the current per-layout camera restoration a spatial-memory success. The recording demonstrates why preserving the eye alone is insufficient. The owner asked to learn where things live. Returning to the same bearing and finding the landmarks rearranged breaks that promise.