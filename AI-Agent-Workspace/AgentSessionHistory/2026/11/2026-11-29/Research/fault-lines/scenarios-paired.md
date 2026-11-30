# The owner's wishes of October 2025 to 9 October 2026, paired against each other

A reader's report of 2026-11-29, historical, made for the fault-lines map. It works from one document, the mining of the owner's wishes made on 2026-10-09, and checks fifteen of its quotes at the transcript.

**How locations are written.** `mined:NNN` is line NNN of `AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-09/Research/owner-scenarios-mined.md`. Every other path is relative to `AI-Agent-Workspace/AgentSessionHistory/` and is given in the archive's present layout (`<year>/<month>/<day>/<file>`), converted from the document's old `ChatHistory/` paths; the line is the document's, unless marked "checked at source", in which case I opened the transcript and the line is where the words begin there. All quoted words are the owner's unless labelled otherwise. "As the document gives it" means I did not open the transcript.

## Coverage

| Source | Read |
| --- | --- |
| `mined:1-563` (the whole document) | read whole, lines 1 to 563, in four ranges |
| `2025/11/2025-11-15/2025-11-15.md` | read in part: 366-381; searched (`grep -n -F`) for two quotes (376, 2592) |
| 24 more transcripts, each in its date's day folder: `2025-10-16.md`, `2025-10-26.md`, `2025-10-27.md`, `2025-10-29.md`, `2025-11-04.md`, `2025-11-08.md`, `2025-11-10.md`, `2025-11-11.md`, `2025-11-24.md`, `2025-12-06.1.md`, `2025-12-06.2.md`, `2025-12-12.1.md`, `2025-12-14.1.md`, `2025-12-16.1.md`, `2025-12-17.1.md`, `2026-01-07.1.md`, `2026-01-09.1.md`, `2026-02-24.1.md`, `2026-09-26.1.md`, `2026-09-27.1.md`, `2026-09-29.2.md`, `2026-09-30.2.record.md`, `2026-10-01.1.record.md`, `2026-10-03.2.record.md`, `2026-10-08.1.record.md` | searched only: one `grep -n -F` per quoted phrase, reading the whole matched line (each matched line is one owner paragraph) |
| everything else the document cites | not opened |

---

## A. Wishes that cannot both be had in full

**A1. A model drafts the authored words, against determinism (the same day).** 2025-11-15. Checked at source.
- "I have no qualms about us using our ollama instance to do so or whatever LLM provider the user has in place. if any, to generate these initial 'authored' portions" — `mined:198`; `2025/11/2025-11-15/2025-11-15.md:2592`.
- "**Vastly less** LLM usage -- **vastly more** determinism" — `mined:200`; `2025/11/2025-11-15/2025-11-15.md:376` (a bullet in the owner's list of advantages "over **all three** solutions we have found", line 372).
- Why: each section a model drafts is a part of the docs that is not determined by the code, so the more model help, the less of the docs is deterministic. What happened next: see B1.

**A2. Fold away the irrelevant, against hide no ugly truth.** Checked at source (three of the four).
- 2025-12-17: "What if, in the case of symbol pinning [...], we collapse or hide all Public Symbols, perhaps even in the "Selected Artifact", which are not salient to the set of connections related to the Pinned symbols? (exception: barrel files, ruby files, assets)" — `mined:342`; `2025/12/2025-12-17/2025-12-17.1.md:812`. Also `mined:274` and `mined:302` (collapsed paths in shared links; trimmed inspect JSON).
- 2025-12-06: "the overall goal of the Explorer is to view our codebase as it is. Take great care that your fix does not obscure an underlying ugly truth that the software architect or PM or regulatory/business requirements user might need to know about as they traverse the Live Documentation Explorer." — `mined:276`; `2025/12/2025-12-06/2025-12-06.1.md:1928`.
- 2026-02-23: "so that there is no content of Live Documentation files which is truly "invisible" to the Explorer view" — `mined:456`; `2026/02/2026-02-23/2026-02-23.1.md:369` (as the document gives it).
- 2026-10-01: "if a system is doing something ugly, it's not the responsibility of the Explorer to hide that ugliness." — `mined:526`; `2026/10/2026-10-01/2026-10-01.1.record.md:495`. The preceding turn: "I'm open to ways to reduce that mess which don't lie to the user" (`mined:526`, record line 412, as the document gives it).
- Why: what is collapsed or trimmed by default is out of sight until asked for, and the ugly part of a system is often exactly the irrelevant-looking connection the fold removes.

**A3. Trim before sharing, against never hide.** As the document gives it (sharing is mined elsewhere; included because the pairing is with honesty, not with links).
- 2026-09-27: "information inferred about systems from live connections to those directories/files may want to be _trimmed or reduced for security purposes before sharing_ (disconnecting from the file sources which the system innards come from)" — `mined:523`; `2026/09/2026-09-27/2026-09-27.1.md:1539`.
- Why (against A2's 2025-12-06 and 2026-10-01 statements): a shared picture with the sensitive parts removed shows a system cleaner than it is. The owner's own scoping at 2026-10-01 (checked at source, same line 495): "When Live Documentation is showing the user the results which derive from _scans_ (not user-authored designs out in the world map or whatnot), it should strive to be an accurate picture." The honesty rule is there scoped to scans; whether a trimmed scan is still a scan is not answered in the document.

**A4. A fixed map, against any screen size.** Checked at source.
- 2025-11-24: "the layout does not need to be responsive. The map of the software is the map of the software. It should be accessible to explore, but it should go out of its way to avoid responding to window resizing events to ensure that drawing connections between nodes is more stable." — `mined:243`; `2025/11/2025-11-24/2025-11-24.md:2185`.
- 2026-09-29: "We want a nicely-accessible works-at-basically-any-screen-size highly-portable client-first secure experience for exploring complex systems and sharing that exploration with others easily." — `mined:550`; `2026/09/2026-09-29/2026-09-29.2.md:1438`.
- Why: a picture that never changes with the window cannot also be laid out for a phone's width; one must re-flow and the other forbids it. (Mobile recurs, D9.)

**A5. Hover to scrub, against every interaction on a phone.** As the document gives it.
- 2026-03-23 (on hover-dimming): "it has no mobile equivalent interaction but is very useful to scrub through what connects to what at a glance" — `mined:458`; `2026/03/2026-03-23/2026-03-23.1.md:2478`.
- 2026-03-30: "being able to be interacted with in all its expected ways on both desktop and mobile" — `mined:458`; `2026/03/2026-03-30/2026-03-30.1.md:843`.
- Why: touch has no hover, so a glance-by-hover reading either gets a different gesture on phones or is absent there.

**A6. Understanding, not an authoring surface, against a map one authors.** Checked at source (both).
- 2025-12-12: "all the features I ponder without mentioning here in these chats relate to better _understanding_ of the code, rather than a different code authoring surface. I think that the surfaces in place for altering text files inside IDEs are unbeatable -- phenomenal." — `mined:346`; `2025/12/2025-12-12/2025-12-12.1.md:243`.
- 2026-09-30: "it is entirely possible that the true correct answer to the conundrum of unification is "don't". One view (World Map) is tailored for *authoring* and one view (Local Map/Membrane Map/Force Graph) are tailored toward *interpreting*." — `mined:504`; `2026/09/2026-09-30/2026-09-30.2.record.md:1649`.
- With: "Even better if a colleague can take my version, mess with it, and send it back to me with their own ideas." (2026-09-30, `mined:486`, record line 1338, as given).
- Why: the 2025-12-12 statement is about code authoring; the 2026 World Map authors designs of systems, not code, so the pull is between a product that only reads and one that holds what people make; the earlier docs-to-code wishes are in B5.

**A7. The Live Docs as the one source, against facts made true by fiat.** Checked at source (both).
- 2025-12-06 (`mined:304`; `2025/12/2025-12-06/2025-12-06.2.md:2324`):
  ```text
  Knowing that the Live Docs Explorer aims to have (within reason) no more and no less information than the Live Documentation files themselves (and the `live-docs:inspect` command)
  ```
- 2026-09-27: "Hmmm I'm not gonna lie, I still feel undecided here. I really want to maximize portability. I want to have folks able to trade these around and make things true by fiat from time to time, especially if they're detached from the sources." — `mined:547`; `2026/09/2026-09-27/2026-09-27.1.md:1652` (the document's quote omits the first sentence).
- With: "Much -- much I suspect -- cannot be inferred even with multiple directories open in tandem. And if we're asking the user to input data, we've got design questions around saving and sharing." (2026-09-27, `mined:498`, `2026/09/2026-09-27/2026-09-27.1.md:1382`, as given); and the document's note at `mined:549` that on 2026-10-03 the owner raised "whether JSON becomes authoritative" (record line 360).
- Why: a fact asserted by a person, detached from any source file, lives somewhere other than a Live Doc derived from code, so either the format grows to carry declared facts or a second store of facts appears.

**A8. Everything an agent can do by command, against no doors for agents.** Checked at source (both).
- 2025-11-08: "there must be functional feature parity between what the VS Code extension consumers get to do with clicks and what Github Copilot could do with commands. (within reason -- there will be edge cases where we won't want that, but that is a general requirement)" — `mined:190`; `2025/11/2025-11-08/2025-11-08.md:821`.
- 2026-10-03: "just have a JSON export button in the UI. [...] It's just making these things readily available to the humans with great ease rather than leaving security doors open for agents to come take peeks. A trade for simplicity/portability/security. Let me know if you disagree." — `mined:517`; `2026/10/2026-10-03/2026-10-03.2.record.md:261`.
- Why: parity means an agent can reach every view by its own means; the 2026 rule routes the agent through what a person exports, so whatever the person did not export the agent cannot reach. The owner names it "A trade".

**A9. Compiler truth, against never running a compiler on someone's code.** Checked at source (both).
- 2025-11-04: "How do you ensure that the user's workspace-generated AST by their own working compiler is respected, and our tooling isn't reinventing that wheel? That wheel ostensibly needs only be invented for proving our own workspace here" — `mined:165`; `2025/11/2025-11-04/2025-11-04.md:2970`.
- 2025-12-16: "I think that using compilers within our _own_ workspace is reasonable and appropriate, but turning a compiler loose on someone else's codebase without their knowledge could be a disaster. I think that improving and tuning a set of heuristics may be a reasonable path" — `mined:311`; `2025/12/2025-12-16/2025-12-16.1.md:1086`.
- Also 2026-01-13, SCIP/LSIF made in CI: "You claim that this can happen at CI, and that sounds A-okay, but _how_?" (`mined:428`, `2026/01/2026-01-13/2026-01-13.1.md:675`, as given).
- Why: the user's own compiler output is the most accurate source but needs the compiler run over their code; refusing to run it leaves heuristics, which the owner accepts as "generally acceptable" precision, not exact truth.

**A10. No contract demanded of the user, against every public symbol documented.** Checked at source (both).
- 2025-10-16: "having forced frontmatter or forced command line calls sounds absolutely terrible. The graph should be something that can easily be rebuilt fresh if deleted, just like a VS Code workspace index." — `mined:87`; `2025/10/2025-10-16/2025-10-16.md:1005`. And 2025-10-29: "require **no workspace/documentation contract changes** at all" (`mined:88`, `2025/10/2025-10-29/2025-10-29.md:5550`, as given).
- 2025-10-26: "The next big milestione I want us moving towards is this: "For every public symbol in our codebase, there must be at least one mention of it in an MDMD doc"." — `mined:119`; `2025/10/2025-10-26/2025-10-26.md:3668`.
- Why: a rule that every symbol be mentioned in a doc is a contract a user's workspace must keep. The owner's own middle ground, same day as the no-contract statement: "I think that the middle ground should be tiered adoption by users." (`mined:123`, `2025/10/2025-10-29/2025-10-29.md:5550`, as given). The 2025-10-26 wish is about "our codebase"; the pull is between the product's rule for itself and for users.

**A11. Nothing on the web, against hosted services.** Checked at source (three).
- 2025-10-29: "We open ourselves up to the world wide web by default and we open ourselves up to trouble trouble trouble. I hesitate." — `mined:85`; `2025/10/2025-10-29/2025-10-29.md:4802`.
- 2025-11-15: "**We should plan for a future where we host a public-facing websitre on Cloudflare which can run our software against open source repos provided by the user, and we output the Live Documentation and even the sqlite DB which generated it, all at no cost to the user**" — `mined:230`; `2025/11/2025-11-15/2025-11-15.md:379`.
- 2026-09-27, one message holding both: "If we, one day, had a website with precomputed indexes for popular open source software [...] Internet calls are things I really do want to do without if I can." — `mined:539`; `2026/09/2026-09-27/2026-09-27.1.md:1455`.
- Also `mined:277`, `mined:279` (Teams card, Hosted Showcase) against `mined:308` (tests that it never reaches the internet), all December 2025.
- Why: a hosted runner or a shared index of other people's software has to be reached over the network, and a tool proven never to reach the internet cannot reach it. The owner's 2025-11-15 framing keeps the hosted site as marketing only (`mined:231`).

**A12. A userbase that writes nothing, against authored words that force a defence of the code.** Checked at source (both).
- 2026-02-24: "We use the crap out of our linter, so all of our live docs should have authored content. But we may not be the typical case. [...] If they are, it makes sense to prepare for a userbase which does not fill in any authored content at all." — `mined:403`; `2026/02/2026-02-24/2026-02-24.1.md:1844`.
- 2026-10-08: "it forces you to go find the originating _chat_ [...] And very often when I find myself asked to document a software system at my day job, I find much I cannot defend, and it's at that point that I make _changes for the better_." — `mined:477`; `2026/10/2026-10-08/2026-10-08.1.record.md:304` (the document says 305; the words begin at 304). Also 2025-11-16: "Difficulty justifying the existence of files may be signal that the files are technical debt" (`mined:248`, as given).
- Why: if the value of authored words is the defence they force, a user who writes none gets none of it; if the product is built for that user, the forcing is lost. Doubt: the 2026-10-08 words address the agent writing this repository's docs, not users.

**A13. Generated docs in the repository, against no churn for colleagues.** As the document gives it.
- "needless git diffs and future merge problems for people who use our software in repos with more than one contributor" — 2025-11-15, `mined:166`; `2025/11/2025-11-15/2025-11-15.md:2592` (seen at source in A1's line). 2026-10-03: "**HOLY CRAP I'VE GOT 3K+ UNCOMMITTED FILES!** How do we stop _that_, I wonder?" (`mined:488`, `2026/10/2026-10-03/2026-10-03.2.record.md:409`).
- Why (against the premise of a markdown mirror beside the code, and the git-derived fields of `mined:180`, `mined:183`): a mirror of one doc per source file, committed, adds files and diffs in proportion to the code; anything machine-dependent in it differs between contributors. The owner's own exit at `mined:440` (2026-02-24): "markdown in a temp directory rather than their repo" (document's words, not the owner's).

**A14. What a newcomer lands on (one session gives two answers).** Checked at source (both).
- 2025-12-16: "if the Explorer loaded up and defaulted to the Local Map of the Entry Point of your program [...] I would feel tremendous grounding and benefit." — `mined:267`; `2025/12/2025-12-16/2025-12-16.1.md:1339`.
- 2025-12-16, later: "perhaps... perhaps we make Knowledge Sources our default view for folks who have no localStorage history and no URL hints to navigate them away?" — `mined:341`; `2025/12/2025-12-16/2025-12-16.1.md:2296`.
- 2026-10-03: "you should be able to get an HTML file with no project documented in it whatsoever, which opens right up to the world map with one node" (`mined:549`, record line 358, as given).
- Why: one first screen. The two December answers may split by audience (the owner, versus "folks who are just starting out", line 2296), which the owner did not state.

**A15. Live updating, against a page with no server.** As the document gives it.
- 2026-09-27: "each box you point to a directory (if you want it generating/updating live; we'll need to think about how we want to deal with preservation of detached sources for sharing)" — `mined:494`; `2026/09/2026-09-27/2026-09-27.1.md:1165`. 2026-09-26: "watch as the AI agent makes changes using Live Documentation" (`mined:519`).
- 2025-12-07: "I want the Live Documentation Explorer to be capable of working as a static site off of pure JSON data -- no node server required." — `mined:328`; `2025/12/2025-12-07/2025-12-07.1.md:304`.
- Why: a static file cannot see a directory change without something running beside it. The owner's middle path (2026-02-24): "Why can the static site not just regenerate (i.e. via some command, UI button, save callback, or other signal from VS Code)?" (`mined:441`).

**A16. One visual platform, against at least two ways to do anything.** As the document gives it; doubt: different axes. 2025-11-20: "We should have a single visualization platform and dashboard" (`mined:246`); 2026-09-27: "expect there to almost always be _at least two_ ways to do anything in the program" (`mined:559`, `2026/09/2026-09-27/2026-09-27.1.md:2357`). Why: two ways of doing each thing doubles what is built, tested and explained; the judge may set it beside the present guide's "one way of doing each thing" (not in this document).

---

## B. Wishes that reverse or supersede an earlier wish

**B1. The model as extractor, then determinism, then no model at all.**
- 2025-10-24: "We need a good set of prompts and an LLM who can extract symbols, files, and their relationships, into a structured format." — `mined:73`; `2025/10/2025-10-24/2025-10-24.md:1780` (as given).
- 2025-11-15: "**Vastly less** LLM usage -- **vastly more** determinism" — checked, A1.
- 2025-11-17: "the LLM portion should always remain optional for the user (but recommended" — `mined:197`. Against it, 2025-12-14: "the software should be secure enough to be capable of being used in one of the single most heavily-regulated and heavily-audited environments that you can imagine" (`mined:268`).
- 2025-12-14: "It is entirely reaonable for us, as a matter of security, to default to "no LLM provider at all"" — `mined:310`.
- 2026-02-17: "the possibility that our software _could_ potentially unburden itself from AI would be an enormous responsibility taken out of our software, and an enormous amount of extra trust/safety afforded to our software." — `mined:405`; 2026-02-20: "we can recreate virtually all of the AI-enabled functionality with a vastly reduced secureity burden on our own software." (`2026/02/2026-02-20/2026-02-20.1.md:469`). The document notes the January ollama plans "Withdrawn by the February de-scoping" (`mined:407`).

**B2. LLMs the primary consumer, then a tool for humans.** Checked at source (both ends).
- 2025-10-29: "The primary consumer of the outputs of our tooling are LLMs! I think that we need to put some very pioneering focus into returning our results in mutually-human-and-LLM-readable formats" — `mined:70`; `2025/10/2025-10-29/2025-10-29.md:4858`. 2025-11-17: "You are the primary consumer of this tool." (`mined:191`, as given).
- 2026-09-26: "I'm not sure. You're right that AI agents have become significantly better about the knock-on-effect exploration on their own, so this tool is truthfully not terribly useful for them. By now it feels to me more like tooling to actually, as a human, understand one's own programs." — `mined:515`; `2026/09/2026-09-26/2026-09-26.1.md:177`.
- Softened 2026-09-27 (`mined:515`), then 2026-10-03: "this frontier just have no need for it whatsoever when they have access to the repo" (record line 310, as given); and the same day an agent sent a hyperlink "actually could be valuable!" (`mined:516`). The owner's opening "I'm not sure" (omitted by the document) marks the 2026-09-26 turn as tentative.

**B3. A VS Code extension, then VS Code as ephemeral.** Checked at source (both).
- 2025-10-27: "the external _product-like thing_ we want to create and share with the world in the form of a VS Code extension." — `mined:28`; `2025/10/2025-10-27/2025-10-27.md:6051`. With 2025-10-16, "ride on their APIs/implementations" (`2025/10/2025-10-16/2025-10-16.md:1005`, seen at source).
- 2025-12-14: "I feel the opposite: Live Documentation is a piece of portable software which can interpret the relationships between files in any arbitrary folder of files (at its most perfect/ultimately envisioned). It is VSCode functionality which is, in my mind, ephemeral. [...] I'm very open to changing my mind." — `mined:329`; `2025/12/2025-12-14/2025-12-14.1.md:1048`.
- Then the run of delivery shapes: npm package with a thin extension (2025-12-11, `mined:330`); an Explorer that "can (must?) be run independently as a static site" (2026-02-24, `mined:437`); one HTML file (2026-09-27, `mined:546`); and 2026-10-08, the document's note that the owner was "admitting the delivery shape is undecided" (`mined:545`).

**B4. Git history retired, then reopened the next day.** Checked at source (both).
- 2025-11-10: "I think we need to retire any idea we may have of "churn metrics" for the "Base Layer" of Live Documentation [...] "hey, we don't want to traverse local git history for now. Let's avoid trying to calculate these churn metrics"" — `mined:180`; `2025/11/2025-11-10/2025-11-10.md:2190`.
- 2025-11-11: "we may even find ourselves coming right back to the idea of leveraging local git history as a means of enhancing cluster generation. If System level "docs" are actually just ephemeral constructs that can be spun up at will, there is very little problem if you're using some of your own local, biased git history" — `mined:182`; `2025/11/2025-11-11/2025-11-11.md:1534`.
- Later: "I hope one day I am able to run our software against different git states" (2026-09-27, `mined:508`); reading a scanned directory's `.git/` folder "to show the _trajectory_ of a system over time" (2026-10-08, `mined:509`).

**B5. Docs drive code, then a wishlist, then no editing.**
- 2025-11-12: "At beefiest, perhaps, (but not now), we could have that link run the other way too." (`mined:175`); 2025-11-13: "the user can click a button and have Github Copilot implement it in full." (`mined:170`); 2025-11-15: "drive the process in reverse: write/modify docs to generate code." (`mined:172`, checked at source, line 377); 2025-11-21: "we need to expect that users will be interacting with it textually." (`mined:174`).
- 2025-12-12: "I think that we should put the "docs --> code" portion of docstring bridging on the backburner, pushing it further back into the roadmap as a "wishlist item"" — `mined:290`.
- 2026-02-20: "I would like to, at least for now, de-scope anything which would have the user editing code files from within the Live Documentation Explorer. It seems like unnecessary complexity." — `mined:415`.
- Then the 2026-09-30 authoring World Map (A6).

**B6. The doc layers: the outermost layer as a press release, then only the base layer permanent.**
- 2025-11-10: "the outermost/uppermost layer of documentation should be so similar to polished release notes that it could be feasibly copy-pasted _as_ release notes and press releases." — `mined:153`.
- 2025-11-11: "one could reasonably assert that the Base Layer (Implementation Layer, Layer0, or "MDMD Layer 4") of Live Documentation is the _only_ set of permanent documentation that our extension should be producing" — `2025/11/2025-11-11/2025-11-11.md:1534` (checked at source; the document does not quote this sentence).
- 2026-01-06: Layer 1 only "perhaps even, one day", and the document notes "the owner doubts the tool should ever go above Layer 2" (`mined:388`).

**B7. The static site: wanted, doubted, deferred, wanted again.** As the document gives it (`mined:234`, `mined:278`): 2025-11-11 wanted; 2025-11-15 "I hesitate to put _anything_ up there!" (`2025/11/2025-11-15/2025-11-15.md:901`), then deferred to CI (line 1041); 2025-12-11 "I want to get to a point where we have the github pages static site containing the Live Documentation explorer" (`2025/12/2025-12-11/2025-12-11.2.md:376`).

**B8. One flattened markdown file: doubted, then required.** Checked at source (both).
- 2026-01-07: "Obviously it feels vastly safer to download a markdown file than a zip file. On the other hand, who is going to go through the manual effort of splitting these out? What is the utility to the end user of a 36.8k line markdown file, y'know?" — `mined:435`; `2026/01/2026-01-07/2026-01-07.1.md:3019`.
- 2026-01-09: "We need to be able to download, as a ZIP or as a big flattened MarkDown file:" — `mined:435`; `2026/01/2026-01-09/2026-01-09.1.md:98`.

**B9. The From/To pathfinder: wanted above docs-to-code, then perhaps retired.** As the document gives it.
- 2025-12-12 (`mined:337`; `2025/12/2025-12-12/2025-12-12.1.md:511`):
  ```text
  a feature that I want more than "docs --> code" docstring bridging: A **non-headless* version [...] of the `npm run live-docs:inspect` functionality
  ```
- 2026-02-24: "could be potentially talked into discarding that if we can still have easy ability to know what will be plausibly influenced by a change in one file" — `mined:450`.
- 2026-03-23: "I even imagine that we could do away with the "From/To" pathfinder mode controls" — `mined:455`.

**B10. Offer the swap, not perform it (a reversal inside one turn).** 2025-12-18: "I want to slightly renege on that opinion in favor of _offering the user an alternative_" — `mined:339`; `2025/12/2025-12-18/2025-12-18.3.md:165`.

**B11. Directory overview docs: proposed, softened, "waffled".** 2026-02-23 recursive Purpose/Notes for directories (`mined:379`); softened 2026-02-24 to a sibling file and then possibly none; 2026-03-17: "We've waffled on that." (`2026/03/2026-03-17/2026-03-17.1.md:1361`).

**B12. 3D outside, then "better in 2D".** 2026-09-27: "stick to 2D inside the black box of a software system, and 3D outside of one" (`mined:494`, `2026/09/2026-09-27/2026-09-27.1.md:1051`); later that session: "could just as easily have been 2D and maybe even would have been better in 2D." (`mined:494`, line not given).

**B13. Test evidence at a glance, then conceded.** 2025-11-24: "The visual should be a really intuitive way to determine which units do and do not have unit tests." (`mined:242`, `2025/11/2025-11-24/2025-11-24.md:934`); 2026-09-27: "I hope to one day regain that information, but I understand that we've already run into hard limits on what we can detect" (`mined:558`, `2026/09/2026-09-27/2026-09-27.1.md:434`).

**B14. Ripple analysis as the core, then downsized.** 2026-01-12: "This ripple analysis feature exists to tell you if you unintentionally broke something that is distant, unexpected, or otherwise nontrivial in a way that typed language analysis cannot detect." (`mined:451`, `2026/01/2026-01-12/2026-01-12.1.md:2769`, said three times that session). The document says "diagnostics were downsized by 2026-02-20" citing `2026/02/2026-02-20/2026-02-20.1.md:467` but quotes no owner words for it; whether it was the owner's decision is not shown.

---

## C. Wishes the owner marked as provisional

All as the document gives them unless noted; the provisional words are the owner's.

- The whole set: "some likely later invalidated" (2026-10-08, `mined:3`).
- Read-only extension, "posed as a fork, not decided" (document's words, 2025-10-29, `mined:86`); the naming fork "left open" (`mined:126`).
- Docs-to-code: "At beefiest, perhaps, (but not now)" (2025-11-12, `mined:175`); "wishlist item" (2025-12-12, `mined:290`).
- Churn "very very very optional in the overall vision" (2025-11-08, `mined:180`).
- Static site: "Any point in the static site anymore?" (2025-11-15, `mined:234`).
- Entry-point default: "Should we use a heuristic for this? I suppose I'm willing, but I also think it should be configurable perhaps?" (2025-12-16, `mined:267`).
- Multi-workspace: "pie-in-the-sky" (document's words, 2025-12-19, `mined:283`); non-code folders "very deep down the line" (2025-12-08, `mined:284`).
- Pins: "I genuinely do not know whether I want our software to allow _more than two pins_ or if we want to limit ourselves to two pins only." (2025-12-18, `mined:340`).
- Knowledge Sources default: "perhaps... perhaps" (2025-12-16, checked at source, A14).
- AI code only in the extension: "I could also see a case" (2026-01-07, `mined:412`); no code editing "at least for now" (2026-02-20, `mined:415`).
- The Explorer "can (must?) be run independently" (2026-02-24, `mined:437`); "I feel like a reasonable clean architecture may include" (`mined:438`).
- The director's whole-enterprise view: "Potentially not plausible" (2026-09-26, `mined:484`); the flyover "a wild stretch goal" (`mined:489`).
- A world map as a thing on a board: "probably a stretch goal on my part" (2026-09-27, `mined:497`); cross-system pathfinding a stretch goal (2026-10-02, `mined:499`); SBOM vulnerabilities: "Stretch goal. Would be awesome but not a hill I'll die on" (2026-09-27, `mined:532`); precomputed indexes "just an idea" (checked at source, A11).
- Facts by fiat: "I still feel undecided here." (2026-09-27, checked at source, A7; not in the document's quote).
- The single HTML file: "if it could _securely_ and _safely_ be a single HTML file capable of reproducing itself, that would be very very cool." (2026-09-27, `mined:546`); "still very tricky and we can't be 100% sure it is gonna work" (2026-10-03, `mined:548`).
- Authoring World Map / interpreting interior: "I don't know if that sticks for ever, but it's an observation I'm seeing." (2026-10-01, checked at source, `2026/10/2026-10-01/2026-10-01.1.record.md:495`).
- YAML workflows defining the estate: "That is unsolved in terms of how we want it to look." (2026-10-03, `mined:540`).
- Agents: "I'm not sure." (2026-09-26, checked at source, B2); the hyperlink to an agent "not ruling the use out" (document's words, `mined:516`).
- Who the stakeholders are: "I feel like we need to zoom out and better envision who the stakeholders are, what they want to do with this software" (2026-02-24, `mined:375`).

---

## D. Wishes that recur across months (three or more times)

**D1. "What will this change affect?"** 2025-10-19 "If I make this change, what will it affect?" (`mined:69`); 2025-10-20 (`mined:69`); 2025-10-29 (`mined:36`); 2025-11-11 (`mined:239`); 2025-12-08 (`mined:285`); 2026-01-12, three times (`mined:451`); 2026-02-24 (`mined:450`). It outlived the downsizing of diagnostics (B14).

**D2. Image and other assets on the map.** 2025-10-20 (`mined:116`), 2025-10-24 (`mined:43`), 2025-11-08 (`mined:221`), 2025-11-12 (`mined:240`), 2025-12-09 (`mined:344`), 2026-01-14 (`mined:430`), 2026-09-27 (`mined:557`).

**D3. Nothing leaves the machine, proven.** 2025-10-29 (`mined:85`, checked), 2025-11-08 (`mined:206`), 2025-11-15 (`mined:208`), 2025-12-14 and 2025-12-15, three times (`mined:308`), 2026-01-09 "Annoying but we really should adhere to these standards of not using internet at all." (`mined:413`), 2026-09-27 (checked, A11).

**D4. Portability.** 2025-10-16 (`mined:109`); 2025-12-14 (checked, B3); 2026-09-26 (`mined:545`); 2026-09-27 (checked, A7); 2026-10-08 "What has been constant are my hopes for maximum security, portability, shareability, etc. All of that stays." (`mined:545`).

**D5. Where a file came from and why, from chat and git.** 2025-10-24 (`mined:58`), 2025-10-26 (`mined:60`), 2025-10-27 (`mined:61`), 2025-12-06 (`mined:295`), 2026-01-13 (`mined:395`), 2026-09-26 and 2026-09-30 (`mined:511`), 2026-10-08 (A12).

**D6. Orphans and dead files.** 2025-10-24 (`mined:118`), 2025-10-26 (`mined:119`), 2025-11-08 (`mined:249`), 2025-11-16 (`mined:248`), 2026-09-26 and 2026-10-08 (`mined:534`).

**D7. A configuration value traced to its source.** 2025-10-21 (`mined:17`), 2025-11-06 (`mined:141`), 2025-11-17 (`mined:142`), 2025-11-20 (`mined:220`), 2025-12-16 (`mined:263`), 2026-09-27 the deployed config that differs from the file (`mined:498`).

**D8. Do not hide the ugly truth.** 2025-12-06, 2026-02-23, 2026-10-01 (A2); 2026-09-30 technical debt shown "at first glance from the very shape it produces" (`mined:533`).

**D9. Phones.** 2025-12-13 (`mined:332`), 2025-12-18 (`mined:332`), 2026-03-23 and 2026-03-30 (A5), 2026-09-29 (checked, A4), 2026-09-30 (`mined:550`). Each time it does not work yet; pairs with A4.

**D10. Several directories or systems on one map.** 2025-12-16 (`mined:286`), 2025-12-19 (`mined:283`), 2026-03-17 (`mined:380`), 2026-09-26 twice (`mined:493`), 2026-09-27 (`mined:494`), 2026-09-30 (`mined:476`, `mined:496`), 2026-10-07 "really valuable" (`mined:495`).

**D11. Agents read the same facts a person sees.** 2025-11-08 (checked, A8), 2025-11-11 (`mined:194`), 2025-12-07 (`mined:301`), 2025-12-19 (`mined:300`), 2026-03-23 (`mined:455`), 2026-10-08 (`mined:518`). Narrowed 2026-10-03 to what a person exports (A8).

**D12. Regeneration churn for teams.** 2025-11-08, 2025-11-09, 2025-11-15, "Said in three sessions" (`mined:166`); 2026-10-03 (`mined:488`). Pairs with A13.

**D13. Who it is for and what it is (a question, recurring).** 2025-10-29 "what is the _user surface_ for that?" (`mined:29`) and the naming fork (`mined:126`); 2025-11-04 "What if our main offering is really just "Slopcop" with an autodocumentation component for code?" (`mined:252`); 2025-12-12 understanding, not authoring (A6); 2026-02-20 "Who are the putative users? (Hint: headless consumers?)" (`mined:402`); 2026-02-24 "our core offering is a report generator" (`mined:375`); 2026-09-26 four kinds of consumer (`mined:483`). Each answer differs.

**D14. Watching a workspace change over time.** 2025-12-19 (`mined:294`), 2026-02-24 (`mined:396`), 2026-09-27 twice (`mined:508`), 2026-10-08 twice (`mined:509`, `mined:510`).

**D15. Understanding must not run away.** 2025-12-05 (`mined:343`); 2026-09-27 "The thing I don't want to have happen is for the understanding of the system to run away from me." (`mined:555`); 2026-09-30 (`mined:556`); 2026-10-08 (`mined:555`).

---

## E. The document's own commentary on tensions, reversals and retired ideas

The document's (or its subagents') words, not the owner's:
- Withdrawals and reversals it marks, each already placed in B or C above: `mined:122` ("same day, waffling"), `mined:180` and `mined:182` (churn retired, then "partly reopens"), `mined:234` (static site), `mined:290`, `mined:339`, `mined:379`, `mined:389` and `mined:407` (LLM features), `mined:435`, `mined:451`, `mined:487`, `mined:494`, `mined:515`, `mined:516`, `mined:545`, `mined:558` ("a capability conceded for now").
- `mined:11`: October 2025 scenarios "are therefore about ripple detection, docs-to-code linking and Copilot as the reader; several were later re-framed."
- `mined:39`: "In the same turn the owner immediately notes the tension: that only works if something, like markdown links, is enforced." (the glob-chained rule against markdown links being optional; A10).
- `mined:185`: "Generated system docs should change as a project matures, so authored sections on them will fight the generator." The second clause is the subagent's inference: authored words attached to generated documents that appear and vanish.
- `mined:268`: "The owner notes they had said this before and that chat archaeology rarely resurfaces it." (the record losing a want, so it returns as if new).
- `mined:360`: the WebForms want "Re-affirmed when a summary called the WebForms chain not actionable" (an agent's summary contradicted by the owner).
- `mined:548`: with copies of one file writing out copies, versioning becomes "a mess"; `mined:549`: "Open wrinkle raised next: where generated markdown goes when generating from the single file, and whether JSON becomes authoritative" (A7).

Two things the document does not name as tensions but sets side by side: the 2025-11-15 bullets at `mined:198` and `mined:200` (A1, one session), and the 2025-12-16 bullets at `mined:267` and `mined:341` (A14, one session).

## Corrections to the document found while checking

- `mined:477` gives the 2026-10-08 quote at record line 305; the words begin at line 304 of `2026/10/2026-10-08/2026-10-08.1.record.md`.
- `mined:547` and `mined:515` omit opening sentences that mark the owner's uncertainty: "Hmmm I'm not gonna lie, I still feel undecided here." (`2026/09/2026-09-27/2026-09-27.1.md:1652`) and "I'm not sure." (`2026/09/2026-09-26/2026-09-26.1.md:177`).
- `mined:526` omits the owner's scoping in the same sentence run: the honesty rule applies to "results which derive from _scans_ (not user-authored designs out in the world map or whatnot)" (`2026/10/2026-10-01/2026-10-01.1.record.md:495`).

## Not covered

- Only fifteen pairs were opened at source; every other quote is as the document gives it, and the Antigravity paths of November 2025 were not converted or opened.
- The document ends on 2026-10-09; nothing after it is here, so no pair is followed to its present state.
- The document mined wishes, not refusals or complaints; tensions that live in what the owner rejected (screens, builds) will be under-represented.
- Sharing by link was left to the sharing report except where it pairs with honesty or agents.
