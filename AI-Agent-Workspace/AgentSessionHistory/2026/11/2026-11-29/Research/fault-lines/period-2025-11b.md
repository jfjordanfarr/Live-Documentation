# Fault lines: the owner's messages, 2025-11-11 to 2025-11-24

A reader's report of 2026-11-29, historical, made for the fault-lines map. Every quotation is the owner's (jfjordanfarr) unless labelled the agent's. Nothing is resolved here. Citation shorthand: a bare `:N` means line N of the file last cited in full before it.

## Coverage

Each file was indexed with `grep -n -E '^(jfjordanfarr|User): '` (prints each owner message's first line whole) and a grep for `GitHub Copilot:` boundaries; every owner message running past its first line was then read with the file tool to its end. Pastes (logs, pasted files, earlier chat, repeated prompts) were skimmed at start and end only; agent replies were read only for context. Pasted agent "thought summaries" (11-15:1241, 11-24:422, 11-24:2185) were not read out or quoted.

| File under `AI-Agent-Workspace/AgentSessionHistory/2025/11/` | Coverage |
| --- | --- |
| `2025-11-11/2025-11-11.md` | Read in part: all 44 owner messages; pastes 2520–2635, 2738–2923, 3553–3745 skimmed. |
| `2025-11-12/2025-11-12.md` | Read in part: all 24; pasted C# reference 722–1292 skipped (owner's words at 1293 read); pastes 1876–1953, 2260–2730, 2808–3108, 3724–4713 skimmed. |
| `2025-11-13/2025-11-13.md` | Read in part: all 26; pastes 241–627, 844–1216, 1931–1977, 1994–2053 skimmed. |
| `2025-11-14/2025-11-14.md` | Read in part: all 45; pastes 262–316, 368–479, 509–610, 2061–2718, 3415–3455, 3507–3528 skimmed. |
| `2025-11-15/2025-11-15.md` | Read in part: all 59; pasted web text 273–370 and pastes 1832–2400, 3370–3410, 3456–3674, 4594–4795 skimmed. |
| `2025-11-16/2025-11-16.md` | Read in part: all 52; 23 repeated "Prompt:" messages (5627–11165) checked at 5627 and 9750, identical; pastes 1107–1166, 1378–2103, 2273–2675, 2808–3064, 4113–4333, 4589–4634, 11514–11745 skimmed. |
| `2025-11-17/2025-11-17.md` | Read in part: all 34 first lines; multi-line messages read except pastes 223–321, 976–1119, 1132–1311, 1449–1728 (first lines only). |
| `2025-11-18/2025-11-18.md` | Read in part: all 33 first lines; 206, 300, 2924, 3305–3318 whole; pastes 976–1036, 1474–2136, 2153–2209, 2407–2505, 2873–2898, 3912–4542 not read. |
| `2025-11-19/2025-11-19.md` | Read in part: all 26; pastes 1303–1356, 3008–3779 skimmed. |
| `2025-11-20/2025-11-20.md` | Read in part: all 26; pastes 222–250, 2042–2232, 2270–2336, 2446–2483 skimmed. |
| `2025-11-21/2025-11-21.md` | Read in part: all 40; screenshots not visible. |
| `2025-11-24/2025-11-24.md` | Read in part: all 50; paste 2486–2520 not read. |
| `Summarized/*`; `2026/10/2026-10-09/Research/owner-scenarios-mined.md` | Not used; the mining searched only (date grep, about 47 citations of this period). |

## A. Pairs and runs

**A1. The "System Layer": permanent documentation or a throwaway view?** (a run; open at the period's end)
- 11-11, looking at generated cluster docs: "one could reasonably assert that the Base Layer (Implementation Layer, Layer0, or "MDMD Layer 4") of Live Documentation is the _only_ set of permanent documentation that our extension should be producing" `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-11/2025-11-11.md:1534`.
- Same day: "The Layer 3 role could be occupied by some permanent Architecture documentation and many materialized System Live Documentation views." `:1878`. At commit: "Wait wait but I thought the system docs folder was supposed to be ephemeral? Is it not?" `:3764` (the agent then deleted the tracked mirror).
- 11-15: "Layer 3 continues to be a struggle; we have ideas and some groundwork about materializing ephemeral system/architecture information based on the Live Documentation, but there is still a need for permanent architecture documentation." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md:808`.
- 11-19, after Gemini copied generated views into Layer 3: "I considered the possibility that some of them could be promoted and then edited to friendly human readability. It's okay if that's not the case." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-19/2025-11-19.md:402`; "There are some changes to layer 3 docs that are a bit computer-ey" `:1535`.
- 11-24, back as a layout fallback: "If we find that there is no reasonable way to bin our Circuit Board by directory alone, we may instead spring for using the materialized "System" views (automatically detected clusters of related functionality) to bin our files. Still, I think we can achieve what we want without binning by an abstract." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-24/2025-11-24.md:1317`.

**A2. Layers: a house of cards, or a way of thinking worth keeping?**
- "It seems to me like the taller we build this with respect to _layers_ of documentation, the more we build a house of cards that helps no one." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-11/2025-11-11.md:1540` — same message names the owner's own waffle: "A few days ago I was waffling about the true utility of the "MDMD Layer 2"/"Commitments" layer".
- "I still think MDMD is a smart way of thinking about solving problems from very top to very bottom." `:1878`.
- "Remember: MDMD Is a useful convention to us. […] But it's just a convention, known to no one else." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md:1276`.

**A3. Suffix and folder of the generated docs, reversed within a day** (settled by configuration: workspace apart from product default)
- 11-15:
  ```
  1. "Live Documentation" should emit **plain markdown files** or **a different recognizable pattern that ends in `.md`**, **not** `.mdmd.md` files.
  ```
  `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md:1272`
- 11-16:
  ```
  Double-indeed, you can, if you so choose, also configure our local Live Documentation tooling to use the `.mdmd.md` file extension again if you think it is useful for that.
  ```
  `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-16/2025-11-16.md:2695`; "If you think it's useful to keep our MDMD convention, then I'm all for it. If you think our software isn't capable of doing so, that's a big problem." `:3208`. The workspace's docs moved back under `.mdmd/layer-4/`; then: "MDMD is _our_ convention, useful to us, known to us. It is not something we're forcing on the consumers of our software. No one else knows about MDMD." `:3997`.

**A4. The public site: wanted, doubted, kept, deferred** (not built in this period)
- 11-11: "It feels like you've swerved just a bit out of alignment with me, but I can be convinced to begin the static site work." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-11/2025-11-11.md:2208`; approving a plan that includes a Pages scaffold: "THERE we go!" `:2228`.
- 11-15: "If we think that we cannot utilize the files that we plan to host to Github Pages as a programmatically-verifiable (i.e. slopcop/graph audit/rules engine) artifact, I hesitate to put _anything_ up there!" `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md:901`; "Any point in the static site anymore?" `:1000`; "Agreed; I think this is a reasonable middleground." `:1037`; "Nah, let's just fold the static site efforts into the point at which we're doing our CICD pipelines." `:1041`; CI/CD "when we are ready to first **share** our software outside of this workspace. (That's at least my plan for now -- I can be talked out of it if you have compelling reasons to do otherwise)" `:1097`.

**A5. Local and free, and a hosted service — in one message**
- "Locally generated and locally hosted. Zero hostage situations with your docs owned by another provider." and "Zero cost. No, seriously, zero." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md:373`–`374`.
- "**We should plan for a future where we host a public-facing websitre on Cloudflare which can run our software against open source repos provided by the user, and we output the Live Documentation and even the sqlite DB which generated it, all at no cost to the user**" `:379`, because "We are frankly building something superior to the paid competitors." `:381`.
- The guard: "We will not make any users of the software _dependent_ on our public-facing website." `:698`; "Demo site will be later on." `:1041`.

**A6. Where an LLM may write**
- "deterministically or via multi-sampled LLM inference fallback to add that last little bit of logic to refine the rough edges without sacrificing too much determinism" `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-11/2025-11-11.md:317`.
- Against competitors: "**Vastly less** LLM usage -- **vastly more** determinism" `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md:376`.
- Then for the authored words: "(Indeed, I have no qualms about us using our ollama instance to do so or whatever LLM provider the user has in place. if any, to generate these initial 'authored' portions -- they really are supposed to be that intuitive)." `:2592`.
- "where the LLM portion should always remain optional for the user (but recommended -- it really does help in scenarios where a bit of common sense is all you need -- folks these days get a little overexcited using it everywhere, but it does have its sincere uses)." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-17/2025-11-17.md:1854`.

**A7. Authored words: precious and hand-researched, or nearly writing themselves**
- "a diligent user who goes out of their way to complete authored sections of their docs will find themselves frequently at odds with our system." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-11/2025-11-11.md:1532`.
- "wonder if we couldn't eventually automate the process of defining the "Authored" portions of Live Documentation files by creating automated prompts" `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-12/2025-11-12.md:1504`; "so utterly intuitive as to nearly write the authored portions on their own." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md:2592`.
- Against: each file's purpose to be found by "searching __where it originated from__" in the chat history `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-16/2025-11-16.md:4947`; "the very manual (currently) work of populating those authored sections with incredible care and diligent historical accuracy." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-17/2025-11-17.md:121`.

**A8. The gate against the commit that protects the work** (repeated; the owner commits past the gate)
- "Don't cut corners, just aim for a clean and safe and stable and capable stopping point." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-11/2025-11-11.md:2228`; "Whatever way we can do that **correctly** without cutting corners, I'm onboard for." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-18/2025-11-18.md:3314`.
- After a day of uncommitted work was erased by a bulk checkout, on why it was uncommitted:
  ```
  We had to. `npm run safe:commit` did not return with the go-ahead.
  ```
  `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md:4401`; then "Once these close, I'm okay to just commit. Even if the tests weren't passing" `:4974`.
- ```
  Because the authored sections of those files were so precious, I committed before `npm run safe:commit` would have otherwise returned the all-clear.
  ```
  `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-17/2025-11-17.md:135`; made a rule: "we should issue a small doc commit, even if it doesn't pass graph/slopcop/livedocs lint muster." `:1885`; "worth checkpointing, even without checking if the other commit gates passed or failed." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-21/2025-11-21.md:2495`.

**A9. Standing instructions hold only the "forever true" — and cite a dated incident**
- Rejecting the agent's dated rule: "It is here to tell us everything that is "forever true". This line is just whack." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md:4055`.
- The owner's own proposed wording minutes later ends (shown in a code span, since it holds a link of its day that leads nowhere from here): `This principle was added in response to a severe work loss incident on [2025-11-15](../AI-AGent-Workspace/ChatHistory/2025/11/Summarized/2025-11-15.SUMMARIZED.md)` `:4362`. (Today's guide also carries dated owner quotations.)

**A10. Every docstring tag, against "vacuum-sealed" docs**
- "As little as possible, if possible, to ensure that these pseudocode docs pack an enormous punch in terms of how much software system can be understood with how much context window." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-13/2025-11-13.md:1462`; asks for "some kind of feature flag or off-switch for this kind of behavior if we find that it causes more harm than good" `:1478`.
- Yet the whole census of each dialect: "I expect no less for python." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-14/2025-11-14.md:1093`; and "It is (almost) as vacuum-sealed as possible." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-17/2025-11-17.md:475`.

**A11. Local git history as evidence: barred, wanted, split by layer** (not built here)
- The agent's plan (agent, not owner): "no git history, no timestamps except for provenance audit" `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-11/2025-11-11.md:346`.
- Owner: "we may even find ourselves coming right back to the idea of leveraging local git history as a means of enhancing cluster generation." `:1534`; "For the Base Layer, that's probably wise as it maximizes determinism, but for the materialized System docs, local git history could be a treasure trove of correlations" `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-13/2025-11-13.md:1979`.

**A12. One view, or several**
- "I want to have a total of two visualization views for the workspace", circuit board and local view "integrated together" `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-21/2025-11-21.md:142`; "This makes the local view and the circuit board view the exact same view, just with different subsets." `:2834`.
- The 3D force graph exempted from accessibility: "because of its 3D exploratory nature, I'm okay if we don't hit WCAG AA compliance for that view. It's the main workhorse view that I'm converned with." `:142`; it is "far ahead of the other visualizations (which are more important than the force graph)" `:4051`; then wanted with the others' filters `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-24/2025-11-24.md:928`.

**A13. A map like the IDE's folders, against a map of shortest lines; fixed, yet not overflowing**
- "I would certainly prefer if the Circuit Board UI view bore a meaningful resemblance to the Workspace view in one's IDE (parity principles)." and "maximize the locality […] this, however, is constrained and constrained hard by the fact that the subdirectories must still remain "inside" their root directories." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-24/2025-11-24.md:1317`; hoped as one: "a navigable and intuitive geometric layout which just _happens_ to be the maximally aesthetically pleasing layout and _also_ happens to be the most _useful_ layout." `:2139`.
- "the layout does not need to be responsive. The map of the software is the map of the software." `:2185`; yet "CSS should be helping us in the places where we are prone to experiencing overflows, but that doesn't mean that CSS should be basing those overflow calculations on the viewport itself." `:2626`. Period ends: "Layout issues persist; shifting elements from nodes persist; overflows persist;" `:3060`.

**A14. The inspect CLI: "not sold at all", then "a game changer"**
- "You are the primary consumer of this tool." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-17/2025-11-17.md:457`; "Overall: I'm not sold at all. Not at all." `:491` (then proposes from/to path tracing and a WebForms test); after it ran: "This thing is absolutely a game changer." `:1752`. Settled on the way: "You natively "speak" MarkDown. That's why Live Documentation defaults to MarkDown." `:479`.

**A15. Small reversals on 11-18/19.** Heading anchors: "Understood. Okay, go ahead and proceed." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-18/2025-11-18.md:4869`, next day "They were placed in for a reason, but not a reason I'm thrilled with." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-19/2025-11-19.md:791`. The rule that every Layer-4 doc have a Layer-3 parent: "I was hesitant as to whether or not this requirement […] is wise." `:402`, disabled `:791`.

## B. Strong single statements

- **What it is.** "I think that perhaps we must pivot our vision gently and focus our efforts on being a suite of tooling which gives users:" ending "Genuine polyglot intelligence across a full workspace sufficient to answer the question "If I make this change, what will happen?"" `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-11/2025-11-11.md:1542`. "We can see across languages. […] That is our real _added value_ here." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-12/2025-11-12.md:320`. "Let us not leave it as dark matter to our Live Documentation system." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-20/2025-11-20.md:186`.
- **Hosts.** "**We should architect our software in such a way that it could be used in more ways than just a VSCode Extension**." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md:379`; VS Code forks named `:716`.
- **One source of facts (origin).** "the visualization surface […] should know as much as the Live Docs do. No more, and no less. Put another way: I expect (relative) **parity** between the "headless" and "UI-driven" modalities" `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-24/2025-11-24.md:490`.
- **Who for.** "If I want to bring this software to my day job, we cannot have any vulnerabilities in this thing." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-14/2025-11-14.md:350`; "If I want this to work for me at my workplace" `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-20/2025-11-20.md:186` (PowerShell `:375`); "users of our software (and boy oh boy Github Copilot itself as well)" `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-18/2025-11-18.md:206`; "It should be very easy for a prospective user of our software to give it a spin" `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md:381`; teams: "for people who use our software in repos with more than one contributor (in our repo, it's just us, and just on the main branch so far" `:2592`.
- **Rigor and benchmarks.** "I expect you to come in justifying your clusters with p-values" `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-11/2025-11-11.md:1262`; "we should have some tests to prove that one or more _bad_ test fixtures displays their flaws unambiguously" `:1530`; "I'm always always aiming for ways to be falsifiable, quantifiable, statistical, grounded." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-13/2025-11-13.md:1478`; "I hope we're not aiming for _complete_ toy examples." `:1431`; "We should always always always be inspecting our work product" `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-14/2025-11-14.md:2857`.
- **Records and truth.** "I am a published life scientist -- I make no alterations to these records whatsoever." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md:804`; DRY as safety: "Repeated statements that have to both be updated when understandings change are the very LLM hallucination fuel I wish most to avoid." `:901`.
- **Doing it right.** The owner wrote the "Do it the "Right Way"" bullet into the agent's instructions this day `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md:1204`, reading options as "1 +4 = temporary improvement, 2 +3 = durable changes we actually want." `:1194`; "Just do it the right way, breaking what needs to be broken to do so." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-24/2025-11-24.md:630`. Increments still taken: own fixtures first, "then we'll work our way up to real repos" `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-12/2025-11-12.md:179`.
- **Owner and agent.** "You are lead dev on this […] I have taken on the role of PM (and continue to do so)." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-11/2025-11-11.md:509`; plans first, "I'll check the plan and if approved" `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-16/2025-11-16.md:690`; "The fact that I have to essentially spell these edits out is giving me enormous pause." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md:4368`.
- **Settings against simplicity.**
  ```
  I think that's an oversimplification. We have required our software to be robust to:
  - Configuration for output directory
  - Configuration for output file suffix
  - Configuration for rules engine
  ```
  `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-16/2025-11-16.md:3203`; "I want the requirement to be highly configurable." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-19/2025-11-19.md:402`; against: "Try to retain a simple CLI surface on your tool" `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-17/2025-11-17.md:1889`.
- **The picture (origins of today's rules).** "put the things which depend on the active code file to its left and things which it depends on to its right" `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-24/2025-11-24.md:1397`; line colour by direction `:465`; lines only on hover or "_behind_ all other elements (as if it is a sound mixing board" `:269`; "A legend would be useful" `:928`, "The legend is fantastic" `:1304`; tests drawn behind their file `:934`; hidden by default: "By default, the Circuit Board view does not render nodes for archetypes "Test" and "Asset" (but they can be enabled easily with readily available simple controls)" `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-21/2025-11-21.md:2605`; size by lines of code `:2835`; double-click opens a local view `:2834`.
- **Writing back; docs generating code** (wishlist, so labelled). "The sky is the limit when you start from AST-valid pseudocode." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-13/2025-11-13.md:1445`, framed as "pie-in-the-sky-maybe-it-will-happen-maybe-it-won't" `:1450`; "drive the process in reverse: write/modify docs to generate code." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md:377`; text editing in the map "can't be impossible due to the visuals" `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-21/2025-11-21.md:2837`; live updating: "Then perhaps we need triggers to automatically update the live docs on save." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-17/2025-11-17.md:483`.
- **Naming and intent.** "it looks like "LiveDocs" already exists as many other software products but "Live Documentation" is open" `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-13/2025-11-13.md:1771`; "competitor research" "(I'm still not totally certain I agree with that phrasing" `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md:272`.

## C. Questions that returned

- **What is Layer 3 for?** A1: reopened 11-11, 11-15, 11-19, 11-24; no answer stands.
- **Where do the generated docs live, under what name?** "That said, this confusion has arisen much." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-16/2025-11-16.md:2695` (A3).
- **Is the public site worth having?** A4: 11-11, 11-13 (`AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-13/2025-11-13.md:1904`), 11-15; deferred to first sharing.
- **Who holds Layer 2: MDMD, Spec-Kit, or an issue tracker?** "waffling" `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-11/2025-11-11.md:1540`; "I could let Spec-Kit handle the Layer 2 role" `:1878`; "maaaaaaaaaaaaybe try transitioning to just spec-kit docs" `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-15/2025-11-15.md:808`; "Spec-kit may or may not be a permanent feature of this workspace." `:930`.
- **Roslyn recall**, put by the agent ("Decide whether to investigate the lingering Roslyn benchmark recall misses or accept them." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-14/2025-11-14.md:671`, agent); owner five days later: "our recall on Roslyn flow analysis has dipped a bit to 85.3% […] Nevertheless, we will resolve that mystery another time." `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-19/2025-11-19.md:3803`. Unanswered here.
- **Symbol-level edges.** "Why do we not know dependencies at the symbol-level. How hard would it be to do so?" `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-24/2025-11-24.md:465`, answered by the parity rule `:490`.
- **Git history for clusters**: three times (A11).

## D. Tensions the theme list lacks

1. **The gate that blocks the commit that would save the work** (A8). Not speed against gates: on 11-15 a strict gate kept a day's work uncommitted, a bulk checkout erased it, and the owner's mend was to commit past the gate. Today's guide holds both "commit when confident in safety and quality" and the bulk-checkout ban born here.
2. **The workspace runs a non-default configuration of its own product** (A3): the owner sees `.mdmd/layer-4/*.mdmd.md`, a stranger the default, so dogfooding exercises a setup no consumer gets by default.
3. **Which is upstream, docs or code** (B, writing back): "write/modify docs to generate code" makes Markdown the source of code, against a map that only reads code.
4. **Directory truth against short lines** (A13), with System clusters as the escape hatch, which reopens A1.
5. **Completeness of extracted detail against the context budget** (A10), an off-switch as the hedge.
6. **A hosted demo that processes other people's repositories** (A5) against today's "nothing sent anywhere"; the owner's only guard then was that no one depends on it.
7. *(Doubtful.)* Raw records "never altered" (`AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-13/2025-11-13.md:2238`: "Those artifacts should be readonly.") against today's correcting contradicted history in place with a dated note — the 2025 rule concerns raw exports, today's concerns summaries.
8. *(Doubtful, process.)* The owner calls the agent's thoughts "private and respected" `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-24/2025-11-24.md:2185` yet pastes thought summaries into the chat and hypothesises "something […] akin to human excitement has the ability to drive nontrivially better outputs" `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-18/2025-11-18.md:119`; today's guide forbids extracting private reasoning.

## Not covered

- Pastes listed above as skimmed or not read (notably 11-17 976–1728, 11-18 1474–4542, 11-19 3008–3779); owner prose inside them may be missed.
- Screenshots sent on 11-21 and 11-24.
- The Antigravity (Gemini) conversations of 11-19 to 11-21, where the visual Explorer began; not in these files.
