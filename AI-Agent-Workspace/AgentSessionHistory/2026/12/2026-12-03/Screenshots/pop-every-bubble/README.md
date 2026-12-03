# Popping every bubble in 3D: how long the picture takes to reach its places, today and under the arriving rule

Historical, of 2026-12-03. Measured on the development machine while other builders shared it, so the seconds swing with the load and the substeps do not. Not kept current.

## What was asked, and which button

The owner, 2026-12-03: "the only places where that calmness seems excessive is when I click the button to pop every bubble in the 3D and it takes a while for things to properly move into their places". The button is the toolbar's **Whole** (the circle of dots beside Fit): it opens the scan root, so every file is shown and no bubble remains. Tuning's Group Wrappers set to Off is a dropdown, not a button, and on the same picture it unwraps 119 spheres that reach their places 4.4 s after the press (217 substeps). Nothing else pops every bubble at one press.

## The picture and the readings

The owner's picture of December 2: `packages/explorer/src/shared/types.ts` pinned in 3D Connections at one hop, Show Tests on, 72 spheres shown; then Whole, 1,446 spheres. *Arrived* is the first frame from which every sphere stays within 3 px of where it comes to rest, seen through the final camera. Every reading is from the press.

| | Card, today | Card, arriving rule | Software, today | Software, arriving rule |
| --- | --- | --- | --- | --- |
| Last newcomer drawn | 2.5 to 3.4 s, 38 to 45 substeps | 2.6 to 4.4 s, 53 substeps | | |
| Arrived | 20.9 to 46.4 s, 436 to 441 substeps | 12.4 to 27.9 s, 449 substeps | not within the 200 s read | not within the 200 s read |
| Substeps taken by 130 s / 200 s | | | 98 / 128 | 203 / 327 |
| Said still | 26.9 to 86.0 s, 582 to 587 substeps | 24.4 to 38.7 s, 596 substeps | | |
| Frames a second while arriving | 19 to 23 (least in a second: 3 to 9) | 16.5 to 18.4 (least in a second: 8 to 16) | 1.5 to 1.7 | 0.9 |
| Most turns of one sphere; spheres turning twice or more (read every fourth substep) | 8 to 12; 596 to 634 | 8 to 15; 603 to 637 | | |

The two codes were run in the same hold of the browser each time: 41.0 s against 27.9 and 17.9 (fifteen and twenty frames a second); 46.4 against 19.8 with stills taken; 23.1 against 12.4 with an earlier form of the rule. Arriving takes some 440 substeps whatever the machine, so in software today's picture would arrive after some eleven minutes and the rule's after some four and a half.

**What holds it.** Not the reveal: the last newcomer is drawn by about 3 s. Not the update's energy: it is 1, the most. Not the damping given the kept spheres of a Display switch: Whole is no Display switch. Not the stillness rule: its last creep, some 145 substeps, comes after the arrival. What holds it is the motion's ration: ten milliseconds of each frame, where one substep over 1,446 spheres costs some 20 ms on this machine (most of it the octree's repulsion), so the picture advanced some 20 substeps a second on the card and 1 to 2 in software, where a frame's drawing takes some 600 ms.

**The rule** (`arrivingBudget` in `packages/explorer/src/client/views/forceGraphLayout.ts`): after an act a person asked for, a change of what is shown or of the forces, until the picture has arrived, the motion takes as much of each frame as the drawing does, and at least what keeps a quickly drawn picture at fifteen frames a second, never more than half a second; then back to ten milliseconds for the last approach to rest; never while a hand holds a sphere. The motion is the same motion, substep for substep: read every fourth substep, it turns back as often as today's. Counted on the drawn frames, it seemed to turn more (17 against 8 in the first trial), because at fewer frames a second each frame's step is larger and passes the 0.1 px a step the count requires, where at more frames the same swing fell under it.

**Approximation**, Tuning's lever of the repulsion's approximation, is the owner's. At 0.8 against today's 0.3, under the rule, the same picture arrived in 12.9 s against 18.8 s in the same hold (420 substeps against 449), each substep being cheaper; the two rest shapes are in the last still, and I cannot tell them apart by eye.

## The stills

Each strip is the picture alone (the sidebar and toolbar cut away), 400 px wide a moment, the time after the press above each.

- **[card-today.jpg](card-today.jpg)**, today's motion on the card, at 1, 3, 6, 12, 24, 48 s and at rest.
- **[card-rule.jpg](card-rule.jpg)**, the arriving rule on the card, the same moments. At 6 s the rule's picture already stands in its tall shape over the named cluster while today's is still a broad ring of hair round a dense middle; by 12 s both are close to rest. At the strip's size I find the difference at 6 s only because I know to look there; I could not find it in three seconds without knowing.
- **[software-today.jpg](software-today.jpg)**, today's motion where WebGL is drawn in software, at 10, 30, 60, 120 s.
- **[software-rule.jpg](software-rule.jpg)**, the arriving rule in software, the same moments. At 60 s the rule's picture has its tall shape and its outer groups gathered; today's is a broad tangled ball. This one I find in three seconds.
- **[approximation-rest-shapes.jpg](approximation-rest-shapes.jpg)**, the picture at rest under Approximation 0.3 and 0.8, side by side.

## To see it on your own preview

The owner's picture: `?s=N4IgbiBcDMA0IBsqgGYHsBOBjApgcQwEMAHAC2RFLWIGcoBGAX0fgyhUIRp3gCt3O3eAEcoIaABMQ8AHZjihLAGtCAcxw0A9DgAexBJhwZNNbCdKEMOCZoAuAT2IaAdLbrxiUANqg5kEArKahraegZWxqZY5pbWdo4ubtIgdP4AVCCMALqMQA` after your preview's address. Wait until the picture is still, then press Whole and watch the spheres go to their places. A link cannot carry the choice between today's motion and the rule's: the rule is not a lever of Tuning. To see today's, open the same link on a preview built before this change. For the approximation, open Tuning, set Approximation to 0.8, and press Whole twice.
