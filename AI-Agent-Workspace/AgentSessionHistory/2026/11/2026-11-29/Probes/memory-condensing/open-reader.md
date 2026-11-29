# Independent reading: "Open with the owner", old section against the new direction.md

Read 2026-11-29. Old line numbers are the old file's (section file line + 41). New line numbers are the working-tree `AI-Agent-Workspace/Memory/direction.md`.

**Read in full:** the old section (62 lines). The new section (lines 42 to 105). New lines 108, 186 to 189, 242 to 264, 307, 312, 327, 407, 436, 478. A word-level diff of everything in the old and new files outside the section, so every passage that was inserted or changed elsewhere was read whole: new 15, 24, 108, 189, 254 to 256, 258, 281, 375 to 376, 383, 415 to 417, 437, 447 to 449, 458 to 460, 488 to 490, 504 to 505. Nothing else outside the section changed. **Only searched:** the rest of direction.md, plus owner.md, ideas.md and narrative.md, the Nov 22, 24, 25 and 27 summaries, and the Nov 22 record's Turn 5. **Code read:** `types.ts` (the lever constants and their comments), `local-storage.ts` `getDefaultTuning`, `force-graph-focus.spec.ts` (`PRESS_BOUND`), `forceGraphShells.ts` (`DRAWN_FILES`), and `.claude/` plus `~/.claude/settings.json` (searched for deny rules). Read-only git: `git log -1 056f70c7d`, `git merge-base --is-ancestor`, `git log -S'settleHold: 0.02'`.

## Count

| entries | carried | weaker | changed | missing, rightly left | missing, a loss |
| --- | --- | --- | --- | --- | --- |
| 176 | 156 | 5 | 2 | 13 | 0 |

## Changed

1. **Old 48 (Nov 25 list), "for their eye … the pills and the two glows".** The old section itself answered this. Old 46 says: "*Answered that day and off the November 25 list:* the card's mark for both kinds of backing." New 74 lists it again as open: "For their eye and not yet judged: the folder grid as the default, the four-case pills **and the two glows** …". The same new file says otherwise in two places. New 14 says "What they did judge on 2026-11-27 changed it: the split halo is gone". New 342 says "November 25's halo split purple over green is gone ('Let's go with C')". So the new list puts back as unjudged something that was judged and replaced on 2026-11-27. "The two glows" should go; "the four-case pills" stays.
2. **Old 52, "The transition is their idea … built beside two plainer forms … behind a lever, Mirror Turn, for their eye."** New 258 adds: "today the lever's values are `turn`, `slide` and `cut`, the turn the default (`MIRROR_TURNS`, read 2026-11-29), **and which they prefer is not recorded**." The record says otherwise:
   - `types.ts:581-583`: "the first, the turn, is the default: the owner played with it on 2026-11-22 and chose it by eye ("The mirror icon and interaction is _AWESOME!!!!!_ It is SO FUN and SO USEFUL!!")".
   - owner.md 428 and narrative.md 365 hold the same words, from Turn 12 of the November 22 record.

   Strictly, they praised the turn and were never shown the three side by side. But "not recorded" is wrong as it stands.

## Weaker

1. **Old 48, "the 3D hub as a plain star with the new forces".** The hub is rightly dropped as overtaken by zero hops (new 62). But the forces of 2026-11-25 themselves are also off the list, and they are still unseen by the owner. New 313: "**The owner has not seen either in motion**; Settle Hold was a question for their eye since 2026-11-19 and was decided by that root. Root's values, theirs to reverse." The new list mentions the forces' round only as the date Settle Hold became 0.02 (new 59). Lost: the new forces as an item waiting on their eye.
2. **Old 52, "*Still unanswered from the November 21 table:* … and the two probe pages for their own machine".** Their Chrome run is recorded at new 415 ("*What their Chrome showed:* …"), and new 413 keeps root's recommendation of a probe on Edge. The Nov 24 summary still listed "optional Edge local-app & one-list Windows checks" as open. The new list keeps the one-list page (85) but no longer says the Edge run is still asked. Lost: the open status of the Edge run, as optional or as dropped.
3. **Old 52, "*Decided on 2026-11-22* (Turn 5): a route asked from the page is told from the page, root's recommendation taken ("Let's go with your recommendation on it")".** New 257 (unchanged by this pass) says "told from the end the person asked from … **root's ruling of 2026-11-22**". The only place the owner's acceptance stood was the old section. owner.md 51 has the quotation, but it is filed under how root reports and does not name the route. Lost: that the owner took the recommendation. ("The drawing keeps what offers before what uses" is rightly left: the route mirror of 2026-11-24 overtook it, new 257.)
4. **Old 88, "A refused command reached another way, three times in one night".** The moved bullet (new 489) has no date at all, and its "as root told them at 14:30 UTC that day" has no day to refer to. The date survives only in the list (new 95, "on 2026-11-20").
5. **Old 94, "A press must return at once …".** The moved bullet (new 490) keeps "went red on the landing", "two tests written that night" and "root's first work after the landing", with no date and no name for which landing (it was the history's landing of 2026-11-20). The date survives only in the list (new 94).

## Missing, a loss

None found. Every question, answer, number and quotation of the old section is either in the new file or rightly left. A dropped quotation that stands whole in owner.md is counted as carried, and noted below.

## Check 1: questions moved off the list

| Old question | New evidence | Verdict |
| --- | --- | --- |
| Step default (old 50, 52, 56) | New 188: "since 2026-11-24 it frames the newcomer with its lines (`step: "lines"`), root's promotion under the owner's leave of that day." Also `types.ts:543` and the Nov 24 summary ("Settled today … `Step = With Its Lines`"). | answered |
| Drag (old 50) | New 315: "**Every drag swings** (the owner's eye, 2026-11-23 …: "I like \"Swings\" a little bettter")". | answered |
| The 3D start veiling the main body (old 52, 56) | New 299: "Since 2026-11-22 the budget of drawn files is 2,048 (`DRAWN_FILES`, read 2026-11-29), so nothing is veiled at this repository's start … root's rulings on the owner's word". The budget holds: `forceGraphShells.ts:587`. Still open there: "DNN's main body is larger than the budget". The old task link (`explorer-holds-a-large-map.md`) is gone, which is harmless. | answered |
| Wire Answers (old 52, 56) | New 188: "a wire's words can be entered and copied (Wire Answers is on, by their word)". Their words are whole in owner.md 372. | answered |
| Where the command line keeps its list (old 52, 56) | New 415: "*Decided:* the command line keeps its list … as root recommended". | answered |
| The linked server's line (old 66) | New 383: "they answered on 2026-11-20 … "I would generally suspect the SQL Server piece?" A lean, taken as the design". | answered |
| The 3D settle's tail (old 56) | New 479: "**The known red of 2026-11-19 is green** … `force-graph-discovery.spec.ts:70` among the passed". | overtaken |
| The three pull-back forms and Arrival Waits (old 56) | New 188: "The arrival is the owner's choice of 2026-11-22, built that day as the default … rests at reading size for at least 1.5 s and for as long as a pointer or focus stays on its card". `types.ts:518-525`: the owner's "Reading, Then Neighbours, Look After" chosen "by eye among the three forms", and Arrival Waits "attended" since 2026-11-22. One problem: new 407, a dated paragraph this pass did not touch, still says "two forms … and Arrival Waits, are in Tuning for their eye", and new 188 does not name the forms or the lever. | answered |
| "Next step" beyond the hops (old 62) | New 57: "Next Step … is the default (`BEYOND_HOPS`, read 2026-11-29)". It does not say on whose word. | overtaken |
| Flow as the default (old 99) | New 74 (in parentheses) and new 192: `directoryLayout: "grid"` is the default. `types.ts:452` confirms it. | overtaken |
| Which of the four lines is the "visual nightmare" (old 50) | New 307: "Since 2026-11-25 the default draws a reference only for a hovered file and along a path". New 62 keeps that default for their eye. The Nov 24 summary also calls the diagnosis settled. | overtaken |
| SQL catalog names (old 66) | New 449, their words. | answered |
| Single-file test page for their work machine (old 66) | New 417: "the bar is theirs to judge and is not asked again". | answered |
| Single file as the next large build (old 66) | New 401: "their preference of 2026-11-21 runs the other way". But new 421, untouched, still says "Root's recommendation, put to them and not answered: the single file …". The old section's pointer that corrected this is gone. | answered |
| The superseded caches (old 64) | New 376. | answered |
| Plain-star hub, and `tests · 556` (old 48, 64) | New 62 (in parentheses). | overtaken |
| Reading Size stands until their eye has compared the two (old 64) | New 189: "which is what the owner's choice of the next day (the entry above) answers". | overtaken |
| A documentation reference as a relation of its own (old 56) | New 436: "Punted by the owner on 2026-11-22". It waits, as their punt. | answered |
| The six things root took back (old 58), and the history's workers, the stack's edge and the rest (old 91 to 93) | New 50, 375, 460, 488, 505. Each is now marked root's own since 2026-11-21. | answered |
| "The two probe pages" (old 52) | See Weaker 2. | not fully shown |
| "The new forces" (old 48) | See Weaker 1. | not fully shown |

## Check 2: the new statements "read 2026-11-29"

| Statement | Holds? | Evidence |
| --- | --- | --- |
| `BEYOND_HOPS`: Next Step is the default | yes | `types.ts:416` `["next-step", "everything"]`; `local-storage.ts:116` `beyondHops: BEYOND_HOPS[0]`. |
| `MIRROR_TURNS`: `turn`, `slide`, `cut`, the turn the default | yes | `types.ts:588`; `local-storage.ts:88` `mirrorTurn: MIRROR_TURNS[0]`. But the clause beside it, "which they prefer is not recorded", does not hold (Changed 2). |
| `PRESS_BOUND` is 500 ms in `tests/e2e/force-graph-focus.spec.ts` | yes | Line 200: `const PRESS_BOUND = 500;`. "The whole run of 2026-11-27 passed" agrees with new 479 (803 passed). |
| Settle Hold is 0.02 by default since 2026-11-25 | yes | `getDefaultTuning` in `local-storage.ts:116` has `settleHold: 0.02`. It was introduced by `8b1dd1972` on 2026-11-25 ("… and resolve Settle Hold"). |
| Direction Marks: none by default | yes | `types.ts:565` `["none", "along", "against"]`, "the first, none, is the default". |
| No Late Moves lever in today's page | yes | No match for `late moves` or `lateMoves` in `packages/explorer/src` or `tests`. |
| No deny rule for `git push` | yes | The repository's `.claude/` holds only `skills/` and `worktrees/`, with no settings file. `~/.claude/settings.json` has no deny or push entry. |
| `056f70c7d`, the extract keeping paths, names and lines and no code | yes | `git log -1`: "Merge the hand reading of 222 PowerShell wires as a test the reader can fail, with an extract of four public repositories that keeps paths, names and lines and no code". It is an ancestor of `main`. |
| `DRAWN_FILES` is 2,048 (new 299, relied on by new 62) | yes | `forceGraphShells.ts:587`. |

## Check 3: dangling references in moved text

- **New 459:** "found that night and left alone … Both are older than the night." No night has been named when the sentence starts; the closing parenthesis supplies 2026-11-20.
- **New 460:** "shown by the last reviewer". There is no antecedent. In the old text it was the last reviewer of the history's landing of 2026-11-20, which this bullet does not mention.
- **New 489:** "three times in one night", and "at 14:30 UTC that day". No date anywhere in the bullet (Weaker 4).
- **New 490:** "on the landing", "that night", "root's first work after the landing". No date and no name for the landing (Weaker 5).
- **These resolve correctly:**
  - New 189: "(the entry above)" is 188, the arrival of 2026-11-22.
  - New 254: "the two entries that follow" are 255 and 256.
  - New 256: "the design above" is the proposal in 255.
  - New 448 and 449: "(The same turn.)" is the Turn 16 cited in 447.
  - New 505: "the same proposal" is 504.
  - New 258: "Turn 7" and "Turn 8" are cited in its own head.
  - New 15 and 281 now point at Pins, clicks, search and paths, which holds the entry.
  - New 24: "whole in owner.md". "It'll do for now" is there.
- **Links:** every anchor the new list uses resolves to a heading of the new file. These targets also exist: the condensing README, `links-seen-again/README.md`, the 2026-11-29 reply heading, the five summaries' "Asked of the owner and not answered" headings, owner.md#the-outer-scale-and-the-world-map (which holds the mirror's words at 428), and owner.md#interaction-and-orientation.

## Check 4: stale statements carried along, or left standing beside the move

- **New 74, "the two glows" as not yet judged.** Contradicted by new 14 and new 342 (Changed 1).
- **New 86, "Whether the README carries the four pictures that show faults until the faults are mended (2026-11-22; it does)".** The Nov 24 summary has it "Settled today and off this table: … README gallery faults". The Nov 24 record retook all 19 README pictures and mended the faults in `json.png`, `powershell.png` and `java.png`. The old section was already stale here, and the new list carries the staleness on.
- **New 258, "which they prefer is not recorded".** Contradicted by `types.ts` and owner.md 428 (Changed 2).
- **Not moved, but now without the old section's correction beside them:**
  - New 407 says the pull-back forms and Arrival Waits "are in Tuning for their eye". New 188 and the code say the owner chose on 2026-11-22. It is dated telling, but it reads as current.
  - New 421 says the single file was "put to them and not answered". New 401 records their preference of 2026-11-21.
  - New 327 says Settle Hold is "0 by default". It is dated 2026-11-19, and new 313 and 59 give 0.02.

## Carried (compact)

**Old 44.** Intro, "a build made for comparison …": new 44.

**Old 46, the Nov 27 list.**
- Kind switch (55); zero-hop strength (56); `#5dbe5a` (76); "Beyond the Hops: Everything" (57); bubble-cell marks and Group Wrappers Off (58); lighter 3D marks (58); 2 px ring (67); `main` with a red (93); one click on the pinned bubble, "We can continue…" (52); Moonlit Ink colour (76).
- Decided: Edge and ring, with Rings kept (342); zero hops the default (7, and the code); marks' colours as built and no "army" palette (342); backing marks in both maps, never a door (344, 7); the link to be filmed (312); red cases, and fixtures for those that keep failing (478).
- Answered: the card's mark for both kinds (342). The summary link (46).

**Old 48, the Nov 25 list.**
- Collapse pills (65); palette names (76); the layout button's cue and the neutral dot (66); stretch items (97, with the Windows job in Next 13); folder grid for their eye (74); portals, conduits and pulses (62); the page that scans (85).
- Decided: neutral dot, hover-and-path and the Mirror clamp tried (66, 307, 257); the 2D and 3D layout buttons each their own (307); purple means a document links or cites, green means tests (346); straight 3D wires, taper and bundling deleted (333).

**Old 50, the Nov 22 list.**
- README pictures (86, stale); vision level (90); "why unique" (102); Settle Hold or a rest rule (59); dashes (80); route strip wording (68); the link not carrying the mirror (84, 258); phone (73).
- Decided: the sixth value (108, owner.md 183); the mirror button (258); how root reports (46, owner.md 51); usage not codified (owner.md 50 only); no timer (owner.md 217 only); not open to contributions (owner.md 439 only).
- The 11-23 correction (46). Step (188) and Drag (315), as in Check 1.

**Old 52, answered 11-22.**
- Five values stand, "no notes" (108); value field, "Metadata's fine" (108); the arrival (188, owner.md); Wire Answers with an enterable panel (188, owner.md 372); the command line's list (415); veiling, "annoys the heck" (299); the extract, "Yep! Go ahead!" (437); drag brings the simulation back (315); the reference relation punted (436).
- Dashes, one-list page and Step (80, 85, 188); Chrome probe findings (415); how root reports (owner.md 51).
- The mirror: raised by them with quotations, root's reading, RTL (258); decided at Turn 7 with its quotation (258); root's rulings on the link and on RTL text (258); the transition and the Mirror Turn lever (258); "kept the chrome icon" (415).

**Old 54, the Nov 21 closing.** Philosophy on trial and "bubbled up" (108); field or directories (108); the sixth value (108); second and third titles (102, 108).

**Old 56, Nov 21 after 18:15.**
- Step (188); dashes (80); Wire Answers and Direction Marks (188, 68); veiling (299); the 222-wire extract (437); reference kind (436); the command line's list (415); one-list page (85); pull-back forms and Arrival Waits (188, code).
- Answered: stored form, Windows PowerShell path, evidence chosen and never applied in silence, which arrival (407).

**Old 58, five days read back.** The count (50); where the tool runs, "both" (401); the taken-back list (50); "not read at this commit" (78); scratch-branch merge (96); deny rule (96); six verbs (102); `D:\` (100); the asset gap (90).

**Old 60.** Not one by one (48), with the forces' removal noted.

**Old 62, eye 11-18.** Ring's mend (61); "Next step" (57); grey ball (61), whose Turn 20 parenthetical is held at 351 and 370; scenario suite (98); design system's forks (98); World Map reset (80).

**Old 64, eye 11-19.**
- Settle Hold (59); Framing, and the pull back into following (70, 189); the sixteen and twenty runs (189); folder-task cut-off (189); Bare frame (70); pointer's rest (60); curved arrow (87); off-range mark (78); Flow price (71).
- How questions reach them (46, owner.md); superseded caches (376); Clear all pins reversible, the survey, one mechanism, the 09-30 fork and root's corrected recommendation (254, 52); Pages run red (78).

**Old 66, the packet.** Twelve questions and five trials (46); test page (417); single file (401); linked server (383); Late Moves (69); SQL catalog (449); stranger's docs hypothesis (440).

**Old 68 to 77, answered 11-20.** All moved word for word: 255, 256, 449, 383, 447, 448, 376, 417. The removal at 04:19 UTC is now told once for both caches, which is consistent with old 64 and old 74.

**Old 79 to 85.** Day branch (504, with its quotation in owner.md); "It'll do for now" (owner.md, pointer at 24); the proposal's counts (504); parent summary (375); digest of 156 messages (505); two holds (488); exports (505).

**Old 87 to 97.** Open, close and pin (254, 52); refused command (489, 95); submodule (458, 90); physics steps (59); nesting (460); kept worker and its numbers (375); stack-limit file (460); press (490, 94); `exclude` (459, 90).

**Old 99.** Zoom looks and the ladder (74, 33); history in the bubbles (78, 371); card composition (74); T3 (80).

**Old 101.** C map (90); what the product is (102); readable link and authoring into a file (88); both blanks (88); how a board is authored (80); declarations and the word for openings (80); first screen with no board (80); Whole in 2D (72); tighten a clock (94).

**Old 103.** Small questions (104).

## Missing, rightly left (compact)

- Old 48: plain-star hub (overtaken by zero hops, new 62 and 14).
- Old 48: "That session's closing reply is not in its record" (a day's telling).
- Old 50: which line is the "visual nightmare" (overtaken, new 307).
- Old 52: the drawing keeps what offers before what uses (overtaken by the route mirror, new 257).
- Old 52: "open, a matched trial owed for their eye" on the mirror (overtaken by the decision at 03:41).
- Old 52: "With a builder since 03:49 UTC" (telling).
- Old 56: the 3D settle's tail (green, new 479).
- Old 56: the `.tfignore` Keep fork (overtaken, as the old text said).
- Old 58: root's grouping of what waits (replaced by the arrangement by subject; kept in the count's README).
- Old 64: Reading Size the default until their eye (overtaken, new 188 and 189).
- Old 64: `tests · 556` and the 1,024 limit (overtaken by 2,048, new 299).
- Old 64: "So the next dev day begins with that packet" (telling).
- Old 99: Flow the default, then the grid's deletion (overtaken, new 192).

Also dropped, and harmless: the old 56 task link for the veil; the mirror route "as a second piece once the route's telling has landed" (built 2026-11-24, new 257); the packet's "each with root's recommendation".
