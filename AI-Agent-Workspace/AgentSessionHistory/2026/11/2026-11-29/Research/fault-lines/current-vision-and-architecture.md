# The current documents read against each other: vision, philosophy, guide, architecture and references

A reader's report of 2026-11-29 (written 2026-11-30 UTC), historical, made for the fault-lines map. It cross-reads current documents, not the chat archive, so most words quoted are the documents' own; where they quote the owner, that is said, as the documents give it (not checked against the records). Nothing is resolved or recommended. A guess about which side is stale is labelled as a guess.

## Coverage

| Source | Read |
| --- | --- |
| `AGENTS.md` (84 lines) | read whole |
| `.mdmd/layer-1/vision.mdmd.md` (135 lines) | read whole |
| `.mdmd/layer-1/design-philosophy.mdmd.md` (159 lines) | read whole |
| `.mdmd/layer-3/boards.mdmd.md` (96 lines) | read whole |
| `.mdmd/layer-3/engine-and-hosts.mdmd.md` (232 lines) | read whole |
| `.mdmd/layer-3/stored-form.mdmd.md` (597 lines) | read whole |
| `.mdmd/layer-1/guides/cli-reference.mdmd.md` (264 lines) | read whole |
| `.mdmd/layer-2/internal-tooling.mdmd.md` (199 lines) | read whole |
| `.live-docs.config.json` (23 lines) | read whole |
| `scripts/live-docs/generate.ts` | searched only: `grep -n -i "stored"`, to test A4 |
| git | `git log -1 --format=%cs` on each file above; `git log -S"stored-form-only"` on `scripts/live-docs/generate.ts` |

Last commits: `AGENTS.md` 2026-11-23; vision 2026-11-24; philosophy 2026-11-22; boards 2026-11-18; engine-and-hosts 2026-11-24; stored form 2026-11-25; CLI reference 2026-11-29; internal tooling 2026-11-27; config 2026-11-25.

## A. Statements that disagree today

**A1. "Nothing here is built" against nine steps marked done, in one document.**
- `.mdmd/layer-3/engine-and-hosts.mdmd.md:3`: "_Proposed on 2026-11-21, at the owner's ask to explore an architecture that serves a page and a command line alike. Nothing here is built except the check that measures it._"
- `.mdmd/layer-3/engine-and-hosts.mdmd.md:55`:
  ```
  The page host answers from a folder a person picked in the browser; today it exists only as the check's scaffolding (`tests/page-scan/page-entry.mjs`).
  ```
- Against `.mdmd/layer-3/engine-and-hosts.mdmd.md:192`: "**Done on 2026-11-24: pure engine paths and zero browser stand-ins.**", with steps 3 to 8 each marked done between 2026-11-22 and 2026-11-24 (lines 182 to 191).
- Guess: the header (line 3) is stale.

**A2. The internal-tooling reference still describes stand-ins the engine document says are deleted.**
- `.mdmd/layer-2/internal-tooling.mdmd.md:80` (file "Current as of 2026-11-27"):
  ```
  that the engine and generator as they stand, bundled for a browser with stand-ins for Node's modules (`tests/page-scan/stand-ins/`), map a folder inside a real Chromium page […] A design in which the engine reads a folder through a small interface of its own, so that the stand-ins are deleted one by one with this check as the judge, is proposed, not built, in [One Engine, Two Hosts](../layer-3/engine-and-hosts.mdmd.md).
  ```
  Line 84: "each stand-in answers for exactly that"; line 87: "About 150 s for the 45 cases".
- Against `.mdmd/layer-3/engine-and-hosts.mdmd.md:192`:
  ```
  The last three stand-ins (`fs.mjs`, `path.mjs`, `calls.mjs` and the `tests/page-scan/stand-ins/` directory) are deleted, […] and the page check passes all 51 fixtures with zero Node stand-ins.
  ```
- Newer by commit: internal tooling; newer by the facts dated in the text: engine-and-hosts. Guess: the internal-tooling paragraph is stale.

**A3. The philosophy's engine "not yet built", and "three small functions … and nothing else".**
- `.mdmd/layer-1/design-philosophy.mdmd.md:58`: "Chosen and not yet built: one engine reading through one small interface with two hosts, three small functions written twice and nothing else."
- Against the port as built (my summary, not quotation): `.mdmd/layer-3/engine-and-hosts.mdmd.md:188` adds `entries(folder)`; line 189 an `OutputSink` of five methods; line 190 a `GrammarHost` of two; line 191 optional git and ancestor-scan ports; line 192 a `DiskFallback` slot.
- Guess: "not yet built" is stale (2026-11-22 against 2026-11-24). Whether "three … and nothing else" still holds is a live question.

**A4. Is the stored form used by the product?**
- `.mdmd/layer-3/stored-form.mdmd.md:3`:
  ```
  _A proposal of 2026-11-22. Built as one module, `packages/stored-form/src/storedForm.ts`, which nothing in the product uses yet.
  ```
- `.mdmd/layer-1/vision.mdmd.md:125`: "The owner gave leave to try keeping the facts as data with the Markdown exported on demand; nothing of that is built, and the first paragraph of this document stands until it is."
- Against `.mdmd/layer-2/internal-tooling.mdmd.md:143`:
  ```
  the leave-out preview seeded from its own ignore files, then `live-docs:generate` writing only the stored form;
  ```
- The CLI reference calls itself the "Complete catalog of Live Documentation CLI commands for external adopters" (`.mdmd/layer-1/guides/cli-reference.mdmd.md:10`), yet its options for `live-docs:generate` (lines 46 to 59) have no stored-form or leave-out option and it names no leave-out preview.
- Searched, not read: `scripts/live-docs/generate.ts:197` and `:198` print `--stored-form <file>` and `--stored-form-only` ("write only the stored form and skip markdown docs"), line 209 `--leave-out`; `git log -S` gives them to `a970ddcbd`, 2026-11-25, "Add self-contained file:// scanning HTML page and CLI leave-out/stored-form twin".
- Guess: the stored form's header, the vision's sentence and the CLI reference's table all trail code of 2026-11-25. The commit's "self-contained file:// scanning HTML page" may also bear on A6 and on the philosophy's "Chosen and not yet built: one HTML file that scans a folder and saves a copy of itself" (`.mdmd/layer-1/design-philosophy.mdmd.md:40`); not checked.

**A5. What the one source of facts is called: Markdown, the stored facts, or a choice not made.**
- `AGENTS.md:7`: "Markdown is canonical; the Explorer and CLI are peers rendering the facts the Live Docs carry."
- `AGENTS.md:58`: "Everything the Explorer or CLI shows must be derivable from the Live Docs. […] Consumers read the graph derived afresh from the docs."
- `.mdmd/layer-1/vision.mdmd.md:17`: "It writes one markdown file per source file, describing what that file exposes and what it is wired to. Everything else the tool shows, whether the Explorer picture or the CLI answers, is a rendering of those files and nothing more, and so would any later host be."
- `.mdmd/layer-1/design-philosophy.mdmd.md:58`: "Everything shown is derivable from the stored facts, with no side channel."
- `.mdmd/layer-3/engine-and-hosts.mdmd.md:25`: "So in what follows, what either host keeps from a scan is the scan's facts as data, not one Markdown file per source file."
- `.mdmd/layer-3/stored-form.mdmd.md:11`, the owner (2026-11-21): "Agreed. Yeah looks like this will have to be our lean."
- `.mdmd/layer-3/engine-and-hosts.mdmd.md:231`: "the choice among them is the owner's and is not made."
- At the level of the graph: vision line 132, "one derived graph index that every consumer reads", against `.mdmd/layer-3/stored-form.mdmd.md:377`, where a quick open answers "what depends on this file", "what does it use" and "what is reachable from here" from wires stored in the scan, "without reading any strings or records".
- No staleness guess: the vision says its first paragraph stands until the trial is built, and A4 suggests it partly is.

**A6. Offline and not a server, against a page that must be served and may be hosted.**
- `.mdmd/layer-1/vision.mdmd.md:21`: "It is offline, static, and portable." Line 89: "Not a server. The Explorer is a static page."
- `.mdmd/layer-1/guides/cli-reference.mdmd.md:196`:
  ```
  Deployable to GitHub Pages or any static host. The folder must be served, for example by `npx http-server dist/explorer -a 127.0.0.1 -p 8766 -c-1`: a page opened as a file cannot load its data.
  ```
- `.mdmd/layer-1/design-philosophy.mdmd.md:39`, the owner: "Tests proving that Live Documentation cannot and will not ever access the internet." `AGENTS.md:69`: "The page reads only its own site."
- A static host is not an application server, so this is not strict contradiction; but "offline" against "must be served", and "its own site" against "cannot and will not ever access the internet", do not sit together. No guess.

**A7. Who decides what a scan leaves out: the person's one list, or git's word.**
- `.mdmd/layer-1/design-philosophy.mdmd.md:39`, the owner: "The list the user sees for ignore patterns is the source of truth for our software". Line 58: "One list that decides what a scan leaves out, where five layers of precedence stood."
- `.mdmd/layer-1/guides/cli-reference.mdmd.md:63`:
  ```
  In a git repository, what git ignores is left out, by git's own word: git's listing of what it ignores (`git ls-files --others --ignored --exclude-standard --directory`) is read as it stands […] the whole folder is walked, and only the folder's own `.gitignore` is read, so that what the others hide, a .NET project's `bin/` and `obj/` among it, gets docs unless the configuration's `exclude` names it
  ```
  (the second part is said of a run where git cannot be asked)
- `.mdmd/layer-1/vision.mdmd.md:125`: "the scan takes what git itself lists".
- `.mdmd/layer-3/engine-and-hosts.mdmd.md:188`:
  ```
  an optional explicit `leaveOut` list on `GenerateLiveDocsOptions` / `DiscoverOptions` that prunes folders before `host.entries()` is called, bypassing git.
  ```
- `.mdmd/layer-3/engine-and-hosts.mdmd.md:120`:
  ```
  `bin` and `obj` are left out only beside a project file, `packages` only where it holds NuGet's packages.
  ```
- `.live-docs.config.json:13` and `:14` hold two lists, `exclude` and `bundleExclude` (doubt: the second may govern only what a bundle carries).
- So: a regime of git's word plus `exclude` (plus `--glob` and `--include`, CLI lines 53 and 54), a second regime that bypasses git, and a philosophy of "one list". The CLI's sentence that `bin/` and `obj/` get docs may also disagree with the engine document's default (line 120), if that default reaches the command line; the documents do not say. Guess: two regimes stand side by side and "one list" is the aim.

**A8. Is the World Map built?**
- `.mdmd/layer-3/boards.mdmd.md:70`: "The vision's picture still says piece, district, tunnel and wire; thing, region, crossing and wire would match the text, to be changed when the World Map is built."
- `.mdmd/layer-1/vision.mdmd.md:135`: "It landed on 2026-09-28 in the Explorer, over the board text and the docs". CLI line 186: "The visualization command draws the same board as the World Map."
- Guess: the boards line is stale (file "Current as of 2026-10-10").

**A9. The legend in help, or not hidden in help.**
- `.mdmd/layer-3/boards.mdmd.md:21`: "a legend line overrides or adds, and the help control shows the legend."; line 23: "What the join found wanting is counted beside the board's title and listed in the help".
- `.mdmd/layer-1/vision.mdmd.md:66`: "_Current reading, 2026-10-23: the dated picture above is not a reason to hide necessary names, path results, absence explanations or the active legend in help._"
- Guess: the boards sentence (2026-10-10) predates the vision's reading; or the World Map's legend is meant to stay in help, which the reading refuses.

**A10. Snapshots first-class, against "not covered" and a stored form with no stamp.**
- `.mdmd/layer-1/vision.mdmd.md:80`: "An exported map is a snapshot stamped with where it came from: repository, commit, time. Snapshots are first-class."
- `.mdmd/layer-3/boards.mdmd.md:64`, under "Not covered": "Snapshots, and a `From` outside the workspace, which is reported".
- `.mdmd/layer-3/stored-form.mdmd.md:166`, a scan's head: `version:u8 (= 1)  root:text  baseLayer:text  extension:text  scanner:text`, then the left-out list: no repository, commit or time. Line 581: "So it names a moment, not a folder."
- Guess: the vision's sentence is an aim written in the present tense.

**A11. Who the tool leads with.**
- `.mdmd/layer-1/vision.mdmd.md:32`: "The tool leads with the first two, because the single-folder map is what works today and the rest is built out of it." (the first two, lines 27 and 28: a developer learning a codebase, and the author of a change)
- `AGENTS.md:15`: "Read at a glance and explored without getting lost, by someone who is not a software person". `.mdmd/layer-1/design-philosophy.mdmd.md:11`, the owner (2026-09-26): "I just want to be able to show non-software people what I do and they can _see it_ the way I understand it."
- Guess: the vision's line is older text left beside the newer purpose.

**A12. "Fade, never boost", against changed nodes turned white by the owner's correction.**
- `AGENTS.md:67`: "Fade the irrelevant rather than boosting the relevant." `.mdmd/layer-1/design-philosophy.mdmd.md:22`: "The irrelevant faded, never the relevant boosted."
- `.mdmd/layer-1/vision.mdmd.md:115`: "The owner's live playback correction superseded the earlier fading emphasis: changed nodes turn white immediately for the displayed commit against a steady background, and the next commit replaces that set." Line 113: "the files a history step changed emphasised while the history plays".
- A rule and an owner's choice side by side (November 1 against the guide of 2026-11-23); no staleness guess.

**A13. Blue and green "at every scale", against the 3D wires' colour withdrawn, and palettes.**
- `.mdmd/layer-1/design-philosophy.mdmd.md:22`: "One meaning for each colour and each side at every scale." `AGENTS.md:68`: "Keep these meanings across scales."
- `.mdmd/layer-1/vision.mdmd.md:66` (2026-10-23): "3D must make direction and identity legible through its own picture while preserving blue for offers and green for uses." Line 113, October 30: "every 3D wire runs from the blue end that offers to the green end that uses"; October 31: "the wires' colour by direction was withdrawn, since an ordinary scene draws too many wires for the colour on any one of them to mean anything".
- Line 58, the World Map: "Wires run door to door through the air, from blue where something is offered to green where it is used".
- Line 125: "every colour the Explorer draws comes from one table keyed by what it means, with palettes a choice in Tuning"; CLI line 223: "The palette and the mirror are the viewer's own".
- Guess: none stale; the rule's scope (doors or wires; meanings or hues) is unstated.

**A14. The same bytes for the same input, and its stated exceptions.**
- `.mdmd/layer-1/design-philosophy.mdmd.md:97` (WCAG table, Robust, a pipeline): "The same bytes for the same input".
- `.mdmd/layer-1/guides/cli-reference.mdmd.md:182`: "a file nested close to the limit of the stack (a TypeScript table a thousand levels deep, say) may be read in one run and not in another, by which files of the same commit were read before it and by timing"; of `--keep-workers`: "It is not yet shown to make the summaries a fresh process makes".
- `.mdmd/layer-3/stored-form.mdmd.md:126`: "Two writers with different deflate implementations can write different bytes for the same facts." Line 147: "one writer may store it and another refuse".
- A promise and its exceptions coexist; no guess.

**A15. Dated supersessions inside the vision, not all marked.** A click: line 62 "A hover peeks, a click pins"; line 111 (October 20) "Clicking an entity reads it". The landing: line 134 "the landing is decided by the entries"; line 119 (November 2) "The declared entry points no longer start the picture" (doubt: bundle landing and 3D start may differ).

## B. The philosophy's own account of its tensions

**What each value says it costs** (`.mdmd/layer-1/design-philosophy.mdmd.md`):
- A person can see it, line 23: "We leave things unexplained on screen that a paragraph would explain. We spend effort on motion and framing that no test of a still picture rewards."
- The map does not lie, line 32: "Fewer lines on the map than a guess would give. Slow work on readers, one measured language at a time. Things shown as unlinked that we suspect are linked."
- It is yours, line 41: "No account, no sync, no silent update, no telemetry to learn from. Pickers and prompts where an installed program would simply read the disk."
- It meets you where you are, line 50: "Nothing that needs a graphics card, an install or a fast disk can be the only way. Any one language improves more slowly than if it were the only one."
- As simple as possible, line 59: "A quick second copy is refused even when it would ship sooner. Rewrites of things that worked, when a simpler whole has become visible."
- Do it the right way, line 68: "Time, always: where \"speed of delivery\" paid in the trades below, this is what it was paid to. A showing may show less than it could have. Work that passed is opened again when it is found wrong."

**Where it says values pull against each other:** line 13 ("a value that has never made us give something up is a slogan"); line 73 ("The values pull against each other, and that is expected.", with the owner, 2026-11-20: "Reality will likely push back against us and force us to be unable to maximize all of our values simultaneously."); line 75 ("So a list of values is a set of things to trade, never a set of gates."); and the trade table, lines 81 to 86:
- 81, seeing and not lying: "A tidier picture would hide real wires. The wires stay, and the person narrows the picture by pinning." Paid: "Seeing, a little".
- 82, seeing and few words: "Testers ask for more labels. Words wait for a hover, and guarantees stand only where a person decides to trust." Paid: "Explanation".
- 83, yours and where you are: "An installed web app would remember folders and open files by a double click, and is a site dressed as an app. The owner refused it; the single file stays the aim." Paid: "Convenience".
- 84, where you are and simple: "Two surfaces invite two implementations. The design is one engine reading through one small interface with two hosts." Paid: "Speed of delivery".
- 85, not lying and where you are: "More languages, each measured. What a reader gets wrong is ledgered by cause, not hidden." Paid: "Coverage claimed".
- 86, seeing and a weak machine: "The arrival's zoom-out stalls on a slow machine. It stays a trial until the stall is cured at its cause." Paid: "The motion, for now".

**Pairs it does not set against each other, but which its own text says cannot both be had in full:**

1. **Two ways to anything, and one way of doing each thing.** Line 48, the owner: "expect there to almost always be _at least two_ ways to do anything in the program". Line 55: "One source of facts, one engine, one way of doing each thing." The trade at line 84 is about two implementations; line 95 reads the two ways as input ("Two ways to anything, the keyboard among them"). Vision line 121 keeps two card forms "behind a Tuning switch until the owner chooses between them, and the one not chosen is to be deleted"; vision line 133 keeps "alphabetical and order-of-appearance strategies in Tuning for anyone who wants a fixed order".

2. **Nothing drawn that the code does not make, and your word honoured.** Line 28: "Nothing is drawn that the code does not make." Line 37: "Your word is the truth: what you choose, configure or write is honoured". Line 30, the owner, filed under not lying: "we should honor their word." The boards draw what no code makes: `.mdmd/layer-3/boards.mdmd.md:19` (`Serves`, "the doors a thing promises whether or not a scan finds them"), line 23 ("An imagined thing is drawn hollow"; "so that a promise and a fact are not the same solid"), and vision line 74 ("Declared. A person draws the edge"). The hollow drawing reconciles them in the boards document; the philosophy names no trade.

3. **Nothing grades itself, and no second implementation.** Line 31: "Every reader is held to an independent oracle, and nothing grades itself." Line 57, the owner: "wherever you see yourself reaching for two implementations to maintain for the same problem, ask whether the right architectural choices have been made." `.mdmd/layer-3/stored-form.mdmd.md:242`: "**If the two disagree,** it is the scanner's fault, and a reader cannot see it […] A check of agreement costs little time (DNN has 7,842 such lines) but a second implementation of the scanner's documentation grammar in every reader. That is why it is not made." Also `.mdmd/layer-3/engine-and-hosts.mdmd.md:157`: "Git's dependence on a checkout's attributes for what is binary, and on its own version for renames, is deliberately not reproduced: every machine gets the same answer." Sameness and simplicity paid with agreement and checking; no row names it.

4. **Nothing applied in silence, and a run that asks nothing.** Line 37: "nothing is applied or overridden in silence". Line 39, the owner: "are we confident that doing something the user didn't ask for, silently, should be our default?" Line 49: "every page feature with its twin on the command line, which asks nothing in the middle of a run." `.mdmd/layer-3/engine-and-hosts.mdmd.md:120`, of leaving out without being told: "one setting makes it an offer in place of a default." An unattended run gets the default.

5. **Your settings honoured, and a new default reaching you.** Line 37 (as above); line 41: "no silent update". `.mdmd/layer-1/vision.mdmd.md:111`: "the page saves only the settings a person has changed, so that a new default reaches a returning viewer." `.mdmd/layer-1/guides/cli-reference.mdmd.md:223`: a link names every setting "so that it opens the same on every screen whatever the visitor saved; opening it changes nothing the visitor saved." (Sharing is mined elsewhere; this is the value-level pair only.)

6. **Nothing sent anywhere, and a map received.** Line 37: "sends nothing anywhere". Line 40: "so that a file from someone else is read and never run". Vision line 30: "Someone who never authors a map but receives one". `.mdmd/layer-3/stored-form.mdmd.md:573`: "A person sharing a scan shares the names, paths, doc comments and authored words of every file in it." How a map reaches a receiver without being sent is not traded.

7. **The philosophy's own test against three of its values.** Line 154: "**\"The map does not lie\" was a value of its own in no grouping.**" Line 155: "**\"It is yours\" joins two things every grouping kept apart:** local, open and beholden to nobody, which was one value each time; and the person's word honoured, nothing in silence, everything able to be taken back, whose statements went elsewhere each time." Line 156: "\"it meets you where you are\" in one of three." And line 127: "Do it the right way" "had never been the one to pay in a trade" (the root's words), against line 13's test for a slogan; line 68 answers that it is what others pay to (doubt: a deliberate asymmetry).

8. **A trade set between a value and part of itself.** Line 82 sets "A person can see it" against "almost no words of ours", but `AGENTS.md:15` puts "almost no words of our own" inside that value, and line 22 lists "Words of our own held to the last second" among its decisions. Line 86's "a weak machine" is likewise part of "It meets you where you are".

## C. Promises of the vision against the architecture

1. **One Markdown file per source file, against facts as data** (A4, A5). `.mdmd/layer-3/stored-form.mdmd.md:9`: "The stored form keeps one scan in one file, in a compact binary **layout**, and says exactly the same facts in a **text form** of one fact a line." The text form is JSON lines (line 430), not Markdown. Left unsettled: authored words. Vision line 97: "deterministic regeneration with authored sections preserved"; `AGENTS.md:59`: "Write authored Purpose and Notes for a new maintainer"; `.mdmd/layer-3/stored-form.mdmd.md:13` puts "the words a person wrote about it" inside the scan. Where a person writes them once Markdown is "exported on demand" is not said.

2. **Offline, static, not a server, against a page served or hosted** (A6). The single self-saving file is "Chosen and not yet built" (philosophy line 40), perhaps begun 2026-11-25 (A4).

3. **Runs cold, against a World Map that needs an authored board.** Vision line 21: "It runs cold on a codebase nobody has annotated and produces something useful." Line 23: "A system is a folder. A distributed system is a canvas of folders. The map is the same at both scales." Philosophy line 49: "A useful map from a cold scan, with authoring an addition and never a precondition." Against `.mdmd/layer-1/guides/cli-reference.mdmd.md:198`: "a folder whose configuration names none gets an Explorer without a World Map", and `.mdmd/layer-3/boards.mdmd.md:18`: "A person writes the strict sections". The system scale exists only by authoring.

4. **A canvas of snapshots from many machines, against one workspace.** Vision line 80: "A canvas can be composed of live folders on one machine and exported snapshots from many others". `.mdmd/layer-3/boards.mdmd.md:64`: "a thing's docs come from a scan at or below the workspace root, read with the one configuration given". With A10.

5. **One engine, two hosts, each getting everything, against what a page cannot have.** Philosophy line 46: "Each gets everything, in the form that suits it." Vision line 17: "and so would any later host be."
   - `.mdmd/layer-3/engine-and-hosts.mdmd.md:144`, in the page: ``Lost: `.git/info/exclude`, the global excludes file, and git's rule that a tracked file under an ignored folder is kept.``
   - Line 124: "a file git tracks beneath a rule that would leave it out (11 in this repository, 26 in DNN), which the Node host can still ask git about and a page cannot".
   - Line 191: the core is ``failing clearly on `--changed` when absent``; line 150, the page warns: "Whether this folder lies inside another scan cannot be seen from a page."
   - So one folder can scan differently by host, against philosophy line 97 ("The same bytes for the same input") and the guide's parity line (`AGENTS.md:58`). Line 148 bounds it: "for TFS folders the two hosts already lose nothing to each other."

6. **A non-software person, against a command line and a served folder.** `AGENTS.md:15` (as in A11) and vision line 19 ("someone from the business who needs to understand what the software does"), against `.mdmd/layer-1/guides/cli-reference.mdmd.md:10`:
   ```
   All commands are invoked via `npm run <script> [-- <options>]`, from the root of this checkout
   ```
   and the `npx http-server` of line 196. Vision line 11 names "a packaged command line"; none is described. A receiver (vision line 30) is today handed a folder to serve.

7. **A language we did not plan for, against a doc that says only that the file is there.** `AGENTS.md:18`: "A weak machine, an unannotated codebase, a language we did not plan for; […] each gets everything, in its own form." `.mdmd/layer-1/guides/cli-reference.mdmd.md:65`:
   ```
   `Not read, so their docs hold no symbols or links: 87 .vb, 5 .sln`: each such file still gets a doc, saying only that it is there, so the map does not show what those files use or offer.
   ```
   Honesty kept; "everything" not.

8. **A weak machine, against what is unmeasured at the owner's scale.** Philosophy line 48, the owner: "We want this to be able to run on absolute garbage". `.mdmd/layer-3/engine-and-hosts.mdmd.md:221`: "Not measured: tens of thousands of code files, on the owner's own VM (8 GB, a handful of GB free), in Edge. […] Which of the two wins there is not known." Line 228: "How long a hundred thousand entries take is not measured." Vision line 127: "without a graphics card a map of the estate sample's size holds up and this repository's does not".

9. **Suggestions never facts and nothing guessed, against links matched across scans and drawn as wires.** Philosophy line 28: "A suggestion is never a fact until a person accepts it." Line 30, the owner: "I'm not gonna even try and guarantee these things get linked together because we're going to get a hailstorm of false positive links to allow that kind of flexibility". Vision line 84: "ambiguous names that could refer to several declarations are reported rather than guessed." Against `.mdmd/layer-3/boards.mdmd.md:56`: "What a scan left unlinked because the other side was out of its sight is then matched across scans by what the docs carry: a route call to a route door by the openings module's own matching, an address to an address door exactly, a database object to its declaration by schema and name". Vision line 73, tier 2: "matched to the systems that declare they answer to them". Doubt: the matching may be exact enough to count as observed; whether a cross-scan match is shown as fact or suggestion is not said (vision line 76: each edge "carries its evidence (where it was found) and its tier").

10. **"Never run" against oracles that run.** Philosophy line 37, "never builds or runs it", against `.mdmd/layer-2/internal-tooling.mdmd.md:112` (``Runs each `.sql` file of the folder alone in an empty SQLite database in memory``, over fixtures). Doubt: fixtures are not a user's code; the unsaid consequence is that on a user's code no oracle can run.

## D. What the product has firmly chosen not to be, and the open edges

**Never, not, no** (product claims; agents' working rules left out):
- Vision: line 88 "Not an LLM tool. It calls no model and makes no network requests."; 89 "Not a server."; 90 "Not editor-bound. […] nothing works only there."; 91 "Not a specification. The map records interface and wiring, not behavior."; 46 "Scale is a design law, not a zoom slider"; 48 "the view does not morph under you" and "A change of perspective is not a change of scale"; 50 "not by the renderer"; 58 "nothing inside a piece shows from outside" and "there is no left-to-right law between systems"; 62 "Text never resizes." and "Explanations live behind a help control, never on the screen."; 84 "reported rather than guessed"; 121 "never by hover" and "never on zoom and never on what is read"; 125 "a machine's failure is never recorded as a fact about a file".
- Philosophy: 22 "Names that are never shrunk to make room." and "The irrelevant faded, never the relevant boosted."; 28 "Nothing is drawn that the code does not make." and "A suggestion is never a fact until a person accepts it."; 31 "nothing grades itself" and "shown as a ghost, not guessed at"; 37 "never builds or runs it, sends nothing anywhere" and "nothing is applied or overridden in silence"; 40 "A page that cannot use the network, held by a test. No protocol door for agents. Nothing built or run of the code it maps." and "no installed app tied to a site"; 41 "No account, no sync, no silent update, no telemetry to learn from."; 49 "never a precondition"; 50 "Nothing that needs a graphics card, an install or a fast disk can be the only way."; 58 "with no side channel"; 64 "No minimum version stands in for the thing, no workaround stands where a mend belongs, and nothing is swept aside."; 67 "A trial is named a trial and is never the product by default." and "No date buys a shortcut, the first showing included."; 75 "never a set of gates".
- Guide: `AGENTS.md:16` "a suggestion is never a fact; nothing grades itself"; `:17` "your code read as text and never run, nothing sent anywhere"; `:58` "never add a private side channel"; `:61` ``product code never hardcodes this repository's `.mdmd` root, `layer-4` or `.mdmd.md` suffix``; `:67` "Never shrink text to make room." and "No emoji in the UI."; `:69` "The page reads only its own site."

**Said to be unknown, open or undecided:** vision line 3 ("Nothing below is set in stone: the picture is on trial"), 5 ("with no replacement chosen"), 7 (the owner, 2026-10-03: "Much design work remains on this front, and many questions remain unanswered"), 11 ("Being explored, not built"), 52 ("no automatic perspective switch or autoplay is selected"), 105 (what is scanned by default "next to design"), 113 ("whether it should tick on wall time is the owner's to decide"), 121 ("None of this has the owner's acceptance yet"), 127 ("a form on trial"), 133 ("Broader open design questions remain"), 135 ("The broader transition between the Local Map and the World Map is unsolved."); philosophy lines 3 ("Its wording is on trial"), 75, 86, 157 ("each is the owner's to reaffirm or leave"); stored form line 3 ("doors that close at a first release, and the owner's to settle"), 109 ("unmeasured"), section 12 (592 to 597); engine-and-hosts lines 194 to 199 and 219 to 232 (line 226: "Whether the owner's work machine sets any of them is not known, and only trying there can tell."); boards lines 62 to 70 (line 67, a board on a board, "which the owner called a stretch goal"; line 68, "Whether a person is ever a thing.").

An open edge since closed by agents: vision line 105 leaves what is scanned by default to design and the owner; `.mdmd/layer-3/engine-and-hosts.mdmd.md:120` has since set a default ("goes by what a folder holds, never by its name"), a builder's and the root's correction, not marked as the owner's decision.

## E. Whose words

**The philosophy's quotations** (`.mdmd/layer-1/design-philosophy.mdmd.md`): the purpose, line 11, three quotations dated 2026-10-08 and 2026-09-26; each value's "In the owner's words" (lines 21, 30, 39, 48, 57, 66) gives four, four, seven, five, four and five quotations, all undated but one of 2026-11-22 ("It is true up and down the agent stack and true up and down what we ultimately present to users."). The first of "As simple as possible", “A thing should be as simple as possible, *and no simpler*.”, is a well-known saying filed as the owner's words. The method, line 73: 2026-11-20 and 2026-11-15. Its status, line 3: "just great" and "I really just have no notes ... Something will show itself later, and we'll deal with it when it happens" (2026-11-22); line 147: "Sure! Metadata's fine :)".

**Claims about what the owner wants without quotation, in these documents:**
- Philosophy line 83: "The owner refused it; the single file stays the aim." The "What it has decided" lists (lines 22, 31, 40, 49, 58, 67) give no source per item; some rest on agents' rulings (for instance line 58, "One list that decides what a scan leaves out").
- Vision line 32 ("The tool leads with the first two") cites no one; line 44 "Two things were settled taste before any of it"; line 48 "(the owner, 2026-10-02)" with no words; line 52 "The owner imagines learning in the 2D Local Map by zooming out, and in the 3D Local Map by zooming in."; line 113 "The owner's rule from that day stands over the Explorer: text we author on screen is the last resort"; line 119 "at the owner's word that the tool should require less authorial intent of its user" (the words are in philosophy line 48); line 125 "The owner gave leave" (the words are in engine-and-hosts line 25); line 135 "the delivery shape the owner chose on 2026-10-10".
- Internal tooling line 44: "not whether the picture is right; the owner said as much on 2026-09-28." Boards line 14: "the same evening the owner set its shape".

**Agents' rulings standing as the design** (labelled so in their documents): `.mdmd/layer-3/engine-and-hosts.mdmd.md:87` "(root's ruling, 2026-11-22)"; `:118` "(root's ruling)", a left-out folder left out whole; `:183` "(root's ruling, 2026-11-22, after the owner: \"The list the user sees for ignore patterns is the source of truth for our software\")"; `:187` "*Root's ruling of the sixth milestone: what a scan leaves out is never read; a dependency on a left-out path is named, never read.*"; `:199` "*Decided by root on 2026-11-22:*"; vision line 117 "with the agent-selected 0.2 separation default"; engine-and-hosts line 5 "Drafted by the builder of that check […] then read and corrected by the root the same day".

**The owner's words in the architecture documents** (pointers only): `.mdmd/layer-3/engine-and-hosts.mdmd.md:13` to `:25`, `:81`, `:152`; `.mdmd/layer-3/stored-form.mdmd.md:11`; `.mdmd/layer-3/boards.mdmd.md:68`.

## F. Anything else that does not cohere

1. **A person on the board, both in and out.** `.mdmd/layer-3/boards.mdmd.md:19`: "A thing is anything on the board: a system with a folder of docs, a database, a person, a region that holds other things, or something imagined and not yet built." Line 68, the owner (2026-10-10): "A colleague is not a pseudo-directory to one day be populated with interconnected files." with "The `person` kind and the `figure` shape stay in the grammar until a scenario needs them or retires them."

2. **Parity runs one way in the philosophy and both ways in the guide, and neither holds today.** Philosophy line 49: "every page feature with its twin on the command line". `AGENTS.md:58`: "Whatever a person can learn or do in the UI is also available through commands or exported data". The CLI has what the page lacks (`.mdmd/layer-1/guides/cli-reference.mdmd.md:174`, the documentation relation: "The Explorer does not draw it yet."); the page has what the CLI lacks (`.mdmd/layer-3/boards.mdmd.md:66`: "a moved thing is kept in the browser's storage, and \"save board\" hands back the text with its Layout rewritten"; no command moves a thing).

3. **Where our words wait.** Vision line 62: "behind a help control". Philosophy line 22: "behind a hover". `AGENTS.md:67`: "optional help behind contextual disclosure". Three doors for related words.

4. **Lint guesses a cause.** `.mdmd/layer-1/guides/cli-reference.mdmd.md:105` warns of "Files with no dependencies and no dependents, which usually means no adapter understood them", while vision line 111 says "a file no reader handles says so in its doc and is not called unreachable". Doubt: a warning, not a fact drawn.

## Not covered

- The documents these lean on: `AI-Agent-Workspace/Memory/` (direction, owner, ideas, narrative), the decisions log, the World Map's plan, the Explorer design, the design system, this repository's board and the work items. A4, A7, A10 and A15 might be settled there.
- Code, beyond one search of `scripts/live-docs/generate.ts`: whether the default leave-out rule (A7), the `file://` scanning page (A4) or a 2D map where WebGL is refused (philosophy line 49, "A map in 2D where the browser refuses 3D.", against vision line 127, "which is being mended") are wired was not checked.
- The chat archive: every owner quotation is as the documents give it.
