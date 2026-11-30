# The current design documents, cross-read against each other

A reader's report of 2026-11-29 (written 2026-11-30), historical, made for the fault-lines map. Read-only; nothing here is a decision. Where a passage is "the owner's", that is how the document gives it unless I say I checked; I did not go to the records behind any quotation. A quotation set in a code span, because it holds a file name or code, drops the original's own inner backticks and bold marks; nothing else in it is changed.

## Coverage

| Source | How read |
| --- | --- |
| `AGENTS.md` (85 lines; last commit 2026-11-23) | read whole |
| `.mdmd/layer-1/design-philosophy.mdmd.md` (160 lines; last commit 2026-11-22) | read whole |
| `.mdmd/layer-2/design-system/design-system.mdmd.md` (57 lines; last commit 2026-11-19) | read whole |
| `.mdmd/layer-2/design-system/visual-foundations.mdmd.md` (821 lines; last commit 2026-11-27) | read whole, in five ranges |
| `.mdmd/layer-2/design-system/interaction-and-accessibility.mdmd.md` (683 lines; last commit 2026-11-30) | read whole, in six ranges |
| `AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/Probes/design-system/README.md` (106 lines) | read whole |
| `AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/open-close-pin/README.md` (153 lines) | read whole |
| `AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/reversibility/README.md` (193 lines) | read whole |
| `packages/explorer/src/client/palette.ts` | searched only: one `grep -n` for `selected:`, `onSelected`, `cue:`, `directory:` (to test A1 to A4) |
| the two design-system halves | searched only: `grep` for "undo", "open, close and pin", "Open Things", "three states"; and for the six values' names |

Short names used below: AG = `AGENTS.md`; DP = the design philosophy; DS = `design-system.mdmd.md`; VF = Visual Foundations; IA = Interaction and Accessibility; FK = the 2026-11-18 findings (fifteen forks); OCP = the open-close-pin proposal; RV = the reversibility survey (full paths in the table above).

---

## A. Statements that disagree today

**A1. How many palettes there are, and which.** VF `.mdmd/layer-2/design-system/visual-foundations.mdmd.md:113`:

```
Four palettes exist, chosen in Tuning → Colour. [...] On 2026-11-25 the owner retired `Proposed` and `Vivid kinds`, promoted the refined `Graphite Vivid` to the default, and kept four distinct choices:
```

Against, in the same document: VF:124 `From palette.ts, TODAY.ground and TODAY.line; the three palettes share them.`; VF:217, the identity table, still has columns "Proposed" and "Vivid kinds"; VF:231 "Proposed and Vivid set every second value to its meaning."; VF:268 "Vivid kinds clears the distance floors below."; VF:287 `state.selected: #0091ff in Today, #f2f2f2 in Proposed and Vivid kinds.` And DS `.mdmd/layer-2/design-system/design-system.mdmd.md:56`: "Colour is the only property whose table is held by a test today (one palette, and a unit test that fails on a colour written outside it)". Newer: VF:113 (2026-11-25 in its text). My guess: the others are stale 2026-11-18/19 text. The palette file gives Today's selection as `#1e9bff` (`packages/explorer/src/client/palette.ts:273`), not `#0091ff`.

**A2. Whether every palette's words pass contrast.** VF:120: `Every palette passes all contrast, perceptual separation, and non-text floors measured by palette.test.ts.` VF:280 lists among what holds `text.onSelected on state.selected (>= 4.5:1)`. Against: VF:183's row gives `text.onSelected` as `#ffffff` at "3.23 on `#0091ff`"; VF:194: `*Broken* in every palette: button.action-btn draws bold white words on #0091ff at 3.23 to 1`; and IA `.mdmd/layer-2/design-system/interaction-and-accessibility.mdmd.md:442`: "The code still shows one failure in every palette: the action button's white on `#0091ff` at 3.23". Newer: VF:120 and VF:280 (2026-11-25). The palette file now has `onSelected: "#08101a"` for Today (`packages/explorer/src/client/palette.ts:271`). My guess: VF:183, VF:194 and IA:442 are stale; but the palette test measures tokens and the action button is a stylesheet, so both could be true (doubt labelled).

**A3. Whether Today, the old palette, breaks the identity floors.** VF:190: "Today's palette is excused exactly its nine identity distances and nothing else, so its words are held too (since 2026-11-19)." VF:257: "*Broken* under Today:" (then `#0091ff` as kind, pin and selection; green as pin and test kind). Against VF:118: `Today preserves the pre-pass palette, upgraded on 2026-11-25 to pass every contrast and perceptual separation floor (shortfalls(TODAY) === []).` Newer: VF:118. Guess: VF:190 and VF:257–260 stale.

**A4. The cue's amber against the directory's orange.** VF:266: `*Broken in every palette*: the 3D button's cue, amber #e9b86d, stands 7.5 from the directory kind's orange #e9984d, and both are drawn on the 2D map`. VF:229 still gives `signal.cue` as `#e9b86d`. Against VF:115 (Graphite Vivid's "coral-amber backward cues (`#f5a06f`)") and VF:280: holds for all four palettes "including [...] `signal.cue` vs `kind.directory` (`>= 15` full)". Palette file: `cue: "#f5a06f"`, `directory: "#c66a08"` (`packages/explorer/src/client/palette.ts:282`, `:276`). Newer: VF:280. Guess: VF:229 and VF:266 stale; fork 5's first half looks settled in the code but the text still says broken.

**A5. What colour a changed file wears in the history.** VF:293 (2026-11-24): "The changed file of the history step shown wears lemon-solar gold (`history.changed`: `#ffe638`/`#ffe438`/`#ffe848` [...]) as a crisp Fresnel rim in 3D and outer ring/glow in 2D". Against, in the same document: VF:228, `history.changed` is `#ffffff` in all three columns; VF:296 "In 2D a changed card wears the history's white edge under Glow"; VF:299 "Every 3D reference wire is also white [...] Among marbles, under Glow, the white ball reads "unpainted" rather than lit"; VF:752 "or the changed glow white (Glow)". And IA:454: "each step lights its changed files white against a dimmed scene." Newer: VF:293. Guess: the four "white" passages are stale; fork 14 was answered (by gold) without the text around it changing.

**A6. Whether the two Back buttons do different jobs.** IA:474:

```
only the sidebar's tooltip says "Back to the last place", and the two do different jobs (places against the reader's own history), so the criterion does not bind them.
```

RV `AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/reversibility/README.md:42`:

```
**They are one mechanism.** The sidebar's Back, the reader's own Back (in the reading dialog and the narrow reader), the browser's Back, Alt+← and the mouse's side button all call `window.history.back()` [...] The design document's line that "the two do different jobs (places against the reader's own history)" describes no difference in the code.
```

FK `AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/Probes/design-system/README.md:93` had already withdrawn "interaction finding 20 (Back named two ways)". Newer: RV (measured in a browser 2026-11-19); IA's sentence is the 2026-11-18 text. Guess: IA:474 is stale, and the exception it grants under WCAG 3.2.4 rests on it.

**A7. Who decided that a 3D click pins.** IA:122: "In 3D a click on a sphere pins, on purpose (the owner's decision of 2026-11-02)"; IA:115 "the owner's decisions of 2026-10-15 and 2026-11-02". Against OCP `AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/open-close-pin/README.md:16`: "The owner asked for less than was built: "even if a click does not cause a node to be pinned in the 3D Local Map, that at least a _subsequent click_ on a node can in some way _release_ it from the network ..." [...] Making the click a real pin was the agent's choice". Newer: OCP (2026-11-20). Guess: IA's attribution is the stale one; this rule carries the "mode error" of fork 13.

**A8. Which two glows are "the exceptions".** VF:59: "The owner has asked for a glow on a pinned thing and on a commit's changed files. Those two glows are meant to be the exceptions." VF:335–337, same document: "**The two exceptions the owner asked for.**" / "A path's wires at 0.9 in 3D: owner, 2026-10-30, a path reads over its web." / "The glow on a pinned row or file (`--offers-pin-glow`)." Two different pairs under the same name. Neither looks newer (both 2026-11-18 text). No guess at which is stale; it may be that one list is of glows and the other of things drawn above rest (doubt labelled).

**A9. The has-tests hue.** VF:260 (under Today): "The has-tests violet stands 8.7 from the document kind's violet." VF:226 gives Today's `hasTests.mark` as `#46c320` (a green) and notes "corrected 2026-11-27, the table had kept the violet of 2026-11-18". Newer: VF:226. Guess: VF:260 is stale; the document itself admits its table had drifted.

**A10. When the documents were "as of".** VF:3: "Every status below was checked against the code on 2026-11-18 by a reader who had not written it"; IA:21 places every line "at `4856acf3`". Both carry statuses dated up to 2026-11-29 that no such reader checked.

(Settled since, not live: RV:38 and OCP:23 have a click on the subject's pinned sphere move the subject; IA:118 (2026-11-27) has the second press take back "the pin alone".)

---

## B. Rules that pull against each other while both stand

### Named by the documents themselves

- DP `.mdmd/layer-1/design-philosophy.mdmd.md:73`, the owner (2026-11-20) as given: "Reality will likely push back against us and force us to be unable to maximize all of our values simultaneously." Its six trades (DP:79–86) each name who paid, e.g. DP:82 "Words wait for a hover [...] | Explanation"; DP:86 "It stays a trial until the stall is cured at its cause. | The motion, for now". Each value's "What it costs" (DP:23, 32, 41, 50, 59, 68), e.g. DP:23 "We leave things unexplained on screen that a paragraph would explain."
- OCP:29: "Each of these is the owner's, and no design gives all of them in full." (section C). FK:54, fork 7: "*Cost:* new controls on screen, against your wish for few." VF:268 (B8). VF:692 "What it costs, said honestly." IA:118 "Its cost: a press never releases the subject".
- IA:156, the owner's own reversal, as the document gives it: "I know I said we should ignore user inputs during 3D graph population when going from 2D to 3D, but I've never seen what it would look like to be in the 3D local map _as it is being built from scans_". The document: "Whether the suspension stays is the owner's to decide with the trial."

### Not named as a tension, but both cannot be had in full

**B1. One way of doing each thing / at least two ways.** AG:19: "One source of facts, one engine, one way of doing each thing; a second implementation of one problem means the architecture is wrong." DP:55 "One source of facts, one engine, one way of doing each thing." Against IA:37: "Anything a person can do, and above all any move between places, has at least two routes." with the owner as given, "expect there to almost always be _at least two_ ways to do anything in the program (a stance I'd most strictly apply to navigation". DP:48 quotes the same owner words under "It meets you where you are". Doubt: one may be about implementations and the other about a person's routes; the words themselves oppose.

**B2. A trial is never the default / trials that are the default.** DP:67: "A trial is named a trial and is never the product by default." Against IA:56 "(Wire Answers, a trial of 2026-11-21, on by default since 2026-11-22)"; VF:691 "A trial. **The default is the turn, because the owner played with it and chose it by eye**". Kept to the rule: IA:180 "a trial since 2026-11-19, By Hand the default until the owner has seen it." VF:691 also records a root's rule overruled by the owner's eye: "a rule that stood in for their eye before they had looked and was withdrawn when they had."

**B3. Motion that explains / a weak machine; two like cases settled two ways.** DP:86 keeps the arrival's zoom-out a trial while it stalls on a slow machine. VF:692, the mirror's turn, the default: "On a heavy picture (86 cards, 220 wires) the turn puts about a dozen frames on screen with one hitch of about a fifth of a second". Whether the arrival's zoom-out is on by default I could not tell from these documents (doubt).

**B4. Words behind a hover / no meaning that lives only on hover.** DP:22: "Words of our own held to the last second, behind a hover." DP:82: "Words wait for a hover". Against IA:35: "Touch screens have no hover, so a meaning bound to hover does not exist for them."; IA:644: "so a tooltip may only repeat the accessible name or description, never carry a fact found nowhere else."; OCP:37 (section C). IA:646: `*Broken* where a fact lives only in a title` (the seed's group size, a shell's file count, a card's coverage, the legend's sentences).

**B5. Few words of ours / an absence must say what to do.** IA:631: "a sentence of ours appears only where nothing else can say it: a refusal, an absence, a path's result." IA:654: "**Rule: an absence or error says what is so and what to do, in one sentence, without blame and without the word "click"**". IA:656 then counts as a failure `"Nothing found" offers nothing to do.` IA:475 (WCAG 3.2.6): "Help exists in the World Map only". IA:635: "the sidebar, reader placeholder and World Map help carry more of ours than the rule allows." So the help a standard asks for and the rule of few words meet at the same lines.

**B6. Never shrink text / fitting.** AG:67: "Never shrink text to make room." DP:22: "Names that are never shrunk to make room." Against VF:410: "so a held size on screen lies between 0.87 and 1.15 of its reading size." (VF:88, the owner as given: "the agreed floor of four fifths"); VF:393: "A description is still a pixel larger than the name it describes. That is the accepted cost of the fits"; VF:534: "At the overview look the handle is 21 to 12 px tall, held as tall as the strip allows."; VF:84: "a name is cut with an ellipsis and a count wider than the card leaves the picture; it is never drawn smaller." Room is paid by cutting, by leaving the picture, or by thirteen per cent.

**B7. Fixed sides / the mirror; the owner on both sides.** VF:235, the owner (2025-12-03) as given: "However you want to color code that (which is green versus which is blue) is A-okay by me, but stick to it: Input = left, Output = Right." VF:741, the owner (2026-11-22) as given: "So long as we keep the color coding consistent, it should be okay to run in reverse". AG:68 resolves it: "a reader may mirror the picture, which exchanges the sides and keeps the colours." A further pull: VF:741 "Never a mixture: one picture reads one way", while IA:440 says "routes asked from the using end mirror transiently (2026-11-24)", and VF:689 `transient pathReads for routes asked from the using end`. A picture that turns itself round for a path is not a reader's choice; against DP:37 "nothing is applied or overridden in silence" (doubt: I did not see whether it is announced).

**B8. One hue, one question / a mild collision accepted.** VF:254: "No two meanings that can stand in one view share a colour or sit near one." Against the owner, VF:249 as given: "I still aesthetically lean towards "mild color meaning collision" as the better of the 3 options"; and VF:749, the has-tests ring "is the test kind's colour in every palette." VF:263 puts the choice to the owner: "If the product means it, the rule as written is wrong for them and should say that kin meanings may share a hue; that is for the owner."

**B9. Cut, don't boost / colour that teaches / marks that invite; the owner on both sides.** VF:58, the owner as given: "it's far better EQ practice to trim what you don't need versus boost what you like"; "we definitely have an overall color excess problem". VF:71, the owner (2026-11-17) as given: "color is a pedagogical tool that we should not be afraid to use to teach with. If you are a composer, you must permit yourself to use dynamics". VF:762, the owner (2026-11-27) as given: "those rings are exactly what should make the user _want_ to enable 'Show Tests' or other checkboxes. Those should be visible. The test-backed and doc-backed nodes are things which are somehow 'truer' than others". Same day, VF:757: "the instant-but-_neutral_ understandability you propose with C rings to me as an option which doesn't imbue so much of my own opinions into the visuals." VF:755 keeps the tests' ring "with its wash and glow", a glow VF:59–60 count beyond the two allowed. A mark meant to be neutral, and meant to say "truer" and to invite.

**B10. Never by colour alone / reduced motion.** VF:795: "Any fact told by hue is also told by a second channel wherever a person is expected to read it." IA:440: `under reduced motion the flow stops (styles/world.css:153) and colour alone is left`. Honouring one need takes away the second channel another need relies on. VF:801 also: "**Documented:** told by colour and by position alone".

**B11. Desktop and mouse / it meets you where you are.** IA:539: "**Rule: the Explorer is designed for a desktop or laptop window from 1280×800 up, with a mouse or trackpad and a keyboard.** Below that it must remain usable for reading (the reader fills the screen), not for exploring." Its reason, IA:540: "the owner's work is on a desktop". Against DP:46: "Each gets everything, in the form that suits it." The touch pass is "deferred" (IA:505, IA:557–559); DP:67 "No date buys a shortcut" (doubt: a deferral is not a date).

**B12. The keyboard reaches everything / few controls.** DP:95 (WCAG table): "Two ways to anything, the keyboard among them; reversible; nothing moves under the pointer". IA:318: "Status: **broken**. Turning the 3D camera and panning either map to an arbitrary place have no key". IA:467 (2.5.7): "**Fails**". FK:54: "*Cost:* new controls on screen, against your wish for few."

**B13. The same bytes for the same input / a picture that differs.** DP:97 (Robust, a pipeline): "The same bytes for the same input". IA:590: "The 2D cards are measured from the page's own fonts, so one picture can differ between machines"; IA:592 "the pixel picture is the viewer's." IA:163: "the continuing layout search may move a drawn picture once to a cheaper one." Doubt: DP:97 is in the pipeline's column; a shared link is a person's.

**B14. Nothing moves under the pointer / exploring while the map grows.** DP:95: "nothing moves under the pointer". IA:156, Scan Growth: "zoomed in, a named sphere slid some 180 px between two frames four seconds apart, so what a person loses is their place, not their click."

**B15. A sign of more counts only what is switched on / a ring shown for a switched-off kind.** VF:774: "Any sign of "more" counts only the kinds that are switched on." VF:762: "a tested file's card wears its ring with Show Tests off" and "A mark is never a door". VF:763: "with Group Wrappers Off no ring of backing is drawn, since a ring there says "more is connected", and the documented keep their rim: an open question." Doubt: whether a backing ring is a "sign of more" is exactly what VF:763 leaves open.

**B16. Motion only for a change of place, nothing above rest / flow pulses.** VF:674: "A change that is not spatial is not animated for its own sake." VF:331: "Nothing related is raised above how it stands at rest." Against IA:421 (2026-11-25, no source given): `gentle focused Offers → Uses wire flow pulses in 2D (... drawn only on active paths, hovered/focused neighborhoods, ...)`. Doubt: a pulse may be read as showing flow, a fact, as the World Map's flow is (VF:753).

**B17. Whose settings a link shows.** IA:610, the owner (2026-11-16) as given: "by default, no. Opening a sent link shouldn't cause your local settings to change." IA:611, the owner (2026-11-29) as given: "Should be up to the person who shares the link as to whether they want to share the same Tuning settings." VF:113: the palette "is their own setting and is not carried by a link". "Your word honoured" (DP:37) has two people in it here: sharer and receiver.

**B18. Neutral chrome / the meaning of blue.** VF:284: "What is selected, active, pressed or focused is drawn in a neutral, so that every hue on the screen is information." Status *Proposed* (VF:289). IA:205 lists among focus rings `the World Map's ring in the offers colour (styles/world.css:455)`. AG:68: "Blue identifies what an interface offers". Today's selection is still a blue (`#1e9bff`, `packages/explorer/src/client/palette.ts:273`).

**B19. Inspect, pin and centre are separate / a 3D click pins.** IA:120: "In 2D a click inspects, Pin retains, Centre moves the subject; none of the three does another's work." IA:122: "so **the same click on the same file means "read it" in 2D and "keep it" in 3D**. This is recorded, not settled by a reason this document can give". IA:36 "One grammar for every input". OCP:22 names it: "A designer calls the result a *mode error*".

**B20. Focus changes nothing / focus moves the camera (doubt: a camera move may count as indication).** IA:35: "only a click, a tap, Enter or Space *changes* the picture." IA:57 (2D focus): "and the camera brings the focused control into the frame." Also IA:40 "a word of ours drawn on screen is the last resort" against IA:77 "the one hover in the product that draws our text".

**B21. Every act can be taken back / what the design system has no rule for.** DP:39, the owner as given: "we need to ensure that our interactions are reversible. If they are not, then we need to be rethinking a bit." IA:114's rule covers a second identical click only. RV:14: "38 can be taken back exactly by some route today; 23 partly; 12 not at all." A search of both halves for "undo" finds only IA:114 and IA:277; the design system holds no rule for a page-wide undo, for the cameras (RV:32), or for a single World Map move (RV:27).

---

## C. The fifteen forks and the things "being traded": where the design system stands now

The fifteen forks are at FK:48–62.

| Fork | Now | Where |
| --- | --- | --- |
| 1. Which palette is the default | **Settled, a fourth way**: neither Today, Vivid kinds nor Proposed, but Graphite Vivid; Proposed and Vivid kinds retired. No owner quotation or link given. Stale lines remain (A1). | VF:113, VF:115 |
| 2. The scales | **Open**: every scale still *proposed* (type, weights, smallest word, families, radii, spacing, layers, shadows, icons, durations); "will drift". | VF:437–450, 486–493, 536, 569–590, 643–649, 719–730; DS:56 |
| 3. How a floating panel shows it floats | **Open, stated as a fork**: "Whether the rule or the product should change is a fork for the owner". | VF:149, VF:567 |
| 4. The glows | **Partly settled by a later choice**: the documented card's mark has "no halo, wash or glow" (2026-11-27); the tests' ring keeps "its wash and glow"; the offset subject glow is still listed *broken*; the 11-18 principle still counts the has-tests glow as beyond the two. | VF:60, VF:348–351, VF:755 |
| 5. Two colour clashes | **Cue/directory**: text says both broken (VF:266) and held (VF:280), see A4. **Has-tests hue**: has-tests now takes the test kind's colour "in every palette" (VF:749), which is the "near kin may share" option in practice, while VF:263 still says the wording "is for the owner". | VF:263, 266, 280, 749 |
| 6. Circle or pill | **Open**: "Which statement the product keeps is in the findings." | VF:484 |
| 7. Turning 3D / moving a World piece without a drag | **Open, silent on a choice**: 2.1.1 and 2.5.7 "**Fails**". | IA:318, IA:449, IA:467 |
| 8. A pause for the World Map's flow | **Open, silent on a choice**: 2.2.2 "**Fails**". | IA:453 |
| 9. The card's body | **Open**: "A card's body does nothing"; "Enter on a focused card body [...] Not recorded." OCP:118 would make both Select. | IA:59, IA:191 |
| 10. Two loading signs | **Open**: "holds; two signs for one state". | IA:212 |
| 11. Our words and their case | **Open**: sentence case "proposed; broken at [...]". | IA:650–652, IA:635 |
| 12. A shared link and the receiver's settings | **Mended 2026-11-29, then reopened**: shown, never saved; "Open since 2026-11-29" (B17). | IA:607–612 |
| 13. What a click means across the maps; the wheel | **Open**: the clash table stands; the 3D second click changed 2026-11-27 (subject kept); the wheel is "the open ticket T8". | IA:59, IA:186–191 |
| 14. White as the history's lit file | **Settled in one paragraph (gold, 2026-11-24), contradicted in four others** (A5). | VF:293 against VF:228, 296, 299, 752; IA:454 |
| 15. Rounder directory corners | **Silent**: no rule written; the shape table lists 12 px "Large containers". | VF:468 |

The seven things "being traded" (OCP:31–37), against the design system now:

| Traded | Now | Where |
| --- | --- | --- |
| Add and subtract quickly | Kept in 3D: a click pins, a second takes back that pin. | IA:59 |
| Read one thing without moving the place | Holds in 2D only (B19). | IA:120–122 |
| The first thing tried must not cost the picture | Partly: since 2026-11-27 "a press never releases the subject"; the cost moves to the tray's Clear all. | IA:118 |
| Every act can be taken back | Partly; no page-wide undo in the design system (B21). OCP's proposal (three states, Undo, Open Things Kept) appears nowhere in either half; IA:112 defers to "the design of open, close and pin" as if still to come. | IA:112, IA:114–118 |
| The address is the thing you share | Holds for "the exploration", "never the viewer's look"; open for layout settings. | IA:607–612 |
| Few presses of Back to leave | **Silent.** No rule on what Back steps through; IA:474's "different jobs" contradicted (A6). | IA:474 |
| Almost none of our words; no meaning only on hover | Both stated as rules; the first broken in the chrome (IA:635), the second broken where facts live only in a title (IA:646). | IA:35, 40, 631–646 |

---

## D. Whose decision

### Rules the documents give in the owner's words (as the documents give them; not checked against the records)

Each of these carries a quotation at the line given: blue and green, the hues delegated (VF:235); the mirror (VF:686, VF:741); a kind by colour (VF:249); bright outside, dark inside (VF:161); the 3D name at "_the very last second_" (VF:420); icons with names (VF:629, IA:337); hover intent, "Models live on text. [...] This is a bias we must account for." (IA:81); content on hover (IA:88); the drag's swing (IA:147); framing (IA:170, IA:177); WebGL refused, "We want this to be able to run on absolute garbage" (IA:584); links (IA:610, IA:611); veils (VF:785); backing marks (VF:757, VF:762); portrait cards (VF:528); transitions (VF:677); no network (IA:43); the sixth value, "**The owner decided otherwise**", against the root's recommendation (DP:127).

### Rules resting on an agent's ruling, or attributed beyond what the source says

- **The interaction principles are all called the owner's.** IA:31: "Ten rules that everything below applies. Each is the owner's, made precise." But "One grammar for every input" rests on IA:36 "Owner, 2026-10-15, taking the agent's proposal whole: "This sounds great! Let's go ahead and give it a go!""; "Intent, not attention" (IA:35) cites a remark about World Map popovers and an `owner.md` heading; "Say what is happening" (IA:44) gives no quotation.
- **The reversibility rule's name.** IA:115: "the owner's decisions of 2026-10-15 and 2026-11-02, which [...] heads "A click pins, a second releases" (a heading's words, not the owner's)". The 3D click as a pin: see A7.
- **Sphere size as exposed interface.** VF:744: "Owner, 2026-10-13, quoting back the agent's "position suggests coupling, size suggests exposed interface" and answering "Phenomenal. Yeah, we're aligned. Please implement."" (FK:98 says the same.)
- **The root's rulings that stand as rules:** VF:155 figure and ground, "Measured and decided by the root on 2026-11-15"; VF:787 "So root raised the budget to 2,048" (VF:791 "2,048 is an interim number"); VF:763 "**A mark never outweighs what it marks** (the root's review of the first build, the same day)"; VF:79 "the root's review of the first 2D pass, 2026-11-19"; IA:95 the wire's reach, "The root's ruling of that day gives the rule in these words."; IA:102 picking in 3D, "the root's ruling of 2026-11-23 on the owner's first two values"; IA:585 WebGL asked late, "the root's ruling of 2026-11-21".
- **An agent's words given as the owner's?** VF:79 cites "the owner's standing "honest signs of hidden content"", which is AG:67's own wording ("honest signs of hidden content"), and "our software shuts up and the scanned materials do they talking", with no date or place (doubt: may be the owner's, unlocated).
- **Agent readings and choices.** VF:478, rounded corners: "that reading is the author's, not the owner's" (status "Holds at 6px"). IA:417, reduced motion: "(level AAA, adopted here because the product's motion is large and frequent: a whole map flies)".
- **Weighty changes of 2026-11-24 and 25 with no source at all:** the default palette (VF:113, "the owner retired" with no quotation or link); solar gold (VF:294 gives a paraphrase, "changed files must stand out immediately during history playback without erasing kind or marble identity", as the owner's, without quotation marks); the quiet availability dot, VF:303 "(2026-11-25, preventing alarm fatigue and mode ambiguity)"; Name At lowered to 12 px, VF:420 "after the Tuning defaults sweep"; new defaults for Step and Cut Counted, IA:169 ("the default since 2026-11-24", "default *On* since 2026-11-24"); flow pulses and exit portals, IA:421 and IA:342; `text.cardUnconnected`, VF:177; the foot gap, VF:84. DS:40 says "A rule for which no reason is found is not written as settled. [...] it goes to the owner."
- **Numbers with no chooser named:** IA:81 "The dwell was chosen from 250, 350 and 500 ms"; IA:150 "Eight ticks a frame is a starting value for the owner's hand to judge."; IA:308 the 760 px and 480 px thresholds for the modal reader; IA:540 the desktop rule ("the owner's work is on a desktop", no quotation).
- **In the guide and the philosophy:** AG:46–50, the model table and "never max", no source; DP:83 "The owner refused it", no quotation; DP:82 and DP:86, no source.

FK:16 is the precedent: "fourteen quotations given as the owner's were paraphrases, Memory headings, other people's words or misdated."

---

## E. Exceptions (where one rule gave way to another)

Visual Foundations: VF:59 "Fading is the default, not a ban."; VF:62 "What was asked about is never the irrelevant."; VF:84 a name "cut with an ellipsis"; VF:159 "A person may set the two apart."; VF:188 "A disabled control is exempt."; VF:190 Today "excused exactly its nine identity distances"; VF:268 "the least bad option so far, not as the answer."; VF:321 a switched-on document at full strength at the frontier, "the switch asked for it"; VF:335 the two exceptions to "nothing is drawn above rest"; VF:393 "the accepted cost of the fits"; VF:419 a lone thing at zero hops "is named at rest whatever size it draws"; VF:445 "A decorative marker may be smaller."; VF:540 "The map's own geometry, above, is not under this rule."; VF:691 "Under reduced motion it is always the cut."; VF:753 the World flow "except under reduced motion"; VF:761 at the overview "two rings cannot both be drawn apart"; VF:762 "A mark is never a door"; VF:782 "never the start's main body while anything else can go"; VF:791 "A body that alone holds more files than the budget is still veiled whole".

Interaction and Accessibility: IA:77 the World Map's hover is "indication within the rule"; IA:80 "The one grace"; IA:87 "the one grace beside the sphere's actions"; IA:98 "A returning connection's lace still takes the pointer itself"; IA:107 "except under the pointer or an open menu"; IA:118 "One case does not return"; IA:122 a 3D click pins "on purpose"; IA:139 "Back does not restore the 3D Connections layout's pops"; IA:156 "with one exception on trial since 2026-11-22"; IA:163 the picture may move "once to a cheaper one"; IA:169 "A fresh subject is not a step"; IA:315 "Not held"; IA:419 "The one fade in its place"; IA:474 "so the criterion does not bind them" (A6); IA:539 "not for exploring"; IA:571 `style-src 'unsafe-inline'` "remains"; IA:611 "until then they are carried as before"; IA:636 "Allowed by the owner, 2026-11-21, for progress: two lines of ours".

The guide and the philosophy: AG:30 "use a workaround only when the owner asks for one", beside DP:64 "no workaround stands where a mend belongs"; AG:52 a builder "may use one subagent of its own tier"; AG:62 "block only genuine framework or builtin names"; AG:68 "a reader may mirror the picture"; DP:40 "Chosen and not yet built"; DP:86 "The motion, for now".

---

## F. What else does not cohere; how the six values appear as reasons

**F1. The design system almost never gives the six values as its reasons.** DS:34–38 allows three kinds of reason: Owner, Principle, Measured. The values are none of these. A search of both halves finds "the map does not lie" at IA:100, IA:102, IA:636 and VF:786, and "a person can see it" at IA:102; "It is yours", "It meets you where you are", "As simple as possible" and "Do it the right way" are never named, and neither half links the philosophy. Where a value appears it is filed as a principle (VF:786 "Principle: *the map does not lie*", though DS:37 defines a principle as one "of perception or interaction design, or a criterion of a published standard"), or it backs a root's ruling (IA:102). Yet DP:24 names the design system as where the first value's rules live. The halves' own six principles (VF:47–96) and ten (IA:31–44) are a third list beside the values and WCAG's four. Possibly a matter of dates: halves 2026-11-18, values 2026-11-22.

**F2. "A rule changes here in the same commit as the product change that moves it"** (AG:66; DS:56) does not hold for colour. The 2026-11-25 palette change left five or more stale passages (A1–A5, A9), and VF:226 says so itself: "corrected 2026-11-27, the table had kept the violet of 2026-11-18".

**F3. Open questions are kept where DS says they do not belong.** DS:50 excludes "a design question still open with the owner". But the halves hold several: VF:149 "a fork for the owner"; VF:263 "that is for the owner"; VF:484; VF:761 "It is the owner's to keep or drop by eye"; VF:763 "an open question"; VF:791 "it is open"; IA:156 "the owner's to decide"; IA:367 "is left open"; IA:611 "Open since 2026-11-29".

**F4. A change of voice in the late entries (observation, doubt labelled).** Entries dated 2026-11-24 and 25 use words the rest does not, and give no source: VF:115 "zero token shortfalls"; VF:293 "a crisp Fresnel rim"; VF:303 "preventing alarm fatigue and mode ambiguity"; IA:342 "the 4-case symbol disclosure pills"; IA:421 "zero idle overlays". Each of the six-part entries elsewhere names its why, where, check and status. These sentences do not. I did not look for who wrote them.

**F5. "Nothing grades itself" (AG:16) against how rules are checked.** Many rules give "**Checked by.** Nothing." (VF:148, 288, 347, 434, 566); one, "The owner's eye" (VF:771). IA:485: "No screen reader [...] and no automated checker (axe-core) has been run against the Explorer." And DS:40, "A rule for which no reason is found is not written as settled", against VF:478, kept as holding on "the author's, not the owner's" reading.

**F7. The proposal of 2026-11-20 is missing from the current documents.** OCP's three states, its Undo, "Open Things Kept" and its answers for Back appear in neither half; IA:62 still has "an opened directory is a pin", which OCP:141 would change. Whether the owner answered it is not in these documents.

**F8. The philosophy's WCAG table (DP:92–97) promises what IA records as "**Fails**"** (2.1.1, 2.2.2, 2.5.7, 4.1.3 at IA:449, 453, 467, 483). Consistent if the table is an aim; it does not say so.

**F9. "No minimum version stands in for the thing" (DP:64)** beside a design system whose scales and checks are mostly *proposed* (VF:809 "Proposed, not built") and whose components pages and browser pass are "Not written yet" (DS:25). Honest increments or the thing forbidden: the documents do not say.

---

## Not covered

- Not read: the Explorer design (`.mdmd/layer-3/live-documentation-explorer.mdmd.md`), the decisions log, `direction.md`, `owner.md`, the vision, and FK's companion files (`visual.md`, `interaction.md`, `verdicts.md`). Many rules here defer to them, so some disagreements may be settled there.
- No quotation was checked against its day record, so section D repeats each document's attribution as it gives it.
- Code was searched only in one grep of `palette.ts`. The colour claims in A1 to A4 should be checked against `palette.test.ts`, which I did not open.
