# Is the 2D map's move seen after a press? A measurement before the mend

_A record of 2026-11-30: historical, not a current document. It measures the Explorer as built from commit `d435c9361` on the development machine, in the suite's headless browser, which draws the 2D map in software; the owner's browser draws with a graphics card and will give other frame costs, the script and layout costs being the same. It is the evidence under one statement of the day's first reply: that making the 2D map quick will change how its motion looks, as the owner suspected in [Turn 1](../../2026-11-30.1.record.md#turn-1)._

## What was measured

[move-seen.mts](move-seen.mts) opens this repository's map on two retained files (`graph.ts` and `staticBuilder.ts`, the picture of the browser case that had run out of time on 2026-11-29), with the continuing search off as the suite has it, and presses the `live-docs` directory's Open and then its Close, three times each. The press is made inside the page, so that the press, the task it runs and every later frame are read on one clock. For every frame the browser gives the page afterwards it logs the frame's time, whether the map says it is moving, and where the first twelve cards stand. The output is [printed.txt](printed.txt).

| | Open (72 to 101 cards) | Close (101 to 72 cards) |
| --- | ---: | ---: |
| The press's one task, the page frozen | 3.1 to 3.9 s | 2.7 to 3.3 s |
| Of it, the layout as the page reports it (`data-layout-ms`) | 2.7 to 3.3 s | 2.3 to 2.8 s |
| Frames the browser gave the 450 ms move | 3 or 4 | 3 or 4 |
| How far through its time the move was at those frames | 0, then 0.27 to 0.39, 0.53 to 0.65, (0.75) | 0, then 0.27 to 0.32, 0.50 to 0.58, (0.72) |

## What it shows

1. **A person who presses sees nothing for about three seconds, then the rearrangement in three or four pictures.** The move's ease is written for about 27 frames; on this map the browser draws a frame of it in about 100 to 120 ms, so the eye is given the old places, a place about a quarter of the way, a place about four fifths of the way, and the end.
2. **The move's clock starts inside the frozen task.** `startMove` in `branch-renderer.ts` stamps `performance.now()` as it is called, at the end of the layout, and the first frame comes only after the browser has styled, laid out and painted the new cards. That first frame carries a time from before the task began (the browser stamped it when the page first asked for a frame, at the task's first change), which the ease's own clamp reads as the move's start, so the old places are drawn once more; by the second frame a quarter to two fifths of the move's time has gone unseen.
3. **So a quicker layout changes what is seen in two ways before any easing is touched.** The wait before the move shortens, and if a frame of the move becomes cheaper too, the same 450 ms is drawn in more pictures. Neither is a change to the motion's own path; both change how it looks.

## What it does not show

How the move looks in the owner's browser. What fills a frame of the move (the pose written to every card, the wires drawn again, the held card measured). Whether the first drawing of a link, which moves nothing, is the same work as a press: it was not pressed here.

## To run it again

After `npm run build` and `npm run live-docs:visualize`, from the repository's root:

```bash
node scripts/browser-lane.mjs --label <who> -- npx tsx --tsconfig ./tsconfig.base.json AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/Probes/move-seen/move-seen.mts
```
