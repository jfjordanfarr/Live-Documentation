# Final visual sign-off

**SHIP TO FULL GATE.** No remaining visual defect warrants delaying the authoritative verification run.

I inspected all 14 refreshed stills and directly sampled both refreshed VP8 recordings, including the layout return and Portal interaction.

## 1. Seven-item verification

| Item | Verdict | Judgment |
|---|---|---|
| Structure return continuity | **PASS** | Camera bearing, chamber geometry, hub and major branches return to their previous positions. The reported 0.0 px landmark deltas agree with the pictures. |
| eShop and BugNET Flow | **PASS** | All eight eShop landmarks are visible again, including `44`, `31` and `30`. BugNET retains a readable connected core against 1,524 isolates. |
| Directional endpoints | **PASS** | Complete squares and circles, appropriate stroke weight, clear separation from sphere rims. The controller's two adjacent consumer circles are close but distinguishable. |
| Portal hover collision | **PASS** | The compact card occupies the upper right while the folder action stays lower left. The expanded panel correctly relocates the action. |
| Wall apertures | **PASS** | Resting apertures recede substantially. The orbit view retains spatial context. The `client` hover no longer floods the scene with diagonal brown haze. |
| Paper 3D | **PASS** | Containment wires now explain the starburst. Toolbar, help and pin controls have visible boundaries. The nested skins remain somewhat waxy, but their contents are readable. |
| KC and Gateway scrolling | **PASS** | Both scroll thumbs are plainly visible. The bottom fades communicate continuation without erasing an entire row. No conspicuous upward shadow bleed. |

### Structure return deserves one qualification

The geometry restoration is successful. The label restoration is incomplete.

`packages` moves from approximately `(380,293)` to `(547,166)`. `scripts` and `docs` exchange vertical positions, and three interior file labels appear on return.

The same change is visible between approximately 40 s and 62 s in the Repo recording. This is acceptable for release. **Cache previous label sides per layout next**, subject to fresh collision checks. Never preserve an invalid or overlapping label position merely for continuity.

## 2. Walkthrough release decisions

| Recording | Verdict | Evidence |
|---|---|---|
| Estate — 42.88 s | **SHIP** | Gateway selection, symbol continuity, pan, orbit, 2D return, roof badge, Portal zoom and retained two-pin conclusion all read correctly. The previous card collision is gone. |
| Repo — 75.76 s | **SHIP** | Light KC, dark board, Structure, orbit, Flow, `client` hover, restored Structure and Paper views form a coherent demonstration. The previous landmark rearrangement is gone. |

The Repo recording spends a little too long on the initial Structure arrangement before its orbit. That is an editing preference, with no product defect requiring another recording.

## 3. Root membrane ruling

**Suppress the root's direct-file star capsules. Preserve its containment spokes.**

BugNET `15` makes the case most clearly. Four loose files produce translucent arms extending from a tiny root hub. The skin duplicates the containment wires and makes the root look like a separate biological object.

In `forceGraphMembraneSdf.ts:305–338`, skip the hub-and-direct-files membrane group when `dir === ""` and the root hub exists. Keep the actual spheres, containment edges, picking, shadows, closed directory skins and non-root directory grouping.

I would **not** suppress every open directory's direct-file membrane in the same change. Inside a populated directory, that skin can still communicate membership. The root already has an enclosing chamber and explicit spokes.

This is a subtraction worth testing after merge.

## 4. Next three highest-leverage improvements

1. **Preserve label memory alongside geometry.** Restore previous valid label sides and consistent interior disclosure on same-scope layout returns. Test `packages`, `scripts`, `docs` and `client` across repeated toggles.
2. **Remove redundant root membranes.** Compare BugNET, Repo and Paper side by side with only the root star capsules removed. Then assess whether oversized focused membranes still obscure more than they explain.
3. **Improve focused dependency tracing.** The new ports communicate direction, but closely spaced wires converge into nearly indistinguishable marks around busy subjects. On individual wire hover, retain both endpoint glyphs at full emphasis and fade competing focused wires. Preserve the resting picture.

**Final ruling:** Keep Hybrid, pan-first interaction, the current framing policy and the subdued chamber. Run the full gate. No additional design experiment belongs between this build and verification.