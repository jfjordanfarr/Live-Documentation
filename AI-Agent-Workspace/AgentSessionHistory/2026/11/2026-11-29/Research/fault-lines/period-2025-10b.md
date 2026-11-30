# Fault lines: the owner's messages, 2025-10-25 to 2025-10-31

A reader's report of 2026-11-29, historical, made for the fault-lines map. The product was then a VS Code extension ("Link-Aware Diagnostics"); MDMD was the owner's four-layer Markdown convention; SlopCop the link and symbol audits. Paths are under `AI-Agent-Workspace/AgentSessionHistory/2025/10/`, written as day folder and file, for example `2025-10-29/2025-10-29.md:4802`.

## Coverage

Each day file was indexed with `grep -n -E '^(jfjordanfarr|User|GitHub Copilot): '`. Every owner message's own sentences were read; pasted logs were skimmed by finding their closing fences; operational messages (summary steps, "continue", commit requests, rehydration requests) were read by their first lines only. Agent replies were read only to know what the owner was answering.

| Source | Read |
| --- | --- |
| `2025-10-25/2025-10-25.md` | Read in part: owner prose at 1-12, 503-621, 792-867, 1484-1561, 3776-3798, 4184-4252, 4530-4546, 4609-4637, 4886-4904, 5082, 5277, 5616, 6073-6147, 6370-6390. Lines 2303-3758 repeat 1-1796. 1812-2298 (test-runner bug) first lines only. |
| `2025-10-26/2025-10-26.md` | Read in part: 641, 1099-1102, 1308-1315, 1917-1929, 2151-2161, 2646, 3518, 3660-3718, 3916-3941, 4522-4524, 4923-4932, 5547-5556, 5976, 6167-6179, 6942, 7616. |
| `2025-10-27/2025-10-27.md` | Read in part: 849-866, 902, 1208-1376, 1657-1661, 2963-3016, 3113-3332, 3420, 5530-5576, 5711, 6003-6098, 6379, 6696, 6950-6966, 7426, 7576. 1-848 and 3366-5523 (summary and signal operations) first lines only. |
| `2025-10-28/2025-10-28.md` | Read in part: 523, 598-707, 1203-1228, 1402-1412, 1492, 1576-1630, 2003, 2933-3046, 4651, 5291, 6539-6563. 2209-4673 and 5973-6317 (test pastes) first lines only. |
| `2025-10-29/2025-10-29.md` | Read in part: 585-749, 1366-1385, 1502-1504, 2369, 2440-2452, 4632-4894, 5027, 5484-5593. 1672-4616 (Ollama debugging) first lines only. |
| `2025-10-30/2025-10-30.md` | Read in part: 246-254, 323-455, 525, 600-672, 1093, 1387, 1634, 2117, 2640, 3349-3355, 3491-3505, 4138-4140, 4306-4310, 4471-4597, 5147-5213, 5605, 6211, 6969, 8146, 8168. |
| `2025-10-31/2025-10-31.md` | Read in part: 447, 578-904 (the pasted OpenAI release skimmed), 1170, 1251-1253, 1478-1591, 2070-2087. |
| `Summarized/` for these days | Not used. |
| `2026/10/2026-10-09/Research/owner-scenarios-mined.md` | Searched only, for this period's dates; its items are repeated here only where they form a pair. |

Two of my searches piped `grep` into `awk` to filter by line range; no other commands were run.

## A. Pairs and runs

**A1. Standard Markdown, or our own enforced shape.**
- 2025-10-25, refusing an agent's added `<a id>` anchors: "whiiich I think is insane for us to assert that all markdown carries this. We can't enforce those kind of standards on our symbols, can we? I think that we should be building this to work with as much standard markdown as possible, _while also refining our own MDMD approach and tooling against each other iteratively as needed_." `2025-10-25/2025-10-25.md:6145`
- 2025-10-26: "I think that, for MDMD, we should be more comfortable being flexible and allowing renames of headings. For test fixtures that we want to stand in as representative examples of typical markdown, I can definitely understand disabling symbol-level intelligence there." `2025-10-26/2025-10-26.md:1102`
- 2025-10-30, after capabilities were written as bullets: "Anything which we can consider akin to an "Exported Symbol" MUST take the form of a markdown header so that ALL PUBLIC SYMBOLS AND ASSETS CAN BE LINKED TO AND VERIFIED FOR THE ACCURACY OF THEIR LINKS" `2025-10-30/2025-10-30.md:633`; yet on front matter: "Is it possible that we're going to step on toes with the frontmatter requirement?" `2025-10-30/2025-10-30.md:525`
- For the product: "MDMD is a convenient convention -- a structure emergent of good configuration of our available tooling -- not a constant in the VS Code Extension we're building itself." `2025-10-30/2025-10-30.md:3349`
- Earlier doubt: "Hmm, perhaps beginning at markdown was foolhardy on my part? [...] (is the markdown header assumption one that must be challenged?)" `2025-10-25/2025-10-25.md:4896`. Five days later headings were mandatory.

**A2. Test fixtures: "typical markdown" left alone, or brought to compliance.**
- 2025-10-26: fixtures as "representative examples of typical markdown" exempt (A1); "0. Create or update ignore list for symbol correspondence to ensure that test fixtures are not required to adhere to the constraint." `2025-10-26/2025-10-26.md:6171`
- 2025-10-27: "I say we tighten the simple workspace towards compliance and, if necessary, relax constraints or broaden detection patterns gently to make a reasonable set of markdown retain functionality (favoring more edits to markdown than edits to code) ." `2025-10-27/2025-10-27.md:6379`, after asking to run the audits on fixtures (`:6092`). Fixtures meant to imitate other people's code were edited to obey this workspace's rules.

**A3. Docs and code: two kinds, or one plaintext.** One message argues both sides.
- 2025-10-30, after nine Layer 3 docs failed the audit: "Ah. Okay, so our problem derives, foundationally, from our choice to distinguish docs and code as different things. A choice with benefits too, but one I remember arguing about this some days ago. [...] now I wonder if we're going to need to break and re-heal a few bones in our design." `2025-10-30/2025-10-30.md:4516`
- Same message: "At the same time, I hear myself touting the idea of removing the conceptual barrier between code and docs and immediately describing a pattern in which it would be very very difficult to perform AST-like functionality with a high degree of certainty unless I were enforcing some standards **like MarkDown links**! The rubber hits the road and _something_ has to be programmatically correct. Hmmm...." `:4518`
- Earlier, docs as a second source of truth through a two-way docstring bridge: "starting off from the docs they modified as the new source of truth." `2025-10-26/2025-10-26.md:4930`

**A4. "Live docs": core or not.**
- 2025-10-29, on a proposal to sync with issue trackers: "I'm thinking more broadly about the possibility of documentation with live/hydrated components." `2025-10-29/2025-10-29.md:4768`; then "Live docs is great, but is that core to the mission? You see me arguing with myself here because we're now at about the upper limit of our initial vision." `:4806`
- 2025-10-30: "what the core underlying draw of my desired live documentation format, MDMD, is." `2025-10-30/2025-10-30.md:248`. The product now carries the name questioned that day.

**A5. Whole and right, or the useful intermediate.**
- 2025-10-27, declining traceability back to chat: "Compelling, but a lot to build and the road between not doing it and it getting done is littered with surprisingly unuseful intermediates." `2025-10-27/2025-10-27.md:6055`
- 2025-10-28, accepting a substitute: "I do think that it is premature to do T060 _as written_. I think that writing test fixtures that are representative is a fair substitute." `2025-10-28/2025-10-28.md:2999`
- 2025-10-30, refusing the agent's two short-term unblocks: "Neither. We aim build the thing we want to build, correctly, once. [...] We need to build the correct thing is what we need to do." `2025-10-30/2025-10-30.md:4585`; and "So why not just build the glob-to-glob rule engine and allow ourselves and the consumers of our tooling to experiment freely and find ways that _they_ want to enforce correctness in _their_ workspace?" `:4581`. Built next ("Agreed; You are clear to implement with high agency" `:5213`).

**A6. Ground truth for the benchmark: real ASTs, or fixtures we wrote.** (Doubt at the end.)
- 2025-10-31: "Or working our way up with self-authored test fixtures of increasing nontriviality." `2025-10-31/2025-10-31.md:785`; "It would be quite the pie in the face. On the other hand, perhaps (unpublished) pie-in-the-face embarrassing false positives/false negatives will be the stress test our own tooling's efficacy. Failures are the best places for enduring learning. Alas. You see me waffling on this because it's a tough decision to get right." `:787`
- Same day, on a 2-fixture report: "I feel like, before we try to increase those benchmark scores (which was the impulse I _immediately_ felt), we should try to get a broader census of how our system actually performs. I used to be a bioinformatician and published in Neuron -- I like to be a little more statistically certain." `:1551`
- Agent (context): fixtures are made ``with `expected.json`/`inferred.json` `` `:1560`, and ``today’s `astAccuracy` fixture just compares pre-baked JSON and doesn’t invoke an LLM at all.`` `:880`. Owner: "Ah! Okay, I'm up to speed again; that makes perfect sense." `:890`; "THIS. I hadn't voiced this idea yet and you arrived at it anyway. That is a very strong signal that it's parsimonious and right." `:1579`
- The owner then pasted a report in which TypeScript, C, Python and Rust each scored 2 TP, 1 FP, 1 FN, 66.7% (`:2041`-2044) and wrote "Looks excellent." `:2072`. Agent: "curated expected vs inferred edge sets" `:2079`. Doubt: I did not open the fixture files, so whether the inferred side came from the analyser rests on the agent's words.

**A7. The workspace as the universe, or cloud inference in CI.**
- 2025-10-29: "We open ourselves up to the world wide web by default and we open ourselves up to trouble trouble trouble." `2025-10-29/2025-10-29.md:4802`; "_the workspace is the entire universe_! There is nothing salient to developing this software that we cannot get from inside this workspace!" `:4804`
- Same day: "Probably can't run in CI unless we get a lot of free requests from Github Models (but that is an option if we need it on CICD pipelines" `:656`; 2025-10-31: "(We can undoubtedly find ways to get LLM inference during tests, but it will come in the form of cloud inference of some kind)." `2025-10-31/2025-10-31.md:795`

**A8. Every public symbol documented, against excess documentation as a liability.**
- 2025-10-25: "It will be a pain in the @$$ getting the lint to zero, but it will also incentivize... get this.... **downsizing**! If docs are code, and _excess_ code is a liability rather than an asset, we must therefore conclude that _excess_ documentation is a liability rather than an asset." `2025-10-25/2025-10-25.md:4892`
- 2025-10-26: "The next big milestione I want us moving towards is this: "For every public symbol in our codebase, there must be at least one mention of it in an MDMD doc"." `2025-10-26/2025-10-26.md:3668`; "proceed to symbol coverage 100% with edits and exclusion rules" `:6942`
- 2025-10-28, on duplicated docs: "For now, let's let this idea simmer in the background, not acted upon just yet." `2025-10-28/2025-10-28.md:1224`

**A9. Which record wins: chat-mined signals or the docs.**
- 2025-10-27, starting per-day, per-layer signal files mined from chat: "Wait wait wait holy sh*t wait. [...] Why don't we do this for every day, for every layer of MDMD?" `2025-10-27/2025-10-27.md:3275`; the aggregates "**will** become part of the overall programmatically-correct lattice of documentation that we're building." `:5538`
- Then: "I like that, but I worry that the MDMD might be less updated than the aggregate census? Which do we choose to trust when there's a divergence?" `:6059`. Only the agent answered (`:6065`).
- Then: ``Prep a commit that excludes the new MDMD signal files and the MDMD-Signals directory (or place `MDMD-Signals/` under gitignore)`` `:7426`; 2025-10-28: "I'm thinking that these aggregates are overenriched and may be so processed that the raw signal they try to amplify has been made somewhat choppy due to overfiltering." `2025-10-28/2025-10-28.md:598`

**A10. Who decides: PM forks against lead-developer debugging.**
- "know that I am taking on the role of PM. You are lead developer. If you have roadblocks or design-related forks in the road that need my attention, feel free to pause development and raise those questions." `2025-10-26/2025-10-26.md:3941`
- 2025-10-29, the agent asked whether a failing ripple test should get its edge from LSP indexing, another LLM call, or "an explicit fixture link so the test stops depending on inference" (`2025-10-29/2025-10-29.md:2448`). Owner: "You're lead developer. I expect you to debug this. If there is a decision that you need a PM for (me), a true fork in the road decision or true impassable roadblock, I'm here for it, but if it's debugging the software you wrote? No" `:2452`. Whether a test may rest on inference was treated as debugging.
- 2025-10-30, the doc format handed over: "Tell me what you see and how you want to see it. [...] How do **you** want to help yourself, given the broad mandates of MDMD?" `2025-10-30/2025-10-30.md:414`; "Please make the changes necessary to make it so." `:455`. The same day the owner overruled the agent (A5).

**A11. One gate, or several stages.**
- 2025-10-28: "Why do we have a separate npm verification for fixtures and our codebase/docs? [...] should that not all occur as a result of the same npm command? If not, why not?" `2025-10-28/2025-10-28.md:655`; ``Does c-check have to reimplement what `safe-commit` or `npm run verify` do? If so, why?`` `:1412`
- Against: ``Or perhaps we save that as its own command, `benchmark`, knowing that a `npm run benchmark:*` command is slow and takes a while to run due to LLM calls?`` `2025-10-29/2025-10-29.md:642`; ``Even then, `npm run safe:commit` has grown to be a rather time-consuming process in its own right.`` `2025-10-31/2025-10-31.md:795`

## B. Strong single statements

**Who it is for (themes 10, 17)**
- "we're trying to make it so Github Copilot can, through excellent specification, create a true enhancement on its own functionality." `2025-10-25/2025-10-25.md:4202`
- "The primary consumer of the outputs of our tooling are LLMs! I think that we need to put some very pioneering focus into returning our results in mutually-human-and-LLM-readable formats like Markdown charts or ASCII art diagrams" `2025-10-29/2025-10-29.md:4858`
- "Like I said before, this system is designed to be maximally useful to **you**." `2025-10-30/2025-10-30.md:455`; "This tooling is, in so many ways, about helping you." `2025-10-31/2025-10-31.md:781`
- "MDMD is a thing that one and only one person uses right now, and that's me. [...] But what is the _user surface_ for that?" `2025-10-29/2025-10-29.md:4651`
- "I feel like our current workspace is chock full of exemplary _ingredients_ and no cohesive central _product_, perhaps?" `2025-10-29/2025-10-29.md:4718`
- "("Value proposition" deserving of scare quotes -- I'd never charge a dime -- this is all open source)" `2025-10-31/2025-10-31.md:628`

**What it must or must not do (themes 4, 5, 13)**
- "At first, we provide you with a fair bit of intelligence (with some false positives/false negatives) but require **no workspace/documentation contract changes** at all." `2025-10-29/2025-10-29.md:5550`
- "I want brownfield projects to be able to have a good chunk of their documentation generated procedurally by our tooling if they so request it." `2025-10-29/2025-10-29.md:5556`
- On sending code to a model: "We've talked about this in our early spec-kit docs. We let the user choose upfront." `2025-10-29/2025-10-29.md:652`
- "as much as possible, we do not want to have to build any actual separate compilers, and wish to lean on solved problems and ergonomics where they exist" `2025-10-25/2025-10-25.md:4544`
- "so long as we have really good verification of markdown links (including the presence or absence of a header that is being specifically directed to _in_ a markdown file), we have a really good _proxy_ for the completed product." `2025-10-25/2025-10-25.md:792`

**LLMs in the loop (theme 5)**
- Of three next options the owner chose the two LLM ones (Analyze with AI; LLM ingestion "from dry-run to live data", `2025-10-26/2025-10-26.md:1311`): "I want you to worry about priority 1 and priority 3." `:1313`
- "I still want to see ollama getting engaged so we can really test what we're building here." `2025-10-29/2025-10-29.md:1366`; "We need to figure out what the LLM is doing and saying rather than keep increasing timeouts." `:2369`

**How the work is done (themes 9, 14, 15)**
- "I try to avoid having folks take my word for things, and rely a lot on capturing measurements and sharing them. I was once a life scientist." `2025-10-26/2025-10-26.md:3926`
- "Much of how I approach building a new process is to, myself, do it manually once or twice. Then I take that common sense I employed and automate it." `2025-10-30/2025-10-30.md:378`; "Once we have documented conventions that we love, then we start turning those conventions into programmatically enforced conventions." `2025-10-30/2025-10-30.md:347`
- Autonomy as training data: "the longer you can go without user intervention (so long as you don't _need_ user/PM intervention/help), the better the training data you create for future Github Copilot versions" `2025-10-29/2025-10-29.md:749`

**User dials (theme 8)**
- "what functionalities (especially common configuration setups) we could offer users, and the underlying dials (which users can themselves turn) which make it happen?" `2025-10-29/2025-10-29.md:4716`
- On config defaults: "We'll have to feel that one out for the most part." `2025-10-25/2025-10-25.md:4900`

**IDs and layer types (theme 13)**
- ""Capability"! What a wonderful word choice! Ah, I quite like that! CapabilityID -> RequirementID -> ComponentID -> ...implementation... file... name?" `2025-10-30/2025-10-30.md:455`. Led to `CAP-###`, `REQ-###`, `COMP-###`, `IMP-###` headings (agent, `:629`), whose slugs then broke links (`:4306`). The 2026 guide says "no ID schemes".
- "I am still not sure whether I want layers to have different types, but hopefully you can see what I'm at least _thinking about_." `2025-10-30/2025-10-30.md:428`

**Scope narrowed**
- "Maybe. Every extension and its dog wants to provide checklists." `2025-10-29/2025-10-29.md:4867`; "Telemetry is almost certainly going to be a big long scope creeping story of its own." `2025-10-31/2025-10-31.md:803`

**Self-corrections**
- "No sweat. Okay, it looks like I've been asking a bit too much." `2025-10-27/2025-10-27.md:5530`
- "Apologies for my waffling, I appreciate the route you took." `2025-10-28/2025-10-28.md:3022`
- "Maybe? I'm still kind of ideating in this space and am not confident that I know what I want just yet?" `2025-10-27/2025-10-27.md:6063`

## C. Questions that returned

- **C1. Symbols as list bullets.** Answered the same way three times because the agent kept returning to bullets: "You're writing yourself into a corner by having symbols be single bullets in bulleted lists." `2025-10-26/2025-10-26.md:5556`; "I explicitly asked that we abandon the approach of relegating symbols to bullets in lists [...] Stop using bulleted list elements as symbols." `2025-10-27/2025-10-27.md:1210`; again `2025-10-30/2025-10-30.md:610`.
- **C2. Does the tool write into the user's files?** A two-way docstring bridge (`2025-10-26/2025-10-26.md:4930`), then: "Is it smarter to simply keep the extension [...] lean and focused on workspace intelligence -- read and no write (except for its little knowledge graph)" `2025-10-29/2025-10-29.md:5486`, answered with tiered adoption (`:5550`), not with read or write. The bridge was ranked second to benchmarks on 2025-10-31 (`2025-10-31/2025-10-31.md:628`).
- **C3. Chat signals or docs when they disagree** (A9), `2025-10-27/2025-10-27.md:6059`: only the agent answered.
- **C4. Coexist with existing autodoc formats or replace them?** "Do we want to live alongside others or be a mutaully exclusive option relative to them?" `2025-10-29/2025-10-29.md:4716`. The agent said coexist; the owner moved on.
- **C5. Which product, under which name.** "In that case, maybe "SlopCop" is a better name? [...] ...and which are we really trying to build here?" `2025-10-29/2025-10-29.md:5486`. Left open; the next message took up adoption tiers.
- **C6. When the system engages.** "(every file edit? At the end of every round of file edits in an LLM response? Does copilot have to call it as an LLM tool/terminal command here in the workspace or is there a way to get VS Code to fire off some kind of hook" `2025-10-28/2025-10-28.md:6546`. Not answered in this period.
- **C7. Fixtures healed and broken at test time.** Agreed on 2025-10-27 (`2025-10-27/2025-10-27.md:6966`, after "Tricky to decide what parts of our system we decide to allow to modify at test/runtime" `:6952`), and raised again: "I thought we were going to setup integration tests where we would copy fixtures in and mess them up in there [...] It's odd to me that they would still be accruing those comment edits." `2025-10-29/2025-10-29.md:1504`

## D. Tensions the theme list lacks

1. **Exclusions to reach green, against "never exclude a troublesome path".** The owner asked for a fixture ignore list (`2025-10-26/2025-10-26.md:6171`) and "100% with edits and exclusion rules" (`:6942`). The 2026 guide forbids excluding a troublesome path to get a pass. Where an exemption for code standing in for other people's ends and hiding begins is the line.
2. **Benchmarks graded against pairs we made** (A6). On one day the owner wanted to be "a little more statistically certain" and accepted four fixtures with identical scores from curated expected and inferred files: an early form of what became "nothing grades itself".
3. **The agent as user and beneficiary.** The tool helps Copilot, docs are "maximally useful to **you**", and long autonomous runs are valued as training data (B). That is a different purpose from a person keeping their grasp of their own software, and doc shapes chosen for the agent may not suit a person.
4. **Coverage gates generating documentation** (A8): a rule that every export be documented, beside a belief that excess documentation is a liability.
5. **Chat history as a source of facts** (A9): vision meant to "bubble up" out of chats (`2025-10-27/2025-10-27.md:6003`) and join the verified lattice, then kept out of git.
6. **Tests that rest on inference** (A10): an integration test seems to have needed an edge only LLM inference supplied; never decided as design.
7. **One person's convention as the reference.** "one and only one person uses" MDMD, yet fixtures were bent toward it (A2) and the rule engine was built so MDMD could be recreated by configuration (`2025-10-30/2025-10-30.md:248`): the general product is measured against the owner's own shape.

## Not covered

- Agent replies beyond context; pasted logs and the pasted OpenAI release beyond a skim; the morning summary and signal-extraction operations; the SQLite, test-runner and Ollama debugging threads (owner prose read, logs not).
- The fixture files behind A6 and the docs the agent edited.
