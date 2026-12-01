# Files with no line in the 3D Local Map at zero hops

This is a record of 2026-12-01, filed with the dev day of 2026-11-30. It is historical, not a current document.

**What was asked.** The owner, on 2026-12-01, with `owner-0140.png` and the link in `owner-link.txt`: "I notice I can create orphans as I work my way around the place in 3D... things like `motion-sheet.ts` and `fixture.ts` (as well as unlabeled `visualize-rosetta.ts`, `board.ts`, `lint.ts`, `run-all.ts`)". An investigator built nothing and changed no product code. It found why, measured how often, and counted the forms a mend could take.

**How it was measured.** All of it was done at `5851e80b2`, on this repository's bundle built in the investigator's worktree (`npm run build`, `npm run live-docs:visualize`): 1,444 files, one more than the owner's 1,443, and 902 of them allowed by the owner's switches, as on their page.
- `picture.ts` builds the picture the way `render()` in `forceGraphView.ts` builds it (lines 1628 to 1913), from the page's own pure modules: the scope, the horizon, the shells and lone files, the zero-hop wires and the rule of rest.
- `probe.ts` runs every count below. Its output is in `probe-output.txt` and `probe-output.json`.
- `search-pops.ts` finds the pops the owner's page held (`search-pops-output.txt`).
- `browser.ts` opens the owner's link in the page itself, through the lane on port 8931, and reads the status line and the spheres and wires the page actually drew (`browser-output.json`, `six-marked.png`).

At all four steps the page's line-less spheres and the probe's are the same list.

## What the owner's page held: the link plus three pops

Opened fresh, the owner's link draws **3 files, 5 bubbles and 13 wires, and no sphere without a line**. Their status line read 43 files. The difference is three pops, and pops are kept in the view's memory (`popped`, `pinnedPopped`, `forceGraphView.ts` lines 375 and 384), not in the link.
- `search-pops.ts` tried 79 sets of up to three pops. Two of them give 43 files. Only one also gives the shells their picture names (`engine/src · 18`, `generator/src · 6`, `explorer/src · 24`):
  - the opened directory's bubble `history` pressed open;
  - the shell `scripts/live-docs` pressed open;
  - the shell `scripts/live-docs/inspect` pressed open.
- The chips that a pop leaves behind (`forceGraphView.ts` lines 1068 to 1109) are in their picture: "history", "live-docs" and "inspect".

In the page:

| Step | Status line | File spheres | Wires | Without a line |
| --- | --- | --- | --- | --- |
| The link, opened fresh | 3 of 902 files shown | 3 | 13 | 0 |
| + press on `history` | 21 of 902 | 21 | 43 | 1 |
| + press on `live-docs` | 41 of 902 | 41 | 46 | 18 (all six named) |
| + press on `inspect` | 43 of 902 | 43 | 40 | 19 (all six named) |
| The link, opened fresh again | 3 of 902 | 3 | 13 | 0 |

After the presses the address still names the three pins and the one directory, and no pop. So the set of line-less spheres is a pure function of the state *including the pops*. It is not a function of what the link carries.

## The six, and the 19

`six-marked.png` marks the six in the investigator's own page. Its camera is not the owner's: it was drawn back for the picture.

| File | What it is in the picture | The chain that brought it (each arrow one reference) | What hides its wires |
| --- | --- | --- | --- |
| `scripts/live-docs/board.ts` | released by the pop of `scripts/live-docs`, hop 1, not dimmed, no name at rest | `generate.ts` (pinned) → `cli.ts` → `board.ts` | the zero-hop cut |
| `scripts/live-docs/lint.ts` | released, as above | `generate.ts` → `cli.ts` → `lint.ts` | the zero-hop cut |
| `scripts/live-docs/run-all.ts` | released, as above | `generate.ts` → `cli.ts` → `run-all.ts` | the zero-hop cut |
| `scripts/live-docs/visualize-rosetta.ts` | released, as above | `generate.ts` → `cli.ts` → `visualize-rosetta.ts` | the zero-hop cut |
| `scripts/motion-sheet/motion-sheet.ts` | a lone file (the only one of `scripts/motion-sheet` held), hop 1, dimmed, named at rest | `generate.ts` → `cli.ts` → `motion-sheet.ts` | the zero-hop cut |
| `scripts/oracle/fixture.ts` | a lone file of `scripts/oracle`, as above | `generate.ts` → `cli.ts` → `visualize-rosetta.ts` → `sample-build.ts` → `fixture.ts` | the zero-hop cut |

`cli.ts` is itself released by the same pop. It has a wire, to `generate.ts`, which stands at hop 0. Every other end these six have is either:
- a file released at hop 1 (`cli.ts`, `sample-build.ts`);
- a cell of a shell one step away (`engine/src`, for example);
- a file not drawn;
- a test, which is switched off.

`probe-output.txt` lists each neighbour with its standing.

The other 13 are of two kinds:
- **The same as the six.** `absoluteLinks.ts`, `build-scanner.ts`, `find-orphans.ts`, `leave-out.ts`, `sample-build.ts`, `visualize-history-sample.ts`, `visualize-sample.ts` and `visualize-static.ts` (released), and `contact-sheet.ts` and `real-repositories.ts` (lone): ten more, all hidden by the zero-hop cut.
- **Hidden by the rule of rest.** `history/derive.ts`, a file of the opened directory standing at hop 0, and the released `scripts/live-docs/history.ts` and `scripts/live-docs/inspect/history.ts`: three. Their wires go only to the opened directory's files. Those files stand at hop 0 after the pop but are not "asked about" in the rule's sense (below).

## Why each is drawn, and why no line is

1. **The pop brings files two to four steps out.** The rule is `nextStepFiles` (`forceGraphShells.ts` lines 231 to 248, a trial of 2026-11-18, Turn 10): a pop's released files *stand*, and their own neighbours join the edge, "and so on over every directory popped".
   - Before the press, the shell `scripts/live-docs` held 6 files.
   - The press released 16. The files those 16 reach pulled in more of the same directory, which the pop releases as well, and 4 lone files of other directories (`partitionBy`, lines 112 to 149; the lone ones at line 142).
   - Each comes in at hop 1 (`forceGraphView.ts` line 1810).
2. **The zero-hop cut drops every wire that has no end at hop 0.** The rule is `wiresFromAsked` (`forceGraphScope.ts` lines 186 to 189), applied at `forceGraphView.ts` line 1913 (a trial of 2026-11-27, Turn 3; made the default the same day, Turn 5). A wire between two files at hop 1, or between a hop-1 file and a shell at hop 1, is gone from the picture's data. So a hover cannot bring it back either.
3. **The rule of rest hides more.** The rule is `isReferenceVisible` (`forceGraphView.ts` lines 2210 to 2222; 2026-11-25, Turn 5, "Fix 1": hide peer-to-peer chords at rest). At rest, a reference wire is shown only when one of its ends is in `askedAbout` (the pins and an opened directory's bubble, lines 1695 and 1864) or is a shell. The files of an opened directory standing after its pop are at hop 0 but are not in `askedAbout`. Their wires are in the data and a hover shows them.

**Line 282 of `forceGraphShells.ts` is not the cause.** A pair of standing files is left out of the bundled wires there because the picture's own link list carries it (line 1909). That pair is removed later, by the zero-hop cut.

**Was it meant?** Nobody decided it. Each rule was decided for a case that is not this one:
- The zero-hop rule (2026-11-27) promises "what is one step away … a lone dimmed file, on one wire each".
- Its tests pop only the opened directory's own bubble: `forceGraphZeroHops.test.ts` "opens one level when popped", and `tests/e2e/force-graph-zero-hops.spec.ts` lines 162 to 181. That bubble's files stand at hop 0 and keep their wires.
- Turn 5 of 2026-11-27 invites "click a dimmed neighbour bubble" and records nothing about what its released files are wired to.
- Pops at the edge reaching further was built for one hop and more, where every wire between standing files is drawn.

**The root's guess, measured.**
- **Right:** the step that brought them is not drawn, so the reason they stand there is not on the screen.
- **Wrong:** four of the six are not lone files. They are files a pop released.
- **Wrong:** none of the six is one step from anything shown at hop 0. They are two to four references from the pin `generate.ts`, each brought by a released file that itself stands at hop 1.
- **Wrong:** pressing pins makes none of them. The pops do.

## Question 4: arriving by presses, and releasing

The probe follows the link's retention order from the archipelago (that start draws 120 spheres, 74 of them files with no connection at all).
- The directory, then each of the three pins: **0 line-less spheres** at every step.
- Then the pops: `history` gives 1 (`derive.ts`), `live-docs` gives 18, `inspect` gives 19.

The last picture equals the owner's page computed fresh, sphere for sphere. **Pins create none. Each pop of a shell one step away can create many.**

A pop is kept when the pins change; only Fold/Unpin others, or a press on its chip, takes it back (lines 2989 to 3004). So releasing a pin while the pops stand gives 20, 21 and 20 line-less spheres: the released pin becomes one more file at hop 1 with no wire. With no pins left there are 23. Pressing the chip `live-docs` to wrap it again goes back to 1.

## Question 5: how common

The page's rules are counted with no pop, then with each shell of the picture pressed open alone. The counts are line-less spheres; a shell that no drawn wire reaches is noted.

| State | No pop | Each shell popped alone |
| --- | --- | --- |
| `staticBuilder.ts` pinned, 0 hops | 0 | `engine/src` 0 (3 shells unwired); `explorer/src/shared` 0 (2 unwired); `scripts/live-docs` **19** (2 unwired) |
| `packages/engine/src/live-docs` retained, 0 hops | 0 | 0, 0, 0 for `engine/src`, `explorer/src`, `generator/src`; `scripts/live-docs` **11**; `scripts/oracle` **10** |
| Five files pinned (`archetype.ts`, `forceGraphView.ts`, `storedForm.ts`, `scripts/live-docs/inspect.ts`, `generator.ts`), 0 hops | 1 (`storedForm.ts`, which has no connection) | 1, 1, 2, **17**, **15** |
| The link, Show Tests on | 0 | 1, 0, **8**, **19**, **6** |
| The link at Hops 1 | **26**, all by the rule of rest | 26 to 35 |
| The owner's page at Hops 1 | **30**, all by the rule of rest | 30 to 41 |
| The owner's page, Show Tests on | **30** (19 by the cut, 11 by the rule of rest) | 29 to 44 |
| `packages/engine/src/live-docs` retained, Hops 1 | 1 (no connection) | — |
| `staticBuilder.ts` pinned, Hops 1 | 0 | 0 to 10 |

At **one hop** the zero-hop cut does not apply, and the rule of rest becomes the cause.
- With the link at Hops 1, 26 files stand with no line at rest:
  - the 18 files of the retained `history` directory, at hop 0;
  - 7 files at hop 1 none of whose wires touch a pin or a shell, for example `client/history/step-summary.ts` and `generator/src/history/regenerate.ts`;
  - 1 lone file.
- A hover shows their wires.
- A directory retained alone, with no pin, asks nothing in the rule's sense: `askedAbout` is then empty, so the rule does not apply. `packages/engine/src/live-docs` retained alone at Hops 1 draws all 776 of its wires.

## Question 6: what a reader can learn of such a sphere today

Read from the code and checked once in the page on `board.ts` and `fixture.ts`.
- **Its name at rest.** At zero hops a lone file is named at rest (`namedAtRest`, line 1817; 2026-11-27): this is why `fixture.ts` and `motion-sheet.ts` carry faint names in the owner's picture. A released file is not named at rest, and is named only when its sphere draws 12 px wide (`nameAt`): this is why the other four carry none.
- **Its dimming.** A lone file is dimmed as the frontier is (`atFrontier`, lines 539 to 542). A released file is never dimmed (2026-11-06: "what a pop releases is what was asked to be seen").
- **Hover.** The name's title reads, for example, `scripts/live-docs/board.ts · 2 public symbols · Pin this file`. For `fixture.ts` it adds "4 more connected, not shown", which counts only neighbours neither drawn nor held (`shellPicture`'s `beyond`, lines 290 to 297). Nothing names `cli.ts` or `sample-build.ts`, which brought them and stand in the same picture.
  - The hover lights the sphere's partners over the picture's wires (`updateAttention`, lines 2283 to 2318). It has none, so the hover isolates the sphere alone: in the page, 0 wires lit for each.
  - For the three hidden by the rule of rest, a hover shows their wires.
- **Press.** It pins the file (title "Pin this file"). Pinned, it stands at hop 0 with its wires.
- **The key.** "Beyond": "Dimmed: a hop beyond, or another group. Press one to see more." It fits the lone files' dimming and says nothing of why there is no line. Nothing in the key covers a released sphere. The ring "More connected" is not drawn with a wrapper on (`ringedSpheres`).

## The forms a mend could take

All counts are in the owner's page, against today's **43 file spheres, 40 wires at rest, 19 line-less**.

| Form | File spheres | Wires at rest | Line-less | Of the six |
| --- | --- | --- | --- | --- |
| Today | 43 | 40 | 19 | all six without a line |
| (a) one faint wire from each line-less sphere to what brought it (the last link of its chain) | 43 | 59 (+19; +16 if the three of the rule of rest are left to the hover) | 0 | each on a wire to `cli.ts` or `sample-build.ts` |
| (b) lone files not drawn at zero hops | 39 (−4) | 40 | 15 | `fixture.ts` and `motion-sheet.ts` gone; the four released stay without a line |
| (c) lone files gathered into a drawn shell of an ancestor directory | 43 | 40 | 19 | no lone file here has a drawn ancestor shell (`scripts/*` against `packages/*` shells) |
| (d1) a pop at zero hops counts as asked: wires with an end released by a pop are kept by the cut | 43 | 60 | 8 (the rule of rest then hides chords among released files) | `run-all.ts`, `visualize-rosetta.ts`, `fixture.ts` and `motion-sheet.ts` still without a line |
| (d1) and the rule of rest lifted | 43 | 126 | 0 | all wired, three times today's wires |
| (d2) at zero hops the edge is reckoned from what was asked about only: a pop releases what its shell held and brings nothing further | **27** (−16) | 40 | 3 (all by the rule of rest) | none of the six is drawn |
| (d2) and the opened directory's standing files count as asked for the rule of rest | 27 | 84 | **0** | none drawn |
| (e) the rule of rest alone mended, so that an opened directory's standing files count as asked | 43 | 84 | 16 | no change to the six |

What the record says for and against each, and what each would cost:

**(a) A faint wire to what brought it.**
- *For:* it keeps the 2026-11-27 promise of "one wire each", and "the map does not lie": a sphere with no line says it has no connection, which is false here.
- *Against:* the wires it adds are chords between neighbours. Turn 3 of 2026-11-27 left those out because they "answer no question asked", and the rule of rest of 2026-11-25 hides the same kind.
- *Cost:* small. A pure function beside `wiresFromAsked` that takes the chain `nextStepFiles` already walks, with a unit test and one browser case.

**(b) Lone files not drawn at zero hops, the sign of more carried by the shown sphere.**
- *For:* fewer stray dots.
- *Against:* the record. On 2026-11-16 (Turn 12: "Didn't we replace ringed nodes with membranes?") the owner rejected the ring. On 2026-11-18 (Turns 9 and 10) the lone file drawn as itself replaced the ring that stood for "more behind it", with the owner's agreement in Turn 10 ("might as well just draw that terminal leaf node"). It also leaves 12 of the 16 cut spheres line-less, four of the six among them.
- *Cost:* small, but it reopens a closed choice.

**(c) Gathered into an ancestor's shell.**
- Removes nothing here.
- A variant that gathers `scripts/{contact-sheet,motion-sheet,oracle,real-repositories}` into one bubble of four would draw one more bubble with no wire. Its wires go only to `cli.ts`, `sample-build.ts` and the `explorer/src` shell, all at hop 1. That is the "two shells that … float unwired" case direction already lists as known.

**(d1) A pop counts as a question.**
- *For:* the owner pressed it to see.
- *Against:* it is either incomplete (8 line-less) or the cobweb the rule of rest was made to remove (126 wires).

**(d2) At zero hops the edge is reckoned from what was asked about only.**
- *For:* it makes a neighbour shell's pop do at zero hops what the zero-hop rule says: "what is one step away … nothing else".
  - The pop of `live-docs` then releases the 6 files it held, each one step from something at hop 0: `cli.ts`, `history.ts`, `inspect.ts`, `inspect/emit.ts`, `inspect/history.ts` and `link.ts`. All six of the owner's files leave the picture.
  - A press on `cli.ts` pins it, and five of the six then stand again, wired, one step from it. `fixture.ts` does not, being three steps from `cli.ts`.
  - It also mends the unwired shells of the pop sweep. With `staticBuilder.ts` pinned, the three pops leave 3, 2 and 2 shells that no wire reaches; under (d2) they leave 0, 0 and 0.
- *Against:* it changes the horizon trial's behaviour (2026-11-18) at zero hops only. Two definitions of "the edge", one by hop count, are a second rule for one problem, unless it is said as "at zero hops nothing released stands for the reckoning". That is the same rule as for lone files ("a lone file … is not counted as standing", 2026-11-18, Turn 10).
- *Cost:* small in code (`nextStepFiles` given the pops only when the hops are one or more, or a flag). The unit and browser cases of the zero-hop trial are to be extended to a neighbour's pop.

**(d2) with the opened directory's standing files counted as asked.**
- This is the only form counted that leaves **no** sphere without a line and draws fewer spheres than today: 27 file spheres, 84 wires, 0 line-less.
- The second half is a mend to the rule of rest. That rule fails at one hop as well: 26 line-less with the link at Hops 1.

**A thing the code suggests that the brief did not.** The rule of rest and the zero-hop rule each define "asked about" for themselves:
- `askedAbout`: pins and the opened directory's bubble, but not its files once popped, and nothing at all for a directory retained alone.
- hop 0 in `scopeHops`: pins and the standing members.

The rule of rest's counterpart of the 2026-11-27 rule could read hop 0, as `wiresFromAsked` does. That is one definition instead of two. In the owner's page it is form (e), which removes the 3 of the 19 that the rule of rest hides; at Hops 1 it would address the 26 above (not counted at one hop).

## Not proven

- **Which pops the owner pressed** is inferred, not read: the link does not carry pops. Of the 79 sets of up to three pops tried, this is the one that gives their 43 files, their three shell labels and their three chips. A set of more pops is not excluded.
- **Whether `board.ts` and the others read as dim** in the owner's picture was judged from the code (they are not dimmed), not by eye on their screen.
- **The owner's bundle** had one file fewer (1,443). Their status line and their shell counts are matched here exactly.
