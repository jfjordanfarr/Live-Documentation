# Fault lines inside the current direction document

A reader's report of 2026-11-29 (written 2026-11-30), historical, made for the fault-lines map. It reads one current document, `AI-Agent-Workspace/Memory/direction.md`, for where it pulls against itself and against `AGENTS.md`.

**Line numbers.** `dir:N` is line N of tonight's working copy (`/tmp/claude-1000/-workspaces-Live-Documentation/482a10f2-f8a8-4238-993c-bb5e685e9707/scratchpad/direction.sharing.md`, 534 lines). The committed file (538 lines) held the same text at every line I checked by search (84, 351, 400, 430, 439), so the quoted words can be found there by search. `AGENTS.md:N` is the guide.

**Quotations.** Every quotation of the owner is "as the document gives it"; none was checked at the records. Words not marked as the owner's are the document's own (written by a root).

## Coverage

| Source | How read |
| --- | --- |
| `reader-brief.md` (scratch) | read whole |
| `AGENTS.md` | read whole (85 lines) |
| `direction.sharing.md` (scratch) | read whole, lines 1 to 534, in 20 ranges |
| `AI-Agent-Workspace/Memory/direction.md` (committed) | searched only: one `grep -n` for three sharing phrases, and a line count |

No record, summary, `owner.md`, `ideas.md` or layer-3 document was opened.

---

## A. Decided against decided

**A1. Markdown is canonical, against facts stored as data with Markdown exported.**
- `AGENTS.md:7`: "Markdown is canonical; the Explorer and CLI are peers rendering the facts the Live Docs carry." And `AGENTS.md:58`: "Everything the Explorer or CLI shows must be derivable from the Live Docs."
- `dir:125` (undated in the entry): "**Markdown stays canonical.**" with the owner: "I really and truly believe that the _simplest_ correct form of a program is the _most_ correct form of a program."
- `dir:426`, root's answer of 2026-10-03, still standing as text: "so inside a file the question dissolves; the markdown beside the code stays canonical."
- `dir:463`, 2026-11-19, the owner: "I think it's time to try, eh?"; then "Export on demand, I'd expect." And the document's own hedge: "So it is tried on a branch and is not yet the product: the guide's "Markdown is canonical", the vision and the decisions it revises [...] stand until the trial is accepted."
- `dir:404`, 2026-11-21: "by their leave of 2026-11-19 a scan's facts are to be tried as data, Markdown exported on demand".
- `dir:406`, 2026-11-21, the owner's "lean": "the compact binary layout with text exported on demand ("Agreed. Yeah looks like this will have to be our lean.")".
- `dir:458` (checked 2026-11-27): `The Explorer and inspect still read the Markdown mirror` (the document has `inspect` in backticks).
- So three current entries call Markdown canonical, and two call a binary stored form the owner's lean, with the cutover named in Next item 5 (`dir:16`) as "the end of "Markdown is canonical" as the guide states it". The document reconciles them only by "a trial". A third candidate for where authored words live is also open: `dir:229` "the source as the canonical place for authored words".

**A2. What a file-kind switch may do to the 3D arrangement: two words of the owner, only one cited at the fork.**
- `dir:318`, 2026-10-31: "Their tie-break for where galaxies sit: "minimizing the amount of surprise that would occur by toggling on and off other file types.""
- `dir:316`, 2026-10-17, the owner of the same effect: "just enable and disable certain archetypes/file types over and over and see the microgalaxies drift further apart."
- `dir:284`, 2026-11-18, the owner: "I would hope to see different structures depending on which permutation of file types I have active. That's almost certainly very useful." The document: "it is kept as a promise, not left as an accident."
- The open fork (`dir:311`, 2026-11-27) is written against the 2026-11-18 words only ("against a spatial reading of their "different structures depending on which permutation of file types I have active" of 2026-11-18"); the 2026-10-31 tie-break, which speaks to exactly this, is not cited there. The two words pull opposite ways: least surprise on a switch, against a different structure per switch.

**A3. Clocks in the tests: kept red, then dropped, then moved to other fixtures.**
- `dir:505`, 2026-11-12: "I personally like that this keeps going red because it literally makes the perf a red-hot sticking point."; on a frozen sample, "I understand from a consistency standpoint but I personally like that it keeps pushing us to improve perf." The document: "So no clock is loosened, moved or removed".
- `dir:510`, 2026-11-19, the owner: "We should drop all the timer-based test requirements that are flaky due to the shared computational resources and cook completely." Root's reading told to them: "no existing case is deleted or loosened".
- `dir:501`, 2026-11-27, the owner: "perhaps use alternative _fixt_ures for things which keep failing".
- `dir:504`, root's guard of 2026-11-19 to 23: "a case that asserts a number or an arrangement belongs on a sample that does not grow" (against the owner's 2026-11-12 preference to keep cases on the growing map).
- `AGENTS.md:62`: "Never weaken a valid threshold, exclude a troublesome path or skip a test to obtain a pass".

**A4. One grammar for every input, against a click that means different things in the two maps.**
- `dir:248`, 2026-10-15: asked "How might we try, in your estimation, to make the interaction semantically more universal for input format?", the owner accepted "a visible target for every meaning": "This sounds great! Let's go ahead and give it a go!"
- `dir:249`, 2026-10-20: inspect first in 2D, "This superseded click-to-pin on a card's body in 2D."
- `dir:279`, 2026-11-02: in 3D a click pins and a second releases, "This superseded inspect-on-click in 3D (2026-10-31)."
- Both stand today (`dir:254`: "2D inspects on a click and pins by its own button (2026-10-20), 3D pins on a click and releases on the next (2026-11-02)"); the owner's own later word there: "Probably not. We probably need to go back to the UX drawing board and be holistic with respect to" [...].

**A5. A kind switched off is counted by nothing, against marks drawn whatever the switches.**
- `dir:275`: "so hops, groups, membranes and every sign of more count only what is on." (the owner's rule of 2026-11-18 per `dir:343`).
- `dir:343`, 2026-11-27, the owner: "even when the docs/tests node types are not selected to be rendered"; "Those should be visible." The document reconciles: "which was said of counts and of the ring that meant "more here", not of a file's own marks." Then extends it: "One rule for both maps" (see C), changing 2D: "the 2D test ring no longer waits on Show Tests".

**A6. The owner's weak machine, against the owner's history in full.** (A pull of aims more than a contradiction.)
- `dir:402`, 2026-11-21: "We want this to be able to run on absolute garbage, even if some amount of precomputation time with reasonable progress indicators is required to do so." (an 8 GB VM); and `dir:362`, 2026-10-16: "my dev machine at work has a measly 8GB of RAM".
- `dir:371`, 2026-11-19, of all three history rungs: "but that is the aspiration to achieve, yes. There's no reason we shouldn't be able to eventually achive all 3 rungs exactly as you say, and we should."; told the cost, "Then we should really do it."

**A7. One main branch until release, against a branch a day.**
- `dir:127`, 2026-09-27: "a single main branch is what we'll use. We will begin splitting into feature branches when there becomes risk of endangering the main branch or end users (i.e. post-release)."; 2026-10-26: release is "the point at which we stop committing to main directly and our life becomes a life of PRs".
- `dir:528`, 2026-11-21: "They took a branch a dev day" [...] "and merges without squashing or rebasing"; `AGENTS.md:54` "Each dev day works on a branch of its own". `dir:127` carries no note that it is superseded.

**A8. Nothing sent, against a copy sent back** (theme 4): `dir:117` (2026-09-26 to 30) "A colleague should be able to change their copy and send it back"; `dir:402`, 2026-11-21, the owner: "Nothing leaves the machine and I would just share my screen".

---

## B. Decided against open

- **B1. Glow's grey ball: open in the list, resolved under its subject.** `dir:61` (Open, the 3D map): "A changed file under Glow reading as a grey ball among marbles; the ring's mend (2026-11-18, for their eye)." `dir:354`: "**Resolved on 2026-11-24 (`af46b0ea1`).**" (The resolution is root's build; whether the owner judged it is not said.)
- **B2. Settle Hold: open in the list, made the default by a root.** `dir:59`: "Settle Hold, or a rest rule that does not sit on the tail's own speed (2026-11-22; Settle Hold was first put for their eye on 2026-11-19 and is 0.02 by default since the forces' round of 2026-11-25)." `dir:312`: "Settle Hold was a question for their eye since 2026-11-19 and was decided by that root."
- **B3. One click on the pinned bubble: accepted, still listed.** `dir:52`: "accepted as built for now on 2026-11-27 ("We can continue to improve from there")", while `dir:44` says "an answered question leaves this list the day it is answered".
- **B4. Whether documents with no references are nodes.** Open at `dir:90` ("their own question back, to be measured first", 2026-11-20); `dir:463` says documents as nodes is "the owner's thought, taken into the trial" with "Not settled: whether a document that links nothing and is linked by nothing is drawn (their lean of 2026-10-22 was to leave it out" [...]; `dir:476`, 2026-10-22: "But would you include docs which _do not_ cite anything? I personally wouldn't but I'm open to being convinced otherwise."
- **B5. "Whether the vision is brought level now or after the store's trial" (`dir:90`, 2026-11-22)** is already answered by `dir:463`: the guide and vision "stand until the trial is accepted".
- **B6. What a link carries: open, while a Tuning rule is in force against the owner's newer word.** Open at `dir:84` and `dir:449`. `dir:434` (Now): the address carries "Tuning's layout settings"; `dir:440`, 2026-11-29, the owner: "Should be up to the person who shares the link as to whether they want to share the same Tuning settings."; `dir:447` lists Tuning in every address as "Ruled by an agent and never confirmed by the owner". So the built behaviour stands on an agent's ruling the owner has spoken against, pending the open question.
- **B7. Framing.** Open at `dir:70` (Follows Pins against Out To Files), while "By Hand is the default by root's reading of the playtests" (`dir:70`, `dir:188`).
- **B8. The Pages run on a history failure.** Open at `dir:79` "(2026-11-19; root chose red)".
- **B9. Philosophy titles.** Open at `dir:101` ("Whether the philosophy's second and third titles are reworded"), while `dir:107` gives the owner of the five as written: "I really just have no notes".
- **B10. What the product is.** Open at `dir:101` and `dir:115` ("I agree that this is unresolved."), while `AGENTS.md:7` states it: "Live Documentation turns source files into a map of what they expose and how they connect".
- **B11. 3D membership lines.** Small question `dir:534` "whether 3D membership lines show at rest (shipped on hover only)", against the owner at `dir:303`, 2026-10-14: "Having no connector wires for them was weird. Let's keep connector wires for them." (Doubt: the owner's words may not have said "at rest".)
- **B12. The history's workers: taken back as root's, yet "asked and not answered".** `dir:50`: "Taken back by root that day as the lead developer's own, and no longer put to them: the history's workers" [...]; `dir:374`: "Asked of the owner then and not answered: whether to build it next".

---

## C. Whose decision

**Root's rulings that carry weight, not shown confirmed by the owner** (the document usually marks them "theirs to reverse"):
1. `dir:38`: the World Map's frontier "Deferred by root's recommendation of 2026-10-28", over what "was the owner's order of 2026-10-07 and 08".
2. `dir:50`: of about 85 waiting questions, "50 where no answer came and root's choice stands".
3. `dir:143`: the standing method "So a choice is built, made the default with its way back kept, and shown." (root's reading of the owner's aphantasia remark).
4. `dir:184`, `dir:187`, `dir:310`: defaults promoted on 2026-11-24 "under the owner's leave of that day to change defaults that are plainly better" (first-line descriptions zoomed out, counted cuts, step framing, `beyondHops: "next-step"`, wire width, Name At). Beside it the owner at `dir:417`, 2026-11-19: "I see you changing the defaults to accommodate design choices."
5. `dir:312`, `dir:319`: every 3D force default ("the stored defaults now [...] are root's selection by eye of 2026-10-24 [...] not an owner verdict"; the 2026-11-25 round, "The owner has not seen either in motion"; "Root's values, theirs to reverse").
6. `dir:332`: by a root, "not yet seen by them": fog, opaque spheres, "wires between two unpinned neighbours hidden at rest while anything is asked about", five landmarks. Hiding drawn connections at rest bears on "The map does not lie" (`AGENTS.md:16`).
7. `dir:221`: "Decided by root: the ranking reads backward the fewest references".
8. `dir:203`, `dir:205`: "root's rule of 2026-11-16, its cost not yet seen by the owner"; Cells under name, "root's choice".
9. `dir:215`, `dir:217`: the corset's gap and the deck's standing, each "by root's reading".
10. `dir:256`, `dir:257`, `dir:447`: the mirror not carried by a link (2026-11-22).
11. `dir:298`: the drawn-file budget, the veil's order, shell weight and depth ("Agents' calls the owner may reverse").
12. `dir:326`: "the long settle is a fault of the motion, and the bound is not raised."
13. `dir:331`: documents at the folders' one size, "root's design".
14. `dir:359`, `dir:369`: the step dialog's pause, the camera rule, Dim as the default.
15. `dir:363`: "Standing as recommended, unmentioned: the sequence never in the Live Docs and never in localStorage; the address carries the commit".
16. `dir:402`: "The page that scans by itself [...] set down by the board of 2026-11-20 as "not on this road", is what their second answer asks for, the third time they have asked".
17. `dir:418`: "A stranger maps their own folder (root's recommendation of 2026-10-28 [...] standing until the owner moves it; their "your broader point is right" supports it without deciding)".
18. `dir:426`: "viewing and mapping never write" and the order "the self-saving viewer with a blank board comes first and the scanner later" (root's).
19. `dir:441`: "a plain `node=` address, which has no sharer, pins nothing" (root's reading, "told to them that night and not answered").
20. `dir:458`, `dir:460`, `dir:461`, `dir:465`: the engine's and readers' rulings, each on a measurement (PowerShell "loaded, else unique", C# resolution reach, SQL strings, history tree rules, the stored form's design). These decide what the map draws.
21. `dir:463`: "Root's rulings for the trial" (facts in a folder that ignores itself, nothing derived committed, export one way) and "**Given up, and to be said to the owner as such:**" (whether said is not recorded there).
22. `dir:483`, `dir:511`, `dir:529`: items "root's own to decide since 2026-11-21".
23. `dir:127`: "root's reading, unconfirmed: a number may dip inside a longer piece of work".
24. `dir:261`: "Deepest level available" read by root "was put back to them and never confirmed".
25. `dir:24`, `dir:416`: "the board's dates are root's targets"; "the seven repositories of the standing run are root's choice."
26. Smaller, of the work: `dir:499`, `dir:508`, `dir:516`, `dir:520`, `dir:527`.

**Where the wording leaves it unclear whose it was:**
- `dir:170`: "A file pinned whole draws every row by the ruling of 2026-10-03" (no one named).
- `dir:282`: root's recommendation for Group Wrappers Off "not yet put into effect", then the same entry: "With that, the Off recommendation above is in effect" (put into effect by root's merge, not by the owner).
- `dir:343`: after the owner's 3D ruling, "One rule for both maps: a file's backing marks are drawn whatever the switches say"; the quoted owner words speak of 3D; whether "both maps" is theirs is not shown.
- `dir:345`: "Palette choice remains the viewer's own and is never carried by a link." The owner's words at `dir:439` are "by default, no", with a wish for links that "do enforce their style"; "never" is stronger than the source.
- `dir:305`: "Structure first when no entry point is declared (accepted 2026-11-02)" (accepted by whom).
- `dir:178`: "Arrival is at reading size, never scaled down [...] (root's, accepted by the owner with the plan of 2026-10-30)", since overtaken by the owner's arrival of 2026-11-22.
- `dir:197`: "Read as leave for a width term judged by pictures" (whose reading).
- `dir:471`: "So the rule is that every scanned file has an entry in the store" (derived from a parenthesis of the owner's).
- Places the document itself corrected a misattribution: `dir:512` "(corrected 2026-11-21; this had called it the owner's rule)"; `dir:525` the owner's links decision of 2026-11-16 filed under Colour "and root ruled against it" (the known example); `dir:157` "root had put the three arrivals to the owner that morning as if none had been judged"; `dir:196` and `dir:246` unwired cards "an agent's design of 2026-10-07, which the owner was never asked about"; `dir:247` "The three rules behind the accidental pins had been the agent's readings".

---

## D. The open questions, whole

"Times put": the document mostly gives only the date it was first put; where it says more, that is given. "Touches" names other places in the document.

**Open with the owner** (`dir:42` to `dir:103`)

Method lines, not questions: how questions reach them (`dir:46`); six not to be put one by one, deferred to playtests (`dir:48`: closed directory's shape, kept description line, 3D building state, a handle in view, the 2D key's row for kinds, whether a picture is chosen as it stands; 2026-11-18); the count of 2026-11-21 (`dir:50`).

Open, close, pin:
- D1. Three states for every thing in both maps, and which of three things Back does. 2026-11-19; put twice (the proposal; "its link and its one sentence were given to them again" 2026-11-29, `dir:15`). Touches `dir:15`, `dir:253` to `dir:255`, `dir:84`, `dir:445`, `dir:449`, `dir:17` (folding that does not undo unfolding).
- D2. One click on the pinned bubble. 2026-11-27; accepted for now (B3). Touches `dir:282`.

The 3D map:
- D3. What a kind switch does to the arrangement. 2026-11-27; once. Touches `dir:311`, `dir:284`, `dir:316`, `dir:318`, `dir:7`, `dir:12`.
- D4. Neighbours' strength at zero hops. 2026-11-27; once, pictured. Touches `dir:331`, `dir:7`.
- D5. Retire "Beyond the Hops: Everything". 2026-11-27. Touches `dir:282`, `dir:285`, `dir:310`.
- D6. Marks on cells inside a bubble; test ring under Group Wrappers Off; lighter marks or first build. 2026-11-27. Touches `dir:343`, `dir:17`.
- D7. Settle Hold or another rest rule; several physics steps a frame. 2026-11-22 (first 2026-11-19), 2026-11-20; twice. Touches `dir:312`, `dir:325`, `dir:326` (B2).
- D8. The pointer's rest in 3D and the World Map; should 2D wait too. 2026-11-19, in the packet. Touches `dir:333`, `dir:324`.
- D9. Glow's grey ball; the ring's mend. 2026-11-18. Touches `dir:354` (B1).
- D10. For their eye from 2026-11-25: forces in motion, the settle held, exit portals, conduits, pulses, tree lines on hover, the dissolving skin. Touches `dir:14`, `dir:191`, `dir:298`, `dir:306`, `dir:312`.

The 2D map:
- D11. One collapse pill or two. 2026-11-25. Touches `dir:170`.
- D12. The layout button's cue, white or not dimmed (their own thought). 2026-11-25. Touches `dir:191`, `dir:193` (amber toggle).
- D13. Firmer 2 px test ring or softer. 2026-11-27. Touches `dir:341`.
- D14. Route strip's wording (2026-11-22); Direction Marks (2026-11-21). Touches `dir:256`.
- D15. Should 2D stop rearranging under a reader. 2026-11-19, with a lever the page no longer holds. Touches `dir:222`, `dir:503` (the search's stopping rule, "which is the owner's").
- D16. Follows Pins against Out To Files; a new pin pulling a taken camera; the Bare frame. 2026-11-19. Touches `dir:188`, `dir:205` (camera to follow a newly opened cell).
- D17. Flow price's nominal hub; a gathered line ending in its rows. 2026-11-19. Touches `dir:220`.
- D18. What Whole means in 2D. 2026-11-02. Touches `dir:207`, `dir:219`.
- D19. Phone: arrival under taps; a tap near a card. 2026-11-22. Touches `dir:171`.
- D20. Footer counts' words (their musing). 2026-11-24. Touches `dir:170`.
- D21. For their eye: folder grid default, four pills, Mirror glide (2026-11-25); three zoom looks then the ladder's deletion; slot or grow. Touches `dir:33`, `dir:161`, `dir:178`, `dir:191`.

Colour:
- D22. The less-yellow green `#5dbe5a`. 2026-11-27. Touches `dir:341`, `dir:12`.
- D23. Which colour moves in Moonlit Ink. 2026-11-27. Touches `dir:341`.
- D24. Names of the four palettes. 2026-11-25. Touches `dir:345` ("Unanswered").

The history:
- D25. Mark for a step off the zoomed range; the map before a file existed. 2026-11-19, packet.
- D26. "not read at this commit" in place of removal and return. 2026-11-20.
- D27. A real history failure ends the Pages run red. 2026-11-19 (B8).
- D28. The history lit inside bubbles. Not yet looked at; `dir:370` dates it 2026-11-10.

The World Map:
- D29. Which way the dashes run. 2026-11-21. Touches `dir:18` ("Held: [...] the World Map's dashes").
- D30. The reset's second press. 2026-11-18.
- D31. What a way down from the board brings. 2026-11-22. Touches `dir:18` ("the Way Down on strangers").
- D32. How a board is authored; declarations; the word for openings; the first screen where no board exists; T3 interactively. Undated here. Touches `dir:392`, `dir:393`, `dir:394`, `dir:422`, `dir:323`, `dir:418`.

The first visit, delivery and sharing:
- D33. What a link carries and how a view is shared. 2026-11-29. Touches `dir:449`, `dir:52`, `dir:20` (the link command begun that day), `dir:173`.
- D34. The one-list page (2026-11-21); the page that scans, unopened (2026-11-25); the Edge probe. Touches `dir:14`, `dir:400`.
- D35. Tuning's reset as a wordless curved arrow. 2026-11-19. Touches `dir:417`.
- D36. Author into a file; both blanks. 2026-10-03. Touches `dir:426`, `dir:443`, `dir:442`.

Engine and docs:
- D37. A submodule's files. 2026-11-20. `dir:481`.
- D38. `exclude` as a glob. 2026-11-20. `dir:482` ("put to the owner, not answered, and not looked at again since").
- D39. A C map drawing the use of definitions. 2026-11-18 per `dir:480`.
- D40. Documents with no references as nodes. 2026-11-20 (B4).
- D41. An asset named from TypeScript draws no connection. 2026-11-16.
- D42. The vision brought level now or after the trial. 2026-11-22 (B5).

Verification and the work:
- D43. May `main` move with a red. 2026-11-27 (no date in the line; the event is). Touches `dir:7`, `AGENTS.md:54`.
- D44. A press returning at once at any size (2026-11-20); tightening a clock. Touches `dir:513`, `dir:505`.
- D45. The refused command reached another way. 2026-11-20. Touches `dir:512`, `AGENTS.md:52`.
- D46. "Never rewrite a commit" and a minute-old scratch merge; a deny rule for `git push`. 2026-11-20. Touches `dir:528`.
- D47. The stretch items of 2026-11-25.
- D48. The scenario suite (2026-11-18); the design system's forks, "put to them as one list on 2026-11-19" (`dir:151`).
- D49. Whether the `D:\` folder and the old container were deleted. 2026-11-18. `dir:516` says they "may go".

The product:
- D50. What the product is. Undated in the list; `dir:115` gives 2026-10-28 (B10).
- D51. Their own "why is this unique". 2026-11-22.
- D52. The philosophy's second and third titles. 2026-11-22 (B9).
- D53. Root's six verbs. 2026-11-19, "never answered".

**Small questions never answered** (`dir:531` to `dir:534`)
- S1. One key for `walk (function)` and `Walk (interface)`. 2026-11-03.
- S2. "the weird vignette" (keep, soften or remove). 2026-11-03. Touches `dir:178` (the edge sign).
- S3. A subject holding no pin muting a row. 2026-11-03.
- S4. The first 3D picture framing itself once. 2026-10-22. Touches `dir:319`.
- S5. Sphere silhouettes at twelve segments. 2026-10-30.
- S6. 3D membership lines at rest. Touches `dir:303` (B11).

**Open questions the document holds elsewhere and not in either list** (the document warns of this at `dir:44`):
- The Descriptions Zoomed Out choice: `dir:184` "Their choice among the four is one of the small questions" — not among the small questions.
- The building sign: `dir:324` "Their eye and hand on the sign are among the small questions" — not there either.
- `dir:373`: whether a step's mark says how much changed; the owner: "Still not sure. I feel a little uncertain on which way to go on this as of yet."
- `dir:459`: "Punted by the owner on 2026-11-22: whether it should instead be a plain dependency."
- `dir:460`: "**For the owner from that probe, not answered:** where the Explorer of a folder that is not this repository is built"; same as `dir:382` (a piece is one scan, "not decided").
- `dir:463`: "**Open for the owner at the second landing:** whether this repository commits an export; what becomes of `--changed` and `--include`".
- `dir:469`: whether Show Assets should govern a text-but-not-code grouping (asked 2026-10-18).
- `dir:220`: "**Open with the owner, not yet put:** how "I eat the whole file" is told from "I am involved in some way"".
- `dir:514`: from 2026-11-05, "Still unanswered from it": the deck's tour in the gate, the 204-second proof, ten consolidations.
- `dir:495`: "2026-09-28, open." where World Map facts grow in MDMD; "Root's proposal, unanswered".
- Also open in text: `dir:202`, `dir:204`, `dir:214`, `dir:218`, `dir:229`, `dir:299`, `dir:322`, `dir:323`, `dir:335`, and `dir:424` "Whether a person arrives with a folder to map or with a map to explore is undecided."

**One question asked from two or more places:**
- Back, undo, open/close/pin and what an address holds: D1, D2, D33, `dir:255` (the owner's pro and con of a second history), `dir:445` ("Whether Back should take a setting back at all belongs to the open question below"), `dir:17`'s fold that does not undo.
- The pointer at rest: D8, `dir:333` (root's rule "not yet built"), the building sign at `dir:324`.
- Settling: D7, D10's settle held, `dir:325` ("A forces round trades a shorter settle against a resting place that moves, the owner's eye's to judge").
- A Flow cue: D12, `dir:193` (the owner's amber toggle), `dir:191`'s neutral dot.
- The test ring: D6, D13, `dir:341` (Rings kept; "whether Rings is "sufficiently cool as to be worth it"").
- Documents: D40, `dir:463`, `dir:470` ("Should documents which have no references be nodes?"), `dir:476`.
- The store and the canonical text: D42, Next item 5, A1, `dir:229`.
- The readable link: D36's tie-break, D33, `dir:442`, `dir:443`.
- Where another folder's map is built: `dir:382` and `dir:460`.
- The first screen: D32's "first screen where no board exists" and `dir:422` "**Open:** the first screen where no board exists".

---

## E. Runs

- **E1. Hops Shown default: 2, then 1, then 0.** `dir:277` 2026-10-31: Hops Shown "tunable by starting at 2"; `dir:283` 2026-11-07: "Yep. 1 turns out to be the better default in its current form."; `dir:282` 2026-11-27: "**0 hops is SO MUCH BETTER!** ... No matter what, this should be the new default." With floors back to one in two modes the same day (`dir:282`).
- **E2. Grid, Flow, grid.** `dir:196`: unwired grid "an agent's design of 2026-10-07"; 2026-11-13: "the Grid versus Flow comparison shows Flow as superior in basically every place I look. I quite like Flow."; 2026-11-22 (`dir:193`): "the whole layout goes wild and things _massively_ reshuffle"; 2026-11-25 (`dir:191`): the grid default "reverses their own default of 2026-11-13; built on their "Let's try it!"" and "**not yet judged by them**". The owner's own frame (`dir:191`, 2026-11-25): "I think it depends on the surface you're coming from."
- **E3. What colour a test is.** `dir:347` (2026-11-16): "the 2D cards already draw a test in violet"; `dir:349` 2026-11-17: the lean to "mild color meaning collision" (kinds near blue and green); `dir:345`: tests purple at the first landing of 2026-11-25 ("the owner's own trial of November 24"), then green the same day, "which is the second swap in two days", the owner: "Dang, I probably should have let tests take on that green color".
- **E4. A card's backing marks.** 2026-11-25 (`dir:345`): green glow for tests, purple for documents, "a split halo when both" ("Agreed on A."); 2026-11-27 (`dir:341`): "November 25's halo split purple over green is gone ("Let's go with C")", then "**Rings is kept**" as a choice.
- **E5. Marbles on, then off.** `dir:350` 2026-11-18: "I think they are a worthy new default."; `dir:373` the next day: "I went back and forth and, you're right: for immediate understandability of the system, Marbes Off is superior."
- **E6. The ring for "more".** `dir:299` 2026-11-03: "really enjoying the ringed nodes on the 3D local map as eye-catching elements that can expand into more"; 2026-11-17: "I don't understand why we still have ringed nodes anywhere ever? Didn't we replace ringed nodes with membranes?"; narrowed 2026-11-18.
- **E7. Volumes around groups in 3D.** `dir:296` 2026-10-14: “Encasing volumes would not be preferred in the 3D space, because they will overlap like crazy.”; 2026-11-07: "Yes **and** skin quite deep Embryos in embryos in embryos actually is looking really great."
- **E8. A card's box and rows.** `dir:163` 2026-11-05: "But I really would prefer that the cards don't _themselves_ resize when we zoom out." and even rows "(2 text lines worth of space whether text exists or not" [...]; `dir:164` 2026-11-13: "this case of adding or removing text is somewhere that this rule should be bent"; `dir:165`: "The short row reverses the even allotment of 2026-11-05 at reading size, at their ask."
- **E9. Arrival.** `dir:178` lead: "Arrival is at reading size, never scaled down"; `dir:423` (2026-11-12) "**not to be re-proposed:** [...] fitting the picture on arrival"; `dir:157` 2026-11-19, the owner: "It might be jarring to always start at the zoom required to center the card, and then auto-zooming out to" [...] "but perhaps that's a reasonable best-of-both-worlds default?"; `dir:187` 2026-11-22: "a fresh subject rests at reading size for at least 1.5 s [...] then eases back to its neighbours." (Doubt: easing to neighbours is not "fit", but the owner's own word was "fit".)
- **E10. The 3D gravity default, five values.** `dir:317` 2026-10-18, the owner: "I did find nice settings of 0.01 for gravity and 0.25 for spring strength"; `dir:319` 2026-10-22: "The 3D defaults you've introduced are solid" (gravity 0.01); root's 2026-10-24 gravity 0.025; a probe's 0.05 "**not adopted**"; `dir:310` "Gravity 0.015 toward the centre (0.025 until 2026-11-25)". None of the owner's own values stands.
- **E11. Browser tests in parallel.** `dir:508` 2026-10-19: "Too complex. E2E playwright must be serialized. Can't be parallellized unless we want to enjoy flaky test fails."; 2026-11-17: "Whatever the system reliably tolerates."
- **E12. Delivery shape.** `dir:400`: "The package comes first as the delivery shape (the owner, 2026-10-10)"; 2026-11-21: "downloading an HTML file off of the Live Documentation hosted github pages site would be way cooler"; the same day, refusing the fork: "Explore the possibility space that enables both if possible and elegant with great architecture."
- **E13. One theme.** `dir:352` 2026-11-16: "an application-wide style should be applicationwide, I think?"; then "I'll be damned -- I must clearly be wrong about the desire to unify theme selection across every view."; then one palette of meanings, "I **really** like this idea".
- **E14. A doc for a doc.** `dir:474` 2026-10-21: "I don't think we want to make a doc for a doc."; `dir:463` 2026-11-19: "Soooo now we can just... include.... non-gitignored docs as a type of node that we map, no?"
- **E15. The first screen.** `dir:422`: 2025-12-16 "the Local Map of the Entry Point of your program"; 2026-11-12 "I almost wonder if the default should be the frickin' Knowledge Sources panel or the structure view in 3D"; 2026-11-15 "World Map default is fine."; `dir:396`: "the bare address opens the view last used".
- **E16 to E18. Defaults moved by a root after a trial:** Beyond the Hops, Everything (2026-11-18, `dir:285`) to `next-step` (2026-11-24, `dir:310`), then Everything's retirement put (2026-11-27, `dir:57`); Descriptions Zoomed Out, "Hidden still the default" to "first line" (2026-11-24, `dir:184`); Settle Hold, "0 by default" (2026-11-19) to 0.02 (2026-11-25, `dir:326`).
- **E19. The membrane stack, the owner's own waver.** `dir:195` 2026-10-14: "I've gone back and forth on whether I want the entire membrane stack visible at all times all the way up to the root. Sometimes I'm in favor and sometimes I'm against."
- **E20. Who the tool is for.** `dir:109`: 2025-12-19 "software professionals and non-experts", AI last; 2026-09-26 agents find it "not terribly useful for them"; 2026-10-03 "don't think it's out of the question that it could still be valuable"; `dir:425` 2026-10-03 "the last frontier and this frontier just have no need for it whatsoever"; `dir:111` 2026-11-21 "The primary user of the CLI form is AI agents". (`dir:425` says the two "do not contradict".)
- **E21. Reading by hover, then tap, then a long hover.** `dir:233` 2026-11-05: "text expansion does not occur on hover but instead on tap/click"; `dir:333` 2026-11-19: "words are only warranted on a modestly long hover or something of the like." (Doubt: descriptions against labels.)

---

## F. Next against decided

- **F1. The showing by about December 7 or 8 (`dir:24`) against the owner's bar and a deferred World Map.** `dir:24`, 2026-11-20: "when I can scan my mixed repos at work and show, by ~December 7th or 8th, what my software systems _actually look like_." Against `dir:416`, 2026-11-19: "I wouldn't dare run anything on that machine until I'm really confident our software has been battle-tested against many others." and "What we have right now is not, in my opinion, sufficiently stable or polished" [...] ("the bar is theirs to judge and is not asked again"). Mixed repositories shown together need scans as board pieces, which is open (`dir:382`, "**Owed by root:** the proposal in full"), while the World Map's frontier is "Deferred by root's recommendation" until "the single-folder journey ships" (`dir:38`). The page that would run there is unopened by them (`dir:400`) and "Not shown yet: the page on Windows, on a weak machine".
- **F2. Item 5, what reads the stored form,** rests on A1: decided "Markdown stays canonical" (`dir:125`, `AGENTS.md:7`) against the owner's lean (`dir:406`), and on open D42.
- **F3. Item 1's first fork** (`dir:12`) is pulled by the two owner words of A2.
- **F4. Item 4, open/close/pin** (`dir:15`), waits on an unread proposal, while a press was mended "ahead of the design" (`dir:254`, root "sent that mend without searching the record"), and while the link question (D33) is to be "weighed with open, close and pin above" (`dir:84`).
- **F5. The command begun on 2026-11-29** that prints an address with its pins (`dir:20`) depends on open D33, on the unanswered reading that "a plain `node=` address [...] pins nothing" (`dir:441`), and on the owner's newer word that the sharer decides on Tuning (`dir:440`) against the agent's rule that every address carries it (`dir:447`, `dir:434`).
- **F6. Item 6's defect "folding that does not undo unfolding"** names "the owner's rule that an act can be taken back" (`dir:17`), whose model is D1.
- **F7.** Item 7's held "Way Down on strangers; the World Map's dashes" are open D31 and D29; the standing ask "readable links" (`dir:35`) meets the tie-break "total shareable state first" (`dir:88`); "the stepped ladder's deletion, after the owner's eye" (`dir:33`) waits on D21.

---

## G. Statements that disagree today, and what does not cohere

- **G1. Two gravity defaults "now".** `dir:319`: "the stored defaults now, gravity 0.025, spring 0.5 and tether 0.02, are root's selection by eye of 2026-10-24"; `dir:310`: "Gravity 0.015 toward the centre (0.025 until 2026-11-25)"; `dir:312`: `linkStrength 0.30`, `gravity 0.015`.
- **G2. Which Beyond the Hops is the default.** `dir:285`: "Everything", the default and today's picture"; `dir:57`: Next Step "is the default (`BEYOND_HOPS`, read 2026-11-29)"; `dir:310` promoted 2026-11-24.
- **G3. The zoom's lead against its own bullet.** `dir:178`: "Arrival is at reading size, never scaled down"; `dir:187`: the arrival "eases back to its neighbours" (the default since 2026-11-22).
- **G4. Node.** `dir:127`: "`.nvmrc` still names 22" and, in the same paragraph, "**Corrected 2026-11-29:** [...] `.nvmrc` names 26". The stale sentence stands.
- **G5. Branches.** `dir:127` (a single main branch until release) against `dir:528` and `AGENTS.md:54` (a branch a day), with no note at `dir:127`.
- **G6. The gate's numbers.** `dir:499` "Now": "about 2,030 unit and 138 integration cases [...] 40 minutes 40 seconds for 542 cases"; `dir:7`: "4,100 unit, 584 integration, 803 browser cases".
- **G7. Five values or six.** `dir:107` opens "a purpose [...] and five values" and closes "So the philosophy and the guide hold six values since that hour".
- **G8. `main` moved with a red, against the guide.** `AGENTS.md:54`: "`main` moves only by an ordinary merge of a state its checks have passed"; `dir:93`: "Whether `main` may ever move with a red in the whole run, as it did once on 2026-11-27."; `dir:7`: "first red by two browser cases".
- **G9. The delivery lead against itself.** `dir:400` opens "**Now.** The package comes first as the delivery shape (the owner, 2026-10-10)" and the same paragraph says "So the delivery shape is both surfaces over one engine". Root's order at `dir:426` ("the self-saving viewer with a blank board comes first and the scanner later") is overtaken by the scanning page built on 2026-11-25 (`dir:400`) without a note.
- **G10. Hidden things said, against what is hidden.** `AGENTS.md:16`: "what was unread, left out or hidden is said". `dir:331`: "nothing yet says that a name found no room"; `dir:17`: "nothing says that a name found no room"; `dir:332`: wires between unpinned neighbours "hidden at rest"; the owner at `dir:332`, 2026-11-25: "occlusion and fading and dimming are the tools of the day over in 3D." Also `dir:298`: "popped directories live in the view's memory, not the URL", against `dir:279` "pin sets are expected to be commonly shared" and `dir:441` "what a person opened is to travel".
- **G11. Fade, do not boost, against Rings kept.** `AGENTS.md:67`: "Fade the irrelevant rather than boosting the relevant." `dir:341`: Rings "boosts where their own rule is to cut", and "**Rings is kept**".
- **G12. One way of doing each thing, against trials kept.** `AGENTS.md:19` "one way of doing each thing"; `dir:161` "the one not chosen is deleted"; but Rings kept as a choice (`dir:341`), three Mirror Turn forms (`dir:257`), Framing values (`dir:188`); and Late Moves gone from the page while its question stays open (`dir:69`).
- **G13. Words of our own.** `AGENTS.md:67` "Almost no text of our own on screen"; `dir:353` the owner 2026-11-16: "I still strongly strongly strongly continue to urge to minimize visibile words that come from _us_"; `dir:256`: words between names on a route, "root's ruling of 2026-11-22, and "almost no words of our own" pays"; `dir:410`: "the text shown during long work is our security guarantees, the rare text of our own."
- **G14. Hover.** `AGENTS.md:67` asks for "state and hover/focus explanations"; `dir:155` "a tap, never hover, opens text (2026-11-05)"; `dir:161` "hover highlights wires and draws no text"; `dir:145` "hovering being how the Explorer explains itself" (root); `dir:261` "each icon say what it does on hover, as in Microsoft Teams".
- **G15. Not to be re-proposed, against the owner's own 2026-10-14 words.** `dir:423`: "**not to be re-proposed:** undoing opened directories as pins, or the search field showing the newest pin, both the owner's of 2026-10-14"; `dir:258`, the owner 2026-10-14: "First field, but let's maybe have that field update as we click around pinning things? (i.e. field value = most recent pin...?)". (Doubt: the destination field may be meant; the wording reads as if the owner refused what they asked for.)
- **G16. "Never" carried, against "by default".** `dir:345` "never carried by a link" against `dir:439` "by default, no" and the "presentation mode" wish.
- **G17. History beside the Live Docs.** `AGENTS.md:58` "must be derivable from the Live Docs"; `dir:363` "the sequence never in the Live Docs". (Doubt: it is made by the same generator over old snapshots.)
- **G18. Who it is for, in one word.** `dir:109` "**Who it is for.** Humans." against `AGENTS.md:18` "an agent at the command line, a pipeline unattended: each gets everything".
- **G19. Backward compatibility.** `dir:127`, 2026-10-14: "Don't sweat backwards compat until we have actually released"; yet `dir:282` "a link that carries a hop count keeps it" and `dir:314` "a link or a saved tuning that names either old value still opens" (root's choices).
- **G20. The list's own rule.** `dir:3`: "Open with the owner holds only what waits, a line each"; B1 to B3 hold answered or resolved items.
- **G21. Amber.** `dir:193`: "amber already means one thing [...] a second control glowing the same colour beside it would give one colour two meanings", then "the cue in amber stands (root's objection withdrawn". `dir:191` built a "5 px neutral dot" instead. The colour's meaning was argued both ways and neither was built.

## Not covered

- No record, transcript or summary was read; every owner quotation is as `direction.md` gives it, and dates are the document's.
- `owner.md`, `ideas.md`, `narrative.md`, the vision, the philosophy and the layer-3 documents that `direction.md` defers to were not opened, so decisions held only there are not set against these.
- The sharing subsection (`dir:430` to `dir:453`) was read but, by the brief, only what the earlier sharing report lacks is brought (B6, F5, G10, G16).
- The committed file was compared with the scratch copy by one search only; the "one shortened entry" was not located.
- Sizes (G21) and whether each root ruling was later confirmed outside this document were not checked.
