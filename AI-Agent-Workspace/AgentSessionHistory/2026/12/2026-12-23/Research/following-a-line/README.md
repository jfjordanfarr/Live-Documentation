# Following one line from name to name: a trial for the owner's eye

_December 23, 2026. Not in the product, and withdrawn that evening, when [lines ran from pin to pin again](../pin-to-pin/README.md). [lines-to-names.patch](lines-to-names.patch) applies to the commit before this folder._

On December 22 lines that ran side by side were joined into roads, and the owner found it "a fair bit more difficult for me to understand what's happening as I follow a connection" ([their words](../../../2026-12-22/2026-12-22.1.md#owner--2026-12-23-0122-utc)). [We had tested that trial](../../../2026-12-22/Research/roads/README.md) by what can be read at a glance. This one starts from the other end: a person puts a finger on a name and follows its line to the name it reaches.

![One file held, in four builds](one-file-in-four-builds.png)

## The rule

**Lines join only where every connection can still be read.** Names share a line when they lead to the very same names on the other card. So whichever name you start from and whichever name you end at, that connection is in the code. A road that joined on closeness alone offers ways that are not there.

The rest follows from it:

- A name with a line of its own has it at its own height. Several names that share one come together a little way from their card, and part again at the other.
- Pointing at a name lights the line that was already there. Today it draws a new one in its place.
- Where two cards would need more than three lines, one line joins their titles: it says that the two files are joined, and claims nothing about names. Pointing at a name still draws its own. The same holds between a card and one that stands over it, for a name in the middle column of a wide card, and for lines that only "Show connections" draws.

The idea is an old one in the drawing of networks, and [our own notes of December 19](../../../2026-12-19/Research/visual-perception/evidence.md) had the test for it: "If two inputs share a trunk that splits to two outputs, check the cross-pairs."

## What it looks like

| One file held | December 22, morning | Roads | Today | Trial |
| --- | ---: | ---: | ---: | ---: |
| `pathfind.ts`: lines | 45 | 9 | 9 | 14 |
| `pathfind.ts` and `moment-paths.ts`: lines | 71 | 16 | 16 | 24 |
| Can you say at rest which name a line is about? | yes | no | no | yes, up to three lines a pair |

What the root saw, first in stills and then in [a film of a hand using it](lines-that-join.webm):

- **One file held: clearly better.** Nearly as quiet as today, and it answers questions today's map does not. Four files of the browser tests use `types.ts`, and all four take `ExplorerGraphPayload` from it: that is seen without pointing at anything.
- **Two files held: more to read, and denser.** Two dozen lines run in the gap on the left, some of them close together. Each can be followed, with care.
- **Busy files: about as today**, since most pairs fall back to one line from title to title.

![One file that many use: today, and the trial](one-file-that-many-use.png)

![Two files held: today, and the trial](two-files-held.png)

![Two busy files: today, and the trial](two-busy-files.png)

![One name pointed at, in the trial](one-name-pointed-at.png)

## What is known to be wrong with it

1. Where many names of a card lead to several others in sets that overlap, their short ends cross beside the card and take a second look. The second agent, following five connections in stills, got four right and one wrong here: two lines gathered 6 px apart on the screen, and it took the other one, which is the one thing a map must not make a person do. They now gather more than a row apart (`GATHERINGS_APART`). It has not followed them again since, and the pictures and the film above are from before. In the payments sample it followed five of five; on today's map, in either scan, none of five without pointing.
2. Lines from the title all start at one point, so with every connection shown several leave it together.
3. Cards stand 30 px further apart, to give the short ends room, which makes the whole picture a little smaller.
4. Print, other palettes and paths have not been looked at. The browser tests have not been run on it, and those that count lines will need rewriting.

The client's unit tests pass with it. One of them tries every way that four names can lead to three, 4,095 of them, and checks that the joined lines say each connection once and no other.

## Recommendation

Take it, once the owner has followed a line or two in it, and mend the four points above as it lands. It would replace a good deal of today's code: the lines drawn on pointing, and the rule for how many of them.

What only the owner can say: whether the picture with two files held is still quiet enough. If it is not, the limit of three lines between two cards is the first thing to turn down.
