# Pointing at a dependency

A colleague saw Explorer use Generator and Generator use Engine. They missed that Explorer also uses Engine directly. [The handoff](../../what-visitors-do/README.md#the-handoff) preserved useful pictures, their answers and [the original clicks](../../what-visitors-do/README.md#what-the-pointer-can-reach).

We tested that same question at 1280 × 800 on this repository’s board, with the pieces where the author placed them. A wire between doors hangs in the air. A code dependency rests on the board. An author can also draw a connection, such as the `import` from a package to Explorer. The board lists this separately under **declared** and draws it with a still, broken stroke. A reference in code does not tell us what ran.

## Can I point at it?

The [original lines](../../what-visitors-do/pictures/aligned.jpg) all followed the same straight row. [The new drawing](selected.jpg) bends the longer line away from the two short ones. [A shallower curve](soft.jpg) keeps nearer to the row than [the chosen curve](fit.jpg). At the fitted camera angle the extra room helps me see the gap between the direct dependency and Generator’s ground point. Neither version changes the author’s coordinates.

We pinned Explorer and tried 99 points at equal intervals along each wire. Counts include the covered ends. “Browser” counts the browser’s first SVG target. “Rest” counts the wire the map resolved after actual mouse moves and a 350 ms rest. The original product used that first target. Now the map compares the distances of strokes under the pointer in screen pixels. All three points at 40% opened the intended wire and each URL reopened it on a clean board.

| Picker | Explorer → Engine | Explorer → Generator | Generator → Engine |
| --- | ---: | ---: | ---: |
| Original, browser | 0 | 0 | 0 |
| Original, browser after moving two pieces | 70 | 28 | 62 |
| Curves, browser | 51 | 79 | 83 |
| Curves, rest | 99 | 99 | 95 |

The SVG hit area is wider than a stroke. An open curve can also catch its invisible fill when it inherits `pointer-events: all`. Restricting hits to strokes solves that second problem. Picking the closest stroke within the overlapping hit areas solves most of the first. A near tie favours a wire lit by the selection and a press offers the other wires too. The four misses were on the faded Generator → Engine wire near a shared end.

We repeated the three presses at 40% after Fit, from directly above and at one, two and three quarter turns. Including the zoomed view, 17 of 18 presses picked the intended wire. At half a turn the direct connection lies behind a door ring at this spot. The door wins. The adjacent name in a piece’s panel visits its neighbour. The wire beside the name selects that connection independently of camera angle, also by keyboard. On the estate board, that lets someone choose either GET or POST even where the wires disappear behind Gateway.

## What should move?

[Leaving the camera alone](covered.jpg) keeps every landmark fixed but covers Engine and Generator, hiding 91, 83 and 99 points in the same order as the table. [Panning up](pan.jpg) restores the two ends at the cost of the top row. [Panning and scaling together](clear.jpg) keeps the other pieces while giving up 17% of their size in this example. The inspector stays in one corner. The camera leaves a clear selection alone and avoids fitting the entire board when someone has zoomed in for a closer look.

## Whose name matters?

The panel’s new rows made it taller. On a crowded piece, a door name could run over another name, behind the panel or off the edge. The first comparison here already has the new panel and curves. Look at [where the Hub address ends](hub-before.jpg) and at the names around [one selected door on Programs](door-before.jpg).

We visited every piece, ring and wire on the repository and estate boards at three sizes. Each sequence starts at Fit and keeps any camera corrections between selections. In the first version, selecting a ring also showed all its siblings’ names. On the phone that produced 300 extra names over 55 selections. Across the three sequences, 60 label appearances ran off the edge of the board. Simply withholding names without a clear spot lost 11 of the 55 selected names on the phone.

The board now shows [one name when I choose a ring](door.jpg), [both ends of a wire](hub.jpg) and whatever fits on a whole piece such as [Programs](programs.jpg) or [Gateway](gateway.jpg). All rings remain. A long label can cross to the other side of its ring or shift along the edge. Letting it slide by half its own width put the Hub address by Payments. We limited that adjustment to two text heights. A selected name can take the place of a file count.

| Window | Names by a piece, of 55 | Selected ring, of 55 | Wire ends, of 34 |
| --- | ---: | ---: | ---: |
| 1280 × 720 | 53 | 55 | 34 |
| 1280 × 800 | 54 | 55 | 34 |
| 390 × 844, keeping file counts | 29 | 49 | 30 |
| 390 × 844, giving selected names priority | 29 | 52 | 34 |

No ring label shown in the last comparison ran over another label, under the pinned panel or off the board. We counted text boxes overlapping by more than one pixel on both axes. On the phone the staging address on both boards and the Pages URL were only in their panels. The replay checks the full name in each panel heading. The phone board remains crowded. [The Gateway panel](gateway.jpg) covers part of the **ON-PREM** region heading. The camera stays still when only an unrelated label would benefit from a move.

## What survives the trip?

The estate’s Gateway references PaymentRequest twice from the same controller. [The chosen parameter](local.jpg) leads to a Local Map path from Post to PaymentRequest. [Back](back.jpg) returns to the parameter beside the separate file import. The two file links still open either file independently. The scan can identify a file even when it has no evidence for a starting symbol.

A mechanical replay tests access, framing and the identity of a shared selection. It cannot tell whether a new visitor will recognise the diagram, distinguish a declaration, find a control or explain the system to somebody else. That takes another handoff.

## Reproduce

Build the repository and estate sample Explorer bundles first, then serve the repository bundle with the estate under `samples/estate/`. From the repository root run the following with the server address and an optional output directory for pictures.

```sh
node scripts/browser-lane.mjs --label board-replay --max-seconds 150 -- node \
  AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/follow-reference/board/probe.mjs \
  http://127.0.0.1:8999/ AI-Agent-Workspace/tmp/replay-board
node scripts/browser-lane.mjs --label board-ring --max-seconds 120 -- node \
  AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/follow-reference/board/labels.mjs \
  http://127.0.0.1:8999/ AI-Agent-Workspace/tmp/replay-board
```

[The replay](probe.mjs) and [the label count](labels.mjs) take measurements against the running Explorer. The shallower visual comparison scales the projected curvature to 70% for one screenshot. The pan-only comparison undoes the scale about the dock corner. The no-move comparison uses Fit after pinning. For the original browser measurements use [the earlier script](../../what-visitors-do/lines.mjs) on a bundle at `b848cf0b9`. The intermediate label trials are captured in the pictures and counts above.
