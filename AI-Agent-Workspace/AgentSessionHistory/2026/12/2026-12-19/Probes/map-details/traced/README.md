# What the browser did when titles shrank to the overview

A three-pin wheel sweep in [the real clock](../audit/final-zoom-wheel-sweep.json) exceeded both 200 ms limits. The [first trace](postdoor.json) on the next shared build follows the same 16 ticks out and 16 in at 90 ms intervals with Chrome tracing active and the screencast off. The map has 34 cards and 8,448 descendants. A MutationObserver on `data-card-lod` marks each switch.

| Event | Whole task | Updating styles | Browser element count | Layout | Paint |
|---|---:|---:|---:|---:|---:|
| First overview frame | 141 ms | 88.9 ms | 9,232 | 2.5 ms | 23.5 ms |
| Largest recorded task, 270 ms later | 190 ms | 71.8 ms | 8,201 | 0.3 ms | 9.4 ms |
| Return to reading | 119 ms | 69.8 ms | 9,283 | 2.2 ms | 38.5 ms |

The trace retains Chrome's main-thread tasks above 30 ms with nested event durations from DevTools. `UpdateLayoutTree` includes the style work and Chrome can count a single node more than once. Categories can overlap. The extra instrumentation and system load vary between runs. One shorter task in this recording cannot cancel a slow task in another.

## CSS trial

[The private edit](compare-styles.cjs) applies the schematic pointer rule at the card's direct children and lets their descendants inherit it. It also limits how far the changing wire width reaches into title and symbol text that cannot draw a wire.

| Recording | First overview task | Two subsequent style updates | Return to reading |
|---|---:|---:|---:|
| [Shared build](replay/postdoor.json) | 142 ms | 71.6 ms and 70.7 ms | 138 ms |
| [Private CSS](replay/styles.json) | 129 ms | 55 ms and 53 ms | 123 ms |

The two later style updates each counted 2,229 fewer elements in the trial, down from 8,201 and 8,183. The largest shared-build task was 185 ms. Work there was split across two shorter tasks in the trial. Treat that difference as scheduling noise. Matching the pointer style to only direct children risks exceptions in other scenes. The smaller change to stop the wire width reaching text has the clearer benefit.

I compared [the original overview](replay/postdoor-far.png) with [the trial](replay/styles-far.png), then the [original close-up](replay/postdoor-near.png) with [the trial close-up](replay/styles-near.png). Some pin text was softer in the trial overview and the moving dashes were at a different point on their wires. All 34 card positions matched within 0.01 px, widths and heights matched exactly. Both overviews had zero card descendants accepting a pointer, both close-ups 4,555. The check reads computed `pointer-events` for each descendant.

## Replay

Build the site first. This uses the [same trace](trace-wheel.cjs) with two extra resting pictures, plus the card positions and a check of hit testing by CSS.

```sh
probe=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-19/Probes/map-details/traced
out=$(mktemp -d)
export TSX_TSCONFIG_PATH="$PWD/tsconfig.base.json"
node "$probe/isolated/width.cjs" dist/explorer "$out"
node "$probe/compare-styles.cjs" "$out/postdoor" "$out/styles"
node scripts/browser-lane.mjs --label trace-wheel --max-seconds 75 -- node --import tsx "$probe/trace-wheel.cjs" "$out/replay" "$out/postdoor" "$out/styles"
```
