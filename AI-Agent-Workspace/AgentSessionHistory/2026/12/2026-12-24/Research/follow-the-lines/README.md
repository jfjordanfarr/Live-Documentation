# Follow the lines: a held light, one small panel, a file that stands twice, and roads for large maps

_December 24, 2026, evening. A trial to look at and use, in `dist/December-24-Fifth/`. The owner used it the same evening: "THIS IS THE WAY!", and "[t]he interaction model from 'NEW' in the prior Start.html is a joy". All of it but the roads is [in the product since that night](#what-the-owner-said-and-what-went-in); the roads are there and off. The layouts themselves they do not love yet: see [as many neighbours as one can take in](#as-many-neighbours-as-one-can-take-in). It takes in [the second roads trial](../shared-roads/README.md) of the afternoon._

## What was asked, and what each part became

From [the owner's message at 20:42](../../2026-12-24.1.md#owner--2026-12-24-2042-utc) and the seven after it.

| The owner's words | What it became |
| --- | --- |
| "a click on that symbol instinctually feels to me like an attempt to _keep the dang dimming fixed_ so I can go out and follow those connections" | A press on a name, a file's title or a line of a folder's list holds its light, and moves nothing. The same press, a press on the ground or Escape lets go. |
| "hovers _do_ change the dim states and connections shown, _and_ leaving the mouse outside of those goes back to the dim states of the element whose _panel_ is shown" | That rule, whole: `pointed ?? holding`. An earlier version of ours waited a third of a second before a hover counted; it is gone. |
| "I want the 'panel' … for any node, connector, or symbol", also in 3D | One small panel at the lower left: what the file or name uses and what uses it, as names. Pointing at one lights its line alone. Pressing it goes there, pins it and holds the light there. In 3D the same panel. A pressed wire answers in the same place. |
| "a common space of text under the panel which is used to indicate the name of anything being hovered over, and that should be true at any scale" | One line at the lower left on the World Map, in 3D and in 2D: a system, a door, a road, a folder, a file, a name, a line. With nothing pointed at, what was pressed last, and a press on it goes back. |
| "occasionally popping in a duplicate of a node as a means of breaking up cycles" | Where files use one another, one of them stands twice, and no line leads back. |
| "an entire node's set of public symbols (i.e. public reference to a class)" | Tried and not proposed. See [below](#a-file-that-stands-twice). |
| "many _grains_ of 'roads' … Consider 'roads' a _mechanism_ for potentially getting more stable/viewable layouts on _enormous_ 2D Local maps" | A road runs from one folder to another, and only where four lines or more go far. Near by, every line is its own. |
| "we should _reward_ the states … which result in minimal layout shifts" | Staying Put, a price beside the others. See [below](#staying-put). |

Older messages settled the rest: a press that "sticks", so that a person can "strike their proverbial piton into a symbol and scroll around to find everything related" ([December 9, 2025](../../../../../2025/12/2025-12-09/2025-12-09.1.md#L793)); a "clone" with "some kind of quantum entanglement tether between the two copies" ([December 6, 2025](../../../../../2025/12/2025-12-06/2025-12-06.1.md#L1967)); the line of names at the lower left, below even the panel ([December 23](../../../2026-12-23/2026-12-23.1.md)).

![A name held, and one of its lines alone](a-name-held-and-one-line-of-it.png)

![The same panel in 3D](the-panel-in-3d.png)

## What the owner said, and what went in

[At 22:10](../../2026-12-24.1.md#owner--2026-12-24-2210-utc) they loved it; [at 22:22](../../2026-12-24.1.md#owner--2026-12-24-2222-utc--sent-while-claude-was-working) they saw "weirdness in the 'six files' sample on New", found twelve files "insanely long" to open, and said: "none are layouts that I truly love and understand at a glance. But the interaction with wires to follow them is great".

Their two screenshots showed no roads. Their browser had kept Shared Roads at 0 from the afternoon's trial, on the same address, and our links said nothing about it. So the verdict is on the interaction, and nobody has judged the roads yet. Links to a trial now say every setting that the trial is about.

- **In the product:** the held light, the panel, the line of names, files that stand twice, Staying Put, and the price on others' folders. Each has a slider or a switch under Tuning, and a link carries it.
- **There and off:** the roads.
- **Faults found on the way in,** by the browser tests and by looking. The panel's book opened the reader beside the map and not over it. A wire's panel could lie over the names of the two files it speaks of; it now stands on the side where it covers fewer. A line's plain curve could cut the corner of its own folder where that has a step in its edge. A press on a name far down a card that then grew sent that name out of the window, since staying put was reckoned from the card's top; it is reckoned from the pressed name now (18 faults in 130 presses before, 16 after). And one that was in the product before: with seven files of one folder held, that folder's list said no name at all, and its lines ended at an empty place.

## As many neighbours as one can take in

Our reading of the "weirdness": every neighbour of every held file is as loud as what is held. A second and a third file each bring as many neighbours as the first, so with six files a person sees 38 cards and with twelve 66. Two trials, kept as [a small patch](fewer-and-quiet.patch) and as links in `dist/December-24-Sixth/`:

- **Fewer neighbours.** The first file held brings up to 37 lines of neighbours on each side, as now; the second 24, then 16, 12, 10, and 8 for each after that. The rest is counted in its folder's list. What a file brings is still settled when it is held, so nothing that stands goes away. Six files: 38 cards to 23, 278 lines to 228, and the picture 4,740 by 1,856 in place of 3,176 (the size as measured before the list's fault was mended). Twelve: 66 cards to 34, 790 lines to 581.
- **All else quiet.** Too far out to read names, what is not held steps back, and the held files say their titles larger. Close in nothing changes, so with six files it shows only on a small window.

![Six files, fewer neighbours, with roads](six-files-fewer-neighbours.png)

![Twelve files, fewer neighbours, all else quiet](twelve-files-all-else-quiet.png)

In the second picture the held files read as one row from left to right, to our eye. What it costs: a neighbour that had a card is now one of "55 files", and one press on that line brings them all.

## What the owner said of roads on a large map

Twelve files, with roads really on, [at 00:47](../../2026-12-24.1.md#owner--2026-12-25-0047-utc): "Some emergent structure is visible. But it's still very very rough." Whether one connection can be followed "[d]epends on the zoom level and whether you mean by eye or not. Linear incremental progress, but 'roads' cannot be considered complete yet."

![The owner's screen: twelve files held, with roads](../../2026-12-24.1.images/2026-12-25-0047-1.png)

Two faults stand in their picture, and our count had not found them, since it held eight files at the most:

- **A road lies over cards.** Between `branch-renderer.ts` and `held-layout.ts` the gap is narrower than the road. It covers the last line of the one and the pin of the other.
- **Roads side by side look like one.** At the left several run close together in one colour, and nothing says where one ends and the next begins.

## What it takes away

- **A press on a name no longer pins it,** and a press on a list's line no longer brings the file out. The small pin beside the name does, the panel's Pin does, and so does pressing a name in the panel.
- **A press on a file's title no longer opens the reader.** The panel's book does.
- **A pressed line's answer** stands at the lower left and not beside the line.
- **Amber ways back** are gone wherever a file stands twice, and with them the amber light on the 3D button that said there is a circle. Tuning → 2D Layout → Twins off brings both back.
- **Roads for each held file,** from the afternoon, are replaced by roads between folders.

## A file that stands twice

![A circle now, and with a twin](a-circle-now-and-with-a-twin.png)

Built and measured by the peer over 175 pictures of this repository, BugNET and the payments sample ([`twin-sweep.mts`](twin-sweep.mts)). 53 have a line that leads back; 48 of those are real circles in the code, 5 come only from lists that gather files. The second card has a broken edge and says only what its own lines touch. Both wear a small sign, and a dotted thread joins them while either is pointed at. Means over the 53, without a twin and with one in the file's own folder:

| Held | Pictures | Lines back | Twins | Width | Crossings | Lines through others' folders |
| --- | ---: | ---: | ---: | --- | --- | --- |
| One | 5 | 1.2 → 0 | 1.2 | 1056 → 1229 | 2 → 1 | 0 → 0 |
| Two | 12 | 3.1 → 0 | 1.4 | 1464 → 1608 | 105 → 84 | 0 → 0.6 |
| Three | 18 | 3.7 → 0 | 1.9 | 1999 → 2119 | 289 → 277 | 2.1 → 2.7 |
| Four | 18 | 5.2 → 0 | 2.8 | 2241 → 2337 | 494 → 420 | 2.1 → 2.7 |

- **Folders were less trouble than the owner feared.** Three ways were tried: in its own folder, in the folder it shares with what it is joined to, and in a second outline of its own folder. Often all three look the same. The shared folder measures a little better, but then the card stands outside its own folder; a second outline looks like two folders. In its own folder nothing on the map is untrue.
- **Where it hurts:** 14 of 53 pictures get wider and none narrower. 12 gain crossings, 36 lose some. One was laid out anew and gained 263 crossings. The other half of a twin can be hidden inside "+43 files".
- **A class whose names live in another file:** in 3,340 of 3,344 cases that file already stands on the map, beside the name. A second copy of it says nothing new. [Names that open in their place](../names-in-place/README.md) answer this better.

## Roads for large maps

![Six files at once: now, and with twins and roads](six-files-now-and-new.png)

![Twelve files at once: now, and with twins and roads](twelve-files-now-and-new.png)

- **From one folder to another.** Of the folders that hold the one end and not the other, the outermost; the same at the other end. So what shares a road does have something in common, and the panel's lines are of one kind. Four lines or more, 900 units long on the average.
- **Six files held:** 15 roads carry 115 of 262 lines. **Twelve:** 30 roads carry 472 of 741, the widest 96.
- **One file held:** no road in any of 60 pictures. Two: in 8 of 51. Three: in 22 of 49.
- **Faults,** by [`road-faults.mts`](road-faults.mts), 129 pictures with two to eight files held: one road touches the edge of a card by a pixel, and three pairs lie on one another where the room is too narrow for both. The first run had fifty, all in the pictures of two and of eight.
- **Our doubt about blood vessels,** which the owner asked for. Blood is mixed on its way; what is on a road is not. A nerve is nearer: many insulated fibres that run together and end apart. A [study of 2025](../../../2026-12-19/Research/visual-perception/evidence.md) found that people like bundled pictures better and sometimes follow links in them that are not there. Hence folders at both ends, no roads near by, a panel that takes a road apart, and a light that shows one line alone.
- **"Is 'hierarchical bezier' a thing?"** Yes: [hierarchical edge bundles](https://research.tue.nl/nl/publications/hierarchical-edge-bundles-visualization-of-adjacency-relations-in/), by Danny Holten, 2006. Every line is a curve bent towards the folders between its two ends. Its known weakness is the one above. [Confluent drawings](https://ialab.it.monash.edu/~dwyer/papers/confluentbundling.pdf) join lines only where every way they then offer is real. Our 3D map had Holten's bundles for a while in November 2025.

## Staying put

The question was whether some choice of the layout's weights moves things less by itself. [`still.mts`](still.mts) grew 24 maps pin by pin under 157 choices. None does: today a thing moves 549 units for each pin, and the best choice 470. The sideways part hardly changes, since columns come from who uses whom. So staying is now worth something of its own. 18 maps grown pin by pin:

| What it is worth | A thing moves | Do not move | Two ways to the same pins agree | Climb of the lines | Crossings | Steps in a folder's edge |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0, today | 567 | 21% | 89.7% | 268 | 53.5 | 1.55 |
| 1 | 425 | 31% | | | | 1.67 |
| **2** | **383** | **38%** | **87.9%** | **269** | **55.5** | **1.94** |
| 4 | 333 | 45% | 86.8% | 280 | | 2.10 |
| 10 | 302 | 49% | | 296 | | 2.44 |

It is 2, in the product too. The lines pay almost nothing there; the folders' edges pay with a quarter more steps.

**Do several maps grown from different files add up to one thing?** Not yet. For two things that two such maps share, [`one-thing.mts`](one-thing.mts) asks whether they agree on which stands above. Today they do in 55 to 63 of 100; a coin gives 50. Left and right agree in 70 to 72. When one order of the whole scan, by folders, pulls on every map, above and below rise to 71 to 80, and the lines then climb 8 to 10% more and cross 10 to 25% more. That order is the "common directory" force of [December 16](../../../2026-12-16/2026-12-16.1.record.md#L502). Remembering where things stood and agreeing on one order pull apart: a map that stays put keeps the way it was grown.

## Large maps were slow, in the product too

With twelve files held the first picture took 22 seconds, with six 5.1. Nearly all of it was the solver that places the cards: after every step it numbered a large part of its tree again. It now changes only what a step touches, chooses at every step what it chose before, and gives the same picture to the last digit. Twelve files take 8.5 seconds, six 2.7; in the trial 10.1 and 3.0. Twelve is still a wait.

## How it was checked

Before the owner saw it, on the trial's copy: 2,297 client tests, types and lint. 106 presses by mouse ([`press.mts`](press.mts)): 70 held a light and moved nothing; each of those was then pinned from the panel. Ten left a fault, nearly all of one kind that today's build has too: what was pressed leaves the pointer so that what came out can be seen. The afternoon's build without twins had 14 in 108. Every link of the start page opens without an error. A phone's width was looked at once.

Before it went in: paper with roads, the keyboard's way through the panel and back, a phone, and all browser tests, seven files of which were rewritten for the new press and one is new (`tests/e2e/follow-the-lines.spec.ts`). [The day's record](../../2026-12-24.1.record.md#turn-11) has the results.
