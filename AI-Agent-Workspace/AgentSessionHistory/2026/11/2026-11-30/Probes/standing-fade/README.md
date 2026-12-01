# A change of look's fade left standing on slow frames

_A historical record of the night of 2026-11-30, measured after midnight UTC on 2026-12-01 by a builder for the root, in a worktree on the day's branch at `b202d667e`, in the suite's headless Chromium through the browser lane (one other builder sharing it). The day's request is [Turn 1](../../2026-11-30.1.record.md#turn-1); the fade being drawn over the frames, and the measurements behind it, are in [the look change's record](../look-change-and-wires/README.md)._

## The question

`tests/e2e/card-slots.spec.ts` went red twice at two workers on a crowded machine, each time with a card's description (`.local-reading-purpose`) still drawn seconds after three Zoom Outs into the connections look, and passed alone. Was that (a) the load alone, a fade stepped a third of its length a frame on frames of several hundred milliseconds outlasting the expectation's wait, or (b) a fade left standing for good?

## The probe

[standing-fade.mts](standing-fade.mts) `[throttle...]` opens the case's own picture (the estate sample's `PaymentService.cs` selected, slot cards, the search off, 1600 by 1000), slows the page's processor through the DevTools protocol, and presses Zoom Out and Zoom In by real clicks in three sequences (out three times; out three, in, out; out three, in three, out three), the presses 0, 50, 100, 200 and 400 ms apart. Six seconds after the last press it asks the page whether `local-look-fading` is on, how many animations stand paused and on what, and how many descriptions are drawn at the connections look.

## Reading (b) is true

On the build of `b202d667e`:

- **1x:** fifteen sequences, nothing standing.
- **4x:** three of fifteen left the map in the connections look with the class gone but **138 transitions paused** and **11 descriptions drawn**: out three times with the presses 0 ms apart; out three, in, out at 50 ms; and the same at 400 ms. The paused ones were the reading look's leaving transitions, `opacity` and `visibility` on `.local-file-name-text`, `.node-path` and their kind, every one at 150 ms.

A frame log on the case's sequence at 4x (a temporary diagnostic, removed) showed the fade's held animations at 0, 17, 83, 117 and 150 ms, then the class gone with 138 still paused at 150 ms and 11 descriptions drawn.

**The cause.** When the reading look gives way to the connections look, the stylesheet starts each leaving element's transitions: opacity over 160 ms, and visibility switched after a 160 ms delay (`reading.css`, the zoom looks). They are pending in the frame that first draws the change, so the fade's hold takes them with its own animations, pauses them and moves them on by the frames (`heldLookFade`, `morphLook` in `controller.ts`). The fade's clock ends at the frame it passes 200 ms without moving them there. Where the last step it took stood below 160 ms (on frames slower than a third of the fade, 0, 67, 133, then the end), the visibility transition was left paused before its switch, and the description stayed drawn for good. The fade's own animations went with its class; these transitions are not tied to it. With 33 ms steps, before the second round, the last step stood at 198 ms or so, past the switch, which is why the fault came with the third.

## The mend

What the fade held is finished whenever the fade ends: at its clock's end, where a render ends it early, where a new change of look starts while it runs, and when the view is disposed (`finishHeld` in `controller.ts`). A transition then draws its end state, the description hidden.

**The browser case** `local-map-motion.spec.ts`, "a change of look on frames of 200 ms ends with nothing paused and no description drawn in the connections look": the case's picture, three presses of Zoom Out in one task and frames of 200 ms from then on (a frame loop of its own). On the build before the mend it failed, `Received: 138` paused; after it, see below.

## After the mend

- **The probe at 4x and 6x:** thirty sequences, nothing standing (no class, nothing paused, no description drawn at the connections look).
- **The new case:** green (in the `local-map-motion` run below; it had failed with 138 paused on the build before).
- **`card-slots.spec.ts` at two workers, three runs:** 11 passed, 11 passed, 11 passed (1.2 minutes each).
- **`look-change-cost` (2), `local-map-motion` (7, the new case among them), `camera-intent` (30):** 39 passed in 5.7 minutes.
- **`search-adoption-pricing`:** 3 passed in 4.8 minutes.

**Its history at two workers.** The last whole green gate before the fade was drawn over the frames, on `ac89f3866`, ran the browser suite at two workers with `card-slots` in it, green. The red came with the third of the fade's step, which put the last step below the descriptions' switch on slow frames; a machine slow enough at two workers gave it.
