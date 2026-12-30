# One zoom, from the World Map to a file's 2D map and back

_December 30, 2026. A trial page on real scans, not in the product. The owner asked for it in [the second message of the day](../../2026-12-30.1.md): "I've never seen us actually just try to _zoom the heck in_"._

Everything stands in one scene under one camera: the board, each system's folders inside its building, each file inside its folder. The wheel goes in and out of it. No view is ever swapped for another until the very last step, where the built 2D map takes over in the place its cards have already reached.

**To open:** `dist/December-30/Zoom-in.html` (this repository, 2,171 files) and `Zoom-in-Payments.html` (the payments estate). Each needs its `…-Map.html` beside it. Three films stand there too.

## What was asked, and where the trial has it

| The owner's words | In the trial |
| --- | --- |
| "individually pops through membranes until it reaches the point of interest" (today) | A skin opens by how large it looks, and by nothing else: shut while it is under half as tall as the window, open once it is as tall |
| "the absence of the remainder of its world feels a little wrong" (today) | The rest never leaves. It grows quiet the further in one is, and stays faintly behind the 2D map |
| "The root most-common membrane to all members of the to-be-shown 2D local map could be known before arriving" (today) | It is. A walk goes to the skin that holds everything the next 2D map shows, and that skin is the last to open |
| "the membrane in one must mean the same thing as a membrane in the other" ([Dec 28](../../../2026-12-28/2026-12-28.1.md)) | One folder is one skin and becomes one outline, by its path |
| "the most direct directories around those nodes would draw first, and then the common directories" ([Oct 3](../../../../10/2026-10-03/2026-10-03.1.record.md)) | The innermost skins go flat first and the common one last; the other way round on leaving |
| "where the other nodes all finally reappear, and then rewrap membranes on my way out" (today) | The same way back, by wheel, by Escape or by the walk |
| "creating 3D imposters over and over, wrapping them at each bubble layer" ([Dec 12](../../../2026-12-12/2026-12-12.1.record.md)) | Every folder is packed once from its files up, before anything is looked at. A file is a flat disc shaded as a ball |

![Twenty pictures of the walk through this repository: the board, the building's skins opening one inside another down to `localView`, its files turning into cards and back, then out again and into the next folder, and at last the board](the-way-here.jpg)

The same through five systems of the estate: [the way of one payment](the-way-through-the-estate.jpg).

## A wrong turn

The first form opened a file's own ball like a porthole onto its 2D map. The owner, before it was ever run: "hopefully what you're really envisioning is continuity of membrane(s), no?" They were right. A file's ball does not hold its neighbours, so the porthole said something the code does not say.

## What holds everything a 2D map shows

`common.mjs` asks this of each file with at least one neighbour (1,982 here, 34 in the estate):

| The innermost folder that holds them all | Files here |
| --- | ---: |
| the file's own folder | 522 (26%) |
| one or two folders above it | 963 (49%) |
| further up | 497 (25%) |

For 570 files (29%) it is the whole repository, often because one document names the file; without documents it is 429 of 1,943 (22%). Such a map opens straight from the building, and the way through the skins is short. In the estate it is the whole estate for 21 of 34 files, since they use files of another system: there the neighbour's building sends its cards over.

## What it costs

On this machine with its graphics card, window 1600 × 900:

- Packing all 2,171 files: 1.2 seconds, once, when the page is made.
- Working out every skin: 2.3 seconds of work in the browser, in small pieces while nobody moves (0.14 in the estate).
- By wheel, 24 notches in and 26 out: every frame within 17 ms, on both pages (`pace.mjs`).
- On a walk of 16 seconds: 10 of 904 frames over 34 ms, the longest 250. They come when the next 2D map is laid out, mostly while one is being read.
- This page is ready after 9 seconds, mostly because it loads the whole built Explorer twice in frames, which the product would not.

## What was learned

- **Nothing may be laid out while one looks.** The room of today releases a folder's files into moving physics when it opens. Here each stands where it always stood, so a place can be learned.
- **Files that use each other stand side by side inside their folder.** This is Structure with the reason for Flow taken in ([Dec 18](../../../2026-12-18/2026-12-18.1.record.md): "dissolving the difference").
- **The wheel must always lead into something.** Zooming to the bare point under the pointer took the hand into empty space within 13 notches. Now it goes to what is pointed at, or to the nearest thing, and brings it to the middle.
- **The lens is long from afar and wide inside.** From afar the board looks nearly as today; inside there is depth. "Flat lens" in the corner takes the depth away, for comparison.

## What it does not do

- It is a page of its own: no search, no roads between folders, no history, no light through the doors, no keyboard way through the scene.
- A folder that holds a single file has no skin of its own. Three of the estate's 38 files stand outside every system of its board and are not in the scene.
- `tests` fills most of this repository's building, because it holds more than half of the files.
- Only this machine was measured. The page has not been tried without a graphics card, on a touch screen, or with a scan much larger than this.

## To make it again

```bash
npx tsx prepare.mts <a built Explorer's explorer-data.json> scene.json
node frame.mjs <a one-file Explorer.html> Zoom-in-Map.html
echo '{"page":"Zoom-in-Map.html","trips":[{"name":"A trip","stops":["path/of/a/file.ts","home"]}]}' > trips.json
node build.mjs scene.json trips.json Zoom-in.html
```

`nest.ts` packs, `zoom-in.ts` is the page, and `frame.mjs` makes the built map ready to stand inside it.
