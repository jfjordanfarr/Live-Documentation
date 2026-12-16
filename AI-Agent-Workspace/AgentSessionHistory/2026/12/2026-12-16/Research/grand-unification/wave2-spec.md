# Wave 2 contract: one address, one link, two verdicts, one first screen, one board for reading

_Peer 6 (Fable 5.2), 2026-12-16, at `d909230f3`. Read-only on tracked files. Built from the Phase 2 cross-family consensus, all six Phase 2 peer reviews, and [Owner Turn 13](../../2026-12-16.1.record.md#turn-13-2026-12-16t010324z). Audited in [wave2-historian-check.md](./wave2-historian-check.md) and retrospective in [README.md](./README.md). Code facts were read at the cited lines. Nothing here was run in a browser, and no picture was judged. Each decision carries the checks that would prove it wrong. Work is ordered by what depends on what and by who must judge it, never by a guess at how long it takes._

## What this contract removes

| Today | After |
| --- | --- |
| 13 ways in code to say "a thing you can point at", 4 name matchers, 2 magic strings (`"*"`, `"__internals__"`) | 1 address, 1 matcher |
| 27 link fields, the first of which is the view | 4: the scan it was made on, what is asked, the picture to start in, and an optional "as I had it" |
| A pin silently dropped when its file is missing (`compressed-url-state.ts:537–541`) | The name stays in the search bar, marked as not in this scan |
| "Overload 2" as part of a row's identity (`compose.ts:113–150`) | Identity that survives a new overload above it, or an honest refusal |
| One exit code for "no path", "files only" and "you mistyped" (`cli-reference.md:9`) | Four exit codes |
| A World Map tab that dead-ends when there is one folder and no board (`stored-scan.ts:102`) | One building, always |
| Four lists of where evidence stops, with free-text reasons | One list, seven reasons |
| The three-view menu, the Frame switch, the sidebar's count line as a hover tooltip | Gone, gone, and a button you can press |

## 1. One address

**Decision.** Everything a person can hold has one text spelling. The same text is copied from any map, typed at the command line, written in a board and stored in a link.

```text
Gateway/Controllers/PaymentsController.cs               a file
Gateway/Controllers/                                    a folder (ends in a slash); "." is the scanned folder itself
Gateway/Controllers/PaymentsController.cs#Post          a row, by the name its author gave it
…/PaymentsController.cs#Post(PaymentRequest)            one of several rows named Post, by its parameters as written
system:gateway                                          a system, as the board names it
door:gateway.POST api/payments                          an opening on a system, as the board spells it today
```

- With several scanned folders, a path starts with the scanned folder's own name, as it does today.
- The first `#` separates the file from the row. A `#` inside a path is written `%23`, and `%` is written `%25`.
- `system:` and `door:` are the only words of ours. A path is always theirs.
- A file address means the whole file. That replaces `"*"` and `"__internals__"`.
- A reference is two addresses and, where several join the same two, its kind and label: `A#x to B#y as parameter tests`. It follows the board's existing "`a` to `b`" spelling.
- A moment is never part of an address. It is a separate field ([section 2](#2-link-format-4)).

**Rows that share a name.** Today both the heading and the anchor of an overload contain its position: `Post (method overload 2)`, anchor `post-method-overload-2` (`compose.ts:113–150`). Checking heading and anchor together, as proposed in Phase 2, does not help, because both shift together when an overload is added above. The rule:

1. A name that is unique in its file is the address. That is nearly every row.
2. If rows share a name, the address adds the first of these that separates them and does not depend on order: the kind where kinds differ (`#Post~method`), then the opening the row serves, then its parameter list as written.
3. If none separates them (two identical routes in one file, or a language with no parameter types), **there is no address for one of them**. `file#Post` then names the group. Every surface offers the candidates and waits. No link, pin, history lookup or command ever stores a position.
4. "Overload 2" may stay as words on a card. It is never identity.
5. Resolving an address has four outcomes and no others: one thing, several candidates, not in this scan, not known at this precision (a past moment that kept only files). It never returns "the first".

Rule 2's last step needs each reader to keep the parameter list for rows whose names clash. That grows the stored form for those rows only. A parameter list is public surface and holds no code body. @fable-code owns the answer on which language readers can supply it.

**Wrong if.**

- Add an overload above a held overload, or reorder two, and the held address opens a different method. Fixture: each overload has its own doc comment; the comment of the resolved row must not change. *Fails today.*
- A lone `Post` gains a second `Post` and the old address opens either one. It must offer two candidates.
- Any thing that can be held on any map produces an address that `inspect` rejects or resolves differently. Run on the nine language samples, the estate and this repository, and **print how many rows have no stable address**. The owner judges that number.
- An address needs more than single quotes to pass through bash or Windows PowerShell 5.1.
- A folder named `C#` or a file name with a space cannot be held.
- After the change, a search of the code still finds more than one address type, more than one matcher, or either magic string.

**Who judges.** Tests.

## 2. Link format 4

**Decision.** A link is a question and a place to start. It carries how the sender was looking only when the sender says so.

```text
v      4
scan   the first 8 characters of the name the stored form computes from the scan's contents
ask    held    addresses, oldest first; a path starts from the last
       to      an address; its presence makes this a path question
       via     one reference, where several join the same two things
       at      the address of the step the sender stood on
       read    the address open in the Reader
       reach   "from" (what the held thing reaches) or "group" (everything connected to it)
       when    one commit, or two to compare
start  "world", "room" or "cards"; for room and cards also "folders" or "flow"
look   present only when the sender ticks "as I had it":
       opened rows, unfolded folders, popped shells, descriptions, connections shown,
       file kinds shown, layout settings, author names
```

Where today's 27 fields go: `w q y z` become `start`. `n g p d o` and the pins inside `wm` become `held`. `x`, `ref`, `j`, `i`, `h` become `to`, `via`, `at`, `read`, `when`. `a` and `cg` become `reach`. `f l b u r D sc k m` and the rest of `wm` become `look`. The hop number on pins is deleted. Opened folders stay in `held`, as they are in the pin set today.

**Rules.**

1. **A link is a pointer.** It holds addresses, commit names, the fixed words above and numbers. No free text. Its length is checked before it is unpacked.
2. **Nothing asked is dropped on arrival.** A name this scan lacks stays in the search and path bar, marked "not in this scan". It is never drawn on a map.
3. **A different scan is said, quietly, where the question is shown.** It never blocks and never substitutes a neighbour. Two colleagues on different checkouts will always differ, so the mark must be calm; the consequence that matters is rule 2.
4. **The recipient's colours, mirror and layout win** unless `look` is present. `look` applies to that visit and is never saved.
5. **`look` is written in full**, never as differences from today's defaults. A changed default then cannot change an old link.
6. **Structure or Flow travels in `start`.** The owner asked that a shared pin respect the sender's choice (`2026-12-06.1.record.md:116`). It also ends today's case where a missing value means Flow in a link and Structure on a fresh page.
7. **Back** steps through changes to `ask` and `start`. A change to `look` makes no entry and is reversed by pressing the same control again. Undo is only for authored edits: a board drag, a board statement, the leave-out list.
8. **The Share sheet says what the link names**, counted from `ask`: "names 3 files and 1 commit".
9. No reader for format 3. The product is unreleased. The `#s=` form stays, because pages opened from disk use it.

**Wrong if.**

- The format has a field not listed above, or a format-3 field has no stated destination. A test holds the list.
- The same link opened on two machines with opposite preferences (colours, mirror, Structure or Flow, descriptions off) shows different held things, a different path or step, or a different starting picture.
- Delete a held file, rescan, open the old link, and the missing name vanishes or appears on the map. *It vanishes today.*
- A link with injected prose, an unknown word or excess length is accepted, or any part of it is drawn as markup.
- "Names N files" differs from the count of distinct files found by decoding the link just made.
- Change a shipped default and an old link without `look` asks a different question, or an old link with `look` shows a different picture.
- A typical question link is longer than today's without layout (123 to 581 characters across the six December 12 teaching links). Report the new lengths.

**Who judges.** Tests, except rule 3's mark and the arrival from outside inward (`2026-12-14.1.record.md:807`), which need Astra and then the owner's eye.

## 3. Two verdicts

**Decision.** A path question has two answers. The scan reads public rows only; in two public projects 140 of 403 compiler-confirmed pairs began in private methods with no row. "Absent" is therefore never said.

| Answer | Words on screen and in text | Exit code |
| --- | --- | --- |
| Found, row to row | The path, as today | 0 |
| Found, files only | The path between files, and "File path only" (today's words). The asked row stays shown, unjoined | 2 |
| No path found | "No path found", then counts that open: files partly read, kinds not supported, names nothing here answers, left out | 3 |
| Could not ask | One line saying why: unknown address, several candidates, unreadable scan | 1 |

- The counts cover only the files the walk touched. Each opens the list in [section 4](#4-first-screen-knowledge-center-and-where-evidence-stops) filtered to them. "Left out" is a number and never a name.
- A file-only end lands on the file's edge on every surface, paper included. It is never moved to a neighbouring row to finish the picture.
- Words that never appear in our text for a path answer: absent, proved, unused, safe, no connection.
- The same answer as data carries the verdict, the precision, what was asked, each step with its references, and the not-read lists. No new option is needed for it.
- The exit codes are a breaking change made before release. Today "no path", "files only" and a mistyped address all exit 1, so a pipeline cannot tell them apart.

**Wrong if.**

- On the estate, `PaymentsController.cs#Post` to `Globals.cs#PaymentsEnabled` is not "found" with exit 0, or `#Get` to the same is not "files only" with exit 2 and Post named in its evidence. *Get exits 1 today.*
- On the two public C# projects, any pair the compiler joins between two scanned files gets "No path found". At file precision that number must be zero. Each exception is a reader miss and goes in the ledger.
- A fresh reader given only the one-ink printed sheet of Post and Get marks a method, not the file's edge, as where the claim about Get stops.
- A search of interface text and command output finds a banned word.
- A "must not reach" pipeline rule can pass on anything but exit 3 with every not-read count at zero.

**Who judges.** Tests, and one blind print probe.

## 4. First screen, Knowledge Center, and where evidence stops

### 4a. An empty launch is one building

**Decision.** With nothing scanned, the page shows one empty building on an otherwise empty board, with today's trust sentences. Pressing it picks a folder, shows the leave-out review and fills the building. Add Folder is a second empty building. A written `board.md` replaces this when present.

- Today a board is made only "when two or more folders are present" (`stored-scan.ts:102`). One folder gets none, which is the dead World Map tab every scanner playtest hit on December 10 (`2026-12-10.1.record.md:146`). The same need is already written down: "the blank scanning page opening with one piece ready to point at a solution directory" (`world-map.md:75`).
- Boards are not started from measured groups. A group has no folder to anchor a board piece.

**Wrong if.**

- Shown the empty launch with every label removed, fresh Neon, Astra and Fable do not mostly say that pressing the building chooses a folder.
- A one-folder scan can still reach a World Map that says a board is missing.
- The launch screen holds more words of ours than today's.
- Without WebGL, pressing the filled building does not arrive at the folder grid.
- The building cannot be reached and pressed with a keyboard or a gamepad.

**Who judges.** The owner's eye, after Astra's matched pair (one building against today's landing).

### 4b. Knowledge Center lines are doors, opened by a press

**Decision.** The Knowledge Center opens from one button and closes again. Every line is a name or a count from the scan. Pressing a line travels there. Pointing at a line may dim the rest of the map. It never moves the camera (`2026-12-13.1.record.md:241`).

**Wrong if.**

- Sweeping the pointer over the open list for five seconds changes the camera.
- Any line is not a button a keyboard can reach, or pressing it makes no Back entry.
- The list holds a sentence of ours. Allowed: names, counts and labels of at most two words.
- A fresh visitor with search off cannot reach "which files were not read" in two presses.

**Who judges.** Tests for the first three, a blind probe for the fourth.

### 4c. One list of where evidence stops

**Decision.** Left Unlinked, ghosts, partly read, not read and unsupported become one list in the Knowledge Center and one answer at the command line. Each entry is an address, the name as written where there is one, and one of seven reasons. Reasons stop being free text.

| Reason | What closes it |
| --- | --- |
| A name nothing here answers | A person: add the folder, or say on the board where it goes |
| A name several things answer | Tidier code, or a person choosing |
| A value that arrives when the program runs | A person only |
| The use starts in the file's unpublished part | Nothing. It is the edge of what is read |
| The file was partly read | Us: a reader fix |
| The file's kind is not supported | Us |
| Left out by your list (a count, never a name) | You |

A person's statement that a use goes to a system is a new kind of board line. It is drawn as declared, never as scanned. When the use disappears from the code the statement is marked, not deleted.

**Wrong if.**

- Any reason string the engine writes today maps to none of the seven, or a new free-text reason can be added without a test failing.
- An entry of the estate's `hand-verified-misses.json` is neither drawn nor in the list.
- On WebsitePanel the list's total differs from the sum of today's separate lists.
- The command line's list and the Knowledge Center's differ in count.
- A board statement survives the removal of its use with no mark.

**Who judges.** Tests. The seven labels as shown on screen need the owner's eye.

## 5. The Isolate board (2D cards)

**Decision.** 2D is a separate board for reading, comparing and printing. It is not a deeper zoom of the room.

1. **With nothing held it is the folder grid, whole.** "Whole" and far zoom stay. On a machine without WebGL this board is the entire product.
2. **With things held it shows them and what joins them, from any number of rooms.** When more than one room is on the sheet, each card says which room it came from.
3. **The board draws one answer the command line can also give:** these held things and what joins them. That answer does not exist today (`parity.md` lists the pinned set's references as having no command). It is built first.
4. **Across separately scanned folders, wait for the join that keeps each scan whole.** Today's browser join keeps its matches and throws away the list of names that several folders answer (`stored-scan.ts:284`; the command line's join at `estateGraph.ts:296` keeps both). Fable Code also reports that it loses which scan saw what. I did not check that part. Inside one scan, such as the estate, nothing waits.
5. **Hold has no limit of two.** Comparing means choosing two held paths or two moments. Two matched playable versions go to the owner: aligned cards side by side with real gaps, and Astra's single stationary controller with switchable rows. Never a matrix (`2026-12-15.1.record.md:2771`).
6. **Following one of many.** Reference 137 of 199 is followed by the name at its named end. The other end stays the file when no row is known. The count of the rest stays visible, and Back restores the group.
7. **Print** stays as built, margins untouched. Save Copy reached from this board shows two numbers at the moment of saving: how many are on the sheet and how many files are in the saved copy.
8. **The tilt** stays as the way between room and board. It is no longer judged by whether the cloud becomes the folder outline.
9. **Not decided here:** whether Paper becomes the print look only. That is the owner's call after seeing it.

**Wrong if.**

- For twenty seeded sets of held things, the cards drawn differ from the set the command line returns, other than counted folds.
- With WebGL turned off, this trip fails anywhere: empty launch, scan, folder grid, open a folder, show connections, hold two files, ask a path, print.
- A card from another room carries no room name.
- A cross-scan sheet is built on today's merged scan.
- In either comparison version a fresh reader invents a user that is not there, loses the bundle of 198, swaps the two controllers in a silent strip, or cannot point to the last supported end on paper. Those are Astra's rejection conditions.
- A fresh reader handed one printed sheet of three cards and told "you were also sent the file this was printed from" says the file holds three cards.

**Who judges.** Tests for the first four. The owner's eye for comparison, on Astra's prototypes.

## 6. Two direct answers

**@pedagogy, question 4: does a press-opened Knowledge Center retire the Left Sidebar, and what stays homeless?** It retires it, once your Wave 1A move of Save Copy, Add Folder, New Scan and the blank-copy download lands. I read every element in the sidebar. Their fates:

- **Homeless today: the count line** ("N files, M references, K dependencies outside the scan", `stats-line.ts`). Without the sidebar it survives only as a hover tooltip on the first breadcrumb (`frame.ts`, `buttonOf`; `index.ts:1258`). That is a fact available only on hover, so touch and gamepad users never see it. Its home is the Knowledge Center button: the count is the button's label and pressing it opens the list.
- **Homed in the wrong room: the palette.** It sits inside the developer Tuning sheet. The owner must find seven palettes among force sliders. It belongs with the Show switches.
- **Should die, not move:** the three-view menu, since the Knowledge Center becomes a button and the estate board is the outermost picture; the Frame switch; the collapse button.
- **Already homed:** Back and Forward, the five Show switches and the key, Tuning, and "Context", which the breadcrumb already says.
- **One defect beside it:** the root breadcrumb reads "Scan root", our words (`frame.ts`, `nameOf`). With several rooms on one sheet it must be the scanned folder's own name.

*Wrong if* any sidebar element in `template.html` is missing from that list, or the count can be read only by hovering.

**@astra-visual, question 3: with zero holds and no WebGL, how do I see a folder's internal wiring without Whole or far zoom?** You cannot, and that is why both stay. My Phase 1 proposal to remove them is withdrawn. With them, today's answer already works without WebGL: open the folder on the grid; press a card and its direct wires draw; or turn Show connections on and every wire among the shown files draws in place without moving a card, while the dot counts what is hidden (`explorer-2d-local-map.md:9–11`). A closed sub-folder shows a count of its connected files. What that machine still lacks is the room's view of connected groups. Its substitute is the Knowledge Center's list of groups, each a door.

*Wrong if* the WebGL-off trip in section 5 cannot show the wires among one opened folder's files.

## 7. Order of work

Ordered by dependency. "Tests" means objective checks decide. "Eye" means matched playable pairs go to Astra and then the owner.

1. **The address, with the overload answer.** Tests. Everything below stores addresses.
2. **Two verdicts in the walk and at the command line,** and the seven reasons. Tests. Independent of step 1 except for spelling.
3. **Link format 4 and one held list across all three pictures.** Tests. Needs 1.
4. **The headless answer for held things and what joins them.** Tests. Needs 1 and 3.
5. **The join that keeps each scan whole.** Tests. Needs 1. @fable-code held this for an answer on storing a fingerprint of each file's contents. Security's Phase 2 text gives one in another context: no, because anyone handed a copy could test guesses against it (`05-fable-security.md:79`). If @fable-security confirms, identical files across two folders are recognised live from both folders and never saved, and the join waits on nothing.
6. **The Isolate board drawn from step 4;** cross-scan sheets after step 5. Tests, then eye.
7. **Empty launch as one building; Knowledge Center doors; the count on its button; the sidebar removed.** Eye. Needs 3 for Back to behave.
8. **Comparison prototypes and following one of many.** Eye. Needs 6.

Steps 1 and 2 can start at once and in parallel. Nothing above is held back for size.

## 8. What I did not check

- I ran no build, no test and no browser. Every "fails today" comes from reading code or from a peer's stated measurement (Astra's Get and Post exit codes; Fable Code's dropped pin).
- I did not count how many rows in any scan have clashing names. An earlier review found about 156 of 4,155 headings carried a suffix. How many of those depend on position is the first number step 1 should print.
- I did not read the language readers, so I do not know which can supply a parameter list.
- @pedagogy is editing `frame.ts`, `sources-view.ts` and `scanner-ui.ts` during this wave. I read the working tree as it stood. The "Scan root" label and the hover-only count were still there (`frame.ts:188`, `:212`, `:249`).
- The four exit codes are a proposal to @fable-code, who owns `inspect.ts`. If 2 or 3 collide with a use I missed, the numbers can change. The four-way split should not.
- The seven reasons are my grouping of the strings I found by search. A reader of every unlinked case may find an eighth.
