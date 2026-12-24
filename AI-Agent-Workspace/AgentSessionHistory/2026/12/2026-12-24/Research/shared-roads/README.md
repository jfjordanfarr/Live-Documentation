# Roads as one force among the others

_December 24, 2026. A trial with pictures, not the product: where a line runs changes only after the owner has seen it. It is kept as [a patch](roads.patch) against the commit it lies in._

## The question

The owner, [today](../../2026-12-24.1.md): "whether the idea of optimizing for 'road consistency' has ever been factored into the cumulative layout as just _a_ factor rather than the entire driving force of the layout? Do you remember back to what we talked about with 'thick connectors' and 'roads'?"

**No, never.** What there was:

| When | What was said | What was built |
| --- | --- | --- |
| [Oct 3](../../../../10/2026-10-03/2026-10-03.1.record.md#L29) | "avoid these weird right-angle-ey hopping-over-a-column connectors" | |
| [Oct 5](../../../../10/2026-10-05/2026-10-05.1.record.md#turn-8) | "'guitar strings' of evenly-spaced bezier curves … keep the bundle bunched until actual navigable separation is warranted" | The lines of **one name** ran together past the columns between, drawn thicker for more of them: "Humungous improvement". The order of the cards still counts such a bundle once. The thickness went on December 22. |
| [Dec 22](../../../2026-12-22/2026-12-22.1.md#owner--2026-12-22-2207-utc--sent-while-claude-was-working) | "a linear relationship between traveling wire thickness and the number of wires"; "consistent with where these gutters/lanes begin and end"; "the layout optimization algorithm would likely be attempting to make decisions maximizing _road consistency_ across the total cumulative layout" | [Everything on roads](../../../2026-12-22/Research/roads/README.md), from card to card, as the whole form and not as a force. |
| [Dec 23](../../../2026-12-22/2026-12-22.1.md#owner--2026-12-23-0122-utc) | "the collapsing has been overaggressive … more difficult for me to understand what's happening as I follow a connection"; "plausibly is a better layout _system_ when tuned properly against the other melange of competing objectives" | Lines from pin to pin again, each finding its way alone. |

So the last sentence has stood untried since. Today a line does not know that any other line exists.

## The trial

One more price beside the others: **what a pixel of road costs**, however many lines run along it. A pixel of a line costs 1. The trial's pages have it twice, under Tuning, 2D Layout. **Shared Roads** weighs it where lines find their way; at 0 every line is today's to the last point. **Roads Move Cards** weighs it where cards are stood; it starts at 0.

- **A road belongs to a held file**, one for each side of it. Lines that have no end in common never share one.
- **No line is joined to another.** Each keeps a strip of its own from its square to its circle, so a road is as wide as the lines in it are many. A strip that leaves the road is one line and no other. Where many share a narrow room the strips are pressed together, and there the width no longer grows. This is what the trial of December 22 did not have.
- **Between two columns a road goes up and down in the middle of the room there,** so it is found in the same place every time. Two roads that pass one another have a gap between them.
- **Strips lie in the order in which they leave,** so that they cross only where the lines have to.
- A line takes the way of its road where that is not much longer than its own.

![Two files of BugNET: today on the left, with roads on the right](two-files-of-bugnet.png)

![Three payment files](three-payment-files.png)

![Two files that use one another](files-that-use-one-another.png)

![One file held](one-file.png)

## What it does

Counted by [`follow.mts`](follow.mts) from the drawn lines of 53 pictures of this repository, BugNET and the payments sample, the cards standing where they stand today:

| A picture with | Lines | Crossings, today / with roads | Under 25 degrees, today / with roads | Length of all lines |
| --- | ---: | --- | --- | --- |
| One file held | 12 | 5 / 6 | 0 / 2 | +10% |
| Two | 35 | 287 / 211 | **112 / 19** | +6% |
| Three | 55 | 473 / 321 | **211 / 31** | +12% |

A crossing at a small angle is where the eye slips from one line to the other. With two files held or more, five of six of them go.

- **Following a line, by eye.** The root ringed twelve pins by chance in each build and wrote down where their lines went before looking: all right in both. This says that roads lose nothing on lines like these. It does not show that they help, and it was one pair of eyes that knows this code.
- **Time:** finding the ways takes about as long as today: 284 lines in 102 to 168 ms with roads, 103 to 128 ms without.
- **50 presses with the mouse,** with both prices at 1, stopped nothing, and the same press took everything back. What was pressed slid from under the pointer twice, and once in the product on the same presses.

## What pays

- **Folders' edges, when the price also moves cards.** [`sweep.mts`](sweep.mts), 175 pictures of this repository, BugNET and the payments sample:

  | Held | Pictures | Road, at a price of 1 / 4 | Lines' climb, at 1 / 4 | Steps in the outlines, at 0 / 1 / 4 |
  | --- | ---: | --- | --- | --- |
  | One | 60 | −1.7% / −2.8% | −1.1% / −1.7% | 0.13 / 0.18 / 0.23 |
  | Two | 51 | −3.0% / −6.1% | −0.8% / −3.8% | 0.75 / 0.78 / 1.10 |
  | Three | 36 | −3.1% / −5.7% | −2.0% / −2.9% | 1.86 / 2.19 / 2.56 |
  | Four | 28 | −3.6% / −5.6% | −1.4% / −3.5% | 2.54 / 3.00 / 3.75 |

  So the force does little to where cards stand, and what it does is paid for by the squareness that the owner chose this morning "by quite a wide margin". Nearly all of what one sees comes from how the lines run.
- **The fan of a small picture.** With one file held, a handful of plain curves is already easy to read, and roads add corners to it.
- **A softer line.** The owner did not like right-angled lines on October 3. The corners here are wide, but a road is straight where a curve is not.

## What is not done

- Paper, Mirror, paths, other palettes and Show connections have not been looked at with roads, beyond that nothing stopped.
- A line cannot join a road on the stretch where that road's first line leaves its own pin.
- The browser tests have not been run on it.

## Advice

Take the roads for how lines run, and leave where cards stand as it is. Then the squares stay, and two or three held files are much easier to read. What only the owner can say is whether a line can still be followed. That was the test that the last trial failed.

## To do it again

[`follow.mts`](follow.mts) counts the crossings in the drawn pages of two builds. [`sweep.mts`](sweep.mts) needs the patch.
