# Which file catches the light?

[The owner noticed a patch that pointed the wrong way](../../2026-12-15.1.record.md#turn-35-2026-12-15t172228z) and [suggested a specular material](../../2026-12-15.1.record.md#turn-36-2026-12-15t172424z). Keep the window beam broad enough to light the room. If a line is needed to follow a call, let it be a separate line.

After trying the comparison, the [owner preferred Fluorescent, Reach and the POST line](../../2026-12-15.1.record.md#turn-37-2026-12-15t185304z). Open `dist/Daylight/Preferred.html` to revisit this combination. **Full map** opens the same selection with the Explorer controls. The [next experiment](../outside/README.md) starts with a glowing file and no line. It includes a way back to the World Map from 2D.

Open `dist/Daylight/Start.html` offline for the earlier comparison. It opens dark. In **Side**, alternate **Current** and **Glaze**, then **Fade** and **Reach**. Turn off **Names** and try **POST line**. Drag in empty space to orbit. Try **Behind** and **Glint**. In **Structure**, select **Close** to see two entries lit by one opening. These are real WebGL views of the same estate scan, built separately from the shipped Explorer.

- `dist/Daylight/Orbit.webm` runs one complete turn in 12 seconds, staying dark. The panes use the same camera at every step.
- `dist/Daylight/Receivers.webm` visits the controls, both skies and briefly Paper, then turns from the glint to the backlit side, drags and opens Structure.
- `dist/Journey/Across.html` compares the original and revised glass at the [ordinary distance of a visit from the World Map](../../Research/navigation/README.md#can-a-person-see-the-change-without-reading-the-names). The same controller offers GET and POST. Switching the call keeps the same material and the same window.

![The window to the left catches the side of the sphere in all three new treatments](000.jpg)

## Why the cap stayed on top

The [original light](../../../2026-12-07/Probes/3d-lighting/README.md#L19) predated the walls. The [sphere shader](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.ts#L501) weights world up by 0.86 and a fixed studio light by 0.14. [The room](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L644) may have to move the opening along a wall or down from the ceiling. In [the payment visit](../../Research/navigation/ends.json) the two directions differ by 52.18 degrees. The [morning change](../../Screenshots/track1-slice2b-polish/README.md) softened Paper's contribution without moving it.

The study takes the aperture that actually names the file, after the room has positioned it. Both free and contained spheres get the same assignment. The light aims from the surface to the window. The glint depends on the surface normal, the viewer and the window. Its width and height respond to apparent window size. There is no reflected scene, second camera or reflection texture.

| Finish | What to look for |
|---|---|
| Current | A warm or cool cap stays near the top even as the viewer passes the window. |
| Plain | Keep the window, room and ordinary illumination. Remove the entry treatment. |
| Metal | A bright spot moves with the eye. The shaded side goes darker. The spot can disappear entirely. |
| Fluorescent | Light spreads visibly around the edge. From the front the sphere can lose its identifying blue. |
| Glaze | A smaller moving highlight sits inside a broader patch. The unlit side keeps its original colour. At grazing angles the patch recedes to an edge. |

![Just past backlight the window appears on the right. The current cap still points up.](080.jpg)
![Across the room the same window now highlights the right side](161.jpg)
![From near the direction of the opening the soft glow can overwhelm the file colour](249.jpg)

The initial recommendation was Glaze with Reach. It leaves enough of the blue visible from the side and gives the beam a visible destination. Looking along the light, even Glaze can take over most of the disc. From behind, the edge is only a few pixels wide on a sphere with a 46-pixel radius. At overview sizes, light alone is a poor guide to a specific call.

## Where does the beam end?

![The shaft reaches farther without changing its width](06-reach.jpg)

Fade uses the production falloff. Reach carries light farther before fading near the target. The projected radii of the beam are unchanged between them. In this example its radii in the room are 11.49 and 14.25 units. A broad beam can graze a neighbour. The [shader](receiver.glsl) allows a faint contribution there. Only files actually named by that opening receive the special finish.

| Sun | Moon |
|---|---|
| ![An optional line from the active window to the surface of the controller](07-connector.jpg) | ![The colour of the sky changes while the line keeps the palette's Offers colour](08-moon.jpg) |
| ![The window is behind the eye, the line exits the frame and the moving glint is still visible](13-behind-camera.jpg) | ![Seen against the light, a small crescent and the separate line point to the opening](14-backlit.jpg) |

In the original comparison the thin line was available only for this exact selected POST reference, with a single file in its opening. It joins the glass and the sphere's surface, distinct from the existing white path between files. It can pass behind the filename. Requiring a named operation also hides a way out from a file that offers several. With a visible file-to-file path already present, the extra line risks suggesting a second call. A reply need not create another opening or light up the caller.

![In the shared room several files lie in the same part of the picture](18-structure.jpg)

| Plain | Glaze |
|---|---|
| ![Hub with ordinary illumination](20-plain.jpg) | ![Only App.config and PaymentHub.cs acquire the strong response](21-glaze.jpg) |

### What was measured

[Thirty poses](measurements.json) include six angles under two skies on two grounds, then six scene checks including the chamber off. The [measurement](measure.js) reads the GPU drawing buffer immediately after each change. Compare each pixel to Plain using the root mean square of the three channel differences on a 0–255 scale, then average those values within the projected disc. The centre covers 84% of disc area. The rim is the remaining 16%. To locate the window side even when the opening is behind the eye, project a short step from the file towards it. The projected centre and radius stayed fixed. All positive window indices checked against membership. There were no reported page, console or network errors. With the chamber off all three trial finishes matched Plain pixel for pixel.

| Glaze on dark ground under sun | Mean change at centre | Mean change on rim | Share of rim change towards window |
|---|---:|---:|---:|
| Side | 44.83 | 47.36 | 96.65% |
| Behind | 1.09 | 40.02 | 94.47% |

In the same Behind view under sun, Fluorescent changed the centre by 36.66 compared with Glaze’s 1.09. Under moonlight the figures were 28.54 and 0.69. Against the light, the glow still covers much of the disc. At small sizes this makes a recipient easier for me to spot. The tradeoff is less of the original file colour.

For Structure in Side, the centre changes for Hub's two recipients are 42.28 and 39.67. The adjacent ServiceRouting.cs measures 2.46 and Hub.csproj 0.00. These are image differences, including any overlapping geometry. They cannot establish readability or physical illuminance.

In [the moving visit](walk.json), the 266 samples through the arc held the same subject at the centre. For [the full turn](turn.json), the camera swept one cycle in 360 steps around that file. The subject stayed at (550, 373) in the source canvas at radius 62.26 pixels. The four materials were drawn in succession at each pose and captured together before advancing. This stepped movie makes no frame-rate claim. In the first trial a resting GPU view did not repaint on switching finish. Explicit redraw and reading the resulting pixels caught and corrected that problem.

### Can the colour alone locate the window?

![The old cap barely changes sides. The other finishes move from left to right with the visible window, then back as it passes behind the viewer.](sides.svg)

An [independent check of the orbit frames](sides.mts) uses the recorded eye, file and opening to decide which side the window is on. It then compares the two halves of the **saved picture**. For this one blue file under warm sun, red is a useful way to see where the sunlight landed. The [measurements](sides.tsv) give the mean red level on the right minus the left in all 360 frames, including when the light is straight ahead or behind. Each plot uses 0.48 pixels per level. The thin wiggle at 2.4 seconds is where the selected white wire passes over the disc.

For a left or right choice, take the 266 frames whose horizontal bearing lies at least 30 degrees from either end-on view. Current put more red on the window side in 65. Metal, Fluorescent and Glaze each did so in 266. The darker side of Metal and lighter side of Glaze can both achieve this. The 30 degrees define the comparison, not a perceptual threshold. This check does not establish what a person will notice, particularly with moonlight, other file colours, tiny discs or a different wire crossing the view.

### What remains outside the study

The [turn into 2D](../../../../../../../packages/explorer/src/client/views/perspectiveTransition.ts#L544) still paints an upper gradient. A production change would need to carry the highlight through that turn, check the cost of the window loop on slower devices and avoid treating the selected wire as a new link. The study does not model obstructions casting shadows between the glass and the file. The [crossing comparison](../../Research/navigation/README.md#one-crossing-at-several-scales) tests separate choices about the marks and the position of each operation.

### Rebuild locally

Make the [read-only estate page](../../Screenshots/print/README.md#repeat-locally) first. The [build](build.mts) uses [the same client](study.ts), its [own controls](study.css) and the shader above. The second build leaves the ordinary toolbar and navigation in place for matching the GET and POST camera. The [walk](walk.mts) saves the original capture including loading time. The short local walkthrough trims the two loading intervals. The [full turn](turn.mts) writes numbered frames for FFmpeg.

```bash
p=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-15/Probes/daylight
npx tsx "$p/build.mts" dist/Print/Estate.html
npx tsx "$p/build.mts" dist/Print/Estate.html --explorer
node scripts/browser-lane.mjs --label light --max-seconds 145 -- npx tsx "$p/measure.mts" dist/Daylight/evidence
node scripts/browser-lane.mjs --label visit --max-seconds 145 -- npx tsx "$p/walk.mts" dist/Daylight/check
node scripts/browser-lane.mjs --label turn --max-seconds 180 -- npx tsx "$p/turn.mts"
npx tsx "$p/sides.mts"
ffmpeg -framerate 30 -i dist/Daylight/frames/%03d.jpg -c:v libvpx-vp9 -crf 18 -b:v 0 -pix_fmt yuv420p -row-mt 1 -threads 6 -speed 3 dist/Daylight/Orbit.webm
```
