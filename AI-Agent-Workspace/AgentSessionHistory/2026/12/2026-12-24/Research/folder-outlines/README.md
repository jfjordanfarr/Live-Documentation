# Folder outlines and one card width, tried in two forms

_December 24, 2026. Pictures and working pages, not yet the product: what a card shows changes only after the owner has seen it. The trial is a [patch](trial.patch). Why it looks as it does is in [the reading of the year](../the-year/README.md)._

**What the owner chose** ([02:40 UTC](../../2026-12-24.1.md)): "I actually enjoyed the 'Across the columns' variant most. (By quite a wide margin actually!)", against the advice below. Of "In Each Column" they sent a picture of the Explorer stopping; the fault was in the trial's third placement step, which is gone. What came of it is in [the forces that pull on the 2D map](../layout-forces/README.md). The text below is as it was written before they chose.

## The question

The owner misses the folder outlines ([December 23](../../../2026-12-23/2026-12-23.1.md#owner--2026-12-23-2322-utc)) and is bothered by uneven card widths ([today](../../2026-12-24.1.md#owner--2026-12-24-0106-utc)). Both of us had written that this is one piece of work: the folder's path leaves the card and becomes the name of an outline. We differed on one thing. When a folder has files on both sides of the held one, is it drawn once, across the columns, or once in each column?

| Today | An outline in each column | One outline across the columns |
| --- | --- | --- |
| ![](service-now.png) | ![](service-columns.png) | ![](service-across.png) |
| ![](chain-now.png) | ![](chain-columns.png) | ![](chain-across.png) |

_Above, `PaymentService.cs` held. Below, `IPaymentService.cs` and `PaymentService.cs`._

## What both forms do

- **One width: 288 units,** twelve lines of names. Columns stand 144 apart. An outline is 312 wide and says its folder once. Today's three scenes from the payments sample show 10, 12 and 17 different widths.
- **Nothing needed a second width.** Both of us had kept a double one for a long list that somebody asks to see whole. In the picture it does not fit between two columns and pushes the held file away. Such a list is now one long column.
- **Everything stands on one beat of 24 units:** titles, names, the count of the rest, the room between cards. So pins line up from card to card.
- **A name too long for its card loses its middle.** Names that begin alike differ at their end.
- **An outline's name can be pressed.** The folder's other files come in as lines under its cards, in the same outline. The same press takes them back, and the name stays under the hand. A small arrow says whether the folder has more than is shown. [One opened](a-folder-opened.png).
- **Pointing at an outline's name lights every other part of that folder.**
- **Outlines fade with their cards** when a name is pointed at, and their names grow as the picture gets small, as titles do.

At 288, in the code and tests of three scans, set in Liberation Sans ([`widths.mts`](widths.mts); the owner's browser uses Segoe UI):

| | This repository | Payments sample | BugNET, a public C# project |
| --- | --- | --- | --- |
| File names shown whole | 98% | 100% | 80% |
| Public names shown whole | 90% | 97% | 88% |
| The same, with two badges beside them | 84% | 94% | 80% |

## Where they differ

Counted on the same files in one window of 1440 by 900 ([`pictures.mts`](pictures.mts)). A line counts as steep where it climbs more than two and a half times as fast as it goes across. Lines that share a pin count as crossing there, so the counts are for comparing only.

| Held | | Today | In each column | Across |
| --- | --- | --- | --- | --- |
| `PaymentService.cs` | scale / crossings / steep | 0.91 / 27 / 36% | 1.00 / 28 / 16% | 0.97 / 57 / 57% |
| Two files | | 0.81 / 154 / 45% | 0.91 / 104 / 25% | 0.76 / 115 / 44% |
| `types.ts` | | 0.85 / 578 / 46% | 0.91 / 535 / 22% | the same as in each column |
| `pathfind.ts` | | 0.84 / 161 / 37% | 0.81 / 160 / 19% | the same as in each column |
| `symbolReferences.ts` | | 1.00 / 18 / 13% | 1.00 / 39 / 9% | 1.00 / 37 / 4% |
| BugNET | | 0.79 / 236 / 61% | 0.75 / 224 / 39% | 0.83 / 266 / 48% |

**In each column.** The held file stays in the middle, and lines stay short and flat. It looks the same in every window and after every press. Its price: a folder with files on both sides is named two or three times, and the eye must read the names to see that they are one.

**Across.** One look says what is inside the held file's folder and what comes in from outside: "a single membrane engulfs the two files", as the owner put it in [March](../../../../03/2026-03-22/2026-03-22.1.md#L344). [Three files held in a wide window](three-across-wide.png) is the richest picture of the day. Its price: neighbours stand by folder and no longer in the order of the names they touch, so lines are steeper. It needs height, so it is used only where the whole picture can still be read in the window; elsewhere it falls back to the other form. And the band breaks into parts at the first press that holds another file.

## What we recommend

**In each column.** By the rule of December 23 a picture is judged first by "which name uses which", and there it wins. It is also one rule for every window and every press. The peer came to the same choice by using both, without knowing the root's. The root had expected the other form to win, and still finds it the better *first* look at two or three files. The owner's eye decides.

## What leaves the screen, in either form

- The grey folder path beside each title, and the press on it. Both move to the outline's name.
- A folder list's own title, frame, "…" button and closing cross. The actions behind that button would need a new home on the outline.
- The second and third test under a held file: one name and a count stay.
- The middle of some long names, and more of the words of a route or service beside a name (`IPaymentSe…`).
- A whole folder's names in up to eight columns: now one, so it is taller.

## What the peer found, and what became of it

It played the first build by mouse, in all three forms, and found fourteen faults. Mended the same night:

- A second press on an outline's name took it back in 1 of 8 tries. It now does in 12 of 12: five folders in both forms, and one more in the mirrored picture ([`walk.mts`](walk.mts)).
- What that press brought stood outside the folder, and files were shown twice. The arrow said the wrong thing. Outlines jumped ahead of their cards, did not fade, and lost their names far out. Names were mirrored with the map. Returning lines ran along the outlines and through their names. A narrow window cut the outlines off.

**Left for the product's own build:** an outer outline is still wider than those inside it, by 12 at each side; the sheet of an opened symbol stands outside its file's folder; after several presses a folder's cards in one column can be parted by another's; and a very long folder path is cut at its end without a sign.

## To see it again

Apply the patch, build, and pack a scan with `live-documentation pack --single-file`. The page draws a form when its `<html` carries `data-trial="columns"` or `data-trial="across"`, and today's picture without it.
