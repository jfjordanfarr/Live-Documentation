# The One Scene

_Contributor guide, December 31, 2026. What the picture behind the ball-in-a-box button is, how it is made, and what it leaves open. It stands beside the [World Map](world-map.md), the [3D](explorer-3d-local-map.md) and the [2D Local Map](explorer-2d-local-map.md) and takes nothing from them. Whether it takes their place one day is the owner's to say._

## Purpose

The World Map, the room of a building and the map of a file were three pictures with ways between them. Here they are one: every building, folder and file stands in one space from the start, and how near one is decides what is open. The owner watched a first trial go in through many skins and wrote "Yep. That's it." ([December 30](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-30/2026-12-30.1.md)). The next day they asked for the history of the whole World Map, and to hear its buildings through their walls.

## What is on the screen

- **Going in is going nearer.** A wall, and then the skin of a folder, is closed while it looks small and opens as it comes to fill the window. It closes again on the way out. Nothing is laid out while one looks.
- **The last thing that opens is a file, and it opens onto the 2D map.** Its ball turns into its card, its neighbours' balls into theirs, and the page's own 2D map stands there, alive. Only on today, since that map knows no other day, and only while **2D** is on. Whoever turns it off, or comes by a link with `above`, stays among folders and files.
- **What can be gone into says so.** A building clears a little while the pointer rests on it. A name is what it names: it stays where the hand goes to it, and a press on it leads into it, as far as its skin opens. What somebody searches for is flown to, a file or a folder; one that was not there yet on the day one looks at is shown as it is today. Escape ends a story, lets go of what one holds, and then goes out by one step.
- **Where one is** is said by the page's own crumbs. The bars are as light as what one sees: light on the board by day, dark indoors.
- **On the ground before a building** stand up to three signs with a number: a red disc for files that are named and not there, an amber triangle for calls that nothing on the board answers and for files read in part, a grey ring for files of a kind no reader knows. Nothing is painted where there is nothing to say. A press lists them.
- **A free place can be taken,** where the page can scan: the scanning page and the copies saved from it. The ground shows four spots where the pointer rests. Pressed, clear glass stands there and asks for a folder. It says how many files it will read and what is left out before it opens any of them. While they are read the glass fills and the spots of the ground light up one after another, and there are more spots the more files there are. Then the page joins the folder to all it holds, as Add Folder does, so the ways between the systems are found, and the glass turns into the building.
- **Under a building** is what it stands on, as far down as a lock file says, where one was given.
- **With a history,** a bar holds the calendar. Buildings grow from the ground, files come, move only as far as what they are tied to has changed, and light up when they change. Whoever is in a folder stays in it, wherever it stands on the next day and however large it is by then. The day under the pointer is named before one presses, and **Today** leads back. What is known only of today, packages and signs, is shown only today.
- **A machine that cannot keep up** gives up fineness and never pace. Once nothing moves, the picture is drawn as finely as the screen allows.
- **Sound is off** until **Sound** or M is pressed. Nothing plays before that, and no sound device is asked for.
- **A story of the board** ([Boards](boards.md#stories)) is told step by step at the listener's pace, down into 2D maps and out again, and through the calendar where its steps have a date.

## The address

`?scene` shows it. The rest is optional, and can be typed by hand ([`address.ts`](../../packages/explorer/src/client/scene/address.ts)):

| | |
| --- | --- |
| `scene=packages/engine` | Stand at this file, folder or building. `scene=/` is the whole board. |
| `above` | Go down to no 2D map, and so to no function. |
| `day=2026-11-20` | Show this day of the history. |

**Share view** writes all of it into its link while the scene is on. An address that asks for another view opens that view, whatever its visitor used last.

## Where the places come from

[`place.ts`](../../packages/explorer/src/client/scene/place.ts) gives everything its place from the scan and the board, with no drawing in it, so that it runs beside the page or in Node.

- **A place somebody chose is kept.** It is written into the board that is made for scanned folders, as its `Layout`, and a saved copy carries it. So the World Map shows the folder in the same place.
- **Ground is given out in spots** 42 units wide. A building takes two by two for up to 40 files, and one more along each side for every fourfold of files.
- **In a room nobody decides where a file goes.** Files that use one another draw near, the more they use one another the nearer; the others keep their distance; a folder keeps its own together and stays one body ([`arrange/grow.ts`](../../packages/explorer/src/client/scene/arrange/grow.ts)). Each day grows out of the day before.
- **A page places today by itself** when somebody first points at the button: three seconds for 2,200 files, in a worker.
- **`pack --scene` does it ahead,** with every day of the history the site carries, and reads from git how many lines each change touched ([`sceneBuild.ts`](../../scripts/live-documentation/sceneBuild.ts), [`touched.ts`](../../packages/engine/src/live-docs/history/touched.ts)). It names only files that the scan or the carried history names. A window of a history says nothing of what was before it. The result is `explorer-scene.json`, fetched when the scene is opened.

## What is heard

Nobody writes the tune, as nobody writes the places.

- **Every file has one note,** found by the same kind of pulling: files that use one another or change together want to sound well together, and no two that belong together may be the same note ([`sound/tune.ts`](../../packages/explorer/src/client/scene/sound/tune.ts)).
- **A change is heard as its files are struck,** in the order in which they use one another, louder the more of a file was touched. All buildings keep one pulse and one calendar.
- **A wall takes the high sounds away, a window fewer.** Inside a building one hears it whole.
- **Told in a few minutes, a long history is told in sentences** ([`sound/form.ts`](../../packages/explorer/src/client/scene/sound/form.ts)). It falls into phrases where it falls apart by itself; each goes toward its largest change, slows down, comes to rest and breathes. On its way there one hears only as many notes at once as an ear tells apart, the loudest.
- **How much can be heard at once is not the browser's limit any more.** Chrome carried about 250 to 300 notes when each was a thing of its own to it, and our own history asked for 895. A worker now adds the notes of each building up into one strip, five seconds ahead of the ear ([`sound/mixer.ts`](../../packages/explorer/src/client/scene/sound/mixer.ts)); it can mix some 3,500 to 6,000 at once on the owner's machine, and lets the softest go before it falls behind. [The measurements](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-31/Research/one-scene/README.md#how-many-notes-at-once).

## What is open

- A saved scan does not carry what its lock file says, so a page that places a scan by itself shows only the packages it asks for, not what those bring along.
- A board that is not read, a black box, stands from the first day of a history on, though nobody knows since when it is there.
- A building that turns out too large for the place it was given moves aside from its neighbours, or they from it: nobody is asked.
- A published site has no scanner in it, so nothing can be put on its board. **Scan** leads to the page that has one.
- **Back** and **Forward** know nothing of where one stood in the scene.
