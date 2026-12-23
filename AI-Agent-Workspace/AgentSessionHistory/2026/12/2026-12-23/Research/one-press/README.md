# Is one press one thing at every size?

_December 23, 2026. One of [seven questions](../the-year-again/README.md#what-nobody-knows-yet) read out of the owner's year. The same presses were made in all three views of the payments sample and [filmed](the-same-presses-in-three-views.webm), 41 seconds. The words above the picture say what the last press did._

## What the owner has said

- "In essence, what each little dumb rule I spoke was aiming to do was improve the number of times that a second click performs the semantic reverse of the first click" ([October 8](../../../../10/2026-10-08/2026-10-08.1.record.md#turn-3)).
- "Clicking to pin makes no visible change, and clicking again to unpin makes it all disappear" ([November 27](../../../../11/2026-11-27/2026-11-27.1.record.md#turn-10)).
- On the map they made by hand at work, a press shows a thing's lines, and a second press lets go ([December 7](../../../2026-12-07/2026-12-07.1.record.md#L200)).

## What the presses did, and do now

| | World Map | 3D | 2D |
| --- | --- | --- | --- |
| A press on a thing | holds it | holds it | on a file's line in a folder: holds it. On a card's title: opens the reader. On the rest of a card: nothing |
| The same press again | lets it go | **opened the reader; lets it go since tonight** | on the line: **the line was gone; lets it go since tonight** |
| Two presses close together | opens the system | opens the reader | — |
| How far the pressed thing ends from the hand | 150 to 405 px (six presses) | 255 and 549 px (two presses) | 0 px (two presses) |

**In 3D agents had changed the second press.** From November 27 it took back the pin, as the owner asked. On December 17 an agent that had not seen the map before pressed a held sphere, expected it to open, and lost the pin; reading a file took it three clicks. The rule was turned round that morning ([56677f2e5](https://github.com/jfjordanfarr/Live-Documentation/commit/56677f2e5)). The day's replies named it to the owner in two words among other fixes, "explicit unpinning" ([here](../../../2026-12-17/2026-12-17.1.record.md#L658)). None said that it would undo the rule of November 27, and our design rules went on describing the old one. The old rule is back, since the owner has asked for it at every turn. What that first reader needed is kept: two presses close together open the file, and leave it held just as it was.

**In 2D a file pressed on a folder's line could take the line away with it.** The folder was gathered afresh after every press. It now stays.

## What is left

1. **The pressed thing leaves the hand on the World Map and in 3D.** The camera frames what was pressed with its neighbours, so a person who wants to take a press back has to look for the thing first. In 2D it stays under the pointer, and the same place can be pressed again. The owner wrote of 2D on December 22: "I can follow the movement of the thing I have just pinned, but the universe shifts around me" ([their words](../../../2026-12-22/2026-12-22.1.md#L784)). The smallest thing to try: on both, keep the pressed thing where it is, and step back only as far as its neighbours need. That is the rule 2D has followed since then.
2. **The rest of a card beside what is held does nothing in 2D.** On October 14 it pinned the file. On October 20 looking, pinning and moving became three acts of their own, and in a folder's grid the press now holds a file's lines without pinning it. Three choices: it pins, as on the other two maps; it holds the lines, as in the grid; or it goes on doing nothing. The first makes a press on a thing mean one thing everywhere, with a card's title kept for reading. It is our proposal, and a change in what a press means, so it waits for the owner.
