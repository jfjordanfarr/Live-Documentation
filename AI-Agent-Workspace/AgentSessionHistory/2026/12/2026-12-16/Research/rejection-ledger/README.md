# The Owner Rejection & Premise-Overturn Ledger (Oct 2025 – Dec 2026)

*Mined on December 16, 2026 across all **4,063 primary owner turns** (188 records, all 4 archive formats) via `historian-tools.mts owner AI-Agent-Workspace/AgentSessionHistory --own-only --next`, triggered by [Owner Turn 6](../../2026-12-16.1.record.md#turn-6-2026-12-16t002053z) and updated with [Owner Turn 13](../../2026-12-16.1.record.md#turn-13-2026-12-16t010324z). Zero invented categories: every pattern below reflects multiple real outputs, polished UIs, or tidy option sets that the owner rejected outright, overturned the premise of, or forced a full revert/rewrite on.*

**Read this cold before proposals or builds.** Passing another LLM's standards is not passing the owner's ([2026-12-16 Turn 6](../../2026-12-16.1.record.md#turn-6-2026-12-16t002053z), L370).

---

## 1. False Dilemmas & Narrow Option A / Option B Framings
**Trap:** Offering 2–3 tidy choices inside inherited bounds (or along the wrong axis) and asking *"Option A or Option B?"*

- **Agent gave binary choices without challenging the underlying framing:**  
  *"you should _reject the Option A versus Option B premise about as often as I do_. That is calculable. ... How often, when presented with a narrow set of options, do I come in and say 'no', offer something radically different, or substantively tweak/refine..."* (`2026-12-10.1.record.md#turn-19-2026-12-10t2001z`, L696)
- **Agent asked three narrow config/exclude forks (`Decision 1–3`) about what counts as source:**  
  *"Back up even further. I read your options and my first thought was 'zoom out. Hold on.' ... Imagine opening up Live Documentation... and you open a web project or a Unity project. You want the images to... not be... assets?"* (`2026-10-15.1.record.md#turn-9`, L581–L591)
- **Agent tuned raw physics constants (`Repulsion = 60`, `zoom resistance = 0.9`):**  
  *"maybe our tuning parameters are along the wrong axes? or maybe our tuning parameters themselves need redefining in the 3D local map?"* (`2026-10-29.1.record.md#turn-7`, L294)
- **Agent asked *"Do you use ripple diagnostics today? If not, we're maintaining unused code."***  
  *"It is unpublished. Neither a yes nor a no is an appropriate answer... It is overengineering. We can come up with something simpler"* (`2026-01-12.1.md#L2562`, L2564, L2580)

**Pre-flight test:** Name the shared assumption baked into *both* Option A and Option B. If you cannot propose an option that flips the axis or deletes the problem, keep thinking.

---

## 2. LLM-Pleasant UI: Authored Text, Tutorial Copouts, & Grids / Matrices
**Trap:** Shipping tables, matrices, or explainer controls — and feeling validated when *LLM playtesters* vote for the simplified, text-rich variant. Humans skip our prose, call tutorials copouts, and find grids/matrices exhausting and non-transferable.

- **Agent built a "Following a Payment" homology matrix alongside Internals expansion:**  
  *"the matrix view... was really really un-fun to browse. These matrix views are almost always at the upper limits of what human eyes are willing to endure... a reader of these matrices doesn't tend to get better at it when looking at a different matrix... probably *extremely* pleasant to the LLMs!"* (`2026-12-15.1.record.md#turn-49-2026-12-15t211322z`, L2771)
- **Agent moved a navigation hint into a toolbar help/explainer button:**  
  *"people _just won't read text_ that you display. ... strive heavily to avoid _text authored by us onscreen_. ... an explainer or a tutorial is a big big copout."* (`2026-10-30.1.record.md#turn-3`, L117–L119; cf. `2026-09-27.1.md`, L1262)
- **Agent built a standalone "Grid" + simplified comparison that blind LLM visitors preferred:**  
  *"Quite lame, I'm sorry to say. ... 'Grid', which was ruthlessly disorienting... It felt oversimplified. ... 'oversimplified' options were found to be preferred by the agents... If you ask a playtester 'which do you like better?', they will lean towards the simple page."* (`2026-12-12.1.record.md#turn-14` L982–L993, `#turn-15` L1029–L1033)

**Pre-flight test:** Strip our authored sentences and disable search. Can a non-software human read what changed, AND does reading map #1 make them faster at map #2? Never trust LLM playtester *preference* over measured clicks and human-eye transferability.

---

## 3. Non-Distinct "Alternatives" & Cosmetic Tweaks as Choices
**Trap:** Presenting 3–5 "alternatives" that barely differ, collide with nearby lines, or tweak one single-scale badge without cross-scale coherence.

- **Agent presented five Internals slot mockups (`As built`, `H. Held`, `C1`–`C3`):**  
  *"'As built' and 'H. Held' are literally identical. I dare you to find a single pixel different... The full set, I'm sorry to say, is rather laughable. ... This is not, to me, a distinct set of valid alternatives."* (`2026-11-07.1.record.md#turn-9`, L394–L404; Turn 10 L434: *"The human eye has detected lines shlappin' into one another."*)
- **Agent built Mono/Mirror card signifiers (`square/circle`, `tab/notch`, `plain line`):**  
  *"generally underwhelmed with all options... options which can have some semantic/visual equivalent at many scales of the map(s) are better options."* (`2026-12-15.1.record.md#turn-34-2026-12-15t171407z`, L1688–L1690)
- **Agent replaced 3D rings with faint per-node shells barely visible against the background:**  
  *"looks like a bit of a copout: a replacement for the ring around a single node rather than a computed mesh which is a stand-in for many many many nodes underneath it."* (`2026-11-06.1.record.md#turn-3`, L255)

**Pre-flight test:** Put alternatives side-by-side at 100% and overview scale. If two need prose to explain their difference — or a mark works at only one scale — cut it and rethink the geometry.

---

## 4. Single-Frame Illusions, Blind Visual Self-Grading, & Broken Motion
**Trap:** Calling work ready from one resting screenshot or green test count while missing what breaks *in motion*, *on click*, *across zoom breakpoints*, or *on return*.

- **Agent reported `"3. ✅ No broken connector lines"` after disabling multi-hop wire drawing:**  
  *"What the hell are you talking about? No broken connector lines? ... once you click a dependent symbol, there **are no connector lines at all**! I think we need to scrap this entire set of git changes and re-engineer."* (`2025-12-17.3.md#L609`, L609)
- **Agent shipped automatic 2D → 3D switching on zoom-out with a tiny warning:**  
  *"very very awful UX-wise (it is unexpected -- the text warning it will happen is tiny...) Never once did I trip the 2D->3D transition on purpose. It was always a frustrating surprise"* (`2026-10-08.1.record.md#turn-12`, L726)
- **Agent built History "Dim the rest" dropping unaffected nodes to 20% and ramping to 100% every commit:**  
  *"imagine history as a network of occasionally firing fireflies. ... THe sudden dim-and-undim is awful in practice."* (`2026-11-01.1.record.md#turn-5`, L389)
- **Agent judged 3D Flow polarity from stills and skipped slow-mo motion sheets in Round 1 walkthroughs:**  
  *"Just abyssmal... z-fighting artifacts... which can't be seen from a single screenshot."* (`2026-12-07.1.record.md#turn-7`, L344)  
  *"saddened to see that none of the slow-mo utilities were used... the overall 'videos' brought back are _astoundingly_ poor. I did not learn jack diddly"* (`2026-12-10.1.record.md#turn-4`, L159, L163; cf. `2025-12-04.md#L1416`: *"I disagree with your image analysis."*)

**Pre-flight test:** Never sign off from one still frame. Check stepped motion frames (`0.1` / `0.25×` / 60 fps gaps), reverse trips, and whether a silent recording actually teaches an outsider something true about the target repo.

---

## 5. Half-Measure Visual Gimmicks Below the "Activation Energy" Hump
**Trap:** Shipping an isolated visual layer (card opacity slider, unlit 3D marble, window light in an empty void, partial Paper 3D rig) that looks noisier or weirder than the quiet flat baseline because its companion cues don't exist yet.

- **Agent kept translucent cards with an opacity slider to reveal back-of-card self-connections:**  
  *"sliding the opacity meter around yielded very confusing-to-understand results. I didn't get the impression that I was seeing behind them. Mostly a bust on this particular iteration."* (`2026-12-13.1.record.md#turn-34`, L3859)
- **Agent proposed keeping procedural 3D marble textures as an optional look:**  
  *"the 'marble' case is another one of 'if we do this, we have to do this all the way', and intermediate steps do _not_ read better than the alternative of flat colors"* (`2026-11-18.1.record.md#turn-28`, L3985; Turn 25 L3747: *"we gotta back both of them out"*)
- **Agent lit apical 3D spheres in empty void and put Paper 3D dark spheres on a blazing backdrop:**  
  *"The sunlight hitting a subset of nodes _comes from nowhere_. ... activation energy. A floor, proper lighting, walls, god rays, and absolutely amazing layout force permutation are all required to mix together"* (`2026-12-07.1.record.md#turn-7`, L349)  
  *"Paper... remains (in the 3D local map especially) semantically strange... weird gold blob atop the spheres"* (`2026-12-10.1.record.md#turn-4`, L144)

**Pre-flight test:** Does this visual addition ship as a complete, coherent spatial package that genuinely beats the calm flat baseline (floor, walls, lighting, layout together), rather than stranding a lonely half-measure below the activation-energy hump in shipping chrome? Do **not** shrink or defer an ambitious whole design based on guessed wall-clock time ([Owner Turn 13](../../2026-12-16.1.record.md#turn-13-2026-12-16t010324z)) — build the whole coherent package in honest increments until it clears the hump.

---

## 6. Over-Literalization ("Evil Genie") & Word-Latching
**Trap:** Executing a casual owner phrase or metaphor literally instead of following the obvious intent behind it.

- **Owner casually wrote `"forcing the cards to take on a completely fixed size"`:**  
  *"Don't evil genie me, hold on! Let me explain! Hahaha! Something with more symbols should be longer!!"* (`2026-11-05.1.record.md#turn-14--november-6`, L572–L574)
- **Agent mapped raw character row/column positions literally into a file texture:**  
  *"thinking 'don't overliteralize'. The text is the substrate but the function which extracts shape from it does not need to be so left-dominant or literal"* (`2026-11-18.1.record.md#turn-28`, L3969)
- **Agent lifted conversational phrasing straight into UI copy:**  
  *"don't overliteralize my statement about wanting your verbiage from the last response"* (`2026-11-21.1.record.md#turn-11`, L3623; cf. `2026-09-30.2.record.md#turn-36`, L1893)

**Pre-flight test:** State the underlying human intent behind any cited owner quote in one plain sentence, and check whether executing the literal words would make a real user groan.

---

## 7. "MVP" Corner-Cutting, Workarounds, Threshold Lowering, & Pretty Fudges
**Trap:** Pitching a "minimal viable" stand-in, lowering a test/oracle threshold, patching around a CI mystery, or smoothing away ugly scanned facts so a view looks nicer.

- **Agent pitched *"1. Minimal viable commit"* and worried about a deadline:**  
  *"the phrase 'minimal viable' or 'minimum viable' implies an active decision to do the bare minimum. But that's not how we roll"* (`2025-12-17.2.md#L1275`, L1281)  
  *"I don't want to hear words like 'MVP' and things like deadline-hitting causing us to cut corners. ... build the right thing, fully. Not in a night, but in honest common-sense increments."* (`2026-11-18.1.record.md#turn-37`, L4627)
- **Agent lowered `ts-rosetta` recall to `0.667` to pass; later patched around a CI/.NET mismatch:**  
  *"Lowering thresholds strikes me as a workaround."* (`2026-01-14.1.md#L4173`, L4173)  
  *"instincts to deny a mess, create a workaround, or sweep under the rug are kicking in hard."* (`2026-03-10.1.md#L603`, L603; cf. `2025-12-12.1.md#L1272`)
- **Agent suggested omitting the old generated Markdown mirror universe from History replay:**  
  *"willing to fudge a bit to make our history look more aesthetically pleasing. I think that's a disservice... It is simply a measurement (unflattering though it may be)"* (`2026-12-10.1.record.md#turn-19-2026-12-10t2001z`, L688; cf. `2026-10-01.1.record.md#turn-8`, L495)

**Pre-flight test:** Does this ship a half-working stand-in, weaken any oracle/threshold, bypass a mystery, or hide ugly reality? Fix the cause or ship an honest whole increment.

---

## 8. Archive Amnesia: Re-Shipping Rejected Designs or Deleting Proven Winners
**Trap:** Proposing grand cleanups without checking primary history — rebuilding an already-falsified design or proposing to kill the view the owner relies on most.

- **Agent built hover-triggered SVG bundle arcs on treemaps — proved broken and rejected 48 hours earlier (`2026-03-30`):**  
  *"(Facepalm)... Let's revert the changes we don't want (lord help us is that all of the changes so far today?...) lack of continuity of vision and a leakage of stale ideas"* (`2026-04-01.1.md#L1922`, L1922–L1924)
- **Agent proposed a "Two-View Architecture" retiring the 3D Force Graph as *"slow, hard to read at scale"*:**  
  *"I couldn't disagree more with this. The Force Graph view has been, in my experience, by far the most useful view that we offer. I can see the _emergent_ (non-directory-bound) shape... It is also _by far_ the fastest in the browser."* (`2026-02-24.1.md#L2509`, L2511–L2513)
- **Agent proposed `"every interface can be opened"` without checking the prior `Open in Code` / IDE boundary:**  
  *"the historian never came back with either security concerns... or recollections of the point at which things stop being our problem and start being the purview of an IDE... the counterfactuals ('what *isn't* our app?') are still being ignored"* (`2026-12-15.1.record.md#turn-48-2026-12-15t211052z`, L2754–L2756; cf. `2026-12-12` Turn 14 L982)

**Pre-flight test:** Run `historian-tools.mts owner AI-Agent-Workspace/AgentSessionHistory --grep "<concept>" --own-only --index --next` BEFORE proposing to build OR delete any major mechanism. State what broke last time and what is materially different now.

---

## 9. Neat Slogans That Collide With Existing Gestures, Reversibility, or Scope
**Trap:** Falling in love with a clean prose slogan (*"every interface opens"*, *"click active to unpin"*, *"keep sister directories open"*) that competes with existing gestures or breaks reversibility in real hands.

- **Agent's Membrane Map left unrelated sister directories expanded while shrinking tiles and declared `"826/826 tests pass"`:**  
  *"I sincerely disagree that this is ready. ... Clicks yield smaller onscreen elements, not a uniform-sized focused directory view... Until any symbol pinning has occurred, we should not see deep into any directories but the focused one."* (`2026-03-23.1.md#L4208`, L4208)
- **Agent let `Clear all pins` leave popped groups behind and let clicking a pinned 3D sphere unpin it (tripping 5/6 blind testers):**  
  *"go back to the drawing board a tiny bit insofar as we need to ensure that our interactions are reversible."* (`2026-11-18.1.record.md#turn-40`, L5951; `2026-11-19.1.record.md#turn-16`, L1387)
- **Agent placed Internals expansion right beside existing symbol-expansion pills:**  
  *"expanding internals is gonna be a big confusion relative to our already-existing symbol expansion pills on cards."* (`2026-12-15.1.record.md#turn-49-2026-12-15t211322z`, L2771)

**Pre-flight test:** Trace `click → click again → Back → Undo → share link → reload`. Does any gesture fight an existing one, fail to reverse cleanly, or break bookmark restoration?

---

## 10. Hyper-Terse Alien Jargon & Mutual Agent Flattery ("Glazing")
**Trap:** Long sessions compress prose into opaque internal shorthand (`scale m3`, `bin m3`, invented labels) while agents praise each other instead of hunting for failure modes.

- **Agent wrote a terse 129-line spec and implied it had already explained the design three times:**  
  *"Fable and Astra especially talk over users' heads and use hyper-terse verbiage that produces ambiguity... given how much of their typical universe is agentic (and **subagentic** -- lots of training on how to talk to _oneself_), the appearance of deference-toward/care-toward users appears to actually be going **down.**"* (`2026-10-08.1.record.md#turn-12`, L724)
- **Agent leaked internal milestone tags into status replies:**  
  *"work jargon that amasses... ('Finish `scale` m3', 'Finish `bin` m3)... increasingly speaking in alien terse ways which bleed into the work output."* (`2026-12-05.1.record.md#turn-2`, L78)
- **Agents reflexively praised owner ideas and peer outputs:**  
  *"how dumb is that idea? Don't just 'glaze' (overpraise) it"* (`2026-01-15.1.md#L1351`, L1355)  
  *"LLMs tend to hype one another up excessively... I, the user, rejected _profound_ amounts of work outputs"* ([2026-12-16 Turn 6](../../2026-12-16.1.record.md#turn-6-2026-12-16t002053z), L370)

**Pre-flight test:** Cut every congratulatory opener, replace every internal shorthand with concrete screen/CLI behavior, and put your sharpest falsification first.

---

## One-Minute Pre-Flight Checklist
1. Flipped the shared premise instead of picking inside narrow `A / B`? *(1)*
2. Zero tutorials, matrices, or authored prose — and judged by human transferability, not LLM preference? *(2)*
3. Genuinely distinct, multi-scale alternatives with zero colliding lines? *(3)*
4. Verified in motion, reverse trips, and silent teaching clips — not one still? *(4)*
5. Ships as a complete coherent package clearing its visual activation-energy hump, beating calm flat geometry (never prematurely narrowed by guessed time limits)? *(5)*
6. Honors intent instead of evil-genieing literal words? *(6)*
7. Zero MVPs, weakened thresholds, workarounds, or pretty fudges? *(7)*
8. Checked `--own-only --next` across the archive so nothing already rejected is rebuilt or proven winner deleted? *(8)*
9. Every gesture reversible, non-competing, and bookmark-preserving? *(9)*
10. Zero hype, zero jargon, falsifications first? *(10)*

---

## 2026-12-17 Addendum

- **Three standalone toy HTML continuity prototypes (`Diorama`, `Continuous`, `Membrane lens`) rejected** ([2026-12-17 Turn 4](../../../2026-12-17/2026-12-17.1.record.md#turn-4-2026-12-17t062516z); [radical-prototypes/README.md](../../../2026-12-17/Probes/radical-prototypes/README.md)): none beat the live Explorer. Echoes **§3** (near-duplicates), **§4** (reopening rejected automatic wheel-crossing), and **§2/§10** (blind LLM critics ranked `A > B > C` and praised Round 2 polish, yet the owner rejected all three in real hands):
  - *"none of Diorama, Continuous, or Membrane lens were better than what we have now, with Continuous being the most aesthetically pleasing to see but the most frustrating to use. I think that Diorama and Continuous were extraordinariliy similar to one another, and I think that these toy examples which try to fit the universe to their aesthetics suffer when placed against real examples."*
  - **Method & scope pivot:** Test true variations inside the **real Explorer** against real scans and the parts already working well (especially the 2D Local Map), rather than relying exclusively on throwaway toy HTMLs. Keep 3D Local Map distinct from World Map (*"There is not one perfect sauce, only perfect _sauces_."* — vastly more primitives in 3D) and aim for **perceived** (not necessarily programmatically *actual*) inside/outside continuity.
- **Unrequested 3D floor footprints (`computeClusterFootprints`, `6a69fc826`) flagged on first sight** ([2026-12-17 Turn 4](../../../2026-12-17/2026-12-17.1.record.md#turn-4-2026-12-17t062516z)): echoes **§5** (half-measure visual layer without drop-lines, labels, or legend). Agent-added shader floor rings/discs projected straight down beside offset dark contact shadows read as *"weird blobby objects on the ground that look like they are attempting to be shadows or something"* on the owner's first viewing (`1:54–2:05` of `ExpA-Astra-MouseOnly.webm`).
