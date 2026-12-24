# A name that opens in its place

_December 24, 2026. A trial with pictures, not the product: what a card shows changes only after the owner has seen it. It is kept as [a patch](trial.patch) against the commit it lies in._

## The wish

The owner, on [December 22](../../../2026-12-22/2026-12-22.1.md#L23): "expand the symbols until they reach the very last ones … a payment submission data model whose public symbols are references to other classes of data models, which themselves ultimately terminate in hard types". A list of something is "a stack of these visual elements slightly offset". "Even semi-technical business colleague[s]" are to understand it. Earlier, nested types stood as pins under their own type ([March 22](../../../../03/2026-03-22/2026-03-22.1.md#L945)), and there was "drawing cards inside other cards" ([November 25](../../../../11/2026-11-25/2026-11-25.1.record.md#L158)). [The drawing](../../../2026-12-22/Research/hydration/drawings/data-model.png) made on December 22 has boxes in boxes.

What was built that day was something else: a sheet under the card, joined to its name by a ribbon. "It wasn't clear how to make them go away" and "a little unpolished" ([Dec 23](../../../2026-12-23/2026-12-23.1.md#L32)); "incredibly confused on what these opening mean" ([Dec 23](../../../2026-12-23/2026-12-23.1.md#L269)). Today they [named data models first](../../2026-12-24.1.md) among what is still open.

## The two, on the same model

[The sample](sample/) is a small payment request in C#: who pays and where they live, what is bought, and one of three ways to pay. The same six presses were made in both: the request, its payer, the payer's address, the items, the method, and the card.

| The product today: a sheet for each | The trial: each in its place |
| --- | --- |
| ![](model-sheets.png) | ![](model-in-place.png) |
| ![](types-sheets.png) | ![](types-in-place.png) |

_Above, the payment request. Below, `ExplorerNodePayload` of this repository and one of its lists._

- **Today** six sheets stand in one pile. Which came out of which has to be worked out from ribbons that lie over one another, and after the sixth press the card they came out of has left the window.
- **In place** the whole request is one card. A thing's parts are inside it, one step further in. Nothing that was pressed moved, in any of the six presses. In the product three of the six moved it by 74 to 98 pixels.
- **A list** keeps its stack: two more edges behind the box.
- **A press on the same arrow closes it.** There is nothing else to learn, no ribbon, and no second place to look for a cross.
- **It is the shape a folder has.** An outline round what belongs together, its name on top, its arrow beside the name: a folder round its files, a card round its names, a name round its parts. That is one answer to the owner's other question today, whether one picture can hold at every size.

## What it takes away

- The sheets, their ribbons, and the line of the author's words on top of each. The words come as a tooltip on the part. The file that declares a part is no longer written beside it.
- A part's box is as wide as its card, so there is less room for a name with every step down: at the fourth, some 175 of the card's 288 units for the name and its type together. Longer ones lose their middle, as everywhere.

Unchanged: a type inside itself leads back to where it is already open, a link carries what is open, and `inspect --made-of` says the same from the command line.

## What is not tried

- Lines that end at a part inside a box. A C# property has pins of its own already and keeps them, outside the box. A TypeScript field has none.
- Very deep models on paper.
- Whether the row that is open should be lit across the whole card. It is a little loud with four of them.

## Advice

Take it, in place of the sheets. It does what the owner's sentence of December 22 says. The product also gets smaller by it: sheets need places in the layout, ribbons, and a rule for where they stand beside a high card, and a box inside a card needs none of these.
