# `tests/e2e/force-graph-arrival.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/force-graph-arrival.spec.ts`
- File Bytes: 7664
- Generated At: 2026-12-07T05:04:56.785Z

## Authored
### Purpose
Holds how soon the 3D picture reaches its places after a press a person makes: from the estate sample's 3D start to the toolbar's Whole, the substeps and the drawn frames until every sphere stands within 3 px of where it rests, read from the drawn scene through the final camera; and that the page's own word, `data-motion-arriving`, is on from the press and off with that arrival. Written on 2026-12-03 for the owner's word of that day on Whole, "it takes a while for things to properly move into their places", when the motion was given a larger part of each frame while the picture arrives (`arrivingBudget` in [forceGraphLayout.ts](../../packages/explorer/src/client/views/forceGraphLayout.ts.mdmd.md)).

### Notes
The estate is the stage because it does not grow with this repository. It is small enough that a substep fits a frame whatever the budget, so the case holds the motion's own cost of arriving and the page's word, not the larger budget's gain, which the unit tests of `arrivingBudget` and the measurements of [the day's strips](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Screenshots/pop-every-bubble/README.md) hold on the owner's picture of 1,446 spheres.

Measured on 2026-12-03, three times alone and four beside a second copy of the case: 151 substeps and 151 drawn frames to the arrival, the page's word ending 13 substeps after it, every run alike. The bounds are 310, 310 and 30, twice the most measured with a little room, by the rule of [the update case](force-graph-update.spec.ts.mdmd.md).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Page`, `expect`, `test`
- [`force-graph-observation.observeGraph`](./force-graph-observation.ts.mdmd.md#symbol-observegraph)
<!-- LIVE-DOC:END Dependencies -->
