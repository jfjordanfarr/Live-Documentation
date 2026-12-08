# `packages/explorer/src/client/views/forceGraphPhysics.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/forceGraphPhysics.ts`
- File Bytes: 73056
- Generated At: 2026-12-08T20:42:23.523Z

## Authored
### Purpose
The motion of the 3D Local Map, the same in the browser and headlessly: the picture's forces written as one energy; a field whose forces are that energy's slope when its repulsion is summed over every pair, and which sums the repulsion through an octree when the tuning's approximation asks it to; an evaluation of the field that can be taken in steps spread across animation frames; and a damped motion through the field that eases at a constant strength and comes to rest.

### Notes
`SpatialField` holds a spring on each pulling link toward its rest length, the repulsion of every sphere on every other (charge over distance, linear inside one unit, offset to meet zero at a bounded reach), a gravity toward the origin, an overlap penalty for spheres closer than their clearance, and a tether pulling each sphere toward an anchor. Every spring pulls its two ends equally and oppositely along the line between them as they stand. D3's spring, which this replaced, shares a pull unequally by its ends' link counts and aims it at where the spheres are about to be, and a picture under it at a constant strength never stopped moving ([the easing probe of 2026-10-19](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-19/Probes/easing/README.md)). At approximation zero the repulsion is summed over every pair exactly, in a stable order. Each first end’s running force stays local until its row is complete, avoiding repeated array writes without changing arithmetic order. Potential energy is evaluated and cached when read, against a snapshot of that reading’s positions and anchor. The browser uses motion and overlap readings without paying for a logarithm on every pair; the diagnostic energy remains available from the same field calculation. The earlier 13–23 ms measurements at 846–1,130 spheres predate this October 23 optimization.

The approximation (2026-10-28). The T3 bundle's 3D view froze the day before: one exact evaluation of its 21,720 spheres took 2.2 seconds and the first tick fifteen of them (the diagnosis in `AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-27/Probes/t3-code/3d-startup.md`). The owner decided that an approximation may be the field's default with the exact sum kept as the oracle, and named the lever `approximation` for what it adds, so that zero means none of it. Above zero the field builds an octree over the spheres at every evaluation ([`forceGraphOctree.ts`](forceGraphOctree.ts.mdmd.md)) and walks it once per sphere by Barnes and Hut's rule: a cell wholly beyond the reach is skipped; a cell that does not hold the sphere, lies wholly within the reach and whose box's largest side is less than the approximation times its distance pushes as all its spheres would from their centre of charge; any other cell is opened, a leaf to its spheres one by one. So a sphere never pushes itself, two at one point part as the exact loop parts them, and the reach cuts sphere by sphere where a cell straddles it. The overlaps are found through the same tree exactly, each sphere's search reaching as far as its radius, a cell's largest radius and the gap, and are summed in the exact loop's order of pairs, so that the overlaps and, without repulsion, every force are the exact loop's to the last digit. The stiffness reading keeps its meaning, a cell taken whole counting as its spheres at its centre, and the energy is approximated the same way, each pair counted from both of its ends and halved. Approximated, the field is no longer exactly an energy's slope: through it the energy can rise in a tick, by a few hundred-thousandths of itself in the motion's tests, while it falls overall.

A drag per sphere (2026-12-02). `SpatialMotion` may take a drag for each sphere beside a tether for each (`anchorWithTethers`), in place of the settings' one; `anchorHere` and `release` let both go. The 3D map's Display switch holds the spheres it keeps by a tether seventy-five times the tuning's, and under the motion's own drag that was a bell that overshot and rang; given the drag that damps critically their tether and springs together, they come to the same balance without passing it, since drag changes the path and not where the forces balance ([the probe](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-02/Probes/kind-switch-off/README.md)).

What each setting costs was measured the same day in [the lab's run report](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-28/Probes/approximation/README.md). The rule's sharp threshold makes the approximated forces jump wherever a cell's ratio crosses it, and at large settings the jumps keep the spheres moving: at 0.9 and 1.2 three of the four pictures of this repository and the estate never came to rest in 5,000 ticks, against 218 to 548 for the exact field; at 0.7 one of 36 small test scenes did not; at 0.5 and below every picture and scene measured came to rest in about the exact field's ticks. A smoothed rule, blending a cell from taken whole to opened across a band below the threshold, let 0.9 come to rest on all four pictures in a prototype outside the source, at about twice the cost of each setting, and still left 1.2 restless on two; whether to adopt it is an open question for the owner, not the rule here.

Evaluation in steps (2026-10-28). The page must never hold the browser long enough to be offered its end, at any size, the owner's word of the same day, so an evaluation is `begin` (the checks, the springs and the tree), `step(from, to)` over consecutive runs of spheres from zero to the count (the exact loop's rows, or the overlaps by index and the repulsion in the tree's order), and `finish` (the approximated repulsion added, gravity, the tether, the greatest stiffness and the finite checks); `forces` is the three in one call, and the motion still calls it. How the spheres are divided between steps changes no number: the approximated repulsion is kept apart until the evaluation finishes, and every sum runs in one fixed order. A field holds one evaluation at a time, since its scratch is shared: beginning another ends the one before, whose steps then refuse to go on, and a later read of a reading's energy is evaluated in scratch of its own. At approximation zero the steps are the loop as it was to the last digit, forces, stiffness, overlaps and energy alike, in one call or divided anyhow; in one call it measured between five and fifteen percent slower than the loop before the split, at 5,000 spheres in runs interleaved with the old code on a shared machine, and no one difference of the split could be found to account for it.

`SpatialMotion` is damped velocity Verlet with fixed elapsed time and drag per outer tick (the layout module's 0.5 and 0.2, the probe's smooth control, which the owner found "quite natural"). There is no cooling schedule. The strength scales the forces, so that a lower strength eases the same field more gently to much the same rest; a field with several balanced arrangements may reach another of them by the gentler path. A sphere a hand holds stays where it is put and carries no velocity. The motion keeps the anchor the tether pulls toward, where the spheres stood when it began; `anchorHere` begins it again from where they stand, and `release` lets them unfold by the other forces alone, as a first picture does until it calms.

The outer tick is subdivided when the field is stiff. A many-leaf Structure hub could exceed fixed-step Verlet's stability limit even at ordinary spring settings, producing NaN coordinates that formerly counted as still ([the October 22 finding](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-22/Probes/3d-tuning/README.md), repaired during the [October 24 tuning pass](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-24/Probes/connections-tuning/layout-findings.md#integration-review-and-repair)). The field now accumulates a local upper bound on positive curvature during its existing pair pass: incident spring strengths, twice each active pair's positive radial repulsion/collision stiffness, gravity and an active tether. Substeps keep `step² × strength × stiffness` at most two, below the linear Verlet limit of four; an endpoint whose new contacts exceed that bound is retried with a smaller step. Partial steps leave five percent of the permitted time for smoothly increasing curvature, avoiding repeated retries at nearly identical endpoints. Each accepted step uses its own elapsed time for drag, and the tick still advances 0.5 in total. The stillness reading counts total travel through all accepted substeps, so an oscillation cannot look still merely by returning near its start. This is a local stiffness control, not an unconditional global guarantee across the repulsion's hard range cutoff. Coordinates, anchors, velocities, forces, stiffness and measured travel must remain finite; a failure throws before it can count as still.

The tether is what lets a large picture come to rest. Without it, measured on this repository on 2026-10-21, the tail of the motion is long journeys in directions nothing holds: in the connections layout half the spheres belong to no main piece, and lone files and islands travel a third of the picture round the shell where gravity and the main mass's push balance; in the structure layout whole branches swing about their joints, since a spring holds a distance and never an angle. Friction, a bounded reach and dashpots on the springs did not end them; a tether of 0.01 brought both layouts to rest in a few hundred ticks ([the work notes](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-21/2026-10-21.1.record.md#work-notes-what-moves-in-the-tail-this-repository-headless), the owner's choice in [Turn 5](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-21/2026-10-21.1.record.md#turn-5)).

A tick can be taken in parts (`SpatialMotion.advance`, 2026-10-28): each part evaluates the field over at most a budget of spheres, through the field's steps, and the tick completes when its time is spent; forces left stale by `refresh`, by a hand or by the tether taking hold, are read again in parts first, and the motion no longer reads the field in its constructor, so that a picture of 21,720 spheres is not held for an evaluation at every piece of its reveal. A call at another strength or with another sphere held drops the substep being tried and goes on with the time that is left. The numbers are the whole tick's however it is divided, which the tests hold part size by part size. This is the pacing the owner's standard asked for, that the page never reach the browser's offer to kill it ([Turn 4 of the October 28 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-28/2026-10-28.1.record.md#turn-4)): at the T3 bundle's full size the page's physics took a median 11.8 ms a frame and never more than 28.5 ms in headless Chromium, where before a tick held the thread for seconds ([the Turn 4 work notes](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-28/2026-10-28.1.record.md#turn-4-work-notes)).

In the [November 2 exploration pass](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/Summarized/2026-11-01.1.SUMMARIZED.md#turn-8), Group Separation added component-centroid gravity. Positive-strength springs define the components; a singleton is a component. For each member, gravity toward its component centroid is unchanged while gravity of that centroid toward the common origin is multiplied by one minus the separation. The potential keeps the same split, so exact repulsion still gives a conservative field. Zero preserves ordinary origin gravity and the stiffness bound stays valid. Settling uses physical sphere extents as well as center positions, avoiding a zero size reference for one isolated file.

The full gate during the [November 5 reading repair](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-04/2026-11-04.1.record.md#turn-9) exposed two slow existing physics tests. When both repulsion and collision stiffness are zero, exact evaluation now skips the inactive quadratic pair work while retaining each step's maximum spring stiffness and the normal completion checks. The bounded octree walk keeps its nearest-corner prune, but computes a cell's farthest corner only after the cell could pass the aggregate opening rule. Accepted cells, pair arithmetic and summation order are unchanged. Original/candidate force arrays and readings, including lazy energy, compare bit-for-bit across 48 bounded/unbounded, exact/approximated, coincident and partitioned-evaluation scenarios. The existing reference tests, coverage and deadlines remain intact; no force constant or approximation rule changed.

Since 2026-11-06 a field may take a softness for each sphere, a share of the collision's stiffness: two spheres closer than their clearance push apart as hard as the softer allows, in the energy, the forces and the stiffness alike, summed exactly or through the tree. A directory shell is soft ([`forceGraphLayout.ts`](forceGraphLayout.ts.mdmd.md)), since one light contact on a large shell held every tick of its picture to two substeps; without softness the field is the one it was, to the last digit ([the evidence](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-06/Screenshots/shell-mesh/README.md)).

Since 2026-11-07 a field may also take a mass for each sphere, one at the least: the motion moves a sphere by its force over its mass, and the field's stiffness reading counts each sphere's stiffness per unit of its mass, since what bounds the step is how fast a sphere can swing; gravity and the tether are still counted whole, which per unit of a heavy sphere's mass is more than enough. The forces are unchanged, so the picture still rests where they balance; without masses, or with every mass one, the motion is the one it was, to the last digit. A directory shell weighs the cube root of the files it holds ([`forceGraphLayout.ts`](forceGraphLayout.ts.mdmd.md)), so that the many contacts and wires of a large shell no longer split every tick ([the evidence](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-07/Screenshots/shell-faults/README.md)).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The motion of the 3D Local Map, the same in the browser and headlessly: one field of forces, conservative when its
repulsion is summed exactly, and a damped motion through it, which eases at a constant strength and stops when the
spheres are still, judged by their motion. An evaluation of the field can be taken in steps, so that the page can
spread one across animation frames and never hold the browser long enough to be offered its end (the owner, 2026-10-28).

The field is the picture's forces written as one energy: a spring on each pulling link toward its rest length, the
repulsion of every sphere on every other, a gravity toward the origin, an overlap penalty for spheres closer than their
clearance, a tether pulling each sphere toward where it stood when the motion began, and, for the members of a hand or
a plate of the structure layout, a lift holding each at its height in front of its hub (`FieldLift`, 2026-12-02). Its forces are the energy's slope, so every spring's pull is equal and opposite at its two ends
and is aimed along the line between them as they stand. D3's own spring, which this replaces, shares a pull unequally
by its ends' link counts and aims at where the spheres are about to be; a picture under it at a constant strength
never stops moving (the easing probe of 2026-10-19, `AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-19/Probes/easing/README.md`).

The repulsion is summed over every pair exactly when the field's `approximation` is zero, the oracle every faster sum is
measured against; above zero it is summed through an octree by Barnes and Hut's approximation (`forceGraphOctree.ts`),
which the 3D view of a large repository needs: on the T3 bundle of 2026-10-27, 21,720 spheres, one exact evaluation
took 2.2 seconds and the first tick fifteen of them (`AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-27/Probes/t3-code/3d-startup.md`), and
the owner decided on 2026-10-28 that an approximation may be the default with the exact sum kept as the oracle. The
overlaps are found exactly either way. An approximated field is no longer exactly an energy's slope, and its forces
jump where a cell's ratio crosses the opening threshold: at 0.9 and above most pictures measured never came to rest
(`AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-28/Probes/approximation/README.md`).

The motion is damped velocity Verlet with fixed elapsed time and drag per tick, subdivided when the field is stiff:
no cooling schedule or velocity reset. The drag removes energy as time passes. The owner found
this motion "quite natural" in the probe (2026-10-19, Turn 12 of that session) and asked for an easing that stops when
the picture is still, "by its motion and not by a clock" (2026-10-18).

The tether is what lets a large picture come to rest. Without it, a sphere attached to nothing, or a branch turning
about its joint, drifts in a direction no force holds, pushed sideways by the lumps of the rest, for thousands of ticks
on this repository; held to where it stood, it moves as far as the forces ask and stops (measured and chosen with the
owner, 2026-10-21, Turns 4 and 5 of that session). Its rest is not the field's own: a picture that moves again is let a
little further toward that, and the motion keeps a person's bearings by the same pull.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `FieldSpring` {#symbol-fieldspring}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphPhysics.ts#L39)

##### `FieldSpring` — Summary
One pulling link: the two spheres' indices, the rest length and the strength, as `forceGraphLayout.ts` rules them.

#### `FieldLift` {#symbol-fieldlift}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphPhysics.ts#L64)

##### `FieldLift` — Summary
A lift (2026-12-02): it holds a member `m` of a hub `h` at a `height` in front of the hub, measured along the line from
the hub's parent `p` through the hub, as a spring of `strength` would: its energy is `strength / 2 · (height now −
height)²`. With the member's spoke, which holds its distance from the hub, it holds the member in a hand or on a plate
facing away from the parent, and the formation turns with the hub's line to its parent. Its forces on the three
spheres sum to nothing. A height rather than an angle (tried first the same day): the angle's slope vanishes on the
axis, and the members nearest the axis of a plate of 128, pressed by the repulsion of the rest, passed through their hub
and rested behind it; a height's slope is the same everywhere, and the repulsion that stretches a hand spreads it
across rather than folding it back.

The height is read along the line from the parent to the hub over that line's length at rest, `line`, not its length
now: a·(h − p) / line. Read over its length now, a long arm on a short line turned the line as a long lever turns a
short one, its stiffness the square of their ratio, and while a chain of hands unfolded from its birth (a headless twin
of `packages/explorer/src/client` opened at one hop) a tick took 96 substeps where the ball's took 2, and the page's
picture did not rest in four minutes. Over the length at rest the stiffness is bounded by the arms' lengths over a
constant; a line stretched past its rest lowers the members a little, one pressed shorter raises them, and a height
meant in front of the hub stays in front of it.

#### `FieldDirectedEdge` {#symbol-fielddirectededge}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphPhysics.ts#L79)

##### `FieldDirectedEdge` — Summary
One conservative directed vertical ordering hinge on a code dependency (`up` uses `down`, 2026-12-08):
smooth C^1 one-sided quadratic potential `U = 0.5 * strength * max(0, height - (y_up - y_down))^2`.
Vanishes identically once `up` stands at least `height` above `down`, so dependency chains stack
monotonically upward into an emergent tree without ever stretching a wire past its spring rest length.

#### `FieldPolarity` {#symbol-fieldpolarity}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphPhysics.ts#L111)

##### `FieldPolarity` — Summary
Per-sphere apical/basal vertical polarity, per-edge directed vertical ordering hinges, and outward radial
X-Z reverse-gravity for 3D Flow (2026-12-07; revised 2026-12-08).

All four terms are strictly conservative scalar potentials centered per connected component:
- Internal Y-gravity scaling (`gravityYScale` / per-component `gravityYScales` in `(0, 1]`) relaxes vertical
  compression inside multi-layer connected components while keeping tiny satellites and inter-component translation
  gravity isotropic (preserving spherical Kuiper belts and preventing 1D vertical collapse on small pairs).
- Per-edge directed vertical ordering hinges (`directedEdges`): smooth C^1 one-sided potential
  `0.5 * k_e * max(0, h_e - (y_up - y_down))^2` on directed code edges (`up` uses `down`), with exact zero net
  force (`+k*q` on `up`, `-k*q` on `down`), exact Hessian bound `2 * k_e`, and zero force once `y_up - y_down >= h_e`.
- Weighted harmonic layer potential over polarized nodes `P_c = { i in c : vertical[i] != 0 }`:
  `U_vert = 0.5 * sum_c sum_{i in P_c} k_i * ((y_i - yBar_{P_c}) - H_i * vertical[i])^2`
  with `k_i = verticalStiffness * w_i * s_i * |vertical[i]|`. Neutral spheres (`vertical[i] = 0`, such as unit tests,
  docs, and assets) sit outside `P_c` and feel identically zero vertical polarity force (zero artificial downward
  drift from zero-net-force conservation), inverted seeds feel corrective torque, forces self-regulate to zero at
  each component's target layer height `±H_c`, and net vertical force over `P_c` is identically zero.
- Outward radial X-Z perimeter-envelope door pull (`0.5 * alpha_i * max(0, R_i - rho_i)^2`, where
  `rho_i = hypot(dx_i, dz_i, 0.12 * R_i)` relative to each component's X-Z centroid) pulls exterior doorway nodes
  and their attached dependency arms steadily outward toward each component's perimeter `R_i`, strictly smooth at
  the origin (`C^infinity` inside `R_i`), continuously vanishing at `rho_i >= R_i`, with bounded origin curvature
  (`<= 7.33 * alpha_i`) and exact zero net horizontal force per component.

#### `FieldSettings` {#symbol-fieldsettings}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphPhysics.ts#L143)

##### `FieldSettings` — Summary
The field's constants, read from the tuning.

#### `FieldReading` {#symbol-fieldreading}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphPhysics.ts#L167)

##### `FieldReading` — Summary
What one evaluation of the field found beside the forces.

#### `PairDirection` {#symbol-pairdirection}
- Type: type
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphPhysics.ts#L178)

##### `PairDirection` — Summary
A direction for two spheres that stand exactly together, the same on every machine (set by `forceGraphLayout.ts`).

#### `FieldEvaluation` {#symbol-fieldevaluation}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphPhysics.ts#L184)

##### `FieldEvaluation` — Summary
One evaluation of the field in steps, so that its work can be spread across animation frames and the page never holds
the browser long enough to be offered its end (the owner, 2026-10-28). `forces` is the three in one call.

#### `SpatialField` {#symbol-spatialfield}
- Type: class
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphPhysics.ts#L244)

##### `SpatialField` — Summary
The field over spheres at fixed indices. Positions and forces are flat arrays, x, y, z per sphere. At `approximation`
zero the repulsion is summed over every pair exactly, which costs the square of the spheres, and the field is
conservative: its forces are an energy's slope. Above zero the repulsion is summed through an octree built afresh at
every evaluation, at a cost nearer n log n, with an error that grows with the approximation; the overlaps are found
through the same tree exactly and summed in the exact loop's order. An evaluation is the springs and the tree, then the
spheres in steps, then gravity and the tether (`begin`); `forces` takes it in one call. A field is made for one set of
spheres.

#### `MotionSettings` {#symbol-motionsettings}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphPhysics.ts#L946)

##### `MotionSettings` — Summary
The motion's constants: the step of time per tick and the drag per unit of time.

#### `MotionTick` {#symbol-motiontick}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphPhysics.ts#L953)
- Extends: [`FieldReading`](#symbol-fieldreading)

##### `MotionTick` — Summary
How far one tick moved the spheres, beside the field's reading at the new positions.

#### `SpatialMotion` {#symbol-spatialmotion}
- Type: class
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphPhysics.ts#L985)

##### `SpatialMotion` — Summary
Damped velocity Verlet through a field at a constant strength: half a kick, a drift, the forces at the new place, half a
kick, with the drag applied as an exact decay in two halves around them. Each outer tick advances the same elapsed
time, split by the field's local positive-curvature bound; a substep whose endpoint is too stiff is retried smaller.
This is a local bound, not a global guarantee across the repulsion's hard range cutoff. A fixed sphere stays where it
is put and carries no velocity; the others feel it as usual. The strength scales the forces, so that a lower strength
eases the same field more gently; the picture still comes to rest where the forces balance, though a field with several
balanced arrangements may reach another of them by the gentler path. The tether holds each sphere to `anchor`, where it
stood when the motion began unless one is given, while `holding`; a picture unfolding from nothing is let go until it
has calmed, since where it was seeded is no place to hold it.

A tick can be taken in parts (`advance`, 2026-10-28): each part evaluates the field over at most a budget of spheres,
through the field's steps, and the tick completes when its time is spent, so that the page can spread a tick across
animation frames and never hold the browser long, as the owner asked; `tick` is the parts in one call, and the numbers
are the same either way.

#### `diagonalOf` {#symbol-diagonalof}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphPhysics.ts#L1235)

##### `diagonalOf` — Summary
The diagonal of the box around the spheres, the measure of the picture's size that stillness is judged against.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`forceGraphOctree.SphereOctree`](./forceGraphOctree.ts.mdmd.md#symbol-sphereoctree)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/architectural-decisions.mdmd.md`](../../../../../../layer-3/architectural-decisions.mdmd.md)
<!-- LIVE-DOC:END Cited By -->
