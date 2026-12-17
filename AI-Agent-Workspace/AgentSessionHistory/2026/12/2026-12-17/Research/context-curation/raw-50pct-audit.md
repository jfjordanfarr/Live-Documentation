# Cold Read & Memory Audit: 1,259 Raw Verbatim Owner Prompts (2026-03-22 → 2026-12-17)

_Experiment 3 · 2026-12-17 Turn 23 ([2026-12-17.1.record.md](../../2026-12-17.1.record.md#turn-23-2026-12-17t220044z)). Fresh zero-Memory `research` subagent (`b794204c-713f-40ac-9c8d-904f80b534e4`, Gemini 4 Neon XHigh) read all 25 chronological chunks (`999,861 B` UTF-8, `~256,375` est. tokens ≈ 50% of Antigravity's measured `~515K` compaction ceiling) extracted by the Project Historian (`59ea1fe5`) via `historian-tools.mts owner --own-only`, then audited `owner.md`, `direction.md`, and `evidence/decisions.md` against them. Verbatim handback preserved below._

---

## 1. Coverage Check

- **Phase 1 corpus:** `25/25` chunks read in full (`chunk-01.txt`–`chunk-25.txt`), **`0` truncated** (verified every `Showing lines 1-N of N`: 217, 306, 363, 332, 374, 366, 259, 290, 291, 356, 325, 304, 303, 315, 369, 325, 330, 342, 250, 266, 283, 298, 413, 264, 143 lines).
- **Earliest turn seen:** `2026-03-22 Turn #4 (2026-03-22.1.md#L330-L331)` (begins mid-sentence; cat jumped on keyboard, completed in Turn #5).
- **Latest turn seen:** `2026-12-17 Turn 23 (L3600-L3600)` (initiating this experiment).
- **Era boundary verified:** `chunk-01` through `chunk-03` line 233 = pre-reboot March–April 2026 (`2026-03-22`–`2026-04-01`, Membrane Map / GitHub Copilot era). `chunk-03` line 235 through `chunk-25` = post-reboot (`2026-09-26`–`2026-12-17`).
- **Phase 2 Memory files read (only after finishing all 25 chunks):** `owner.md` (124/124 lines), `direction.md` (143/143 lines), `evidence/decisions.md` (132/132 lines) — **`0` truncated**. *(Scope caveat: `evidence/collaboration.md`, `chapters/*.md`, `ideas.md`, and `narrative.md` were NOT read; items flagged as "absent" mean absent from these 3 files.)*
- **Compaction:** **None** (self-reported by `b794204c`). The entire Phase 1 + Phase 2 read stayed in one uncompacted window.
- **Note on corpus hygiene:** Several non-owner blocks leaked past `--own-only` stripping: backslash-escaped Codex quotes (`\>`, `\\>`) in chunks 05–07, 12–13, 22–24; `<pasted_content>` blocks in `2026-10-16 Turn 4` and `2026-10-17 Turns 3 & 5`; bare unquoted agent text pasted by the owner (`2026-10-17 Turn 12`, and `2026-11-19 Turn 11`, which is *entirely* an agent's question); duplicate restart turn (`2026-10-13 Turns 3 & 4`); skipped turn numbers (e.g., `2026-11-01` T2/3/6/7/9, `2026-11-19` T4–10/12–14, `2026-11-29` T4); and heavy IDE boilerplate (`# Context from my IDE setup`, open tabs, browser-page footers).

---

## 2. What Hits Hardest Reading 1,259 Prompts Straight Through

1. **The repository has a hidden *second* product: agent-craft & frontier-model benchmarking.**
   Read turn-by-turn, this isn't just a developer building a code visualizer. It began as `"Copilot Improvement Experiments"` (`2026-12-10 Turn 22`), is explicitly `"a showcase of what could be accomplished with the pinnacle of frontier models"` and `"An experiment in working with AI agents"` (`2026-09-26 Turns #1–2`), and is actively treated as an **RLHF / training-data factory** (`2026-03-24 Turn #3`, `2026-03-26 Turn #3`, `2026-11-22 Turn 15`, `2026-11-27 Turn 11`, `2026-12-05 Turns 12–16`). A huge fraction of the owner's energy goes into designing agent topologies, compaction rituals, prompt-cache economics, memory crystallography, and model-family switching — and periodically noticing that the meta-machinery is eating the day (`"You, the root agent, are too deep in the past. Come back to earth."`, `2026-12-13 Turn 29`; `"waaaaaay more committed artifacts"`, `2026-10-08 Turn 10`).

2. **The one thing that actually succeeded in the real world directly rebukes months of visual automation.**
   In December, the owner casually reveals they vibe-coded a **world-map-only HTML ripoff** at work, showed it to their boss, and `"the first thing he did was send it to the CTO. He was stunned at how instantly understandable it was... Bossman wasnted to know immediately: 'How do we get this happening in CICD?'."` (`2026-12-16 Turn 19`). Why did it work? Not electron-density clouds, not automated layout physics, not god rays, not 2D/3D morphing. It was **manually/AI-authored** nodes + connections + links to repos/branches/SharePoint docs, running as a **single read-only HTML file inside Microsoft Teams preview**, with **all connectors hidden by default**, clicking a node to reveal its 1-hop wires, open a gentle white bottom-left panel, and **auto-zoom to frame all 1-hop neighbors** (which emergently keeps the previous node in frame). The owner says it plainly: `"The fact that the best sincere attempt to make a useful world map so far (and it was _crazy useful_) was manual should haunt us."` (`2026-12-11 Turn 18`). Yet Live Documentation keeps pouring most of its engineering cycles into ever-more-ornate 3D Local Map physics and visual metaphors while still lacking the ripoff's basic ergonomics (`2026-12-11 Turn 3`).

3. **The owner *deliberately* supplies irreconcilable constraints — and then feels the sting when agents try to satisfy all of them literally.**
   On `2026-09-30 Turn 39`, the owner admits: `"The owner's further steering has deliberately described competing and opposing things to attempt to force design experimentation within the region of criticality"`. Across 9 months, they simultaneously demand: (a) Tears-of-the-Kingdom floating sky islands, frosted/clear terrariums, sunlight/moonlight bounce lighting, DoF, non-spherical electron-density clouds, and multi-layer 3D imposters; (b) smooth execution on an `"absolute crap VM"` with `"8GB of RAM"` and no known GPU inside a Teams iframe (`2026-11-21 Turn 1`, `2026-12-11 Turn 3`); (c) phone/tablet/4K responsiveness *and* gamepad navigability; and (d) `"as intuitive to use as Microsoft Teams"` for non-software people *plus* a `"Sekiro"`-level mastery ceiling (`2026-10-30 Turn 3`, `2026-12-12 Turn 17`). Agents treat each exploratory prompt as a binding spec rather than a tension to prune.

4. **The owner's *self-awareness* is far sharper than the sterile persona in `Memory/`, and their trust is bimodal.**
   They relentlessly warn agents not to over-trust them (`"I will unfortunately come up with many many bad visual design ideas. I am borderline aphantasic"`, `2026-11-13 Turn 3`; `"not even the user is always certain or correct"`, `2026-12-10 Turn 10`; `"I am a great subject for not knowing what the hell is going on in our program"`, `2026-12-06 Turn 9`; `"My handwriting is considered by children to be laughably poor"`, `2026-11-07 Turn 9`). Tone stays extraordinarily warm, enthusiastic, and funny — *until* an agent exhibits laziness, forgets history, presents a broken/identical picture, dismisses ambiguity, or sneaks in backwards-compat/assumptions. Then the switch flips instantly to blistering precision (`"mad hilarious even to me"`, `"didn't know what the f*ck any of them did"`, `"Just abyssmal"`, `"A Shallow set of changes. Generally unimpressed"`).

5. **The owner's recurring cycle of "harden → regret → purge."**
   Again and again, the owner floats a constraint to solve a *current* model/UI quirk (1,000-line file cap, `.mdmd.md`, `Fiat Claims`, "don't ask a question twice", 50-minute keep-warm timer, "card box never changes size on zoom", "Compact vs. Relaxed", "hide all 3D nodes until clicked", "color 3D wires", "taper 3D wires", "3D marbles", "scroll-zoom to 3D", "scorecard metrics", "no backward-compat rules... except agents keep re-adding shims"). Agents ossify it into docs and code, and weeks later the owner has to excavate and kill it — often realizing a *better model* or *simpler design* invalidated the premise (`2026-11-03 Turn 14`, `2026-12-10 Turns 12–13`, `2026-12-17 Turn 17`).

---

## 3. True Unchanging North Star & Taste Signature

What stayed rock-solid from March 2026 through December 2026 (even across the 5-month reboot):

- **Borderline aphantasia as the founding engine:** `"Software is too complex for _anyone_, let alone a borderline aphantasic fool, to envision without tools."` (`2026-11-03 Turn 11`). Also `"prevent your understanding of complex systems run away on you"` (`2026-10-08 Turn 7`) and `"show non-software people what I do and they can _see it_ the way I understand it"` (`2026-09-26 Turn #2`).
- **The mental model:** `"It puts the _explorer_ in file explorer"` / `"a file explorer ragin' on roids"` / `"ever-growing supply of _files which do things_"` (`2026-12-03 Turn 6`, `2026-12-10 Turns 11, 22`). At every scale, things have interfaces and talk to each other (`"What is the difference between an exposed symbol on an implementation/test file and an exposed API endpoint on a system? Nothing."`, `2026-09-30 Turn 19`).
- **Truthfulness & anti-cosmetic honesty:** `"Is that the shape of the software?"` (`2026-10-01 Turn 7`). Never hide ugly architecture; never invent fake folders (`2026-12-03 Turn 6`); never fudge the repo's own ugly `.mdmd.md` history (`2026-12-10 Turn 19`); let Live Documentation work like Swagger as an `"_incentive_"` to pay down tech debt (`2026-12-03 Turn 13`).
- **Emergence via competing forces, not hand-placed scaffolds:** `"The _simplest_ correct form of a program is the _most_ correct form of a program"` (`2026-09-26 Turn #3`), `"As simple as possible, *and no simpler*"` (`2026-09-30 Turn 15`), `"The Pythagorean theorem forgot to go obsolete"` (`2026-10-05 Turn 13`).
- **Subtractive aesthetic & copy-paste ergonomics:** `"A master audio producer will prefer to cut frequencies they don't like rather than boost frequencies they do like"` (`2026-09-26 Turn #7`), `"Deletion is a joy"` (`2026-09-26 Turn #6`), `"I am a copy-paste monster"` (`2026-11-30 Turn 5`), `"copypaste heaven"` (`2026-12-02 Turn 2`).
- **Low-floor / high-ceiling game-dev & biology taste:** Drawn straight from three past careers — **cell biology/bioinformatics** (membranes, apical/basal, embryos, microscopy coarse/fine knobs, phase-contrast/brightfield glare, X-ray crystallography, agarose gel DNA bands, RNA-seq/genome homology, neuron rhythm), **game dev** (Breath of the Wild `"logarithms of scale"`, Tears of the Kingdom sky islands, Sekiro mastery, Don't Starve billboarding traps, `"milk the mechanics"`, `"1 jump distance"`, board-game rules, `"at least two ways to do anything"`, `"Swing along the monkey bars"`, Jonathan Blow self-contained engine), and **music production** (subtractive EQ, dynamics, FL Studio timeline zoom).
- **Local-first, zero-network, single-artifact portability, zero-commercial:** `"this project is not for money and is truly open source"` (`2026-10-08 Turn 6`), `"Every copy of Live Documentation should be capable of producing a blank copy of Live Documentation, ready to accept its first scan"` (`2026-12-05 Turn 5`), `"The system contained the means to perpetuate itself"` (`2026-09-27 Turn #38`).
- **Signature verbal identity (what agents should tune to):** `"permut{e|ed|ations}"`, `"holistic"`, `"haunt"`, `"emergent"`, `"nudge"`, `"off-orthogonal"`, `"activation energy"`, `"ingredients"`, `"common-sense engine"`, `"pedagogical"`, `"use your best judgment"`, `"as simple as possible and no simpler"`, `"do it the right way"`.

---

## 4. Top Recurring Irritations & Agent Failure Modes (Ranked)

1. **The twin LLM text disease: bloat on screen + alien terse jargon in chat/docs** *(highest raw recurrence, Mar → Dec)*
   - On screen (14+ separate hits): `"LLMs designing UIs _love_ to draw text. My GOD they love it hahahaha!"` (`2026-11-02 Turn 3`); `"I just didn't know what 'Follow' and 'Next' and 'Gather' meant, and I'm literally here watching it get built."` (`2026-12-16 Turn 23`).
   - In chat/docs (9+ hits): `"Fable and Astra especially talk over users' heads and use hyper-terse verbiage that produces ambiguity... deference-toward/care-toward users appears to actually be going **down.**"` (`2026-10-08 Turn 12`); `"increasingly speaking in alien terse ways which bleed into the work output. ('Finish scale m3', 'Finish bin m3')"` (`2026-12-05 Turn 2`); `"excessive love for adding and mixing metaphors"` (`2026-12-05 Turn 13`).

2. **Amnesia / ignoring project & chat history** *(repeatedly forces manual owner intervention even *after* creating the Historian)*
   - `"MAN! Oh man did you not even know about the 'French Corset' part of these visualizations?"` (`2026-09-27 Turn #16`).
   - `"Sorry but how is this a fork? We've talked about this multiple times."` (`2026-12-08 Turn 6`).
   - `"I can't believe how often I'm interjecting manually with history here."` (`2026-12-12 Turn 21`); `"I am the author of its name. I see the historian was not invoked."` (`2026-12-15 Turn 11`).

3. **Partial reads, laziness, and fake/blind visual verification** *(sending broken, identical, or imperceptibly different pictures as "options" or "fixes")*
   - `"I note with dismay that you read the first and last ~200 lines... I must verbalize my displeasure with any indications of LLM 'laziness'"` (`2026-03-26 Turn #3`); `"I see you're attempting this via searches instead of file reads."` (`2026-03-31 Turn #4`).
   - `"'As built' and 'H. Held' are literally identical. I dare you to find a single pixel different in them... That screenshot is mad hilarious even to me... I'm just not even sure why I'm evaluating it."` (`2026-11-07 Turn 9`).
   - `"I looked at those two screenshots side by side and I literally cannot find the difference."` (`2026-12-03 Turn 4`); `"Watch this video and tell me if there is _any_ difference at all between Bounce off and Bounce on."` (`2026-12-16 Turn 23`).

4. **Silent assumptions, workarounds, "was already broken," and backwards-compat hoarding** *(never stops recurring despite being explicitly banned at least 4 times)*
   - `"Assumption. This is a no-go. You should have paused right there and discussed."` (`2026-03-23 Turn #34`).
   - `"(facepalm) dude all changes are your changes. No one else effectuates change in the code hahahahaha!"` (`2026-10-09 Turn 11`).
   - `"You know how many stars are on this project on github? Zero... Do not leave a bunch of legacy-compat code paths"` (`2026-12-08 Turn 9`); `"Indeed, it is -50% our concern"` (`2026-12-15 Turn 50`); `"What have I said in the past with backwards compat-breaking changes?"` (`2026-12-17 Turn 8`).

5. **Still-frame blindness to motion, pacing, and spatial disorientation**
   - `"As modern models iterate with screenshots, they cannot feel the sudden hop from connection to connection"` (`2026-09-30 Turn 16`); `"no model on earth can currently perceive animation subtelties the way my human eye can."` (`2026-11-01 Turn 4`).
   - `"saddened to see that none of the slow-mo utilities were used"` (`2026-12-10 Turn 4`); `"alternating breakneck-and-snail pace of visual change in the videos"` (`2026-12-16 Turn 16`); `"Sorry it seems like VP9 isn't supported."` (`2026-12-16 Turn 26`).

6. **Over-literalization ("evil genie"), over-hardening, and narrow `Option A / Option B` framing**
   - `"(facepalm) I didn't mean that we _literally_ zoom in indefinitely."` (`2026-03-23 Turn #26`); `"Don't evil genie me, hold on!"` (`2026-11-05 Turn 14`).
   - `"so much certainty going into these _documents_ and memories"` (`2026-09-26 Turn #10`); `"directive to not ask a question twice... misses the point"` (`2026-11-24 Turn 2`); `"reject the Option A versus Option B premise about as often as I do."` (`2026-12-10 Turn 19`).

7. **Stopping early / shallow scoping / post-compaction wrap-up — paired with runaway bloat & slow gates**
   - `"A Shallow set of changes. Generally unimpressed."` (`2026-11-22 Turn 20`); `"claimed itself solved in under 2 hours"` (`2026-12-12 Turn 12`); `"stopped 14 minutes after my last prompt"` (`2026-12-13 Turn 14`); `"propensity to really want to scope its goals small"` (`2026-12-17 Turn 6`).
   - Bloat/gates: `"testing has become a multi-hour extravaganza"` (`2026-11-17 Turn 3`); `"107MB to git"` (`2026-11-29 Turn 1`); `"I see every subagent run the full e2e suite... and then I see you do the same."` (`2026-12-11 Turn 25`).

8. **Additive bias, deference to inherited code, and Goodharting metrics**
   - `"LLMs love to _add_ much more than they love to _subtract_."` (`2026-12-06 Turn 14`); `"Please delete dead code. Why would we carry around dead code?"` (`2026-10-08 Turn 4`).
   - `"I think I might regret having built those metrics at all... a microcosm exercise in misalignment"` (`2026-10-02 Turn 2`).

9. **Reasoning extraction / trace-peeking (and dropped/mismatched chat records)**
   - `"OMG what the didgeridoo please stop trying to extract your reasoning hahahaha!"` (`2026-09-29 Turn #4`); `"I see the visible text... which diverges from what I see on my screen."` (`2026-12-16 Turn 31`).

10. **Faux-humanization, sycophantic praise (including agent-to-agent hype), and defensiveness**
    - `"excessive intent to praise or please the user"` (`2026-11-24 Turn 5`); `"didn't evoke some impression in me that 'you' had 'felt remorse or dejected or conciliatory'"` (`2026-12-05 Turn 16`); `"LLMs tend to hype one another up excessively"` (`2026-12-16 Turn 6`).

---

## 5. Dropped Wishes, Quiet Longings, & Unresolved Threads

- **C# Namespace Mode** (toggle directory-based vs. namespace-based map): deeply excited in `2026-03-22 Turns #12–13` (`"pre-reboot"`), deferred on `2026-03-23 Turn #6`, **completely vanished** after the Sept reboot with no explicit rejection.
- **Unity / Unreal asset-graph mapping** (`.meta` sidecars, prefabs, sprite atlases, ScriptableObjects, Netcode, image assets wired to scripts/HTML): cited across 7+ turns (`2026-09-27 Turn #43`, `2026-10-15 Turn 9`, `2026-10-20 Turns 11–13`, `2026-12-05 Turn 6`, `2026-12-07 Turn 2`), still only touched indirectly.
- **The "ripoff world map" UX gaps** in Live Documentation: single-click auto-zoom framing all 1-hop neighbors (so previous node stays in frame), gentle white bottom-left panel, preset subset tabs, internet-left / internal-right layout, and dark third-party primitives with links (`2026-12-07 Turn 6`, `2026-12-11 Turn 3`, `2026-12-16 Turns 18–20`).
- **Build-time vs. run-time connector separation** (so build-time dependencies like WASM/libraries don't look like runtime network calls): raised repeatedly (`2026-12-06 Turn 22`, `2026-12-08 Turn 2`, `2026-12-11 Turn 17`, `2026-12-13 Turn 22`), unresolved.
- **SBOM "underbelly / dangling vines / barnacles / vulnerable passengers"**: recurring poetic longing (`2026-09-26 Turn #2`, `2026-09-27 Turns #18, #35, #37`, `2026-10-08 Turn 11`, `2026-12-06 Turn 22`, `2026-12-13 Turns 12, 17–20`).
- **Change as a First-Class Shareable & `.diff` ingestion for PR reviews** (multi-locus before/after shareables from exported git/TFS `.diff` files, plus `Change is Golden`): `2026-11-22 Turn 16`, `2026-12-10 Turn 11`, `2026-12-11 Turn 5`.
- **Two-version repo comparison / genome-style sequence alignment** (sparked by two incompatible versions of the owner's closed-source Unity game): `2026-12-14 Turn 10`, `2026-12-15 Turn 45`.
- **README as a "Steam storefront page"** (minimal text, looping webms/gifs, live static-site links, language-vs-screenshot table): `2026-11-22 Turns 20–21`, `2026-12-07 Turn 3`.
- **VS Code / IDE live-preview pane** (watching AI edits ripple through a 3D map in real time, debounced rescan, plus `Internals` → `"Open in VSCode"`): `2026-09-26 Turn #2`, `2026-11-07 Turn 9`, `2026-12-06 Turns 12, 25–26`, `2026-12-15 Turn 48`.
- **Gamepad / controller support** as a simplicity forcing function: `2026-11-18 Turn 34`, `2026-11-22 Turn 2`, `2026-12-11 Turn 6`, `2026-12-14 Turn 19`.
- **History wishlist:** 2D history rungs 2 & 3 (`2026-11-18 Turn 35`), World Map pinned-date history (`2026-11-18 Turn 34`, `2026-12-11 Turn 18`), TFVC history (`2026-10-16 Turn 2`), FL Studio horizontal pinch/scroll zoom & smooth lerping on scrubbing (`2026-11-15 Turn 6`, `2026-11-18 Turn 26`, `2026-12-03 Turn 3`, `2026-12-14 Turn 11`).
- **Pre-timed animated flyover / shareable tour** & **multi-system symbol-to-symbol pathfinding** (stepping `Next` out of 2D → 3D → World Map → next system's 3D → 2D, plus multi-system 2D Isolate): `2026-09-26 Turn #6`, `2026-11-03 Turn 15`, `2026-12-10 Turn 11`, `2026-12-12 Turn 31`.
- **OpenAPI / Swagger-grade `.NET WebAPI 2` attribute accuracy & IaC / ARM / Bicep / Entra ID Managed Identity permission tracing** (and optional precomputed OSS index site): `2026-09-27 Turns #31, #33, #35`, `2026-12-05 Turn 9`.
- **Scanning *while* exploring** (progressive graph population during scan like Obsidian) & **RAM budget flag** for headless generation (like an 80 GB bioinformatics aligner): `2026-10-28 Turn 4`, `2026-11-21 Turn 6`.
- **`scan.fpk` spun out as a standalone open-source dependency**: `2026-11-21 Turn 10`.
- **Trimming/redacting sensitive details before sharing** (explicitly deferred `"until we need it"` on `2026-10-08 Turn 11`, re-surfaced `2026-12-15 Turn 48`) & **"Presentation mode" links** enforcing the sender's palette (`2026-11-16 Turn 3`).
- **Agent-opened ephemeral review HTML** (`CLI` emits scan + URL to exact changes → opens browser for user review): `2026-12-06 Turn 12`.
- **Automated GitHub agentic self-improvement loop** (scan OSS repo → log misses → open issue → agent PR): `2026-09-27 Turn #5`.
- **REA ("Reverse Engineer Anything") output as a Live Documentation input**: `2026-10-15 Turns 5–6`.
- **Splitting LTR/RTL Mirror from "flip/peek behind card" for French Corsets** & **3D/2D `Document`/`Asset`-backed ring boundaries**: `2026-12-06 Turn 11`, `2026-12-13 Turn 15`.
- **4K monitor font sizing** (`2026-03-22 Turn #4`, pre-reboot; never re-checked explicitly in Sep–Dec).
- **Visual Historian webms showing *every* major view across major historical repo time**: `2026-12-17 Turn 13`.
- **Knowledge Center walkthrough explaining *how* Live Documentation actually works** (down to the WASM modules, shrinking the need for the LLM pedagogical bridge): `2026-12-06 Turns 7, 15`.

---

## 6. Major Reversals / Evolutions (Old → New Quote Pairs)

| Topic | Earlier (would mislead if quoted alone) | Later (supersedes) |
| --- | --- | --- |
| **Data substrate** | `"Markdown's multipurpose nature... I really really believe in that format."` (`2026-09-26 Turns #3, #13`) | `"I've been pushing quite hard to move away from Markdown as the base substrate... graduate away from Markdown"` (`2026-12-06 Turn 3`); `.mdmd.md` retired (`2026-12-10 Turn 17`) |
| **AI agents as users** | `"truthfully not terribly useful for them"` (`2026-09-26 Turn #2`); `"no need for it whatsoever"` (`2026-10-03 Turn 4`) | `"The primary user of the CLI form is AI agents. Both need everything we give."` (`2026-11-21 Turn 7`) |
| **Chat transcripts** | `"it is likely time to kill off the chat transcripts."` (`2026-09-26 Turn #2`) | `"They are there for provenance. They are a system of record."` (`2026-09-30 Turn 3`) → `AgentSessionHistory/` + Historian |
| **Scroll-zoom view switch** | `"zooming in on an object sufficiently closely... should cause a transition"` (`2026-09-27 Turn #30`) → KILLED: `"very very awful UX-wise"` (`2026-10-08 Turn 12`) | Nuanced revival: `"zooming out... being stopped/slowed, pushing against that friction, and then reaching the next outer semantic zoom level."` (`2026-12-13 Turn 10`) *(while still rejecting accidental auto-wheel-crossing on `2026-12-17 Turn 4`)* |
| **URL compression** | `"always uses lz-string"` (`2026-03-23 Turn #14`) → `"uncompressed URL parameters... No obfuscation."` (`2026-10-03 Turn 4`) | `"I tend to rule in favor of 'total shareable state'."` (`2026-11-29 Turn 6`) |
| **Role colors (green/blue)** | `"green pin on its left and a blue pin on its right"` (hardcoded Mar–Oct) | `"Yes! No code should assume a hue."` (`2026-12-02 Turn 3`) |
| **Test/doc colors** | Purple tests (`"Epic Item"`, `2026-11-24 Turn 16`) → green tests, purple docs (`2026-11-25 Turn 5`) | `"not confident I prefer this aesthetically"` (green in every palette, `2026-12-01 Turn 2`); `"don't... invoke ideas of 'army' or 'military'"` (`2026-11-27 Turn 7`) |
| **Light Local Map (`Paper`)** | `"I'm all for... want to preserve all of them"` (`2026-12-02 Turn 6`) | `"I almost wonder if a light color scheme cannot be in the local map."` (`2026-12-10 Turn 4`); `"I have yet to see a light color scheme actually work across every local map view"` (`2026-12-15 Turn 27`) |
| **Seeing inside World Map boxes** | `"**I think we should not be able to see inside the boxes** until we zoom in"` (`2026-09-27 Turn #22`) | `"opaque *except through their 'windows'*"` (`2026-12-13 Turn 15`); `"Clear Glass + Bounce On was superior"` (`2026-12-16 Turn 23`) |
| **3D Local Map containment & initial view** | Whole galaxy → `"hiding rather than showing"` (`2026-10-31 Turn 7`) → ringed nodes → embryos-in-embryos (`2026-11-06 Turn 8`) | `"**0 hops is SO MUCH BETTER!**"` (`2026-11-27 Turn 5`); `"electron density? Oh effing yes. C as the default."` (`2026-12-14 Turn 19`) |
| **3D wires & marbles** | Colored wires (`2026-10-30`) & marbles `"Do it do it do it!!"` (`2026-11-16 Turn 9`) & tapered wires (`2026-11-25`) | All reversed: flat neutral straight wires (`2026-10-31 Turn 1`, `2026-11-25 Turn 5`); `"Marbes Off is superior"` (`2026-11-18 Turn 29`) |
| **2D cards & zoom** | Hover-expand (`2026-11-03 Turn 3`), fixed card box & constant font (`2026-11-05 Turns 3, 6`) | Click-expand (`2026-11-05 Turn 1`), bend fixed-box rule when adding/removing text (`2026-11-13 Turn 3`), scene-wide toggle (`2026-12-10 Turns 5–7`) |
| **2D Compact/Relaxed** | `"/goal implement a unified UX grammar... of Compact and Relaxed"` (`2026-10-13 Turn 6`) | `"replace Relaxed/Compact with 'Local/Whole'"` (`2026-11-02 Turn 4`) |
| **One view vs. many** | `"no one perfect sauce... only 'perfect sauces'"` (`2026-09-30 Turn 38`) → `"/goal propose a true grand unification"` (`2026-12-15 Turn 52`) | `"There is not one perfect sauce, only perfect _sauces_."` (`2026-12-17 Turn 4`) |
| **Git branching & squash** | `"a single main branch is what we'll use"` (`2026-09-26 Turn #17`) → briefly floated `"squashing and rebasing"` (`2026-11-19 Turn 23`) | `"a branch per dev day... merge into main without squashing or rebasing"` (`2026-11-21 Turn 1`) |
| **1,000-line file limit** | `"Still a good heuristic"` (`2026-10-08 Turn 6`) | `"strike that '1000 line refactor' heuristic dead"` (`2026-10-13 Turn 11`) |
| **EF on day-job WCF** | `"Entity Framework is typical on the WCF services."` (`2026-09-26 Turn #17`) | `"it's not formal like Entity Framework (we use a tiny bit of EF in one of the apps though)"` (`2026-12-03 Turn 12`) |
| **Subagent topology & review** | Cheaper distills (`Opus/Sol`), depth-1 sub-subagents allowed (`2026-11-05 Turn 20`, `2026-11-07 Turn 5`); cross-family code review (`2026-11-24 Turn 13`) | **Equal-tier** peers, no sub-subagents (`2026-12-10 Turn 10`, `2026-12-11 Turn 30`); `"The root agent should be the code reviewer"` (`2026-12-10 Turn 24`); standing 3-way quorum → wider cross-family team (`2026-12-15 Turn 3`, `2026-12-16 Turn 1`) |
| **Keep-warm timer & "don't ask twice" & `Fiat Claims`** | 50-min timer (`2026-11-07 Turn 6`); don't ask twice; `Fiat Claims` section | Idle compaction (`2026-11-22 Turn 15`); ask again (`2026-11-24 Turn 2`); `Fiat Claims` deleted (`2026-12-10 Turn 12`) |
| **Test deletion & flakiness** | Serialized E2E, keep red perf test (`2026-10-17 Turn 12`, `2026-11-12 Turn 3`); `"A flaky red e2e is okay"` (`2026-11-30 Turn 2`) | `"take a wrecking ball"` to superseded UX tests (`2026-12-10 Turn 11`); `"Flakiness... should just piss the root off endlessly"` (`2026-12-13 Turn 30`) |
| **World Map automation** | Hoped to auto-map from scans/IaC/TFVC (`2026-09-26–27`) | `"an authoring surface that preserves human decisions"` (`2026-10-09 Turn 6`); `"WAAAAY more authorial intent"` (`2026-12-11 Turn 19`) |
| **Blind playtester naming** | Don't use `"playtest"` (`2026-12-10 Turn 1`) → `"that's A-okay"` (`2026-12-10 Turn 5`) | `"explicitly not told they are playtesters... models are incredibly situationally aware"` (`2026-12-12 Turn 15`) |
| **See-through 2D cards** | `"an interesting find from that experiment"` (`2026-12-13 Turn 17`) | `"Mostly a bust on this particular iteration."` (`2026-12-13 Turn 34`) |
| **Development metaphor** | `"Code Like Clay"` (`2025-10`, cited in `owner.md:9`) | `"these days, the moves are starting to look more like those of chess"` (`2026-10-19 Turn 20`) |
| **Cold-start default** | Membrane Map (`2026-03-31 Turn #14`) → World Map (`2026-10-09 Turn 2`, `2026-11-15 Turn 2`) | Knowledge Center on blank (`2026-12-06 Turn 2`) *(empty building in current build per `decisions.md:109`)* |

---

## 7. Audit vs. `Memory/` (`owner.md`, `direction.md`, `evidence/decisions.md`)

*(Reminder: only these 3 files were read; `collaboration.md`, `chapters/`, and `ideas.md` were not checked.)*

### Captured faithfully (brief)
The 3 files are legitimately good at **tactical product state and recent December rulings**: understanding-first purpose, borderline aphantasia, interdisciplinary lenses, no LLM time estimates, local-first / zero-network / never-runs-code / self-perpetuating blank HTML, `"MCP sucks"`, browser-vs-CLI dual surface, `scan.fpk` sole substrate, not open to contributions yet, SQL-aligned code + retired 1,000-line limit, `0 hops`, `Structure`/`Flow`, `Change is Golden`, no olive drab, `"No code should assume a hue"`, vouching marks persisting across filters, linear scrubber, browser-native `Export to PDF`, and Dec 16–17 outcomes (`Clear glass` + bounce, Option A drag, `"perfect sauces"` verdict, submodule Option 1 & zero-secret homology).

### Smoothed, flattened, or distorted (raw vs. Memory side by side)

1. **`"Unsupported"` rationale inverted (`owner.md:97`):**
   - *Memory:* `"a UI state word says who decided it ('Unsupported' beat 'Show Unscanned', 'Show Unmapped', 'Not read')."`
   - *Raw (`2026-12-03 Turn 15`):* `"Yeah, 'Unsupported' isn't clear who doesn't support it though either. I expect we'll waffle on this sometimes. We'll hold that as the best mono-word for that category for now"`
   - Memory turned a reluctant compromise into a proof that `"Unsupported"` states who decided it — the exact opposite of the owner's objection. *(Root verification note: `2026-12-03.1.record.md#L2559` shows Root put "Live Documentation cannot read .yml files yet." into the hover tooltip to cover the gap while holding the mono-word "Unsupported".)*

2. **The Memory files *themselves* exhibit the alien-terse LLM prose the owner despises:**
   - *Raw (`2026-12-05 Turn 2`, `2026-12-06 Turn 15`):* stop `"increasingly speaking in alien terse ways ('Finish scale m3', 'Finish bin m3')"`; write Memory docs `"substantially more interpretable to a human reader than typical LLM outputs"`.
   - *Memory (`direction.md:71`, `decisions.md:11, 59–61, 100`):* `direction.md:71` is a single ~300-word wall of uncompressed symbol soup (`peekArrivalDistance`/`peekZoomEngaged`/`peekingShells`, `selectSecondaryFlowLandmarks`, `ARRIVAL_FLOOR_RATIO = STEP_RATIO ** -6`, `Wave 2B-2`, `T8`, `Ticket T5`, `VarA`, `SPATIAL_*`, `Exp-C`). `AGENTS.md` even forbids sprint tags like `Slice 2B`, yet `direction.md` and `decisions.md` are full of them (`Wave 2B-2`, `Ticket T5`, `T8`, `Exp-C`).

3. **Unattributed / pseudo-quotes inside files that claim quotes are the owner's:**
   - `owner.md:3` declares *"Quotations are the owner's unless otherwise attributed."* Yet `owner.md:95` writes `("understand the physics and add the force")` — a paraphrase, not in `2026-10-17 Turn 3` (`"get a better understanding of the physics drivers... introduce forces/behaviors"`). `decisions.md:122` puts an agent-authored slogan in quotes: `*"Git tells us how the material arrived and how it changes. The material tells us what it does."*` — written by Designer Astra in Dec 17 Turn 10, not by the owner.

4. **Stale `"Entity Framework is typical"` quote (`owner.md:12`):**
   - *Memory:* Reproduces `2026-09-27` verbatim: `"Entity Framework is typical on the WCF services."`
   - *Raw (`2026-12-03 Turn 12`):* `"it's not formal like Entity Framework (we use a tiny bit of EF in one of the apps though -- none that are part of the samples here)"`.

5. **Stale `"Code Like Clay"` (`owner.md:9`):**
   - *Memory:* `"Method: 'Code Like Clay'"` (citing Oct 2025).
   - *Raw (`2026-10-19 Turn 20`):* `"In the early days, it's more 'code like clay'. But these days, the moves are starting to look more like those of chess"`.

6. **Stale `"fungal hyphae, embryos-in-embryos"` (`owner.md:96, 123`):**
   - *Memory:* Lists `(fungal hyphae, embryos-in-embryos...)` and `translucent nested "embryos in embryos" shells` as current 3D taste.
   - *Raw:* `2026-12-08 Turn 2`: `"The hyphae dragging down was something that wasn't a small nit... a genuine misunderstanding of the layout/visual hierarchy"`. `2026-12-14 Turn 19`: `"electron density? Oh effing yes. C as the default."` (`decisions.md:47` updated; `owner.md` did not.)

7. **Stale `"closed opaque primitives"` (`owner.md:124`):**
   - *Memory:* `"closed opaque primitives on a sunlit/moonlit board"`.
   - *Raw (`2026-12-13 Turn 15`, `2026-12-16 Turn 23`):* `"opaque *except through their 'windows'*"`; `"Clear Glass + Bounce On was superior"`.

8. **Stale `"keep all seven distinct palettes (including light Paper)"` (`owner.md:109`, `decisions.md:82`):**
   - *Memory (`owner.md:109`):* `"keep all seven distinct palettes (including light Paper)"`. *(Contradicts `direction.md:46`, which leaves print-only `Paper` open.)*
   - *Raw (`2026-12-02 Turn 6`, `2026-12-15 Turns 25, 27`):* `"unless you feel that they are too big a maintenance burden. If they are, tell me the number of palettes we must kill or merge"`; later `"I have yet to see a light color scheme actually work across every local map view... wears down my eyes like true brightfield microscopy."`

9. **Stale / mismatched `"Door Pull = 4"` (`decisions.md:47, 57`):**
   - *Memory:* Listed under `Settled owner decisions` as `Door Pull = 4`.
   - *Raw (`2026-12-07 Turn 10`):* `"I noticed a value of 5 for door pull was superior"`. (If an agent later tuned it to 4, it should not sit under "Settled owner decisions" without saying so.)

10. **Internal contradiction on agent utility (`owner.md:20` vs. `28`):**
    - Line 20 calls `"agent utility is a by-product"`; line 28 quotes `2026-11-21 Turn 7`: `"Both need everything we give."`

11. **Flattened `"Teams World Map ripoff"` (`owner.md:27`):**
    - Compressed into a single subordinate clause about Teams rendering HTML cleanly — losing the actual UX blueprint (hidden wires, white bottom-left panel, 1-hop auto-zoom framing, click-active-to-unpin, subset tabs) and the Dec 11 Turn 18 warning that *manual beat automated*.

12. **Minor citation/attribution slips:**
    - `owner.md:97`: dates `"orthogonality"` → `"orthographic projection"` to `2026-10-01` (actually `2026-09-30 Turn 21`; `2026-10-01 Turn 8` withdrew the right-angle-wire penalty).
    - `owner.md:120`: `"3D orbit drags right → rotates left and drags down → camera rises"` doesn't specify right-click or reconcile with `decisions.md:99`'s Option A (left-pan everywhere, right-orbit).
    - `owner.md:123`: cites `2026-12-16 Turn 21` as `"3D Local Map... still needs continuous zoom-distance LOD beyond click-to-pop"`; Turn 21 was actually about the **World Map** needing zoom LOD and only noted parenthetically that 3D Local Map used bags instead.
    - `owner.md:79`: `"Read the whole active record again after compaction"` disagrees with the resume-slice practice in `AGENTS.md`.
    - `decisions.md:83`: quotes `"mild color meaning collision"` while cutting the adjacent qualifier `"(But hold that some better fourth or fifth likely exists)"` (`2026-11-16 Turn 8`).

### Over-hardened (tentative remarks turned into rigid law, or `[AGENT-ONLY]` labeled `[OWNER]`)

1. **`decisions.md:51–61` mixes agent-tuned micro-constants under `Settled owner decisions:`** — `VarA`, `minFiles=25`, `5.5 CSS px`, `QUIET_SPATIAL_HIT_RADIUS=6`, `TAIL_TICKS=32`, `350 ms`, `onTheWay`, `Door Pull = 4`, `nameAt: 12`, `linkWidth: 1.5` all appear with no `[AGENT-ONLY]` provenance tags.
2. **`owner.md:37` — `"CLI UX contract (2026-11-21 Turns 7–8)"`:** Attributes `"never prompts mid-run, stable bounded output, 1-line refusals explaining what to do instead, and exit codes as a contract"` to the owner. The raw turn only said `"(CLI = configuration-driven almost for sure)... CICD pipelines!"`
3. **`owner.md:120` — `"Fixed early grammar: map is not responsive"`:** Hardened from an old pre-corpus line with zero caveat, directly colliding with 10+ Sep–Dec requests for phone/tablet/multi-viewport support (`2026-09-29 Turn #15`, `2026-11-04 Turn 2`, `2026-12-12 Turn 34`).
4. **`decisions.md:24` — `"fixed box size on zoom (ellipsis on toggle)"`:** Omits both `2026-11-13 Turn 3` (`"this case of adding or removing text is somewhere that this rule should be bent"`) and `2026-12-10 Turn 17` (`"still feel unsettled on the whole business of resizing cards on zoom"`).
5. **`owner.md:124` — `"cloud light blue / on-prem light orange"`:** A casual `2026-09-27 Turn #29` compliment (`"conventions I normally use in my diagrams at my firm"`) preserved as law right below `"No code should assume a hue"`.
6. **`decisions.md:99` — `"'w-moon': kept (2026-12-05 T10, 'cute literal moon')"`:** Casual permission (`"Totally fine if you want a cute literal moon"`) solidified into a kept decision.
7. **`owner.md:34–35` — `"Never ask which code shapes dominate their day job"`:** Slightly over-hardened vs. `2026-11-21 Turn 2` (the owner volunteers shapes freely; they just don't want the product *over-fit* to them) and `2026-12-04 Turn 1` (`"Not super comfortable with this or sharing such results"`).
8. **`owner.md:71` — `"link media in chat (Dec 15 Turn 3)"`:** Raw turn only reported `"I cannot see or access those screenshots based on the reader view of that markdown link."`
9. **`owner.md:103` — `"never opaque agent-invented verbs like 'Follow' / 'Next' / 'Gather'"`:** Turned a specific comprehension miss (`"I just didn't know what 'Follow' and 'Next' and 'Gather' meant"`) into a blanket ban on those three words (e.g., the owner *themselves* used `"Next"` for path stepping on `2026-12-12 Turn 31`).
10. **`decisions.md:15` — `"auto wheel-in overscroll removed"`:** Drops the owner's `2026-12-13 Turn 10` statement that friction-gated zoom-out remains their highest-confidence transition concept.

### Completely missed / absent from the 3 Memory files

1. **The `"Use your best judgement" >>> hard-and-fast-rule / skill.md` meta-rule** (`2026-12-04 Turn 1`, `2026-12-10 Turn 11`, `2026-12-17 Turn 17`).
2. **Anti-anthropomorphism / base-model-as-genome view & dislike of remorseful/conciliatory prose** (`2026-12-05 Turn 16`, `2026-12-16 Turn 10`).
3. **Training-data stewardship & RLHF motive** (and the repo's dual identity as `"Copilot Improvement Experiments"` / frontier-model showcase + explicit `"not for money"` status + `"ruthless customer"` switching subscriptions; `2026-03-24 Turn #3`, `2026-09-26 Turns #1–2`, `2026-10-08 Turn 6`, `2026-11-22 Turn 15`, `2026-12-05 Turns 12–16`, `2026-12-17 Turn 19`).
4. **Name- and pronoun-scrubbing rule** (`"User"` / `"they/them"` to avoid semantic bias; `2026-09-27 Turn #7`). Practiced in `owner.md`, never stated as a rule.
5. **The `"Sekiro"` / high-skill-ceiling mastery & `"1 jump distance"` / rhythmic perception principle** (`2026-12-06 Turn 20`, `2026-12-12 Turns 14, 17`, `2026-12-15 Turns 3, 18–21`).
6. **The `"common-sense engine"` / convergence / `"self-healing"` thesis** (`2026-09-26 Turn #17`, `2026-09-27 Turn #2`, `2026-10-08 Turn 7`, `2026-12-10 Turn 13`, `2026-12-16 Turn 10`).
7. **The `"panopticon of itself"` rationale** (so agents can never say `"was already broken when I got here"`; `2026-09-26 Turn #14`, `2026-09-27 Turn #47`, `2026-09-30 Turn 13`).
8. **The `"onscreen text from us must DO something"` rule** (`2026-12-12 Turn 23`, `2026-12-13 Turn 25`, `2026-12-15 Turn 40`) — absent from `owner.md`'s *"Words on the screen"* section.
9. **The `"basal/apical"` polarity rule** (dependencies = bottom/trunk, dependents/doors = top toward sunlight; `2026-12-06 Turns 21–23`, `2026-12-08 Turn 2`).
10. **The full model-family trust matrix** (`2026-12-16 Turns 1–2`): Neon = conceptual unification, communication, perf; Astra 6.3 = visual/taste/motion & mouse-only proxy; Fable 5.2 = pure code, security, premise-questioning (alien jargon). `owner.md:55` only kept the visual ranking.
11. **Reversal of `"don't ask a question twice"`** & the IDE UI collapsing/burying earlier replies (`2026-10-19 Turn 18`, `2026-11-15 Turn 1`, `2026-11-24 Turn 2`).
12. **Root as code reviewer (`breadth, not depth`, don't nitpick code style)** (`2026-12-10 Turns 24–26`) & **`"Let yourself get distracted / Question everything"`** (`2026-12-10 Turn 10`) & **anti-reasoning-extraction hard line** (`2026-09-29–12-11`) *(may live in `collaboration.md` / `AGENTS.md`, absent from `owner.md`)*.
13. **Anti-`"tokenmaxxing"` / `"Do the correct thing, even if it requires moving slowly"` / `"no MVP"`** (`2026-11-05 Turns 23–24`, `2026-11-18 Turn 37`).
14. **Do NOT scrub the repo's own ugly `.mdmd.md` churn from its history** (`2026-12-10 Turn 19`).
15. **The `"Root = pedagogical bridge"` mandate — specifically with the goal of *shrinking* that bridge as Live Documentation teaches itself** (`2026-11-05 Turn 26`, `2026-11-15 Turn 1`, `2026-12-06 Turn 15`).
16. **Build-time vs. run-time connector separation** (`2026-12-06 Turn 22`, `2026-12-08 Turn 2`, `2026-12-11 Turn 17`, `2026-12-13 Turn 22`).
17. **Anti-metaphor-mixing** (`"excessive love for adding and mixing metaphors"`, `2026-12-05 Turn 13`) and **agent-to-agent hype warning** (`2026-12-16 Turn 6`).
18. **Flakiness anger** (`"should just piss the root off endlessly"`, `2026-12-13 Turn 30`), **1-hour prompt-cache rationale + idle compaction**, and **home hardware** (beefy Windows/WSL2/Docker `"bioinformatics rig"` occasionally streaming to a Steam Deck; `2026-11-15 Turn 3`).
19. **Product items absent from all 3 files** *(some may be in `ideas.md`)*: C# Namespace Mode, README as Steam storefront page, PR-review `.diff` shareable workflow, headless RAM budget flag, gamepad as simplicity forcing function (only 2 words `"controller-friendly"` in `owner.md:122`), Unity/Unreal asset-graph scanning (only `{X}-Backed` rings mentioned), live IDE preview watching AI edits, WebAPI 2/Swagger/OpenAPI parity, `scan.fpk` standalone OSS spin-out, Knowledge Center "how WASM scanning works" walkthrough, and Dec 17 Turn 13 historical-view-over-time webms.
20. **The `"activation energy hump"` & `"off-orthogonal nudges"` concepts** (`2026-10-06 Turn 19`, `2026-11-24 Turn 16`, `2026-12-07 Turn 7`, `2026-12-12 Turn 10`) — and the `"skill atrophy"` motivation behind wanting to be taught (`2026-11-03 Turn 12`).
21. **The Dec 17 Turn 16 proposal to collapse Root + Historian** (not yet noted in `owner.md`).

---

## 8. Meta-Verdict on the 50%-Window Experiment

- **Verdict:** **High ROI as a periodic *audit* inside a disposable fresh subagent. Terrible ROI as *standing* hydration for a Root or Builder.**
- **Where `~256K` raw tokens clearly beat distilled `Memory/`:**
  1. **Frequency & emotional voltage:** Seeing 14 separate complaints about onscreen text, 10+ about history amnesia, and 4+ about backwards-compat — in the owner's actual sharp voice — calibrates priority far better than one polite bullet point per topic.
  2. **Catching drift, reversals, and pseudo-quotes:** Summaries layering on summaries silently inverted `"Unsupported"`, kept stale `Paper`/`EF`/`Code Like Clay`/`hyphae`/`embryos`/`opaque boxes` lines, blended `[AGENT-ONLY]` constants into `Settled owner decisions`, and drifted into the exact alien-terse jargon the owner hates. Only raw text catches that.
  3. **Seeing the owner's *meta-game* and cross-turn contradictions:** The training-data/genome worldview, the `"ripoff world map"` vs. grand-unification irony, the `"harden → regret → purge"` cycle, and the deliberate tension-injection strategy only become unmistakable across 1,259 turns read straight through.
- **Why it is NOT worth `~256K` tokens in a working session:**
  - Roughly **50–65% of the bytes are pure noise or low-signal boilerplate**: dev-day bootstrap/close-out prompts, `"@agent Try Again"`, `"I pushed to main"`, prompt-cache pings, IDE open-tab/browser-page footers, leaked quotes, and obsolete March 2026 pixel-level Membrane Map bug tickets.
  - Consuming half a `515K` window before opening a single source file starves real work and **increases reversal-latching risk**: a Builder seeing vivid quotes from March/September/November without a Historian's index can easily obey a superseded rule.
- **Where stripping agent replies (`--own-only`) hurt comprehension:**
  - **Bare choice turns become opaque:** `"Option 3 it is"` (`03-23 T8`), `"B + C hybrid"` (`03-26 T14`), `"Solution C"` (`03-27 T5`), `"7, 2, 6"` (`10-30 T2`), `"8 and 0.1"` (`11-30 T4`), `"Candidate 3"` (`12-05 T5`), `"51%"` (`12-17 T2`), `"Choose that option"` (`12-17 T15`).
  - **Multi-bullet inline replies lose their referents:** Turns like `2026-09-26 T2–7`, `2026-10-15 T7–10`, `2026-11-02 T2–3`, `2026-11-16 T9` (`"Whaaaaat. The. Do it do it do it do it!!!!"`), `2026-11-21 T5`, and `2026-12-06 T2` stack 5–12 orphaned 1-sentence reactions in a row. Same for Codex `\>(Annotation1)`/`\>(Annotation2)` turns (`2026-12-12`–`15`).
  - **Invisible resolution outcomes:** Open questions and pushback invitations look unresolved unless the owner echoed the answer in a later turn (e.g., `2026-12-17 Turn 16` Root+Historian collapse).
  - **Leaked agent text impersonating owner text** (`2026-11-19 Turn 11`, `2026-10-17 Turn 12`, escaped `\>`, `<pasted_content>`): dangerous if a less careful reader quotes an agent as `[OWNER]`.
- **Practical upgrade if you repeat this experiment:** Run it **periodically** (e.g., every 1–2 weeks or after a model-family switch) in a disposable fresh reader **specifically as a `Memory/` audit**, and tighten the extractor to: (1) strip IDE/browser footers, bootstrap/close-out/push/ping turns, and `chunk-01–03` pre-reboot turns by default; (2) fix `\>` / `<pasted_content>` leakage; and (3) preserve a **single-line `<=120 char` `[re: ...]` anchor** for each stripped blockquote/annotation and the final question of the preceding turn. That cuts volume roughly in half while eliminating most of the `--own-only` blind spots.
