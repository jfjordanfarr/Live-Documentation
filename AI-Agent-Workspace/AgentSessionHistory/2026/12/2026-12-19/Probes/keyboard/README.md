# Where Tab took me in 2D Structure

On December 19 I opened [the same client folder](view.txt) as [the two-pin walk](../../2026-12-19.1.record.md#L390) in a fresh Chromium profile at 1366 × 768. The ordinary Explorer had the new schematic names. These measurements precede the keyboard repairs. No search, stored preferences, trial page, or commands to focus a specific control.

## Three first visits

1. **Follow the path at the top.** Tab four times. The folded path opens at `packages`. Tab once more. The outline disappears and focus goes to the document body. Enter does nothing. The next Tab lands on `src`, skipping `explorer`. The [header style](../../../../../../../packages/explorer/src/client/styles/shell.css) hid the intervening buttons as soon as the previous button lost focus.
2. **Read an action at Fit.** Press Fit at (446,727). Tab around to Skip to the map and press Enter. The first folder name becomes smaller as it gains focus. On [download.ts](filename.jpg) the name shrinks too. [One more Tab](connected.jpg) leaves a 37 × 8 px control and drops the file name. The next two commands measure 15 × 8 and 51 × 8 px. At this scale Tab skipped Pin and More.
3. **Pin the first file at reading size.** Tab, Enter on Skip to the map, then Tab ten times. Enter on Pin keeps [download.ts near the left edge](pinned.jpg), with most of its neighbours now outside the window to the left. Tab twice to Centre. Enter moves the card to the middle but the Centre button disappears and focus returns to the body. Resize to 390 × 844, press Tab and [look at the upper left](narrow.jpg). Part of a folder has an outline. Its focused name button is entirely off screen at x = −40 to −7. It stays there after widening the window again.

[Focus measurements](focus.jsonl) give the control and its rounded screen rectangle in CSS pixels (left, top, width, height). The last field records the Explorer’s history position. It stays at 0 through Pin, rises to 1 on Centre, and returns to 0 on Back. The [history test](../../../../../../../tests/e2e/explorer-history.spec.ts#L46-L79) deliberately treats a pin inside an opened folder as part of that place. The [owner left the size of a Back step open](../../../../11/2026-11-29/2026-11-29.1.record.md#L984).

## After the keyboard repairs

1. **Places.** The [1366 px strips](places.png) show the old path above the new one, seven frames each. Only the header stylesheet changed in that comparison. Tab now reaches `packages`, `explorer`, `src`, `client` in order. Shift+Tab retraces them. [At 981 and 812 px](places-narrow.png) the active name still fits. At 981 px the path scrolls sideways, clipping names on either side. The [measurements](places.txt) give each stop’s title, button width, available text width and full text width in CSS pixels. The [browser test](../../../../../../../tests/e2e/shell-accessibility.spec.ts) follows both directions.
2. **At Fit.** The file keeps its name through [Pin](pin-after.png), More, Centre, Connected, All and [connections outside this view](outside-after.png). Each command now has a legible label while focused. Pin’s label covers part of the `search` folder above it.
3. **After Centre.** Focus returns to the `download.ts` name, spanning x = 514–852 on desktop and 51–340 after narrowing. [Tab now reaches Pin](narrow-after.png) inside the window. The edge labels for files off screen still covered the start of `downloadFactsJson` on this build. [A later check of the same steps](../map-details/README.md) shows the compact buttons leaving that row clear and following the link to `sources-view.ts`.

The [map measurements](map.txt) record those last two walks on the 02:22 UTC build of the same view. Each line ends with the focus rectangle, history position and any temporary command label. The SHA-256 of `static/index.js` was `251e8225d792ddca423ab9d251b0bc9d316a4a2837f8c225e9f28fabeac5e841`, of `static/styles/local.css` `4a181c782b314542d53b88e16439631ce697e8c4d0ab6a4338c55d383b26318b`.

## Repeat

With the repository Explorer built and served locally, run [the capture](capture.mjs) from the repository root. Supply the serving address. The script prints its temporary output directory. It replays physical keys, so an improved Tab order can change the subjects. Read the names in the output before comparing any two frames.

```sh
node scripts/browser-lane.mjs --label keyboard -- node AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-19/Probes/keyboard/capture.mjs http://127.0.0.1:8999/
```

The first three visits used the 02:10 UTC working build after `e094c7f1f`, including uncommitted Explorer changes. These SHA-256 values identify that build. The pictures and measurements preserve the observations because a checkout alone cannot reproduce it.

| Served file | SHA-256 |
| --- | --- |
| `explorer-data.json` | `89303e404ee7836ef9c522616d37f56dde34d6af694a724f1c75c87047156480` |
| `static/index.js` | `ee9f169d47bba3a61810e632fc5acd0f0f12f291534010f38c63c505816a57fd` |
| `static/styles/shell.css` | `e3dfdfa19c8cdcc1de78aa809854b4f81825eee2cb0770edf4f74059b594eca8` |
| `static/styles/local.css` | `9d010f939d4caab701e2b98d304a5e5fd84be418d5fa60f12db300287b3fe9c0` |
