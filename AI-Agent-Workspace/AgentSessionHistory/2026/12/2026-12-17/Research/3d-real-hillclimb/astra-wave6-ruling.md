# Designer Astra — Final layout and interaction ruling

## 1. Ship the hybrid. Retire the experiment.

**VarA Structure + Control Flow.** One implementation for each existing layout, with no additional user-facing choice.

| Scene | Ruling | Deciding evidence |
|---|---|---|
| Repo Structure `10` | **A** | Immediately distinguishable major branches. The repaired spring lengths eliminated the broom. |
| eShop Structure `13` | **A** | Strongest spatial comparison of legacy and modernized siblings. |
| BugNET Structure `15` | **B won** | B **16.5**, Control **15.9**, A **13.3**. Control wins among the surviving candidates. |
| Repo Flow `11` | **Control** | A has cleaner wire separation in some captures. Control retained the actual navigation landmark across all four visits. |
| eShop Flow `14` | **Control** | Better composition, connected-core prominence and label retention. |
| BugNET Flow `16` | **Control** | Slightly stronger central hierarchy and peripheral separation. |
| Focused Flow `04`, `08` | **A visually** | Better neighbour separation. The improvement is insufficient to justify maintaining another Flow engine. |
| Focused Structure `09` | **A** | More independently identifiable neighbours, despite the persistent oversized skin. |

The difference between **130.9 and 129.7** is too small to settle this by aggregate scores. The decisive evidence is reproducible interaction. A lost `client` in every tested Flow visit. Control preserved all twelve labels within one pixel across independent returns.

The 4/4 hidden-label first-click hits establish promising spatial permanence for both layouts. They establish no superiority under rotation, since everyone returned to the same resting pose.

### Subtraction

- Keep A's Structure root packing, branch-specific rests, inherited transverse orientation and component depth restraint.
- Restore Control's Flow seeding and vertical hinge. Remove A's diagonal hinge and Flow flattening.
- Delete B's landmark embedding, focused reseeding, root packer and arrival-yaw search.
- Remove both temporary defines, `forceGraphVariant.ts`, build overrides and obsolete variant tests. Retain the winning invariants as ordinary production tests.
- Keep the shared isolate belt and chamber repairs.

**BugNET adjustment:** When one root child dominates the occupied volume, measure the fitted bounds of that child alongside its actual siblings and labels. Remove unnecessary camera padding before introducing any alternative packing. Preserve the smaller `Logos` branch and real root files. No special case keyed to repository name or file count.

## 2. Ship Option A — left pans everywhere

**Left-drag pans. Right-drag or Shift-left-drag orbits.** Keep `rotateSpeed = 0.6`.

The preregistered rule settles this.

- Repo recorded **6 pan / 5 orbit** intentions.
- Overall recorded **8 pan / 6 orbit**.
- Control recorded **4 pan / 0 orbit** on Repo.
- Both cross-view directions produced a first-drag mode error under orbit-first.
- Orbit failed to demonstrate a majority on both large scans or a recovery advantage.

The strongest counterargument is A's five intended orbits. Two included accidental object grabs, and its geometry genuinely benefits from rotation. That justifies keeping orbit immediate and discoverable.

**Principle:** consistency and negative transfer. The hand should carry one learned movement between spaces.

**Cost:** *It meets you where you are* pays for people who explore primarily through rotation, especially trackpad users needing Shift. *A person can see it* wins through predictable movement and fewer destructive orientation changes.

## 3. Cold visual review

### Scanner home

- **Keep the composition.** The tray, primary action and privacy assurance form a clear reading sequence.
- The folder glyph disappears against the tray's dark interior. Give it a contrasting interior stroke or lift it entirely above the opening.
- `Choose folder` and `Browser folder dialog` still look like competing answers to the same question. Demote the compatibility action further and explain its distinction in its tooltip.

### Dark World Map

- **Keep it.** This is the strongest demonstrated continuity between shell and board.
- The dashed virtual buildings and libraries approach invisibility. Raise their structural stroke contrast slightly while preserving dependency-wire prominence.
- The second decorative moon competes with the actual moon button. Remove the floating moon, retaining the atmospheric ground and functional switch.

### Paper 3D

- The integrated shell and ground work. The label typography is particularly clear.
- The nested skins resemble cloudy plastic. Their near-white faces erase depth, and containment wires nearly disappear. Reduce face opacity and strengthen silhouette and containment contrast independently.
- The wall aperture is disproportionately prominent beside the faint architecture. The root and floor seam also converge into an indistinct junction.

**Preserve light-outside / dark-inside as default.** Paper remains a useful alternative requiring material-specific refinement.

## 4. Wave 7 — six surgical changes

### 1. Distinguish mixed communities at rest

`forceGraphLabels.ts:1090–1115`, `forceGraphView.ts:2371–2391, 4834–4873`, `styles/graph.css:170–175`

Use a **short dashed pill border and the existing connections glyph** for mixed communities. Reuse the folder-membership analysis behind the tooltip. Preserve the verified share and full accessible description.

A pure Flow cluster still represents connectivity. Reserve folder iconography for actual containment.

Skip shader stippling. It adds visual noise to precisely the surface we have spent several rounds calming.

### 2. Protect background drags from tiny objects

`forceGraphRenderer.ts:148, 504–505`, `forceGraphView.ts:1246–1281, 2309, 5565`

Pass the actual picked node into the existing grab predicate. Reject immediate object grabs for quiet overview isolates and tiny peripheral groups below approximately **8 CSS px drawn radius**.

A stationary click still selects. Crossing drag slop moves the camera. Explicitly selected objects remain draggable.

Apply the same `overviewRadius` calculation to projected fallback picking. Keep the 14 px accessibility hit floor for clicks, independently of drag eligibility.

**Important:** `workspace / Default` and `ledger` may be detached groups. Testing `flowRootIsolateIds` alone will miss that failure.

### 3. Repair label identity and Back together

`forceGraphView.ts:3176–3212, 3309–3347, 5775–5879`, `index.ts:1535–1538, 4188–4201, 5781–5793`

Reproduce B2d at the recorded pixel. Log the pressed DOM element, captured node ID, current geometry, resolved activation and history entry.

The label handler already captures an ID. Establish whether the pill moved before pointerdown, a canvas event escaped underneath, or activation resolved the wrong subject. Preserve the pressed identity through release and exclude duplicate canvas activation.

The layout switch persists exploration, yet that alone does not establish correct history restoration. Verify that navigation records the current `Flow` arrangement before opening a file. Back must restore Flow, its scope and retained pins.

### 4. Protect labels from dependency wires

`forceGraphLabels.ts:357–391`, `forceGraphView.ts:2763–2853`

Extend the existing eight-side placement scoring with a penalty for projected solid-wire segments intersecting the candidate box or running collinearly through its leader gap.

Prefer a clear alternative, then retain the best readable fallback. Prioritize important labels over perfect wire clearance. Reuse the present dotted hull stems.

### 5. Add focused directional endpoints

`forceGraphBatches.ts` existing wire and arrow batches, `forceGraphView.ts` connection-attention pipeline.

For the actively inspected relationship only, draw the provider's square and consumer's circle using the active palette. Use a small constant screen-space footprint at the visible sphere rims.

Omit unresolved and balanced aggregate directions. Preserve containment styling. This restores an important correspondence with the World Map and 2D without decorating thousands of wires.

### 6. Preserve a separate camera pose per arrangement

`index.ts:4188–4201`, `forceGraphView.ts:2107, 3648–3660`

Remember the last settled eye, target and scope for Structure and Flow independently. Restore them on a same-scope return. Fit on genuine scope change or explicit Fit.

**There is an existing interaction conflict here:** `changeSpatialLayout()` calls `fit()`, which sets `fittingScope = true` and bypasses the automatic Flow core-framing policy. Separate automatic arrival from explicit Fit-all. Test this before adjusting any more belt constants.

## Explicitly defer

- **32×32 occupancy-mask LOD.** The remaining `09` skin problem warrants investigation, but another projected geometry calculation and opacity cache are premature.
- **Additional World-to-Local choreography.** The repaired surface polarity, explicit entry, roof badges and symbol preservation already provide sufficient continuity for this round.
- **More layouts, more camera pivots, more lighting effects.**

**Strongest pushback:** stop optimizing the attractiveness of a single settled frame. The experiment's most consequential defects were a click opening the wrong file, Back losing the arrangement, and the hand accidentally moving objects. Fix those before another aesthetic competition.

No files edited.