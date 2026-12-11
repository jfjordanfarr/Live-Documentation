# Research Study: Unifying Optimal "Flow" Layout and Emergent 2D Projections from the 3D Local Map

**Date:** 2026-12-11  
**Target archive path:** `AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-11/Research/unifying-2d-3d-flow-projections/README.md`  
**Status:** Read-only research study (zero codebase modifications)  
**Trigger:** Owner prompt, [2026-12-11 Turn 6](../../2026-12-11.1.record.md#turn-6-2026-12-11t054424z)

---

## Executive Verdict (No Sugar-Coating)

**Can one single 3D layout simultaneously be an optimal 3D Flow structure *and* produce an optimal, readable 2D Local Map purely by swinging an orthographic camera onto it?**

**No — in its literal form, that is geometrically and combinatorially impossible for real codebases.** Attempting to force one shared `(x, y, z)` coordinate vector to serve both 3D spherical exploration (`100–4,096+` files) and 2D symbol-level card wiring (`240×180` to `300×900 px` rectangles with rigid real-directory membranes and per-symbol pin ordering) breaks on **five independent mathematical obstructions**:

1. **Volumetric 3D vs. 2.5D World Map projection asymmetry:** The World Map gets `"2D = 90° top-down orthographic view"` for free only because systems already live on one non-overlapping 2D floor plane (`z = 0`). The 3D Local Map uses `+Y` to stack consumers above dependencies (a genuinely 3D volume). A `90°` top-down (`-Y`) orthographic projection of 3D Flow **crushes the exact Flow axis**, burying basal dependencies beneath apical canopies; a side-elevation orthographic projection preserves `+Y` Flow only by crushing horizontal depth and creating $O(m^2)$ false crossings.
2. **Multi-door radial phototropism vs. 1D DAG Flow & the Shared Basal Core ($K_{3,m}$):** Pulling $D$ exterior doors radially outward toward multiple Terrarium walls conflicts with a single left-to-right axis, and shared core files (`types.ts`, `graph.ts`, `coreTypes.ts`, SQL schemas) sit in almost every door's dependency cone — forming a non-planar central spine that cannot split into disjoint flat "jungle leaves" without duplicating nodes (violating *"The map does not lie"* unless explicitly demarcated as ghost/portal stubs).
3. **Isotropic 3D point-spheres (~14 px) vs. tall anisotropic 2D symbol-pin cards (~200–1,500× larger area):** 2D Flow's crossing and vertical wire-length minima depend directly on **intra-card symbol row permutation** and exact pixel pin offsets — degrees of freedom that do not exist in 3D sphere centers. Spacing 3D spheres far enough apart so orthographic projection never overlaps 2D cards destroys 3D legibility.
4. **Hard real-directory containment membranes vs. undirected Leiden communities + exact cycle breaking:** 2D Flow enforces strict non-interleaving real-directory containment and exact minimum-feedback-arc cycle ordering (`1,500 px/backward ref`). 3D Flow clusters by undirected Leiden modularity ignoring directories completely, and smooths cycles via $L_2$ SpringRank.
5. **Discrete exact combinatorial optima vs. continuous physical settling:** Network Simplex jumps discretely to global minima; damped Velocity Verlet evolves continuously.

**What *IS* achievable — and genuinely high-leverage — is a narrower, mathematically sound unification:**

- **Codebase surprise #1:** Today's 3D Flow solver (`forceGraphPolarity.ts` + `forceGraphPhysics.ts`) **already computes a soft vertical topological Flow axis along `+Y`** (`93.9–100%` directed-up on real repositories — basal foundations at the floor, apical doors at the canopy). In topological meaning, **3D Flow is already a 90°-rotated, continuous cousin of 2D Flow** (`bottom → top` instead of `left → right`).
- **Codebase surprise #2:** Today's `perspectiveTransition.ts` is the direct mechanical reason the owner calls 2D↔3D switching *"monstrously difficult to truly stay oriented"*: it teleports 2D card centroids linearly onto whatever arbitrary 3D orbit screen projection happens to be active, with **zero axis alignment and zero shared ordering**.
- **Codebase surprise #3:** Today's `Door Pull` (`forceGraphPhysics.ts`) is **azimuthally isotropic** (pushing doors outward along whichever random `X-Z` angle they seeded into), and `forceGraphChamber.ts` derives wall door locations *post-hoc* from settled spheres rather than pulling doors toward real World Map wall bearings.
- **Strongest viable architecture:** **Mechanism 3 (Unified Topological Backbone + Dual Purpose-Built Geometry + Camera-Aligned, Projection-Seeded `Isolate` Bridge)**, optionally enriched by **Mechanism 2's World-Map-bearing wall attractors** (so real door bearings shape the 3D plant's exterior fronds) and **subject-centered camera tracking** across evolving layouts and `FROM`/`TO` `Next`/`Back` journeys. Three cheap falsification experiments (<1 day total) are specified at the end to prove or falsify the remaining open geometry questions empirically before any production code is touched.

---

## Part 1: Chat Archaeology — Verbatim Chronological Trajectory

Archive-wide searches across `AI-Agent-Workspace/AgentSessionHistory/` and `AI-Agent-Workspace/Memory/` reveal **two intertwined threads**:
1. The **2D↔3D unification / orthographic projection / `Isolate` thread** (2026-09-30 → 2026-12-11).
2. The **biological structure thread: "Fungus" (`hyphae`) vs. "Plant" (basal-to-apical phototropism / "long jungle plant leaves")** (2026-10-17, peaking 2026-12-06 → 2026-12-08).

### Chronological Timeline

| Date & Citation | Thread | Key Shift / Verdict |
| --- | --- | --- |
| **2026-09-30** (`2026-09-30.2.record.md` Turns 20–21, 27–30) | Orthographic projection & why 3D exists | Owner catches `"Orthogonality"` slip → `"orthographic projection"`; defines 3D's core purpose as handling connection flows 2D cannot align; willing to shed orthographic projection if it hurts legibility. |
| **2026-10-01** (`2026-10-01.1.record.md` Turns 7–8) | Unification vs. purpose-built tension | Names 2D's legibility-vs.-abstraction trade-off; forbids hiding ugly architecture; frames the core design tension between *"simplicity/elegance/unification"* and *"no-perfect-sauce-only-perfect-sauces"*. |
| **2026-10-02 – 10-03** (`2026-10-02.1.record.md` Turns 12–13; `2026-10-03.1.record.md` Turns 1, 3) | Continuous 2D→3D buckling → distinct modes | Probes buckling into 3D when wires fly backward and cards becoming spheres in a galaxy; immediately pivots to two distinct stable modes (*exploration* in 3D vs. *inspection* in 2D) separated by a magnetic zoom barrier, noting 3D does not care about directories; commissions wire-gathering & inside-out membrane transitions. |
| **2026-10-05 – 10-06** (`2026-10-05.1.record.md` Turns 4, 12–15; `2026-10-06.1.record.md` Turn 13) | Exact Network Simplex vs. 2D Force Graph | Rejects duplicating cycle nodes; names cumulative wire length as 2D's reward; demands the *"durable, corect, permanent"* algorithm → Gansner et al. (1993) Network Simplex; asks whether a 2D force simulation could unify 2D/3D behavior; accepts agent pushback that Network Simplex IS that energy's exact global minimum, while pressing the pedagogical value of live contending forces (*"shrink-wrap... in 3D... shrink-wrap... in 2D"*). |
| **2026-10-12** (`2026-10-12.1.record.md` Turns 3–4) | Scroll-switch rejected; unified view taxonomy | Kills scroll-triggered 2D↔3D transition (*"held for seconds on end"*); retires Membrane Map & Circuit Board into `World Map` + `Local Map (2D | 3D)`. |
| **2026-10-17** (`2026-10-17.1.record.md` Turn 10) | Life-sciences lens | Names cell biology / contending forces / emergent discovery as the recurring mental model for the visualization layer. |
| **2026-11-02** (`2026-11-02.1.record.md` Turns 3–4) | First `Isolate` concept | Introduces an `"isolate"` button showing only pinned items vs. full glowing graph; admits uncertainty on 2D↔3D semantic equivalence. |
| **2026-11-15 – 11-27** (`2026-11-15.1.record.md` Turn 5; `2026-11-22.1.record.md` Turns 12–14; `2026-11-27.1.record.md` Turn 8) | Emergent competing concerns & `Flow`/`Structure` parity | Connects 2D `Flow` on/off with 3D `By Connections`/`By Directory`; calls file-to-file lines inside 3D Structure a *"visual nightmare"*; reports *"it's still pretty monstrously difficult to truly stay oriented in the 2D-3D switch"*. |
| **2026-12-06** (`2026-12-06.1.record.md` Turns 19, 21–23) | Leiden praise + Sunlight + Basal/Apical polarity | Praises 3D Flow Leiden communities; proposes sunlight/moonlight on doors + reverse-gravity; corrects pure `+Y` to radial `X-Z` outward + `+Y` upward (dependencies sit *underneath* World Map primitives); names **basal vs. apical** floor invariant. |
| **2026-12-07** (`2026-12-07.1.record.md` Turns 2, 4–10) | **Fungus (`hyphae`) → Jungle Leaves → Plant + Terrarium + `Isolate`** | Coins *"fungal hyphae"* (Turn 2); asks if 2D Local Map can be an orthographic projection of 3D like World Map top-down (Turn 4) composed of *"long jungle plant leaves"* reaching toward door sunlight (Turn 5); acknowledges Pitfalls 1 & 2 (Turn 6); **rejects first `hyphae` build live** (*"Just abyssmal"*, dependents dangling *down* instead of dependencies forming the *"plant"* trunk, Turn 7); proposes World-primitive Terrarium walls + **2D as `"Isolate"`** (Turn 8); chooses `Terrarium` + `Door Pull` (Turn 9); prefers `Door Pull = 5`, critiques `hyphae` excess webbing (Turn 10). |
| **2026-12-08** (`2026-12-08.1.record.md` Turn 2) | **Definitive Plant/Tree vs. Hyphae correction** | Rules that `hyphae` dragging dependents down was a fundamental misunderstanding of the World↔Local visual hierarchy: SBOM/dependencies live on the bottom, dependents higher up → emergent **plant or tree** structure. (Led to `FieldDirectedEdge` hinges & basal build-foundation anchoring; preset ID remained `"hyphae"` in code!) |
| **2026-12-11** (`2026-12-11.1.record.md` Turns 2–4, 6) | Pure-GPU 2D zoom, `Isolate`, Projection, & Camera Tracking | Re-raises `"Isolate"` + 2D-as-projection (Turn 2); notes the heavy *"activation energy"* hillclimb vs. trying Pure-GPU 2D zoom first (Turn 3); describes work World Map ripoff UX (hidden wires by default, click→auto-frame→pill-hop, Turns 3–4); commissions this study with explicit impossibility warning + links layout evolution to subject-centered camera tracking & cross-system `FROM`/`TO` `Next`/`Back` journeys (Turn 6). |

---

### Exact Verbatim Owner Quotes (Verified Against Session Records)

#### A. The 2D↔3D Unification, Orthographic Projection & `Isolate` Trajectory

- **2026-09-30 — Orthographic projection & why 3D exists** (`2026-09-30.2.record.md`, Turn 21):
  > "OMG I used the wrong word! D'oh! Yes, **orthographic projection.** The thing I asked for in the World Map. Hahaha!"
  >
  > "The primary thing I think we need 3D for is the inability for 2 dimensions to align a flow of complex connections."

- **2026-10-01 — Directionality vs. honesty & the unification tension** (`2026-10-01.1.record.md`, Turns 7–8):
  > "on the local map, there is a real sense of directionality. You have a good idea of where things come from and go to. Same on the Membrane Map. They make the tradeoff of higher legibility in exchange for lower ability to describe those abstract relationships which true linear space cannot easily describe (common libraries used by many files, etc.)."
  >
  > "I'm open to ways to reduce that mess which don't lie to the user, but I'm not open to having the user open the shape of their software and believe it's all fine and dandy when it's not."
  >
  > "It is possible that figuring out panning to the right node in the force graph + finding a way to smoothly transition between the force graph view of a node and the MembraneMap/LocalMap view of a node may be the whole secret sauce we need."
  >
  > "I want you to feel that difficult tension when you're designing -- the opposing forces of \"simplicity/elegance/unification\" and \"purpose-built/right-sized/use-case-scoped/no-perfect-sauce-only-perfect-sauces\". Working with competing goals that you are trying to simultaneously maximize is one of the most fruitful ways to get real gains and make real progress."

- **2026-10-02 — Buckling into 3D vs. distinct exploration/inspection modes & directory clash** (`2026-10-02.1.record.md`, Turns 12–13):
  > "you know how I said in these Sept/Oct 2026 sessions that 2 spatial dimensions aren't enough at a certain point of symbol pinning hops in the membrane map? Like that's when you finally get wires flying backwards? What if that's the trigger to become 3D?"
  >
  > "... is there some way to gradually ramp up force-graph-like behavior as more nodes get pinned or as left-to-right orientation fails? How might one accomplish such a thing elegantly and without creating a muddy garbage experience? If one zooms far enough out in the Local Map, do the cards finally become little spheres in a galaxy? When I zoom up on a little sphere in that galaxy, does it grow into a card and its little flanking buddies look like cards too?"
  >
  > "I guess the only thing that the 2D --> 3D transition idea fails to reconcile is my appreciation of directory membranes/names on the Membrane Map. Potentially solvable, but noted as unsolved from a design perspective."
  >
  > "Agreed; I feel like the two views should be relatively distinct and that there should be a bit of magnetism ... Truly \"exploring\" a preconnected 2D local map would require a bunch of dynamic rearrangements going on just outside the viewport to keep the totality of what's onscreen sane... it could be a huge mess. ... if we come to the realization that continuous exploration in the Local Map is infeasible/impossible/undesireable, then we have quite the divergence indeed: the force graph becomes a vector for exploration and the Local Map becomes a vector for inspection."
  >
  > "Hah! I was talking earlier about directories and the force graph, and I'm immediately going \"uh, the force graph doesn't care about directories; if a directory wraps a cluster it's good luck, not a necessity of the system; directory membranes over clusters would _further clutter the picture_ and a directory could materialize in many clusters!\""

- **2026-10-03 — Wire morph & inside-out directory membrane animation** (`2026-10-03.1.record.md`, Turns 1 & 3):
  > "transitioning the one straight connector of a force graph (node-to-node) into the (potentially) many bezier connectors of the local map. That will almost certainly be brutal, but I bet it will also be absolutely pedagogical for the user watching it happen and being able to repeat it forward and backward."
  >
  > "when a user is transitioning from 3D force graph to 2D Local Map (lower-detail to higher-detail), I would expect that the most direct directories around those nodes would draw first, and then the common directories wrapping multiple nodes ... When the reverse is happening -- going from Local Map to Force Graph (high detail 2D to lower-detail 3D), I would want to see the directories disappear in the reverse order: outermost membrane wrapping the whole Local Map view disappears first..."

- **2026-10-05 – 10-06 — Cumulative wire-length reward, Network Simplex, & the 2D force-graph probe** (`2026-10-05.1.record.md`, Turns 12–15; `2026-10-06.1.record.md`, Turn 13):
  > "we want to minimize the path length to the destination **cumulatively across all rendered paths**. ... I suspect this might be the true reward function of the Local Map, if such a thing existed"
  >
  > "What is the **durable**, **corect**, **permanent** implementation? Implement that. The Pythagorean theorem forgot to go obsolete. Seems that when you're correct 100%, you're correct forever."
  >
  > "I wonder if the contesting forces, updating every frame, of the Force Graph, are something to perhaps model, behaviorally? ... If we managed to somehow get the behavior of the 2D Local Map to have the kind of intuitive \"jiggle\" of the 3D Force Graph... I wonder if that would make the transition between the two somehow \"easier\" if they share behaviors?"
  >
  > "Put another way: Is there a 2D version of the Force Graph function _which includes the incredibly strong force of left-to-right dependency relationships, as well as maximizing directory co-occupation? Different forces. Gravitational almost. Invisible from a connectivity perspective and yet permeative through the 2D universe."
  >
  > "Fair. So the system existing solves fully-ish and presents that as the render result." ... "I think that seeing the layout forces in action is itself pedagogical, especially when one's own clicks yield a shift in the gravity of the layout."
  >
  > "Just as the force graph is, in some way, trying to continuously and tightly shrink-wrap the shape of the software in 3D spce, so too is the Local Map trying to continuosly shrink-wrap the shape of the software in 2D space."

- **2026-10-12 — Killing scroll-triggered 2D↔3D switching & unifying the view list** (`2026-10-12.1.record.md`, Turns 3–4):
  > "Scrolling should not cause the 2D local map to transition to the 3D force graph. I found myself wanting more zoom out but unable to use it as it held for seconds on end processing the transition to the 3D force graph"
  >
  > "Okay I think we're ready to finally retire the Membrane Map and the Circuit Board. The unification is complete. There should now be \"Knowledge Sources\", \"World Map\", and \"Local Map\" as navigable views, where the \"Local Map\" can be represented as \"2D\" or \"3D\""

- **2026-11-02, 11-15, 11-22, 11-27 — `Isolate`, emergent competing concerns, `Flow`/`Structure` parity, & 2D↔3D disorientation**:
  > "perhaps what we need is some \"isolate\" button so that only what is pinned shows up in 3D (including in History mode), and when no \"Isolation\" has occurred, perhaps the full graph is viewed, with pinned items just glowing?" ... "I'm just not certain what I want the semantic equivalence to be in 2D and 3D, y'know?" (`2026-11-02` Turns 3–4)
  >
  > "maximizing competing concerns to produce a good layout _emergently_. That is what I believe is genuinely unique and interesting about our layout strategy throughtout the software, and I don't want to lose sight of it overall." (`2026-11-15` Turn 5)
  >
  > "this \"flow on/off\" toggle: it is semantically _similar_ to our hierarchy/directory-driven toggle in the **3D** local map. Perhaps that is what we're really saying: \"By Connections\" or \"By Directory\"." (`2026-11-22` Turn 13)
  >
  > "the places where we are in a directory-centric mode in 3D and then we see file-to-file connectivity _inside_ that view is a visual nightmare" (`2026-11-22` Turn 14)
  >
  > "it's still pretty monstrously difficult to truly stay oriented in the 2D-3D switch in either direction for most reasonably complex scenes" (`2026-11-27` Turn 8)

#### B. The Biological Arc: "Fungus" (`hyphae`) vs. "Plant" (Phototropism / Basal-Apical / "Long Jungle Plant Leaves")

- **2026-10-17 — Life-sciences lens** (`2026-10-17.1.record.md`, Turn 10):
  > "a great many things in our visualization layer are true in this way: managed with contending forces, eased to position with heurisitcs, that kind of thing. ... Discovering structure is cool like that. Harkens back to my days in the life sciences. This has been good fun work trying to understand software systems with some of the lenses I brought from my past (cell biology, game design, music production, etc.)"

- **2026-12-06 — Leiden praise, doorway sunlight, radial `X-Z` + `+Y`, & basal/apical floor** (`2026-12-06.1.record.md`, Turns 19, 21–23):
  > "WOW the 3D Flow (Scan root Leiden comunities) in the handback is an absolute joy. Thank you for those efforts. This is massively superior to what we had even yesterday."
  >
  > "accommodate the ability to shine \"sunlight\"/\"moonlight\" on nodes which carry \"doors\" in the world map. That would, as you might expect, require creating a gravitational force (probably a reverse-gravity, actually) which tugs door-carrying nodes upwards towards the surface of the emergent 3D structure."
  >
  > "That implementation feels slightly naive. I could more likely see X-Z push outward (based on position relative to centroid of the 3d local map) and Y push upward. The world map is 3D. Doors can appear on many sides. ... But 3D primitives out in the world map _do_ cast shadows below them, and we don't see them output connections from underneath. Instead, what sits beneath them are their _dependencies_."
  >
  > "Don't be afraid to notice the invariant that the 3D world map imposes (or should impose) into the 3D local map: just like a cell, they have some impression of _basal_ versus _apical_. There is a _bottom_ -- a _floor_ in the 3D local map."

- **2026-12-07 Turn 2 — Coining `"fungal hyphae"` as initial biological inspiration** (`2026-12-07.1.record.md`):
  > "the \"outward pull\" reverse-gravity that tugs on elements in the 3D local map (probably particularly in the Flow mode?) and the \"basal/apical\" (with plenty of room to go vertical, letting things like fungal hyphae inspire what the potential emergent structures _might_ look like -- if a corpus of connected files looks a bit biological, you're likely to have made a good representative map) ideas today."

- **2026-12-07 Turns 4–6 — Orthographic 2D projection & `"long jungle plant leaves"`** (`2026-12-07.1.record.md`):
  > "A 2D view is capable of being drawn by an orthogonal view of an orthographic projection. There functionally exists a \"2D\" mode in the World Map, and it's a top-down view. And it got me wondering whether, once basal and apical are established in the 3D local map (or _if_ they are established), a 2D local map might simply be a specific rotatation/projection of the 3D local map (perhaps multiple depending on what the axes \"mean\", if anything)? If I were to relax the left-right directionality rule some (or allow it to be a portion of the gravitational calculation in 3D) for 2D, what might I gain in unification of the navigational semantics at each layer (world map and local map)? Would be potentially quite excruciating to pull off and may not even work, but an idea to have haunt us. A unification that, for some reason, we _can't seem to have_ in the local map but _do get to have_ in the World Map (which, again, we hope to just be the \"Map\")."
  >
  > "Could, for instance, a 3D local map be composed of what attempt to be a handful of independently-rotated 2D local maps? Something like long jungle plant leaves emerges as the structure? I don't know. (I say many 2D local maps because there are ostensibly unique \"leaves\" which reach out to the sunlight of doors and exercise a pull in their door's direction, possibly dragging a network of interactors along with them toward their door depending on how the force calculations are worked out)."
  >
  > *(On shared basal hubs and sphere-to-card LOD jump):* "Yep. Obvious pitfall 1." / "Yep again. Obvious pitfall 2."

- **2026-12-07 Turns 7–10 — Live rejection of first `hyphae` build → Plant trunk + Terrarium walls + 2D as `Isolate` + `Door Pull`** (`2026-12-07.1.record.md`):
  > "Just abyssmal hahaha! Oh jeez. Yeah 3D is brutal to look good when all connectors are shown. ... Without a floor to attach/cast shadows to and with the camera allowing such strange rotations, what is up and what is down are totally unclear. ... One thing that stands out to me: dependents tend to dangle _down_ instead of dependen_cies_ acting as the trunk of this emergent 3D \"plant\". That was striking to me since we knew that \"doors\" wanted to bubble closer to the surface towards the sunlight/moonlight, and doors tend to be tips which depend on many many things."
  >
  > "The sunlight hitting a subset of nodes _comes from nowhere_. There are no god rays coming in through holes in the walls. There are no holes in the walls of the 3D space that the 3D local map inhabits, because there are no walls. Like I said, activation energy."
  >
  > "imagine that the walls which you would back-face occlude are _based on the shape primitive chosen in the world map_. (cuboids, cylinders, etc.). Finally, imagine the 2D local map (especially its \"Flow\" view, but the Structure view too) as a sort of \"Isolate\" functionality -- a place where one can see a beautiful flattened 2D lineup of cards and connectors and symbols and text describing a file and its direct neighbors."
  >
  > "Terrarium probably grants us more loci to put interactable doors back to the outside, so let's roll with terrarium."
  >
  > "Permuting that setting [Flow Polarity] did nearly nothing. We need the ability to tweak how strong the tug is from doors. Doors are likely going to be the big thing spreading the graph out."
  >
  > "I noticed a value of 5 for door pull was superior and found that hyphae still caused unnecessarily long connector lengths overall (tons of excess webbing in the scene), but didn't find a Flow Polarity that was superior, especially when all connectors are shown."

- **2026-12-08 Turn 2 — Definitive Plant/Tree vs. Hyphae correction** (`2026-12-08.1.record.md`):
  > "The hyphae dragging down was something that wasn't a small nit. It was described by me as a genuine misunderstanding of the layout/visual hierarchy/analogues between the world map and the local map. The SBOM cruft and the dependencies live on the bottom. Things which depend on them live higher up. Assuming that many exterior-facing doors (like API routes, etc.) map onto nodes which depend on much beneath them, we potentially get an emergent plant or tree structure depending on how we swing all the force calculations and gravities. My critique on hyphae wasn't just that it added excess connector length (it did); it was that it misunderstood the consistent visual language we're aiming for inside and outside between the world map and the 3D local map."

  *(Historical irony in today's code: following Dec 8 Turn 2, Builder 2 replaced the tangled radial/downward webbing with conservative directed hinges `FieldDirectedEdge` and basal build-foundation anchoring `isBuildFoundationNode` — cutting p90 wire stretch 40–47% and raising directed-up rate to 93.9–100%, literally creating an upright **plant/tree** — yet the Tuning preset identifier in `forceGraphPolarity.ts` is still named `"hyphae"`!)*

- **2026-12-11 Turns 2–3, 6 — `Isolate` + Projections + Activation Energy + Subject-Tracking Camera** (`2026-12-11.1.record.md`):
  > "Radical wild ideas are okay. Including ideas like \"the 2D local map is no longer part of the map, but the place where things go when you choose some new 'Isolate' button, which shrinks the possibility space down to what you've got in your pinned set both in the world map and the local map, and it would engage the 2D local map when activated in the internals of some 3D system primitive existing on the world map 'board'.\" But that's semi-related to the pie-in-the-sky idea that 2D views in the world map or local map could be thought of as _projections_ (i.e. top-down on the world map looks just like my typical architecture diagrams do at work)."
  >
  > "Oh it sounds nice. And then you try it in practice and you quickly realize what a hillclimb it's going to be. Doesn't mean we shouldn't do it, but this is another case where we are going to have a lot of \"activation energy\" before the visualization would really reach the valley of a more stable and usable and enjoyable and legible state."
  >
  > "I also want you to send off a \"builder\" (not really a builder but a researcher) to take on the cognitive challenge of attempting to unify a the concepts of an optimal \"flow\" layout algorithm and an optimal mechanism for creating 2D projections from the 3D local map emergently. This could be impossible, and should be warned as such."
  >
  > "we should be more open to shifting of the layout _if we are good at keeping the camera centered on the subject(s) during the motion_. The 3D local map is a force-directed graph that can evolve over very nontrivial periods. Having a great way to keep track of \"your points\" in that graph as it evolves automatically seems wise. Indeed, if the camera is good enough at capturing things in general, a link of \"FROM/TO\" across many systems, crossing the world map to local map back and forth, could be navigated by the end user consuming the link as a series of \"next\"/\"back\" interactions to move forward/backward along the chain of connections or changes."

---

## Part 2: Anatomy of Today's Actual Codebase Solvers

Every solver file was inspected in full:
- **2D Flow:** `packages/explorer/src/client/views/localView/{branches,cycle-order,anchored-ranking,directory-flow,branch-order,branch-placement,branch-scene,network-simplex,branch-restarts,branch-search,branch-shape}.ts`
- **3D Flow & Communities:** `packages/engine/src/live-docs/communities.ts`, `packages/explorer/src/client/views/{forceGraphPolarity,forceGraphPhysics,forceGraphLayout,forceGraphChamber,forceGraphRenderer}.ts`
- **World Map & 2D↔3D Bridge:** `packages/explorer/src/client/views/worldMap/projection.ts`, `packages/explorer/src/client/views/perspectiveTransition.ts`

### Side-by-Side Mathematical Comparison

| Dimension | 2D Local Map Flow (`localView/`) | 3D Local Map Flow (`forceGraph*.ts` + `communities.ts`) | World Map (`worldMap/projection.ts`) |
| --- | --- | --- | --- |
| **Target Scale** | `1–48` files (`HUB_LIMIT = 48` folds unasked neighbors into counted closed folders; giant opened folders currently choke DOM/solver) | `1–4,096+` files (macro Leiden communities `5–8` shells, sub-communities `6–10` shells, unwrapped full graphs) | `5–100` coarse systems on a board |
| **Node Geometry** | Rigid measured DOM rectangles (`NOMINAL_CARD = 240×180 px`, up to `~300×900+ px` with symbols/descriptions) + exact per-symbol pixel pin `offset`s (`pinFor`) | Isotropic spheres of radius $R_i$ (`envelope` median-normalized `fileBytes` / symbol curve, capped at `15×` base size) + soft-colliding community shells (`SHELL_SOFTNESS = 1/6`) | 2D non-overlapping footprints `(x, y, w, d)` on board plane `z = 0`, extruded upward by height `h` |
| **Grouping / Containment** | **Hard real-directory nested membranes** (`DirectoryBand` / `PlacementBand`), non-interleaving across columns (`upper.bottom + bandGap <= lower.top`), `60 px` contiguous neck overlap across adjacent columns | **Undirected Leiden modularity communities** (`communities.ts`, Traag et al. 2019; `w = 1 + log2(rawCount)`, `Q >= 0.15` macro / `Q >= 0.12` sub, **ignores directories completely**) | User-authored groups / board zones on `z = 0` |
| **Flow Direction Axis** | **Hard `+X` left-to-right** (`provider < consumer` strictly across discrete integer columns $\lambda(v) - \lambda(u) \ge 1$) | **Soft `+Y` bottom-to-top** (basal foundations/providers at floor → apical consumers/doors at canopy; `93.9–100%` directed-up in `"hyphae"`!) | Free 2D board zoning (author-placed; e.g. internet left, internal right) |
| **Cycle Handling** | Exact Tarjan SCC detection → `cycleCandidates` (`cycle-order.ts`): Eades–Lin–Smyth greedy + **exact bitmask DP minimum feedback arc set** (`EXACT_LIMIT = 12`), scored by full placed price (`DEFAULT_RETURN_COST = 1500 px/backward ref`) | **Cycle-safe $L_2$ continuous regression:** 40-iteration synchronous Jacobi **SpringRank** ($\lambda = 0.25$, `u uses v => h[u] - h[v] ≈ 1`) + soft per-edge directed vertical hinges (`FieldDirectedEdge`) | Arbitrary cyclic roads between systems |
| **Core Objective Function** | **Exact combinatorial + $L_1$ LP (4 stages):** X-rank Network Simplex + Y-order barycenter/symbol row reordering + Y-place exact $L_1$ Network Simplex + multi-start search price | **Continuous conservative scalar potential $E(\mathbf{x})$** (`forceGraphPhysics.ts`, Velocity Verlet + Barnes-Hut): $U_{\text{spr}} + U_{\text{rep}} + U_{\text{col}} + U_{\text{grav}} + U_{\text{dir}} + U_{\text{vert}} + U_{\text{out}} + U_{\text{teth}}$ | Author-arranged or coarse board layout on `(x, y)` |
| **Door / External Boundary Physics** | Doorway symbols carry sun/moon catchlight styling; no spatial pull toward a border | Runtime `openings` + `entries` pull upward (`+Y`) and **radially outward in `X-Z`**; `.sln`/`.csproj`/manifests anchor basally. **Crucial gap:** `forceGraphChamber.ts` projects wall doors *after* physics settles — physics does NOT pull doors toward fixed World Map wall bearings! | Doors sit on exterior primitive side walls |
| **Camera & Projection** | Flat 2D plane (`translate3d + scale(k)` after Wave 2A) | `PerspectiveCamera(50°)` + upright `OrbitControls` (`maxPolarAngle = 125°`, resting `30°` elevation) | **Orthographic** SVG projection (`REST_ELEVATION = 30°`, `TOP_DOWN = 90°`) |

### Three Code-Level Discoveries That Reframe the Problem

1. **3D Flow and 2D Flow already agree on topological hierarchy — rotated 90°.**  
   In `forceGraphPolarity.ts` + `forceGraphPhysics.ts`, the Dec 8 plant overhaul (`FieldDirectedEdge` hinges + `SpringRank` + basal build-foundation anchoring) turned 3D Flow's `+Y` axis into an explicit directed dependency hierarchy (`93.9–100%` of directed edges rise upward). The two maps are no longer "ordered 2D DAG vs. unordered 3D hairball"; they are **discrete horizontal `+X` $L_1$ Flow** vs. **continuous vertical `+Y` $L_2$ Flow**.
2. **Today's 2D↔3D disorientation is actively caused by `perspectiveTransition.ts`.**  
   Inspecting `perspectiveTransition.ts:302–305, 384–400` shows the transition reads `(card.file.x, card.file.y)` from 2D Network Simplex and linearly interpolates (`x = card.x + (file.x - card.x) * move`) to the frozen 2D screen coordinates `(file.x, file.y)` of whatever orbit angle Three.js happens to hold. Neither the 3D camera nor the 2D ordering makes any attempt to align the two views' axes or relative screen positions.
3. **3D `Door Pull` currently has no directional azimuth target.**  
   In `forceGraphPhysics.ts:624–662`, $U_{\text{out}} = \frac{1}{2}\sum \alpha_i \max(0, R_c - \rho_i)^2$ depends only on scalar cylindrical radius $\rho_i = \sqrt{\Delta x_i^2 + \Delta z_i^2 + \varepsilon^2}$. It pushes door nodes outward along *whichever arbitrary angle* their initial seed gave them, and `forceGraphChamber.ts` later stamps wall doors onto the nearest wall face (`<= 12` apertures). Thus 3D currently cannot yet align an internal frond toward the true exterior wall bearing of its World Map partner!

---

## Part 3: The Cognitive & Mathematical Challenge

### 3.1 Five Hard Obstructions — What Is Provably Impossible or Self-Defeating

#### Obstruction 1: Volumetric 3D vs. 2.5D Board Projection Collapse (Why World Map `90°` Top-Down Does Not Transfer Directly)

In `worldMap/projection.ts:69–72`, at $\phi = \frac{\pi}{2}$ (`TOP_DOWN`), $\cos\phi = 0$, so $z$ drops out completely. **That works cleanly on the World Map because World Map systems are 2.5D:** every primitive already occupies a disjoint 2D footprint on `z = 0`.

In the **3D Local Map**, the graph is genuinely **volumetric**:
- Every non-planar graph (virtually every real repository with $\ge 30$ files) has crossing number $\text{cr}(G) > 0$ in $\mathbb{R}^2$, while any graph embeds crossing-free in $\mathbb{R}^3$.
- Applying **any single linear orthographic projection** $\Pi_{\hat{n}}: \mathbb{R}^3 \to \mathbb{R}^2$ annihilates the dimension parallel to camera normal $\hat{n}$:
  - **Top-down (`-Y`, World Map style):** $\hat{n} = (0, 1, 0)$ **annihilates the basal-to-apical Flow axis (`+Y`)!** Apical door canopies project directly on top of the basal foundation trunk underneath them — concentric pancakes with **zero directional flow**.
  - **Side-elevation (`X-Y` or `Z-Y`):** preserves the `+Y` Flow axis, **but crushes the horizontal depth coordinate along $\hat{n}$**, projecting front-wall communities over back-wall communities and creating $O(m^2)$ false crossings.

**Impossibility statement #1:** *No single 3D point embedding of a non-planar multi-hundred-file codebase can project cleanly under a global orthographic camera without either destroying directional Flow (top-down) or collapsing unrelated depth layers into collisions and false crossings (side-elevation).*

#### Obstruction 2: Multi-Door Phototropism vs. 1D Global Flow & the Shared Basal Spine ($K_{3,m}$)

- **Axis conflict:** Phototropism pulling each door's dependency frond radially outward toward its wall bearing $\hat{r}_d = (\cos\theta_d, \sin\theta_d)$ makes flow **radial** in `(X, Z)` and **upward** in `+Y`. That is intrinsically incompatible with a single horizontal left-to-right Flow axis (`Offers → Uses`) across the whole system.
- **The Shared Basal Spine & Mid-Tier Hub Obstruction:** In the owner's *"long jungle plant leaves"* hypothesis (a radial book embedding of $D$ planar pages around a central spine), basal hubs settle naturally at the centroid trunk in 3D, **but mid-tier shared services** shared by subsets of doors have unbounded book thickness unless either shared nodes are duplicated across leaves (violating *"The map does not lie"* unless explicitly marked as portal/ghost stubs) or cross-leaf chords cut through open air and pull the leaves back into a tangled ball.

**Impossibility statement #2:** *Without isolating one slice at a time (or marking shared hubs with explicit portal stubs), real multi-door codebases cannot partition cleanly into disjoint flat "jungle leaves" in one static 3D coordinate system whenever mid-tier hubs are shared across doors.*

#### Obstruction 3: The ~200×–1,500× Sphere-to-Card Footprint & Symbol-Pin Asymmetry

- **3D sphere:** `~10–24 px` diameter (`80–450 px²`), isotropic, zero internal vertical port coordinates.
- **2D card:** `240×180 px` (`43,200 px²`) up to `300×900 px` (`270,000 px²`), anisotropic portrait rectangles with `1–40+` discrete symbol rows whose exact vertical pixel offsets determine crossing counts and wire length.

**Impossibility statement #3:** *No orthographic projection of a compact 3D sphere cloud can directly yield a non-overlapping, symbol-pin-aligned 2D card layout without a dedicated 2D box-separation and symbol-row-ordering step.*

#### Obstruction 4: Real-Directory Containment Membranes vs. Undirected Leiden Communities + Cycles

- 2D Flow enforces hard non-interleaving real-directory membranes and exact minimum-feedback-arc cycle breaking (`1,500 px/backward ref`).
- 3D Flow clusters by undirected Leiden modularity ignoring directories completely, and smooths cycles via $L_2$ SpringRank (mutual dependencies sit horizontally side-by-side in `(X, Z)`, which is a genuine 3D advantage).

#### Obstruction 5: Continuous Physics Evolution vs. Discrete Combinatorial Jumps & Mental-Map Stability

- 3D Velocity Verlet evolves continuously; 2D Network Simplex jumps discretely.
- **Turn 6's critical insight:** viewport-anchored subject tracking (keeping the focused/pinned centroid fixed in screen space while surrounding structure rearranges) preserves orientation even across large layout shifts and unlocks `FROM`/`TO` `Next`/`Back` journeys across World Map ↔ 3D Local Map ↔ 2D `Isolate`.

---

### 3.2 Four Genuinely Distinct Mechanisms (Evaluating the Real Design Space)

#### Mechanism 1: Axis-Structured 3D Flow (Shared Topological Rank Axis + Orthogonal Community/Azimuth Plane)

**Core idea:** Unify the *Flow axis* explicitly across 2D and 3D. Use one canonical topological rank coordinate — computed by a shared upstream layering solver (either continuous SpringRank + strong directed hinges, or exact SCC-condensed Network Simplex rank $\lambda(u)$ relaxed softly in cycles) — to drive one dedicated 3D axis:
- **Variant 1A (Vertical Flow = `+Y`, Horizontal Plane = `(X, Z)`):** Keep today's World-Map-coherent basal-to-apical plant (`+Y` = dependencies → dependents/doors). Swinging the 3D camera to an **orthographic side elevation** ($\phi = 0^\circ$) emergently yields a **vertical bottom-to-top Flow overview** of the entire system (or isolated slice), while orbiting azimuth $\theta$ sweeps around the plant's horizontal community ring!
- **Variant 1B (Horizontal Flow = `+X`, Cross-Section = `(Y, Z)`):** Make `+X` strict `Offers → Uses` in 3D, with `(Y, Z)` holding Leiden communities and vertical separation. Swinging an orthographic camera onto the `X-Y` or `X-Z` plane yields a literal **left-to-right Flow overview** — **identical** in orientation to 2D Flow!

**Mathematical mechanics:**
- Replace 3D's soft harmonic `vertical` spring with a sharper, rank-consistent topological field (e.g. $y_i \approx H \cdot \lambda(i)$ or $x_i \approx W \cdot \lambda(i)$ from SCC-condensed DAG longest-path / Network Simplex rank, leaving intra-SCC cycle nodes free in the orthogonal 2D plane).
- Keep Leiden communities + soft repulsion + door pull strictly in the **perpendicular 2D plane** (`(X, Z)` for 1A; `(Y, Z)` for 1B).

**Honest strengths:**
- **Zero-cost emergent orthographic Flow overview:** Pressing one projection toggle swings `PerspectiveCamera → OrthographicCamera` onto a clean side plane and immediately shows the **exact global layered dependency architecture** of 500–4,000 files without changing a single node coordinate!
- **Preserves cycle honesty:** Nodes inside a cycle sit at the same rank coordinate and separate visibly in the orthogonal depth plane as you orbit slightly.

**Where it fails / breaks:**
- **Variant 1B (`+X` Flow) directly violates the Dec 6–8 basal/apical World Map invariant:** SBOM/build dependencies would sit on the *left wall* instead of the *floor*, breaking floor-shadow grounding and World Map continuity (the exact mistake the owner corrected in Dec 8 Turn 2).
- **Variant 1A (`+Y` Flow) clashes with two expectations:** (a) World Map's `90°` top-down orthographic view collapses `+Y` (destroying Flow instead of revealing it!), and (b) side-elevation Flow runs **bottom-to-top** rather than 2D's **left-to-right** `Offers → Uses` (unless the screen rolls 90° on transition, which breaks upright horizon intuition!).
- **Still cannot directly render 2D symbol cards** (Obstruction 3): projecting 3D points to 2D still produces overlapping rectangles unless followed by `Isolate` + box expansion.

**Which value pays:** Under 1A, *World Map top-down analogy* pays (side elevation replaces top-down for Flow). Under 1B, *cross-scale World↔Local spatial coherence* pays.

---

#### Mechanism 2: Phototropic "Jungle Leaf" / Cut-Plane Projections (Per-Door / Per-Path Radial Book Slices)

**Core idea:** Realize the owner's Dec 7 Turn 5 vision literally — and fix Code Discovery #3 at the same time!
1. **True Directional Door Pull (World-Map-Bearing Attractors):** Instead of today's azimuthally blind radial push $U_{\text{out}}(\rho)$, assign every exterior door $d$ (or door cluster) an **actual target azimuth $\theta_d$** inherited from its real World Map wall face (or spaced evenly around the Terrarium perimeter when scanned standalone). Replace isotropic radial push with a **directional door attractor** pulling door $d$ toward its wall locus $(R\cos\theta_d, Y_{\text{door}}, R\sin\theta_d)$.
2. **Soft Leaf-Plane Attraction (Radial Book Embedding):** For every node $v$ whose shortest directed path(s) to exterior doors are dominated by a single door $d$ (say exclusivity $e_d(v) \ge 0.7$), add a gentle **out-of-plane flattening potential** pulling $v$ toward door $d$'s vertical radial half-plane $\mathcal{P}_d = \text{span}\{\hat{r}_d, \hat{y}\}$:
   $$U_{\text{leaf}}(v) = \frac{1}{2} k_{\text{leaf}}\, e_d(v)\, \big((x_v - \bar{x}) \cdot \hat{t}_d\big)^2$$
   where $\hat{t}_d = (-\sin\theta_d, 0, \cos\theta_d)$ is the horizontal normal to leaf $d$'s plane! Shared basal/mid-tier hubs ($e_d(v) \approx 0$) feel zero leaf-plane bias and naturally anchor the **central basal spine/trunk**!
3. **Emergent Cut-Plane 2D Projection:** Clicking a Terrarium wall door (or entering from a World Map door, or isolating a `FROM`/`TO` chain) smoothly orbits an **orthographic camera face-on to $\mathcal{P}_d$** (camera normal $\hat{n} = \hat{t}_d$) while fading non-leaf nodes into translucent context! The door sits cleanly at the top-right/outer apex; its exclusive dependency chain fans cleanly down-and-left toward the basal trunk!

**Honest strengths:**
- **Solves World Map ↔ 3D Local Map door continuity:** Clicking the East-wall `PaymentService` door on the World Map enters the East wall of the Terrarium where `PaymentService`'s actual phototropic frond physically reaches that exact East-wall aperture!
- **Matches the owner's biological intuition mathematically:** Basal foundations form the central trunk (`+Y` low, $\rho \approx 0$); exclusive feature slices naturally emerge as semi-planar **"long jungle plant leaves"** reaching toward their sunlit wall doors.
- **Avoids full-graph projection collapse:** By projecting *only one isolated leaf / `FROM`/`TO` cut-plane* orthographically instead of the entire 3D ball, depth crossings drop dramatically!

**Where it fails / breaks (CRITICAL FALSIFICATION RISK):**
- **The Shared Mid-Tier Hub Bottleneck:** If real codebases have low door exclusivity (e.g. `estate` or `Live-Documentation` where 70–85% of internal files are reachable from *multiple* doors), then $e_d(v)$ is small for most of the graph — meaning only the outer 1–2 hops form thin "tips" while 80% of the graph stays a dense central ball! **This is empirically testable in 1 hour (Experiment 1 below).**
- **Two-door and 100-door extremes:** A standalone library with `0` runtime doors (or a CLI monorepo with `49` CLI command doors like `Live-Documentation`) either has zero leaves or 49 overlapping leaves packed every $7^\circ$ around the circle! (Requires clustering doors into `<= 6–12` coarse wall apertures, as `forceGraphChamber.ts` already does.)
- **Still needs card bloom / exact 2D solve for symbol rows** (Obstruction 3) and **real-directory membranes** (Obstruction 4) when zooming all the way to reading size.

**Which value pays:** If leaf exclusivity is high, almost nothing pays at overview scale; if exclusivity is low, *A person can see it* pays (leaves collapse back into a central trunk, yielding false promise).

---

#### Mechanism 3: Unified Topological Backbone, Dual Geometric Realizations + Projection-Seeded Continuous Bridge ("One Semantics, Two Geometries")

**Core idea:** Accept the mathematical truth of Obstructions 1–4 head-on (honoring Oct 1 Turn 8's *"no-perfect-sauce-only-perfect-sauces"* and *"As simple as possible, and no simpler"*: one engine per *distinct* geometric problem, zero duplicated semantic logic). Instead of torturing one `(x, y, z)` coordinate vector into doing two contradictory jobs, unify **everything upstream and between them**, and **bridge their geometries with projection-seeded ordering and aligned cameras**:

1. **One Shared Semantic & Topological Backbone:**
   - One canonical doorway classifier (runtime openings/entries vs. build-time foundations), shared by World Map, 3D Terrarium, and 2D cards.
   - One unified **`Structure` vs. `Flow`** meaning (`By Directory` vs. `By Connections`), and one unified **`Isolate`** verb across World Map (pinned systems + direct roads) and Local Map (pinned files + 1-hop / path slice → 2D symbol-wiring desk).
   - One shared **subject-centered camera tracker** + **`FROM`/`TO` `Next`/`Back` journey stepper** that keeps the user's subject anchored during layout evolution in *both* 3D (Verlet settling) and 2D (Worker Network Simplex / folder expansion).
2. **Purpose-Built Geometric Realizations Matched to Scale:**
   - **Whole-System Spatial Map (`1–4,096+` files, WebGL):** 3D upright basal-to-apical plant inside the World Map primitive's Terrarium, upgraded with **World-Map-bearing directional wall attractors** (from Mechanism 2) and an optional **orthographic side-elevation Flow overview** (from Mechanism 1A) for inspecting macro stratification without perspective distortion.
   - **Isolated Symbol-Wiring Desk (`1–48` files via `Isolate`, DOM + Pure-GPU Zoom):** Exact Gansner Network Simplex (`localView/`), running off-thread in a Web Worker, delivering zero-overlap tall cards, exact per-symbol pin alignment, exact minimum-feedback-arc cycle ordering, and honest contiguous real-directory membranes.
3. **The Missing Bridge — Camera-Aligned, Projection-Seeded 3D ↔ 2D Handoff (Replacing Today's Blind Teleport!):**
   - **Entering 2D `Isolate` from 3D:**
     1. Compute the **optimal flow-aligned side viewing azimuth** $\theta^*$ for the isolated subgraph $S$ (the horizontal viewing direction orthogonal to $S$'s principal horizontal spread, so $S$'s spheres separate maximally on screen while `+Y` basal→apical stands cleanly upright — or project from the user's *current* 3D camera if $S$ is already well-separated!).
     2. Record each isolated file $v \in S$'s projected screen coordinate $(u_v, w_v)$ in that aligned 3D view.
     3. **Seed 2D's `branch-restarts.ts` `Start` directly from that 3D screen projection** (`previousStart` already exists at `branch-restarts.ts:85`!): use projected cross-axis screen order $u_v$ as the initial vertical row order inside each Network Simplex column (with a tuned `churn` weight against the 3D screen order)!
     4. Animate the transition in two crisp, eye-trackable beats: (a) smooth 3D camera swing to aligned elevation (keeping the focused subject locked at viewport center) + smooth 90° alignment of `+Y` Flow → `+X` Flow (or optional vertical 2D orientation trial!), while non-isolated spheres fade; (b) **local outward card bloom** from the matched screen coordinates into the projection-seeded 2D Network Simplex positions, with inside-out directory membranes growing around them.
   - **Returning from 2D `Isolate` back to 3D:**
     - Choose the 3D landing azimuth $\theta_{\text{return}}$ that **maximizes rank correlation (Kendall $\tau$)** between the 2D cards' screen coordinates and the 3D spheres' projected coordinates — so spheres stay roughly where their cards just stood instead of flying across one another!

**Honest strengths:**
- **Zero impossible compromises:** 3D keeps spherical compactness, World-Map basal-apical continuity, and 4,096-file 60 fps fluidity; 2D keeps exact Network Simplex wire-length minimization, symbol-row ordering, and honest real-directory membranes.
- **Directly cures the #1 lived pain point** (*"monstrously difficult to truly stay oriented in the 2D-3D switch"*) using infrastructure we *already have* (`branch-restarts.ts:previousStart`, `churnOf`, `forceGraphCamera.ts`, `perspectiveTransition.ts`).
- **Low activation energy & incremental proof:** Can be built and measured slice by slice without throwing away either working engine.

**Where it fails / breaks:**
- **Does not literally collapse 2D into "just a camera angle of 3D":** There are still two coordinate solvers under the hood (3D continuous Verlet physics vs. 2D discrete Network Simplex), connected by a semantic/projection bridge rather than one unified `(x, y, z)` tensor.
- **The 90° orientation tension (`+Y` vertical in 3D vs. `+X` horizontal in 2D) still requires a deliberate choice:** Either the transition performs a smooth quarter-turn (basal bottom → offers left, apical top → uses right), OR 2D Flow optionally supports top-to-bottom/bottom-to-top orientation (unlikely to beat left-to-right for reading horizontal English symbol labels on cards!).

**Which value pays:** *"As simple as possible, and no simpler"* pays a small price in maintaining two geometric solvers (defensible because 3D spherical point layout and 2D symbol-pin rectangle layout are genuinely two different mathematical problems!).

---

#### Mechanism 4: Two Novel Mathematical Constructions Worth Knowing About

##### Mechanism 4A: Anisotropic Homotopy Collapse ($\lambda \in [0, 1]$ Constraint-Regularized Stress/Force Field)

**Core mathematical idea:** What if `Isolate` *literally* ran **one continuous physics/stress engine** parameterized by a flatness homotopy $\lambda \in [0, 1]$ (inspired by Dwyer, Marriott & Wybrow's *WebCoLa / Constrained Stress Majorization*, 2009, and Zheng et al. *SGD Graph Drawing*, 2019)?
- At $\lambda = 0$: ordinary 3D conservative potential $E_{\text{3D}}(\mathbf{x})$ over spherical radii $R_i$.
- As $\lambda \to 1$ on an isolated working set $S$ (`<= 48` files), continuously ramp four terms in the *same* energy functional:
  1. **Camera-plane flattening potential:** $U_{\text{flat}}(\lambda) = \frac{1}{2}\lambda k_\perp \sum_{i \in S} \big((\mathbf{x}_i - \bar{\mathbf{x}}) \cdot \hat{n}\big)^2$, pulling isolated nodes smoothly onto the camera's viewing plane $\Pi_{\hat{n}}$.
  2. **Anisotropic bounding-box repulsion:** Replace isotropic spherical radius $R_i$ with interpolated half-extents $(w_i(\lambda), h_i(\lambda))$ smoothly growing from $(R_i, R_i)$ at $\lambda=0$ to $(\frac{1}{2}W_{\text{card}}, \frac{1}{2}H_{\text{card}})$ at $\lambda=1$, using exact smooth $L_2$ rectangle-overlap penalty (or per-tick VPSC projection) so cards bloom outward cleanly without ever overlapping!
  3. **Directional Flow hinge rotation:** Continuously rotate the directed edge hinge vector $\hat{d}(\lambda)$ from $+\hat{y}$ (vertical basal→apical at $\lambda = 0$) to $+\hat{u}_{\text{right}}$ (horizontal left→right at $\lambda = 1$) while strengthening hinge stiffness so `offers → uses` aligns left-to-right!
  4. **Real-directory soft cluster attraction (or convex hull membranes):** Pull co-directory cards gently together as $\lambda \to 1$.

**Brutally honest assessment:**
- **Where it genuinely shines:** For `1–35` isolated nodes, this delivers the **exact visceral, continuous, physically truthful 3D-to-2D bloom** the owner imagined in Oct 2 Turn 12 and Oct 5 Turn 14 (*"seeing the layout forces in action is itself pedagogical"*): spheres literally flatten onto the screen, swell into cards, push neighbors smoothly out of the way, and settle with zero cut and zero teleport!
- **Where it breaks down vs. Network Simplex:**
  1. **Local minima & edge crossings:** Gradient/Verlet descent on non-convex rectangular collision potentials gets trapped in suboptimal crossings (one card stuck behind another cannot easily tunnel across a heavy box without lifting back into $z$!).
  2. **Blind to per-symbol vertical pin offsets:** Unless every wire attaches to exact per-symbol `(x ± W/2, y + offset)` ports *and* triggers discrete symbol-row swaps, it leaves "guitar-string" tangles that Network Simplex + `orderRows` cleanly eliminate.
  3. **Strict non-interleaving nested directory membranes:** Enforcing exact rectangular non-interleaving directory bands inside continuous box-repulsion physics requires full VPSC/containment constraints — which turns out to be *at least as complex* as Network Simplex while still producing worse wire lengths!
- **Verdict on 4A:** Not a replacement for Network Simplex as the final 2D layout, **but** a compelling candidate as the **animated bloom bridge** (or for a membrane-free, relaxed 2D physics mode if the owner ever wants interactive card dragging with live resistance!).

##### Mechanism 4B: Cylindrical / Polar Perimeter Unrolling of the Terrarium (`(θ, y) → (X, Y)`)

**Core mathematical idea:** Because the 3D Local Map sits inside a grounded Terrarium (`drum` or `cube`) with `+Y` = basal-to-apical elevation and `θ = atan2(z, x)` = wall azimuth around the room:
- Map every node's settled 3D cylindrical coordinates $(\rho_i, \theta_i, y_i)$ directly onto a flat 2D Mercator-like panorama:
  $$X_i = R_{\text{unroll}} \cdot \theta_i \in [-\pi R, +\pi R], \qquad Y_i = y_i$$
  (optionally using radial distance $\rho_i$ as depth blur / opacity / scale so exterior wall nodes sit crisp in front and deep basal-trunk nodes sit calmly behind!).
- **What this uniquely achieves that NO flat orthographic camera can:**
  - **All $D$ exterior wall doors spread cleanly along the entire top cornice simultaneously** — zero front-wall-over-back-wall collapse!
  - **Vertical Flow (`+Y` basal → apical) stays 100% preserved** everywhere across the strip!
  - Directly preserves the Terrarium's compass order (`North → East → South → West` wall doors matching the World Map perimeter).
- **Its three fatal flaws as the primary 2D symbol-wiring view:**
  1. **Periodic seam cut at $\theta = \pm\pi$:** One azimuth cut must slice the cylinder open, splitting whichever community straddles $\theta = \pm\pi$ across opposite edges of the screen (mitigable by cutting through the lowest-edge-density angular gap, never eliminable on cyclic rings).
  2. **Interior diameter chords:** Any wire passing straight through the Terrarium center between opposite walls (`θ` and `θ + π`) becomes a long horizontal chord sweeping across half the panorama.
  3. **Bottom-to-top Flow + card overlap:** Still bottom-to-top (not left-to-right), and still collides tall cards without box expansion.
- **Verdict on 4B:** Fails as a replacement for the 2D card desk — **but** is a genuinely clever, zero-second-solver candidate for a **flat panoramic Wall-Door / System Overview strip** (or 2D minimap of the 3D Terrarium!) where all exterior doors and basal tiers appear simultaneously without front/back occlusion.

---

### 3.3 Evaluation Against the Six Design Philosophy Values

| Mechanism | A person can see it | The map does not lie | It is yours (perf/local) | Meets you where you are | As simple as possible | Do it the right way |
| --- | --- | --- | --- | --- | --- | --- |
| **Literal Global Orthographic Projection of 3D → 2D Cards** | **FAILS** (depth occlusion + card collision or empty desert) | **FAILS** if hiding depth collisions | Fast WebGL | Fails weak/no-WebGL machines | Appears simple, breaks immediately | **Dead end** |
| **Mechanism 1: Axis-Structured 3D Flow (Side Orthographic Overview)** | **GOOD** for macro overview (`+Y`); fails at card reading scale | **STRONG** (true stratification, honest cycles) | **EXCELLENT** (same WebGL scene) | Needs 2D card fallback for symbol reading | **STRONG** (one 3D coordinate system) | Clean for *overview*, incomplete for *cards* |
| **Mechanism 2: Phototropic "Jungle Leaves" (World-Bearing Door Pull + Leaf Cut-Plane)** | **HIGH POTENTIAL** *if* door exclusivity is high; collapses if shared hubs dominate | **RISK** if shared hubs duplicated; **HONEST** if central trunk + portal stubs | **GOOD** (cheap linear/quadratic conservative potentials) | Degrades when a repo has `0` or `50` doors without clustering | **GOOD** (extends existing `forceGraphPhysics.ts`) | **Worth testing empirically (Exp 1)** |
| **Mechanism 3: Unified Backbone + Dual Geometry + Projection-Seeded `Isolate` Bridge** | **STRONGEST** across both 4,000-file overview and 40-file symbol wiring | **STRONGEST** (exact real dirs in 2D, honest cycles in both, zero fake duplication) | **STRONG** (WebGL 3D + Pure-GPU Worker 2D) | **STRONGEST** (DOM 2D works with zero WebGL; 3D scales to 4,096+) | Two geometric solvers (explicitly justified by 2 distinct math problems) | **Recommended production spine** |
| **Mechanism 4A: Anisotropic Homotopy Collapse ($\lambda \in [0,1]$)** | Viscerally clear motion; worse final 2D crossing/wire quality than Network Simplex | Honest forces; loses strict directory membranes | Heavy per-frame box collision if `> 60` cards | Needs WebGL or fast JS loop | Complex hybrid to match Network Simplex | Best as *optional bloom study*, not Network Simplex replacement |
| **Mechanism 4B: Cylindrical Terrarium Unrolling `(\theta, y)`** | Great multi-door panorama; seam cut & long chords hurt dense wiring | Honest radial-to-strip map (seam must be disclosed) | **TRIVIAL** ($O(N)$ projection) | Works in SVG/Canvas/WebGL | **VERY SIMPLE** | Useful *secondary panorama/minimap*, not primary 2D desk |

---

## Final Verdict & Three Cheap Falsification Experiments

### A. Provably Impossible / Self-Defeating — Do Not Spend Build Cycles Here
1. **Do NOT chase a World-Map-style `90°` top-down orthographic projection of 3D Flow as the 2D Local Map:** Top-down collapses the `+Y` basal-to-apical Flow axis and crushes stacked dependency tiers onto the same pixels.
2. **Do NOT try to render readable 2D symbol-pin cards directly at raw 3D orthographic coordinates:** The 100×–1,500× area jump and missing per-symbol vertical pin geometry guarantee either unreadable overlaps or a barren 3D desert.
3. **Do NOT replace 2D Network Simplex with continuous 2D force physics for final card placement:** Already proven on Oct 5 Turn 14 — Network Simplex IS the exact global $L_1$ minimum of those contending constraints (zero overlap, strict nested real-directory membranes, exact pin-level alignment, deterministic optimum).
4. **Do NOT force real-directory containment membranes onto the 3D Flow connectivity layout:** Already proven visually on Oct 2 Turn 13 and Nov 22 Turn 14 — directories cut across connectivity communities and turn 3D into a cluttered visual nightmare.

### B. Genuinely Promising & Worth Investing In (Recommended Roadmap)
1. **Anchor on Mechanism 3 as the architectural spine:** Keep **3D Local Map** (inside the World Map primitive's Terrarium) as the whole-system spatial overview (`1–4,096+` files) and **2D Local Map** (Worker Network Simplex + Pure-GPU Monotonic Zoom) as the **`Isolate`** symbol-wiring desk (`1–48` files), unified upstream by one doorway/Flow/Structure/Isolate semantic engine.
2. **Fix the real cause of 2D↔3D disorientation first:** Upgrade `perspectiveTransition.ts` + `branch-restarts.ts` with **camera-aligned orthographic elevation staging + projection-seeded 2D ordering** (and matching return azimuth when going 2D → 3D), paired with **subject-centered camera tracking** across both 3D Verlet settling and 2D Worker layout refinement (directly serving Turn 6's cross-system `FROM`/`TO` `Next`/`Back` journeys!).
3. **Upgrade 3D `Door Pull` from isotropic radial push to World-Map-bearing directional wall attractors** (the cleanest, zero-risk core of Mechanism 2 — also rename the `"hyphae"` preset ID once we touch `forceGraphPolarity.ts` so code terminology matches the upright plant physics it actually computes!).
4. **Add an orthographic side-elevation Flow lens in 3D** (Mechanism 1A — cheap camera toggle, zero layout change) to test by eye whether an orthographic side projection of the upright 3D plant is genuinely useful for inspecting macro architectural stratification across hundreds of files.

### C. Three Cheap Falsification Experiments (Measure Before Building!)

Every open geometric question above can be **proven or killed in <1 day** with three tiny read-only/headless probes on real scans (`samples/estate`, `eshop-modernizing`, `Live-Documentation`):

#### Experiment 1: The "Jungle Leaf" Door-Exclusivity & Slice-Planarity Audit (~1 hour, pure Node script on `.fpk`)
- **Question:** In real repositories, do exterior doors actually have distinct, low-overlap dependency fronds ("long jungle plant leaves"), or does shared mid-tier coupling collapse 80% of the graph into one common ball?
- **Method:** On `estate`, `eshop-modernizing`, and `Live-Documentation`, cluster exterior runtime doors into $K \le 8$ wall apertures (matching `forceGraphChamber.ts`). For every production code file $v$, compute its backward dependency reachability set of apertures $A(v) \subseteq \{1,\dots,K\}$ and its **door exclusivity** $e(v) = 1 / |A(v)|$. Measure `%` of files exclusive to 1 door aperture ($|A(v)| = 1$), shared by 2, and shared by $\ge 3$ (the shared spine/core), plus exact 2D crossing count & Network Simplex return-edge count of each door's reachable cone.
- **Falsification rule:** If `< 25%` of non-trivial files have $|A(v)| = 1$ across all three repos, **leaf-plane flattening ($U_{\text{leaf}}$)** is falsified as a global 3D structure (keep directional World-Map door attractors only for outer canopy tips). If `>= 40%` have $|A(v)| = 1$ with low slice crossings, **radial book "jungle leaves" are real** and worth prototyping visually.

#### Experiment 2: 3D Flow Side-Elevation vs. 2D Network Simplex Correlation & Projection-Seeding Audit (~2 hours, headless Node probe)
- **Question:** How closely does today's settled 3D `"hyphae"` upright plant *already* match 2D Network Simplex Flow on `1–40` file isolated slices, and how much visual churn does **projection-seeded 2D ordering** eliminate?
- **Method:** Across 12 real isolated slices (`5` to `40` files) on `estate` and `Live-Documentation`: find optimal horizontal viewing azimuth $\theta^*$ maximizing projected inter-node separation while keeping `+Y` upright; measure **Kendall $\tau$** between 3D `+Y` and 2D Network Simplex column $\lambda(v)$; measure raw bounding-box overlap ratio if 2D cards sat directly at projected 3D points; compare 2D `pictureScore` and **3D→2D screen-order churn** between default `candidateStarts` vs. **3D-projection-seeded `previousStart`**.
- **Falsification rule:** If 3D `+Y` vs. 2D $\lambda(v)$ achieves $\tau \ge 0.70$ AND projection-seeded `previousStart` cuts 3D→2D order flips by `>= 50%` for `< 5%` wire-length penalty, **Mechanism 3's camera-aligned, projection-seeded bridge is proven**. If $\tau < 0.45$, 3D's SpringRank/hinge weighting needs tightening toward DAG rank (Mechanism 1A) first.

#### Experiment 3: Visual Continuity & Subject-Tracking Micro-Trial (~3 hours, interactive Playwright slow-mo strip)
- **Question:** When switching between 3D Local Map and 2D `Isolate` (or clicking `Next`/`Back` along a 5-step cross-system `FROM`/`TO` chain), does **camera-aligned elevation + projection-seeded 2D bloom + subject-centered tracking** let the eye stay locked on the subject where today's `perspectiveTransition.ts` loses it?
- **Method:** Capture side-by-side 1:1 slow-mo strips comparing today's unaligned `perspectiveTransition.ts` teleport vs. **Mechanism 3** (3D aligned side-elevation with focused subject centered → fade non-isolated → smooth 90° alignment + card bloom into projection-seeded Network Simplex) vs. **Mechanism 4A** (smooth $\lambda: 0 \to 1$ anisotropic box-bloom homotopy).
- **Falsification rule:** Focused subject screen drift `< 12 px` throughout transition, zero mid-flight teleport crosses of direct 1-hop neighbors, and visual/blind confirmation that *"I never lost track of which file was which."*

---

## Addendum (Owner Turn 7, 2026-12-11T06:23Z)

- **Shared hubs as top-centered sunlight catchers:** Reframing Terrarium perimeter doors as **"windows"**, a shared mid-tier service tugged toward multiple surrounding windows has its horizontal pulls cancel toward the center while its upward pulls add — lifting high-fan-in shared hubs **top-centered** where they catch the most sunlight, while exclusive branches fan outward toward their individual wall windows.
- **Visual-first evaluation requirement:** Prose descriptions of Mechanisms 1–4 cannot be judged abstractly; any evaluation pass must render **matched side-by-side pictures** (and slow-mo transition strips) on real repositories (`estate`, `Live-Documentation`) for the owner's eye.
