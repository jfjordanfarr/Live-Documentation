# Follow the lines: a held light, one small panel, a file that stands twice, and roads for large maps

_December 24, 2026, evening. A trial to look at and use, not the product: what a card shows and where a line runs changes there only after the owner has seen it. It is kept as [one patch](follow.patch) against the commit before this folder, and as pages in `dist/December-24-Fifth/`. It takes in [the second roads trial](../shared-roads/README.md) of the afternoon and replaces its patch. One thing did go into the product: large maps are laid out about three times as fast._

## What was asked, and what each part became

From [the owner's message at 20:42](../../2026-12-24.1.md#owner--2026-12-24-2042-utc) and the seven after it.

| The owner's words | In the trial |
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

## What it takes away

- **A press on a name no longer pins it,** and a press on a list's line no longer brings the file out. The small pin beside the name does, the panel's Pin does, and so does pressing a name in the panel.
- **A press on a file's title no longer opens the reader.** The panel's book does.
- **A pressed line's answer** stands at the lower left and not beside the line.
- **Amber ways back** are gone wherever a file stands twice, and with them the amber light on the 3D button that said there is a circle.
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

It is 2 in the trial. The lines pay almost nothing there; the folders' edges pay with a quarter more steps.

**Do several maps grown from different files add up to one thing?** Not yet. For two things that two such maps share, [`one-thing.mts`](one-thing.mts) asks whether they agree on which stands above. Today they do in 55 to 63 of 100; a coin gives 50. Left and right agree in 70 to 72. When one order of the whole scan, by folders, pulls on every map, above and below rise to 71 to 80, and the lines then climb 8 to 10% more and cross 10 to 25% more. That order is the "common directory" force of [December 16](../../../2026-12-16/2026-12-16.1.record.md#L502). Remembering where things stood and agreeing on one order pull apart: a map that stays put keeps the way it was grown.

## Large maps were slow, in the product too

With twelve files held the first picture took 22 seconds, with six 5.1. Nearly all of it was the solver that places the cards: after every step it numbered a large part of its tree again. It now changes only what a step touches, chooses at every step what it chose before, and gives the same picture to the last digit. Twelve files take 8.5 seconds, six 2.7; in the trial 10.1 and 3.0. Twelve is still a wait.

## How it was checked

On the trial's copy: 2,297 client tests, types and lint. 106 presses by mouse ([`press.mts`](press.mts)): 70 held a light and moved nothing; each of those was then pinned from the panel. Ten left a fault, nearly all of one kind that today's build has too: what was pressed leaves the pointer so that what came out can be seen. The afternoon's build without twins had 14 in 108. Every link of the start page opens without an error. A phone's width was looked at once.

**Not checked:** the browser gate, paper with roads, the keyboard's way through the panel, other palettes, paths, history, and the switch between 3D and 2D.
