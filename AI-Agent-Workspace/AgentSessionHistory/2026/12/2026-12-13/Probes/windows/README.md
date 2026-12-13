# The same opening from outside and in

[After trying Frost](../../2026-12-13.1.record.md#turn-15) the owner wanted a solid outside wall. The opening where the wire meets it should be the window through which a visitor sees the files. [The form can adapt](../../2026-12-13.1.record.md#turn-16). Follow [what the owner was trying to see](../../../2026-12-12/Research/haunt-and-want/README.md#when-the-owner-gives-us-opposing-aims) when earlier suggestions pull in opposite directions.

## Try it

Open `dist/Windows/Start.html` offline. The [board](sun-world.jpg) starts on Gateway. Choose **Window** or click a real opening. Drag to look across it, switch between openings or try **Moon**. Click inside to enter. Choose 2D to see the rows of the selected file, then World to go back. A push through a zoom stop also moves between maps. Escape leaves the window. This is an experiment on the [same dated sample](../frost/README.md). Explorer still has its usual controls.

In `dist/Windows/Explore.webm` look across the square frames at about three seconds. The [round opening](sun-gateway-0.jpg) to Hub is on the next wall. Move sideways and [the angle hides the files](sun-angle.jpg). Compare [SQL Server’s curved wall](sun-sqlserver-1.jpg), [Oracle’s single file](sun-oracle-0.jpg) and [Gateway in moonlight](moon-gateway-1.jpg). On the [phone](post-390.jpg), change the [selected opening](out-390.jpg) and tap inside to reach [Web.config](config-320.jpg). A window that has several files keeps the current one if possible, otherwise the first listed. Selecting a file this way does not prove which operation called which.

## Light and spacing

The [wall and road layout](panes.ts) gives all twelve distinct matched openings the same positions in the miniature and in the [live shell](shell.ts). Square frames offer a service. Round frames use one. The hollow, unmatched reference remains on the board and admits no light. A port shared by two calls still makes one hole. The [board patch](windows.patch) puts the camera lower on phones, distributes openings in rows on the visible faces and lets two pairs of roads share their first stretch from a distance. The endpoints stay separate at Gateway and SQL Server. A closer look separates the seven roads. The external lines withdraw on approach. The [guided trip with an unbroken selected line](../through/README.md) remains a separate study.

The wall blocks the view except at those positions. A thin inner lining makes a reveal at the edge. An initial single-file cloud poked through Oracle’s roof, so the fit now checks the actual surface vertices. A painted light shaft left a disc over the files when viewed end on. Sampling the light along each viewing ray removes the hard edge. The board gives the windows a translucent finish which clears on approach. Once inside, the near wall falls away for orbiting. The sealed Contracts tile opens as a section, without inventing a port.

[Day and night observations](rooms.tsv) use the same count in the native light rig. The sky changes the colour of the beam and the light on the wall. The measured ambient intensity rises from 0.8294 for [Contracts](moon-contracts.jpg), through 1.3823 for one aperture and 1.7141 for two, to 1.9352 for three in [Gateway](moon-gateway.jpg). Compare [Gateway in daylight](sun-gateway.jpg). The count contributes as `count / (count + 3)` so each extra opening brightens the interior less than the last. It is a visual cue. There is no physical daylight calculation.

A crowded wall can share frames within a role. The underlying names, files and light count remain distinct. [Synthetic geometry](stress.cjs) checked the six product shapes, two viewpoints and twelve counts from 1 to 10,000 on each visible side. [All 288 cases](crowd.tsv) fit and separate the two roles. For 10,000 names on one side of a cube that gave 24 frames. A drum gave 15. This tests placement. The actual seven-system sample does not test navigating thousands of entries or rendering thousands of roads. The smallest faces and the native opening picker need a larger study.

## From files to the outlines around cards

Around 10–12 seconds watch the [branches](branches.jpg) [spread](widening.jpg) into the [edge of the folder](edge.jpg). Compare the [six-card arrangement](folder.jpg) with the [closer view](card.jpg). The [surface](skin.ts) follows the real files and their connections as they move. It expands along those same branches until it reaches the signed distance field of the native SVG outline. This field records how far each point lies inside or outside the folder. Inflating only the file centres left a [triangular hole](gap.jpg) when the lobes touched. Growing along the wires closed it.

There is still a handoff from the sampled surface to the native vector edge. Only the top-level outline belonging to this room carries the cloud all the way through. Each of the seven systems produced one such outline on the tested route. Nested folders and the files arriving from other systems enter with their own cards. At small sizes the overview shows arrangement. Zoom in to read the individual card.

[Stepped motion](motion.tsv) at 40 ms intervals recorded 85 fold samples with a nonempty surface in both directions combined. The recording has 548 frames including holds. Stepping makes geometry reviewable and does not measure real-time speed. [Visits](visits.tsv) covered all 35 files in the systems. Both ends of 224 paths fell on the corresponding visible marks. Three files, the solution, project description and board, sit outside those systems. The [opening check](windows.cjs) selects each aperture under each sky, orbits Gateway and follows the fold for each system. [Mouse and emulated taps](check.cjs) at widths 1280, 390 and 320 kept POST selected through a sky change and reached the configuration file via the other wall. The wheel and pinch replays crossed each boundary both ways. A physical phone and trackpad remain untested.

## Repeat

Use the [Frost setup](../frost/README.md#repeat). The [installer](install.cjs) adds the patch, shape, shell and [styles](windows.css) on top of that isolated reader. From the repository root run

```bash
export TSX_TSCONFIG_PATH=./tsconfig.base.json
p=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Probes
out=$(mktemp -d AI-Agent-Workspace/tmp/windows-XXXXXX)
mkdir -p dist/Windows
node --import tsx "$p/quiet/build.cjs" dist/Windows/Start.html glass explore windows
node --import tsx "$p/windows/stress.cjs" > "$out/crowd.tsv"
run_window_replay() {
  node scripts/browser-lane.mjs --label windows --max-seconds 265 -- node --import tsx "$@"
}
run_window_replay "$p/windows/check.cjs" "$out/taps"
run_window_replay "$p/windows/windows.cjs" "$out/light"
run_window_replay "$p/frost/visit.cjs" "$out/files" 1280 760 Windows
run_window_replay "$p/frost/film.cjs" "$out/film" 40 Windows
for mode in touch push; do
  run_window_replay "$p/zoom/play.cjs" dist/Windows/Start.html "$out/$mode" "$mode" frost
done
cat "$out/film/"*.jpg | ffmpeg -f image2pipe -c:v mjpeg -framerate 25 -i pipe:0 -an \
  -c:v libvpx -b:v 3600k -deadline realtime -cpu-used 4 -threads 2 -pix_fmt yuv420p "$out/Explore.webm"
```
