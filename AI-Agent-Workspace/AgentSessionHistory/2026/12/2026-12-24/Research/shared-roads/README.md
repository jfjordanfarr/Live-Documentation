# Roads as one force among the others

_December 24, 2026. Two trials with pictures, not the product: where a line runs changes only after the owner has seen it. The second is kept as [a patch](roads.patch) against the commit it lies in. The first is in the history of this folder, at commit `6cdd6ca7c`. A [third trial](../follow-the-lines/README.md) of the same evening takes this one in: its roads run from folder to folder, and only on large maps._

## What was asked

In the morning the owner asked "whether the idea of optimizing for 'road consistency' has ever been factored into the cumulative layout as just _a_ factor rather than the entire driving force of the layout?" It had not ([below](#what-was-said-and-built-before)). The first trial gave every line a strip of its own on a shared road. [Their verdict](../../2026-12-24.1.md#owner--2026-12-24-1943-utc): "this isn't _quite_ the same as what I requested".

| The owner's words | The second trial |
| --- | --- |
| "'guitar strings' were stil present, rather than **wire bundles whose thickness linearly indicated the number of combined wires in the bundle**" | What a held file has on one side is one wire. It is as wide as the lines in it are many, at every place along it, and grows and narrows where a branch comes in or leaves. |
| "whose contents could be easily delineated by some graphical **panel so that a user could easily navigate along any of the connectors**" | Pressing a road at any place lists what runs through it there, a row for each line, under the file at the far end. Pointing at a row lights that line alone, from pin to pin. Pressing either name takes the camera there along the line, and the panel stays for the next. |
| "there should be some **overlap between that concept and the cost of avoiding wires which cross _through_ a membrane** … to which they are not a member" | A new price in the layout of the cards: a line that passes between two columns through a folder that holds neither of its ends. The room kept for a road between two cards is as high as the road is wide. |
| "it didn't end up combining wires that are part of an ostensible bundle that is being **funneled onto a functional roadway**" | Every line of a road goes up and down in the middle of the room between two columns, and all that joins the same two cards goes one way. |

Older words settled the rest. On [October 6](../../../../10/2026-10-06/2026-10-06.1.record.md#L369): "another force: the force directing against wires crossing membrane boundaries for which they are not a member". On [December 22](../../../2026-12-22/2026-12-22.1.md#owner--2026-12-22-2207-utc--sent-while-claude-was-working): a "collapsed-to-zero-gap-between bundle" with "branching around their centers", "REALLY EASY to follow the connections of one symbol", and "'Pill-like elements' in a panel which could be clicked and the camera would automatically frame what needed to be known".

![Two files of BugNET: today on the left, with roads on the right](two-files-of-bugnet.png)

![What a road carries: one row pointed at, and its line lit alone](what-a-road-carries.png)

![Three payment files](three-payment-files.png)

![Two files that use one another. What leads back is one amber road](files-that-use-one-another.png)

![A file that many use](a-file-that-many-use.png)

![One file held](one-file.png)

## How it works

- **A road belongs to a held file,** one for each side of it, and one more for what leads back. Lines with no held file in common never join.
- **A line is still a line.** It keeps its own way along the middle of its road, undrawn, and by that it is pointed at, lit, ridden and reached with the keyboard. Pointing at a name lights the part of the road that its lines fill, as wide as they are many.
- **Two roads in one room stand beside one another,** and level ones over one another, each as near to its own place as the others leave it.
- **Three sliders** under Tuning, 2D Layout. **Shared Roads** is what a pixel of new road costs beside a pixel of line. **Wire Width** is how wide one line is. **Through Other Folders** is the price above. With the first and the last at 0, the lines are today's to the last point.

## What it does

**Lines drawn, and the size of the picture** in the map's own units:

| Picture | Today | With roads | Size today | With roads |
| --- | ---: | ---: | --- | --- |
| One payment file | 16 lines | 2 roads | 1152 × 732 | the same |
| Three payment files | 45 | 6 | 1152 × 1308 | the same |
| One BugNET file | 40 | 2 | 1152 × 996 | 1200 × 996 |
| Two BugNET files | 58 | 4 | 1584 × 1068 | 1656 × 1092 |
| One file of this repository | 41 | 2 | 1152 × 1500 | the same |
| A file that many use | 51 | 1 | 720 × 972 | 840 × 972 |
| Two files in a circle | 71 | 7 | 1584 × 1308 | 1800 × 1380 |

**The price on passing through others' folders,** by [`sweep.mts`](sweep.mts), 175 pictures of this repository, BugNET and the payments sample:

| Held | Such passings in a picture | At 100 | At 400 | At 800 | Crossings, at 400 / 800 |
| --- | ---: | ---: | ---: | ---: | --- |
| One | 0 | | | | |
| Two | 0.6 | −20% | −63% | −100% | −0% / +5% |
| Three | 2.6 | 0% | −45% | −45% | +1% / +1% |
| Four | 3.3 | −9% | −11% | −50% | +1% / +8% |

It is 400 in the trial. There the lines climb no more than before, and a folder's outline gains at most 0.08 steps. This is a force that does something, at nearly no cost. The first trial's price for moving cards towards roads was not, and it is gone.

**Rules, tested on 150 generated pictures** with lists that reach over several columns, circles and up to four held files: no road goes over a card, on another road, or through a column of a folder that holds neither end. The first run of that test found 96 faults, and a check added later found 47 more, all mended.

**Time:** laying 284 lines takes 44 to 47 ms with roads, and 51 to 55 ms today, after the first run of each.

**By mouse:** hover, press, rows, both names of a row, the ride, Escape and × all do what they say. So do Mirror and pinning a second file. The arrow keys walk from line to line as they do today. Of 50 presses chosen at random one moved the pressed name from under the pointer. Today's build does the same on that press.

## What pays

- **At rest a road does not say which line goes where.** Two pins on the left and two on the right joined by one trunk could be any of four lines. Pointing and the panel say it; the still picture does not. This is what the owner's words of December 23 were about, "more difficult for me to understand what's happening as I follow a connection", and only they can say whether the panel makes up for it.
- **Paper** has no pointer, so a printed road stays unsaid.
- **Wider pictures** where a road is busy, by up to 17% above.
- **A softer line.** Roads have corners where today's lines are curves, and the owner is "more of a bezier curve person" ([October 1](../../../../10/2026-10-01/2026-10-01.1.record.md#L479)). The corners are as round as the rows beside them allow.

## What is not done

- Paper, Show connections, paths and the other palettes have not been looked at with roads. The browser tests have not been run on it.
- Where several roads share one gutter it is widened for the busiest of them only. They then stand closer together.
- Beside a pin a road is never wider than its row, so there, and only there, a road of more than ten lines does not show its count.
- Pointing at a row lights the whole list that its line ends in, as today's build does, and not the one name.
- Pressing a name rides there. It does not pin the file, as the pills did in the World Map that the owner told of on [December 11](../../../../12/2026-12-11/2026-12-11.1.record.md#L315).

## Advice

Take it, for how lines run and for the new price, once the owner has followed a few lines in it. If the still picture hides too much, a middle form is near: a road for what one card sends to another, and separate roads for separate cards.

## The first trial, and what it was worth

Each line kept a strip of its own beside the others, so that a road was a tight set of lines and not one wire. By [`follow.mts`](follow.mts), over 53 pictures, crossings under 25 degrees fell from 112 to 19 with two files held and from 211 to 31 with three. A second price let roads move the cards. It made roads 2 to 6% shorter and paid for it with the squareness of folders, which the owner saw too: "the overall value of 'squaring' the 'membranes' was diluted".

## What was said and built before

| When | What was said | What was built |
| --- | --- | --- |
| [Oct 3](../../../../10/2026-10-03/2026-10-03.1.record.md#L29) | "avoid these weird right-angle-ey hopping-over-a-column connectors" | |
| [Oct 5](../../../../10/2026-10-05/2026-10-05.1.record.md#turn-8) | "'guitar strings' of evenly-spaced bezier curves … keep the bundle bunched until actual navigable separation is warranted" | The lines of **one name** ran together past the columns between, drawn thicker for more of them: "Humungous improvement". The order of the cards still counts such a bundle once. The thickness went on December 22. |
| [Dec 22](../../../2026-12-22/2026-12-22.1.md#owner--2026-12-22-2207-utc--sent-while-claude-was-working) | "a linear relationship between traveling wire thickness and the number of wires"; "the layout optimization algorithm would likely be attempting to make decisions maximizing _road consistency_ across the total cumulative layout" | [Everything on roads](../../../2026-12-22/Research/roads/README.md), from card to card, as the whole form and not as a force. |
| [Dec 23](../../../2026-12-22/2026-12-22.1.md#owner--2026-12-23-0122-utc) | "the collapsing has been overaggressive … more difficult for me to understand what's happening as I follow a connection"; "plausibly is a better layout _system_ when tuned properly against the other melange of competing objectives" | Lines from pin to pin again, each finding its way alone. |

## To do it again

`git apply roads.patch`, then build. [`sweep.mts`](sweep.mts) needs the patch. [`follow.mts`](follow.mts) compares the drawn lines of two builds, and tells nothing about roads that are one wire.
