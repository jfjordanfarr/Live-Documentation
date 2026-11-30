# Fault lines inside the decisions log (`.mdmd/layer-3/architectural-decisions.mdmd.md`), read against `AGENTS.md` and the design philosophy

A reader's report of 2026-11-29 (written in the small hours of 2026-11-30), historical, made for the fault-lines map. It reads one current document for where its own decisions pull against each other. It finds; it does not judge. Quotation marks hold the log's words exactly. Where the log quotes the owner, the speaker is "the owner, as the log gives it": I did not check those quotations at their sources.

**Citation shorthand, to keep within size:** a bare `:NNN` means `.mdmd/layer-3/architectural-decisions.mdmd.md:NNN`. Other files are cited in full.

## Coverage

| Source | Read |
| --- | --- |
| `AGENTS.md` | read whole (85 lines) |
| `.mdmd/layer-1/design-philosophy.mdmd.md` | read whole (160 lines) |
| `.mdmd/layer-3/architectural-decisions.mdmd.md` | read whole, lines 1 to 760, in thirteen ranges, after one `grep -n` of its headings to plan the ranges |
| Records, transcripts, probes and documents the log links to | not read; nothing below is quoted from them |

---

## A. Decisions later reversed, replaced or narrowed

### A1. What a click does: five settlements in seven weeks (strongest run)

1. 2026-09-29, World Map: "A click pins: the SVG captured the pointer on press, so the release named the surface and no click had ever pinned" (`:141`). Never marked superseded.
2. 2026-10-03: "the owner replaced the layered-pin rule with click-retains and close-prunes: a card click retains all interfaces, a symbol click toggles one effective row" (`:348`).
3. 2026-10-15: "In the Local Map a click pins what it names and nothing else" (`:314`). The owner: "Narrow on symbol click, add more symbols pinned on additional symbol clicks within the same node" (`:315`).
4. 2026-10-20: "clicking a Local Map entity opens evidence. A separate direct Pin retains its connections" (`:219`). Marked: "Click-to-pin was superseded on 2026-10-20 by “Inspection, Pins and the Map Subject Are Separate” above" (`:312`). The only reason given is a paraphrase: "the owner wanted to read one thing without moving the place they were exploring, while preserving fast “monkey bars” navigation by one-click pins" (`:220`).
5. 2026-11-05: a tap on a name opens its description. Superseded: "names as the route to the evidence reader (2026-10-20, inspect-first, whose separate Pin and More remain)" (`:582`). And "In 3D nothing changes: a tap pins or releases, hover names." (`:579`).

So today a click on a name opens text in 2D, pins in 3D, and pins on the World Map, where step 1 was never revisited. See B10.

### A2. Hover: "peeks", then opens text, then draws no text

- The 11-05 rationale recalls "the owner's "a click pins, a hover peeks" of 2026-09-28 and their refusal of a hover that re-renders (2026-03-30, recalled on 2026-10-03)" (`:580`; I removed the link and kept its text).
- In between, November 3 to 5 opened descriptions on hover, "with a return point, one anchor per visit and a pause of the layout search added day by day to tame the motion" (`:578`).
- The owner: "text expansion does not occur on hover but instead on tap/click. The emergent behavior we have in the 2D local map right now is just too difficult and finicky to actually work as a human end user with a computer mouse" (`:578`). Decision: "Hover highlights a row's wires and draws no text" (`:579`). Marked superseded (`:582`).
- Left open, the owner's own first picture: "keeping hover and making it harmless with reserved space per symbol, the owner's original picture, […] is left for a matched comparison" (`:581`).

### A3. 2D and 3D: a rule of 09-28 the log never retires

- 09-28, the owner: "2D inside the black box of a software system, and 3D outside of one" (`:113`). The same afternoon: "3D seems good when your universe is big and your nodes and connections are many. 2D seems good when you're trying to work with UI elements", and "faked, isometric depth" (`:114`).
- 09-29, the owner: "(2D local map view; 3D local map view default/only 3D of local map = force-directed graph view)" (`:151`).
- 10-03, the owner: "Why not settle on the existing force graph as the default 3D view of node connectivity and improve it to handle following/focusing-on a node?" (`:344`).
- From 10-14, "The 3D Local Map Has Two Layouts" (`:326`), followed by every 3D entry after it.
- The log never says the 09-28 rule was narrowed. 3D now lives inside the black box at file scale. After `:141` the log does not say whether the outer scale is still the isometric board.

### A4. The inside of a thing, and the Membrane Map: four turns

1. 09-29 morning: a folder map opens inside the World Map's own view (`:145`).
2. 09-29, 14:42: the owner: "Yes but don't get rid of the Local Map yet". The folder map "went, kept in git at 817f29fc for the stretch goal. The Membrane Map is improved in place from here, the Local Map its teacher, and takes the name Local Map when it is "at-least-matched-in-quality"" (`:151`).
3. 10-03: "the file scale is the existing Local Map and the existing Force Graph, improved in place and joined, not a new interior" (`:344`).
4. 10-05: "The Membrane's layout math turned out smaller than its picture" (`:495`). 10-23: "Historical Membrane and multi-path plans do not become active prerequisites" (`:539`).

The log never closes the promise of step 2: that the Membrane Map would take the Local Map's name, with the folder map kept as a stretch goal.

### A5. Directories in the 3D picture (doubt on the last step)

- 10-03: "no directory membranes around force clusters, because "a directory could materialize in many clusters!"" (`:346`).
- 10-13 and 14: hubs inside the connectivity layout produced "an influence, no doubt!". The owner: "Directories contain _true hierarchical relationships_, not the network-like relationships that their contents contain" (`:329`). The hubs went to the Structure layout alone.
- 11-05 to 07, mentioned only in passing: "Since the wrappers and the directory shells of November 5 to 7 a membrane says that more is held" (`:574`). No entry records the decision on wrappers. I cannot tell whether they enclose force clusters in Connections, which is what 10-03 refused.

### A6. Which files get a Live Doc: three defaults, the middle one not marked

- 09-28: SQL files, `.csproj` files and `package.json` files get docs "under the default globs" (`:123`).
- 10-16: "Discovery's shipped default is every file an adapter can read, anywhere, hidden folders included, with four product rules nothing switches off" (`:177`). The same day, the default globs grew by one name per manifest (`:305`).
- 10-22: "discovery's shipped glob is every file", with "Five product rules nothing switches off" (`:247`). The owner: "Work backwards. What do you **not** want a Live Documentation file for? I think that list might be smaller." (`:248`). The 10-16 entries are not marked.

### A7. The 3D motion: five models, partly marked

- 10-17: gravity 0.05, "the smallest force that held every measured shape" (`:297`). Marked: "The owner chose gravity 0.01 and spring strength 0.25 on October 18" (`:295`).
- 10-18: the update energy is a share of D3's alpha; "The shipped default is 0.1" (`:277`). Marked: "since 2026-10-21 it is the constant strength of the picture's own motion, […] and its default is 1" (`:274`).
- 10-21: "a spring on each pulling link, […] the repulsion of every pair, summed exactly" (`:258`).
- 10-28: the repulsion "is summed through an octree by Barnes and Hut's approximation […] The default is 0.3" (`:551`). Its cost: "the approximated field is no longer exactly an energy's slope" (`:553`). The 10-21 status note (`:256`) does not mention this, so "summed exactly" still reads as current.
- 10-29: the direct renderer "removes those three libraries and ngraph" (`:229`). `:258` still says "D3 still drives the ticks". Whether d3 itself stayed is not said (doubt).

### A8. The first picture, and the search after it

- 10-06: "Every start is computed before the first paint; nothing is drawn until the choice is made". Also "the same pins give the same picture every time" (`:437`).
- 10-07: once the first picture is painted, "the search goes on" (`:409`), from the owner's "this process of finding the 'best' layout is ever-continuing" (`:410`). The starts before paint went from 4 to 2 (`:402`). Marked at `:412`.

### A9. A cycle's order: three rules dropped in one day

"Fewest returns as a rule." gave way to "A price at the ranking.", then to "A price on a nominal placement.", and finally the candidates were "tried where every other alternative of the layout is tried: by the continuing search" (`:596` to `:599`). Marked: "the same day's earlier rules" were superseded (`:606`). The reason: "A return must be one term of a price, not a rule above every signal." (`:596`).

### A10. The 10-05 layout, contradicted within a day and not marked

- 10-05: "Ranking stays provider-first by longest forward chain", and "Nothing is hidden and nothing is bundled." (`:494`).
- Later on 10-05, "Bundles by Offering Pin" (`:485`). On 10-06, "Columns by the Fewest Spans, Not by Longest-Chain Depth" (`:456`). The owner: "I think that wiggle room is reasonable." (`:459`).

### A11. The ring: the owner's own words pull against each other (strong)

- 11-02: "Every sphere with connections the picture does not show wears a ring" (`:568`). The owner: "I cannot predict whether A or B would be better, but I personally am leaning towards B" (`:569`).
- 11-03: the owner "reports "really enjoying the ringed nodes"" (`:572`).
- 11-15 and 16: "A ringed node is an old indicator for \"this node contains more on click\" -- but we had swapped for membranes", and "I don't understand why we still have ringed nodes anywhere ever?" (`:574`).
- 11-18: "the ring is drawn only with Group Wrappers Off", "Built by the root under the owner's grant of design freedom […] the owner had not yet judged them when this was written" (`:574`).

### A12. Where the picture starts

- 10-15: "The Explorer lands on the one program, command, module or declared entry outside the sample roots, on the root when there are several, and guesses by file name only when the docs declare no entry at all." (`:169`).
- 11-02: "With nothing asked about, Connections starts at the archipelago" (`:559`). The owner: "Perhaps throw away the declared program start and just work off building expandable islands?" (`:560`). Marked: "the October 31 Connections start (declared entries, then the most connected file)" was superseded (`:563`). The log does not say whether the 10-15 landing still governs 2D.

### A13. Workers kept across commits, then not

- 11-20: workers "live across commits", with a count of nesting (`:666`, `:649`). Corrected in place: "three reviews each found valid code the count called shallow that a warm worker reads and a fresh one cannot, so the claim does not hold" (`:649`).
- 11-20, later: "By default each worker summarizes exactly one commit and is then ended" (`:667`), because "correctness of a history that is kept comes first" (`:668`). This is the guide's own rule at work: "When independent review breaks one guarantee twice by different means, stop mending and measure the simplest design" (`AGENTS.md:52`).

### A14. Other reversals, each marked by the log

- A card's box and zoom: "the automatic overview fold and restore of 2026-11-04" was superseded (`:590`).
- The laces: "the return is now cut by the card's edge and the inset dial is gone" (`:433`).
- The Compact and Relaxed buttons, superseded (`:563`). The owner called them "surprisingly unuseful" (`:560`).
- PowerShell moved from `pwsh` at run time to a grammar of our own (`:186`, `:192`).
- Excluded files in a commit's tree went through three rules on 11-19, two of them "built, and withdrawn after the review" (`:630`).
- The related-documents bridge: "this entry, written on 2026-09-27 to match the tool as it was, recorded the built half as the decision" (`:521`). Mended by `:241`.

### A15. Not marked, and contradicted: the link strategy

- `:42` (undated, no supersession mark): "Default to auto-inferred links derived from language/intelligence providers (definitions, references, diagnostics) and optional external knowledge graphs". Its rationale: "indexes are cached artifacts regenerable on demand", and "Aligns with user preference to "ride" official tooling" (`:43`).
- Against: "Relationships come from deterministic source analysis only." (`:53`); "the editor is a host for the result, not a source of it" (`:33`); "It is not a cache." (`:88`).

---

## B. Decisions that pull against each other while both stand

### B1. One source of facts, "never a cache", against the history's cache and lens (strong)

- "Since 2026-09-28 the graph is derived from the docs into one index (below), which is never committed and never a cache: every reader derives it afresh." (`:48`). "a consumer derives the graph fresh rather than checking a file for staleness, and the owner's "one multipurpose representation, not a document shape and a separate render shape" holds without a freshness protocol" (`:88`).
- The history: "its shape is cached under" a folder per lens and commit (`:286`). "a commit counts as cached only when its summary reads" (`:615`). "The saved cache holds at most the current lens and the newest whole one, about 460 MB for this repository." (`:617`). The lens key is a freshness protocol, with that protocol's own danger: "a package loaded but not keyed serves a stale summary in silence" (`:659`).
- What each costs: the history stores the shape and not the docs, "because […] a snapshot per commit would not fit a long history" (`:287`). The lock's narrowing "gives up what the whole lock caught by accident" (`:661`). The log's claim for the history: "Every fact still comes from the Live Docs generated at each commit; nothing is a side channel." (`:612`).
- The guide names both: "The derived index and history caches are not committed." (`AGENTS.md:61`).

### B2. Local and self-contained against a hosted site (doubt on weight)

- "the Explorer page asks nothing of any site but the one it was loaded from" (`:226`). The owner, 2025-12-14: "Tests proving that Live Documentation cannot and will not ever access the internet." (`:227`).
- The Pages site "deploys whether or not the history is whole"; "the site carries the history only when this run wrote it whole" (`:617`). This is a hosted map of this repository, built by CI. The product sends nothing, but this is the one site the log names. Against it, the philosophy's "no installed app tied to a site" (`.mdmd/layer-1/design-philosophy.mdmd.md:40`).
- What self-contained costs: "a field that writes the configuration, which the Explorer, a static page, cannot do, hence the line to copy" (`:171`). Saving a board downloads it, "which is a static host's only way of writing back" (`:138`).

### B3. One way of doing each thing against a second model kept for measuring

- Allowed, the owner: "if it splits now, hope and plan for reunification later" (`:445`). Hence "One model fed by two measurers is the reunification planned from the start" (`:452`).
- Refused on the same ground ten days later: "a second model of the page's geometry, like the layout lab's card model, to be kept in step with every change to a card, the thing the owner iterates on, declined" (`:200`).
- The philosophy: "wherever you see yourself reaching for two implementations to maintain for the same problem, ask whether the right architectural choices have been made." (`.mdmd/layer-1/design-philosophy.mdmd.md:57`).

### B4. Showing everything against hiding by default

- Show: "Every reference between drawn rows is drawn; the subset is the person's, by pinning." (`:337`); "Nothing is hidden and nothing is bundled." (`:494`); "hiding the prose without re-solving the layout, rejected because a box with nothing drawn in it is a lie about what is there" (`:589`).
- Hide: in the Structure layout, references are "Definitely hidden at rest" (`:330`). "showing everything when nothing is pinned and subsetting on a pin, the owner's first thought, declined with their agreement, since it puts T3 Code's 28,145 files back on screen before a question" (`:561`). Names, the owner: "until _the very last second_. ... our current system is overexcited to draw text." (`:560`). Assets, "which the Explorer hides by default" (`:206`).
- Between them: "the owner kept the whole graph as faint context for a path" (`:545`). Of the two modes, the owner: "I can really see the use case for both" (`:560`). And "whether what lies beyond the hops should stand in a pinned picture at all, which is a trial behind the lever Beyond the Hops and not a decision" (`:574`).

### B5. Deterministic facts against presumptions about names (strong)

- "Relationships come from deterministic source analysis only." (`:53`). The philosophy quotes the owner: "I'm not gonna even try and guarantee these things get linked together because we're going to get a hailstorm of false positive links to allow that kind of flexibility" (`.mdmd/layer-1/design-philosophy.mdmd.md:30`).
- Presumptions that stand in the log:
  - "The one presumption is home and away: a script's route call is served at home, a C# client's away, when both serve it." (`:121`).
  - PowerShell's rule R, "loaded, else unique": "If it reaches none, the call goes to the only file of the workspace that defines the name." (`:697`, `:700`). Measured at "13 beyond A: 13 of 13 true" (`:691`), but the log itself says "any rule is a claim about names" (`:677`).
  - Type references "are still resolved by bare name from a workspace-wide index" (`:103`).
  - The landing "guesses by file name only when the docs declare no entry at all"; the owner: "Indeed; wrong for our repo but not a stupid guess" (`:169`, `:170`).
  - "A symbol renamed is believed only on its description" (`:618`).

### B6. This repository as the oracle, against a product apart from it

- The owner: "One valid answer might be: 'Because it's our repo, and we know the shape of our repo'" (`:170`). This repository excludes its agent workspace from discovery (`:177`, `:247`). "This repository's configuration names the archive's former layout beside its present one." (`:627`), because "the product does not follow moves" (`:629`).
- Against: "It is not in my best interest to make only my use case look pristine" (`.mdmd/layer-1/design-philosophy.mdmd.md:48`), and "Readers ranked by breadth across real codebases, not by the owner's own shapes." (`:49` of the same file). The log records the cost of the opposite: "the shipped defaults matching 49 of 1,842 files because they were this repository's own layout" (`:178`).

### B7. Levers for the user, or levers for us

- The owner: "let the user decide to taste after presenting a few options" (`:278`); "in a way which is configurable and we can sweep through" (`:395`); "configurable for us to figure out whether we want to include both click and hover or just click" (`:417`). Of two buttons that were presets of the levers: "surprisingly unuseful" (`:560`).
- The Tuning levers the log ships, most of them riding the address:
  - 3D motion: update energy, tether, gravity, repulsion reach and approximation (`:258`, `:297`, `:551`).
  - Citing Pull (`:241`).
  - The 2D layout search: churn cost, order starts, search starts and search patience (`:402`, `:409`).
  - Membrane depth, evenness and levelness (`:387`, `:394`).
  - The four lace dials (`:430`).
  - Return Cost (`:600`) and `nameAt` (`:559`).
  - Move length and hold-still (`:416`).
  - History granularity, axis and play rate (`:266`).
  - Symbol order (`:479`) and Beyond the Hops (`:574`).
- Several are left "the owner's to tune" (`:419`). Against them stands "Read at a glance […] by someone who is not a software person" (`AGENTS.md:15`). The log never says which levers are meant to stay in the product.

### B8. Speed against correctness, and the weak machine

- The owner: "Hoping as always that in the next leg of work (overnight work?) that advancements can be made which improve our iteration speed" (`:657`). And "Our solver is slow because it is obviously correct", with incremental re-rendering "an optimization to only add if we need it" (`:200`).
- Against: "correctness of a history that is kept comes first" (`:668`), and "the default gives up most of what keeping workers gained" (`:669`). The owner set the standard that "the page must never reach the browser's offer to kill it" (`:545`). The philosophy: "run on absolute garbage" (`.mdmd/layer-1/design-philosophy.mdmd.md:48`). The exact 3D sum gave way to an approximation, for size (`:552`). The exact 2D simplex stays, with its "O(V·E)" cost left open (`:364`).

### B9. A picture that keeps improving, against the same picture every time

- "The seeds are a fixed sequence, so the picture after any number of starts is the same on every machine; only the moments they arrive differ." (`:409`). "the same pins give the same picture every time" (`:437`).
- But "a session that reached" one file "through" another "may show a different order than a link to it" (`:603`). "a summary is not a function of its commit alone for a file nested near the stack's limit" (`:671`). "the history of one commit can differ between a Linux disk and an APFS or NTFS one" (`:618`). The philosophy promises a pipeline "The same bytes for the same input" (`.mdmd/layer-1/design-philosophy.mdmd.md:97`).
- The tests run with the search off (`:409`, `:600`), so the browser suite holds the first picture, not the one a person sees a few seconds later.

### B10. One grammar for every input, against two grammars by perspective

- 10-15: "One grammar serves every input: every meaning has a visible target, activated the same by a tap, a click or Enter" (`:314`).
- Now a tap opens a description in 2D, and "a tap pins or releases" in 3D (`:579`); a click pins on the World Map (`:141`). Against these, the philosophy: "One meaning for each colour and each side at every scale." (`.mdmd/layer-1/design-philosophy.mdmd.md:22`), and the log's "one sign for one act" (`:574`).

### B11. "At least two ways", against removing the second way

- The owner: "at least two ways to do anything in the program (a stance I'd most strictly apply to navigation)" (`:147`). Double-click was one of three ways into a thing (`:145`).
- "the double-click is gone" (`:314`), since keeping it costs "every click latency to keep a gesture no touch screen or keyboard has" (`:316`). "The optional double-click navigation shortcut is omitted" (`:219`).

### B12. One reward, against plural measures

- "The objective is the owner's reward: the total length of the drawn connectors" (`:360`). The owner: "I suspect this might be the true reward function of the Local Map" (`:361`). Its recorded cost: "Crossing spots rose on every scope" (`:363`).
- Against the owner's rule that measures be plural and at odds, "to avoid systemic biases which allow design cheats to win" (`:336`), and the later "maximizing competing concerns to produce a good layout _emergently_" (`:594`). The page's price is itself named as a possible fault: "the fault lies in the page's price" (`:602`).

### B13. No words of ours, against saying what we cannot

- "no text announces it" (`:409`, `:416`). The owner: "don't worry about adding any extra text" (`:417`). Help is "a question mark in a corner in place of on-screen tutorial text", with "a five-step walkthrough behind the question mark" (`:114`).
- Against: the Knowledge Sources panel says what it cannot tell, "the panel says so in one sentence each" (`:370`). The legend "gains a Ring row" (`:568`). "the reader says when it shows today's version of a document over a past picture" (`:212`). "the page says so in words when they do not" (`:226`).

### B14. The owner's eye, against the measurement

- "Their eye outranks the number" and "A better score establishes nothing on its own" (`:336`). The owner: "'Every level, the default' was the clear readability winner to the human eye." (`:390`), against a measured price of "15% of the vertical wire" (`:388`).
- But some defaults were set by measurement and the root's reading. Return Cost 1500 was set "beside a reading of the two pictures by eye" (`:601`), whose eye unnamed. The approximation is "the root agent's calls on the builder's measurement" (`:552`).

### B15. Delegating to builders, against "lacked sufficient familiarity" (doubt)

- 09-28: "the probe built by the agent itself, because the subagents "lacked sufficient familiarity with my user intents and the overall vision"" (`:114`).
- The root delegates "as a rule the writing and debugging of permanent code and tests, where a builder's diligence is the more trustworthy" (`AGENTS.md:44`). Doubt: the 09-28 work was a probe, not permanent code.

---

## C. What each decision cost: the trades the log names

One line each. "Alt" marks a rejected alternative.

- Edge storage: "Tests and other high-fan-in files would otherwise bloat every doc they touch" (`:74`).
- No source locations on dependency lines: "a second set would move every doc on every edit for nothing a picture needs" (`:81`).
- Type references: two C# projects "will still collide" (`:103`).
- World Map: a library loaded from a CDN, "a network call the vision forbids" (`:139`).
- Entries: Alt "a field that writes the configuration, which the Explorer, a static page, cannot do" (`:171`).
- C/C++: Alt "reading include directories from build files (CMake, vcxproj, the compilation database itself), exact but a reader per build system" (`:180`).
- PowerShell: Alt "landing on the bundled grammar with its misses registered, which the owner declined" (`:192`). Unread exports: "a misreading shows private functions rather than hiding public ones" (`:190`).
- Owed render: Alt "hiding the wires during motion (against the motion the owner asked for on 2026-10-07 and its spec)" (`:200`).
- CSP: inline styles are allowed. Alt "no inline styles, with the libraries' stylesheets admitted by hash" (`:230`). Local images deferred (`:230`).
- Cited By: Alt "a side channel computed when the bundle is built, which the CLI would not see". On backticked mentions, the owner: "Too many false positives" (`:243`).
- History: Alt "committing the sequence (two clones' histories differ, the rule of 2025-11-10)" (`:290`).
- Gravity: Alt hubs held through a step, "a workaround by the owner's reading" (`:301`).
- Structure layout: Alt "a third perspective beside 2D and 3D (the agent's recommendation" (`:330`).
- Placement: "the length was the objective and the crossings are reported beside it for the owner's eye" (`:363`).
- Membranes: "the room the design gives membranes to be legible is" the wall (`:388`). Also "co-occupation is kept by containment, not by distance, which is the trade the owner made" (`:467`).
- Symbol order, the owner: "prioritizing the navigability of the whole over the navigability of the few is plausibly a reasonable design sacrifice" (`:480`).
- Bundles: "glass would dress a wrong placement as intended" (`:488`).
- 3D reveal: "No cap on time, and a predicted memory budget rather than a crash where a machine cannot hold the whole, still to build." (`:546`).
- Archipelago: Alt "a distinct look for an orphan". The owner: "Discernment between these things is paramount" (`:561`).
- Ring: Alt "a count drawn at rest, which the names-at-the-last-second rule forbids" (`:570`).
- Tap reading: Alt "names that pin, the November 4 recommendation, declined because an exploratory tap would change the retained state before the person has read anything" (`:581`).
- Tree exclusions: Alt "each commit's own configuration, which the owner's "one lens" rules out" (`:630`).
- Names read back: older docs are refused until regenerated, since "The reader does not accept the older forms: one form for each value is the rule." (`:640`).
- One commit a worker: 17.0 minutes against 9.3 (`:669`). What would reopen it: "a way to make a kept worker's reading provably a fresh process's" (`:670`).
- PowerShell rule R: dbatools took "93.5 and 90.7 processor-seconds after the change, against 86.8 and 81.1 before" (`:722`).
- Git co-change: rejected because "users' local trees differ and the output would not be deterministic" (`:743`).

---

## D. Whose decision

**Resting on the owner's words, as the log quotes them**, which is most entries from 10-05 on. For example: the click and hover runs (`:315`, `:578`), the board (`:128`), assets (`:206`), every file a doc (`:248`), the history's one lens (`:287`), gravity (`:298`), membranes (`:466`), the reward (`:361`), the archipelago (`:560`), the PowerShell standard (`:187`), dead code (`:374`).

**Resting on an agent's ruling, a measurement alone, or no source, and carrying weight in what the product means or does:**

1. PowerShell call wiring, rule R, was chosen by measurement. The owner's only words in the entry are a standard: "I don't want to compromise on quality in the slightest." (`:676`). The rule decides every wire one language draws. It was narrowed "by the root's rulings after the build" (`:727`).
2. The ring's narrowing: "Built by the root under the owner's grant of design freedom", and "the owner had not yet judged them when this was written" (`:574`).
3. The approximation's default and cap: "The default and the cap are the root agent's calls on the builder's measurement, reported to the owner." (`:552`). The owner decided only that an approximation may be the default.
4. Return Cost 1500, from the root's walk and an unnamed eye (`:601`).
5. "Type References Resolve Home First" (`:98` to `:103`): no owner words; it was found "by looking" (`:102`).
6. Openings and the basis of an edge, with the presumption of "home and away" (`:119` to `:121`): no owner quotation in the entry. The agent chose the word basis "because tier is a word the owner's day job uses for deployments." (`:120`).
7. The history's tree rules, its summarized configuration, the lock keying and one commit a worker (`:611` to `:672`), mostly from independent reviews and the root's measurements. The owner's words there are the wish for speed (`:657`) and the rungs (`:610`). `:666` attributes "("Fix causes"; a summary must not depend on how it was made)" to "the owner's history". "Fix causes" is the guide's own wording (`AGENTS.md:30`), and the second clause is unquoted, so the attribution is the log's.
8. The docstring lint was made an error although the owner "preferred judgment to a rule". The ground given is that "as an error it changed no file" (`:236`).
9. Inspect-first (`:217` to `:222`): the rationale is a paraphrase (`:220`), with links but no quotation.
10. The boundaries of "Explorer Remediation" ("Preserve inspect-first interaction, independent pins, explicit 2D/3D changes", `:539`). The owner "accepted every finding" (`:537`); who set the boundaries is not said.
11. The directory-rename rule: "The owner has yet to answer by exception." (`:288`).
12. "Two rules settled the same evening, from principles already written" (`:190`): the agent's rules.
13. The Link Establishment Strategy (`:42`): no date and no source.

**Where an agent's reading was taken for the owner's:** the agent "had read the vision's "once the Membrane Map is as good as the original Local Map" as a deferral and built the probe's folder map instead" (`:150`). The bridge entry "recorded the built half as the decision" (`:521`).

---

## E. Statements that disagree today

### E1. The doors' colours are reversed (strongest)

- `AGENTS.md:68`: "Blue identifies what an interface offers; green what uses it."
- The log, 09-28, on the board the owner approved: "wires in the air from the caller's blue door to the server's green door" (`:114`).
- The log, 09-29, on the folder map: "What the folder calls beyond itself is a pin on the left wall, one per counterpart with a count, blue like a door that calls; what it serves is a pin on the right wall, green like a door that serves" (`:146`).
- A caller uses and a server offers, so the log gives blue to using and green to offering: the opposite of the guide. The guide is newer. The folder map is gone (`:151`), but the log never describes the World Map's doors again after 09-28 (`:136`). My guess: either the log is stale on colour, or the World Map still draws the old meaning. Only the code can say which.

### E2. The law of left to right "across scales" (doubt)

- The owner, 09-28: "no left-to-right law at the outer scale, since the third dimension exists because ordinal space is insufficient" (`:114`). Also "Free orbit breaks the left-to-right law within 30 degrees at file scale" (`:109`).
- `AGENTS.md:68`: "In the 2D file drawing as laid out, uses enter on the left and offerings leave on the right; […] Keep these meanings across scales." Doubt: "these meanings" may mean the colours alone. The guide is newer.

### E3. The log's own header and notes

- "Current decision register, reviewed 2026-10-23." (`:3`), though the entries run to 2026-11-20.
- "Decisions are listed chronologically by when they became relevant." (`:19`). The order actually runs:
  - 09-27 to 10-22;
  - back through 10-21, 10-18, 10-17, 10-16, 10-15, 10-14, 10-01 and 10-03 to 10-06, 10-05 and 10-03;
  - then 09-27 again (`:505` to `:528`);
  - then 10-23 to 11-20;
  - and last 11-19 (`:674`).
- "ADR-light (Decision / Rationale / Alternatives Considered) format" (`:15`). Later entries use Context, Boundaries, Measured, Open and Superseded.

### E4. Stale sentences inside entries

- "The other languages still use hand-written scanners; tree-sitter replaces them next." (`:53`, 09-27). C and C++ (`:177`) and PowerShell (`:186`) moved on 10-16. The log does not say which language is still hand-written.
- "four product rules" (`:177`) against "Five product rules" (`:247`). The manifests' globs (`:305`) against one glob for every file (`:247`).
- "Ranking stays provider-first by longest forward chain" and "nothing is bundled" (`:494`), against `:458` and `:487` (A10).
- "summed exactly" and "D3 still drives the ticks" (`:258`), against `:551` and `:229` (A7).
- The tap-reading rationale leans on "the owner's "a click pins, a hover peeks" of 2026-09-28" (`:580`), though click-to-pin was superseded on 10-20 (`:312`).
- The editor panel: "a VS Code extension is expected to return as a panel that hosts the same static Explorer and re-renders it as files change" (`:525`, 09-27). Against it, the later philosophy: "one engine reading through one small interface with two hosts" (`.mdmd/layer-1/design-philosophy.mdmd.md:58`) and "no installed app tied to a site" (`:40` of the same file). The editor would be a third host, or one of the two. The philosophy is newer; my guess is that `:525` is stale or not yet reconciled.

### E5. The page and the command line

- `AGENTS.md:58`: "Whatever a person can learn or do in the UI is also available through commands or exported data."
- State held only in the page: "a moved thing keeps its place in the browser's storage, keyed by the board's path" (`:138`). The membrane rule is "a value of the Local Map's tuning read from storage" (`:387`). The symbol order: "today it is a view preference like the tuning sliders" (`:483`). The philosophy admits the gap: "Chosen and not yet whole: every page feature with its twin on the command line" (`.mdmd/layer-1/design-philosophy.mdmd.md:49`).

### E6. "Nothing grades itself", against rules graded by rules of our own (doubt)

- "independent oracles are ground truth, and nothing grades itself" (`AGENTS.md:62`).
- The PowerShell oracle "writes the rules again over the parser's facts, sharing no code with the adapter" (`:715`): the rule is ours, written twice. The repository's entries are held to a hand reading: "whose hand reading of this repository's reachability holds again" (`:249`). Doubt: both are also measured against independent readers and corpora (`:680`, `:721`).

---

## F. Open questions the log leaves, and what does not cohere

**Open, in the log's words:**

- Accuracy: "The details are undesigned." (`:60`). One folder per language is "decided with the tree-sitter work, not here" (`:56`).
- The board: "snapshots as a second graph, wires between regions implied from their members, the viewer writing the layout, the traded file" (`:132`).
- The Membrane Map's name and the folder map's stretch goal (`:151`), never closed (A4).
- The 3D defaults: "Open for the owner: the defaults of the energy, the tether and gravity" (`:261`). The 10-22 tuning proposal is "unadopted", with its "numerical instability" (`:256`, `:539`).
- The directory-rename rule is unanswered (`:288`), and "a rename carries no basis of its own yet" (`:290`).
- The laces' look, "still to be found" (`:356`). The search's cost "on a busy page, one start of 15 to 120 ms per idle moment" (`:412`). "a font shipped with the Explorer so the owner's screen agrees with the deck's pictures" (`:447`).
- Glass over wires that pass through foreign directories: "the owner's call with that number and picture in front of them" (`:490`).
- The rule to nudge toward the Force Graph "when the layout strains" (`:496`): no later word says whether it was built.
- Gaps in the generator from 2025, among them carrying authored words across a rename, "kept as observations rather than commitments" (`:507` to `:511`).
- The editor panel's refresh is "undecided" (`:526`). Mobile target size is deferred (`:222`).
- The ring was praised "without settling the separate 2D Whole semantics" (`:572`). Beyond the Hops is "a trial […] and not a decision" (`:574`). The card's composition is "left for a matched comparison" (`:581`).
- A sign for a file the generator could not map "is the owner's to decide" (`:649`). `node --single-threaded` is "open as a design fork" (`:671`).
- Markdown rules "expected to change in the future to accommodate "prompts as programs"" (`:248`), with markdown that is a program still open (`:251`).

**What does not cohere, beyond A to E:**

- The guide names this log as the place that "explains consequential choices" (`AGENTS.md:9`). Its header rules that "later entries and explicit supersession notes take precedence" (`:3`). But many early entries (`:42`, `:113`, `:141`, `:177`, `:494`) carry no mark, so a reader of one entry cannot tell it has been overtaken without reading everything after it.
- Git co-change was rejected because "users' local trees differ" (`:743`), yet the history is read from git (`:286`) and published on the Pages site (`:617`). These cohere only because the history is never committed (`:290`). Doubt: this may not be a tension.
- From mid-November about a third of the log's bytes are the history's machinery (`:608` to `:672`), down to ticks of a disk's clock and V8's stack frames. That pulls against "The system itself must stay within its owner's understanding" (`.mdmd/layer-1/design-philosophy.mdmd.md:55`). I note it and do not judge it.

## Not covered

- No record, transcript or probe the log links to was opened. Every quotation of the owner here is the log's, and none was checked at its source.
- I did not read the vision, the Explorer design, the design system or `change-over-time.mdmd.md`, which several entries defer to. I could not tell whether the colour reversal (E1), the Membrane Map's name (A4) or the wrappers (A5) are settled there.
- I did not read the code, so where the log and the guide disagree about today's product (E1, E5, A7), I cannot say which the product follows.
- "Related Architecture Docs" (`:753`, `:754`) were not checked to exist.
