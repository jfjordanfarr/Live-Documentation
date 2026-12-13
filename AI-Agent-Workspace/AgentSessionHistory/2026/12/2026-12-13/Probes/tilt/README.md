# What can a tilt reveal?

Open `dist/Tilt/Start.html` directly. In **Wire**, press **Look behind**. Drag the slider back and forth. Try **Tests** and **Packages** at the same angle. Escape lays the card flat. Hover and keyboard focus leave the angle alone. Reduced motion skips the animation.

The [owner’s invitation](../../2026-12-13.1.record.md#turn-7) led to a trial on the Python Rosetta fixture. Its code excerpts competed with the wire. After [Turn 12](../../2026-12-13.1.record.md#turn-12) we used two files from the Explorer itself. Three selected type references fit on two real Local Map card faces. The study omits unrelated rows, other wires and normal card actions. Both test rings use the active palette’s test mark.

- **Wire** · [Flat](flat.jpg) · [Turning](turn.jpg) · [Open](open.jpg) · [Phone](phone.jpg). Follow the square at WorldSky to the circle at worldSkyFromDataset, which [declares that return type](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.ts#L50). The ordinary wires from ChamberShape reach a [parameter](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L280) on each of [two functions](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L849) throughout. The large loop makes this pair plain in isolation. A second loop or a neighbour in the same space could obscure it. This example has no multi-file return.
- **Tests** · [Filename](behind.jpg) · [Opened](test.jpg) · [Phone](test-phone.jpg). The [test](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.test.ts#L4) imports that function and ten other names from the file. The import explains the association. It tells us nothing about whether those tests pass.
- **Packages** · [Shared base](packages.jpg) · [Phone](packages-phone.jpg). [Lighting](../../../../../../../packages/explorer/src/client/views/forceGraphLighting.ts#L25) imports three names from the package `three`. [Chamber](../../../../../../../packages/explorer/src/client/views/forceGraphChamber.ts#L25) imports nineteen, including types. [Explorer’s manifest](../../../../../../../packages/explorer/package.json) declares `^0.186.1`. Those are separate scan facts. The study compares their names and shows one dependency shared by these files. It draws no resolved package wire and makes no attempt to establish installation, transitive dependencies or a full inventory.

## Replay

From the repository root with the regular build and this checkout’s `dist/explorer/explorer-data.json` and static styles ready, run

```sh
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/Probes/tilt
node "$study/build.cjs"
node scripts/browser-lane.mjs --label tilt --max-seconds 150 -- node "$study/replay.cjs" AI-Agent-Workspace/tmp/tilt-replay
```

[Build](build.cjs) checks the scan’s import lists and version range against TypeScript and the manifest. [The study](tilt.js) uses the Explorer’s graph projection, card factory, tilt and lace geometry. The card pivots at its lower edge. The label centres follow the projection while the letters resist compression. Only the selected loop opens. The back span sits under the opaque face.

An early horizontal span disappeared because its gradient had no height. Another trial pinched a curl to an invisible width during the turn. The wire now uses screen coordinates and keeps its width across the moving centreline. The [first narrow turn](crossed.jpg) crossed the filename. [The same angle](clear.jpg) keeps the bend outside the moving edge.

[Offline Chromium replay](replay.cjs) · [105 samples](pixels.tsv). At 320, 390, 768, 800 and 1366 pixels wide, the slider advanced in five-point steps from flat to open. Endpoint error rounded to at most 0.01 px. At a tolerance of one pixel on either side the colour check found no gaps along either curl or either ordinary wire. The centre intentionally disappears behind the card early on. Its entire length was visible in every sample from 75% onward. No sampled foreground path ran through a label, and the smallest title box was 15.01 px high. The replay also used touch emulation, keyboard controls, reduced motion and an interrupted turn. The measurements cover the sampled positions of this fixed pair.
