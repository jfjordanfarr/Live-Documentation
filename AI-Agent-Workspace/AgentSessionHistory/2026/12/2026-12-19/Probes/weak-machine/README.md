# When software WebGL accepts the map but takes seconds to answer

December 19, 2026, before any changes prompted by this check. On the same two cores the Explorer opened the 3D link in usable 2D when WebGL was refused. When WebGL worked in software, the 3D map kept the same person waiting seconds for each key. The World Map still answered promptly.

The [owner described an 8 GB VM](../../../../11/2026-11-21/2026-11-21.1.record.md#L75) and [asked to cover both kinds of graphics](../../../2026-12-04/2026-12-04.1.record.md#L55-L57). The [November test](../../../../11/2026-11-21/Probes/weak-machine/README.md) found a fatal error if the browser refused WebGL. This check covers a different scan and a different trip. It cannot establish the speed of the actual VM.

## Input without pictures or profiling

I opened [three README links](views.json) on a local copy of this repository’s 2,103-file Explorer, each in a fresh Chromium 149.0.7827.55 window at 1280 × 800. Structure opens `packages/explorer/src/client/`. Flow opens the scan root. World opens the board. Refusing 3D used the exact Structure link with `--disable-3d-apis`.

The [input script](input.mjs) moved the pointer at 11.5 s, pressed Tab, Enter on the skip link, then Tab at 13, 15 and 17 s, and sent −250 and +250 wheel deltas at 19 and 20.5 s. Each action was scheduled from navigation regardless of readiness or the previous action’s completion. The exercise took no screenshots or video.

| Run and raw data | Tab, Enter, Tab to next paint (ms) | Wheel dispatch delay (ms) | Callbacks | Median / longest gap (ms) |
| --- | ---: | ---: | ---: | ---: |
| [Two cores, Structure](slow/structure.json) | 1,968 / 2,272 / 2,560 | 2,832 / 2,542 | 11 | 1,181 / 1,229 |
| [Two cores, Flow](slow/flow.json) | 4,480 / 4,824 / 2,824 | 10,700 / 11,916 | 6 | 2,485 / 2,643 |
| [Two cores, World](slow/world.json) | 32 / — / 88 | 22 / 22 | 778 | 17 / 66 |
| [Two cores, 3D refused](slow/refused.json) | 72 / 24 / 32 | 40 / 42 | 759 | 17 / 72 |
| [RTX 3090, Structure](gpu/structure.json) | — / — / 24 | 34 / 22 | 771 | 17 / 53 |
| [RTX 3090, Flow](gpu/flow.json) | — / — / 32 | 31 / 18 | 776 | 17 / 33 |

The [browser launcher](../../../../../../../tests/e2e/browser-launch.ts) held Chromium to cores 0 and 1 in the first four runs, with SwiftShader where WebGL was available. DevTools slowed page execution 4×. The RTX control ran unrestricted and unthrottled. Neither memory nor disk was constrained. One sample per condition on a shared host.

Key times are Chromium Event Timing durations for keydown. A dash means the listener received the key but the 16 ms observer did not report a matching entry. Wheel delay ends when the page receives the event, before any visible response. The wheel handlers on Flow first received those events 29.7 and 32.4 s into the visit. The callback count and gaps cover `requestAnimationFrame` arrivals from 12 to 25 s and do not measure displayed frames.

Structure still had `data-building="shown"` at the end. [During that period](../../../../11/2026-11-15/2026-11-15.1.record.md#L475-L479) node names remain hidden and presses on the spheres are ignored. Flow left this state at 17.47 s. With the card the corresponding times were 3.44 and 3.89 s. Where WebGL was unavailable, 2D became active at 3.96 s and the final reading counted 46 cards. No page errors were recorded.

## The same Structure link, no input

The [profile run](profile.mjs) used two cores and SwiftShader. [With no throttle](profile/1.json), the renderer recorded 14 frames in the first 12.56 s. The last four callback gaps were 655–702 ms while the reported render calls themselves took 5.9–8.2 ms. [At 4×](profile/4.json) it recorded eight frames in 16.75 s. Both were still building. Neither was drawing depth of field or visible membranes.

The [1×](profile/1.cpuprofile) and [4×](profile/4.cpuprofile) CPU profiles attribute 5.37 of 5.54 s and 5.59 of 6.12 s respectively to `(program)`. These samples alone cannot tell which drawing work is responsible. The last 4× frame drew 94,006 triangles. The mesh for balloons in folder shells alone has 211,452 indices (70,484 triangles).

A [second comparison](draw-cost/README.md) isolated the cost of showing files and surfaces inside closed folders. Leaving them out of the final draw made the incomplete map much faster while files were arriving. Even then, once all files arrived, the median gap between callbacks reached 720 ms. No run demonstrated a usable software-rendered 3D map.

[Skipping draws](coalescing/README.md) gave a 16 ms median callback gap in one run but only nine WebGL submissions over the entire visit. The median gap between those submissions was 2.4 seconds. Counting callbacks alone would have mistaken this for a smooth result.

[Removing one part at a time](parts/README.md) showed that drawing the small files and the chamber surfaces both cost time. Even with either gone the gap exceeded half a second. Asking Chromium to refuse WebGL in case of a major performance problem still produced a drawing context in software and on the graphics card.

[Keeping all the surfaces and changing how files and lights are drawn](lights/README.md) reduced the median gap from 1,361 to 963 ms in a separate comparison. Even the fastest version took about a second between callbacks.

## Leaving for 2D

[Pressing 2D during a slow draw](exit/README.md) left the controls unavailable for more than six seconds in both views. A private variation skipped the transition pictures and fold animation after two slow draws. The same press reached enabled controls after 1.06 s in Flow and 2.36 s in Structure. Each view kept the same folder name and pin count. These timings cover one visit per variant. They say how fast a person could leave, without establishing that the 3D view itself improved.

In [the built Explorer](exit-check/README.md) the same switches reached enabled controls after 2.33 s from Flow and 1.95 s from Structure. The [client folder](exit-check/structure-after.jpg) still held one pin. The [small example](exit-check/small-after.jpg) kept the regular transition and took 3.37 s. Pressing 2D during the switch into 3D returned to the client folder in 0.52 s.

## What the pointer met

The [picture run](visit.mjs) was separate. [At first](slow/structure-early.jpg) the map area was blank. I aimed at the [green cluster](slow/structure-settling.jpg) near (703,412). By [the next picture](slow/structure-ready.jpg) it had dropped about 60 px. The [hover](slow/structure-hover.jpg) gave no name. [Zooming back](slow/structure-return.jpg) still left me with unnamed groups. The [same pixel on the RTX](gpu/structure-hover.jpg) reached `search · 7`. Other controls show [Flow on the card](gpu/flow-settling.jpg), [World on two cores](slow/world-hover.jpg) and [the 2D fallback](gpu/refused-hover.jpg).

Do not use those images to time the page. [One screenshot request](slow/capture-times.json) ran from 8.201 to 13.858 s and the next from 13.861 to 20.924 s. The script also paused between inputs. On Flow the second screenshot timed out after ten seconds. The input runs above completed independently.

## Repeat

Serve the built Explorer locally first. Run from the checkout root, substituting the address in use. Run `visit.mjs` in place of `input.mjs` with another output directory for pictures.

```sh
d=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-19/Probes/weak-machine
url=http://127.0.0.1:8999/
out=$(mktemp -d)
node scripts/browser-lane.mjs --label cpu --max-seconds 180 -- node --import tsx "$d/input.mjs" "$url" "$out/slow"
ONLY=structure,flow CPU_THROTTLE=1 HARDWARE=1 node scripts/browser-lane.mjs --label gpu --max-seconds 90 -- node --import tsx "$d/input.mjs" "$url" "$out/gpu"
node "$d/read.mjs" "$out"/slow/*.json "$out"/gpu/*.json
node scripts/browser-lane.mjs --label profile --max-seconds 80 -- node --import tsx "$d/profile.mjs" "$url" "$out/profile"
node "$d/profile-table.mjs" "$out"/profile/*.cpuprofile
```

These SHA-256 values identify the 02:28 UTC working build, including uncommitted changes. The archive preserves measurements instead of the generated site.

| File | SHA-256 |
| --- | --- |
| `explorer-data.json` | `dd835d99d7f704673dbd8203820b9e35a9b5eb95ce9ab5144b5db898d96753d2` |
| `static/index.js` | `251e8225d792ddca423ab9d251b0bc9d316a4a2837f8c225e9f28fabeac5e841` |
| `static/styles/graph.css` | `60b3f9ecf96fba522bde1b28039f20c6a3a2d5e7c5a373046dcf9a3bc4db76ad` |
| `static/styles/local.css` | `4a181c782b314542d53b88e16439631ce697e8c4d0ab6a4338c55d383b26318b` |
| `static/styles/shell.css` | `14cd0b18dae2f92ada0e88cc6bbc2f7a1f1e6cec7ca9b4e2470ad36473656f0f` |
