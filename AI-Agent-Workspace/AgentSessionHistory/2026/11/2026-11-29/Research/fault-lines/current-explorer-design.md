# Fault lines in the current documents: the Explorer design against itself, the guide, the philosophy and the design system's index

A reader's report of 2026-11-29, historical, made for the fault-lines map. It cross-reads current documents only. Every quotation is the document's own text; where a document attributes words to the owner, they are given "as the document gives it" and were not checked against the records.

## Coverage

| Source | Coverage |
| --- | --- |
| `AGENTS.md` | Read whole (lines 1–84). |
| `.mdmd/layer-1/design-philosophy.mdmd.md` | Read whole (lines 1–159). |
| `.mdmd/layer-2/design-system/design-system.mdmd.md` | Read whole (lines 1–56). |
| `.mdmd/layer-3/live-documentation-explorer.mdmd.md` | Read whole (lines 1–465, in eleven ranges: 1–40, 41–80, 81–110, 111–140, 141–170, 171–200, 201–230, 231–260, 261–290, 291–330, 331–465). |
| Same file | Searched as well (single `grep -n -o`): `2026-11-24`; `Detail[s ](Panel|panel|drawer)`; `double-click`; `Circuit|Membrane Map|Force Graph`. |
| Anything else | Not read. The design system's two sub-documents (`visual-foundations`, `interaction-and-accessibility`), `direction.md`, the decisions log, `boards.mdmd.md`, `world-map.mdmd.md`, `change-over-time.mdmd.md` and every record cited were not opened. |

The Explorer design is a large source (465 lines, each paragraph a single long line), so line numbers below are paragraph lines. One line often holds several dated layers.

---

## A. Statements that disagree today

**A1. What a 2D click on a file, symbol or directory does.**
- `.mdmd/layer-3/live-documentation-explorer.mdmd.md:77`: "In 2D, clicking a file, symbol, directory or related document opens its evidence without changing the subject, pins or path." (cites the October 19 decisions)
- `.mdmd/layer-3/live-documentation-explorer.mdmd.md:173`: "the owner's November 5 verdict chose reading, so a symbol's name opens its description and the file's name opens the card, and the evidence reader is reached through More → Inspect, Read full description, search and the tray."
- `.mdmd/layer-3/live-documentation-explorer.mdmd.md:149` (November 15–16): "Now a closed directory opens by a click or tap anywhere on its box, at every look" and "The evidence reader, which a click on a directory's name or box used to open, is in More as Inspect directory, where a file's is."
- Newer: 173 (November 5) and 149 (November 15–16). My guess: line 77's first sentence is stale.

**A2. A directory label's controls: Open/Close and More, or a chevron.**
- `.mdmd/layer-3/live-documentation-explorer.mdmd.md:115`: "Membrane names inspect their directory. Open (Close, once open) and More stand together at the label's right end".
- `.mdmd/layer-3/live-documentation-explorer.mdmd.md:149`: "A drawn directory's label is the same handle, one button: the chevron points down on an opened directory and a press on the chevron or the name closes it (the close cross is gone, one sign for one act)".
- `.mdmd/layer-3/live-documentation-explorer.mdmd.md:265` (3D Structure): "Open retains its contents (Close, once open, as the 2D label offers)".
- Line 115 has no date. Line 149 is dated November 15–16. My guess: 115, and the parenthesis at 265, are stale.

**A3. Group Wrappers' default: Skin, or Off.**
- `.mdmd/layer-3/live-documentation-explorer.mdmd.md:201`:
  ```
  Since November 8, 2026, it defaults to **Skin**, delivering the owner's [November 7 choice, Turn 2]([…])
  ```
- `.mdmd/layer-3/live-documentation-explorer.mdmd.md:209` (headed "since November 6"): "Still behind Group Wrappers, Off by default and unchanged when Off".
- `.mdmd/layer-3/live-documentation-explorer.mdmd.md:213` (November 6, second round): "Built, as the Skin look's behaviour, still behind Group Wrappers and Off by default".
- Newer: 201. My guess: 209 and 213 are stale, because they are written in the present tense.

**A4. The skins' budget.** Line 215 has "Since 2026-11-22 the budget is 2,048". Line 217 (November 7) has "under the picture's budget of 1,024". Line 217 is stale, or is a dated measurement.

**A5. The history step panel's size.**
- `.mdmd/layer-3/live-documentation-explorer.mdmd.md:62` (checked item, built October 30): "the step panel is as tall as what the step says and scrolls inside when the room above the scrubber is short".
- `.mdmd/layer-3/live-documentation-explorer.mdmd.md:261`: "from that day until 2026-11-11 the panel was as tall as what the step said and scrolled inside the room above the scrubber. Since 2026-11-11 [...] the step panel is compact".
- Newer: 261. Line 62 is stale.

**A6. What the overview look draws: cards that keep their size, or files only.**
- `.mdmd/layer-3/live-documentation-explorer.mdmd.md:155` (November 13 trial):
  ```
  *Cards keep their size*, the default, is the overview look as it stands
  ```
- `.mdmd/layer-3/live-documentation-explorer.mdmd.md:161` (November 15): "files only is the default of Tuning → 2D Layout → Zoomed Out Fully, "Cards keep their size" stays one choice away, and the bars were removed."
- Newer: 161. Line 155 is stale.

**A7. Whether the "two or three looks" proposal is still under review.**
- `.mdmd/layer-3/live-documentation-explorer.mdmd.md:129` (November 9):
  ```
  A separate [owner proposal]([…]) for two or three coherent zoom appearances remains under review; restoring reading choice does not adopt that redesign.
  ```
- `.mdmd/layer-3/live-documentation-explorer.mdmd.md:153` (November 13): "Zoom Looks defaults to the three looks, and the stepped ladder is one choice away and keeps working."
- Newer: 153. Line 129 is stale.

**A8. Name Growth's default, and open questions already answered.** Line 131 gives "Name Growth (a Tuning lever, 1.5 by default)", and line 135 gives "Name Growth defaults to 1". Line 133's "Open: [...] the overview band's own drawing" stands beside line 137's "This answers the earlier open questions of [...] what the overview band draws." In both cases the earlier text is stale.

**A10. The arrival pull-back: a trial, or the default.**
- `.mdmd/layer-1/design-philosophy.mdmd.md:86` (trade table): "The arrival's zoom-out stalls on a slow machine. It stays a trial until the stall is cured at its cause." Which paid: "The motion, for now".
- `.mdmd/layer-3/live-documentation-explorer.mdmd.md:85`:
  ```
  **The default since 2026-11-22 is *Reading, Then Neighbours, Look After*, the owner's choice by eye among the pull-back's three forms**
  ```
  The same line reports the cost at rest on two slowed cores: "0.5, 2.3 and 5.7 s".
- Both are dated 2026-11-22, and the philosophy was minted that day. My guess: the philosophy's row is stale. It could also be that "zoom-out" there means something narrower.

**A11. The philosophy's trade that "the wires stay", against defaults that draw fewer wires.**
- `.mdmd/layer-1/design-philosophy.mdmd.md:81`: "A tidier picture would hide real wires. The wires stay, and the person narrows the picture by pinning."
- `.mdmd/layer-3/live-documentation-explorer.mdmd.md:207` (zero hops, the default since November 27): "one wire to each, carrying the count of the references it bundles; nothing else, so that the wires among the neighbours are not drawn".
- `.mdmd/layer-3/live-documentation-explorer.mdmd.md:327`: "In 2D, a reference between two files of the path that runs against it (an earlier file depending on a later one) is not drawn either; the shared status counts these references and explicitly names their omission in 2D."
- `.mdmd/layer-3/live-documentation-explorer.mdmd.md:60`: "No edge may be dropped merely to make the picture look cleaner."
- Newer: 207 (November 27). This may not be a straight contradiction, since what is left out is announced. Labelled as doubtful.

**A12. "Never shrink text", against names brought down in size.**
- `AGENTS.md:67`: "Never shrink text to make room."
- `.mdmd/layer-1/design-philosophy.mdmd.md:22`: "Names that are never shrunk to make room."
- `.mdmd/layer-3/live-documentation-explorer.mdmd.md:135`: "text is never drawn smaller than the map's own scale to make room for something else."
- Against these:
  - `.mdmd/layer-3/live-documentation-explorer.mdmd.md:149`: "the directory's own name, in a file name's tone and weight, comes down in size before it is cut, no further than the connections look's size, the floor a closed box's name has, and is cut last."
  - `.mdmd/layer-3/live-documentation-explorer.mdmd.md:147`: "else at the largest smaller size that does, never below the connections look's size".
  - `.mdmd/layer-3/live-documentation-explorer.mdmd.md:161`: "at the price of names of different sizes on one picture".
- The Explorer reads the rule as "never below a floor". The guide states it without a floor.

**A13. "Fade the irrelevant rather than boosting the relevant", against glows and emphasis.**
- `AGENTS.md:67`: "Fade the irrelevant rather than boosting the relevant."
- `.mdmd/layer-3/live-documentation-explorer.mdmd.md:159` (the root, November 15): "lighting a wire broke the owner's oldest rule of this map, to fade the irrelevant rather than boost the relevant. So a wire is 0.7 opaque, as it was, everywhere: nothing is lit above rest."
- Against these:
  - `.mdmd/layer-3/live-documentation-explorer.mdmd.md:60` (3D): "a path's wires are drawn at full strength and double width".
  - `.mdmd/layer-3/live-documentation-explorer.mdmd.md:75` (the 3D cue): "with a soft glow, and from five such connections a deeper glow and a tinted face".
  - `.mdmd/layer-3/live-documentation-explorer.mdmd.md:261`: "a wire the step added or changed glows with its files".
  - `.mdmd/layer-3/live-documentation-explorer.mdmd.md:97` (Rings): "with one glow round the whole: the heaviest frame on the map".
- The 2D map holds the rule. The 3D map, the history and the marks do not.

**A14. Help behind disclosure, against a help control that was struck.**
- `AGENTS.md:67`: "optional help behind contextual disclosure."
- `.mdmd/layer-3/live-documentation-explorer.mdmd.md:61`: "Optional help belongs in disclosure", and in the same item: "less the help control the owner struck there" and "the navigation hint is gone with nothing in its place".
- `.mdmd/layer-3/live-documentation-explorer.mdmd.md:27` (World Map):
  ```
  off visible HUD chrome (`.world-crumbs`, `.world-tools`, `.world-help-btn` with 6 px breathing room)
  ```

**A15. The mirror's form, which is doubtful.** Line 315 has "The turn is the default because the owner played with it on 2026-11-22 and chose it by eye". Line 317 has "Open: which of the three forms stays, the owner's to choose by eye".

**A16. Changed Files' default: set, or the owner's to choose.**
- `.mdmd/layer-3/live-documentation-explorer.mdmd.md:261`:
  ```
  by Tuning's **Changed Files**: changed nodes white, the rest dimmed (the default since November 15, 2026, when the owner asked that a changed file keep its kind's colour while drawing the eye; white was the default before), both, or neither
  ```
- The same line, later (the November 11 paragraph): "Both reads most plainly, and which mode is the default remains the owner's choice by eye."
- Newer: the November 15 statement. The closing sentence of the line looks stale.

**A17. Collapsing components: unselected, or built as the default.**
- `.mdmd/layer-3/live-documentation-explorer.mdmd.md:255`: "The older proposal to collapse components remains unselected".
- `.mdmd/layer-3/live-documentation-explorer.mdmd.md:201`: Group Wrappers wrap "a disconnected group the picture shows by its seed alone", default Skin since November 8.
- Doubtful: wrapping a group behind its seed may not be what "collapse components" meant.

---

## B. Behaviours that pull against each other while both stand

### Tensions the document names itself
- **Object constancy against visibility of the result.** `.mdmd/layer-3/live-documentation-explorer.mdmd.md:89`: "The step's rule above weighs *object constancy* (what was pressed keeps its place and its size, so a person keeps their bearings) against *visibility of the result* (what a press produced is on screen whole)".
- **Look After's pause on a weak machine.** `.mdmd/layer-3/live-documentation-explorer.mdmd.md:85`: "**What Look After costs, said plainly**" and "on a slow machine with a picture of that size the pause is long enough to notice."
- **Cards that do not resize, against files only.** `.mdmd/layer-3/live-documentation-explorer.mdmd.md:155`: "against their own rule that cards do not resize as the map zooms out." Also `.mdmd/layer-3/live-documentation-explorer.mdmd.md:157`: "The owner accepted the tall card blank under its name at the overview, a card with many long symbols, as the price of cards not moving." Two days later files only became the default (A6).
- **Seeing everything, against not seeing everything** (the owner, as the document gives it). `.mdmd/layer-3/live-documentation-explorer.mdmd.md:205`: "I love being able to see everything, but I also recognize that not being able to see everything is plausibly quite important".
- **Two meanings in one shape.** `.mdmd/layer-3/live-documentation-explorer.mdmd.md:211`: "since there a ring already says "more is connected than the picture shows" and two meanings in one shape is the confusion the owner remembered of the November 2 ring". The tests' ring under Off "waits on the owner".
- **Kind colours against role colours.** `.mdmd/layer-3/live-documentation-explorer.mdmd.md:145`: "By kind the cells of a source file and of a test are the 3D map's blue and green, which in the 2D map also mean what offers and what uses; the owner has named that overlap as the one conflict to resolve". `.mdmd/layer-3/live-documentation-explorer.mdmd.md:237`: "the clash between a file kind's colours and a connection's role colours, are a round of their own." Against `AGENTS.md:68`: "Blue identifies what an interface offers; green what uses it. [...] Keep these meanings across scales."
- **Flow's costs.** `.mdmd/layer-3/live-documentation-explorer.mdmd.md:99`: "What the trial costs is stated with it." The list includes: "The continuing search may move the picture after it appears, most of the sixty-file directory's cards by hundreds of pixels, which the grid never does."
- **Scan Growth against the building rule.** `.mdmd/layer-3/live-documentation-explorer.mdmd.md:259`: "the building rule is suspended, so that spheres take hover and press throughout (the design system's interaction rules say why and what it risks)". The building rule was the owner's, `.mdmd/layer-3/live-documentation-explorer.mdmd.md:273`: "not allowing hover or click interactions on the nodes as the map gets built".
- **Zero chosen, one drawn, "nothing overridden in silence".** `.mdmd/layer-3/live-documentation-explorer.mdmd.md:207`: "Zero chosen with Off is now drawn as one hop was drawn with Off before", defended by "Nothing is overridden in silence (the owner, 2026-11-02: "are we confident that doing something the user didn't ask for, silently, should be our default?")". The defence is one tooltip sentence, with "no banner".

### Pairs the document does not name
- **"Nothing moves under the pointer", against the layout moving by itself.** `.mdmd/layer-1/design-philosophy.mdmd.md:95`: "reversible; nothing moves under the pointer". Against `.mdmd/layer-3/live-documentation-explorer.mdmd.md:99` (the continuing search moves cards "by hundreds of pixels"). Also `.mdmd/layer-3/live-documentation-explorer.mdmd.md:143`: the owner "calling Flow's pin reshuffle "too much surprise"", which Option C then reduced "wherever the forward DAG allows".
- **Almost no words of our own, against sentences the page writes.** `.mdmd/layer-1/design-philosophy.mdmd.md:22`: "Words of our own held to the last second, behind a hover." Against:
  - `.mdmd/layer-3/live-documentation-explorer.mdmd.md:259`: "a sign at the map's top edge says "Listing Files… (n)" and then "Reading File Text… (n/m)", the owner's wording and the only words added".
  - `.mdmd/layer-3/live-documentation-explorer.mdmd.md:299`: "3 more files match, but no path connects them".
  - `.mdmd/layer-3/live-documentation-explorer.mdmd.md:93`: "One shortest connection between portal and sqlserver: 9 files" (with "the wording is the owner's to settle").
  - `.mdmd/layer-3/live-documentation-explorer.mdmd.md:79`: "Unpinned 4 others, folded 2 directories away" (the status region).

  These are reports and status lines rather than labels. Doubtful.
- **One meaning per act, against what a click does in each place.** `AGENTS.md:19`: "one way of doing each thing". In practice a click does different things in each place:
  - `.mdmd/layer-3/live-documentation-explorer.mdmd.md:27` (World Map): "A hover peeks and a click pins".
  - `.mdmd/layer-3/live-documentation-explorer.mdmd.md:173` (2D): names read.
  - `.mdmd/layer-3/live-documentation-explorer.mdmd.md:77` (3D): "direct file clicks toggle shared pins".
  - `.mdmd/layer-3/live-documentation-explorer.mdmd.md:265` (3D Structure directory): "clicking toggles local discovery and its reader".
  - `.mdmd/layer-3/live-documentation-explorer.mdmd.md:217` (3D Structure bubble): "a click on a bubble opens its directory".
  - `.mdmd/layer-3/live-documentation-explorer.mdmd.md:149` (2D closed directory): opens.

  The owner asked for this to be resolved (C5).
- **Double-click.** `.mdmd/layer-3/live-documentation-explorer.mdmd.md:77`: "Local Map double-click navigation is omitted; Centre and Open are explicit controls." Against `.mdmd/layer-3/live-documentation-explorer.mdmd.md:27`: "A thing opens, by the wheel past half the view, a double-click or the link in its pinned panel, into the Local Map". The same line also has the wheel switching views, against `.mdmd/layer-3/live-documentation-explorer.mdmd.md:93`: "Nothing switches views on zoom or by surprise that did not before" (which exempts what came before).
- **One sign for one act, against a cell that does two acts.** `.mdmd/layer-3/live-documentation-explorer.mdmd.md:145` (a closed box): "A cell is drawn, not a control: it is no keyboard stop, and a press on it opens the box as a press anywhere on it does." `.mdmd/layer-3/live-documentation-explorer.mdmd.md:151` (an opened directory's hidden files): "A press on a cell pins its file, the existing pin act" and "Each mark is a button". The same drawing has two acts and two kinds of role.
- **Amber carries three meanings.** This is my observation and the document does not pair them.
  - `.mdmd/layer-3/live-documentation-explorer.mdmd.md:75`: "The cue is amber, never the pressed blue or the focus ring" (returns against the 2D order).
  - `.mdmd/layer-3/live-documentation-explorer.mdmd.md:265`: "Hubs are amber" (3D directory hubs).
  - `.mdmd/layer-3/live-documentation-explorer.mdmd.md:143`:
    ```
    in 2D Structure (grid), `Connections` glows amber with the exact count of unshown inter-file pair connections among shown cards
    ```
  - `.mdmd/layer-3/live-documentation-explorer.mdmd.md:265`: "the `Connections` toolbar button glows amber with the exact hidden reference count".
- **Where pops are remembered.** `.mdmd/layer-3/live-documentation-explorer.mdmd.md:203` (Connections shells): "Popped directories are the view's memory for this experiment, not the URL's, which is open." `.mdmd/layer-3/live-documentation-explorer.mdmd.md:217` (Structure bubbles): "The pops are the directory's **Open**, the opened set the 2D Local Map and the address share". Also `.mdmd/layer-3/live-documentation-explorer.mdmd.md:79`: Back restores "(not the 3D pops, which the address does not carry)". In one perspective there are two kinds of opening, and only one of them can be taken back by Back.
- **Authoring never a precondition, against a landing chosen by declared entries.** `.mdmd/layer-1/design-philosophy.mdmd.md:49`: "A useful map from a cold scan, with authoring an addition and never a precondition." `.mdmd/layer-3/live-documentation-explorer.mdmd.md:24`: "The landing follows the same lines: the one program, command, module or declared entry outside the sample roots is the first subject". Against `.mdmd/layer-3/live-documentation-explorer.mdmd.md:255` (3D): "the declared entries no longer start the picture, since the owner would require less authorial intent of the user." The 2D landing and the 3D start follow different rules.

---

## C. Open designs

Most significant first. "Owner so far" is as the document gives it.

1. **The card's composition, grow or slot** (`.mdmd/layer-3/live-documentation-explorer.mdmd.md:127`). It is headed "Open design, November 5" and says: "The owner's eye decides; the composition not chosen is to be deleted with its spec, and this paragraph replaced by the decision." Slot has been the default since November 5, Turn 11, and later paragraphs build on slot ("Narrow fixed-slot cards", line 95). No verdict is recorded, and grow was not deleted.
2. **Framing: By Hand or Follows Pins** (`.mdmd/layer-3/live-documentation-explorer.mdmd.md:87`): "Whether it becomes the default is the owner's to decide by eye." Step, Beyond the Hops and Descriptions Zoomed Out are also open trials (lines 89, 205 and 163), each with a default moved on November 24 (E).
3. **Direction Marks** (`.mdmd/layer-3/live-documentation-explorer.mdmd.md:91`): "**Direction Marks** stays off, a trial". Its *Against* value "runs against the owner's rule and is in the trial only to learn which convention a stranger brings".
4. **Way Down** (`.mdmd/layer-3/live-documentation-explorer.mdmd.md:93`): "It is a trial for strangers and the owner's eye, not a decision". Its report's wording is "the owner's to settle".
5. **Application-wide click semantics** (`.mdmd/layer-3/live-documentation-explorer.mdmd.md:179`, November 3): the owner "calls for zoom/text and application-wide click semantics to be resolved" and "The exact reading/retention gestures and zoom presentation remain open." No later line says this was resolved as a whole (see B, on clicks).
6. **Retiring the evidence reader** (`.mdmd/layer-3/live-documentation-explorer.mdmd.md:173`): "making that panel unnecessary is still an unfinished migration".
7. **Direction and legibility in 3D** (`.mdmd/layer-3/live-documentation-explorer.mdmd.md:60`): "How direction is carried in 3D, and how the web is made legible enough to find a thing in, are open." The sphere silhouettes (finding 20) "wait on the owner's eye".
8. **Legend** (`.mdmd/layer-3/live-documentation-explorer.mdmd.md:237`): "Which two words name the roles is a question open with the owner". The kinds' row against a cell's hover is also open: "the owner's choice between the two is open". The closed directory's shape (line 145) is "Tab, the default until they choose".
9. **Group Wrappers and shells** (lines 195–217): "Skin, Cloud and the rim remain candidates for the owner's comparison"; "the nesting fork, which stays the owner's"; "No objective weights or grouping strategy are selected yet." The 3D backing marks are "a trial since November 27, 2026 (not a decision)", and "the tests' ring waits on the owner" (line 211).
10. **History** (`.mdmd/layer-3/live-documentation-explorer.mdmd.md:261`): the History button stands "for now, until the consolidation pass the owner expects".
11. **Smaller open items, each the owner's:**
   - The Internals row: "how to give it room waits for the owner's choice" (line 137).
   - Citing Pull: "since the owner asked to see the pull before deciding on it" (line 267).
   - Approximation 0.3: "the builder's proposal [...] for the owner to confirm" (line 243).
   - Gravity and tether: "The October 22 gravity/tether recommendation remains a proposal" (line 65).
   - The mirror's form (line 317).
   - Other trials: Settle Hold (line 251), Scan Growth (line 259), Structure Lines (line 265), Flow Ancestors (line 143), Frame (line 285).
12. **Older open items:**
   - Line 35: "World Map scope semantics remain a separate design question."
   - Line 39: links share explorations, files carry authorship, "(proposed 2026-10-03, not settled)".
   - Line 185: source comments as the canonical home, left "at a design fork".
   - Line 27: "Open defect: wires and the dotted built-on line still pass through words".

---

## D. Reversals the document records

Runs of three or more come first.

1. **Hops shown by default: two, then one, then zero.** At `.mdmd/layer-3/live-documentation-explorer.mdmd.md:207`, one hop "had been the default since the owner's choice of 2026-11-07, "Yep. 1 turns out to be the better default in its current form", and two before that." Zero became the default on November 27: "**0 hops is SO MUCH BETTER!** [...] No matter what, this should be the new default." It was the owner's word in both cases. Two root rulings followed the same evening and put floors under zero (Off draws one hop; Structure draws one level).
2. **The 3D wire's colour: one colour, then a gradient, then white.** `.mdmd/layer-3/live-documentation-explorer.mdmd.md:60`: built October 30 "under the owner's choice of colour before any more geometry", and "The colour was withdrawn on 2026-10-31 at the owner's eye [...] Every reference wire is drawn in one colour again, white". The 3D key's direction row went with it (line 237).
3. **Marbles: off, on by default for two days, then off.** `.mdmd/layer-3/live-documentation-explorer.mdmd.md:231`. First "I think they are a worthy new default." Then on November 19: "I went back and forth and, you're right: for immediate understandability of the system, Marbes Off is superior." Marble Pattern was removed the same day (line 233): "if we do this, we have to do this all the way".
4. **How a card's description is read.**
   - On November 3 (`.mdmd/layer-3/live-documentation-explorer.mdmd.md:191`) the owner "explicitly retain[s] symbol-description hover and file-description hover".
   - On November 4 the root recommended "transient hover omitted".
   - On November 5 (line 121) "a description opens and folds only by a deliberate tap".
   - Books were there on November 4, gone in the slot trial on November 5 (line 127), and back on November 9 (`.mdmd/layer-3/live-documentation-explorer.mdmd.md:129`: "Fixed-slot cards therefore have books for actual on-card prose again").
5. **A card's box under zoom.**
   - Until November 5: the card shrank as it folded.
   - November 5 (`.mdmd/layer-3/live-documentation-explorer.mdmd.md:123`): "I really would prefer that the cards don't themselves resize when we zoom out", so "Zoom never changes a card's box."
   - November 13: the blank tall card was accepted "as the price of cards not moving" (line 157).
   - November 15: files only became the default at the overview (line 161).
6. **A card header's layout.** `.mdmd/layer-3/live-documentation-explorer.mdmd.md:135`: "until November 8 the controls stood in the card's top right corner, the name wrapped beside or below them, and on November 7 it was held to one line, cut where it ran out". Then the six principles the owner accepted. Then line 157: "this reverses there, on the root's call, the header round's acceptance of "branch-renderer / .ts" as the price of a filled first line, which the ladder keeps". The root reversed an acceptance in one mode only.
7. **The 2D arrival.** `.mdmd/layer-3/live-documentation-explorer.mdmd.md:85`: *Reading Size* was "the default until 2026-11-22". The pull-back was "proposed once before, as a pre-timed zoom-out on November 4, and not selected then". A trial followed on November 21, then the default on November 22.
8. **The 3D ring.** `.mdmd/layer-3/live-documentation-explorer.mdmd.md:255`: added on the evening of November 2 (the owner "leaned to the ring"), "narrowed, never removed" on November 5, and then "**Since November 18 the ring is drawn only with Group Wrappers Off**", after "I don't understand why we still have ringed nodes anywhere ever?"
9. **An opened directory: grid, then Flow, then steadier Flow.** `.mdmd/layer-3/live-documentation-explorer.mdmd.md:99`: the grid had stood "since 2026-10-07, a design the owner was not asked about". Flow was a trial on November 12 and became the default on November 13 ("in basically every place I look"). On November 24 came "Option C after calling Flow's pin reshuffle "too much surprise"" (line 143). Also on November 24, 2D Structure means the grid again, through the toolbar's unified button.
10. **A path asked against the drawing.** Refused at first. Then the search field said "4 files, the other way" (`.mdmd/layer-3/live-documentation-explorer.mdmd.md:299`). The way-down trial "exchanged the two ends itself" (line 93). From 2026-11-22 the path has been "answered whenever one runs between them in either direction" (line 327). Since 2026-11-24 the picture is mirrored for it transiently. Line 57 notes that the October offer of "the reverse question" ended.
11. **The history step panel: a list, then tall, then compact with a dialog** (A5; line 261, at the owner's word on November 11).
12. **A 3D name's threshold: six, then 18, then 12 px** (`.mdmd/layer-3/live-documentation-explorer.mdmd.md:103`). **3D wire thickness: 0.9, then 1, then 1.5** (`.mdmd/layer-3/live-documentation-explorer.mdmd.md:235`):
    ```
    thickness 1.5** (promoted from 1 on 2026-11-24 for cleaner wire legibility in dense 3D scenes; previously 1 from the owner's [October 26]([…]) choice over the October 24 selection of node resistance 0.45 and thickness 0.9)
    ```
    The last change in each run has no owner source (E).
13. **Single-step reversals:**
   - A second 3D click on a pinned subject: "before, it released the subject with the pin" (line 77, November 27).
   - Compact or Relaxed replaced by Whole or Local (line 221).
   - The declared-entry 3D start replaced by the archipelago (line 255).
   - The directory's Open button replaced by the chevron handle (line 149).
   - Count replaced by Cells under name (line 151).
   - The Drag lever removed (line 253).
   - Hover showing everything at once replaced by hover intent (line 271).
   - Wire glow removed (line 159).
   - Changed Files from white to the rest dimmed (line 261).
   - Unconnected, Descriptions Zoomed Out, Beyond the Hops, Step and Cut Counted (November 24; lines 95, 163, 205, 89).
   - The veil order: "Veiling the smallest groups first was built that morning and withdrawn the same day" (line 215).

---

## E. Whose decision

**Owner-sourced, as the document gives it:** Flow; three looks; files only; cells and their colour; Wire Answers; the mirror; zero hops; Skin; Swings; Marbles Off; Look After; Unconnected Folded; shared history; the compact step panel; the building rule; reveal in 3D only; the 3D click pinning; the header principles; edge and ring.

**Defaults changed on 2026-11-24 with no owner source in the text.** Of the November 24 changes, only Unconnected names the owner. The others carry weight:
- Step: "*With Its Lines*, the default since 2026-11-24" (`.mdmd/layer-3/live-documentation-explorer.mdmd.md:89`). This is inside a paragraph headed as a trial.
- Cut Counted: "default *On* since 2026-11-24 (*Off* until then)" (line 89).
- Name At "12 px by default since 2026-11-24" (line 103).
- Descriptions Zoomed Out: "the default since 2026-11-24 (Hidden before)" (line 163), in a paragraph headed "four values for the owner to choose among".
- Beyond the Hops: "**Next step** (default since 2026-11-24)" (line 205), in a paragraph headed "(not a decision)".
- Wire thickness 1.5 "for cleaner wire legibility" (line 235), replacing a value attributed to the owner's October 26 choice.
- The Connections/Structure toggle unified across 2D and 3D. Line 143: `following the owner's [November 22 Turns 12–14]([…]) feedback on directory-walk reshuffles`. My reading is that the feedback was about reshuffles, not a stated choice to unify. This makes 2D Structure the grid.
- The Structure Lines and Flow Ancestors trials (lines 143 and 265).

Against these, `.mdmd/layer-1/design-philosophy.mdmd.md:67`: "A trial is named a trial and is never the product by default."

**Root's or builder's rulings that carry weight:**
- `.mdmd/layer-3/live-documentation-explorer.mdmd.md:207`: "Closed on November 27, 2026, by the root's ruling (the owner was told and did not object): **with Group Wrappers Off the smallest picture is one hop.**", and the second ruling, Structure's floor of one level.
- Line 151: Cells under name as the default, "which of the two cell values became the default was left to the root, who chose Cells under name, the owner's to reverse".
- Line 85: "**The frame an arrival ends on holds what was asked** (the root's rule of 2026-11-22 [...])". The handle opens a directory: "the root's ruling that a directory opened is a directory opened" (2026-11-21).
- Line 201: "**What is seen is what is pressed (the root's ruling of 2026-11-23)**".
- Line 141: "The root's rule for the round: a card's box is set only by what the person chose to show at reading size".
- Line 157: the root's reversal of the header acceptance in the looks (D6).
- Line 191: reading persisted apart from pins and transient hover omitted, "the root’s recommendation [...] not a new owner quotation". This later stood against the owner's November 3 wish to keep hover (D4).
- Line 241: "The default **0.2** was selected by the agent" (Group Separation).

**Unsourced and weighty:** "Hubs are amber" (line 265). The grid default of October 7, which the document says was "a design the owner was not asked about" (line 99). The shipped gravity 0.025 and spring 0.5, "selected in the October 24 Connections pass" with no chooser named (lines 239 and 245).

---

## F. Anything else that does not cohere

- **The document's date.** `.mdmd/layer-3/live-documentation-explorer.mdmd.md:3`: `_Current as of 2026-11-24.` The text holds changes of November 27 (lines 77, 97, 207) and November 29 (line 225).
- **Where open designs live.** `AGENTS.md:66`: `Current view behavior and open designs are in [the Explorer design](.mdmd/layer-3/live-documentation-explorer.mdmd.md)`. The design system's index, `.mdmd/layer-2/design-system/design-system.mdmd.md:50`, puts "a design question still open with the owner" in direction.md. The Explorer design does hold dozens of open designs (C).
- **The header's claim about dating.** `.mdmd/layer-3/live-documentation-explorer.mdmd.md:3`: "other sections describe the implemented design unless explicitly dated as history". Many dated paragraphs keep superseded present-tense claims (A3, A5–A9). The convention does not tell a reader which dated paragraph is history.
- **Checked items that hold open parts.** Lines 60, 61 and 63 are checked, yet each holds a part that is "open" or "put to the owner".
- **One word, several things.**
  - "Structure" is a 3D containment tree (line 265) and the 2D grid (line 143).
  - "Connections" is a 3D layout, a 2D Flow toggle, a zoom look (line 139, "*Connections*, the third to the sixth press") and a card's control (`+N connections`).
  - "Force Graph" survives as the 3D view's name in the references. `.mdmd/layer-3/live-documentation-explorer.mdmd.md:394`: "The Force Graph: the 3D force-directed view"; and line 401. Line 16 says the 3D view is the Local Map's representation.
- **Presets retired, but described in the present tense.** `.mdmd/layer-3/live-documentation-explorer.mdmd.md:221`: Compact and Relaxed's values "remain the defaults of the advanced controls [...] and nothing else of them". `.mdmd/layer-3/live-documentation-explorer.mdmd.md:227`: "Compact uses narrower column/card/directory gaps [...] Relaxed uses stronger shape preferences". Line 229: "Both presets retain the same coupling and size meaning". Line 281: "Every lab command accepts `--preset compact|relaxed`". It is unclear which preset's numbers are the defaults today.
- **Two compositions kept against "one way of doing each thing".** Grow and slot (C1). The ladder and the three looks. Grid and Flow. The cards' two overview forms. Each is "one choice away and keeps working". `AGENTS.md:19`: "a second implementation of one problem means the architecture is wrong". Line 127 itself says the composition not chosen "is to be deleted". Doubtful: these may count as levers rather than second implementations.
- **The Details drawer.** `.mdmd/layer-3/live-documentation-explorer.mdmd.md:223`: "coordinates with the Details drawer". Line 187, inside a history section, says: "The current product still opens Details on inspection".

---

## Not covered

- The design system's two documents that hold the rules themselves (`visual-foundations`, `interaction-and-accessibility`). Several items above (amber, glow, hover intent, target sizes, motion) may be settled or contradicted there.
- `direction.md`, the decisions log, `boards.mdmd.md`, `world-map.mdmd.md` and `change-over-time.mdmd.md`, which the Explorer design defers to.
- No record was opened. Every attribution to the owner or the root is the document's, and none was checked at the source.
- Paragraph-length lines mean a cited line number often covers several dated layers. The quotation identifies which.
