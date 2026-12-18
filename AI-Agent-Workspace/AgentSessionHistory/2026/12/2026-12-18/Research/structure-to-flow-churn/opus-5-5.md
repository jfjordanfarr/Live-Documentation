# Multi-model design churn — Claude Opus 5.5 (2026-12-18)

- **Date:** 2026-12-18
- **Model:** `claude-opus-5-5` (`--model claude-opus-5-5 --effort xhigh`, strictly read-only, `3m54s`, exit `0`, `0 B` stderr; token count not reported by CLI)
- **Base commit:** `7add76ffb` (`day/2026-12-18`)
- **Prompt:** [prompt.md](prompt.md)
- **Status:** **`[AGENT-ONLY]` unbuilt design proposal** — independent candidate architecture; not verified in a browser and not owner-accepted.
- **Related:** [README.md](README.md) · [2026-12-18.1.record.md](../../2026-12-18.1.record.md#turn-10-2026-12-18t154843z)
- **Archived from:** `/tmp/ld-turn10/opus-5-5.md` (`12,152 B`, `156` newlines, trailing newline present; `0` Markdown links, max inner backtick run `1`; preserved unfenced and byte-for-byte verbatim below `---`).

---

**Recommendation:** Retire `Structure | Flow` as a switch and keep both arrangements. Pinning should light things and draw wires, but never rearrange the map. Left-to-right order becomes what a pinned set does when you press **Isolate**. Grouping by connections survives only in 3D, as one explicit button.

I read the specs, the two 2026-12-16 studies and the code cited below, and I ran nothing. Code paths are under `packages/explorer/src/client/`.

## 1. Diagnosis

**Dissolving the switch is right. Deleting the coupling arrangement is wrong.**

A pin on the World Map draws wires and moves nothing. In 2D Structure it does the reverse:

- **It moves the board.** Pinning pulls every one-hop neighbour in as a card (`views/localView/branches.ts:901-907`), and the folders repack around them.
- **It draws no file wires at rest.** They need a hover or an active card (`views/localView/connections.ts:1278-1285`).
- **It can change the layout.** Pinning a file with no folder open returns `"flow"` (`views/localView/controller.ts:1242-1254`).

That inversion explains much of why Structure doesn't grow into Flow today.

**What vanishes if coupling goes.** Suppose someone asks, "Could this 40-file folder be split?" One-hop pins answer about one file at a time, so they would need 40 pins and a good memory. 3D Flow answers in one look, with three separate clouds. The estate sample shows it small: Gateway's five files touch three communities. The owner also refused to lose this view on 2026-02-24, calling it "by far the most useful view that we offer" for its "emergent (non-directory-bound) shape".

**Two limits on the numbers in the brief:**

- **34/61** covers only the largest connected group (1,101 of 1,995 files), cut into eight communities. It shows that one set of positions cannot serve both questions. It does not show that people need a permanent mode switch.
- **19–26%** was measured on loose 3D files without folder shells. Nobody has measured the 2D gap.

## 2. The design: pins light, Isolate moves

Only explicit acts change positions: opening or closing a folder, pressing Isolate, or pressing 3D's group button.

### One rule for attention

**State D is mostly missing today:**

- **World Map:** a pin outranks hover (`views/worldMap/controller.ts:3829`), and closing the panel clears every pin (`:4364`, `:5858`). Pinning a region also dims the neighbours its lit wires lead to (`:3948-3956`).
- **3D Flow:** the latest pin always leads, so earlier pins never return to full brightness (`views/forceGraphView.ts:6547-6611`).
- **2D Structure:** clicking empty ground drops the wires.

The first job is one pure function shared by all three maps. It takes the hover, active pin, pins and what is drawn. It returns what is lit, trailing or dim, plus the wires.

**Every wire ends on the finest thing currently drawn:** the symbol row, else the file, else the closed folder around it, else a folder tile at the board's edge.

| Thing | Hover | Pin | One hop means |
| --- | --- | --- | --- |
| File | Lights it and its partners | Wires stay | Every reference touching the file |
| Symbol | Dims the card's other rows too | That row's wires stay | Only references naming that row |
| Closed folder | Wires to its wall | Those wires stay | References crossing the wall |
| Open folder | Same, contents undimmed | Same | Same; inner wires are counted, not drawn |
| Path | Lights one step | The current step is the active pin | Closing the panel lights the whole path |
| World Map door | As on the World Map | Arrives as a pinned symbol, panel open | That symbol's references |

- **One departure from the owner's floor-group rule.** Pinning a folder does not pin everything inside it. Floor groups hold a handful of systems, but a folder can hold hundreds of files.
- **Folder presses.** A press still opens a folder; its pin button pins it.
- **`Esc`.** The first press closes the panel (C to D), and the second clears the pins (D to A).
- **Hover.** It takes over only after the existing 350 ms rest, or crossing the map will flicker.
- **Second click unpins.** This worked at the owner's job, but unpinning on click tripped 5 of 6 blind testers in 3D. Adopt it only where the first click visibly opens a panel, and ignore fast double-clicks.

### Where things stand

**Cards keep their folder positions.** There is one exception: a pinned card may grow to show its rows, pushing down only the cards below it in its column.

**Precision grows with pins.** One pin draws wires from its rows to partner *cards*. Pin the partner too and that wire becomes row to row. This is how Flow emerges gradually, without anything jumping.

**Wires keep their sides.** Structure wires currently leave from whichever edge faces the partner (`connections.ts:1318-1321`), so side says nothing about role. Offers and Uses should keep their own sides. Some wires get longer, but their ends will not swap sides on entering Isolate.

**A cross-package pair.** `A` in `packages/engine/src/a/` is pinned, and `B` sits inside closed `packages/explorer/src/`:

1. The folder stays closed. The wire ends at its wall, and `B`'s small cell lights inside. The conduits and joined-cell marks for this already exist.
2. If `B` is the only match, the folder's label adds its name. Otherwise it shows the count.
3. Pressing the *lit* folder opens straight down to `B`, not one level at a time.
4. If that folder is not on the board, its tile appears along the outer edge, never inside the pack.

I rejected popping folders open because one pin could open six. I rejected ghost cards because one file would stand in two places.

### Three different versions of "show everything"

| Control | What moves | Cost |
| --- | --- | --- |
| **Show connections** | Nothing | Routing and drawing only |
| **Isolate** | Unrelated things leave; the rest form columns | Layout, in the existing worker |
| **Group by connections** (3D only) | Everything | Physics, with the existing building sweep |

- **Show connections** needs a budget. Each Structure wire currently rebuilds an obstacle list from every card on the main thread (`connections.ts:1429-1444`). Past the budget, gather wires by folder pair and route them in the worker.
- **Isolate** should be computed in the worker after each pin, so a press usually costs only the animation. The spinner sits on the Isolate button, the first arrangement appears at once, and refinement follows.
- **Isolating the whole scan** should put *closed folders* in provider-to-consumer order, not 2,100 cards. `branches.ts:1056-1113` already ranks closed folders. Unconnected symbols stay hidden.

### What happens to Flow

- **2D Flow over open folders: retire it as a mode.** Pin the folder and press Isolate for the same question. On 2026-11-22 the owner objected to layouts that "massively reshuffle" unasked, and said a click that does the big shuffle is "likely more okay".
- **2D columns: keep them as the Isolate board.** Once unrelated files are gone, folder shape has less to protect and reading order matters more.
- **3D communities: keep them behind one button.**

### Arriving from the World Map

A door currently forces Flow in both perspectives (`index.ts:2142-2143`). Instead, land on the folder map with that symbol pinned and its panel open. Following a *wire* or a path should land on Isolate, because it has two ends and an order.

### Alternatives I rejected

1. **Cards drift toward reading order as pins accumulate.** This is closest to the owner's wording. But the median file moves about a fifth to a quarter of the picture between arrangements, so halfway positions mean neither folder nor flow. Every pin would also disturb the reader's memory of the map.
2. **One centred card, users on one side and uses on the other, recentring each hop.** It is legible and cheap. It loses the accumulated picture that pins exist to build, and it resembles the outliners the 2026-12-16 review ruled out.

**What pays:** "A person can see it" pays twice, in longer wires and in some neighbours appearing first as a lit folder.

## 3. Crossing between 3D and 2D

### The invariant

**In every frame, each folder's outline encloses exactly the files it encloses at rest.** The held item stays where it is on screen, and pins, lit wires and dimming carry across unchanged. I would not promise that distances or positions survive, because they do not.

Today's crossing breaks this where it should be easiest:

- In Structure, the 2D folder outlines fade out by 22% of the transition (`views/perspectiveGeometry.ts:115-118`), but files only start moving at 52% (`:106-111`). The walls vanish, then the contents travel.
- The moving-outline code runs only for 3D Flow's clouds (`views/perspectiveTransition.ts:310`), the harder case where membership changes.

Structure to Structure has the *same* files inside the same walls at both ends. Feed those folders into the same outline code, and the 3D skin can flatten into the 2D box without ever opening. That is the natural-like form to aim for: a skin that changes shape while keeping its contents.

When 3D is grouped by connections, keep today's effect of clouds pulling apart into folders. It shows the 34/61 disagreement honestly.

### Two intents, two acts

- **Flattening a folder** changes how you look. Everything stays, and dimmed things stay dimmed.
- **Isolating a set** changes what is on the table. Dimmed things finish fading out, and the rest close up into columns. Folder outlines may stretch or split here, so the invariant does not apply.

They can share animation machinery, but not one gesture. Otherwise someone who flattened a folder to read it would find its siblings gone. Pressing Isolate in 3D plays both in order, flatten then gather, and Back reverses them.

## 4. How this breaks, and how to find out

1. **Scattered pins become spaghetti.** Eight pins across eight folders, with the panel closed, light everything at once. Gathering by folder pair helps, but rows will be unreadable at that zoom. If people always press Isolate by the second pin, the folder map is only a file picker and my default is wrong.
2. **Hubs and closed folders hide the answer.** Hovering `palette.ts` could light 180 callers. Past the existing limit of 48, light the cards and draw one counted wire per folder. On a mostly closed map, a newcomer may still see only "a line to a box".
3. **Better continuity makes folders look more real than they are.** A non-software colleague may read a folder wall as a machine or service boundary. Doors and light should stay on the outer walls only, with wires passing through folder walls unmarked. I am least sure this is enough.

**Weak laptops:** each Structure wire refresh on hover re-measures every card (`connections.ts:1518-1531`). Cache those bounds before testing large folders.

**Keyboard and command line:** focus should act as hover, and `Enter` should pin. The command line needs an answer for "these pins and what joins them", which the 2026-12-16 plan lists as missing.

### Smallest honest experiment

Put one Tuning choice in the real Explorer with three changes:

1. Structure pins stop pulling in neighbours.
2. Pinned wires stay drawn, with state D working.
3. An Isolate button opens the existing pins-only column layout.

Leave the 3D outline work out, since it is a separate question.

Compare it with today's build on this repository and the estate sample, mouse only and without search:

- **Estate:** start at Portal's `PaymentsController.cs` and find what finally handles the payment.
- **This repository:** pin `palette.ts`, `perspectiveTransition.ts` and `forceGraphMembranes.ts`. Close the panel, hide the labels, and point to the first pin.
- **Boundary check:** ask, "Which of these could run on a different machine?"

**The idea is wrong if any of these happen:**

- Most people press Isolate by the second pin.
- Finding the first pin again is no better than today.
- A pin moves any card outside its own column.
- More people mistake folders for machines than in today's build.

Count clicks and misses, not stated preferences. Then let the owner judge the film in both directions.
