# Seeing a family of programs

Open the first of the [view codes](settling/views.txt) in the Explorer for this repository. In 3D Flow, press **Connected group**. Turn the picture, let go and close the group. Compare [the first view](start.jpg), [the open group](expanded.jpg) and [the slow-motion replay](orbit.webm). The [pinned manifest code](manifest-view.txt) opens the expanded group directly. To locate a particular language, use the third code in the first list. It also asks for each of the nine folders.

In [January](../../../../01/2026-01-14/2026-01-14.1.md#L1747) the owner predicted that related programs written in different languages would make a recognizable pattern. By [February](../../../../02/2026-02-24/2026-02-24.1.md#L2509) they could see it. There were seven variants at `7de98456b`, eight at `bc4c589aa` and nine at `e254096f8`.

The ordinary picture has one bubble for 17 neighbours of the manifest. How can nine languages make 17 neighbours? Eight list an entry point and a compiler comparison file. Ruby lists only its entry point. Follow links either way until there are no more files and we get 102, including the manifest. Set the manifest aside and they separate into nine connected groups even without the folder names. The [version with folders](settling/short.jpg) adds a 103rd file, an isolated C# result. [What that costs in space, time and names](settling/README.md).

## Did we keep our place?

Compare each visit with its own starting frame at 1440 × 900. Ordinary Fit moved the manifest about 225 CSS pixels. Keeping the camera still left 25 centres outside. Fitting around the manifest recovered the ends of the motion but let it travel 197.81 px in between. Following its changing position during the transition took that down to zero at the precision recorded. All 102 centres were inside the canvas clear of the controls at the end of the opening.

An early name placement jumped 96.51 px on opening. Holding its side until release left a jump of 93.07 px after turning. The shorter path around the sphere brought the largest step on release to 11.09 px. Freezing the label there would cover four other centres. See the [four frames and clearance check](settling/README.md#following-the-name).

[Motion summaries](motion.jsonl) are in the following order.

1. Early trial that met its target only at rest. The probe could not identify the label on this build.
2. Following the manifest each frame. The label could still jump sides.
3. The filmed visit with the label moving around the sphere. The hand turns the map 57.79° in 320 ms. Inertia adds 11.92°. Closing clears the 17.18 px offset after this orbit. Repeating the expansion and collapse leaves the centre in place.
4. The comparison holding the name in place until release, then jumping to the clear side.
5. Opening a shared, already expanded view. After the turn and coast, only 93 of 102 centres clear the window and controls. The subject stays visible. Reopening the group puts all 102 in view again.

Distances are CSS pixels. Peak pairs give distance and elapsed milliseconds within that event. `clear` counts centres in the canvas clear of the measured controls at the end, `miss` counts samples missing the subject, `unlabelled` counts samples without a visible name element. These checks cannot tell whether a person can distinguish every file. The clock advances both page and script animation by 16 ms per frame. The 382 pictures play at 10 fps, a slowdown of 6.25×. This measures the designed motion, not wall-clock responsiveness. A separate run on a 1,089-file group took [27 seconds](settling/README.md#what-happens-on-the-next-tether-step).

## Arriving from World Map

Entering the piece for the entire scan used to ask 3D to open every directory. On the 1,985-file scan, [Whole at arrival](structure-whole-arrive.jpg) showed just the Scan root label and no sphere of radius at least 5 px after the 1.45 s wait. The subsequent 75 s wait for idle timed out. The [ordinary Structure view](structure-settle.jpg) has 26 bodies at rest, six reaching that radius. [Flow](flow-settle.jpg) answers a different question about connected files. Root entry now keeps the folders available to explore. Whole remains an explicit choice.

## Repeat

Run in the repository with a built Explorer served at the address below. The [browser test](../../../../../../../tests/e2e/connected-group-3d.spec.ts) checks the drawn files against transitive closure and the direct lines against the program manifest. The [arrival script](arrive.cjs) records beside itself. The [journey script](journey.cjs) takes an output directory. Append `expanded` for the cold opening, or replace `pictures` with `real` to measure time between animation frames.

```bash
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/seeing-families
out=AI-Agent-Workspace/tmp/families
export TSX_TSCONFIG_PATH=./tsconfig.base.json
node scripts/browser-lane.mjs --label group --max-seconds 295 -- node --import tsx "$study/journey.cjs" http://127.0.0.1:8766/ "$out" rosetta pictures 2
cat "$out"/????.jpg | ffmpeg -f image2pipe -c:v mjpeg -framerate 10 -i pipe:0 -an -c:v libvpx -b:v 1800k -deadline good -cpu-used 4 -pix_fmt yuv420p "$out/orbit.webm"
```
