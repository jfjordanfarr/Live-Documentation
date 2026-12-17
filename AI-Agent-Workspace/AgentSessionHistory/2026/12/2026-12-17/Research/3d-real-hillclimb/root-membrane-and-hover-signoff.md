# Root membrane, wire-hover, and walkthrough sign-off (`01a281de`)

Persistent Designer Astra (`gpt-6.3-astra`, session `01a281de-8be6-7000-9a78-49443be00d7f`) reviewed the refreshed before/after comparison plates (`root-membrane-before-after.jpg`, `kc-scrollbar-before-after.png`, `wire-hover-before-after.png`), lossless walkthrough frames (`02-02`, `05-05`, `06-06`, `07-07`, `08-08`), settled `16-bugnet-3d-flow.png`, `Dec17-Repo-Hybrid-and-Themes-strip.jpg`, and directly sampled `Dec17-Repo-Hybrid-and-Themes.webm` (`1,056,024` tokens, `54 s`).

## 1. Build review verdict

**SHIP TO FULL GATE.** Build approved; initial Repo walkthrough recording had one failed `client` hover demonstration (fixed and cleared in the spot-check below). No product blockers.

| Item | Verdict | Finding |
| --- | --- | --- |
| Root membranes | **KEEP** | BugNET loses the four-armed appendage. Repo's loose files become distinguishable. Paper's containment spokes read more clearly. Dark BugNET's smallest spokes are faint, but the subtraction is worthwhile across all three. |
| Knowledge Center scrollbar | **PASS** | Inspected full refreshed `02-02-kc-light.png` directly (the first comparison strip mistakenly cropped the left edge of the viewport). The thumb begins below the header divider, the heading is unobstructed, and the light surfaces remain coherent. |
| Focused wire isolation | **PASS** | The controller-to-`GatewaySettings.cs` wire and both ports stand out immediately. Competing wires retain enough context at `0.22`. Keep these values. |
| Structure return | **PASS** | Geometry and camera visually coincide. The three unintended interior peek-file pills are gone. `packages`, `scripts`, and `tests` retain their positions. The root and `.github` labels relocate approximately `73 px` and `72 px` respectively when `docs` enters; accept this collision-driven displacement. |
| Initial `client` hover capture | **FAIL — demonstration** | Pointer rested around `(440, 287)` over peripheral blue objects above-left of `client (82/125)` instead of the target community; graph did not visibly respond (`06` vs `07` differed only at old/new pointer rings). Fixed and cleared below. |
| Settled BugNET Flow | **PASS** | The connected core is readable, detached communities remain discoverable, and peripheral stars preserve depth without overwhelming the main network. |

## 2. Detached-community threshold

**Keep `minFiles = 25`, `limit = 4`.** Lowering the threshold to `23` because three known communities happen to contain `23` files would overfit these specimens and force an arbitrary choice between `eShop`'s two tied `23`-file `eShopWCFService/ICatalogService.cs` communities under the four-label budget. If this recurs across more real codebases, investigate available projected space and community prominence together.

## 3. Highest-leverage next target (post-merge)

**Make hover targeting as dependable as the visual hierarchy implies.** Test the complete path from pill to leader to visible shell to action button, including nearby isolates and overlapping communities. Maintain the same target while traversing those surfaces, with a clear release when leaving them.

## 4. Spot-check after re-recording and re-cropping (`16 s`)

Re-recorded `Dec17-Repo-Hybrid-and-Themes.webm` (`62.52 s`, `8.29 MB`, `V_VP8`, `0` errors) with verified `client` hover engagement (`data-hovered="true"`, `4` lit labels, `06-06` vs `07-07` changed pixels `2,149 → 109,563` = `10.70%`) and a compact down-right pointer arrow on `.force-graph-label` (plus plain `left`/`top` cursor positioning), and re-cropped `kc-scrollbar-before-after.png` to the right drawer (`x = 800..1280`). On return, `docs · 28`, `packages · 699`, `scripts · 190`, and `tests · 1,147` all returned at `0.0 px` delta (`peekFiles: []`, `05-05` vs `08-08` `2.02%`).

- **Repo walkthrough — `SHIP`.** The `client` hover is unmistakable, with contextual actions, isolated neighbors, and unobscured label text.
- **Structure return — `PASS`.** Major landmarks and their labels retain their positions; no unwanted peek-file pills.
- **Knowledge Center scrollbar — `PASS`.** The thumb starts below the header divider, leaving the heading and close button clear.
- **Final:** No new visual blockers. Proceed to the authoritative full gate.
