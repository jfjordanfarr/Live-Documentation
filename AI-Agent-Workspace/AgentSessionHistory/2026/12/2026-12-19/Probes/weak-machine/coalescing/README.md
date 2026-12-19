# Can the map skip expensive WebGL draws while physics catches up?

Private variations of the [same input test](../README.md). Each kept the 1,280 × 752 drawing buffer, graph membership and reveal order. After a frame over 200 ms, [the experiment](combine.mjs) allowed five intervening callbacks to advance only the simulation and reveal sequence. It left one render at the end of the sequence. One variant also allowed up to eighteen such steps while the map settled. A wheel, press or key on the map interrupted the pause. We never measured a settled picture in these runs.

| Test | Nodes in successive draws until all appeared | Building ends | Tab, Enter, Tab to next paint (ms) | Wheel delay (ms) | Median gap between submissions (ms) |
| --- | --- | ---: | ---: | ---: | ---: |
| [Reveal only](reveal/structure.json) | 26, 38, 50, 62, 74, 83 | 17.01 s | 552 / 2,016 / 3,264 | 5,985 / 6,181 | 1,607 |
| [Reveal and settle](settle/structure.json) | 26, 38, 50, 62, 74, 83 | 21.40 s | 1,712 / 1,528 / 1,864 | 20 / 933 | 2,400 |
| [Both, earlier zoom](early/structure.json) | 26, 32, 36, 48, 60, 72, 83 | 20.62 s | 904 / 280 / 1,368 | 1,616 / 1,027 | 1,400 |

Giving a few chances for input between slow draws let the page start responding to the wheel sooner in one visit. In the early zoom visit the map submitted an updated camera position at 10.03 s and 11.43 s with three and four intermediate steps still allowed. It still took over a second to receive either event. During the middle visit the median callback gap from 12 to 25 s was 16 ms, yet there were only nine actual WebGL submissions over the whole visit. They were separated by seconds. Skipping frames also delayed building some initial hulls. The experiment cannot establish that a user saw all the same information at each point. We rejected it.

One run per condition on the shared host. A build overlapped this session. No pictures or video. Submission is measured by changes in the renderer’s frame counter. A submission does not prove a frame reached the screen. Building ends at the first browser sample with labels enabled.

Run `node combine-report.mjs` here to summarize. To repeat, follow the [private copies instructions](../draw-cost/README.md) with `combine.mjs` in place of `vary.mjs` and visit `reveal`, `settle`, `early` in that order. The last two bundles are identical. For the last visit only, change the input times for pointer move and two wheels from 11500/19000/20500 to 7800/8400/10400 ms.
