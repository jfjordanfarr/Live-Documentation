# `packages/explorer/src/client/views/forceGraphLayout.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/forceGraphLayout.ts`
- File Bytes: 93088
- Generated At: 2026-12-09T01:05:32.848Z

## Authored
### Purpose
Implements the 3D Local Map’s shared geometry and motion: symbol-sized spheres, uniform directory hubs and documents, coupling-dependent gaps, the rule for which links pull in each layout, the field those settings make, and the force that eases the picture through it until the spheres are still, in the browser and headlessly alike.

### Notes
Sphere volume grows from one baseline unit plus the documented public-symbol count; directory hubs use four baseline volume units regardless of descendants, depth or symbol scaling (the [November 1 repairs](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-01/2026-11-01.1.record.md#turn-2)), and since 2026-11-27 so does a document (`isDocumentNode`), which offers no symbols and was drawn as the least sphere there is, too small to be found ([Turn 10 of that day's record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/2026-11-27.1.record.md#turn-10); [the pictures](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Screenshots/rough-edges-3d/README.md)). A logarithmic coupling term shortens surface gaps, bounded below by collision clearance. `springStrength` gives each wire D3's own rule, one over the smaller of its two ends' pulling-link counts, times the tuning's `linkStrength`, so that one is the picture as it was and the owner can raise the pull between connected neighbours against a weaker pull to the centre ([Turn 7 of the October 17 session](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-17/2026-10-17.1.record.md#turn-7)). `symbolCountOf` reads the count a node carries when its symbols' names are not at hand, as at a step of the history, so that a sphere breathes with its symbols at every step (2026-10-18). A count that is not a number of symbols, as a broken or hostile history file can carry, is read as none: the no-network spec's history with markup for a count gave a sphere a radius the motion refuses, and its picture never came to rest (2026-10-21). Neither positions nor symbol counts imply runtime call frequency or code complexity.

Which links pull: references in the connections layout, containment in the structure layout (`linkPulls`); `spatialFieldOf` makes a spring of the pulling ones alone. Every shown link is bound to its actual node objects when membership is fed, in the page and headless twin alike; three-forcegraph draws no line whose ends remain ids. Until 2026-10-16 the revealed Structure references were only unit tubes at the origin. A zero-strength D3 link force originally supplied that binding, but still evaluated every spring on every partial physics tick. Explicit binding removes that repeated work without changing the forces ([the T3 responsiveness repair](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-29/2026-10-29.1.record.md#turn-3)). The motion's revision advances only when a call changes positions, so an evaluation-only slice needs no new picture.

The motion (2026-10-21). `motionForce` is the one force that moves the spheres: D3's simulation, the library's and the headless one alike, drives the ticks, and each tick the force reads the spheres where they stand, holds those a hand has fixed, steps the damped motion of [`forceGraphPhysics.ts`](forceGraphPhysics.ts.mdmd.md) through the field at a constant strength, writes the positions back and zeroes D3's own velocities, so that nothing else moves a sphere. It ignores alpha: there is no cooling, and the easing ends when the largest move of a tick has stayed under `STILL_FRACTION` (3×10⁻⁵) of the picture's diagonal for `QUIET_TICKS` (ten) ticks with the tether holding and no sphere in a hand, the owner's "still by its motion and not by a clock" (2026-10-18). A sphere keeps its velocity and its anchor by id when the field is built again. A motion begins held where the spheres stand, for a change of what is shown or a hand, so that the picture keeps a person's bearings, or unfolds freely and is held once it calms below `UNFOLDED_FRACTION` (10⁻³ of the diagonal per tick), for a first picture, a layout or new forces: held from the library's seed, a ball a hundredth of the picture's size, a picture would stay far too small. On this repository a first picture is still some 350 to 390 ticks after the seed, and a change of tests shown or a hand's release some 170 to 560 ([the measurements](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-21/2026-10-21.1.record.md#work-notes-what-moves-in-the-tail-this-repository-headless), and the tether's choice in [Turns 4 and 5](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-21/2026-10-21.1.record.md#turn-5)). `easeSpatialLayout` is the headless twin of the page, for the layout lab and the tests.

Since the [October 24 stiffness repair](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-24/Probes/connections-tuning/layout-findings.md#integration-review-and-repair), the physics module may subdivide a tick while preserving its total elapsed time and drag. The stillness threshold applies to total distance travelled during the outer tick, including any reversal between its internal steps. The headless entry refuses supplied non-finite coordinates and velocities before D3 can reinterpret them as a request for a fresh seed; missing coordinates still request placement normally. Invalid motion and size readings throw instead of reporting stillness.

The update energy (`ForceGraphTuning.updateEnergy`, the change-over-time plan's ticket C2) is the constant strength a membership change eases at, a share of the forces; the first picture, a hand and a change of the forces ease at one. From 2026-10-18 to 2026-10-21 it was a reheat's alpha under D3's cooling, applied through wrappers that scaled each force's alpha (`updateSchedule`, `scaledForce`, `pullingLinkForce`, `configureSpatialForces`, `settleSpatialUpdate`), and a picture fed at a constant share never came to rest: D3 splits a spring's pull between its ends unequally and aims it at where the spheres are about to be ([the easing probe of 2026-10-19](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-19/Probes/easing/README.md)). Those went with the motion.

Gravity and the repulsion's reach (2026-10-17): nothing drew two unconnected clusters together before, so every reheat pushed them apart, which the owner saw as "the microgalaxies drift further apart" ([Turn 3 of the October 17 session](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-17/2026-10-17.1.record.md#turn-3)). Gravity pulls every sphere toward the origin in proportion to its distance (`tuning.gravity`), and the repulsion's reach can be bounded (`tuning.chargeRange`, unbounded at zero); the owner confirmed the direction, "Boom. Exactly." ([Turn 5](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-17/2026-10-17.1.record.md#turn-5)). The repulsion's approximation (`tuning.approximation`, 2026-10-28) reaches the field the same way, through `spatialFieldOf`; what it is and what it costs are the physics module's. The shipped 0.01 was chosen by eye on a picture D3's cooling had frozen at a little over half the size its forces balance at; eased to rest, the same tuning gives a picture 1.8 to 1.9 times as wide (measured 2026-10-21).

The carry is `placeNewSpheres`: a sphere that was in the picture keeps its place, a hub new to it starts at the centroid of its placed members, and any other new sphere starts beside what it is wired to by a pulling link at the spring's rest length, in a direction `seededDirection` draws from its id, so that nothing erupts from the origin; a sphere with nothing placed to start from is left to D3's seat.

Created for [the October 13 shared-preset implementation](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-13/2026-10-13.1.record.md#turn-6--shared-presets-and-advanced-tuning-approved-for-implementation).
A document's citation of a file (2026-10-22, [the decision](../../../../../../../.mdmd/layer-3/architectural-decisions.mdmd.md#related-documents-run-both-ways-a-docs-cited-by-section-is-generated-from-the-documents-own-links-recorded-2026-10-22)) pulls by `ForceGraphTuning.citedByPull`, a share of a documented reference's spring (`springShare`), one by default so that it pulls as a reference does and zero to draw the line and move nothing: `linkPulls` takes the tuning and leaves such a link out of the springs, the degrees and the carry at zero. The owner asked to see the pull before deciding on it: "I want to see it before I assert it should have no pull" ([Turn 2](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-22/2026-10-22.1.record.md#turn-2)).

The headless easing reveals the picture as the page does (2026-10-28, [the reveal](forceGraphReveal.ts.mdmd.md)): `easeSpatialLayout` takes `reveal`, what was asked about directly and as an open directory's files, with the warm-up defaulting to `REVEAL`; since 2026-10-31 (discovery, [Turn 4 of the October 31 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-31/2026-10-31.1.record.md#turn-4)) it scopes the picture as the page does when asked about something in it, to the tuning's hops around it by `forceGraphScope.ts`, and with nothing in the picture asked about eases every node given from the layout's start; a sphere that already stands somewhere is kept and enters first, as the page keeps what is shown through a change, so that a still picture eased again is eased whole; the first piece is what is kept and what was asked about directly with its first hop, or an open directory's first file, warmed for the page's hidden ticks, and after them a share of the whole enters at every tick, the tuning's Reveal Frames, each newcomer placed by `placeNewSpheres` as it enters, and the easing runs until every sphere has entered and the motion is still. The physics measures of the layout lab ask about the whole picture to ease it as one piece. `MotionForce.stir` counts stillness afresh without changing how the motion holds, for spheres entering mid-motion, and `MotionSource.onNodes` hands the page the array the simulation applied, so that the page knows when a piece is in. The page grows after the engine tick that follows the warm-up and the piece applies before the next tick, so the twin grows after that tick too ([the Turn 4 work notes](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-28/2026-10-28.1.record.md#turn-4-work-notes)).

With a budget from its source (`MotionSource.budget`, milliseconds a frame), the motion force takes a tick in parts (2026-10-28): as many spheres of evaluation as the last part's time suggests the budget allows, never under 256, the spheres written back after every part so that the picture moves as the substeps land, and a tick's bookkeeping, the tether taking hold and the stillness, waiting for its last part. Headlessly, and during the library's hidden warm-up of a first picture, there is no budget and a call is a whole tick, so the twin's numbers are unchanged.

Since 2026-11-05 `spatialFieldOf` and the motion's source take an optional clearance, the larger radius a sphere keeps in the field's collisions: a wrapped group's seed keeps its wrapper's room ([Group Wrappers](../../../../../../../.mdmd/layer-3/live-documentation-explorer.mdmd.md#competing-layout-preferences)). Without one, every radius is the sphere's own, as before.

Since 2026-11-05 a node may carry `shellFiles`, a directory shell's count of the hidden files it holds. Until 2026-11-06 `spatialNodeRadius` sized it by its files' volume without padding, since two larger rules made this repository's pinned picture take 475 and 924 frames to rest against 332 ([the evidence](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/Screenshots/directory-shells/README.md)); that rule lives on as `filesRadius`, a wrapped island's room. Since 2026-11-06, at the owner's word that the shells were no stand-in for what they hold ([Turn 3 of the November 6 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-06/2026-11-06.1.record.md#turn-3)), a shell carries `shellBody`, its true size: `shellRadius` of its files, their spheres in a wrapper's padding at `SHELL_PACKING`. The headless twin of the page found why the larger bodies had cost so much: not their size but one light contact on a large body wired by springs worth more than two, which lifted the field's stiffness past the single step's bound of eight and split every tick in two. A shell's contacts are therefore soft (`SHELL_SOFTNESS`, through the field's `softness`), and `placeNewSpheres` bears a shell outside the placed mass on the side of the files it is wired to; with both, the true size rests within one and a half times the frames of the picture without shells, 1.24 times on this repository's pinned picture, though not within its seconds in the software renderer, where the Skin's frames are slower to draw; the softness, first a third, became a sixth when the regenerated Live Docs put three files against one shell at rest ([the evidence](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-06/Screenshots/shell-mesh/README.md)).

The third round of 2026-11-07 changed two things here. A shell is weighed (`shellMass`, through the field's `mass`): the cube root of the files it holds, a file one, so that a large shell's contacts and wires, counted per unit of its weight, no longer shorten every tick's step; weighed in proportion to the files it holds, as first tried, a shell crept under a drag that takes the same share of every sphere's speed, and the picture rested later. And `placeNewSpheres` bears a shell outside the files alone, clear of every shell placed, at the place nearest what it is wired to of those found along 65 directions: measured from and beyond every sphere placed, the shells of one piece had each been born beyond the last, and the T3 sample's 43 shells stood in a line some 8,000 units long whose wires drew one white blade through its picture. The numbers are in [the evidence of November 7](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-07/Screenshots/shell-faults/README.md).

On 2026-11-08, for the structure layout's bag of cells, a link may carry its own rest length (`rest`), which `spatialLinkDistance` and so the field's spring keep: a containment spoke's length from the packing of its hub with its children about it (`structureSpokes` in `forceGraphShells.ts`), so that bubbles of hundreds of files no longer hang on spokes far shorter than themselves and stand through each other. `placeNewSpheres` takes the same packing (`spokeOf`) and bears such a child where it holds it about its placed hub. A link without `rest`, every link with Group Wrappers Off, is measured as before ([the evidence](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-07/Screenshots/structure-cells/README.md)).

What the motion's rest means (2026-11-16). The owner keeps the browser cases that wait for this repository's 3D picture red by their clocks, "it literally makes the perf a red-hot sticking point" ([Turn 3 of the November 12 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-12/2026-11-12.1.record.md#turn-3)), and the [November 15 measurement](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/Screenshots/building-map/README.md) found the estate's seed click busy for 1,309 frames while no sphere stepped a pixel between two frames after frame 186, which read as a tail no one could see. [Measured again](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-16/Screenshots/motion-rest/README.md) by logging every tick in the page and replaying the motion headless to the last digit, the tail is the directory shells gliding below a pixel a frame, plainly visible (one travels 117 px after frame 186), some gathering speed off shallow balances. So `STILL_FRACTION` and `QUIET_TICKS` stand and their comment says what they are: a speed under what the eye follows, held for ten ticks, which does not know a lull from a balance. A rule waiting for what is left to move to be under a pixel rested 1.4 to 6 times later on every picture measured, and a looser speed froze pictures still visibly gliding; how long a shell glides is the forces' matter, and the measurement sets out what a round on them would have to decide.

A hand and the pacing (2026-11-22). The owner: "I notice that the 3D graph stops simulating rather quickly. It's efficient, which is awesome, but the one place I would want that responsiveness back is when I'm clicking and dragging an item and swinging the graph around with me." Two things held the picture back under a hand, both in `motionForce`'s paced call. A dragged sphere is moved from outside at every frame, and a call after such a move was held to one evaluation of the field, the rule that lets a newly entered piece be drawn first where it was placed; so a moving hand gave the motion one evaluation a frame, often only the reading of the forces again. Now only a sphere no hand holds counts as such a move. And a frame took at most one tick, while this repository's pinned picture gave a frame every 64 to 88 ms under a drag on a graphics card; while a hand holds a sphere a call now goes on through whole ticks for as long as its budget holds, up to `HAND_TICKS`, eight, a starting value for the owner's hand to judge. Nothing changes with no sphere in a hand, and the rest a release settles to is the field's as before. The unit test of the first was seen failing before the mend; the measurements of the same drag before and after are in [the drag's folder](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Screenshots/drag-live/README.md).

A drag swings what it holds (decided 2026-11-23; tried from 2026-11-22 as Tuning's Drag beside holding every sphere toward where it stood, and chosen by the owner: "I like \"Swings\" a little bettter", after which the lever went). While a hand holds a sphere, `motionForce` brings the anchors of every sphere tied to it, by a pulling link or a chain of them (`tiedTo`, found once for a hold), to where those spheres stand at each call, so that the tether pulls them nowhere and they follow by their ties; nothing else is touched, and on release the picture is held from where it lies, as after any drag. Both unit assertions of the pacing were seen failing behind a temporary switch that restored the old pacing, then the first mend alone, before it was removed; and the browser case failed on the old pacing at its first assertion, the dragged sphere itself having come 23 units when the forty moves were done ([the two values side by side](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Screenshots/drag-swings/README.md)).

A Display switch glides both ways (2026-12-02). On December 1 a switch's press came to keep an arrangement for each set of switches (`FilterPoseCache`): a press to a set already seen glides back to its arrangement over `FILTER_RETURN_STEPS` ticks, and a press to a set not yet seen ran the motion on screen, the staying spheres held by `FILTER_STAYING_TETHER`, 1.5, under a strength ramp. The owner, the next day: "no earthquake when _enabling_ a checkbox file tests, but the earthquake remains when unchecking that same checkbox". A tether of 1.5 against the drag of 0.2 is a spring with a damping ratio near 0.08: released when the hidden spheres' pull let go, each staying sphere overshot its new balance by some forty percent and rang for some forty frames, and the ramp, sixteen ticks against a ten-tick swing, did not prevent it. Now `wakeFilterToggle` runs the same motion ahead of the drawing, whole ticks within the frame's budget and nothing written back, until it is still (at most `FILTER_AHEAD_TICKS`), and the spheres then glide there as they glide back, so that a press and its press back are one path walked either way; the ramp went. Run until still, that left the picture still for up to seven seconds in the whole repository's picture, which the coordinator ruled worse than the ringing, since cause and effect come apart. So, the same day: the run ahead is cut at `FILTER_AHEAD_MS`, 150 ms, the spheres glide to where it got and the rest plays on screen; each staying sphere is given the drag that damps critically its tether and its springs together (`dampingDrag`, `FILTER_STAYING_DAMPING`), so that it cannot ring on screen either; the newcomers keep the motion's own drag (damped too, they crowded the staying spheres for longer, 16.9 px beyond rest against 7.9, and took 19 s to be still ahead); and a switch's newcomers enter in pieces again, as the reveal's rule asks. The numbers before and after, over three subjects, three hops, the whole repository and three switches, are in [the probe](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-02/Probes/kind-switch-off/README.md); both unit cases of that day were seen failing on the code before the mend.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Shared 3D Local Map layout model: sphere and shell radii, coupling-weighted
spring lengths, placement of newly entering nodes, force-field assembly, and
the stillness-driven easing loop used both in the browser and headlessly.

Moves nodes through `SpatialField` at a steady strength instead of D3's
cooling clock, settling only when the largest per-tick step stays below
visible motion across consecutive ticks.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `SpatialNode` {#symbol-spatialnode}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L30)
- Extends: `SimulationNodeDatum`

##### `SpatialNode` — Summary
The documented interface and mutable position of a file, or of a directory hub, in the spatial layout.

#### `isDocumentNode` {#symbol-isdocumentnode}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L50)

##### `isDocumentNode` — Summary
Whether a node is a document (`document` or `related-doc`), drawn because a document switch is on.

#### `symbolCountOf` {#symbol-symbolcountof}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L57)

##### `symbolCountOf` — Summary
How many public symbols a file exposes: the count it carries, or its names counted. A count that is not a number of
symbols, as a broken or hostile history file can carry, is none, so that one bad value cannot give a sphere a size the
motion refuses and stop the picture (2026-10-21).

#### `SpatialLink` {#symbol-spatiallink}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L63)
- Constraints: [`SpatialNode`](#symbol-spatialnode)

##### `SpatialLink` — Summary
One undirected file pair; count is the number of documented references in either direction.

#### `spatialNodeValue` {#symbol-spatialnodevalue}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L91)
- Parameters: `node`: [`SpatialNode`](#symbol-spatialnode); `tuning`: [`ForceGraphTuning`](../types.ts.mdmd.md#symbol-forcegraphtuning)

##### `spatialNodeValue` — Summary
Sphere volume in baseline units. Files grow with their exposed symbols; every directory is the same four-unit
junction, independent of depth, contents and symbol scaling. This is the moderate uniform marker of the October 24
comparison, reaffirmed November 1: hierarchy is carried by containment, not by large ancestors covering their children.

A document is the same four-unit marker (2026-11-27). It offers no symbols, so by the files' rule it was the least
sphere there is, a file with none: with Show Related Docs on, `types.ts` at one hop drew its seven documents 3.0 to
4.8 px in radius, and the root, looking for them, found none (Turn 10 of that day's record). A document is not on the
symbols' scale at all, as a folder is not, so it takes the folders' size, which the key says of both.

#### `filesRadius` {#symbol-filesradius}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L99)

##### `filesRadius` — Summary
The radius of so many files' volume, each a file with no symbols: the cube root of the count times that file's radius.
A wrapped island's seed keeps this much room beside a wrapper's padding (2026-11-05).

#### `SHELL_PACKING` {#symbol-shell_packing}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L111)

##### `SHELL_PACKING` — Summary
The share of a shell's volume its files' padded spheres fill (2026-11-06): about as densely as spheres of mixed sizes
pulled apart inside a ball settle, so that a shell's own files fit within it apart. A shell's subdirectories' balloons,
each this rule's size, fill it whole together and overlap a little where they are all it holds.

#### `shellRadiusOf` {#symbol-shellradiusof}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L124)

##### `shellRadiusOf` — Summary
A directory shell's radius from its files' spheres' radii, its true size (2026-11-06): the volume of its files, each
sphere in a wrapper's padding, at the packing's density. It is the size its skin is drawn at and the room in which a
pop releases its files and its subdirectories' shells, each subdirectory's shell its own files' radius by the same
rule. The owner found the shells of November 5 drawn far smaller than what burst out of them, "a vast difference
between the skinned mesh and what emerges from it on click" (Turn 3 of the November 6 record, linked from this file's
Live Doc): their bodies were the files' volume alone, with no padding and no symbols, measured to rest faster on this repository's
picture pinned on `forceGraphView.ts` (924 frames at two and a half times that size against 334 with no shells). The
cost was not the size itself but the stiffness of a large body's contacts, which held every tick of the picture to two
substeps; a shell is now soft (`SHELL_SOFTNESS`) and born outside the mass (`placeNewSpheres`).

#### `shellRadius` {#symbol-shellradius}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L133)
- Parameters: `tuning`: [`ForceGraphTuning`](../types.ts.mdmd.md#symbol-forcegraphtuning)

##### `shellRadius` — Summary
A directory shell's radius, its true size, from its files as the tuning sizes them (`shellRadiusOf`).

#### `SHELL_SOFTNESS` {#symbol-shell_softness}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L147)

##### `SHELL_SOFTNESS` — Summary
How hard a shell pushes back on a sphere closer than their clearance, as a share of what two files do (2026-11-06): a
balloon gives. The motion's tick is one step while the stiffest sphere's stiffness stays under eight; a contact adds
twice the collision's stiffness, six, so that one light contact on a shell wired by springs worth more than two split
every tick of this repository's pinned picture in two (560 evaluations of the field to rest against 326 with no shells,
in the headless twin). At a third, a contact adds two, 383; but once the Live Docs were regenerated, three files rested
against `engine/src` and took it past eight again (650 against 314). At a sixth, a contact adds one, and a shell wired
like `engine/src` may rest against six (355 and 430 evaluations, before and after). The cost: a hub file pressed
between a shell and the mass sinks through the collision's five-unit gap and up to a unit past the skin.

#### `spatialNodeRadius` {#symbol-spatialnoderadius}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L159)
- Parameters: `node`: [`SpatialNode`](#symbol-spatialnode); `tuning`: [`ForceGraphTuning`](../types.ts.mdmd.md#symbol-forcegraphtuning)

##### `spatialNodeRadius` — Summary
Actual sphere radius, shared by rendering, collision clearance and the command's report; a shell's is its body's, or,
told only how many files it holds, that of so many files with no symbols.

#### `spatialLinkDistance` {#symbol-spatiallinkdistance}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L168)
- Parameters: `link`: [`SpatialLink`](#symbol-spatiallink); `tuning`: [`ForceGraphTuning`](../types.ts.mdmd.md#symbol-forcegraphtuning)

##### `spatialLinkDistance` — Summary
More coupling reduces the desired surface gap with diminishing returns, without changing the node-size meaning; a link
that carries its own rest length, a structure spoke from its hub's packing (2026-11-08), keeps that.

#### `MemberLift` {#symbol-memberlift}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L195)

##### `MemberLift` — Summary
A member of a hand or a plate of the structure layout held in front of its hub (2026-12-02, `structureSpokes`): the
member, its hub, the hub's parent the formation faces away from, and the member's place in the hub's frame, z away
from the parent. The motion holds its height in front of the hub, z, by a lift (`FieldLift`) as hard as the member's
spoke holds its length.

#### `linkPulls` {#symbol-linkpulls}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L208)
- Parameters: `layout`: [`SpatialLayout`](../types.ts.mdmd.md#symbol-spatiallayout)

##### `linkPulls` — Summary
Which links pull in a layout: documented references place files by their analyzed connections, containment places
them by their declared directories. The other kind stays in the data to be drawn on demand and moves nothing. A
document's citation of a file pulls by the tuning's lever (`citedByPull`), which at zero leaves it drawn alone, so
that whether such a link should shape the picture can be seen before it is decided (the owner, 2026-10-22).

#### `framedOffset` {#symbol-framedoffset}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L219)
- Returns: [`Placed`](#symbol-placed)
- Parameters: `at`: [`Placed`](#symbol-placed); `hub`: [`Placed`](#symbol-placed); `parent`: [`Placed`](#symbol-placed)

##### `framedOffset` — Summary
A place given in a hub's frame, its z leading away from the hub's parent, turned into the picture's (2026-12-02): the
offset from the hub along the line from `parent` through `hub`, and across it by two directions square to it, chosen
from the picture's axes the same way every time. A hub standing where its parent stands leaves the place unturned.

#### `springShare` {#symbol-springshare}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L234)

##### `springShare` — Summary
How hard a pulling link's spring pulls, as a share of a reference's: the tuning's lever for a document's citation, one for the rest.

#### `Placed` {#symbol-placed}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L239)

##### `Placed` — Summary
A point the simulation placed, or the carry did.

#### `PlaceableNode` {#symbol-placeablenode}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L242)
- Extends: [`SpatialNode`](#symbol-spatialnode)

##### `PlaceableNode` — Summary
What the placement of a new sphere reads of a node beside its position: for a hub its directory, for a file its path.

#### `seededDirection` {#symbol-seededdirection}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L249)
- Returns: [`Placed`](#symbol-placed)

##### `seededDirection` — Summary
A unit vector seeded by the id, the same on every machine, so that a born sphere's direction is reproducible headlessly.

#### `placeNewSpheres` {#symbol-placenewspheres}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L305)
- Parameters: `tuning`: [`ForceGraphTuning`](../types.ts.mdmd.md#symbol-forcegraphtuning); `layout`: [`SpatialLayout`](../types.ts.mdmd.md#symbol-spatiallayout); `node`: `N`
- Constraints: [`PlaceableNode`](#symbol-placeablenode)

##### `placeNewSpheres` — Summary
Where the spheres new to the picture start, read from the spheres that already stand somewhere (the carry of ticket C2
of the change-over-time plan): a hub new to the picture starts at the centroid of its placed members, at every depth; any
other new sphere starts beside what it is wired to by a pulling link, its hub in the structure layout or the files it
references in the connections layout, at the mean of those neighbours plus the spring's rest length in a direction seeded
by its id, so that nothing erupts from the origin, where D3 would otherwise seat it. A chain of new spheres is placed one
after another. A sphere with nothing placed to start from, a lone file or the first sphere of an island, is born on the
outside of the picture (2026-11-02): at the radius of the largest placed group, its farthest sphere from the origin,
plus a spring's length, in its seeded direction; before, D3 seated it on a spiral around the origin, inside the
mass, at most some hundred units out, and it spent the settle pushing its way through what had already settled, so that
the owner could not find the islands and orphans ("Nice little stars -- or maybe a kuiper belt -- of orphans"). An
island's first sphere is born there and its members are placed beside it as they enter, so the island is born outside
as a whole. A directory shell is born outside the mass on the side of what it is wired to (2026-11-06, below). A
child of the structure layout that `spokeOf` places about its hub, from the packing of the hub's bubble (2026-11-08,
`structureSpokes`), is born there once its hub is placed, where its spoke is at rest. The nodes are not changed; the
result is the start of each sphere placed here.

#### `springStrength` {#symbol-springstrength}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L444)
- Parameters: `edge`: `L`; `links`: `L`[]
- Constraints: [`SpatialNode`](#symbol-spatialnode), [`SpatialLink`](#symbol-spatiallink)

##### `springStrength` — Summary
The strength of each spring: count-weighted, sub-linear degree-normalized pull times `linkStrength` (2026-11-25).
Pure `1 / min(degA, degB)` starved high-degree architectural partners relative to 1-reference leaves, inverting radial
layout; weighting by `1 + 0.8 * log2(count)` over `min(degA, degB)^0.65` pulls multi-reference partners inward while
letting single-reference leaves float outward cleanly. Counts come from pulling links, once per set.

#### `MOTION` {#symbol-motion}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L470)
- Returns: [`MotionSettings`](./forceGraphPhysics.ts.mdmd.md#symbol-motionsettings)

##### `MOTION` — Summary
The motion's step and drag: the probe's smooth control, which the owner found "quite natural" (2026-10-19).

#### `COLLISION_STIFFNESS` {#symbol-collision_stiffness}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L473)

##### `COLLISION_STIFFNESS` — Summary
How hard two spheres closer than their clearance push apart, per unit of overlap.

#### `STILL_FRACTION` {#symbol-still_fraction}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L489)

##### `STILL_FRACTION` — Summary
The largest move of a tick, as a share of the picture's diagonal, at or under which the spheres count as still: a
speed under what the eye follows. A picture framed whole at 1,440 by 900 draws a pixel at about a thousandth of its
diagonal, so this is some 0.02 to 0.03 px a tick, under 2 px a second at sixty frames (measured November 16, 2026, on
the estate's seed click and directory opening and this repository at one hop). Held for `QUIET_TICKS`, it has fired
within 4 to 20 frames of the picture coming within a pixel of where it rests.

It judges a speed, not what is left to travel, and so it does not know a lull from a balance. On the estate's seed
click the directory shells glide off shallow balances one after another, some gathering speed, and the rule fires in a
lull from which a shell would glide 87 px further over some six thousand ticks if the motion ran on; that slowness is
the forces' matter, not the rule's. A rule that waited until what is left to move were under a pixel rested 1.4 to 6
times later on the pictures measured, and a looser speed froze pictures still visibly gliding, 88 px from where they
rest on the seed click at 10⁻⁴ (`AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-16/Screenshots/motion-rest/README.md`).

#### `QUIET_TICKS` {#symbol-quiet_ticks}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L492)

##### `QUIET_TICKS` — Summary
How many ticks in a row the largest move must stay at or under `STILL_FRACTION` before the easing ends.

#### `ARRIVING_FRAMES` {#symbol-arriving_frames}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L506)

##### `ARRIVING_FRAMES` — Summary
While the 3D picture arrives after an act a person asked for (a change of what is shown, or of the forces), the motion
takes a larger part of each frame (2026-12-03), which `arrivingBudget` gives: at least what the drawing itself takes,
so that the picture draws at least half the frames a second it would; at least what keeps it drawing
`ARRIVING_FRAMES` frames a second where the drawing is quick; never more than `ARRIVING_CEILING`. Rationed to a fixed
ten milliseconds, the whole repository's picture after Whole (1,446 spheres, some 440 substeps of some 20 ms each to
reach its places) arrived in 21 to 44 s on a graphics card and would have taken some 11 minutes where WebGL is drawn
in software, at a frame and a half a second; the owner, of that press: "it takes a while for things to properly move
into their places". The motion is the same motion, substep for substep, and turns back no more often; only more of
it is taken in each frame. Arrived (`ARRIVED_PACE`), the motion goes back to its ten milliseconds, so that the last
approach to rest is as calm as before.

#### `ARRIVING_CEILING` {#symbol-arriving_ceiling}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L508)

##### `ARRIVING_CEILING` — Summary
The most milliseconds of a frame the motion takes while the picture arrives, however slow the drawing.

#### `ARRIVED_PACE` {#symbol-arrived_pace}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L514)

##### `ARRIVED_PACE` — Summary
The pace under which a picture has arrived: the last tick's largest move as a share of the picture's diagonal
(`MotionForce.pace`). Measured on Whole over the owner's picture, it ends the larger share within ten substeps of every
sphere standing within 3 px of where it comes to rest (2026-12-03).

#### `motionFrameBudget` {#symbol-motionframebudget}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L522)

##### `motionFrameBudget` — Summary
The milliseconds of a frame the motion takes: the arriving share while the picture arrives after an act, and the frame
budget otherwise and whenever a hand is on the picture, holding a sphere or turning the camera, whose frames are the
hand's ("Manual camera gestures take control"). An orbit during the arrival drew 13.6 frames a second under the
arriving share against 23.9 once arrived, on the owner's picture after Whole on a graphics card (2026-12-03).

#### `arrivingBudget` {#symbol-arrivingbudget}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L527)

##### `arrivingBudget` — Summary
The milliseconds of a frame the motion takes while the picture arrives, from the drawing's own milliseconds a frame.

#### `UNFOLDED_FRACTION` {#symbol-unfolded_fraction}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L540)

##### `UNFOLDED_FRACTION` — Summary
The largest move of a tick, as a share of the picture's diagonal, under which a picture unfolding from nothing has
calmed and the tether takes hold where it stands, after the requested membership has entered. A tenth of a percent:
the original repository pictures passed it after about
210 to 250 ticks from the library's seed and are still some 140 ticks later; held from the seed, which is a ball a
hundredth of the picture's size, they would stay far too small (measured 2026-10-21). The same calm is when the Settle
Hold takes hold (2026-11-19).

#### `SpatialNodeWeights` {#symbol-spatialnodeweights}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L543)

##### `SpatialNodeWeights` — Summary
Optional per-node physical weights for mass-weighted Scan-root Flow overview (charge, gravity, and represented files).

#### `SpatialPolarityInput` {#symbol-spatialpolarityinput}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L550)
- Constraints: [`SpatialNode`](#symbol-spatialnode)

##### `SpatialPolarityInput` — Summary
Optional 3D Flow polarity input passed into {@link spatialFieldOf} and {@link easeSpatialLayout}.

#### `MAX_DIRECTED_CURVATURE` {#symbol-max_directed_curvature}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L560)

##### `MAX_DIRECTED_CURVATURE` — Summary
Maximum total per-node incident directed-hinge curvature per unit mass (`sum(2 * k_e) / mass`, 2026-12-08):
preserves full directed vertical ordering on normal chains, trees, and macro shells while preventing high-degree
hubs (`types.ts`, `forceGraphView.ts`, etc.) from accumulating O(deg) extra curvature and multiplying Verlet substeps.

#### `spatialFieldOf` {#symbol-spatialfieldof}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L569)
- Returns: [`SpatialNodeWeights`](#symbol-spatialnodeweights), [`SpatialField`](./forceGraphPhysics.ts.mdmd.md#symbol-spatialfield)
- Parameters: `tuning`: [`ForceGraphTuning`](../types.ts.mdmd.md#symbol-forcegraphtuning); `layout`: [`SpatialLayout`](../types.ts.mdmd.md#symbol-spatiallayout); `node`: `N`; `polarity`: [`SpatialPolarityInput`](#symbol-spatialpolarityinput)
- Constraints: [`SpatialNode`](#symbol-spatialnode)

##### `spatialFieldOf` — Summary
The field of a picture: its spheres' radii, a spring on each link that pulls in the layout with the rest length and
strength ruled above, and the tuning's repulsion with its reach and approximation, gravity, collision gap and tether.
Links whose ends are not among the nodes are left out, as D3 would refuse them. A sphere's radius in the field is its
own, or the larger that `clearance` asks for it: a wrapped group's seed keeps the room its wrapper takes (2026-11-05).
A directory shell's contacts are soft (`SHELL_SOFTNESS`, 2026-11-06); a picture without shells is the field it was.

#### `shellMass` {#symbol-shellmass}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L813)

##### `shellMass` — Summary
A sphere's mass in the field (2026-11-07, third round): a file's is one, a directory shell's the cube root of the files
it holds, as a ball of them is wide. Weighed so, a large shell's many contacts and wires no longer shorten every tick's
step: this repository's reference picture took 351 evaluations of the field to rest in the headless twin, against
570 without weight and 392 with the wrappers off. Weighed in proportion to the files it holds, the shell crept, held
back by a drag that takes the same share of every sphere's speed: 650 evaluations, and 390 at the square root.

#### `MotionStart` {#symbol-motionstart}
- Type: type
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L822)

##### `MotionStart` — Summary
How a motion begins: held from where the spheres stand, for a change of what is shown or a hand, so that the picture
keeps a person's bearings; or unfolding freely until it calms and held there, for a first picture, a layout or new
forces, which rearrange the whole and leave the old places no reference.

#### `FILTER_STAYING_TETHER` {#symbol-filter_staying_tether}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L825)

##### `FILTER_STAYING_TETHER` — Summary
Staying-sphere tether strength (scaled by mass) during an uncached pure Display filter toggle (2026-12-01).

#### `FILTER_STAYING_DAMPING` {#symbol-filter_staying_damping}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L833)

##### `FILTER_STAYING_DAMPING` — Summary
The damping ratio of a staying sphere during a Display switch (2026-12-02): one, critical, so that it comes to its
new balance in the fewest swings' worth of ticks without passing it. Under the motion's own drag its tether was a
bell, a ratio near 0.08 (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-02/Probes/kind-switch-off/README.md`).
Damped for its tether alone, a hub held by many springs as well still passed its balance (by 1.0 of a picture 1,200
across, in the unit scene modelled on `types.ts`); damped for its tether and its springs together, by 0.04.

#### `dampingDrag` {#symbol-dampingdrag}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L841)

##### `dampingDrag` — Summary
The drag that gives a sphere held by a pull of `stiffnessPerMass` (the pull's strength per unit of distance over the
sphere's mass) the damping ratio `ratio` at the motion's `strength`. The motion's acceleration is the strength times
the force over the mass, so the pull alone swings at the square root of `strength * stiffnessPerMass` per unit of
time, and the drag that damps it critically is twice that.

#### `FILTER_RETURN_STEPS` {#symbol-filter_return_steps}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L848)

##### `FILTER_RETURN_STEPS` — Summary
Ticks a Display switch's glide takes, one a frame, to the arrangement for the new set of switches: back to a cached
one (`wakeFilterReturn`), or to the one the motion has just found ahead of the drawing (`wakeFilterToggle`).

#### `FILTER_AHEAD_MS` {#symbol-filter_ahead_ms}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L856)

##### `FILTER_AHEAD_MS` — Summary
The most milliseconds the motion runs ahead of the drawing, from its first call, to find the arrangement for a new
set of Display switches (2026-12-02): about the limit under which a response reads as immediate. A picture not still
by then glides to where it got, and its motion goes on from there on screen, its staying spheres critically damped, so
that they cannot ring. Headlessly, with no budget, it runs ahead until still, or `FILTER_AHEAD_TICKS`. One rule both
ways: the first OFF in the whole repository's picture, cut so, moved at 240 ms against 470 ms run to stillness.

#### `FILTER_AHEAD_TICKS` {#symbol-filter_ahead_ticks}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L861)

##### `FILTER_AHEAD_TICKS` — Summary
The most ticks the motion runs ahead in one call with no budget, as headlessly, where no clock cuts it: a single call
takes the whole run ahead, and a picture that never fell still would hold it for ever. Past it, it is cut as above.

#### `FILTER_AHEAD_BUDGET_SHARE` {#symbol-filter_ahead_budget_share}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L867)

##### `FILTER_AHEAD_BUDGET_SHARE` — Summary
The share of a frame's budget the motion running ahead may take at a call (2026-12-02). Nothing on screen moves
while it runs, so it may take more than the motion on screen; what it costs is a hover's or a click's answer coming
that much later for at most `FILTER_AHEAD_MS`.

#### `FILTER_POSE_CACHE_LIMIT` {#symbol-filter_pose_cache_limit}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L869)

##### `FILTER_POSE_CACHE_LIMIT` — Summary
Maximum `(scopeKey, filterKey)` settled poses retained in `FilterPoseCache` before LRU eviction.

#### `smoothstep` {#symbol-smoothstep}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L872)

##### `smoothstep` — Summary
Cubic Hermite smoothstep on [0, 1]: zero slope at both ends, monotone with no overshoot.

#### `FilterPoseCache` {#symbol-filterposecache}
- Type: class
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L882)

##### `FilterPoseCache` — Summary
Bounded LRU cache of settled 3D positions keyed by `(scopeKey, filterKey)` (2026-12-01): remembers the equilibrium
of each Display-filter combination for the active question so toggling a kind OFF and back ON returns to the exact
prior arrangement (0.0 px round-trip drift). Cleared on drag or layout/force tuning changes.

#### `MotionForce (interface)` {#symbol-motionforce-interface}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L932)
- Extends: `Force`
- Constraints: [`SpatialNode`](#symbol-spatialnode)

##### `MotionForce (interface)` — Summary
The one force that moves the 3D picture, with what the page asks of it.

#### `MotionSource` {#symbol-motionsource}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L970)
- Constraints: [`SpatialNode`](#symbol-spatialnode)

##### `MotionSource` — Summary
What the motion force reads at every tick.

#### `HAND_TICKS` {#symbol-hand_ticks}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L1013)

##### `HAND_TICKS` — Summary
The most whole ticks one paced call takes while a hand holds a sphere (2026-11-22), within the call's budget: the
owner asked for the forces to be live "when I'm clicking and dragging an item and swinging the graph around with me".
One tick a frame is the motion's pace at sixty frames a second; this repository's pinned picture gave a frame every 64
to 88 ms under a drag on a graphics card and some 290 ms on a slowed machine, four to eighteen frames' worth, so the picture came
after the hand that many times slower than it settles. Eight is a starting value for the owner's hand to judge.

#### `motionForce (function)` {#symbol-motionforce-function}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L1036)
- Returns: [`MotionForce`](#symbol-motionforce-interface)
- Parameters: `source`: [`MotionSource`](#symbol-motionsource)
- Constraints: [`SpatialNode`](#symbol-spatialnode)

##### `motionForce (function)` — Summary
D3's simulation drives the ticks, this force does all the moving (2026-10-21). Each tick it reads the spheres where they
stand, since the carry of a change and a hand move them between ticks, holds every sphere D3 has fixed (`fx`, a hand's
drag), steps the damped motion through the field at the source's strength, writes the positions back and zeroes D3's
velocities, so that D3's own integration adds nothing. A sphere keeps its velocity and its anchor by id when the field is
built again. A picture that has never moved unfolds first. Alpha is ignored: the easing has no schedule, and ends when
the tether holds and the largest move of a tick has stayed under `STILL_FRACTION` of the picture's diagonal for
`QUIET_TICKS` ticks with no sphere held by a hand. With a budget from the source, a call takes a part of a tick, as
many spheres of evaluation as the last part's time suggests the budget allows, and the bookkeeping of a tick waits for
its last part (2026-10-28); the spheres are written back after every part, so the picture moves as the substeps land.

A Display switch is the exception (2026-12-01, 2026-12-02): once its newcomers are all in, its spheres glide, one step
a tick, to the arrangement for the new set of switches, which is either one cached when that set was last at rest or
one the motion finds by running ahead of the drawing, whole ticks within the budget, without writing a sphere back,
until it is still or `FILTER_AHEAD_MS` have passed; then the spheres glide to where it got and the rest plays on
screen. Each staying sphere is held by a tether of `FILTER_STAYING_TETHER`, seventy-five times the tuning's; under the
motion's own drag that was a bell (a damping ratio near 0.08) that overshot its new balance by some forty percent and
rang for some forty frames, so each is given the drag that damps critically its tether and its springs together
(`dampingDrag`), and comes to its balance in about a tenth of the ticks without passing it
(`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-02/Probes/kind-switch-off/README.md`).

#### `EaseOptions` {#symbol-easeoptions}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L1408)

##### `EaseOptions` — Summary
How a headless easing runs: its constant strength, how it begins, and the most ticks it may take.

#### `easeSpatialLayout` {#symbol-easespatiallayout}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphLayout.ts#L1437)
- Parameters: `tuning`: [`ForceGraphTuning`](../types.ts.mdmd.md#symbol-forcegraphtuning); `layout`: [`SpatialLayout`](../types.ts.mdmd.md#symbol-spatiallayout); `_unnamed_`: [`EaseOptions`](#symbol-easeoptions)

##### `easeSpatialLayout` — Summary
Ease a picture headlessly as the page does: D3's simulation seats the spheres without a position, as the library does,
resolves the links and drives the ticks, and the motion force moves the spheres at the strength given until they are
still or `maxTicks` have passed. The picture is the page's (2026-10-31): what was asked about and its hops around it,
with the seeds of the groups the hops do not reach, or the start where nothing was asked, the archipelago in the
connections layout and the root with its hops in the structure layout (2026-11-02); a whole picture is asked for as
members. It enters in pieces as the page reveals it (2026-10-28): the first piece, the first layer of the order,
warmed for the hidden ticks the page gives its first picture, then a share of the whole at every tick so that the
whole is in within the tuning's frames, each sphere placed beside what holds it as it enters. A first picture unfolds
(the default); a change carried from a still picture is held from where its spheres stand. Inputs are not mutated;
the result says whether the picture came to rest, over the spheres shown.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `d3-force-3d` - `Force`, `SimulationNodeDatum`, `forceSimulation`
- [`graph-helpers.isDocumentArchetypeLike`](../graph-helpers.ts.mdmd.md#symbol-isdocumentarchetypelike)
- [`types.ForceGraphTuning`](../types.ts.mdmd.md#symbol-forcegraphtuning) (type-only)
- [`types.SpatialLayout`](../types.ts.mdmd.md#symbol-spatiallayout) (type-only)
- [`types.isCodeArchetype`](../types.ts.mdmd.md#symbol-iscodearchetype)
- [`forceGraphNodeScale.NodeScaleReference`](./forceGraphNodeScale.ts.mdmd.md#symbol-nodescalereference) (type-only)
- [`forceGraphNodeScale.nodeScaleValue`](./forceGraphNodeScale.ts.mdmd.md#symbol-nodescalevalue)
- [`forceGraphPhysics.FieldDirectedEdge`](./forceGraphPhysics.ts.mdmd.md#symbol-fielddirectededge) (type-only)
- [`forceGraphPhysics.FieldPolarity`](./forceGraphPhysics.ts.mdmd.md#symbol-fieldpolarity) (type-only)
- [`forceGraphPhysics.MotionSettings`](./forceGraphPhysics.ts.mdmd.md#symbol-motionsettings) (type-only)
- [`forceGraphPhysics.MotionTick`](./forceGraphPhysics.ts.mdmd.md#symbol-motiontick) (type-only)
- [`forceGraphPhysics.SpatialField`](./forceGraphPhysics.ts.mdmd.md#symbol-spatialfield)
- [`forceGraphPhysics.SpatialMotion`](./forceGraphPhysics.ts.mdmd.md#symbol-spatialmotion)
- [`forceGraphPhysics.diagonalOf`](./forceGraphPhysics.ts.mdmd.md#symbol-diagonalof)
- [`forceGraphPolarity.DEFAULT_DOOR_PULL`](./forceGraphPolarity.ts.mdmd.md#symbol-default_door_pull)
- [`forceGraphPolarity.FLOW_POLARITY_PRESETS`](./forceGraphPolarity.ts.mdmd.md#symbol-flow_polarity_presets)
- [`forceGraphPolarity.FlowPolaritySettings`](./forceGraphPolarity.ts.mdmd.md#symbol-flowpolaritysettings) (type-only)
- [`forceGraphPolarity.MAX_DOOR_PULL`](./forceGraphPolarity.ts.mdmd.md#symbol-max_door_pull)
- [`forceGraphPolarity.SpatialNodePolarity`](./forceGraphPolarity.ts.mdmd.md#symbol-spatialnodepolarity) (type-only)
- [`forceGraphPolarity.characteristicFieldRadius`](./forceGraphPolarity.ts.mdmd.md#symbol-characteristicfieldradius)
- [`forceGraphReveal.REVEAL`](./forceGraphReveal.ts.mdmd.md#symbol-reveal)
- [`forceGraphReveal.RevealAttention`](./forceGraphReveal.ts.mdmd.md#symbol-revealattention) (type-only)
- [`forceGraphReveal.RevealSettings`](./forceGraphReveal.ts.mdmd.md#symbol-revealsettings) (type-only)
- [`forceGraphReveal.nextRevealCount`](./forceGraphReveal.ts.mdmd.md#symbol-nextrevealcount)
- [`forceGraphReveal.revealLayers`](./forceGraphReveal.ts.mdmd.md#symbol-reveallayers)
- [`forceGraphScope.StartableNode`](./forceGraphScope.ts.mdmd.md#symbol-startablenode) (type-only)
- [`forceGraphScope.defaultHops`](./forceGraphScope.ts.mdmd.md#symbol-defaulthops)
- [`forceGraphScope.spatialScope`](./forceGraphScope.ts.mdmd.md#symbol-spatialscope-function)
- [`forceGraphScope.startHops`](./forceGraphScope.ts.mdmd.md#symbol-starthops)
- [`forceGraphScope.startOf`](./forceGraphScope.ts.mdmd.md#symbol-startof)
- [`directory-state.under`](./localView/directory-state.ts.mdmd.md#symbol-under)
<!-- LIVE-DOC:END Dependencies -->
