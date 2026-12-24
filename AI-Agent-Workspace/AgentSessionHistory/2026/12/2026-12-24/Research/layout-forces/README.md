# The forces that pull on the 2D map

_December 24, 2026. The owner, while a new layout was half built: "[Get very historically-informed on the competing forces expected to apply in the emergent layout of the 2D local map](../../2026-12-24.1.md)." Two readings, one of the root's and one of the peer's, of every turn on the layout from March to December, then counts on today's pictures. Text in quotation marks is the owner's unless it says otherwise._

**This is not settled.** The owner, the same day, of a note that called the design settled: "I would strongly argue that the 2D local map … does not occur to me as 100% settled." What stands below is what each force has won and lost so far, the prices we start from, and what nobody has decided.

## The forces, in the owner's words

| Force | Said | Later limit |
| --- | --- | --- |
| **The whole emerges** | "maximizing competing concerns to produce a good layout _emergently_. That is what I believe is genuinely unique" ([Nov 15](../../../../11/2026-11-15/2026-11-15.1.record.md#L360)); "I'd prefer it not be faked" ([Oct 6](../../../../10/2026-10-06/2026-10-06.1.record.md#L891)) | none |
| **Left to right** | "the incredibly strong force of left-to-right dependency relationships" ([Oct 5](../../../../10/2026-10-05/2026-10-05.1.record.md#L808)); "minimize the number of times that a node must defy" it ([Oct 6](../../../../10/2026-10-06/2026-10-06.1.record.md#L404)) | a balance, "never say never" |
| **Folders whole** | "extremely obvious which things are within similar directory parentage … unbeaten for multi-hop understanding" ([Oct 2](../../../../10/2026-10-02/2026-10-02.1.record.md#L911)) | none |
| **Short lines, over the whole frame** | "minimize the path length to the destination **cumulatively** … I suspect this might be the true reward function" ([Oct 5](../../../../10/2026-10-05/2026-10-05.1.record.md#L660)) | gives way to folders and square edges, below |
| **Folders may stretch** | "the membrane is allowed to extrude itself in both spatial dimensions … Membranes are squishy" ([Oct 6](../../../../10/2026-10-06/2026-10-06.1.record.md#L268)) | limited the next day |
| **Folders square** | "rewarded for rectangularity and punished for strange ameboid shapes, in a way which is configurable … it wouldn't form a perfect grid due to the tugs of the other forces" ([Oct 7](../../../../10/2026-10-07/2026-10-07.1.record.md#L203)) | today: "All the better if you're enforcing harder squaring", with "some nudges here and there" |
| **Level tops** | "a tiny bit taller could prevent the uneven top surface" ([Oct 13](../../../../10/2026-10-13/2026-10-13.1.record.md#L23)) | none |
| **One width, whole rows** | "tight to just 1-2 quanta of width" (today); "integer multiples of some quantized unit" ([Dec 22](../../../2026-12-22/2026-12-22.1.md#L1002)); pins on "some simple fractional 'harmonic'" ([Dec 22](../../../2026-12-22/2026-12-22.1.md#L1062)) | height is free: "Something with more symbols should be longer!!" ([Nov 5](../../../../11/2026-11-05/2026-11-05.1.record.md#L574)) |
| **No line over a card, none through a strange folder** | "more legible if things have a directionality and don't have overlaps" ([Oct 5](../../../../10/2026-10-05/2026-10-05.1.record.md#L241)) | "not 100% averse" to crossing a folder |
| **Few crossings, few turns** | "looks like steps … distract the eye" ([Oct 7](../../../../10/2026-10-07/2026-10-07.1.record.md#L255)) | never won a weighing |
| **Staying put** | "that thing should stay relatively situated inplace while the world moves around it" ([Oct 2](../../../../10/2026-10-02/2026-10-02.1.record.md#L483)) | "more open to shifting … _if we are good at keeping the camera centered on the subject(s)_" ([Dec 11](../../../2026-12-11/2026-12-11.1.record.md#L491)) |

## What the owner's eye chose when two of them met

| When | Against each other | Chosen, and what it cost |
| --- | --- | --- |
| Today | belonging, across the columns / flatter lines, column by column | **Belonging, "by quite a wide margin".** 57 crossings for 28, 57% steep lines for 16% |
| Oct 7 | every level of folder / fewer levels, 20% shorter lines | **Every level, "the clear readability winner to the human eye"** |
| Oct 6 | one rectangle for each folder / stepped outlines | **Stepped: "HOLY MOLY".** Lines climb 38% less |
| Oct 7 | stepped / nearly square | **Nearly square.** Half the steps for 0.1% of the lines |
| Oct 13 | level tops / length | **Tops, a little:** it "could afford to permit a little more connector length" |
| Oct 5 | length / crossings | **Length,** though crossings rose from 438 to 636 |
| Oct 1 | a better score / a direction one can read | **Direction.** Rings scored best and were "waaaaaay harder to read" |
| Dec 22 | thick shared roads / a line for each reference | **Separate lines:** "less real estate usage but substantially more cognitive load" |

Read together: direction first, then folders whole, then short lines, then square edges and level tops, then crossings. Length won only between pictures whose folders were whole already.

**What it stopped.** The layout half built that morning made every folder a rectangle nothing foreign may enter. That is the rule of October 5, replaced a day later because it cost 45% of the lines' climb. It was also a second engine beside the one that has solved this since October. It is gone. Held pictures now go through the same steps as every other 2D picture: columns by the shortest reach, an order by crossings, heights solved exactly.

## The same contest, counted today

[`sweep.mts`](sweep.mts), on files of this repository, BugNET and the payments sample, with one to four files held: 178 pictures. Climb is how far the lines go up and down in all; a step is one corner in a folder's top or bottom edge.

| Price of a pixel of step / of a step | One held: climb, no step at all | Two | Three | Four |
| --- | --- | --- | --- | --- |
| 0 / 0 | 0, 0% | 0, 2% | 0, 0% | 0, 0% |
| 1 / 100 | +2%, 63% | +4%, 24% | +3%, 11% | +6%, 0% |
| 5 / 200 | +8%, 85% | +12%, 40% | +12%, 23% | +23%, 39% |
| **5 / 500, where we start** | **+10%, 93%** | **+14%, 56%** | **+14%, 29%** | **+29%, 52%** |
| 10 / 1000 | +12%, 97% | +23%, 84% | +26%, 60% | +47%, 100% |
| a law | +38%, 100% | +53%, 100% | +49%, 100% | +47%, 100% |

So October's lesson holds: nearly square is cheap and the last few steps are dear. We start on the strong side because today's choice was made on square pictures. These are the sliders Membrane Evenness, Membrane Simplicity and Row Levelness under Tuning, which now drive held pictures too.

Two more, smaller:

- **Height.** A price of 4 on a pixel of the picture's height took a fifth off BugNET's picture for 1% more climb.
- **The order is where the quality lies,** as in October. Eight shuffled starts were on average 2.9% dearer than the best order found, and 28% at worst. Then letting neighbours change places brings that to 0.2% and 8%, in a median of 8 ms. The other 2D pictures do not do this yet.

## What came of it on the map

- The folder that everything on the screen shares is always drawn, once, also when it is the scan itself. Every other folder is drawn that goes round something here, and never two round the same things.
- A folder's name stands on the highest part of its outline. What a press on it brings comes out under it and stays near it: distance from the name has a price like any other.
- A file pressed in a list comes out beside its line.
- Files that use one another in a circle stand in the order in which the fewest lines run back. Before, one picture had 40 of 43 lines running backward because the plain order was taken.
- **Lines belong to folders.** Once the outlines were back, five of nine small programs, and this repository, showed lines that ran over the top or under the foot of the very folder that held both their ends, and some ran on the outline itself. A line now stays in the innermost folder that holds both, off its name, and goes round a folder that holds neither. Only between two columns of such a folder, where it holds nothing, may a line cross it, and only if the way round is more than 240 longer.
- **A circle shows in its folder.** What leads back runs along the foot of the innermost folder that holds the circle, in a row kept free for it.
- Of equally good pictures the one that moves least is taken. That never costs a line anything.
- **The hand, against the picture.** The peer played the first build with the mouse and counted: pinning a second file changed the order of old cards in 17 of 40 pictures (7 of 39 the day before), and 11 of 101 presses on a folder's name left nothing held in sight. Changing places now costs three times as much where something new is held, and forty times where only a list comes. What leaves the window costs too. Counted again on 123 presses, on the build that was kept: order changed in 8 of 34 second files and 2 of 60 folder names; nothing held was left in sight after 0 of 63 pins and 1 of 60 names.

## One more force, found that day: the window

A picture that is right on its own can still be wrong in the window it is drawn in, because the pressed card stands where the hand is. A card pressed low in the window had its answer below the edge and an empty half above it. Which of two folders stands on top is often all the same to the lines. The window now decides that: what it has no room for costs half a pixel of climb for each pixel. What is still open is how far the view may slide to show an answer, against the owner's wish that a press can be taken back in the same place.

## Not settled

**Named by the owner today:**

1. **Expanding data models.** The wish is from [December 22](../../../2026-12-22/2026-12-22.1.md#L23): "expand the symbols until they reach the very last ones … a payment submission data model whose public symbols are references to other classes of data models, which themselves ultimately terminate in hard types", with "a stack of these visual elements slightly offset" for collections, so that "even semi-technical business colleague[s]" understand. Before it: nested types as pins under their type ([March 22](../../../../03/2026-03-22/2026-03-22.1.md#L945)), and "drawing cards inside other cards" ([Nov 25](../../../../11/2026-11-25/2026-11-25.1.record.md#L158)). [The drawing](../../../2026-12-22/Research/hydration/drawings/data-model.png) made that day showed boxes in boxes. What was built instead is a sheet under the card, joined by a ribbon: "a little unpolished", "it wasn't clear how to make them go away" ([Dec 23](../../../2026-12-23/2026-12-23.1.md#L32)), "incredibly confused on what these opening mean" ([Dec 23](../../../2026-12-23/2026-12-23.1.md#L269)).
   [Opened in their place, inside the card](../names-in-place/README.md): a trial with pictures, for the owner to judge.
2. **Cycles.** Tried: the file drawn twice, which only three columns allow (until March; [Oct 5](../../../../10/2026-10-05/2026-10-05.1.record.md#L245)); short curls at both pins, taken for a file that uses itself: "Even I, interacting with the software, cannot figure that out" ([Nov 18](../../../../11/2026-11-18/2026-11-18.1.record.md#L3440)); a dashed line behind the card, which made "the text hard to read"; a whole line in amber, since December 23, and since today along the foot of the folder that holds the circle. Asked for: mark "the specific wires which are violating the left/right arrangement rule", and let 3D take over where 2D ends.
3. **From 2D to 3D and back.** Asked for since [October 2](../../../../10/2026-10-02/2026-10-02.1.record.md#L927): "When I zoom up on a little sphere in that galaxy, does it grow into a card". Until today most cards came from nowhere, and a folder's skin had no outline to become. Now a ball in a closed folder becomes the card or the line of its file, and the skin becomes the folder's outline. The subject stays under the eye all the way, and only then does the map slide into the window: that is the owner's choice of October 30, which a first version broke and a test held to. Not done: a ball shows none of its openings at rest; an open folder's skin in Structure does not travel; and what Structure does not draw still comes from nowhere.

**Found while reading:**

- Which pays when four or five files are held: square edges cost most there.
- One very steep line, or many slightly bent ones: the price counts only their sum.
- Whether a tall column should become two.
- Whether folders should visibly strain when a card is dragged ("this impression of forces-in-contention", [Oct 6](../../../../10/2026-10-06/2026-10-06.1.record.md#L891)).
- Whether the names of a held card should follow their lines, as a neighbour's do. Accepted for all cards on October 5; held cards have kept their file's order since December 23.

## To do it again

[`contest.mts`](contest.mts) draws chosen files at several prices beside one another, without a browser. [`sweep.mts`](sweep.mts) counts over many. [`journeys.mts`](journeys.mts) presses through real pages with the mouse and checks after each press that nothing overlaps, every card lies in its own folders only, and the same press puts everything back. On the build that was kept it pressed 82 times: nothing stopped or overlapped, the same press took everything back, and in 3 presses what was pressed slid from under the pointer, two of them with seven files held.
