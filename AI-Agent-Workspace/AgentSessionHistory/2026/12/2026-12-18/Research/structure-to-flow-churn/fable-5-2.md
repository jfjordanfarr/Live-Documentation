# Multi-model design churn — Claude Fable 5.2 (2026-12-18)

- **Date:** 2026-12-18
- **Model:** `claude-fable-5-2` (`--model claude-fable-5-2 --effort xhigh`, strictly read-only, `6m14s`, exit `0`, `0 B` stderr; token count not reported by CLI)
- **Base commit:** `7add76ffb` (`day/2026-12-18`)
- **Prompt:** [prompt.md](prompt.md)
- **Status:** **`[AGENT-ONLY]` unbuilt design proposal** — independent candidate architecture; not verified in a browser and not owner-accepted.
- **Related:** [README.md](README.md) · [2026-12-18.1.record.md](../../2026-12-18.1.record.md#turn-10-2026-12-18t154843z)
- **Archived from:** `/tmp/ld-turn10/fable-5-2.md` (`16,371 B`, `174` newlines, trailing newline present; `0` Markdown links, max inner backtick run `3`; preserved unfenced and byte-for-byte verbatim below `---`).

---

# Dissolving `Structure`/`Flow`: retire the switch, keep what `Flow` knows

## 1. Verdict

**Retire the switch in 2D and 3D, but do not delete coupling arrangement.** The switch bundles three things:

1. **Whether wires are drawn.** Already split out as `Show connections`.
2. **Reading order** (`Offers → Uses`, left to right). A 2D-only property.
3. **Where things stand** (by folder or by coupling).

Pinning dissolves (1), and turns (2) into a property of the held set. It cannot reach (3): the 34/61 split is a real second truth.

**Failure if coupling arrangement is deleted.** This repository's main component is 1,101 files in 8 communities (`2026-12-12/Probes/journeys/motion/groups.txt:40`). "What are the real subsystems, and which folders are not one?" is a top-down question. Pinning is bottom-up, one file's one-hop at a time, so outlining a single community takes dozens of pins and leaves a tangle over folder positions. The owner called the emergent view "by far the most useful view that we offer", and all three blind dreamers who dropped it walked into that rejection (`clean-slate/README.md:34-37`). Their "zero switches" argues against the switch, not for deleting the landscape.

**Failure if the switch stays.**
- The two arrangements sit 19–26% of picture width apart, and only 15–40% of a file's five nearest neighbours survive the toggle (`folder-gravity/README.md:23-31,37`).
- The owner hit this on Nov 22 when opening a wired folder reshuffled the picture (`2026-11-22.1.record.md:1283`).
- In 3D, unpin-replacing-the-layout tripped 5/6 blind testers (`2026-12-18.1.record.md:1266`).
- Each arrangement is learnable alone: Experiment B's hidden-label return trials (`exp-b-spatial-memory/README.md:54-60`) scored 4/4 first-click hits in Flow (`direction.md:17`). The damage is the teleport between them.

## 2. Primary design: the map and the Isolate board

These are two places, not two modes.

- **The map** (World, 3D Local, 2D Local): everything stands where it is declared, by board position or folder tree. Hover, pin and `Show connections` never move anything. Only opening or closing a membrane changes extent.
- **The Isolate board**: the held set plus its one-hop partners, laid out for reading.
  - In 2D it is today's Flow pipeline: `Offers → Uses` columns with symbol-to-symbol wires.
  - In 3D it is today's `Connected group` (`explorer-3d-local-map.md:42`): coupling physics on those files only.

**Isolate is state D with "dimmed" replaced by "absent", then laid out again.** Today's whole-scan Flow is the board with everything held. So Flow stops being a peer of Structure and becomes what isolating looks like, at any size.

This reconciles two owner statements that otherwise conflict. March's "once pinning of symbols begins, the irrelevant nodes should not even appear… a layout rearrangement must begin" (`membrane-map.md:69`) describes the board. Turn 9's "dims" describes the map.

### One emphasis rule for all three scales

```
subjects = hover ? [hover] : active ? [active] : held
full     = union of lit(s) for s in subjects        // s, its one-hop partners, the wires between
trail    = (active && !hover) ? union of lit(h) for h in held, minus full : none
dim      = everything else, only when subjects is non-empty
wires    = those inside full ∪ trail (+ the rest at whisper weight when Show connections is On)
```

This should be one pure function feeding three renderers. Today there are three partial copies:

- **2D** takes `flowHover ?? activeHopId` and lights nothing when both are null, so state D does not exist (`localView/controller.ts:1279-1281,1341-1346`).
- **2D Structure** draws no wires for a held file unless a card is hovered or hop-focused (`localView/connections.ts:1282`).
- **World** suppresses hover while pinned, per the root's audit (`2026-12-18.1.record.md:1265`); I did not re-verify this.

What `lit(x)` means for each kind of subject:

| Subject | `lit(x)` | Mechanism |
| --- | --- | --- |
| File (card or sphere) | The file, its one-hop files, the wires between | On the 2D map, file-level gutter wires with direction by role gradient and endpoint shape, as `routeStructureHoverWire` does (`connections.ts:1300-1405`). On the board, symbol wires with direction by side. |
| Symbol row | Only references touching that row; partner cards show only the touched rows | `getVisibleConnections` already narrows by `(nodeId, symbol)` (`pin-state.ts:125-211`). A symbol is a narrower subject, not a new state. |
| Folder, closed | The folder as one body, plus partners across its boundary | Conduits from its hip pins (`directory-conduits.ts:1-11`). |
| Folder, open | Every file inside, plus partners outside; internal wires at whisper weight | The region analogue: pinning a folder counts its contents as pinned. This needs "pinned" separated from "opened", because a held folder currently means opened (`held-list.ts:49-52`). That is a link-format growth, not a side channel. |
| Path `A → … → B` | Path files and path wires only; stepping sets `active` to that hop | Arrives on the board, because a path is ordered by nature (`explorer-2d-local-map.md:7`). Turning Isolate off shows the same path lit in place. |
| Door from the World Map | The declaring symbol becomes `active`: state C on that system's map | Replaces `setEffectiveLayout("flow")` at `client/index.ts:2142`. |

Door and building entry then land in the same room and differ only in what is lit: a building arrives in state A, a door in state C. That removes the "competing entry intents" cause of crossing grief (`2026-12-18.1.record.md:1223`). A followed reference is a two-step path and lands on the board.

At World scale, Isolate already exists as derived slices (`world-map.md:22`). They hide without re-laying, because authored positions are the truth there.

### Where things stand

**Pinned things do not move on the map.** Reading order arrives by one deliberate press. That is the owner's own Nov 22 resolution: "A click on it which then does the big layout shuffle is likely more okay." Immediate reading order pays; keeping one's bearings wins ("nothing moves under the pointer", `design-philosophy.md:95`).

**The cross-folder case.** A real example: `packages/explorer/src/client/views/worldMap/way-down.ts` imports five files from `packages/engine/src/live-docs/` (`way-down.ts:12-16`). Pin it on the map:

- **`packages/engine` closed:** one conduit to its hip pin, with a count of 5.
- **`packages/engine` opened:** five gutter wires crossing membrane walls. They are long, and the length is the fact. Ugly draws ugly.
- **Isolate:** six cards in two columns inside two folder bands.

**Closed folders.** I would reuse a rule the codebase already has for history: "a change is shown at the innermost thing the picture draws for it" (`forceGraphEmphasis.ts:9-16`). Applied to wires: **a wire ends at the innermost drawn thing that holds its endpoint.**

- A closed folder takes the wire on its hip pin with a count in 2D, or at the skin's `hullExit` anchor in 3D (`explorer-3d-local-map.md:17`).
- An off-screen partner gets an exit portal (`exit-portals.ts:1-9`).
- Another system gets the wall door.
- Hover never opens a folder. Clicking the count unfolds only the connected files, as `Show ● N` does today (`explorer-2d-local-map.md:53`).
- In 3D, zooming past the peek threshold continues the wire inward (`resolvePeekWires`, `explorer-3d-local-map.md:45`).

This is the form proposed after arcs over the browse layout were rejected twice: "boundary ports or edge badges on the hovered membrane instead of long free arcs" (`membrane-map.md:132`).

### "Show all" becomes two controls

- **`Show connections`** works in place and exists today. Wires among drawn things appear at whisper weight with zero layout. Cost is bounded by what is drawn, not by the scan: at whole-repository scale most folders are closed, so the picture is conduits between boxes. No spinner.
- **`Isolate all`** rearranges, and is today's Flow. The spinner lives on this control, reusing the Flow button's refinement pulse (`explorer-2d-local-map.md:29`).
  - **3D:** the existing Leiden communities and budgeted physics (`explorer-3d-local-map.md:37,59`).
  - **2D:** it must not lay out 2,100 cards. The hub trial measured 24.7 s at 706 cards, before later speedups (`branches.ts:164-169`). Instead, each community stands as a closed box in columns with conduits between. Opening one lays out only that community in the existing Blob Worker, with immediate first paint (`explorer-2d-local-map.md:28`).
  - Unconnected files never appear on a board, because a board holds what a wire reaches. That is the owner's "unconnected symbols hidden by default", one level up.

The community-as-closed-box picture in 2D is the piece I am least sure of. It reuses closed boxes, conduits and the engine's community computation, but it is a new picture and must not read as a folder.

### What happens to pure coupling clustering

**Keep the algorithms, delete the mode.** Leiden and physics become the 3D board's layout; Sugiyama columns become the 2D board's. Three things go:

- the `Structure`/`Flow` buttons in both docks;
- the `directoryLayout` and `spatialLayout` preferences;
- the five-branch rule in `getEffectiveLayout` (`controller.ts:1242-1254`).

The dock keeps `Show connections` and gains `Isolate`. With nothing held, `Isolate` means "Isolate all".

For command-line parity the whole state is `held[]`, `active`, `isolate` and `connections`, all addressable. Hover is transient and equals an `inspect` of one address.

### Alternatives I did not pick

1. **Pins pull cards into a growing reading lane on the map** (the literal "gradual" reading). This is the Nov 22 failure in smaller steps. The layout also depends on pin order, so one held set arriving by link draws differently, or recomputes globally and reshuffles.
2. **A continuous blend between folder and coupling positions.** This is measured dead. At the agreed cap the median move changed by −5% to +0.3%. At 25 times the cap, unlinked pairs within the skin's reach rose from 11 to 37 (`folder-gravity/README.md:37,59-66`). Intermediate positions are true to neither the tree nor the graph.
3. **Coupling as the map, with folders as outlines drawn over it.** Recomputing a folder outline over moved cells "exposed false membership" (`Summarized/2026-12-12.1.SUMMARIZED.md:201`).

## 3. 3D ↔ 2D membrane continuity

**The invariant is containment topology plus sibling order.** Across the crossing:

- every membrane visible before is visible after;
- each encloses the same files at the same nesting depth;
- no file crosses a wall mid-motion;
- siblings keep their left-to-right order at the resting azimuth.

Sibling order is nearly true already. 2D packs a lexicographically sorted trie (`branches.ts:618-625`), and 3D's root arc sorts by id and spreads left to right (`forceGraphLayoutVariants.ts:42-65`). Extending that key to every depth in 3D is the one new layout rule I am asking for.

With both views on the map, a 3D folder skin flattens into the 2D contour of the same directory, one to one. Today that pairing exists only for Flow tunnels, which must split along folder seams (`perspectiveContours.ts:27-73`). 3D Structure "keeps its ordinary transition" (`explorer-3d-local-map.md:70`). The map-to-map crossing is the simpler case, and it is the one not yet built.

What travels:

- **Held things** each keep a token (`SceneFile`, `perspectiveTransition.ts:21-32`), and the subject stays under the same screen point (`explorer-3d-local-map.md:69`).
- **Dimmed things** travel only as their membrane, without tokens, and arrive still dim.
- **Emphasis state** crosses unchanged, because it is the same function on both sides.

The two crossing intents are honestly two operations sharing one transport:

- **Flatten** changes dimension, never arrangement: 3D map ↔ 2D map, and 3D board ↔ 2D board.
- **Isolate** changes arrangement, never dimension: map ↔ board.

Intent 1 (entering a folder) is zoom, then flatten. Interior Peek already lets a person read inside a shell without leaving 3D (`explorer-3d-local-map.md:45`), so flattening is for reading rows.

Intent 2 (pinned set to reading board) is isolate, then flatten, played as two beats and never blended. A blend changes dimension and arrangement at once and leaves the eye nothing fixed. Both beats already ship: `Connected group`, then the tunnels-to-contours tilt.

On "natural-like": a place a person can learn is one where things stay put and attention is light. The map is the room; the board is the table things are carried to.

## 4. Failure modes and the experiment

### Three ways this breaks

1. **Persistent in-place wires become spaghetti and look like the rejected arcs.** `routeStructureHoverWire` was built for a transient hover and separates parallel wires by a 3 px jitter over five lanes (`connections.ts:1377`). Eight cross-folder pins in state D means dozens of persistent wires sharing gutters. The mitigation is one conduit per folder pair, fanning out at the walls. The owner rejected arcs over the browse layout twice, with "Do not re-propose" on record (`membrane-map.md:132`). Mine are pin-caused, gutter-routed and end at walls, but their eye decides, and this is the likeliest rejection.
2. **The board is never found, and hubs flatten the dimming.** A newcomer once saw no lines in the grid and concluded the map draws none (`2026-11-22.1.record.md:1291,1309`). If Isolate goes undiscovered, symbol-level reading is lost, which the owner called "unbeaten for multi-hop understanding" (`membrane-map.md:175`). Hovering a 180-caller file makes `full` nearly everything. Hub folding (`explorer-2d-local-map.md:50-54`) keeps that drawable, but the dim signal is true and useless.
3. **Flatten loses held files and sibling order.**
   - A held file inside a veiled pod has no sphere, so no token. That is the same class as "zero of the eight dots participated in the transition" (`2026-12-12.1.record.md:2872`).
   - After a 120° orbit, 3D sibling order is reversed against 2D.
   - Held files must always be drawn at the innermost level. A flatten from a turned camera must either return to rest first or land mirrored. Neither is tried.

Two further costs:

- **Folders look like the system's units to a non-software reader.** The 34/61 truth moves behind a command. That is the price of this design and should be put to the owner in those words.
- **`Esc` needs a decision.** It clears all World Map pins today (`world-map.md:14`), and state D needs "close the panel, keep the pins".

### Smallest honest experiment

Inside the real Explorer, on the 2D map only, with no new layout:

1. **Change the wire filter.** At `connections.ts:1283-1285`, draw pairs touching the hovered card, else the hop-focused card, else any held file. At `controller.ts:1341-1346`, compute `lit` from the held set when nothing is focused, and add the trail class. This is tens of lines.
2. **Use real held sets.** On this repository, `way-down.ts` plus its five engine partners, and one hub file. On `samples/estate`, a cross-system payment chain.
3. **Measure each set on the map against the same set in today's 2D Flow.** Count wires crossing two or more membrane walls and gutter overlaps, and time first paint on a throttled CPU.
4. **Run blind mouse-only testers with search disabled.** Give them one three-hop cross-folder question, then a hidden-label return to a folder after five pins, as in Experiment B.

The hypothesis is that position stability is worth more than reading order until a person asks for the order. It is falsified if testers cannot follow three cross-folder hops in place, or if return accuracy on the map is no better than after a Flow switch. Either result means alternative 1 deserves a trial.

## Coverage

- **Read in full:** `explorer-2d-local-map.md`, `explorer-3d-local-map.md`, `world-map.md`, `membrane-map.md`, `boards.md`, `design-philosophy.md`, the folder-gravity and clean-slate READMEs, and the Turn 9 audit.
- **Read in part:** the cited line ranges of the client files and session records, and `direction.md:10-29`.
- **Not read:** `docs/vision.md` (searched only), `forceGraphView.ts`, `worldMap/controller.ts` and `worldMap/model.ts`. Claims about World Map code come from the root's audit.
