# Fault lines: the owner's messages, 2025-12-10 to 2025-12-19

A reader's report of 2026-11-29, historical, made for the fault-lines map. It finds; it does not judge. All paths are under `AI-Agent-Workspace/AgentSessionHistory/2025/12/`; citations below give the day folder and file, e.g. `2025-12-16/2025-12-16.1.md:1339`. Every quotation is the owner's unless marked "agent".

## Coverage

Every file was indexed with `grep -n -E '^(jfjordanfarr|User|GitHub Copilot):'`. For each owner message I read its own sentences from its first line to the next agent line, skimming pasted logs, pasted NotebookLM transcripts and the pasted Gemini security report. Agent replies were read only where I cite them for context.

| Source | Status |
| --- | --- |
| `2025-12-10/2025-12-10.1.md` | Read in part: all owner messages; the paste at 1160-1555 skimmed. |
| `2025-12-11/2025-12-11.1.md`, `.2.md` | Read in part: all owner messages; agent reply 1.md:1834-1842 read; the paste at 2.md:705-795 skimmed. |
| `2025-12-12/2025-12-12.1.md` | Read in part: all owner messages; agent reply 556-597 read; pastes at 162-239 skimmed. |
| `2025-12-13/2025-12-13.1.md` | Read in part: owner messages at 126, 214, 407, 948, 987, 1020, 1081, 1572, 2440, 2640 read. The other CI and operational messages (476, 559, 827, 1545, 2024, 2042, 2853, 2932, 2969, 3180, 3355, 3488) were read only as far as their first lines. |
| `2025-12-14/2025-12-14.1.md` | Read in part: all owner messages; the pasted report at 283-637 skimmed. |
| `2025-12-15/2025-12-15.1.md`, `.2.md` | Read in part: all owner messages, except the CI logs at 1.md:999 and 1232 (first lines only). |
| `2025-12-16/2025-12-16.1.md` | Read in part: all owner messages; agent replies 952-1020, 1060-1082 and 1211-1436 read; the paste at 321-697 skimmed. |
| `2025-12-17/2025-12-17.1.md`, `.2.md`, `.3.md` | Read in part: all owner messages, except 1.md:105-173 (summary numbering, first lines only); agent replies 1.md:816-869, 2.md:1149-1273, 2547-2649 and 4669-4718, and 3.md:611-723 read. |
| `2025-12-18/2025-12-18.1.md` to `.5.md` | Read in part: all owner messages; agent replies 1.md:765-847 and 1455-1571 read. |
| `2025-12-19/2025-12-19.1.md`, `.2.md` | Read in part: all owner messages; agent reply 1.md:1358 checked for one heading. |
| `Summarized/*.SUMMARIZED.md` | Not read. |
| Earlier minings | Searched only: `2026/10/2026-10-09/Research/owner-scenarios-mined.md` and `2026/11/2026-11-29/Research/sharing-in-the-record.md`, by grep for this period's citations, so as not to repeat them. |

## A. Pairs and runs

**A1. Compilers as truth, against never running a compiler on someone's code.**
- 2025-12-11, `2025-12-11/2025-12-11.1.md:937`. The owner was answering an agent's proposal to add "manual overrides" to the Roslyn oracle: "But uh, handling these enums? Statics? Look, if the language has it, why aren't we using it? Secondarily, why are we not, say, using Roslyn to help us scaffold the symbols and AST/graph for Roslyn? Recall that we aim to incorporate many sources of truth to gain the very most accurate picture of a workspace".
- 2025-12-16, `2025-12-16/2025-12-16.1.md:950`:
  ```
  I am of the mindset that `scip-dotnet` is low-hanging fruit that we frankly _should_ consume if it's easy to. Our software tries to integrate truth from as many sources as is practicable within the security constraints we abide by. This is a tough tension to square but it's one that we should really discuss.
  ```
- 2025-12-16, `2025-12-16/2025-12-16.1.md:1084`: "bringing a whole boatload of compilers along for the install and actually running compilers over folks' code could be a real violation -- especially if some ecosystems have prebuild/postbuild actions." In the same message: "To muddy the waters more, using compiler-backed oracles seems like essentially the _single best_ way to prove the ground truth of our software."
- Settled for now at `:1086`: "Overall: I think that using compilers within our _own_ workspace is reasonable and appropriate, but turning a compiler loose on someone else's codebase without their knowledge could be a disaster." The owner names a middle layer that "still elude me conceptually somewhat (SCIP/LSIF feed consumption with or without IDE extension)".
- What happened: scip-dotnet was installed and never used. The owner asked, at `2025-12-11/2025-12-11.1.md:1834`, "Did we do a 180 on that approach?"

**A2. VS Code extension, npm package, or both.**
- `2025-12-11/2025-12-11.1.md:1053`: "If it's simple, should we consider **not** being a VS Code extension and simply being, say, a standalone NPM package?" Then at `:1303`: "I'm thrilled that the VSCode Extension is capable of being a thin wrapper over a true enormous body of functionality that doesn't require VS Code."
- 2025-12-14, `2025-12-14/2025-12-14.1.md:1048`, answering an agent who suggested deferring npm and publishing the VSIX first: "I feel the opposite: Live Documentation is a piece of portable software which can interpret the relationships between files in any arbitrary folder of files (at its most perfect/ultimately envisioned). It is VSCode functionality which is, in my mind, ephemeral. Talk to me about what led you to this claim. I'm very open to changing my mind."
- 2025-12-16, `2025-12-16/2025-12-16.1.md:1026`: "I think that consumings SCIP/LSIF from VS Code is precisely right and likely a very sound reason why exposing our software as a VSCode Extension and NPM package is valuable in some ways, but at the same time, I feel like there is even tension there. Does a VSCode extension user automatically get the NPM package? Do NPM package-only consumers miss out on half-or-more of the functionality?"
- Not settled in this period.

**A3. The two-way docstring bridge given up (a self-correction).**
- `2025-12-12/2025-12-12.1.md:241`: "I know for certain that we have talked a lot about "two-way docstring bridges", but I feel myself slightly beginning to renege on that." The owner asks to move docs-to-code "further back into the roadmap as a "wishlist item"".
- `:1027`: "I would very very very strongly prefer that we accomplish the "inspect" CLI (and non-headless view) with symbol-to-symbol granularity. That would be waaaaaaaaaaaaaaay more valuable than an ability to edit the markdown Live Documentation from the Explorer itself".
- Confirmed at `2025-12-15/2025-12-15.1.md:505`: "the bidirectional docstring bridge piece is something we've deferred".

**A4. "Contribute lint", "we do the job for you", and the authored residue.**
- `2025-12-12/2025-12-12.1.md:243`, on docs-to-code: "our software should simply contribute _lint_ (and at most, VS Code window notifications/alerts as a less universal but more UX-friendly interaction point) which simply causes the LLM to guide itself to the correct set of changes to rectify the divergence".
- `2025-12-15/2025-12-15.1.md:625`, correcting README text that had the linter nudging the user: "You don't even **need** to get nudged to update your docs. We don't boss you around, we come in and do the job for you, so that the documentation is 100% correct automatically."
- `2025-12-19/2025-12-19.1.md:296`, on the Purpose and Notes sections: "Adding those Authored Content sections sounds easy on paper, but it's actually much harder than you expect if you want to meet the expected quality bar for them." For one file it needs the full Live Doc, the full source file, and "**Chat Archaelogy** searches which capably allow us to answer _when_ and _why_ a file came to exist" (`:299`).
- Doubt: the first two may split cleanly by direction (code-to-docs is regenerated, docs-to-code is linted). The third, though, is a human-or-agent writing cost inside a product described as "100% correct automatically".

**A5. The landing view: Local Map, then Knowledge Sources.**
- `2025-12-16/2025-12-16.1.md:1339`: "so that the default view of the software, when raising it, can always be the most valuable part: **the Local Map**. Right now, whenever you raise the visualization server, it goes straight to the Circuit Board, which is **sprawling**."
- `:1748`: the Local Map with no selection says "Select a node to view local relationships", so the owner asks for an entry point to be picked.
- Later the same day, `:2296`: "perhaps... perhaps we make Knowledge Sources our default view for folks who have no localStorage history and no URL hints to navigate them away? Seems like a really solid place to land folks who are just starting out".
- Built. At `:2447`: "When you raised the "Simple Browser", it _did_ default to the Knowledge Sources view."

**A6. Hide irrelevant nodes, then collapse symbols, then keep the selected file whole.**
- `2025-12-17/2025-12-17.1.md:618`: when a symbol is pinned (not hovered), "all nodes with no relationships in either the Dependents of Dependencies column to that pinned public symbol should disappear from view".
- `:814`: "Overall, I like the idea of nodes collapsed to icons -- **however**, perhaps the collapse of all public symbols that are irrelevant will emergently give us the clarity and real estate that we want? Often, the simplest solution is the most correct".
- `:1303`, after seeing it built: "I think that, for now, we should allow the "Selected Artifact" to continue drawing all of its symbols, or we need a bit of animation to ensure that the transition to fewer symbols on both the Selected Artifact and neighbors is easier to understand (fade irrelevant connector lines and symbols until 0 opacity, before finally performing a collapse transition? Something like that?)"

**A7. A path searched backwards: no direction, then both directions, auto-swap, offer a swap, draw nothing.**
- An agent asked whether From/To ignores direction. At `2025-12-12/2025-12-12.1.md:1031` the owner answered: "Perf is likely going to be the decisive factor on whether or not we achieve that particular point of parity".
- `2025-12-18/2025-12-18.1.md:152`: "the current BFS implemented is bidirectional, which is _kinda_ okay. But what would be far better is if the search was performed once forward and once in reverse."
- `2025-12-18/2025-12-18.2.md:431`:
  ```
  a proper valid dependency-directed path that results from a search should end up swapping the `FROM` and `TO` fields if such a valid path exists but was entered in swapped order.
  ```
  The same rule is repeated at `:952`.
- `2025-12-18/2025-12-18.3.md:165`: "I want to slightly renege on that opinion in favor of _offering the user an alternative_ [...] The reason I don't think this should happen automatically is that I think there may be cases where it will be important for the user to demonstrate the lack of a path/dependency direction".
- `:1142`: "We really shouldn't draw these at all. Like a google search with an obvious typo, we should show no results and offer the reverse (via hyperlink) as the functioning alternative".
- What happened: the commit message the owner pasted at `2025-12-19/2025-12-19.1.md:19` lists a direction display, "(TO depends on FROM)" or "(FROM depends on TO)". In this period that is the last word.

**A8. "Not how we roll", against settling for less.**
- `2025-12-16/2025-12-16.1.md:1197`: ""Prototype" and "minimal" aren't quite the way we do things here. We reason it out, deeply and fully, conclude on a path with open eyes, and implement the real thing."
- `2025-12-17/2025-12-17.2.md:1281`: "the phrase "minimal viable" or "minimum viable" implies an active decision to do the bare minimum. But that's not how we roll in this repo. We solve problems completely and totally." In the same message the owner chose "Something in between, but closer to option 1", meaning UI scaffolding first, with "zero shortcuts taken".
- But at `2025-12-15/2025-12-15.2.md:1588`: "There will still be little bits here and there that we correct as we bring it toward the MVP "finish line"".
- And at `2025-12-17/2025-12-17.3.md:725`: "We may have to settle for just the minimap for now. It will take a foundational rewrite to get our software to the point where it can handle an arbitrary number of columns. For now, let's just eke out a few tiny tiny tiny improvements".
- `2025-12-18/2025-12-18.1.md:1262`: "there is essentially zero chance we get this perfect on the first try. There will be iteration and refinement before we feel comfortable committing."
- `2025-12-19/2025-12-19.2.md:1346`: "We want what is durably correct, not what is conveniently slimmer than yesterday."
**A9. Barrel files: keep and generalize, or remove; "we've really struggled going back and forth".**
- `2025-12-10/2025-12-10.1.md:1771`: "Rather than remove the barrel file immediately, I would ask that you also consider an alternate path: one which asks "how can we make this work for more workspace shapes?""
- `:2154`: "I feel somewhat validated in the choice to make the "Internals" pseudo-public-symbol row of artifact nodes in the Local Map visualization look like something of a black hole." In the same message: "we should consider creating a "barrel file" fixture [...] and get rid of the one we actually rely on. I do not love that black hole."
- `2025-12-16/2025-12-16.1.md:2246`: "Barrel files are a particularly thorny case, where Chat Archaelogy will reveal that we've really struggled going back and forth on how to visualize them and deal with them".
- `2025-12-18/2025-12-18.5.md:282`: "Barrel files have turned out to be one of the singular stickiest problems that Live Documentation has come up against."
- Outcome, from the owner's paste at `2025-12-19/2025-12-19.1.md:22`: a barrel-detection utility and a resolver that prefers the origin file.

**A10. Duplicate nodes: accepted as "clones", then listed as a fault.**
- `2025-12-18/2025-12-18.1.md:1438`: "It is possible to get a repeat node in one of these columns." At `:1573`, choosing the agent's Option A, separate instances: "Let's go for Option A with a future intention to add some kind of additional styling on "clones" to indicate some kind of quantum-in-two-places-at-once weirdness".
- `2025-12-18/2025-12-18.2.md:417`, on a pathfinder result where a file appears twice:
  ```
  In the attached screenshot, `render.ts` is shown *twice*.
  ```
  The owner's list of problems that follows begins "- Duplicate nodes".
- Doubt: the first is about multi-hop columns and the second about a path result, so they may be different cases.

## B. Strong single statements

**What it is, and who it is for**
- `2025-12-12/2025-12-12.1.md:243`: "all the features I ponder without mentioning here in these chats relate to better _understanding_ of the code, rather than a different code authoring surface."
- `2025-12-11/2025-12-11.1.md:937`: "Our Live Documentation aims for a detail level of roughly a C Header file -- the public programmatic surface of each implementation/test file." Repeated at `2025-12-18/2025-12-18.4.md:46`.
- `2025-12-19/2025-12-19.1.md:1226`: "allowing software professionals and non-experts to fully and deeply understand exactly what happens within the contents of a folder, giving all stakeholders of any workspace a common visual language with which they can communicate about their software". In the same message: "we expose headless versions of everything that we do so that **even AI assistants** can interpret the exact same ground truth facts". This is the first naming of non-experts that I found in the period. All the scenarios the owner gives here are a developer's.
- The heading "Shareable Understanding" in the README of 2025-12-19 is the agent's, from the agent reply at `2025-12-19/2025-12-19.1.md:1358`. The owner's own words are at `:1226`: "providing the ability to **share** (via our awesome hyperlinking system)".
**Product apart from this workspace (MDMD)**
- `2025-12-14/2025-12-14.1.md:797`: "Live Documentation is not equal to MDMD. MDMD can benefit from Live Documentation as its base layer, but MDMD, an abstract useful convention, does not dictate the shape of Live Documentation. This is a pernicious and insidious misconception that has quietly spread to the codebase".
- `2025-12-12/2025-12-12.1.md:605`, a self-correction about the strict layer-link hierarchy: "That was a really wonderful _idea_, but messy in _practice_."
- `:742`: "You should see a ton of waffling from my side as we've experimented." And on Layer 3 having no Generated section: "I'm not confident that the statement is "forever true"?"
**Local-first, network, LLMs**
- `2025-12-14/2025-12-14.1.md:813`: "We allow users to optionally configure an LLM provider for the extra polyglot cross-file interpretation, but the preferred choice on that optional setting should always be ollama (local)." Also: "It is entirely reaonable for us, as a matter of security, to default to "no LLM provider at all"". On the local server:
  ```
  This "works with no internet" or "runs ho HTTP requests" security mandate could be very very difficult to square with our `npm run live-docs:visualize` local server [...] But if it's more secure to do every "headless" operation through the CLI and rely entirely on self-hosting the **static site**, I am open to that.
  ```
- `2025-12-15/2025-12-15.2.md:711`: "The one thing I would prefer not to do is have folks simply take my word for it based on the readme. I come from the sciences. I want to give hard evidence."
- `2025-12-18/2025-12-18.1.md:851`, on bundling the graph and searching in the page: "Yep! We need as much parity as practicable!"

**Facts, inference and honesty**
- `2025-12-11/2025-12-11.1.md:362`: "You realize the lowering of thresholds is how we're _locating_ new work to be done, no? [...] Every FP/FN is our problem. "Passing" is not the end goal: being correct is." Doubt: "lowering" reads as a slip for "raising".
- `2025-12-11/2025-12-11.1.md:935`, on manual oracle overrides: "A bit unscientific, but I can imagine rare (extremely rare) instances where that might be necessary as a very last resort." This is a concession, to pair with later absolutes about never trimming expectations.
- `2025-12-16/2025-12-16.1.md:1028`: "I don't _hate_ heuristics, but I also recognize that they are a simple approximation, and adding new language support is a functionally linear increase in codebase size and maintenance burden".
- `:2246`, on the Internals pseudo-symbol: "It is a fallback, absorbing what we do not know." And: "not enough confidence to proceed just yet".
- `:2250`, on showing LLM confidence: "These will vary almost immediately depending on the LLM used to generate them."
- `:1760`, on an entry-point heuristic: "Should we use a heuristic for this? I suppose I'm willing, but I also think it should be configurable perhaps?"

**Defaults and the user's control**
- `2025-12-17/2025-12-17.2.md:404`: "Slim should be default, especially in fanout. Verbose should be the toggle. Give yourself good sane defaults. Just as we do for the Explorer."
- `2025-12-16/2025-12-16.1.md:1938`, on persisting tuning and filters: "just make sure that they can settle back on reasonable defaults set in the codebase if their schema changes (which I guarantee will happen)."

**Views, clicks, pins**
- `2025-12-18/2025-12-18.3.md:166`: "I think that the Pathfinder Query UI, while not terribly handsome right now, may be more foundational than the Local Map. I think that only the Local Map should be capable of symbol-level pathfinding, but I see no reason why the Circuit Board and the Force Graph couldn't leverage the same node-level pathfinding".
- `:167`: Ctrl+Click "causes a symbol pin to be added _without_ removing an old symbol pin", turning the view into a path result "without having ever entered any text into the UI elements at all". On mobile it would be a tap-and-hold with a "loading-wheel type animation".
- `2025-12-18/2025-12-18.2.md:2053`: "I keep pushing on this harmonization between Pathfinder Query fields, URLs, and the Local Map because I think we genuinely could and should have a common set of idiomatic mechanisms underlying the whole setup. I will continue to push for this."

**Layout, colour, motion, weak machines**
- `2025-12-18/2025-12-18.4.md:46`: "our Local Map visual language always has dependencies to the left and dependents to the right, with each file being represented as a node, each node carrying an inbound (green, left) pin and an outbound (blue, right) pin".
- `2025-12-18/2025-12-18.1.md:1437`: "it would be preferable that each vertical column draws connections only to its immediate neighbors."
- `2025-12-18/2025-12-18.2.md:1484`: "Rendering these connectors correctly is ruthlessly difficult and we have figured out a whopping one right way to do it."
- `2025-12-17/2025-12-17.2.md:4515`: "Clicks on any symbol anywhere causes a nontrivial **jump** in the entire render area as elements get redrawn, instantly disorienting the user". And `2025-12-18/2025-12-18.2.md:1928`: "All instances in which you and the user get lost due to renders appearing in different coordinates of our Local Map canvas."
- `2025-12-16/2025-12-16.1.md:2250`: "the Local Map is already capable of drawing borderline abominations, which **chug** on my **bioinformatics rig desktop workstation**."

**How the work is done**
- `2025-12-12/2025-12-12.1.md:245`: "The majority of great breakthroughs we've had in this repo have come from simplifications. In general, the _simplest_ correct solution is often the _most_ correct solution."
- `2025-12-14/2025-12-14.1.md:805`: "Minimizing deps." [...] "This will be tough balance, because one of our values is to not reinvent the wheel and leverage solved problems where they exist." This is a trade-off the owner names themselves.
- `2025-12-15/2025-12-15.2.md:1799`: "We publish when it's accurate enough to publish."
- `2025-12-19/2025-12-19.1.md:237`, the owner's edit to the agents' instructions:
  ```
  in disagreements of visual analysis, lean on the human interpretation. **However**, Copilot is often excellent at interpreting and synthesizing textual data, and it is more than reasonable -- even *encouraged* to correct the user when they are wrong about text-based facts.
  ```
  At `:240`: "I am of the mutual respect camp."

**Agent autonomy against the owner's grasp**
- `2025-12-15/2025-12-15.2.md:992`: "let me know if you run into any blockers or true fork-in-the-road decisions that you'd need a PM's (my) attention on. [...] You are clear to proceed with high agency." The same grant appears at `2025-12-18/2025-12-18.1.md:855` and `:2075`, and at `2025-12-19/2025-12-19.2.md:567` ("maximal agency").
- `2025-12-13/2025-12-13.1.md:214`: "Wish we would have made a plan first, but I'm happy to do this via refinements if needed".
- `2025-12-17/2025-12-17.1.md:627`: "so that we can solve some of these design decisions before ever writing a line of code?"

## C. Questions that returned

- **How many pins?** At `2025-12-17/2025-12-17.1.md:623` the owner wants both From and To pinned. At `2025-12-17/2025-12-17.2.md:2577` it is pins that spawn columns "up to a maximum of N hops". At `2025-12-18/2025-12-18.3.md:170`: "I genuinely do not know whether I want our software to allow _more than two pins_ or if we want to limit ourselves to two pins only." No answer in this period.
- **Must a path follow the direction of dependency?** The agent asked it at `2025-12-12/2025-12-12.1.md:1029`; the owner deferred to performance (`:1031`). It came back through A7.
- **Hover or pin?** `2025-12-17/2025-12-17.1.md:877`: "test whether this is fun on hover or only useful on symbol pinning". I did not see it answered.
- **One npm package or several?** `2025-12-15/2025-12-15.2.md:1594`: "I'd prefer simplicity for myself and the consumers of the software but I could be convinced otherwise". Then at `:1803`: "When would the packages not be used together?"
- **Where knowledge feeds live** in a workspace that is not ours. At `2025-12-16/2025-12-16.1.md:1197`: "Unless this is a silent directory that sits in common workspaces, I don't think I see anything like this at my day job." The agent's proposed answer (`:1325-1333`) was not taken up by the owner in this period.
- **Whether localStorage follows from the URL.** `2025-12-17/2025-12-17.2.md:1699` says it "should be emergent from URL sharing". Then at `2025-12-18/2025-12-18.2.md:1127`: "The localStorage persistence stack appears to be taking priority".

## D. Not in the list of themes

1. **Honesty kept in one view, or shown everywhere.** At `2025-12-16/2025-12-16.1.md:2250`: "The user going through the Explorer should have to worry fairly little about the veracity of what they explore, **except in the Knowledge Sources view**." This came with the refusal of per-edge provenance as "visual information overload" (`:2242`). Against it stand the owner's ask at `:1337` that the Explorer "**show me** where it is getting its information from", and today's rule that what is hidden is said wherever it is hidden. The fork is between placing epistemic signals in a dedicated view and placing them where the reader is looking.
2. **The price of the tool shapes how much the agent asks.** The case for autonomy is repeatedly the owner's billing. At `2025-12-11/2025-12-11.1.md:541`: "I get charged per user prompt rather than per token, so asking for only the commit message is somewhat non-economical". See also `2025-12-18/2025-12-18.1.md:855`, `:2075` and `2025-12-19/2025-12-19.2.md:567` ("I am at 94% of monthly prompt usage"). How often to check back in was decided partly by a pricing model, not by design. The harness has since changed.
3. **Is the core a map or a query?** At `2025-12-18/2025-12-18.3.md:166` the Pathfinder "may be more foundational than the Local Map". The Local Map was, the same week, "the most valuable part" (`2025-12-16/2025-12-16.1.md:1339`). If a question asked from one point to another is the core, the question of how many views changes shape.
4. **Code shaped for agents.** The tech-debt check flags files over 1000 lines partly because they are "files that will struggle to intake LLM-driven edits" (`2025-12-17/2025-12-17.3.md:976`). In the same message: "Some we will need to ignore". This may pull against "never exclude a troublesome path". The product's architecture is bent to its builders' limits.
## Not covered

- I did not read the CI-failure and summary-renumbering messages beyond their first lines (listed in the coverage table).
- Pasted third-party texts (the NotebookLM transcripts and the Gemini security report) were skimmed, not read. They are not the owner's words.
- I did not compare items against documents of today beyond the hints in the brief.
