# What remains when the side panels go?

[December 12, Turn 30](../../2026-12-12.1.record.md#turn-30) · An experiment on `ddf7a32ae`. Open `dist/Panels/Start.html` from disk. The Explorer defaults are unchanged.

## A direction to try

Give the map the width of the window. Keep the things that locate a person in one place, where they stay still as the map moves. Put facts about a particular thing on that thing. When someone wants the whole document, open it at the place they were looking at. Keep the map and document independently usable when the question needs both.

In the payment example the question is why two very similar rows have only one wire. A person should be able to point to **Staging**, see the two hostnames together, follow **Production** to the service file, then go Back to the comparison. All of this should work before the person has learned the word *inspector*. Sharing the comparison should teach the next person the same thing.

I would start with the left column. The decision to release that area of the screen can be tried independently of the decision to remove explicit choices of map. Keep World Map, Local Map and the 2D and 3D controls while changes of scale can still surprise people. The eventual two destinations are **Knowledge Center** and **Map**. A blank copy could offer one example going in from an estate and one coming out from a symbol. Someone with a real file or a shared view should go straight to it.

| What someone needs | Home to try | What must survive |
| --- | --- | --- |
| Where am I? | Search at the top, with the folder path leading to the subject. Keep the route beneath it. | Back, Forward and up a folder are different actions. The beginning of a route and the current step can be different files. |
| Which files am I seeing? | The file types are switches. The key explains the picture that's left. | Visible exclusions across perspectives, exceptions for deliberate pins and paths, no surprise re-enabling. A scan-wide count and the files in this picture are different quantities. |
| Which copy is this? | The scan menu holds provenance, inventory, views and the available scan actions. | Read-only status and local trust need to be recognizable even with the menu shut. A tap must never silently start or replace a scan. |
| How do I change the picture? | Keep relevant actions in the bottom dock. Open Tuning temporarily. | Live preview, keyboard access, layout export, changed settings, Reset and Undo. Avoid a sheet that covers what someone is adjusting. |
| What does this row mean? | Short facts, copying, Pin, Centre and reading from the file itself. In this trial an address comparison opens below the rows. | No moving rows past one another. Reading, navigating and retaining a connection stay separate. Keep invitations to read long text at the exact symbol. |
| What else uses this? | Keep the evidence and clickable neighbours available even when offscreen or behind another object. | Long Markdown, jump links, lines, directories, downloads, history and a route that can advance with inspection open. The 3D map has no file card to attach this to. |
| What if the Explorer itself stops? | Report a refusal in the map. Give unexpected faults a keyboard-reachable alert with details even if the map cannot start. | Today [the fault path](../../../../../../../packages/explorer/src/client/errors.ts#L68) depends directly on the right drawer and the status line. |

Next I would try a small inspection surface that stays available while moving, using the World Map's clickable neighbours as a precedent. A strong test is to find an obscured file in 3D, inspect its callers, advance along a path, open a full description, and get back to the same row and bearing. A second test is to follow a deliberate map change in both directions with a keyboard and a narrow window. Keep the drawer until those work. A reliable alternative for viewing long documents beside the map is still open.

## What the owner said and what happened next

The project historian followed both threads. These are selected original prompts and checks against the pictures and the present code.

- [December 6, 2025](../../../../../2025/12/2025-12-06/2025-12-06.2.md#L1465) grouped scattered options in a largely empty left sidebar and already considered a dock. [Search was the exception](../../../../../2025/12/2025-12-06/2025-12-06.2.md#L1560), always at the top and central. Scattering configuration again would recreate the original problem.
- [February 24](../../../../02/2026-02-24/2026-02-24.1.md#L2004) proposed moving detail content onto cards, with navigation for the active file and documentation downloads preserved. [September 29](../../../../09/2026-09-29/2026-09-29.2.md#L1382) suggested a breadcrumb rooted at World Map and explicitly asked for Back and Forward. Knowledge Sources still mattered.
- [November 2](../../../../11/2026-11-02/2026-11-02.1.record.md#L248) asked for authored words and actions at the file. [November 3](../../../../11/2026-11-03/2026-11-03.1.record.md#L752) called out the missed intention. [November 5](../../../../11/2026-11-05/2026-11-05.1.record.md#L36) explains the expectation of fixed space and a way to read overflow. [November 18](../../../../11/2026-11-18/2026-11-18.1.record.md#L4352) allows rare use of the Detail Panel if necessary, questions the left sidebar too and suggests a gamepad as a test of simplicity.
- [November 19](../../../../11/2026-11-19/Screenshots/owner-packet/2d/README.md#L121) tested the existing Bare option. Both agents went straight to the parent folder. One turned on tests in two presses but could not see the result through the key. The other spent all 25 actions without finding it and accidentally pinned four items.
- **Correction, December 12.** On November 21 the owner [asked which surface people had opened](../../../../11/2026-11-21/2026-11-21.1.record.md#L2164). The [answer](../../../../11/2026-11-21/2026-11-21.1.record.md#L2293) attributed all twelve to the side panel. The [recorded actions](../../../../11/2026-11-21/Probes/blind-playtests/README.md#L475) and captures instead show ten in the [centred reader](../../../../11/2026-11-21/Probes/blind-playtests/estate-uses-haiku-default-arrival-neighbours/shots/004-scroll.png) and two in the [drawer](../../../../11/2026-11-21/Probes/blind-playtests/estate-uses-sonnet-medium-arrival-then-neighbours/shots/006-scroll.png). What all used was the list of dependents. Keep that capability.
- [November 27](../../../../11/2026-11-27/2026-11-27.1.record.md#L795) cautions against undoing file exclusions just because a person clicks a marked node. [December 1](../../../2026-12-01/2026-12-01.1.record.md#L216) specifically liked the docked lower-left inspector in our World Map. A useful panel has a place in this design.
- [December 6](../../../2026-12-06/2026-12-06.1.record.md#L108) sets the condition for losing the map buttons. A person should be able to predict when a change of scale will happen and avoid doing it by mistake. Keep all capabilities. [December 10](../../../2026-12-10/2026-12-10.1.record.md#L267) favours controls useful across maps. [Later that day](../../../2026-12-10/2026-12-10.1.record.md#L606) the owner chose fixed slots and reading at the symbol after inline resizing had proved unsatisfactory. [Today's existing path test](../../../../../../../tests/e2e/follow-reference-3d.spec.ts#L207) shows why a modal alone cannot replace the drawer.

## The left side

[Sidebar at 1280](sidebar-1280-opening.jpg) · [The same file with its folder and switches above it](trial-1280-opening.jpg) · [Bare key at 834](bare-834-key.jpg) · [Tests included at 834](trial-834-tests.jpg) · [Phone search](trial-390-destination.jpg)

The [trial](left.patch) reuses the current controls and listeners. It puts Back, Forward, the way out to a folder, search and Share above the map. Wide screens carry the ancestor folders. Narrow ones have an up arrow and, where it fits, the parent name. The dock opens the key and tuning. The five file types remain available during a change. At phone width the flask stands for Tests. Its meaning on sight is unproven. The upper-left folder menu also needs a better indication of what it contains. The read-only badge is inside it.

The first build struck through all five labels. A CSS selector for unchecked items also matched a hidden sibling. The first phone results list for the destination ended at x480 in a 390 px window. The revised fields use the same space below them. Both lists fit at all four widths. The separate [workbench check](work-390-menu.jpg) opened Save Copy, used keyboard selection, simulated a cancelled directory picker, reached the real fallback directory input and returned to welcome with New Scan. No user files were picked or saved.

[Measured after the opening](frame.json) on the same 1,995-file scan, Tests excluded. For each width compare Sidebar, Bare, then the trial. Header heights exclude the path report. The count is of whole card rectangles above the dock, within the map. A small rectangle can still have unreadable text.

| Window | Header height, px | Width of errors.ts, px | Whole cards out of six |
| --- | --- | --- | --- |
| 1280 × 800 | 50 / 94 / 46 | 128 / 161 / 161 | 6 / 6 / 6 |
| 834 × 800 | 95 / 139 / 46 | 103 / 105 / 112 | 4 / 6 / 5 |
| 390 × 844 | 139 / 139 / 83 | 101 / 101 / 111 | 1 / 1 / 1 |
| 320 × 844 | 139 / 139 / 83 | 80 / 96 / 96 | 1 / 1 / 1 |

The column costs 261 px on desktop. Even with that width back, the small filename on the fitted card reaches only about 8.6 px on this example, the separate pin label remaining readable. At 834 the trial actually clips one more card than Bare. In the four reveals, Tests and Share each held one position to the nearest pixel across 579 animation samples. The pinned card's centre travelled up to 19 px from its start. This says nothing about motion elsewhere in the graph.

### An answer from a fresh reader

We asked which failures use the detail panel and which tests directly refer to the handler. The reader had only a mouse and [the pictures it produced](visit.cjs), without search. [The first click](reader.jsonl) turned on Tests. The reader went through Dependents, opened each test and sent back [the view pinned to ExplorerRefusal](reply.jpg). The visit took 12 clicks, two scrolls, one hover and two looks after opening. A different task, reader and build from November cannot establish a comparison of people.

Both [the history test](../../../../../../../packages/explorer/src/client/history/sources.test.ts#L126) and [the stored scan test](../../../../../../../packages/explorer/src/client/stored-scan.test.ts#L332) import `ExplorerRefusal`. Those failures appear in the map. The [browser test for the drawer](../../../../../../../tests/e2e/shell-accessibility.spec.ts#L65) dispatches a fault without importing the handler at all. The map tells us what depends directly on the code. We had to check the sources separately to learn which test would protect the experience.

## The right side

Open step 7 of 12 in four ways. Each asks for the same Hub file and Staging row. All four read the same saved scan. Click the line number in the card comparison to open the complete reader. Use Back, then follow the Production address to step 8 and press Next.

| At 1280 × 800 | What I can see | What I lose |
| --- | --- | --- |
| [Both side panels](1280-3-reader.jpg) | Staging, dependencies and actions | Both neighbouring cards are cut off. |
| [Just the drawer](1280-7-reader.jpg) | Web.config and the incoming wire | The listener is behind the drawer. The two hostnames take scrolling to compare. |
| [On the file](1280-4-card.jpg) | All three files, both addresses and the wire from Production to the matching listener | Long names repeat. The card is taller. Pin, Centre and the full reference list require different targets. |
| [Full reader](1280-5-reader.jpg) | Both hostnames in large text, line numbers, related links and Markdown download | The map is dimmed. One must close the reader to take the next step. |

[Hub/App.config](../../../../../../../tests/integration/programs/csharp/estate/Hub/App.config#L12) names two clients on port 8732. Only Production names the host in [the service configuration](../../../../../../../tests/integration/programs/csharp/estate/PaymentService/App.config). The card uses the same evidence as the reader. Only the matching address is a link. Nothing here identifies a running service.

[The trial](right.patch) works for named configuration references on a current 2D path. It keeps the fixed symbol slots, appending a comparison below them while selected. In the first draft opening addresses between the rows displaced Staging by 37 px on desktop and 56 px at phone width. In [the measured version](read.json), the vertical offsets of Production and Staging relative to their file title varied by less than 0.001 px across 237 animation samples on four screens. The camera still moves. At 1280 the heading travels 92 px left and 62 px up. At 390 it moves 95 px up.

- [Step 8](1280-4-listener.jpg) keeps the comparison. Stepping beyond the pair returns to the [ordinary map](390-4-after.jpg). The first trial opened the full reader unexpectedly on step 9. An [already open drawer](drawer.txt) still follows the route. Keyboard Enter on line 15 opens the full text. Back restores that line button and the original row position.
- The [390 px](390-4-card.jpg) and [320 px](320-4-card.jpg) windows have room for the hostnames on one card. The side tabs lose their names. At 320 the extra connections control is still in the bottom fade. Reading an adjacent card at step 8 keeps step 8 in Share. A narrow recipient may need Previous. The brief starts the comparison at step 7.
- In [3D on the phone](390-graph.jpg), the step and Hub name survive. The address comparison disappears and I lose the receiving filename. Both addresses [return in 2D](390-return.jpg). The [round trip](scale.json) makes the boundary of the idea visible. A person should not have to leave a useful perspective to consult a fact.
- The next example I would use is the [two parameters and return type on one wire](../local-context/README.md#L42). A general replacement should work when the same two endpoints have several relationships and the user needs to see exactly which one was chosen. Do not build a separate reader per kind of evidence.

## Reproduction

Use the December 12 [Branches brief](../path-choices/README.md) as input. The [builder](build.cjs) extracts the exact Explorer sources in scratch, applies the two studies separately, and copies the original and changed read-only pages with local links. No server or new scan needed if `dist/Branches` is already present. A workbench is built separately for the scan commands and kept out of the share.

```bash
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/panels
out=AI-Agent-Workspace/tmp/panel-review
export TSX_TSCONFIG_PATH=./tsconfig.base.json
node --import tsx "$study/build.cjs" dist/Panels "$out"
node scripts/browser-lane.mjs --label brief --max-seconds 240 -- node --import tsx "$study/open.cjs" dist/Panels "$out/open"
node scripts/browser-lane.mjs --label navigation --max-seconds 240 -- node --import tsx "$study/review.cjs" dist/Panels "$out/frames"
node scripts/browser-lane.mjs --label read --max-seconds 240 -- node --import tsx "$study/read.cjs" dist/Panels "$out/read" 320x800 1280x800 390x844 1440x900
node scripts/browser-lane.mjs --label drawer --max-seconds 90 -- node --import tsx "$study/drawer.cjs" dist/Panels
node scripts/browser-lane.mjs --label scale --max-seconds 90 -- node --import tsx "$study/scale.cjs" dist/Panels "$out/scale"
node scripts/browser-lane.mjs --label workbench --max-seconds 90 -- node --import tsx "$study/work-check.cjs" "$out" "$out/work"
```

[Openings](opens.txt) cover the eight links at 1280 and 390, with three extra cases at 320. [Card replays](read.cjs) include recipients opening a real Share code without layout settings. [Frame measurements](review.cjs) include the 834 px tablet. Frame measurements preceded the last adjustments to the address comparison on the separate Payments path. The browser runs were offline in Chromium. These experiments have no effect on shipped defaults and did not run the full product gate.
