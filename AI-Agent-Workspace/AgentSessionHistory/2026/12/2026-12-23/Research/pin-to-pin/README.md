# From pin to pin again

_December 23, 2026. Why the 2D map has its old form back, what one file looks like in each of the three forms, and what the change taught us. The rules are in the [2D spec](../../../../../../../docs/architecture/explorer-2d-local-map.md)._

## What the owner said

They had used the map we made on the evening of December 22 for some hours ([their words, whole](../../2026-12-23.1.md#owner--2026-12-23-1907-utc)):

- "Back when all we showed was the public symbols on a file, it was much more simple to understand the relationships."
- "[W]e've lost symbol reference badges which helped us determine whether something took on an inheritance-like pattern?"
- "Where the lines go off to doesn't seem to start from any symbol pins at all; instead it's like nodes have taken on the pins aesthetic to mean something else (plausibly collapsed symbols on the node?)."
- "The overall result is monumentally complex to work with."

Each of the four is true of the code. The third is also exactly what the dots were: names folded away.

## One file, three times

`packages/explorer/src/client/pathfind.ts`, held, in a window of 1440 by 900.

| Until the morning of December 22 | The map the owner could not read | Now |
| --- | --- | --- |
| ![](before-december-22.png) | ![](the-map-the-owner-could-not-read.png) | ![](pin-to-pin.png) |

| | Until the morning of December 22 | The evening's map | Now |
| --- | --- | --- | --- |
| A name | its line, its two pins, its description | its line, and a small heap of grey dots for its parts | its line and its two pins |
| A dot is | a pin | a pin nowhere; a part, a name nobody uses, a name that was folded away, or a kind of file | a pin |
| A line runs | from pin to pin | from card to card, thicker for more | from pin to pin |
| What no public name owns | **Internals** | not said | **Internals** |
| Badges | shown | only under the pointer | shown |
| A class's methods and routes | lines of their own | folded into the class | lines of their own |
| A press on a name | pins it | opened its parts | pins it; a small chevron opens its parts |
| Everything the file touches in one window | no | yes | yes |
| An outline round the files of one folder | yes | no | no |

One window for everything is what the evening's map was made for, and it is the only thing of it that this form keeps, with the quiet board and the rule that nothing is drawn until it is asked for.

![The payment service of the sample estate](the-payments-sample.png)

_The payment service of the sample estate. The diamond beside `PaymentService` says that it implements an interface, the triangle beside `PaymentsContext` that it extends a class. The owner on [December 15](../../../2026-12-15/2026-12-15.1.record.md#L2398): "There is a big difference between *being* something and *calling* something"._

## How it went wrong

The owner had called that morning's build "much less painful and much more idiomatic", and had asked for less noise and for names that open. We answered with a new language of marks and replaced one they had held to since [March](../../../../../../Memory/narrative.md). Five things came to wear the look of a pin while the pins themselves were gone. We looked at the pictures for noise and for fit. Nobody asked of them the first question a person asks: which name uses which?

Two rules follow. **What a card shows, and where a line ends, changes only after the owner has seen it as a picture** ([ranked work 1](../../../../../../Memory/direction.md#ranked-next-work)). And a picture of the map is judged by asking which name uses which, and pointing at the answer, before it is judged for calm.

## What the change taught us

- **A card that says all its names is higher, and the hand has to be held more exactly.** The very letter pressed now stays under the pointer. Of a card higher than the window only the beginning must come into view. [Counted again](../one-press/README.md#counted-again-with-the-names-back): the same press takes itself back as often as before, and more of what it brings is whole in view.
- **Many names that nothing uses drown the few that matter.** A held card with more than twelve such names counts them, and a press on the count brings them out in columns.
- **Back had never given back the view.** It drew the same picture again and framed it afresh, and on a phone that could leave the held card off the screen. It now gives back the view that was left, for held files and for folders.
- **A line could run behind the pressed pin on a card's top edge.** It now passes above it.

## What is still hard

- A file that much of the program uses still gathers its neighbours into folders, and there a line ends at a file's name, not at a symbol's. With five such files held at once ([`graph.ts` and four others](../../../../../../../tests/e2e/scopes.ts)) the lines between them are a thick rope.
- Lines that only *may* belong to a pinned name are drawn faint, and nothing says why except a rest of the pointer on them.
- The wire itself does not say when it means being something and not calling it. The badge does, at its end.

## What had still not come back

The owner, that night, of the form in the third column: "YES! This is soooooo much better than the result of the past dev day! And significantly more aligned with how it used to work" ([whole](../../2026-12-23.1.md#owner--2026-12-23-2322-utc)). And then: "Noticeable to me, however, is the absence of the hard-fought-for 'membranes' ('membrane map unification') which demarcate common directory boundaries."

The last row of the table above was added after that. The outlines went in the same commit as the pins, and we listed what was missing without naming them. What the owner has said of them:

- [March 22](../../../../03/2026-03-22/2026-03-22.1.md#L344): where two files "share some common directory is the point at which a single membrane engulfs the two files whose connectivity is being examined, connections between those nodes piercing various layers of membrane to reach one another as needed".
- [October 2](../../../../10/2026-10-02/2026-10-02.1.record.md#L911), with pictures of both maps: "it is extremely obvious which things are within similar directory parentage. The membrane map, [to] me, is unbeaten for multi-hop understanding".
- [December 14](../../../2026-12-14/2026-12-14.1.record.md#L328): the 2D map "is best when the membranes are the directories".

Today a file's folder is said only in grey beside its title, so two files of one folder look no closer than two strangers. A folder that stands for many files is a list with a frame, which is neither an open folder nor a closed one.

**What to draw next, as pictures first.** The same picture with one outline round the files of a folder, and round the folders of a folder where two of them meet, no further out than what is held and touched needs. A folder with too many files to show is then that same outline, closed. The things to weigh against it: the room an outline takes on each side, and whether files of one folder can stand together without the lines crossing more.
