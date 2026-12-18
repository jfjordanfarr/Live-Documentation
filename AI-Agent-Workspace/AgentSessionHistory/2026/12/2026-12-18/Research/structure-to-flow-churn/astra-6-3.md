# Multi-model design churn — GPT-6.3 Astra (2026-12-18)

- **Date:** 2026-12-18
- **Model:** `gpt-6.3-astra` (`codex exec -m gpt-6.3-astra -s read-only -c model_reasoning_effort=high`, strictly read-only, `2m36s`, `86,040` tokens verified via `tail -n 3 /tmp/ld-turn10/astra-6-3.stderr`, exit `0`)
- **Base commit:** `7add76ffb` (`day/2026-12-18`)
- **Prompt & inputs:** [prompt.md](prompt.md). Note: inside its own read-only run, `gpt-6.3-astra` reported viewing the archived 2D Structure and 3D Paper stills in addition to text specs and source files.
- **Status:** **`[AGENT-ONLY]` unbuilt design proposal** — independent candidate architecture; not verified in a browser and not owner-accepted.
- **Related:** [README.md](README.md) · [2026-12-18.1.record.md](../../2026-12-18.1.record.md#turn-10-2026-12-18t154843z)
- **Archived from:** `/tmp/ld-turn10/astra-6-3.md` (`23,676 B`, `222` newlines / `223` lines, no trailing newline; max inner backtick run `1`, `16` repository-root-relative Markdown links to `AI-Agent-Workspace/...`, `packages/explorer/...`, `docs/...`, and `tests/...`). Wrapped inside a four-backtick `markdown` fence below `---` so the report body stays byte-for-byte verbatim while keeping repository-root-relative links from breaking relative link checks from this subfolder. (One newline is added before the closing fence.)

---

````markdown
# Keep the folders. Let the connections emerge. Give rearrangement a purpose.

**My recommendation is to retire the paired `Structure` / `Flow` buttons from the ordinary Local Map in both dimensions.** Keep directory containment as the default geography, let pinning progressively disclose connectivity, make **Isolate** the operation that arranges a working set for reading, and retain connection-organized clustering as a separate, deliberately invoked investigation.

There is a consequential distinction here. The owner has found a way to dissolve the difference between *looking at structure* and *exploring connections*. The difference between *organizing by containment* and *organizing by coupling* remains valuable.

I would build the interaction around that distinction.

## 1. Why deleting connection-organized space would lose something real

The strongest counterexample is already in the payments estate.

The archived measurement identifies three Gateway files on the payment path and places each in a different community:

| File | Community identified by |
|---|---|
| `Gateway/Controllers/PaymentsController.cs` | `Portal/Services/GatewayClient.cs` |
| `Gateway/Wcf/HubProxy.cs` | `Hub/PaymentHub.cs` |
| `Gateway/Web.config` | `Gateway/Web.config` |

The same measurement finds 34 of 61 multi-file directories in this repository's largest connected component split across communities. See [the actual membership comparison, lines 16–25 and 39–41](AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/journeys/motion/groups.txt#L16).

Imagine asking a colleague two questions:

1. Where do we maintain the Gateway?
2. Which parts of the Gateway change in concert with the systems around it?

The directory picture gives an excellent starting answer to the first. A coupling picture gives a useful hypothesis for investigating the second. Pinning the Gateway folder discloses its immediate relationships, but cannot by itself convey the larger partition found by examining weighted relationships throughout the graph.

The [December 16 gravity measurement, lines 35–43](AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-16/Probes/folder-gravity/README.md#L35) makes me particularly reluctant to spend another round tuning a compromise field. The median displacement was substantial, and the attempted tie-break barely changed which neighbours survived.

**The disagreement is itself a finding worth showing.** Preserve the ability to discover it. Remove the requirement that a newcomer understand it before following a wire.

## 2. One interaction model across all three scales

I would make three things independent in state.

- **Where I am** — estate, system, directory, open descendants, perspective and camera.
- **What I am holding** — ordered pins, including their exact granularity.
- **What I am attending to** — transient hover or keyboard focus, and the subject of the open information panel.

One pure calculation should produce the emphasized objects and references for all three views. Each renderer then decides how to represent those objects at its present resolution.

### The four states

| State | Full emphasis | Remaining picture |
|---|---|---|
| Rest | Every displayed object | Reference wires hidden unless requested |
| Hover or keyboard preview | Previewed subject and its direct relationships | Other held relationships remain visible, dimmed |
| Panel open | Active pin and its direct relationships | Earlier contributions form the soft trail |
| Panel closed with pins | Union of all held subjects and their direct relationships | Everything outside that union dims |

Clicking an unheld subject adds it and opens its panel. Clicking an inactive held subject brings its panel forward. Clicking the subject whose panel is already open removes that pin. I would then close the panel, exposing the remaining union. Empty ground, `×` and Escape dismiss attention while preserving the pins. **Clear pins** remains an explicit operation.

A hover never replaces an open panel. Moving from a subject across its wire toward its neighbour must preserve the preview long enough to traverse it. The existing 3D pointer corridor is useful precedent.

This needs an architectural correction even on the World Map. The current [World Map controller, lines 3828–3830](packages/explorer/src/client/views/worldMap/controller.ts#L3828) gives the pinned subject precedence over hover. Its [restoration logic, lines 5275–5299](packages/explorer/src/client/views/worldMap/controller.ts#L5275) promotes the last pin when no active pin is supplied. The [3D view, lines 6540–6556](packages/explorer/src/client/views/forceGraphView.ts#L6540) likewise falls back to the last visible pin.

An explicitly empty active selection must survive rendering, sharing, reload and Back. Otherwise the owner's most useful discovery disappears whenever the picture is reconstructed.

### What exactly constitutes a hop?

**A system or file.** Include every admitted reference incident on it, in either direction. Emphasize the other endpoints. Two neighbours of the same pin do not acquire a bright connection to each other merely because both are visible.

**A symbol.** Restrict the hop to references supported by that exact endpoint. Keep the enclosing file recognizable. On a 3D sphere, the anchored name can show `PaymentsController.cs · Post` while the operation is active. Selecting another operation through the existing reader or action surface changes the evidence on the same sphere. Do not manufacture a second sphere for every symbol.

There is a real correctness issue to settle here. [The shared pin calculation, lines 160–203](packages/explorer/src/client/views/pin-state.ts#L160), currently attributes some unnamed endpoints to all pins on that file. A person pinning `Post` could consequently see evidence attributable only to the controller as a whole. Keep those references available under the file or Internals, with a count. Never illuminate them as established relationships of `Post`.

Whole-file and symbol pins should retain independent ownership. Pinning a whole file after pinning a row should preserve the narrower selection for when the broader pin is removed. Today's [`retainFile`, lines 88–92](packages/explorer/src/client/views/pin-state.ts#L88) removes the narrower entries.

**A folder or World Map region.** A group pin contributes the union of its members' neighbourhoods. Store the group selection once. An independently pinned member survives removal of the group. Opening and closing the group changes the representation of its contribution without changing its membership.

In 2D, the folder handle selects the group and its chevron opens it. In 3D, use the same logical distinction between the labelled group selection and its disclosure action. A visible interior file retains picking priority over the enclosing glass. Empty space inside a large open membrane should remain usable for panning.

**A path.** Preserve the existing independently scoped path. A proved `A → … → B` carries the exact consecutive visits, references and rows, including repeated visits to one file. Those wires remain visible. Hovering a step can preview its other relationships, with the established path still traceable underneath. Choosing to follow a side branch creates a working set seeded by the traversed path, with Back returning to the exact step. The path itself never silently turns into a collection of unrestricted file pins.

**Isolate.** Bring the cumulative held set, its one-hop neighbours and explicitly opened branches onto the reading board. Panel closure still changes emphasis. Hover never expands membership. Pinning a neighbour deliberately adds its next hop. Removing a pin retracts only the contribution no longer supported by another pin or explicit branch.

### Entering from outside

Entering a whole building opens its folder in 3D, with the existing 2D fallback. It starts quiet.

Entering a particular door opens **2D at the declaring row**, with that row held and its immediate evidence visible in its folder geography. Opening a particular *reference* goes directly to the ordered reading board with that reference selected. These are different questions.

Preserve the exact World Map trail and camera behind either journey. A return through a shared window should identify the selected operation only when uniquely supported. The existing [window resolver, lines 202–230](packages/explorer/src/client/views/worldMap/way-down.ts#L202) already does useful work here. For a consumer door backed by several calling files, expose that multiplicity even if the most frequent caller is the initial landing.

## 3. Where things stand as Flow emerges

**A pin should exert zero positional force on the ordinary map.**

That includes the side effects people notice more readily than the solver itself. A pin should neither enlarge a card enough to repack the directory nor automatically open distant folders, rerun physics or fit the accumulating neighbourhood into an ever-smaller viewport.

The 2D Structure map already has on-demand gutter routing and closed-directory conduits. See [connections.ts, lines 1210–1232 and 1271–1304](packages/explorer/src/client/views/localView/connections.ts#L1210). I would extend that substrate to the cumulative contributions of pins.

The deeper change is separating disclosure of evidence from disclosure of geometry. [branches.ts, lines 885–910](packages/explorer/src/client/views/localView/branches.ts#L885) presently lets pin-derived neighbours enter the retained file set. In the ordinary folder picture, those neighbours should first be resolved to whatever currently represents them.

### A concrete cross-package journey

`packages/explorer/src/client/download.ts` actually imports `docPathOf` and `renderStoredFileMarkdown` from the engine and uses both in one expression. See [download.ts, lines 12 and 40–46](packages/explorer/src/client/download.ts#L12).

Suppose I pin `renderStoredFileMarkdown` on the engine's `export.ts`, while `packages/explorer/src/` is closed.

1. The offering row gains its ordinary selection mark.
2. A wire reaches the appropriate role socket on the closed `src` membrane. Its count reports the number of matching consuming files behind that boundary.
3. Resting on the wire reveals the specific references. Selecting `download.ts` is available there.
4. Opening `src` transfers the wire end to `client`, if that folder is still closed.
5. Opening `client` completes the transfer to `download.ts`, at the most precise endpoint the scan supports.

The same thing happens in 3D. The wire meets the actual concave shell surface. As interior peek reveals the file, the last segment extends inside the translucent envelope toward its real sphere. The outer connection remains recognizable throughout.

**A bundle ends at the finest currently visible representation of each endpoint.** That rule also covers a veiled chamber, a folded hub and a closed folder holding two endpoints of an internal reference. The last case contributes to the internal count, with no misleading external self-loop.

Opening a folder may require genuine rearrangement. Hold the clicked handle in screen space, expand its contents from that location, and move surrounding objects only as required for clearance. Explicit entry into a folder should give its contents reading space. Avoid shrinking the whole repository to accommodate every previously visited sibling.

### Show everything

Keep one ordinary **Show connections** control. It changes zero positions.

- On an open map, it draws all admitted reference relationships at the current degree of disclosure.
- Folded branches remain folded, with counted bundles.
- The four-state emphasis still works over those resting wires.
- A separate explicit expansion action can open every connected file in the chosen scope. Estimate and display its size before starting.

Unconnected symbol rows remain folded by default, with the existing count and disclosure. Disconnected files remain represented in the folder geography.

For performance, index incident reference IDs and directory ancestry once per scan. Update only affected contributions on hover and pin. Cache the grouping of references by currently displayed endpoints until disclosure changes. On a dense map, draw the complete bundle picture first, then refine visible routes. Preserve the exact reference list behind every bundle.

Use the existing inline layout worker for expensive ordering and extend off-thread work to large routing and grouping jobs where necessary. The [2D architecture, lines 27–30](docs/architecture/explorer-2d-local-map.md#L27) already establishes the worker, delayed spinner and pointer-sensitive refinement machinery.

Put delayed busy feedback on the control that requested the work. Keep the previous picture navigable, allow cancellation, discard superseded results and commit the new geometry coherently. Time-slice DOM measurement and insertion too. A worker cannot prevent a freeze caused by constructing thousands of cards in one browser task.

## 4. Give each remaining rearrangement one clear job

### Isolate becomes the place to read connections

When I press Isolate, use the existing provider-to-consumer ranking, directory bands, exact symbol routing and returning-connection treatment. This is where the 2D Flow investment belongs.

Anchor the active row, or the last deliberately attended pin when the panel is closed. Add subsequent branches into available columns around existing cards. Penalize movement of retained cards during ordering. Release those constraints where needed to prevent overlap or make a newly proved ordering possible.

Respect Mirror. Keep path traversal order independent of physical reading direction.

Offer the same operation on the whole current scope through a secondary action for someone who explicitly wants the fully arranged graph.

### Keep 3D coupling communities as an investigation

Expose **Group by connections** alongside other scope investigations. Retain Leiden, weighted membranes, disconnected components and the existing CLI community query.

I would add one particularly useful entrance to that investigation. When inspecting a directory whose files occupy several computed communities, let the person open the community picture with those members held. They can immediately see where the folder divides and what surrounds each part.

That makes the 34/61 disagreement discoverable through a question about a particular folder. A newcomer never has to wonder which of two similarly prominent map modes to start in.

## 5. The membrane crossing

There are **two spatial operations sharing one transition implementation**. Trying to give them identical geometry would produce a misleading result.

### Crossing A — looking inside a folder

The invariant is **the selected landmark's screen position, the identity and nesting of its enclosing folders, and the ownership of every visible wire end**.

Wheel movement continues to approach the glass and reveal its interior. An explicit 2D action crosses the perspective boundary. A wheel turn intended to read a name should never unexpectedly change the interaction model.

I would choreograph the crossing as follows:

1. Freeze the submitted 3D picture and camera. Project the selected sphere, visible nested outlines and connected endpoints into CSS pixels. Choose the selected sphere's projected centre or the selected folder's handle as the pivot.
2. Prepare the destination 2D layout offscreen. Translate its camera so the corresponding card title or folder handle occupies the pivot, allowing only the movement required to clear fixed controls.
3. As depth recedes, carry the visible interior files outward into their cards. Preserve sibling order where the ordinary deterministic pack permits it. Reshape each matched directory's rim around its travelling members until it reaches the actual 2D outline.
4. Retain the closed state of unrelated chambers. Dimmed context stays dimmed. A child hidden behind a veil appears from within its own enclosing boundary only when the destination genuinely discloses it.
5. Separate file-level wire ends into their supported symbol sockets as the cards become readable.

Reverse the sequence using the saved orbit, camera, peek state and settled positions.

The existing implementation is closer than the question might suggest. [perspectiveBodies.ts, lines 22–65 and 137–160](packages/explorer/src/client/views/perspectiveBodies.ts#L22) already carries submitted interior geometry, IDs and parent information. However, [perspectiveContours.ts, lines 27–40](packages/explorer/src/client/views/perspectiveContours.ts#L27) matches free spheres with exact cards, excluding closed boxes. [perspectiveTransition.ts, lines 617–623](packages/explorer/src/client/views/perspectiveTransition.ts#L617) currently lets unmatched folder representations fade.

**That is where I would concentrate the next visual experiment.** Match closed and nested directory bodies to directory outlines by identity. Preserve the actual concave silhouette during the early transition. The existing convex outline helper alone cannot carry a recognizable indentation.

Natural-looking continuity comes from the eye watching the same enclosure accommodate the same contents. Additional surface ornament contributes very little.

### Crossing B — gathering a scattered working set

Here the invariant is **the selected row, the origin of each participating file and the identity of the references being followed**. Relative folder positions must be allowed to change.

Begin with the same frozen projection. Let unrelated bodies recede in place. The participating files separate from their enclosing membranes, retaining their folder names and recognizable sibling groups. Carry them together toward the ordered board, with the active subject stationary. The surviving folder contours close around the participating members in the destination.

Do not animate a 3D coupling community becoming a directory. Where memberships disagree, let the community skin release its members before the directory contours form.

The reverse trip is critical. Files return to their own enclosing folders. Previously dimmed surroundings regain their former prominence. Restore the exact camera when the working set has not changed. Newly held files inside closed folders return to counted membrane endpoints unless deliberately revealed.

Reduced motion should perform the same correspondence and focus transfer in a direct cut.

## 6. Alternatives I would set aside

**Make gradual pinning physically pull files toward one another.** This could produce a compelling evolving 3D composition. Unfortunately, the eighth pin can move the first seven, and a hub can reorganize nearly everything. It also makes the location of an unexamined file depend on the reader's click history. I would reject it for the default map.

**Keep one permanent folder picture and open a simultaneous second reading surface beside it.** This preserves a visible geographic reference throughout the investigation. It is a serious alternative on wide displays, especially for comparing communities against folders. Its cost is two cameras, competing attention, duplicated subjects and substantially less room for symbol-level reading. I would test it only if returning from Isolate remains disorienting after the proposed transition.

## 7. Three ways this proposal could fail

| Failure | What would convince me it is broken |
|---|---|
| **Accumulated wires become illegible.** Eight pins across packages produce bundles that share too much of their route. | A reader repeatedly follows the wrong branch even after hovering a wire. Test bundle separation, individual reference inspection and the discoverability of Isolate. |
| **A hub defeats both comprehension and responsiveness.** A utility file has 180 consumers, many behind one folder. | Hover stalls, the count understates the contribution, or one expanded folder destroys the reader's bearings. Preserve the existing 48-card automatic folding budget on the reading board and test explicit expansion through the full set. |
| **The transition teaches false containment.** A four-level folder crossing or mixed community makes a file seem to belong to another directory. | A reader identifies the wrong enclosing folder after the return trip, mistakes proximity for a reference, or cannot recover the selected operation. This would outweigh a visually impressive animation. |

Keyboard users must be able to preview the same subjects, traverse a bundle's actual references, dismiss the panel into cumulative emphasis and return to the originating focus target. Expose held subjects, active selection, counts, scope and exact evidence through the shared view state and CLI. Hover itself need not be serialized.

## 8. The smallest experiment I would trust

Build one reversible trial **inside the actual Explorer**, using today's layouts, renderer, wire answers and existing transition machinery.

Compare the shipped behaviour against the proposed fixed geography, cumulative pinning and explicit Isolate. Limit new transition work to matching real directory bodies across perspectives. Leave the coupling solver untouched.

Run two mouse-only journeys with search unavailable:

- **Payments estate.** Pin Gateway, then Hub. Close the panel. Preview an unrelated piece and return. Enter the matching configuration crossing, identify its evidence, switch perspective and return to the same World Map question. The hand-verified [estate references, lines 10–16](tests/integration/programs/csharp/estate/expected/hand-verified-edges.json#L10) provide independent answers.
- **This repository.** Follow `renderStoredFileMarkdown` through a closed Explorer directory to `download.ts`. Accumulate eight cross-directory pins, include a high-degree file, close the panel, isolate, follow a branch and return through 3D.

Record the first attempted target pixel before each movement. Capture wrong turns, time to identify the actual endpoint, ability to name its enclosing folder, movement of previously held subjects, worst main-thread task and time until cancellation responds. Repeat on Paper, dark ground, throttled CPU and software WebGL. Watch the delivered motion in both directions.

My proposed acceptance criteria are zero layout displacement from preview or ordinary pinning, no unexplained loss of held evidence, and successful recovery of the original subject without search. Reject the design if newcomers consistently need Isolate before they can follow even the second hop.

I reviewed the full vision, philosophy and both Local Map specifications, selected World Map and implementation sections, the archived measurements, and the archived 2D Structure and 3D Paper stills. The 2D still makes the value of stable named landmarks apparent. The 3D still makes the risk of confusing a coupling enclosure with a directory equally apparent. I have not watched a candidate transition or run this experiment, so the visual verdict remains open. The estate fixture in this checkout is under `tests/integration/programs/csharp/estate/`.

**The experience I would aim for is simple.** Open a folder and recognize its contents. Touch something and see what it touches. Keep following until a meaningful picture accumulates. Close the panel to see the whole thought. When the question becomes how those pieces fit together in detail, gather them for reading. When finished, find everything exactly where it came from.
````
