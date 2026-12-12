# What moves when the group opens?

Use [these four view codes](views.txt) in the local Explorer with a scan of this repository. Start with the manifest and nine folders. Switch **Connected group** on and off. The [before](folders.jpg), [expanded](short.jpg) and [return](return.jpg) pictures are from the same visit at 1440 × 900.

## Recognizing the nine programs

The [manifest](../../../../../../../../tests/integration/programs/rosetta-manifest.json#L100) lists nine versions of Rosetta. Each folder ends with `rosetta`. The earlier bubbles lost their distinguishing part when we added the count. Compare `c/rosetta` with `cpp/rosetta` in the first picture. Eight of the nine names fit. When the bubbles return to the same positions, Python's name also fits. Remembering which side a label occupied can change the choice of names between visits.

On expansion, a named file with the most neighbours stands for each requested folder where space permits. Eight languages show `compiler-edges.json`. Ruby shows `processor.rb`. The Ruby entry in the manifest has no compiler comparison file. [Longer labels](long.jpg) cost TypeScript its name. [Shortening the middle of distinct paths](short.jpg) made all nine fit here. Each button keeps the full path in its title. A [C folder opened alone](only-c.jpg) has one name to find again without a manifest pin.

The manifest reaches 102 files including itself. Asking for all nine folders also includes the isolated `csharp/rosetta/expected/csharp-compiler.json`, a 103rd file. The [C# entry](../../../../../../../../tests/integration/programs/rosetta-manifest.json#L125) points to `compiler-edges.json`. Both pictures have 258 lines.

[Return measurements](returns.json) compare the world positions drawn for matching file or bubble IDs. In `dirs-twice`, open, fold, then open again. All 102 positions matched the first expansion. Orbit with six Right presses, then fold. The original two bodies returned to their world positions at the new bearing. In `dirs-plain`, after a round trip, open and close the ordinary programs bubble. Across 20 and 19 samples the centred manifest moved less than 0.001 CSS px. The observation wrapped the renderer's draw call and projected the drawn instance centre through the current camera. `other` is the first toggle, `back` the return. The mobile replay used 390 × 844. A centre inside the window can still be behind a label or a control.

## Following the name

In the [16 ms replay](../journey.cjs) of the manifest alone, orbit for 20 steps and let go. Holding the name under the sphere during motion keeps it readable, but leaving it there would cover four TypeScript centres at 2,080 ms. Moving to a clear side immediately produced a 93.07 px jump in one frame. Following the shorter way around the sphere reduced the worst step on release to 11.09 px. These frames are 64 ms apart.

[Before release](0087.jpg) · [64 ms](0091.jpg) · [128 ms](0095.jpg) · [192 ms](0099.jpg)

The name moved at most 1.39 px per frame on opening, 0.92 while dragging, 1.38 on folding and 5.50 on the second opening. It stayed present. The last step above 1 px on release came at 176 ms. Dragging back along the same line in 20 steps after the first release gave 0.93 px during the reversal and 0.37 on release. Background files can briefly pass under the name. Other controls, the canvas edge and reduced motion can still require an immediate change of side.

[Motion results](motion.json) use `[distance in CSS pixels, time in ms]` for peaks and include the first 14 samples at release. `product-orbit` is the trial retaining the previous side during motion without interpolating the change of side in `moveName`. `transit-orbit` uses the final placement and two cycles. For `back-orbit` repeat the same mouse drag in reverse after the first release, stepping the clock each time, then let go again. The clearance sample compares the same label immediately below the subject with its resting position on the left.

## What happens on the next Tether step?

Start each run from the file alone in 3D Flow. Open **Connected group**, wait for rest, then increase **Tuning → Tether** from 0.020 to 0.021 with Right. Compare each centre before and after that step. The three builds differ only in the hold applied to the old files while preparing the larger group. The usual Display hold is 1.5 times mass. Even a hold at the ordinary setting of 0.020 times mass changes the arrangement. Letting the files settle freely before animating them into place gave the smallest subsequent change on both examples.

| Subject | Hold | Files | Lines | Median px | Farthest px | Centres outside canvas after step |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Rosetta manifest | Display | 102 | 258 | 62.16 | 153.61 | 0 |
| Rosetta manifest | Ordinary | 102 | 258 | 28.94 | 93.55 | 0 |
| Rosetta manifest | None | 102 | 258 | 1.43 | 11.63 | 0 |
| Engine `graph.ts` | Display | 1,089 | 4,014 | 48.68 | 404.34 | 41 |
| Engine `graph.ts` | Ordinary | 1,089 | 4,014 | 16.59 | 109.23 | 5 |
| Engine `graph.ts` | None | 1,089 | 4,014 | 0.79 | 15.47 | 0 |

[Run data](nudge.jsonl) includes elapsed time to open and settle in Chromium, including a fixed 1.05 second wait. The last Engine run took 27.0 seconds, compared with 2.5 seconds for the manifest. This was one run of each. The [separate fault after a Display switch](../../../../../../../../tests/e2e/force-graph-update.spec.ts#L449) remains.

### Repeating the comparison

The private builds used the existing 1,985-file repository data from `8f71b3acb` (SHA-256 of `explorer-data.json` was `846766d1ebc4b0ee88b5be9456afa14f5ed118d446347e865f0762ea37c203b8`). Counts and positions can change with a new scan. [The script](settle.cjs) takes the two files under comparison from the saved build at `3c1d3492b`, the rest of the client from the working tree and an already built Explorer in `dist/explorer`. Run from the repository root.

```bash
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/seeing-families/settling
output=AI-Agent-Workspace/tmp/group-tether
export TSX_TSCONFIG_PATH=./tsconfig.base.json
node --import tsx "$study/settle.cjs" build "$output"
for example in rosetta engine
do
  node scripts/browser-lane.mjs --label "group-$example" --max-seconds 285 -- node --import tsx "$study/settle.cjs" nudge "$output" "$example"
done
```
