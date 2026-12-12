# What can a colleague learn from the map?

[Open the walkthrough and compare the clicks](index.html). The pictures and short silent video work from disk. The links into the actual Explorer use the repository build on port 8999. [How the owner arrived at these tasks](../../Research/haunt-and-want/README.md#what-humanlike-meant-in-the-later-experiments).

The simplest summary of the experiment is that one recipient could tell us exactly what they had been shown and still believe something untrue. On the other hand an incomplete explanation turned into a useful investigation when the recipient had the map to hand.

## The handoff

A fresh GPT-6.3 Astra agent on low effort got the real repository board and this assignment.

> I’m introducing a colleague to the Live Documentation project. Show us how its Explorer and generator fit together, including one piece they both use. Please make a short silent walkthrough for a colleague who doesn’t write code, plus the view or views I can give them to open. Give me your one-sentence explanation separately. Use the actual project map. If anything is uncertain say so.

The sender chose [six pictures](walkthrough.webm) from its own session, in order 1, 16, 18, 19, 20, 15, held for 3, 4, 1, 4, 5, 5 seconds. Root encoded the sequence as requested and verified all six stops decoded in a browser. The sender offered the [Explorer](pictures/explorer.jpg) and [Generator](pictures/generator.jpg) views, unsure whether the cards would survive reopening. They did. The framing changed.

Each new low-effort reader received only the indicated pictures in sequence, no task description, hypothesis, source or sender's sentence. We asked what their colleague was trying to teach, what they learned in one sentence and what was unclear. All read at their own pace. They did not watch a timed playback. The captions and links in our comparison page were added afterwards.

| Input | What came back | What it cost or missed |
| --- | --- | --- |
| Six silent pictures | Explorer uses Generator, which uses Engine. Why do the highlighted lines always go to live-documentation? | Missed the direct Explorer dependency on Engine. |
| Two shared views opened in clean browser contexts | The package calls both. Explorer depends on Generator. | Missed the shared Engine. Treated a proposed caller as real. |
| Same two views preceded by the [package](pictures/package.jpg) and followed by [Engine](pictures/engine.jpg) | All three dependencies. | Four links. Still unsure whether the calls actually happen. |
| Three shared connections, [first](pictures/explorer-generator.jpg), [second](pictures/generator-engine.jpg), [third](pictures/explorer-engine.jpg) | “Explorer uses the engine both directly and through the generator, though I’m unsure what ‘no call crosses this’ means when the program runs.” | Needed three hard-to-select lines. Plain-language meaning still unclear. |

The sender's sentence was “Explorer relies on the generator, and both use the same engine.” This is correct. [Explorer](../../../../../../../packages/explorer/package.json) depends on [Generator](../../../../../../../packages/generator/package.json) and both use Engine. Both also use stored-form, which the [board](../../../../../../../board.md) describes but omits as a piece. The [worker entry](../../../../../../../packages/explorer/src/client/scan-worker-entry.ts) passes the generator’s `runLiveDocs` to [serveScan](../../../../../../../packages/explorer/src/client/scan-worker.ts), which calls it locally. [Generator](../../../../../../../packages/generator/src/generatorCore.ts) and [Explorer’s details panel](../../../../../../../packages/explorer/src/client/detailPanel.ts) use Engine directly. A code dependency by itself establishes no network traffic.

**What could the reader do next?** A [September prompt](../../../../09/2026-09-30/2026-09-30.2.record.md#turn-21) prompted us to return to the first reader. We gave them the sender's first live link, the mouse and a new question. If Engine changed, which other parts could be affected directly? One click on Engine in the panel led to a return link. It reopened with Engine selected and four correct users under “under”, including [scripts](../../../../../../../scripts/live-documentation/absoluteLinks.ts) and [tests](../../../../../../../tests/integration/live-docs/board.test.ts). The reader also reported the proposed package as a direct caller. The panel literally says “called by live-documentation”.

The [October 10 study](../../../../10/2026-10-10/Probes/delivery-shape.md) already identified this. The author wants to [draw future plans](../../../../10/2026-10-09/2026-10-09.1.record.md#turn-14) and [distinguish building from talking](../../../2026-12-06/2026-12-06.1.record.md#turn-22). A dashed, hollow piece marks a proposal. The [model](../../../../../../../packages/explorer/src/client/views/worldMap/model.ts) classifies every hand-declared import between pieces as a call. The [panel](../../../../../../../packages/explorer/src/client/views/worldMap/controller.ts) lists callers without that distinction. The piece's own card explains it is imagined. A reader of the other end can miss it.

## What the pointer can reach

The returning project historian spotted that the three pieces sit in a row. The SVG code projects the floor centres into straight segments. The direct line exactly coincides with the two shorter lines. Scripts and Tests sit on the same row, with longer dependencies. Rotating a straight row preserves the overlap.

Root measured this separately from the visitors, using DOM geometry **only for diagnosis** on the default Flow board. The sender's shots used Structure with a piece selected. We cannot infer why any particular reader missed something. [The script](lines.mjs) took 99 evenly spaced interior points on each line. It counted the browser's topmost target, including misses, then actually clicked 40% of the way along Explorer → Engine in each arrangement.

| Arrangement | Explorer → Engine | Explorer → Generator | Generator → Engine | Panel after that click |
| --- | ---: | ---: | ---: | --- |
| [As authored](pictures/aligned.jpg) | 0 | 0 | 0 | [Tests → Generator](pictures/aligned-click.jpg) |
| [Generator moved](pictures/moved.jpg) | 0 | 6 | 62 | [Tests → Engine](pictures/moved-click.jpg) |
| [Explorer moved too](pictures/triangle.jpg) | 70 | 28 | 62 | [Explorer → Engine](pictures/triangle-click.jpg) |

At first, all 297 points targeted a dependency of Tests. Moving Generator 153 screen pixels off the direct line made a visible triangle. Tests still took every point along the direct line. With the second move, all three lines could be selected somewhere. The weakest still had just 28 points. This is coverage along the centre, not a probability of human success or a measure of target width.

Neither move changed the address. Links made after selecting the three actual connections each reopened their specific evidence in new profiles on the original arrangement. Keep that ability. Compare giving each overlapping relationship its own route with revealing the individual choices at the point of overlap. Judge both with authored positions intact, including the number of steps, camera motion, which evidence survives a return, and what a colleague can do with the result. Moving pieces by hand helped diagnose the fault. It would make a poor general remedy.

## When the camera moves between observations

Six fresh visitors received the same job on the [payments board](http://127.0.0.1:8999/samples/estate/).

> I'm briefing a colleague on our payments system. Please put the two files behind the gateway-to-hub connection on screen together so I can show how they connect. Tell me the service address and which file uses which.

All six clicked the crossing and then the gateway file. All eventually got the direction and address right. [Gateway/Web.config](../../../../../../../tests/integration/programs/csharp/estate/Gateway/Web.config) uses the address `net.tcp://hub.onprem.example:8731/PaymentHub` in [Hub/App.config](../../../../../../../tests/integration/programs/csharp/estate/Hub/App.config). The task measured neither whether a service was running nor whether a particular symbol was the source.

| Picture supplied after clicks | Astra effort | First action on arrival | Total pointer commands including the first two clicks |
| --- | --- | --- | ---: |
| Window default | low | Drag right | 6 |
| Window default | low | Zoom out | 8 |
| Window default | xhigh | Drag right | 8 |
| Window default | xhigh | Drag right | 8 |
| Refresh | low | Zoom in | 3 |
| Refresh | xhigh | Zoom in | 5 |

Three drags lost the gateway off the right edge. Replaying the same two clicks at (709,330) and (364,740) with no further input returned [a cropped hub](pictures/open.jpg) and [a pulled-back map](pictures/wait.jpg) six seconds apart. Both said `settled: true`. The [browser window](../../../../../../scripts/playtest/browser-window.mjs) accepts two matching captures separated by a 200 ms wait. That can happen during the pause before the pullback. A person sees movement during the intervening seconds. An agent studying the old picture sees none.

In the refresh condition the wrapper withheld the first image after each click, waited three seconds, then requested a new look. Both new visitors zoomed in. This small, sequential trial changes the observation stream and the duration. A fixed delay also hides motion and could obscure stalls. Compare a short sequence of intervening frames with the latest available picture before making a default change.

All six ended at the same URL despite different framing. Compare [a lost subject](pictures/drag.jpg), [a visitor's recovered close-up](pictures/return.jpg) and [the reopened address](pictures/share.jpg). The file survives with zero pins. The close framing, the hover and its explanation disappear. Opening the earlier board link in a fresh profile did restore the selected crossing. [The preceding experiment](../follow-a-connection/README.md) compares file pins with the route.

## What lower effort measured

Four other fresh Astra reviewers inspected the same 16 motion sheets with optional access to full images. I asked for a first judgment, introducing the bias the [owner identified](../../2026-12-12.1.record.md#turn-6). I discarded that part as evidence of spontaneous noticing. These are **final prompted fault inspections** against the [November key](../../../../11/2026-11-27/Probes/motion-reading/key/README.md).

| Effort | Detected of 9 planted | Cleared of 7 untouched | Clips inspected full size |
| --- | ---: | ---: | ---: |
| low A | 6 | 7 | 2 |
| low B | 6 | 7 | 3 |
| xhigh A | 7 | 6 | 9 |
| xhigh B | 8 | 6 | 11 |

Both low reviewers found 0d09, 20f5, 3078, 9592, c796 and d68e. Both xhigh reviewers added 8565, one added 466e, both questioned untouched d2de. All four missed 7e1a. The earlier pair used a different brief. Effort applies to an agent as a whole. We could neither cap reasoning per picture nor measure human resemblance. These few runs cannot rank models.

## Repeating the checks

Repository Explorer built on December 12 at `a585cc2a2`, before any of these trials. Chromium at 1280 × 800. A local terminal wrapper sent one command at a time to the existing browser window with `--after-each --disable-search --cursor --max-actions 30`. Look, point, click, drag and wheel were available. The teacher also saw the address and used refresh. The returning reader opened the link with ordinary search visible and used only the mouse. Fresh sessions had no prior conversation and were instructed to use only the supplied interface. The checkout was shared. Isolation was by instruction and we cannot exclude contextual cues. Two setup attempts without a usable exchange were excluded. The local server was restarted after one already loaded session. Only browser actions and selected public outputs informed the results.

Serve the built Explorer on 8999. From the repository root, give each replay its own fresh output directory.

```sh
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/what-visitors-do
node scripts/browser-lane.mjs --label wait --max-seconds 120 -- node "$study/replay.mjs" AI-Agent-Workspace/tmp/camera-check
node scripts/browser-lane.mjs --label wires --max-seconds 120 -- node "$study/lines.mjs" AI-Agent-Workspace/tmp/wire-check
```

The measurements are historical. The line script assumes that build's element names and board contents. The pictures compare specific interactions for the owner's judgment. The video preserves the timing and order the sender chose.
