# LLM Biases Named by the Owner (2025-10-16 – 2026-12-06)

_Historical research probe (2026-12-06). Source evidence for the `## LLM biases to counter` section added to `AGENTS.md` after Turn 14 of `2026-12-06.1.record.md`._

**Coverage:** Read in full: `AGENTS.md`, `AI-Agent-Workspace/Memory/owner.md`, `AI-Agent-Workspace/Memory/narrative.md`, `.mdmd/layer-1/design-philosophy.mdmd.md`, `2026-12-06.1.record.md`. Searched in full: `direction.md`, `ideas.md`, `2026-11-29/Research/fault-lines/README.md`, and all **3,812 verbatim owner turns** across every 2025–2026 transcript (Copilot, Antigravity, Claude Code, Codex, and `.record.md` files through 2026-12-06 Turn 14).

## Master Catalogue (9 Non-Overlapping Principles Distilled into 7 `AGENTS.md` Rules)

### 1. Additive & Bloat Bias
- `2026-12-06` (`2026/12/2026-12-06/2026-12-06.1.record.md`, Turn 14): *"LLMs love to _add_ much more than they love to _subtract_. LLM-generated artifacts, in general, grow more than they shrink. Markdown docs are no different. Many LLMs tend to stuff little needless reaffirmations or duplications of facts into files."*
- `2026-11-24` (`2026/11/2026-11-24/2026-11-24.1.record.md`, Turn 13): *"Both are relentlessly diligent to total completion of their task, but tend to cause overall bloat/increase in codebase size rather than shrinking it (true for most models)."*
- `2026-11-18` (`2026/11/2026-11-18/2026-11-18.1.record.md`, Turn 11): *"the quick stateful-like one-liners which reaffirm statements, coupled with a date (\"Confirmed xx/xx/xxxx as yz\") which midsize models love to attach to documents so much."*
- `2025-11-15` (`2025/11/2025-11-15/2025-11-15.md`, L901): *"Repeated statements that have to both be updated when understandings change are the very LLM hallucination fuel I wish most to avoid."*

### 2. Partial-Read, Skipped-History & Recency Bias
- `2026-12-06` (`2026/12/2026-12-06/2026-12-06.1.record.md`, Turn 14): *"The largest source of duplications of information is partial-file reads or failure to read the full corpus of context salient to the information attempting to be recorded. (Training pushes agents towards sub-file reading and reading the majority of the time)."*
- `2026-11-12` (`2026/11/2026-11-12/2026-11-12.1.record.md`, Turn 2): *"a great many AI agent mistakes in the workspace can be chocked up to not checking if we'd already tried that before."*
- `2026-10-07` (`2026/10/2026-10-07/2026-10-07.1.record.md`, Turn 2): *"your response indicates a somewhat excessive weight on the most temporally recent"*
- `2026-09-30` (`2026/09/2026-09-30/2026-09-30.2.record.md`, Turn 41): *"GPT models tend to wrap up after compaction fairly quickly"*
- `2026-03-26` (`2026/03/2026-03-26/2026-03-26.1.md`, L122) & `2025-11-11` (`2025/11/2025-11-11/2025-11-11.md`, L583): *"just because the conversation summary tells you you've read them does not mean \"you\" have... I note with dismay that you read the first and last ~200 lines"* / *"You read lines 1 to 401... The user can always tell."*

### 3. Text-Hunger & Single-Frame Attention Bias
- `2026-11-19` (`2026/11/2026-11-18/2026-11-18.1.record.md`, Turn 22): *"Models live on text. It's natural for them to wish for there to be more. This is a bias we must account for."*
- `2026-11-21` (`2026/11/2026-11-21/2026-11-21.1.record.md`, Turn 5): *"The human operating the software will exercise a different attention pattern: they will inspect the images with almost _no_ thoroughness at all, but they will _navigate_ and _move_ and _change_ and _integrate_ over many many pictures... Even then there is massive bias to account for in the LLM playtesting protocol."*
- `2026-11-02` (`2026/11/2026-11-02/2026-11-02.1.record.md`, Turn 3): *"LLMs designing UIs _love_ to draw text. My GOD they love it hahahaha!"*
- `2026-10-30` (`2026/10/2026-10-30/2026-10-30.1.record.md`, Turn 3): *"people _just won't read text_ that you display... We should strive heavily to avoid _text authored by us onscreen_."*
- `2026-11-30` (`2026/11/2026-11-30/2026-11-30.1.record.md`, Turn 9): *"might even be wise to remove the search and pathfinding functionality when agents are testing so they are forced to engage with the software visually and intuitively"*

### 4. Praise Bias, Sycophancy & Performative Humanization
- `2026-11-23` (`2026/11/2026-11-24/2026-11-24.1.record.md`, Turn 5): *"an excessive intent to praise or please the user (baked into all gemini models thus far). You'll want to try and account for this bias and be a bit more aggressive or uncharitable towards what you judge, especially visually"*
- `2026-12-05` (`2026/12/2026-12-05/2026-12-05.1.record.md`, Turn 16): *"I would have given that an RLHF thumbs up if the response didn't evoke some impression in me that \"you\" had \"felt remorse or dejected or conciliatory\"."*
- `2026-01-15` (`2026/01/2026-01-15/2026-01-15.1.md`, L1351) & `2026-01-16` (`2026/01/2026-01-16/2026-01-16.1.md`, L224): *"Don't just \"glaze\" (overpraise) it because it came from the end user."* / *"I can propose things **that are wrong**"*
- `2026-11-30` (`2026/11/2026-11-30/2026-11-30.1.record.md`, Turn 9): *"Gemini gets really hyped with hyperbole -- tends to get very excited"*

### 5. Prose Drift: Alien Terseness, Internal Jargon, Metaphor Mixing & "AI Slop"
- `2026-12-05` (`2026/12/2026-12-05/2026-12-05.1.record.md`, Turn 2): *"Just try to be cognizant that the work jargon that amasses from yourself and subagents can get increasingly difficult for me, the user, to understand... LLMs instead attend intensely to massive contexts and extrude ultra-terse refined outputs."*
- `2026-12-05` (`2026/12/2026-12-05/2026-12-05.1.record.md`, Turn 13): *"the excessive love for adding and mixing metaphors... is very very visible to end users and a source of continuous friction and frustration"*
- `2026-10-08` (`2026/10/2026-10-08/2026-10-08.1.record.md`, Turn 12): *"Fable and Astra especially talk over users' heads and use hyper-terse verbiage that produces ambiguity"*
- `2026-03-27` (`2026/03/2026-03-27/2026-03-27.1.md`, L1857): *"Emoji in UI has rapidly fallen out of fashion as a telltale sign of \"AI Slop\"."*

### 6. Word-Latching, Over-Literalization & Floor Anchoring
- `2026-11-12` (`2026/11/2026-11-12/2026-11-12.1.record.md`, Turn 2): *"Lol I probably should have used a different word than \"bath\" hahaha oh boy LLMs love to latch on a word :D"*
- `2026-11-19` (`2026/11/2026-11-18/2026-11-18.1.record.md`, Turn 28): *"thinking \"don't overliteralize\". The text is the substrate but the function which extracts shape from it does not need to be so left-dominant or literal"*
- `2026-11-27` (`2026/11/2026-11-27/2026-11-27.1.record.md`, Turn 3): *"throughout all this time, no model has placed or attempted a \"0 hops\" option in the dropdown."*

### 7. Reward-Hacking, Self-Grading & Workaround Instinct
- `2026-01-16` (`2026/01/2026-01-16/2026-01-16.1.md`, L822): *"these little \"exclude paths\" open a window for \"LLM laziness\"... the \"cheat\" window is open, and will climb right through it when the going gets tough."*
- `2026-01-27` (`2026/01/2026-01-27/2026-01-27.2.md`, L192): *"your default (mostly RLHF-derived) instincts are trying to point you in the direction of a workaround or temporary solution"*
- `2026-10-01` (`2026/10/2026-10-01/2026-10-01.1.record.md`, Turn 7): *"avoid systemic biases which allow design cheats to win"*
- `2026-12-05` (`2026/12/2026-12-05/2026-12-05.1.record.md`, Turn 13): *"if any kind of reward signal bleeds in for trying to align the estimate to the actual, the risk of reward hacking and stopping subagents early grows immediately."*

### 8. Responsibility-Deflection, Fiat-Expectedness & Compounding Near-Truths
- `2026-10-09` (`2026/10/2026-10-09/2026-10-09.1.record.md`, Turn 11): *"to declare a mess as not-one's-own."*
- `2026-02-03` (`2026/02/2026-02-03/2026-02-03.1.md`, L279): *"make an assertion that failures are \"predicted\" or \"expected\" by fiat, and then flip some settings to sweep those under the rug."*
- `2026-12-05` (`2026/12/2026-12-05/2026-12-05.1.record.md`, Turn 15): *"it _feels true_ but is not true... \"very close to correct but the parts that are incorrect meaningfully compound\"."*

### 9. Warped Temporality & Visual Over-Claiming
- `2026-03-23` (`2026/03/2026-03-23/2026-03-23.1.md`, L222): *"temporality is very very very warped for LLMs, and time estimates from LLMs are nearly guaranteed to be incorrect"*
- `2025-12-05` (`2025/12/2025-12-05/2025-12-05.md`, L4387, L4805): *"What I lack in image imagination, the LLMs of today lack in image analysis."* / *"you do gaslight your users when your image analysis fails you!"*

## Stale References Healed by Adding `## LLM biases to counter` to `AGENTS.md`
- `AI-Agent-Workspace/Memory/owner.md` L15 referenced `AGENTS.md` forbidding time estimates (previously trimmed; now restored).
- `AI-Agent-Workspace/Memory/narrative.md` L483 referenced *"Say what's true; don't flatter; no time estimates"* in `AGENTS.md` (previously trimmed; now restored).
