# Can I push past the edge without falling through it?

[December 13, Turn 10](../../2026-12-13.1.record.md#turn-10) · Open `dist/Zoom/Start.html` locally. `RoundTrip.webm` shows the same trip with a mouse. The subject is fixed for this comparison. This is a separate build of [Through](../through/README.md) on the 38-file Payments scan.

## Try it

1. [Start with the controller](start.jpg). Zoom out until you see [all three cards](stop-0.jpg). Can you stay here as long as you want?
2. Scroll another notch or two. The [cards tilt](peek-0.jpg). Stop and watch them return, or reverse now to get closer again. Keep pushing to [enter the Gateway room](arrive-0.jpg). Its two additional files are HubProxy.cs and the project file.
3. Zoom out to the next stop. Push until [the edge of the piece appears](peek-1.jpg), then all the way to [the seven systems](arrive-1.jpg). Gateway carries an outline.
4. Zoom in. [The same piece opens](peek-2.jpg). Come closer to the controller until [the three cards reappear](peek-3.jpg). Complete the move to get the original framing back.
5. Switch from **Push** to **Pause**. Now you have to finish a stroke and begin another before each preview. Compare them when trying to stay on the overview, then when trying to leave it.

Use the wheel, a pinch or the + and − buttons or keys. The three named buttons take you straight to that view. Hover and focus do nothing to the camera. Escape releases a partial push. Reduced motion keeps the stops and the prompt but skips the moving preview and flight.

## Why the extra travel?

The owner [proposed the stop in October](../../../../10/2026-10-02/2026-10-02.1.record.md#L1063). The [previous implementation](https://github.com/jfjordanfarr/Live-Documentation/blob/6b881f00/packages/explorer/src/client/views/zoomBarrier.ts) already waited for a pause. [Every crossing was accidental](../../../../10/2026-10-08/2026-10-08.1.record.md#L726). The stop also stole space from the 2D overview. [Removing it](../../../../10/2026-10-12/2026-10-12.1.record.md#L175) restored room to zoom out. The shipped reader still keeps wheel zoom within 2D.

Here [one position](depth.ts) drives the map camera, the wired tilt, the live room and the board camera in either direction. Fit the actual folder and cards before resisting. Discard overshoot. Give the reader time to see the stop (185 ms for a wheel). In Pause wait for a gap of at least 175 ms as well. Limit a single event to 110 units. Require 380 additional units and slow rapid bursts. Release after 880 ms of inactivity. After a crossing, wait for the wheel to rest before another move. These timings and the motion distances are proposals. This comparison does not detect whether a physical trackpad is coasting.

I find the first outward tilt easier to follow than the return. On the way back the spheres cross the room to align on one plane before any card opens. At the second stop I need to see the white board outside the wall to know I am leaving. On a [phone](phone-overview.jpg) I can see the entire row at the stop but cannot read the three cards at once. [The room](phone.jpg) can hide a label when names compete.

This tests one selected subject, a real path through the controller, GatewaySettings.cs and Web.config, the five-file room and the actual board. The ordinary card controls, free panning, orbit and picking a different subject are out of the comparison. A general design still has to settle what happens without a selection, with pins across systems, after clearing the question and on a much larger map. Resizing reopens the same level at its resting distance. Changing direction can cancel the preview up to the crossing. The completed flight ignores input until it lands.

## What ran

- [Push](push.txt) bounded a 4,000-pixel wheel event followed 450 ms later by 120 pixels. Even starting at the stop, that pair reached only a partial tilt. It sprang back. A second push reversed, then all four crossings completed, restoring the original card bounds. A continuous train of 35 large events crossed just one boundary.
- [Pause](pause.txt) stayed on the overview during 13 uninterrupted wheel events. A new stroke crossed. Keyboard, Escape, reduced motion and explicit jumps worked.
- [Touch](touch.txt) used emulated two-finger gestures at 390 × 844 in Pause. Pinch once to the limit, then again to pass it, at all four boundaries. A tap and a viewport resize retained 3D. These Chromium runs checked page errors and network requests. Real devices and the owner's judgment remain open.
- The first build left unused space below the cards, squeezed the overview and kept labels over the emerging wall too long. The revision gives both cameras the same height, shows a larger overview, fades the labels earlier and exposes the wall during the push. Root reviewed 40 samples of the 12.48-second recording.

## Reproduce

First assemble the [Payments scan](../../../2026-12-12/Probes/journeys/README.md) in `dist/Branches/Estate.html`. From the repository root run the frozen build and [browser replay](play.cjs).

```bash
export TSX_TSCONFIG_PATH=./tsconfig.base.json
z=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Probes/zoom
out=$(mktemp -d AI-Agent-Workspace/tmp/zoom-XXXXXX)
mkdir -p dist/Zoom
node --import tsx "$z/../quiet/build.cjs" dist/Zoom/Start.html glass explore zoom
for mode in push pause touch film; do
  node scripts/browser-lane.mjs --label semantic-zoom --max-seconds 230 -- node --import tsx "$z/play.cjs" dist/Zoom/Start.html "$out/$mode" "$mode"
done
cp "$out/film/RoundTrip.webm" dist/Zoom/
```
