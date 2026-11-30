# Current documents cross-read: the work items against each other, the guide, the vision and the philosophy

_Historical. A reader's report of 2026-11-29 (written in the night into 2026-11-30), made for the fault-lines map. It finds; the judge judges. Owner's words are marked "owner"; everything else in these documents is the root's or a builder's unless marked._

## Coverage

| Source | Read | Last commit |
| --- | --- | --- |
| `AGENTS.md` | read whole (84 lines) | 2026-11-23 |
| `.mdmd/layer-1/vision.mdmd.md` | read whole (135) | 2026-11-24 |
| `.mdmd/layer-1/design-philosophy.mdmd.md` | read whole (159) | 2026-11-22 |
| `AI-Agent-Workspace/Work/README.md` | read whole (101) | 2026-11-27 |
| `AI-Agent-Workspace/Work/work-items.md` | read whole (40) | 2026-11-22 |
| `AI-Agent-Workspace/Work/explorer-holds-a-large-map.md` | read whole (81) | 2026-11-24 |
| `AI-Agent-Workspace/Work/proven-on-real-repositories.md` | read whole (51) | 2026-11-27 |
| `AI-Agent-Workspace/Work/readers-on-main.md` | read whole (200) | 2026-11-22 |
| `AI-Agent-Workspace/Work/scan-leaves-no-trace.md` | read whole (79) | 2026-11-24 |
| `AI-Agent-Workspace/Work/several-repositories-one-map.md` | read whole (56) | 2026-11-22 |
| `AI-Agent-Workspace/Work/showing-rehearsed.md` | read whole (40) | 2026-11-22 |
| `AI-Agent-Workspace/Work/stranger-follows-a-request.md` | read whole (162) | 2026-11-24 |
| `AI-Agent-Workspace/Work/tool-arrives-on-windows.md` | read whole (148) | 2026-11-24 |

Dates are `git log -1 --format=%cs` per file. No record, transcript, Memory document or linked probe was opened: every "owner" quotation is the owner's words **as these current documents give them**, unchecked at the source turn. Short names: *stranger* (`stranger-follows-a-request.md`), *readers*, *leave-out* (`scan-leaves-no-trace.md`), *arrives* (`tool-arrives-on-windows.md`), *large map* (`explorer-holds-a-large-map.md`), *proven*, *several*, *showing*, *board* (`README.md` and `work-items.md`).

---

## A. Intersections between work items

### A1. The stored form against "Markdown is canonical" (arrives, readers, board, guide, vision)

The deepest shared part. Arrives makes the page and the store's change one move; the board says that change is off this road; the guide and the vision still name Markdown the source.

- arrives, `AI-Agent-Workspace/Work/tool-arrives-on-windows.md:26`: "In a page the facts can only be data held in the page, so the store's trial and the page are one move."; `:60`: "The command line keeps the facts in a folder that ignores itself, the page keeps them in itself, and Markdown is exported from either, one way, when a person asks."
- owner, `AI-Agent-Workspace/Work/tool-arrives-on-windows.md:92`: "Agreed. Yeah looks like this will have to be our lean." (of the binary layout as the stored form, text exported on demand)
- board, `AI-Agent-Workspace/Work/README.md:101`: "**Not on this road, and so not begun before it:** the store's change away from a Markdown doc for each file, with the format's research and documents as nodes (though a page that scans would keep a scan's facts in the page, which is that change by another door)"
- guide, `AGENTS.md:7`: "Markdown is canonical; the Explorer and CLI are peers rendering the facts the Live Docs carry."; `AGENTS.md:58`: "Everything the Explorer or CLI shows must be derivable from the Live Docs."
- vision, `.mdmd/layer-1/vision.mdmd.md:17`: "It writes one markdown file per source file, describing what that file exposes and what it is wired to. Everything else the tool shows, whether the Explorer picture or the CLI answers, is a rendering of those files and nothing more"; `:125`: "The owner gave leave to try keeping the facts as data with the Markdown exported on demand; nothing of that is built, and the first paragraph of this document stands until it is."
- yet the stored form is on `main`, `AI-Agent-Workspace/Work/tool-arrives-on-windows.md:57`: "on `main` since 2026-11-23" … "Not wired to the engine yet."; and readers already derives from it, `AI-Agent-Workspace/Work/readers-on-main.md:152`: "**the stored form's graph derives the same lists** (`6da0f7817`)".

Which is the "one source of facts" is held two ways at once; the vision names the condition ("until it is") under which its own first paragraph falls.

### A2. Where a scan's output goes (leave-out, arrives, proven)

Leave-out leaves it open; arrives assumes an answer; proven reports a run that already writes nothing.
- leave-out, `AI-Agent-Workspace/Work/scan-leaves-no-trace.md:26`: "Two candidates, to be chosen by trying both on three public repositories: a folder inside the mapped one that ignores itself, or a folder outside it."; `:11`: "Today a scan writes its docs inside the folder it maps, with nothing ignored"
- arrives, `AI-Agent-Workspace/Work/tool-arrives-on-windows.md:60`: "The command line keeps the facts in a folder that ignores itself" (one candidate, taken as settled).
- proven, `AI-Agent-Workspace/Work/proven-on-real-repositories.md:29`: "Every scan finished, named no file it could not map and wrote nothing into the folder it read"; the mode's cost, `:44`:
  ```
  the run scans with `--stored-form-only`, and in that mode the generator does not read each doc back before keeping it.
  ```
A no-trace mode exists with a named cost, while leave-out's "Done when" (`AI-Agent-Workspace/Work/scan-leaves-no-trace.md:13`) is open and its first task "not begun".

### A3. One leave-out task held in two issues, with a default the owner's model may not allow

Leave-out's "Choosing what a scan leaves out…" and arrives' "What a scan leaves out is chosen on the listing…" carry the same holds text (one piece serving both). Both describe what is wired:
```
pure host-driven `workspaceWalk.ts` evaluates root `.gitignore` or explicit `leaveOut` patterns before `host.entries()` descends into excluded folders
```
(`AI-Agent-Workspace/Work/tool-arrives-on-windows.md:52`; likewise `AI-Agent-Workspace/Work/scan-leaves-no-trace.md:37`, and "root `.gitignore` fallback" at `AI-Agent-Workspace/Work/tool-arrives-on-windows.md:41`).

Against it, owner, `AI-Agent-Workspace/Work/scan-leaves-no-trace.md:77`: "The list the user sees for ignore patterns is the source of truth for our software, and we can take that in from other ignore patterns as needed."; asked about a default: "The user will likely need to make that decision themselves. Might be helpful as they're concocting the ignore pattern for the scan to know what would be ignored so they can tune it on the spot." Leave-out's own rule (`:33`): "Offered and never imposed". Doubt: whether a root `.gitignore` applied when no list is given counts as imposed; the documents do not say.

### A4. "Update all", a folder remembered, and the site (several, arrives, vision)

- owner, `AI-Agent-Workspace/Work/several-repositories-one-map.md:18`: "can we have a button to update all our scanned items if a connection still exists to their directories? That would make the documentation very live indeed!"
- arrives, `AI-Agent-Workspace/Work/tool-arrives-on-windows.md:20`: "and, not known, remember a folder between launches, which "update all" needs." Then the owner's Chrome probe, same line: "after a restart the folder is kept and Chrome asks".
- arrives, root's proposal, `:16`: "a pipeline that scans on each change and publishes the filled page is "update all" without a person"
- owner, `AI-Agent-Workspace/Work/several-repositories-one-map.md:49`: "(I'm trying to hear your thoughts on the case of hosting, say, a team static site, where no interaction with the live directories is expected at all)"; against owner, `AI-Agent-Workspace/Work/tool-arrives-on-windows.md:20`: "That is no better than an old-school browser bookmark."
Every team-facing form the items name (a hosted map, a pipeline's "update all", detached pieces) runs through a site, which "It is yours" (philosophy `.mdmd/layer-1/design-philosophy.mdmd.md:40`, "no installed app tied to a site") keeps at arm's length.

### A5. A scan's plain report, wanted by four items (showing, proven, leave-out, arrives)

One piece of work serves all four, and all four are text of our own on screen (A8):
- showing, `AI-Agent-Workspace/Work/showing-rehearsed.md:11`: "the tool has to say plainly, on that screen, what it could not read and why."
- proven, `AI-Agent-Workspace/Work/proven-on-real-repositories.md:51`: "So it is a report for their own eyes on that machine, shown by the tool where the scan ends, plain enough that they can say in their own words what it found."
- leave-out, `AI-Agent-Workspace/Work/scan-leaves-no-trace.md:13`: "the scan's last line says where its output went and how to remove it"; `:33`: "said in the scan's closing line with their counts so that nothing is left out in silence."
- arrives, `AI-Agent-Workspace/Work/tool-arrives-on-windows.md:103`: "*Every scan says what it holds* and what was left out, holds no file's contents and no absolute path, and can be shared in part."

### A6. Which database a script belongs to (several, readers)

One open question under three tasks in two items, and the owner's unit of a piece pulls against root's guidance.
- owner, `AI-Agent-Workspace/Work/several-repositories-one-map.md:16`: "I would scope to the solution level for most world map objects, where each world map object is a recursively scanned directory."
- root's guidance, "not a decision", same file `:18`: "so one database to a scan, alone or with the one application that owns it, and several databases never in one scan until a reader finds their bounds"
- readers, `AI-Agent-Workspace/Work/readers-on-main.md:141`: "(2) **Which database a script belongs to.** The SQL reader binds names as if a workspace were one database. On mojoPortal, which keeps one data layer per database, declaring the SQLite schema truly gained 94 links to a script of the caller's own database and 243 to another database's"; `:147`: "the SQL reader knowing each script's dialect, which is one question with which database a script belongs to."; `:193`: "Whether that line is true depends on which database a script belongs to, which nothing the readers know says yet […] The same knowledge the linked server's declaration needs."
A solution such as mojoPortal holds several databases; one scan of it is what the owner pictures and what root's guidance forbids.

### A7. The linked server's door and C# to a procedure, owned twice (several, readers)

- several, `AI-Agent-Workspace/Work/several-repositories-one-map.md:45` (link in original): `Candidates, each measured on the public corpora first: C# to a stored procedure it names; a PowerShell script to SQL it runs; the linked server's door (with [the readers](readers-on-main.md)).`
- readers, `AI-Agent-Workspace/Work/readers-on-main.md:191`: "The owner's own wire (`OPENQUERY`). The declaration of what a linked server's name stands for goes on the SQL Server piece, by their word of 2026-11-20."; and `:200` begins "A stored procedure named from C#". Same work, two homes.

### A8. Words of our own on screen: what five items want, against the guide

- guide, `AGENTS.md:67`: "Almost no text of our own on screen"; philosophy `.mdmd/layer-1/design-philosophy.mdmd.md:22`: "Words of our own held to the last second, behind a hover."; vision `.mdmd/layer-1/vision.mdmd.md:62`: "Explanations live behind a help control, never on the screen."
- arrives, `AI-Agent-Workspace/Work/tool-arrives-on-windows.md:121`: "the rare text of our own on screen is our security guarantees, "when the app is _doing hard work for you_", in spirit and not in root's words" (inner quotation the owner's); `:132`: "The design system's rule on text of our own changes in the commit that builds the first of these."
- stranger, root, `AI-Agent-Workspace/Work/stranger-follows-a-request.md:30`: "So a stronger arrow along our direction may make a stranger more surely wrong, and only words are free of the doubt."; the evidence, `:26`: "Where a tester read a list in words instead, the reader's Dependents, it was right every time."; `:110`: "What each costs: the second to fourth put a link on the board's panels where there is one today, against "almost no words of our own""
- readers, `AI-Agent-Workspace/Work/readers-on-main.md:152`: "the Explorer draws it as a line that says "named, not used""
- leave-out, root's eye, `AI-Agent-Workspace/Work/scan-leaves-no-trace.md:62`: "in the tree the words "3 build or package folders left out" on forty rows are too much text of our own"
The items' own evidence (strangers right when they read words) runs against the value each is held to.

### A9. A shortest path told as a request (stranger, arrives)

- stranger, `AI-Agent-Workspace/Work/stranger-follows-a-request.md:99`: "*A shortest connection is not the request.* […] Drawn under the words of a request it would be a suggestion drawn as a fact."
- arrives, `AI-Agent-Workspace/Work/tool-arrives-on-windows.md:22`: "where it showed that a shortest dependency path must not be told as a call sequence"
- yet the owner decided "told page first" (`AI-Agent-Workspace/Work/stranger-follows-a-request.md:110`); the mirror landed "mirroring routes asked from the using end" (`:114`); Way Down opens "a chain as the Local Map's path between two things' folders" (`:89`). The words owed for it ("the fourth owes words that say a shortest connection is not what a payment does", `:110`) are not reported built.

### A10. The staging address: misread in one item, an audit in another (stranger, arrives)

- stranger, `AI-Agent-Workspace/Work/stranger-follows-a-request.md:11`: "the two strongest read a staging address as a fault in the payment's path."; "Done when" `:13`: "none reports a fault that is not in the source."
- arrives, `AI-Agent-Workspace/Work/tool-arrives-on-windows.md:103`: "To audit first: what the readers take from configuration values (the estate sample's map shows a staging address)."
One wants the address shown and read rightly; the other asks whether a scan should hold it at all.

### A11. Open, close and pin: off the road, yet three items touch it (board, large map, stranger, vision)

- board, `AI-Agent-Workspace/Work/README.md:101`: "the whole design of open, close and pin" is under "Not on this road".
- large map, `AI-Agent-Workspace/Work/explorer-holds-a-large-map.md:81`: "Five of six strangers lost their 3D picture to a click on a pinned sphere, which unpins it. […] The whole design of open, close and pin is the owner's to read; this task is only the part that keeps a stray click from letting go."
- stranger, `AI-Agent-Workspace/Work/stranger-follows-a-request.md:96`: ""open hub" clears every pin and any path and opens the thing's folder alone"; `:155`: "Opening a folder added pins nobody asked for."
- vision, `.mdmd/layer-1/vision.mdmd.md:103`: "pin rules under which a click pins exactly what it names"; `:111`: "Clicking an entity reads it; adjacent Pin controls retain its connections in one action". The large map's finding (a click unpins) sits against the vision's statement of the rule.

### A12. A weak machine against the scanning page, and the work kept (large map, leave-out, arrives, guide)

- owner, `AI-Agent-Workspace/Work/explorer-holds-a-large-map.md:12`: "run on absolute garbage, even if some amount of precomputation time with reasonable progress indicators is required to do so"; and "the half second you set as "at once"".
- leave-out, `AI-Agent-Workspace/Work/scan-leaves-no-trace.md:79`: "one edit takes about 8 s to show on the large folder with the page slowed four times on two cores"
- arrives, `AI-Agent-Workspace/Work/tool-arrives-on-windows.md:114`: "under today's policy, one hashed script, a page cannot start a worker at all" … "Scanning ten thousand files on the main thread holds the page still for as long as it takes"
- large map "Done when", `AI-Agent-Workspace/Work/explorer-holds-a-large-map.md:14`: "where the page must work before it can show, it says so and how far it has got"; guide `AGENTS.md:69`: "Preserve its CSP and no-network checks"
The progress the owner allows needs a page that is not frozen; the policy the guide protects is what refuses the worker. Same want served twice and uncited between them: large map `:67`, "a design none of the trials took: work done once and kept", and arrives `:88`, "A page that keeps a scan, and saves itself, is shown possible."

### A13. Windows: four items, one missing machine (arrives, proven, showing, readers)

Proven "Done when" (`AI-Agent-Workspace/Work/proven-on-real-repositories.md:14`): "The same table comes from a Windows runner."; arrives' Windows CI job (`AI-Agent-Workspace/Work/tool-arrives-on-windows.md:141`) "not begun"; showing (`AI-Agent-Workspace/Work/showing-rehearsed.md:33`): "It is the first time the tool runs on real Windows in a person's hands"; readers (`AI-Agent-Workspace/Work/readers-on-main.md:68`): "so Windows PowerShell 5.1's half is graded by nothing." One job would serve all four. See D4.

### A14. Breadth ranks the readers, but one gap waits on the owner (readers, proven)

- owner, `AI-Agent-Workspace/Work/readers-on-main.md:16`: "if I allow this to be too specified, I will allow for early victory celebration well before we've achieved what we've set out to do. It is not in my best interest to make only my use case look pristine"
- readers, `:18`: "(Whether your Oracle side uses packages stays unknown; they are not built on a guess.)"
- proven, `AI-Agent-Workspace/Work/proven-on-real-repositories.md:32`: "Oracle package and type files are read by no reader: 411 of utPLSQL's 589 files"
By breadth, a public corpus already ranks it; by readers' note, it waits on facts the owner declined to give. Proven's other finds (`.vb`, `.SqlDataProvider`; `:31`, "each a matter for [the readers] and none mended here") have no task in readers except the `.SqlDataProvider` question at `AI-Agent-Workspace/Work/readers-on-main.md:200`. Proven's table also lacks what readers' grading needs: "with no column for agreement with each language's own parser" (`AI-Agent-Workspace/Work/proven-on-real-repositories.md:24`).

---

## B. Each work item against the values and the vision

- **Stranger** (`value: A person can see it`). Serves seeing: "showing colleagues on a shared screen how a payment travels" (`AI-Agent-Workspace/Work/stranger-follows-a-request.md:11`). Makes pay: almost no words (A8), and simplicity through its Tuning levers (Step, Cut Counted, Wire Answers, Direction Marks, Way Down, Mirror Turn, Flow Ancestors, Structure Lines; `:23`, `:58`, `:89`, `:121`, `:125`). It refused one form on the fifth value, `:108`: "Not put forward: it would be a second drawing of files, and one source and one way of doing each thing is the fifth value." Against the vision: a mirrored 2D map (`AGENTS.md:68`, "a reader may mirror the picture") beside `.mdmd/layer-1/vision.mdmd.md:60`, "Inside a system the left-to-right law holds."
- **Readers** (`The map does not lie`; also `It meets you where you are`). Serves truth: "each graded against Microsoft's own parser" (`AI-Agent-Workspace/Work/readers-on-main.md:12`). Makes pay coverage and speed (philosophy "Coverage claimed", `.mdmd/layer-1/design-philosophy.mdmd.md:85`). Its graders bent "nothing grades itself" until mended: "The SQL grader borrows the product's matching for the first, so it cannot fail on it." (`:45`). The author's-word relation (owner, `:155`: "If an author made an effort to tell us in their own words that these two things are related, we should honor their word.") pays in "a second list for every consumer that draws" (`:159`), against one way of each thing.
- **Leave-out** (`It is yours`). Serves the owner's one list (`AI-Agent-Workspace/Work/scan-leaves-no-trace.md:77`). Makes pay the map's honesty where translation loses: "what a translation cannot carry is said where the file is taken in" (`:79`). Possible break of "Do it the right way" (doubt): `:11` "The store's change will end it properly; the showing cannot wait for that." against `.mdmd/layer-1/design-philosophy.mdmd.md:67`: "No date buys a shortcut, the first showing included."
- **Arrives** (`It meets you where you are`; also `It is yours; As simple as possible, and no simpler`). Serves, owner, `AI-Agent-Workspace/Work/tool-arrives-on-windows.md:14`: "The primary user of the browser form is human users"; "The primary user of the CLI form is AI agents". Makes pay almost-no-words (the guarantees, `:121`–`:132`) and, in one place, "It is yours" (D5). Done would break `AGENTS.md:7` "Markdown is canonical" unless the guide changes first (A1).
- **Large map** (`It meets you where you are`; also `A person can see it`). Serves: "a link to the 3D map never ends in a dead page" (`AI-Agent-Workspace/Work/explorer-holds-a-large-map.md:14`). Makes pay seeing where a budget veils: "its main body alone holds more files than the budget and is veiled whole, in a picture of 3,313 spheres that says little" (`:25`), beside `.mdmd/layer-1/vision.mdmd.md:50`: "The upper limit of scale is set by what the data can honestly support, not by the renderer." (Doubt: the veiling is said, not hidden.)
- **Proven** (`The map does not lie`; also `It meets you where you are`). Serves, owner: "battle-tested against many others" (`AI-Agent-Workspace/Work/proven-on-real-repositories.md:12`). Makes pay the owner's own code: "nothing of that scan can be carried back" (`:16`); and its no-trace mode loses the read-back (`:44`), beside `AGENTS.md:62`: "A test that cannot fail proves nothing."
- **Several** (`A person can see it`; also `The map does not lie`). Serves truth by refusing guessed wires, owner: "a hailstorm of false positive links" (`AI-Agent-Workspace/Work/several-repositories-one-map.md:45`). Makes pay seeing and the cold start: "So a person wires and the tool helps" (`:47`), against the vision's "It runs cold on a codebase nobody has annotated and produces something useful." (`.mdmd/layer-1/vision.mdmd.md:21`) and the owner's "What if we required less of the end user than that?" (`.mdmd/layer-1/design-philosophy.mdmd.md:48`).
- **Showing** and **work items** (`none`): no conflict with a value found beyond D13 and D15.

---

## C. Open questions and forks, by item, with who decided

- **Stranger.** Waiting on the owner: "The World Map's dashes, with the request or with the offering." (`AI-Agent-Workspace/Work/stranger-follows-a-request.md:17`); root recommends with the request (`:40`). As the item tells it, owner 2026-09-28: "I absolutely adore the motion from outputs to inputs"; then "an agent turned the wires round and reported it without asking" (`:40`): an agent's unasked change standing as the product's state. Owner decided 2026-11-22: the arrival "Reading, Then Neighbours, Look After" and Wire Answers on (`:17`); "told page first" (`:110`); the mirror, "I think a mirroring button in the 2D local map will actually be very useful. I could imagine swapping all the time." (`:117`). An agent's promotion presented under a grant whose words are not quoted (`:17`): "**Promoted on 2026-11-24 (Milestone 14, under Turn 8's grant for unambiguous Tuning defaults):**". Open for the owner's eye: Mirror over an active path (`:114`); Flow Ancestors, Structure Lines and "whether 2D and 3D should share one remembered choice" (`:125`); Touch (`:74`); Arrival's forms (`:66`). Set aside: blind runs as judges of motion, owner: "Which unfortunately makes the test not an excellent test" (`:64`).
- **Readers.** Owner reversed root on the author's reference (`AI-Agent-Workspace/Work/readers-on-main.md:155`); root then chose its form, "the owner's to reverse" (`:159`). Root's rulings standing: "Root's decision, the owner's to reverse: a test is a file that exists for the tests." (`:180`); "Ruled by root: one oracle for a language, the language's own compiler" (`:175`). Owner's leave: "Yep! Go ahead!" (`:165`). Open: conditional project references and readers for a person's own extensions (`:200`); the guarantee broken twice, "so the next piece is a design and not more cases" (`:147`).
- **Leave-out.** The owner's model replaced root's (`AI-Agent-Workspace/Work/scan-leaves-no-trace.md:77`), reversing "Evidence … applied by default" (`:60`). Root's rulings standing: "a left-out folder is left out whole under either syntax" (`:46`); a person's keep reaching inside a `.tfignore` folder "is root's to stand behind: a person's choice outranks an ignore file" (`:62`). With the owner: "where the command line keeps its list is with the owner" (`:79`); "To come back as forks, not built: how the list knows whether names match without case, and what the list's file is called" (`:77`); "the owner has not yet tried the page on a folder of their own" (`:79`).
- **Arrives.** Owner refused the page-or-package fork (`AI-Agent-Workspace/Work/tool-arrives-on-windows.md:12`) and the installed form (`:20`); leaned to the binary layout and the "copy of itself" (`:92`). Root's, "the owner's to reverse": "renames are found by git's own estimate, ported" (`:48`). Put and not closed in the text: "the choice is the owner's, put to them at 05:26 UTC, not made" (`:62`); the lean at `:92` came later that day, and whether it closed the choice is not said. Requirements "none a decision and none built" (`:95`), among them "a name, which should not carry the product's" (`:104`). Edge "is untried" (`:20`).
- **Large map.** Waiting: "Your eye on Settle Hold" (`AI-Agent-Workspace/Work/explorer-holds-a-large-map.md:18`). Acted on the owner's "annoys the heck out of me" (`:25`).
- **Several.** Root's guidance "not a decision" (`AI-Agent-Workspace/Work/several-repositories-one-map.md:18`); "Root's answer: no." on the detached piece (`:49`). The board-by-command against blank-board fork is left in "Rests on" (`:16`).
- **Work items.** Root's rule, `AI-Agent-Workspace/Work/README.md:44`: "A question that blocks nothing is decided by root's recommendation and said once.", beside `AGENTS.md:27`, which for a choice "that changes what the product means or does" asks for "concrete alternatives, their consequences and a recommendation".

---

## D. Statements that disagree today

**D1. The 3D drawing budget, 1,024 or 2,048** (within large map; readers). `AI-Agent-Workspace/Work/explorer-holds-a-large-map.md:25`: "the budget is 2,048 drawn files" (dated 2026-11-22). Against `:28`: "A picture draws at most 1,024 files within its skins (2026-11-07)"; `:67`: "The 3D map draws at most 1,024 files inside closed groups"; `AI-Agent-Workspace/Work/readers-on-main.md:26`: "the picture's budget of 1,024 drawn files". Stale guess: the 1,024 lines.

**D2. Stranger's defaults: waiting, off, or promoted** (within stranger). `AI-Agent-Workspace/Work/stranger-follows-a-request.md:17` (2026-11-24): Step "With Its Lines" and "`Cut Counted` defaults to `On`". Against `:46`: "Step's default waits on the owner's eye."; `:58`: "**Cut Counted**, off by default"; `:60`: "Root's recommendation, the owner's eye deciding: With Its Lines as the default". Stale: `:46`, `:58`.

**D3. The arrival: a trial until cured, or the default** (philosophy against stranger). `.mdmd/layer-1/design-philosophy.mdmd.md:86`: "The arrival's zoom-out stalls on a slow machine. It stays a trial until the stall is cured at its cause." (file 2026-11-22). Against `AI-Agent-Workspace/Work/stranger-follows-a-request.md:46`: "the arrival the owner chose on 2026-11-22 is the default, merged into the day branch that day"; and `:66`: "if the third does not hold, the arrival keeps its look change at rest (Look After) and the owner is told plainly that a pull-back on a picture of this size stutters once on a slow machine." Newer: stranger. Possibly both hold (Look After avoids the stall); the philosophy does not say which form stays a trial.

**D4. The PowerShell path without its extension** (arrives against readers). `AI-Agent-Workspace/Work/tool-arrives-on-windows.md:146`: "the reader keeps Unix's answer until a Windows run confirms the reading" … "One command on any Windows machine settles it". Against `AI-Agent-Workspace/Work/readers-on-main.md:137`:
```
a PowerShell relative path without its extension read as Windows runs it (the owner's own run of 2026-11-21, in [Turn 5](../AgentSessionHistory/2026/11/2026-11-21/2026-11-21.1.record.md#turn-5): `./build` beside `build` and `build.ps1` is `build.ps1`)
```
and `:139`: "the owner's Windows run is kept as a record"; landed `:145`. Stale: arrives `:146`.

**D5. Data kept apart from the program, or carried inside the page** (philosophy against arrives). `.mdmd/layer-1/design-philosophy.mdmd.md:40`: "the data kept apart from the program, so that a file from someone else is read and never run". Against `AI-Agent-Workspace/Work/tool-arrives-on-windows.md:101`: "the saved page stays the portable form (the owner's lean), its facts as base64 in a block the browser does not run […] and a trusted copy can take in another page's block as data."; owner `:92`: `I personally lean towards the \"copy of itself\" for portability purposes` (escapes as in the file); and the proposed guarantee `:130`: "On opening someone else's data file: it is read as data and nothing in it runs." A saved page is program and data in one file; whoever opens someone's saved page by itself runs it. The philosophy's rule holds only if it is read by "a trusted copy", which the portability lean does not require. Neither looks stale: a live fault line.

**D6. History in a page: never, or measured possible** (within arrives). `AI-Agent-Workspace/Work/tool-arrives-on-windows.md:26`: "Not in a page whatever is built: anything that runs git (a repository's history, changed-only runs), which stays the command line's". Against `:48`: "**The history can cross into a page, measured 2026-11-21**" … "the command line no longer starts the git program for the history". Stale: `:26`.

**D7. The engine's interface: "an exploration", or landed** (arrives, board, philosophy). `AI-Agent-Workspace/Work/tool-arrives-on-windows.md:26`: "**Rests on.** An exploration, not a decision"; board `AI-Agent-Workspace/Work/README.md:81`: "An exploration"; philosophy `.mdmd/layer-1/design-philosophy.mdmd.md:58`: "Chosen and not yet built: one engine reading through one small interface with two hosts, three small functions written twice and nothing else." Against arrives `:41`: "all 11 stand-ins deleted, `node-needs.json` empty" … "only Step 6 Part 2 stored-form cutover remains"; and `:46`, the build's rule, "leaves only the listing and reading of a folder written twice" (two, not three). Newer: `:41` (2026-11-24).

**D8. The stored form "Not on this road" while active on main** (board against arrives): A1, `AI-Agent-Workspace/Work/README.md:101` against `AI-Agent-Workspace/Work/tool-arrives-on-windows.md:57`. The board's paragraph is undated; stale guess: the board.

**D9. The estate's three missing edges: unguarded, or ledgered** (stranger against readers). `AI-Agent-Workspace/Work/stranger-follows-a-request.md:162`: "The oracle test counts them and cannot fail on a missing one."; `:159` "to be counted again once" the .NET reader is joined. Against `AI-Agent-Workspace/Work/readers-on-main.md:97`: "3 hand-verified missing (the three above, each now in the estate's ledger with a cause found by reading why)", task `done` (`:91`), the reader on `main` since 2026-11-21 (`:20`). Stale: stranger.

**D10. Readers' own stale lines.** `AI-Agent-Workspace/Work/readers-on-main.md:200`: `CREATE TABLE IF NOT EXISTS name` "now reads as no table at all, with nothing said"; against `:139`: "*SQL:* `IF NOT EXISTS`, backticked names, temporary objects, virtual tables and triggers, graded by SQLite itself", landed `:145`. `:200`: ASP.NET Core's web root "since 07:15 UTC the readers' builder is measuring it"; against `:82`: "*ASP.NET Core's web root* (`9127aba3b`), measured first on three public Core repositories". `:20`: "they stay here until the work items' grouping is settled with the owner (a field for the value each issue serves, or directories)"; against `AI-Agent-Workspace/Work/README.md:99`: "**the owner agreed**". Stale: readers `:200` and `:20`.

**D11. Leave-out's list: held unmerged or on main** (within leave-out, `AI-Agent-Workspace/Work/scan-leaves-no-trace.md:79`): "held unmerged until the engine's changes land together", then in the same paragraph "on `main` since 2026-11-22".

**D12. Flow as the opened directory's default** (vision against stranger; an owner self-reversal). `.mdmd/layer-1/vision.mdmd.md:123`: "an opened directory stands in the order its code flows (Flow, the default since November 13, "superior in basically every place I look")". Owner, `AI-Agent-Workspace/Work/stranger-follows-a-request.md:128`: "the whole layout goes wild and things _massively_ reshuffle to accommodate. That is too much surprise", after "a week of use"; the Connections / Structure toggle "landed on `main`" (`:125`). The vision has not taken it in.

**D13. Showing's dry run assumes the package; the owner prefers a page** (showing against board, arrives). `AI-Agent-Workspace/Work/showing-rehearsed.md:32`: "The same archive and command you will use at work"; `:30` needs "the packaged tool". Against `AI-Agent-Workspace/Work/README.md:53`: "They would rather open a page than install a package"; the package task "not begun" (`AI-Agent-Workspace/Work/tool-arrives-on-windows.md:136`). Stale guess: showing (2026-11-22).

**D14. Several's "if the page comes first"** (several against arrives). `AI-Agent-Workspace/Work/several-repositories-one-map.md:16`: "If the page comes first, the first task below is that page's opening screen and not a command." The owner refused "first" (`AI-Agent-Workspace/Work/tool-arrives-on-windows.md:12`); several's first task is still "A board made by one command from the folders named" (`:26`). Stale guess: several.

**D15. "Waiting on the owner. Nothing." against open owner questions.** Arrives `:28` "Nothing", against `:62` "the choice is the owner's … not made" and Edge "untried" (`:20`); leave-out `:17` "Nothing", against `:79` "where the command line keeps its list is with the owner"; showing `:17` "Nothing" while its state is `waiting` (`AI-Agent-Workspace/Work/showing-rehearsed.md:3`). The form's rule, `AI-Agent-Workspace/Work/README.md:44`: "A question for the owner lives on the issue it blocks."

---

## E. The edge of the product as the work items draw it

**Must do, cannot yet** (besides each item's open tasks). The format must carry whether SQL reads, writes or executes, "the format would have to carry it" (`AI-Agent-Workspace/Work/stranger-follows-a-request.md:42`). C and C++ calls must reach the implementing `.c`, since "'what is reachable' and 'is this dead code' answer wrongly for C" (`AI-Agent-Workspace/Work/readers-on-main.md:103`). A lost WebGL context is today unsaid: "the map stays blank with its controls standing and nothing said" (`AI-Agent-Workspace/Work/explorer-holds-a-large-map.md:60`). The one page that scans and saves itself is "not begun" (`AI-Agent-Workspace/Work/tool-arrives-on-windows.md:109`). A piece must show four states (`AI-Agent-Workspace/Work/several-repositories-one-map.md:49`).

**Will not do.** Guess wires between systems: "A suggestion never creates a thing" (`AI-Agent-Workspace/Work/several-repositories-one-map.md:47`). Install as an app tied to a site (arrives `:20`). Draw files inside a World Map piece, "Not put forward" (stranger `:108`). Carry a report home: owner "Nothing leaves the machine" (`AI-Agent-Workspace/Work/proven-on-real-repositories.md:51`). Count network traffic on screen: owner, a page seen to watch the network "feels weird and invasive" (`AI-Agent-Workspace/Work/tool-arrives-on-windows.md:123`). Follow an author's word in reachability: "nothing named only in a comment becomes reachable, lies on a path, or stops being reported as unused" (`AI-Agent-Workspace/Work/readers-on-main.md:161`). "Right-to-left text is not built." (stranger `:119`). Git in a page was on this list and left it (D6).

---

## F. Other things that do not cohere

**F1. "Ghost" means four things.** Philosophy `.mdmd/layer-1/design-philosophy.mdmd.md:31`: "A name the scan cannot find is shown as a ghost, not guessed at." Several `AI-Agent-Workspace/Work/several-repositories-one-map.md:47`: "a ghost in one piece (a name a file uses that its scan cannot find)"; `:49`: "A ghost is another thing: what a newer scan no longer finds." Arrives `AI-Agent-Workspace/Work/tool-arrives-on-windows.md:102`: "a plan whose end a rescan no longer finds becoming a ghost". Stranger `AI-Agent-Workspace/Work/stranger-follows-a-request.md:155`: "An address that nothing on the board serves, called "a ghost until something does", read as a fault to both Opus testers". Strangers read the word as a fault.

**F2. Amber means two things.** Stranger `:130`: "the cue's colour, since amber already means the connections 2D cannot draw in order"; `:125`: "the shared amber availability cue counting unshown connections" (landed); and the 3D ring for connections not shown (`.mdmd/layer-1/vision.mdmd.md:119`). Against `AGENTS.md:68`: "Keep these meanings across scales."

**F3. One relation said many ways.** Stranger `:28`: "One relation is said six ways on screen ("offers", "uses", "used by", "Dependencies", "Dependents", "calls")." Readers adds "named, not used" (`AI-Agent-Workspace/Work/readers-on-main.md:152`).

**F4. A standing red case in the gate.** Large map `AI-Agent-Workspace/Work/explorer-holds-a-large-map.md:18`: Settle Hold "is the suite's one standing red case"; readers `:20`, `:26` record landings passed "but for it". Guide `AGENTS.md:62`: "Never weaken a valid threshold, exclude a troublesome path or skip a test to obtain a pass"; `AGENTS.md:54`: "`main` moves only by an ordinary merge of a state its checks have passed". Landings through a known red, waiting on the owner's eye, sit between the two.

**F5. "One way of doing each thing" against "at least two ways".** Philosophy `.mdmd/layer-1/design-philosophy.mdmd.md:55`: "One source of facts, one engine, one way of doing each thing." Owner, same document `:48`: "expect there to almost always be _at least two_ ways to do anything in the program". Different layers (implementation, interaction), but `AGENTS.md:19` gives "one way of doing each thing" without the distinction.

**F6. Left to right between systems.** Vision `.mdmd/layer-1/vision.mdmd.md:58`: "there is no left-to-right law between systems"; stranger `:98`: "The board runs portal to sqlserver from left to right.", and the mirror is justified by "the estate's board, which runs portal to sqlserver from left to right, turned round on the way down" (`:117`). The board's placement is a person's, yet the way down is judged by its reading from left to right.

**F7. Tasks owed with no home.** Stranger `:42`: "A task for the readers after their landing, not begun." (read, write or execute); readers holds no such task. Likewise proven's `.vb` and PL/SQL package files (A14).

## Not covered

Records, Memory (`owner.md`, `direction.md`, `ideas.md`), the Explorer design, the design system, `engine-and-hosts.mdmd.md`, `stored-form.mdmd.md` and every linked probe were not read; owner quotations are as these documents give them and unchecked at source. Sharing by link (the mirror and settings "not carried by a link") was left alone, as already mined.
