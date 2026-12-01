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

## The gate's two reds of the fade (fifth round, early on 2026-12-01)

**`zoom-looks.spec.ts`, "a change of look moves the held parts…".** It read, the moment after a press, the animations running in the animation's own sense; since the fade's animations are held paused and moved on by the frames, none is. The case now reads the twenty frames after a press made inside the page: where motion is welcome a `local-look-*` animation must be seen to advance, and where the person prefers reduced motion nothing may be held or running in the map and the fade's class may not be on. On the tip's build (`fa6551f23`) the welcome half passed and the reduced-motion half was red: no animation and no transition, but the class on at all four changes, holding the search and the wires for the fade's frames with nothing drawn under it (the stylesheet draws under the class only where motion is welcome). `morphLook` now begins no fade under reduced motion. On a build with the fade switched off the welcome half is red (`advancing: []`, the descriptions' own transitions seen and not counted as the held parts moving); a first form that counted any advancing animation stayed green there and was sharpened.

**`search-bar.spec.ts`, "one search finds directories, files and symbols…".** It ran out of the harness's default 30 s. The case was timed with temporary lines (taken out after), and [settle-gap.mts](settle-gap.mts) replays its landing and three choices against a built site, timing each `localMapSettled` with the search's status at its return.

- *Alone, the search's defaults of 2026-11-30:* the case reached its last settle at 30.1 to 33.3 s (landing 10.4 to 11.9 s, symbol 1.3 to 2.0, directory 0.7, the file's choice 9.6 to 12.8); whole, 33.1 to 34.8 s. Beside `local-map-directories.spec.ts` at two workers: 35.8 and 36.2 s to its last settle.
- *Alone, the search as it was (Order Starts 2, Least Gain 0 in the stored tuning):* 42.3 to 43.6 s to its last settle (landing 15.0 to 15.8 s, the file 15.9 to 16.4), whole 44.4 to 46.0 s.
- *The probe, `ac89f3866`'s own build against the tip with the mend, two runs each, 1280 by 720, alone:* every `localMapSettled` returned with the search `settled`, and nothing of the search changed in the 15 s after the last one, on both builds. The four settles took 36.9 and 38.2 s on `ac89f3866`'s build (landing 15.7 and 15.9 s, the file 14.0 and 14.9 s) and 24.8 and 25.6 s on the tip's (landing 8.8 and 9.3 s, the file 11.2 and 11.3 s).
- So the settle did not return in a gap before the search had run, on either build, and the map rests sooner today than on `ac89f3866`. The 18.7 s that case took in the gate on `ac89f3866` is not reproduced by that build here; its cause was not found.
- One thing seen beside it: on the tip's landing the fade's class stood 3.0 to 3.2 s after the change of look (6.08 to 9.29 s, 5.78 to 8.81 s), longer than three of its steps should take at that load. Not traced.
