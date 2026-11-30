# The change of look shown, the stillness before it, the wires and a label's words: measurements of 2026-11-30

_A historical record of 2026-11-30, not a current document. A builder measured these for the root between 19:10 and 20:30 UTC, in a worktree reset to `ac89f3866`, on the development machine in the suite's headless Chromium, through the browser lane, with two other builders' runs on the machine (the one-minute load is given with each number). It is the evidence under four mends of the 2D Local Map asked of it that evening, after [the landing's jump](../landing-jump/README.md) was explained; the owner's request behind the day's work is [Turn 1](../../2026-11-30.1.record.md#turn-1)._

## The instruments

All run from the repository's root after `npm run build` and `npm run live-docs:visualize`, through the browser lane (`node scripts/browser-lane.mjs --label <who> -- <command>`).

- **The motion sheet's real clock** (`npm run motion:sheet -- --only landing --clock real --runs 5`): five cold landings on the link that retains `graph.ts` and `staticBuilder.ts`, every presented picture and every frame the page is given, logged.
- [fade-seen.mjs](fade-seen.mjs) `<log.json>...` reads those logs: the stillness (the longest time between two new pictures from the arrival's ease on, which ends with the first picture of the new look), the new pictures presented while the class `local-look-fading` was on in the new look (a floor: a fade's picture presented after the page saw the class go is not counted), and the long tasks inside the stillness.
- [look-wheel.mts](look-wheel.mts) `<out> [label] [runs] [built site]`: on the same picture, the Zoom In button back to the reading look, then the wheel out a notch at a time at the window's middle until the look changes, once to the connections look and once on to the overview, each crossing logged in the motion sheet's form for fade-seen.mjs. It also counts the map's elements and those in wrappers wholly outside the window.
- [cells-words.mts](cells-words.mts) `[built site] [loads]`: every writing of a directory label's `--cells-words`, with the look, the camera and the words' text and type at that moment.

The sheets and logs themselves were drawn in the builder's scratch folder and are not kept; the numbers below are copied from them.

## The change of look shown (the first mend)

**Before** (the worktree's build of `ac89f3866` with nothing changed, load 2.0 to 2.2): the stillness after the ease was 1,314, 1,347, 1,457, 1,235 and 1,392 ms, and no new picture was presented while the fade ran, in five landings of five. Inside each stillness stood the four tasks [the landing's record](../landing-jump/README.md) names: the change (590 to 720 ms), the frame callbacks it scheduled (110 to 160), the fade's end with its forced restyle (150 to 180) and the browser's frame (400 to 500).

**What was tried, and why it did not do.** The brief's form was to start the fade's 200 ms timer at the first animation frame after the change. A CSS animation's clock starts at the frame that styles it, so the timer alone could only keep the class on after the animations had ended. Holding the animations at their start and playing them from the first frame after the change, then from the second, each gave one picture of the fade, at its start (five landings of five each, load 2.1 to 3.4): the frame after the change's own was itself held 0.4 s, by the browser's commit waiting on the change's painting, so the fade ran out inside it. Which frame is held depends on the browser's pipeline, not on the page.

**The mend.** The animations the change starts are held at their start once the frame that first draws the new look has made its layout (a ResizeObserver's first delivery, `afterLayout` in `layout-measure.ts`), and the frames move them on: each animation frame after that one moves them by the time since the frame before, at most 33 ms. The class goes when that clock passes the fade's time. On a machine that draws every frame the fade runs in its own 160 ms; on one whose frames take 0.4 s it still runs over five or six frames.

**After** (load 1.7 to 2.6): **five new pictures were presented while the fade ran, in each of five landings**, 85 to 290 ms apart (run 1: at 7,284, 7,569, 7,683, 7,780 and 7,869 ms from the load); the page was given eight frames with the class on. The stillness before the first of them was 1,107, 1,101, 1,119, 1,040 and 1,077 ms: the fade's end and its restyle now come after the first picture of the new look, not before it.

**On the stepped clock** (`--only arrival --clock stepped --against <the before build>`, frames 80 ms apart): every card's place is the same in all sixteen frames and at rest. Frames 11 and 12 differ by 77,000 and 137,000 pixels: in the build before, the cards' names already stand at the new look's size in frame 11; in the mended build frame 11 shows them part way and frame 12 nearly there. From frame 13 on the two builds differ by the same 800 pixels in every frame, the wires of the third mend below (that build carried it).

**What a person sees now.** The camera comes to rest with the reading look's small grey prose; about a second later (on this machine) the names grow from their held reading size to the connections look's, in five pictures over about 0.6 s, the descriptions fading as they go; then rest.
