# One scene for a whole estate, with its history and its sound

December 31, 2026. The trial of [December 30](../../../2026-12-30/Research/zoom-in/README.md) went from the World Map into one building. This is the same scene with many buildings, each with a history and a voice of its own, on two repositories it was not made for: all of our own, and T3 Code (`github.com/pingdotgg/t3code`), which the owner chose as "a tough scan (lots of files; big repo) to verify our work against (and our extremes against)".

The scene itself is no longer a trial file. It stands in the product's source, [`packages/explorer/src/client/scene/`](../../../../../../../packages/explorer/src/client/scene/), behind a button of the Explorer. [What it is and what is open](../../../../../../../docs/architecture/one-scene.md) is in its specification; here is what was measured on the way. [`make.mts`](make.mts) puts a page of its own together from it. That page went in the afternoon, when the scene began to use the Explorer's own bars: the script and `page.html` need a checkout of `0118d7c14` or before.

## What T3 Code found out about us

It is a pnpm workspace: 12,308 files of its own, and 29,498 more that are copies of two libraries, kept so that agents can read them.

| | before | after |
| --- | ---: | ---: |
| ties between two files | 41,141 | 62,117 |
| of them from one app or package to another | 1,088 | about 21,500 |
| files said to be named and not there | 428 | 21 |

- **One package of a repository using another was not followed.** `import … from "@t3tools/contracts/settings"` names a package that is a folder of the same repository. We followed such a name only where a `tsconfig.json` spells it out, as ours does. Every monorepo that relies on its package manager alone looked as if its parts had nothing to do with each other. [`nodePackages.ts`](../../../../../../../packages/engine/src/live-docs/nodePackages.ts) reads which folders the workspace lists and what each package says it offers. A copy of a library that is not listed is not taken for it.
- **A style sheet, a picture or a page that a script imports was said to be missing** although it stood in the scan: `./index.css`, `./logo.svg`, `./clock.html?raw`. On the floor of the World Map this would have been 428 red marks, 407 of them false.
- In our own repository no tie was lost and none came but those of new files.

## How long it takes

| | our repository | T3 Code, its own files | T3 Code with the copies |
| --- | ---: | ---: | ---: |
| files | 2,200 | 12,308 | 41,758 |
| scan, alone on the machine | under a minute | 2 min 11 s | about 5 min |
| the history | 180 days, 10 min | 48 weeks, 12 min | not made |
| to give everything its place | 1.1 s to grow, 18 s with everything | 38 s | 57 s |
| the same for every day of the history | 95 s | 77 s | not made |
| page | 1.8 MB, with the history 8.7 MB | 6.9 MB, with the history 17.1 MB | not made |

Growing 2,171 files took 7.9 seconds on December 30 and takes 1.1 now, with the same nearness: the nearest file is a tied one for 57 of 100, and was for 56. Each file looks only at those near it, and what pushes from afar is taken together ([`grow.ts`](../../../../../../../packages/explorer/src/client/scene/arrange/grow.ts)).

In the page T3 Code runs at 60 pictures a second in the server's room (16.7 ms, 310 draw calls) on the owner's machine.

## How it is made

- **The ground is laid out in spots,** 42 units wide. A building takes up whole ones: two by two for up to 40 files, and one more along each side for every fourfold of files. A folder being scanned lights up its spots one after another.
- **One calendar for the whole board.** Every building plays its own changes, at the time they were made, all at one pulse. Outside, a wall lets through little above 240 vibrations a second and a window about 620. Measured on the same passage of T3 Code: outside 8 dB softer and nothing over 1,000 vibrations a second, inside a quarter of the sound.
- **Three lengths:** three minutes, ten, or every change by itself, which is 70 minutes for us and three hours for T3 Code.
- **On the floor beside each building:** a red disc for files that are named and not there, an amber triangle for calls nothing here answers and for files read only in part, a grey ring for files of a kind we do not read. A press says which.
- **What is known only of today is shown only today:** packages below, marks on the floor.
- **Stories are the board's own.** [Boards tell stories already](../../../../../../../docs/architecture/boards.md#stories), and a step may say when it happened. Where that is a date and the scan has a history, the scene goes to that day.

## How many notes at once

The owner, after the first pages: "it is probably exceeding polyphony limitations, so I am often getting no sound or underruns", and "Let's find out what our polyphony limit is and let it guide us to the maximum change throughput."

| Chrome, every note a thing of its own | |
| --- | ---: |
| notes at once before the sound breaks, one building | about 250 to 300 |
| the same through 14 buildings | about 200 |
| our history asks for at most, in 3 minutes | 895 |
| T3 Code's asks for at most, in 3 minutes | 2,985 |

Our worst moment was September 28, as the owner heard. Half of what the browser did was keeping the notes apart, and all of them are known beforehand. So a worker adds up the notes of each building, five seconds ahead of the ear, and the browser plays one strip for each building, through walls that go on following whoever listens.

| after | |
| --- | ---: |
| what the browser's sound thread is busy, whatever is played | 13.7 % |
| notes at once that one worker can mix in time, on the owner's machine | 3,500 to 6,000 |
| strips late, T3 Code in 3 minutes and ours in 10 | 0 |
| breaks in the sound, both | 0 |
| loudest peak, where 1 is the end of the scale | below 0.9, before 1.13 |

When more than half of what the worker can do is asked for, the softest notes are let go. In both histories that happened to none.

## Sentences

The owner, on the short versions: the "musical anticipation in the temporally-condensed versions is the same, leading to interesting but rather predictable semi-rapid beats, rather than a few noticeable bars followed by a bit of cadence". Squeezed into three minutes, 1,979 changes were 11 a second at an even pace.

Now the calendar is cut into phrases where it falls apart by itself. Four things pull, and the cheapest cut of the whole is found: a phrase likes to end at a pause, to be about five bars long, to have its largest change about two thirds of the way in, and not to be much heavier than its neighbours. Within a phrase the strongest changes stand on the beats, several small ones become one figure, a change of 40 files or more has a silence before it, and the end slows down as a runner does who stops (Friberg and Sundberg, "Does music performance allude to locomotion?", 1999), lands on the notes that are most at rest and leaves a breath. An ear also gets used to what it hears again and again, so a note that was struck a moment ago comes softer.

On the desk of a page of its own: Bars, Goes toward its largest change, Comes to rest, Notes at a time.

## Down to 2D and up again

The owner: "make sure that we are using 2D local map as the closest zoom-in point for these walkthroughs", and for a link that does not go down to functions, "making such things optional". A step of a story that names a file now ends in its 2D map and the next one leaves it the way it came. The **2D** button, or `above` in the address, keeps the whole telling above it.

## In the Explorer

- Placed in the page itself for 2,201 files: 3.2 s, from the moment the pointer is over the button.
- With `pack --scene`, all 180 days and 1,979 changes: 88 s to prepare on 20 processors, 8.1 MB, 4.0 MB on the way to a browser that asks for it.
- The page's script grew by 0.32 MB to 3.0 MB. The code that places a board travels packed, so that a read-only copy of a map stays under half the size of a full one.

## Not settled

- A black box stands from the first day on, though nobody knows since when it is there.
- A building that ends up too large for its place is put down all the same. The neighbours do not make room.
- What a planted folder uses of the rest of the board is not found yet.
- The numbers above say nothing about how it sounds. That is for the owner's ear.
