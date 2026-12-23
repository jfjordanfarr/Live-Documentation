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
| How far the pressed thing ends from the hand | 150 to 405 px (six presses) | 255 and 549 px (two presses) | none on two presses, up to 618 px on others: [counted below](#how-often-the-pressed-thing-left-the-hand-in-2d) |

**In 3D agents had changed the second press.** From November 27 it took back the pin, as the owner asked. On December 17 an agent that had not seen the map before pressed a held sphere, expected it to open, and lost the pin; reading a file took it three clicks. The rule was turned round that morning ([56677f2e5](https://github.com/jfjordanfarr/Live-Documentation/commit/56677f2e5)). The day's replies named it to the owner in two words among other fixes, "explicit unpinning" ([here](../../../2026-12-17/2026-12-17.1.record.md#L658)). None said that it would undo the rule of November 27, and our design rules went on describing the old one. The old rule is back, since the owner has asked for it at every turn. What that first reader needed is kept: two presses close together open the file, and leave it held just as it was.

**In 2D a file pressed on a folder's line could take the line away with it.** The folder was gathered afresh after every press. It now stays.

## How often the pressed thing left the hand in 2D

This page first said that in 2D the pressed thing stays under the pointer. That was measured on two presses, and it was wrong. The second agent, using the finished map cold, found that a press on a line, a name or a pin often slid it away, so that the same press again did something else. It called this the worst fault of the night: "let the hand always win, and place newcomers where there is room."

So we counted, with [a script that can be run again](press-twice.mts). Files are taken by a fixed shuffle, each is held, something on the map is pressed once, and the same spot is pressed again. **Before** is commit [f2f44f49a](https://github.com/jfjordanfarr/Live-Documentation/commit/f2f44f49a), on the same scan.

| Pressed, in a window of 1440 by 900 | Presses | The same press took it back: before → now | Of the cards it brought, whole in view: before → now |
| --- | --- | --- | --- |
| A file's line in a folder, one file held | 15 | 5 → 13 | 56 of 65 → 61 of 65 |
| The same, two files held | 15 | 5 → 12 | 42 of 58 → 44 of 53 |
| A name, on a card not held | 31 | 23 → 30 | 95 → 116 of 143 |
| A card's pin | 35 | 32 → 33 | 87 → 118 of 161 |
| The folder beside a title | 40 | 32 → 34 | 35 → 36 of 36 |
| A folder's own name | 15 | 12 → 12 | |
| **All** | **151** | **109 → 134** | **315 of 463 → 375 of 458** |

| The same, elsewhere | Presses | The same press took it back: before → now |
| --- | --- | --- |
| Mirrored: lines, names and pins | 81 | 47 → 74 |
| 1920 by 1080: lines and pins | 50 | 39 → 48 |
| 1100 by 760: lines and pins | 50 | 28 → 35 |
| The payments sample: lines, names and pins | 88 | 88 → 88 |

![Two presses: the picture before each, what it gave before the mend, and what it gives now](before-and-now.png)

_Left, the picture as it was pressed; middle, what the press gave before; right, what it gives now. Above, a file pressed on its line in a folder: the line went 419 px from the hand, and now stays. Below, the folder beside a card's title: its 163 files ran off the page with the card they came out of out of sight, and now stand as a table with the card in view. The dot is the pointer._

The second agent's own count, on files of its own choosing, agrees: of 27 presses on a file's line with one file held, 27 are now taken back, where 15 of 29 were. In the payments sample, 5 presses on a pin in 21 still bring a card that the window's edge cuts, though everything would fit; it was 13. They are pins that stand near the edge already, and there the hand wins.

What was changed:

1. A newly held file had two places it could stand in. It may now stand on any side of the folder or of what is held already, and takes a place that leaves the pressed line where it is.
2. What it brings moves up or down, and closer to it, to stay in the window. It used to stand where it would in a window without edges.
3. The pressed card itself need no longer be whole in view when something else came out. Asking for that is what slid the picture most often: the hand is on the card already.
4. A long folder is a table of up to seven columns, wider than it is high. It was four columns at most.
5. The folder beside a card's title closes by the same press where it had been standing on the map already.
6. A pin is held by itself. A card that grows away from the hand took its pin along, which mirrored was the usual case.

What still slides: a card larger than the room there is on every side of the hand (`architectural-decisions.md`, `forceGraphShells.ts`), and a folder opened whole near the foot of the window. The longest time the page is busy after a press is unchanged, 78 to 235 ms on the eight heaviest of these presses, before and now. Touch was not counted.

### Counted again, with the names back

Later on December 23 the cards got all their names and pins back ([why](../pin-to-pin/README.md)) and grew higher. The same script, the same window and the same shuffle, on that map:

| Pressed | Presses | The same press took it back | Of the cards it brought, whole in view |
| --- | --- | --- | --- |
| A file's line in a folder, one file held, then two | 12 | 11 | 54 of 62 |
| A name, on a card not held | 29 | 29 | 107 of 124 |
| A card's pin | 33 | 32 | 157 of 165 |
| The folder beside a title | 40 | 31 | 39 of 39 |
| A folder's own name | 6 | 4 | |
| **All** | **120** | **107**, 89% as before | **357 of 390**, 92% where it was 82% |

There are fewer lines and folders to press than before, since a file with its names takes less gathering. What still leaves the hand is nearly always a whole folder: it is now a table of up to eight columns, and where it does not fit beside the hand the view slides. Mirrored maps, other windows and the payments sample were not counted again.

## What is left

1. **The pressed thing leaves the hand on the World Map and in 3D.** The camera frames what was pressed with its neighbours, so a person who wants to take a press back has to look for the thing first. The owner wrote of 2D on December 22: "I can follow the movement of the thing I have just pinned, but the universe shifts around me" ([their words](../../../2026-12-22/2026-12-22.1.md#L784)). The smallest thing to try: on both, keep the pressed thing where it is, and step back only as far as its neighbours need, as 2D now does.
2. **The rest of a card beside what is held does nothing in 2D.** On October 14 it pinned the file. On October 20 looking, pinning and moving became three acts of their own, and in a folder's grid the press now holds a file's lines without pinning it. Three choices: it pins, as on the other two maps; it holds the lines, as in the grid; or it goes on doing nothing. The first makes a press on a thing mean one thing everywhere, with a card's title kept for reading. It is our proposal, and a change in what a press means, so it waits for the owner.
