## 1. Verdict — keep Repaired Control as the baseline

**Neither variation earns promotion.** A produces several genuinely better arrangements, alongside the worst failures in the comparison. B changes remarkably little of what matters to the eye.

| Scene | Verdict | What decides it |
|---|---|---|
| 10 · Repo Structure | **Control** | A's enormous radial fan clips `tests` and wastes space on empty spokes. B buries `packages` and `scripts` together. Control retains recognizable landmarks. |
| 11 · Repo Flow | **A, narrowly** | Better separation between major communities. The central crossing wires remain difficult to trace in all three. |
| 08 · Repo focused Flow | **A, marginally** | Better separation of the two documents. All three conceal the interesting code inside `explorer/src · 43`. Compare that with the evidence available immediately in 2D. |
| 09 · Repo focused Structure | **A** | Better distribution of identifiable neighbours. The enormous frilled membrane still overwhelms the files. |
| 13 · eShop Structure | **A** | The first convincing argument for the fan. Comparing legacy and modernized branches becomes substantially easier. The long empty spokes are expensive. |
| 14 · eShop Flow | **None** | Control and B drown the connected systems. A buys apparent clearance by moving the camera approximately 2.5× farther away. |
| 04 · Estate Flow | **A** | `HubProxy.cs` becomes independently recognizable. `GatewayClient.cs` still lands above-left of its provider, undermining the promised directional grammar. |
| 15 · BugNET Structure | **B** | Clear separation between `src · 2,690` and `Logos · 6`. A spends half the picture on nearly empty branches. |
| 16 · BugNET Flow | **A, narrowly** | More room between central communities. Control preserves more readable individual spheres. B compresses the middle again. |

B's focused ties offer **zero evidence** for its landmark algorithm.

My biggest design mistake was making A's common semicircle radius persist as every child's physical spring rest length. `structureSpokes` takes `Math.hypot(at.x, at.y, at.z)` directly. Small branches inherit the largest branches' space requirements. Separate angular seeding from branch-specific rest lengths before judging that idea again.

## 2. eShop Flow — solve projected coverage first

BugNET demonstrates why isolate count is the wrong measure. Its numerous small hollow marks leave considerable negative space. eShop's large, saturated, filled spheres occupy the same projected area as the connected communities.

I would make these changes together.

| Location | Ruling |
|---|---|
| `:565` | Retain the current buoyancy correction and `1.65 × mainExtent` starting radius. Increasing the radius alone perpetuates foreground occlusion. |
| `:2017` | Fit the connected main community bounds plus a controlled margin. Exclude genuine singletons from automatic framing. Preserve explicit Fit-all and an all-isolates fallback. |
| `:5069 / :5099` | Start genuine isolates at **0.22 opacity**, falling toward **0.08** over the projected connected core. Restore full strength progressively on approach, hover or selection. Preserve detached wired communities at their existing stronger emphasis. |
| Sphere geometry | At overview, cap isolate display radii around **2–3 CSS px**, progressively recovering their real size with zoom. Preserve the hollow convention exclusively for unsupported files. |

Use the existing connected-component calculation to identify genuine isolates. `!flowRootMainIds.has(id)` also includes meaningful disconnected systems.

**Prefer a thick equatorial belt** with gentle, conservative vertical confinement around the gravity centre. Keep free radial and angular movement. A spherical shell inevitably places distant orphans across the foreground. The equatorial belt will still overlap edge-on, so projected protection remains necessary.

Measure the percentage of connected-community pixels obscured by isolates. That is the outcome worth optimizing.

## 3. Chamber, framing and labels

- **Shafts.** I inspected the new synchronous `haze2-strip.jpg`. Removing shafts eliminates the brown streaks. Removing the wash leaves them. Keep the wash. Set resting shaft opacity to zero and reveal the relevant shaft on aperture or subject attention. Fade clipped apertures and their shafts together over the final 12 CSS px of usable viewport.
- **Shadows.** Preserve the existing Gaussian profiles. Composite them into one floor mask using maximum coverage, then darken the floor once with a capped strength around 30%. The current per-instance alpha clamp cannot prevent cumulative blackening.
- **Floor jump.** The diagnostic confirms a bounds problem. The worst bounds-only step is 113.02 px, against 37.97 px camera-only. Animate incoming occupied bounds alongside expansion over roughly 220 ms, share those displayed bounds across walls, seams and shadows, and ease contraction afterward. Keep incoming bodies inside the chamber throughout.
- **Root framing.** Clearing the subject changes the scope. Request one fresh fit after root packing settles, preserving the user's orientation. Fit occupied geometry and priority labels inside the usable viewport. The empty chamber should yield to the subject. Allow the floor diamond to fade at the toolbar.
- **Labels.** Reserve a short, distinct silhouette-to-label stem and reject placements crossing another hull. Give projected visible area a role in label priority. The dominant pink mass in `13` needs an unambiguous owner before smaller peripheral labels earn space.

**Leave the orbit pivot alone.** Zero wheel-bearing drift and 2.33 px initial motion support the existing repair.

## 4. Experiment B — fix the comparison before tuning

Frame `12` is **not a matched orbit comparison**.

Control and B finish with the exact resting quaternion. Their single visible labels belong to hovered `packages · 700` and `scripts · 190`, respectively. A reaches approximately 149° azimuth and −17° elevation. The other two appear to have reframed and entered hover isolation. The captures cannot establish whether the initial press grabbed a sphere.

Repeat with an independently verified empty-ground start, log the actual gesture handler and camera target, and move the pointer away before capturing.

**Reject the broad `!placed || layoutChanged` change.** `placeNewSpheres` has its own `nodes.every(!isPlaced)` condition. For a genuinely new focused Flow scope with exactly one surviving subject, compute the embedding on unplaced copies, translate it to preserve that subject, and seed only newcomers. Preserve cached arrangements, multiple pins and user-controlled cameras.

Then run Experiment B after the shared repairs, with that narrowly corrected B condition. Freeze further aesthetic tuning. Cross the drag bindings against identical geometry and score delayed return separately.

## 5. Two catches the critic missed

- `02` reverses **Post/Get vertical order** between captures. That matters for learned pointer movement. The Estate also changed from 43 files and 181 references to 38 and 105. Recapture identical scans before crediting the layout.
- `06`'s alleged uncapped strands are already capped at eight in `controller.ts`. Their remaining problem is visual density. The two anonymous gateway inlet squares in `01` remain a more consequential ambiguity.

**Strongest pushback:** The next improvement should make the connected graph recoverable and recognizable at rest. Another layout competition conducted through opaque foreground particles, misleading hover isolation and inherited camera framing will primarily measure those defects.

No files edited.