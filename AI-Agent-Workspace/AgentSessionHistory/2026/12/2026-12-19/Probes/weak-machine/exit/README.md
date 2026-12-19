# Can the person leave a slow 3D drawing for 2D?

The map drawn in software is costly even when the tab accepts input. Does leaving that picture make the person pay to draw it again?

On the [same two-core software browser](../README.md), six visits opened the README links. At 13 s the pointer moved to the 2D button seen in [Structure](../slow/structure-ready.jpg) at (615, 760) or [Flow](../gpu/flow-settling.jpg) at (634, 760). At 14.5 s it pressed that point, including while the graph still had building work. Every event hit “Local Map in 2D”. Tab followed at 19.4 s. There were no page or reported console errors. Each browser saw only one variant, in [the order run](exit-run.mjs). All came from private copies of the same site.

- **base** ran the ordinary switch with measurement only.
- **skip** left 3D directly after two successive gaps over 500 ms following real WebGL submissions. It bypassed the extra room renders, snapshots of 2D and 3D, hold and fold animation. It kept the ordinary 2D choice, file anchor, selected hop and final frame placement.
- **wait** did the same and additionally left the event loop free for 350 ms after each qualifying slow draw. Animation frames still ran during that interval, with the 3D update skipped.

All durations below are milliseconds. Input begins at the browser's pointer-down timestamp. “Click” means arrival at the listener. “Controls” means a frame after observing the 2D view active with its button enabled again. A lower bound means the button was still disabled at the end of observation. Visibility here counts file and closed-directory boxes intersecting the viewport then. An intervening cover or animation may obscure them. Tab measures event time to the next animation callback, independent of whether the view is usable. The node count is the latest observed after a submission.

| Link | Costly draws | Last nodes | Input to click | Click to controls | Total | Visible / total | Tab to next rAF |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [flow base](flow-base.json) | 2 | 288 | 1969 | >4137 | >6106 | 20 / 25 | 1108 |
| [flow skip](flow-skip.json) | 2 | 288 | 329 | 735 | 1064 | 20 / 25 | 15 |
| [flow wait](flow-wait.json) | 2 | 288 | 791 | 722 | 1513 | 20 / 25 | 5 |
| [structure base](structure-base.json) | 6 | 38 | 406 | >5767 | >6173 | 13 / 55 | 44 |
| [structure skip](structure-skip.json) | 7 | 40 | 1084 | 1272 | 2356 | 13 / 55 | 17 |
| [structure wait](structure-wait.json) | 5 | 36 | 537 | 1276 | 1813 | 13 / 55 | 13 |

In the ordinary switch the built-in 3D capture timer alone accounted for 1,980 ms in Structure and 3,048 ms in Flow. The room capture draws walls and then the whole scene to copy them into canvases. After bypassing the copies the same button's listener could switch to the ready map in 722–1,276 ms, with the original crumb and pin count in both examples. A person could continue in 2D. The extra wait cost visible progress in Structure. It did not reliably shorten dispatch in both examples. These visits support skipping copies on a sustained stall. They do not support pausing every draw.

One visit per condition, 4× CDP CPU throttle, same shared host. Arrival in a particular frame changes dispatch delay. The principal comparative evidence is the work observed in the existing switch timers and the absence of that work after the listener in the other variants. These runs did not test every frame, all navigation state, stored preferences, a return trip into 3D, recovery of normal frame rates or a 3D animation in progress from a 2D start. They did not make 3D itself faster.

## Replay

Run `node summary.mjs` here. To repeat, use the [private copy setup](../draw-cost/README.md) with [exit.mjs](exit.mjs) in place of vary.mjs, copying [views.json](../views.json) into the scratch folder. The input `original.js` SHA-256 was `251e8225d792ddca423ab9d251b0bc9d316a4a2837f8c225e9f28fabeac5e841`. Serve the private site on loopback. From the checkout root, through a single browser hold, run `node --import tsx /path/to/exit-run.mjs http://127.0.0.1:18469/ /path/to/scratch`. The browser lane here took 68 s to open and 127 s to run.
