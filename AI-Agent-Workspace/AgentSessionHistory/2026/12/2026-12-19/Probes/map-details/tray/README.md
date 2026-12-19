# Releasing pins after Fit

[Open this view](view.txt) with the view-code field on the December 19 repository Explorer. At 1366 × 768, the two files dom.ts and palette.ts and their parent client/ are pinned in Structure. Press Fit at (446, 728), open the pin tray at (1315, 728), release dom.ts at (1325, 554), then palette.ts at (1325, 610). Finally press Fit a second time to compare the framing.

The runs used the normal viewer and a local build with the proposed change. The starting two-pin map stood at scale 0.139674 with 54 cards and five closed folders. Releasing both files left 27 cards and nine closed folders in each run.

| Action between Fit and the tray | After dropping dom.ts | After dropping palette.ts | Explicit Fit again |
| --- | ---: | ---: | ---: |
| Original build | 0.160596 | [0.161506](before-remove2.png) | 0.495586 |
| Click empty ground at (95, 227) | [0.209109](after-remove.png) | [0.495586](after-remove2.png) | 0.495586 |
| Drag (95, 227) to (230, 291) | 0.139674 | 0.161506 | 0.495586 |
| Wheel −195 at (92, 225) | 0.187132 | 0.187132 | 0.495586 |

[Measurements](measure.json) record the camera, card bounds, counts and surviving controls. The initial click on empty ground simulates clearing a held hop. The return matched a fresh Fit exactly, including both translations. The narrower post-release zoom range still clamped the panned view on its final release. The temporary tray covers part of tsconfig.json in the lower right while open. Dismissing it reveals that part of the drawing without another camera movement. Pressing a card directly and keeping one pin with Fold others away or Unpin others retain their own anchoring rules.

The three tests beginning “after Fit” in `tests/e2e/local-map-pins.spec.ts` replay the changed behaviour.
