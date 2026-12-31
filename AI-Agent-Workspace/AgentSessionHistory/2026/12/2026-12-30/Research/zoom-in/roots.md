# Roots: what a system stands on, outside and inside

_December 30, 2026, evening. A trial on real scans, not in the product. The owner asked: "we should settle on a visual aesthetic for the SBOM stuff though. Are the lengths and heights and brightnesses being computed from some measurement or are they chosen arbitrarily? On the outside, should they emit light too (i.e. at night)?" ([today](../../2026-12-30.1.md))._

**To open:** `dist/December-30-Room/`: `Libraries.html` (three libraries without a window), `Busy.html` (1,200 packages), `Payments.html`, `This-repository.html`. **Roots** beside **Night** changes the shape. Two films of it in `dist/December-30-Roots/`: `Roots-by-night.webm`, `In-by-the-window.webm`.

**Settled by the owner that night:** roots, and the glow: "perfect at night and perfect inside". "I have NEVER ever ever ever known our dependencies like this."

![Four pictures. By night two buildings float over the board; from under each hang branching roots, some shining and some grey, and thick and thin ones run along the board from one building to the other, over a pale pool of light. Inside the first building the same package comes up through the floor as a thick shining stem, named eslint. By day three systems of the payments estate send roots to the contracts library. Inside the gateway a dashed wire comes in through the round window and ends in an arrow at PaymentsController](roots.jpg)

## What was measured before, and what was not

As the owner saw it in the afternoon:

| | Measured | Chosen |
| --- | --- | --- |
| One thread, one declared package | yes | |
| Where it stands | below the middle of the files that use it | unused ones round the edge |
| Height in the room | by how many files use it | **against the most used package of the same system,** so no two systems could be compared |
| Light it throws | by how many files use it | an unused one gave light as well |
| Brightness of the thread itself | **no: all alike.** It was meant to be, and was left unconnected | |
| Length outside | a little, by use | nobody could see it: the threads stood under the middle of the building |
| Colour, bend | | yes |

In the product's World Map up to eight strands hang under a building, longer the more packages there are. No strand stands for a certain package, and their taper and wobble are decoration.

## What each thing says now

| What one sees | What it says |
| --- | --- |
| One root | One package. Nothing is drawn that no package stands for |
| A step down | One step further from the code: what that package brings along, and what those bring |
| Thickness | How much hangs on it. The cubes of the branches add up to that of the trunk, as in roots and in veins |
| Height in the room | How many files use it by name, on one scale for every system: full at a thousand |
| Light, outside and inside | The same number. **What no file uses gives no light** |
| An end that fades away | What it brings was not read: there was no lock file |
| A root that goes on along the board | Another system stands on the same package, and there they meet |
| A root that rises into another building | The package has a building here: it is one of our own libraries |
| Pointed at | It shines wherever it is, under every system that has it, with all that leads from it up to the code |

Still chosen: the bends, and the ranges. The colour is no longer: it lies midway between the map's two connector colours, by day and by night.

**What is dark is not useless.** `eslint`, `tsx` and `npm-run-all` are used from a script or a settings file, and only a file that names a package in its code is counted. The dark part says "no file we read uses this by name". To light those too, the scan would have to read what a `scripts` entry calls.

## Four real cases

| | Declared | Used by name | More that come along | The heaviest |
| --- | ---: | ---: | ---: | --- |
| `webpack-dev-server` 6.4.1, tested with Jest | 75 | 42 | 1,125 | `eslint-config-webpack`: one file uses it, and 298 come with it |
| This repository | 42 | 22 | 331 | `eslint` 78, `vitest` 75 |
| `eslint-plugin-import-x` | 14 | 12 | 113 | `eslint` 78 |
| `eslint-plugin-jsdoc` | 66 | 16 | 98; most of its building tools were not read | `eslint` 78 |
| `stored-form` | 0 | 0 | 0 | nothing, and no light under it |

What comes along with several is drawn once, under whichever is the fewest steps away.

**The glow, calmer.** The owner of the afternoon's glow: "fabulous. A bit heavy-handed, possibly distracting, and worth calibrating against something with a ruthlessly busy amount of cruft (looking at you, typical JS devs with NPM dependencies!)". So the busy one was fetched for it. In our own room 42 threads had shone alike; now 22 do, most of them faintly. A room with 1,200 packages is no brighter than ours, since all together never give more light than seven at their brightest.

![Our own room by night in the afternoon, with bright threads all over its floor; the same now, with few and faint ones; and the room above 1,200 packages, as calm](glow-before-and-now.jpg)

## Three shapes from the same facts

![webpack-dev-server from low beside it, by day and by night: with branching roots, with one plain strand for each package, and with a crust of small bumps under its floor](roots-three-shapes.jpg)

- **Roots.** One sees which package is heavy, how deep it goes, and whether anything uses it.
- **Vines.** One strand for each declared package, longer the more it brings. Calm, but what it brings is a length and no longer things one can point at.
- **Crust.** Every package a bump, around the one that brought it. The building hides nearly all of it.

**Roots, the owner chose.** They are also what the owner's own pictures come to: "dangling vines off the cube's underside, or a cruft of barnacles" ([Sept 26](../../../../09/2026-09-26/2026-09-26.1.md#L161)), "a long beard of stuff dangling beneath it" ([Sept 27](../../../../09/2026-09-27/2026-09-27.1.md#L1161)), "tendril-like/hair-like/cytoskeleton-like projections" ([Oct 8](../../../../10/2026-10-08/2026-10-08.1.record.md#L654)), and "[t]he SBOM cruft and the dependencies live on the bottom. Things which depend on them live higher up … an emergent plant or tree structure" ([Dec 8](../../../2026-12-08/2026-12-08.1.record.md#L99)).

**How far the likeness goes.** "[A]re those bubblers for an aquarium tank or something mundane like that?" the owner asked while this was made, and whether learning it "might require a bit of visual analogy rejection/stretching/breaking". It does, and there is a rule for where: "[a]s long as the SBOM cruft really *is* measurements" ([Dec 13](../../../2026-12-13/2026-12-13.1.record.md#L2581)). A plant that floats, with roots that trail below it, is a good first thought, and nobody has to have it. It breaks at two places, on purpose: a dark root feeds nothing that we can see, and the roots of two plants join where they are the same package. Bubbles, a water surface or a sway would say nothing, so there are none.

## Inside and outside are one thing

**Through the floor comes what a system is built of; through the walls goes what it talks to while it runs.** Both are drawn by the same few lines of code.

- **Shape.** The root under the building and the stem in the room are the same package at the same place, equally thick where they pass the floor.
- **Light.** By night the used roots shine and throw a pool on the board and on the underside of the building. By day the sun outshines the pool everywhere but in the building's own shade, and there it is seen as a tint. At first there was none, and the owner found it "hard to tell that roots give off any glow". A building without windows or packages stands over plain shadow, as its room inside is all but black.
- **The board.** What two systems share, they share on the board. The product shows that today by a square token with lines, under "Built on". Pointing at a package now answers "to what degree we are exposed by this" ([Sept 27](../../../../09/2026-09-27/2026-09-27.1.md#L1631)): `yocto-queue`, which neither library declares, lights up under both.
- **Our own libraries.** "Can you help me understand why the "contracts" library in the example is not itself part of the dangling dependencies under the other systems?" ([Sept 27](../../../../09/2026-09-27/2026-09-27.1.md#L2347)). Now it is: a root goes from under each of the three systems to under `contracts`, and comes up in each of their rooms. In the same message the lines on the floor from that library had puzzled the owner. These leave from the underside and lead somewhere, but it is the thing to watch for.
- **The wire goes in by the window.** "All the better if a primitive's arrow can slink right in through the window of a primitive" (the owner, while this was made). It leaves the file that calls, goes out by its window and in by the other's, and its point is at the file that is called. Where more than six files stand behind a window it ends just inside.

**Taken off the trial's board for it:** the dashed arcs that were painted over everything, so a wire can now be hidden by a building; and the arcs from a system to its own library.

## What it does not do

- **Lock files are read by the trial,** `beneath.mts`, and only npm's. In the product that belongs in the scan. The estate has none, so its roots fade away after the first.
- **Versions.** Two systems meet at a package by its name. The version stands in the name when one points, and nothing yet marks two that differ.
- **A known weakness** is still what the owner wants from this most. It needs a list that somebody brings, since nothing is sent anywhere. Its place is here: one root in the colour of warning, all the way up to the files that use it, seen from the board.
- **What ships and what only builds** is in npm's lock file and is not shown.
- **No history.** What a system stood on in earlier days was not read.

Measured on this machine with its graphics card: the page with 1,200 roots flies in at 60 pictures a second, the longest took 37 ms, and one move of the pointer over the roots takes 2 ms.
