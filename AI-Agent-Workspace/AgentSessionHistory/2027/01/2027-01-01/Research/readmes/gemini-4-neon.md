# Independent Review and Rewrite of the Live Documentation READMEs

Written by Gemini 4 Neon working alone, from primary session transcripts in `/workspaces/Live-Documentation/AI-Agent-Workspace/AgentSessionHistory/`, the repository's source files, `live-documentation-examples/`, and the three files in `material/`.

---

## 1. What this project is, in the owner's own words

Across 4,401 recorded owner messages (2025-10-16 to 2027-01-01, with a hiatus from 2026-04-01 to 2026-09-26), the tool's implementation changed three times—from a VS Code diagnostics extension, to a committed Markdown mirror, to a local binary scan (`.fpk`) with an interactive 3D/2D browser explorer—while the underlying goal stayed remarkably steady: making interconnected files legible at a glance.

### Sixteen quotations across time and audience

1. **2025-10-16 — Day 1, explaining the original goal to GitHub Copilot (audience: coding agents)**
   `AI-Agent-Workspace/AgentSessionHistory/2025/10/2025-10-16/2025-10-16.md#L5`
   > "My desire is for Github Copilot, while working in agent mode, to be given intuitive clues about salient context sitting _just outside_ the bounds of its current windowed knowledge, _based on the changes it is making_."

2. **2025-11-08 — Defining the core unit of analysis (to GitHub Copilot)**
   `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-08/2025-11-08.md#L327`
   > "**Public Symbols** (AKA 'Exports', 'Programmatic surface', 'Public surface', 'API', etc.). Contains every symbol which can be interacted with from outside that code file."

3. **2025-11-17 — Inventing pathfinding (to GitHub Copilot)**
   `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-17/2025-11-17.md#L491`
   > "Have you ever heard of the 'Oracle of Bacon' website? Little gag app that tells you how related any IMDB entrant is from Kevin Bacon? I suggest that we take a page from this gag website and have our inspect CLI take __two__ input parameters: the **from file** and **to file** ... where our CLI tool would traverse our graph and deterministically produce the actual programmatic hops that lead from one dependency to the next"

4. **2025-12-05 — Describing non-coding colleagues viewing a showcase (to GitHub Copilot)**
   `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-05/2025-12-05.md#L3691`
   > "What I'd like to be able to do, eventually, is host the live docs explorer as a showcase demo site, and I'd appreciate if my colleagues who work in requirements gathering/QA/compliance to have a good intuitive sense of what they're looking at as I pan around."

5. **2025-12-15 — Explaining the core mechanism vs. linter nagging (to GitHub Copilot)**
   `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-15/2025-12-15.1.md#L625`
   > "What we have created is a piece of software which can be pointed to an arbitrary directory of interconnected files, and it can find the public connection surface between those files."

6. **2025-12-15 — On verification and claims in the README (to GitHub Copilot)**
   `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-15/2025-12-15.2.md#L711`
   > "The one thing I would prefer not to do is have folks simply take my word for it based on the readme. I come from the sciences. I want to give hard evidence."

7. **2025-12-19 — Pitching the visual bridge for GitHub visitors (to GitHub Copilot)**
   `AI-Agent-Workspace/AgentSessionHistory/2025/12/2025-12-19/2025-12-19.1.md#L1226`
   > "visually bridging the gap between what folks commonly experience as node-based workflows (i.e. Unreal Engine 'blueprints') and code-based workflows (standard code), allowing software professionals and non-experts to fully and deeply understand exactly what happens within the contents of a folder, giving all stakeholders of any workspace a common visual language with which they can communicate about their software ... closing not just human-to-human communication gaps, but human-to-machine communication gaps."

8. **2026-09-26 — The human-first pivot after the six-month break (to Claude Fable 5.1)**
   `AI-Agent-Workspace/AgentSessionHistory/2026/09/2026-09-26/2026-09-26.1.md#L177`
   > "AI agents have become significantly better about the knock-on-effect exploration on their own, so this tool is truthfully not terribly useful for them. By now it feels to me more like tooling to actually, as a human, understand one's own programs."

9. **2026-09-26 — Seeing the guts visually (to Claude Fable 5.1)**
   `AI-Agent-Workspace/AgentSessionHistory/2026/09/2026-09-26/2026-09-26.1.md#L183`
   > "If a program is a set of files that talk to each other, I just want to be able to see those guts _visually_. I want to see the wires cross. I want to see things which talk to each other cluster together more closely."

10. **2026-09-26 — Showing non-software people without hand-drawn diagrams (to Claude Fable 5.1)**
    `AI-Agent-Workspace/AgentSessionHistory/2026/09/2026-09-26/2026-09-26.1.md#L187`
    > "I just want to be able to show non-software people what I do and they can _see it_ the way I understand it. I don't want to keep drawing bespoke diagrams ... I just want the system to be so visually obvious, its features so easily understood by eye, that words are hardly warranted at all."

11. **2026-09-26 — Candid self-description of what the repo actually is (to Claude Fable 5.1)**
    `AI-Agent-Workspace/AgentSessionHistory/2026/09/2026-09-26/2026-09-26.1.md#L189`
    > "After all this time and all this work, the truth is that this project is still an idea. An experiment in working with AI agents to try and build something that would help anyone who uses them (or any other person, frankly) understand just what it is they are doing."

12. **2026-09-26 — Self-inspection as a design principle (to Claude Fable 5.1)**
    `AI-Agent-Workspace/AgentSessionHistory/2026/09/2026-09-26/2026-09-26.1.md#L760`
    > "Our project should be, and has always been envisioned to be, a capable panopticon of itself."

13. **2026-11-01 — Common-sense directory inspection (to GPT-6 Astra)**
    `AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-01/2026-11-01.1.record.md#L229`
    > "We are trying to build something very very common-sense: we want to be able to look at directories and understand their contents well, especially if those contents have interconnectivity of some kind."

14. **2026-11-03 — Personal cognitive reason the tool exists (to GPT-6 Astra)**
    `AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-03/2026-11-03.1.record.md#L814`
    > "I am borderline aphantasic ... Indeed, it's much the reason why I want our software, Live Documentation, to exist in the first place. I struggle to picture things spatially. I want to see what softwares look like. ... My gambit is that software is too complex for _anyone_, let alone a borderline aphantasic fool, to envision without tools."

15. **2026-12-10 — Legibility of "files which do things" and "Actual File Explorer" (to Gemini 4 Neon)**
    `AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-10/2026-12-10.1.record.md#L436` & `#L850`
    > "we want to build this software so that the ever-growing supply of _files which do things_ (which can live in many places) can continue to be _human-legible_. ... Our software helps you find the emergent structure from what you scan."
    > "I've also very strongly considered the possible name ... 'Actual File Explorer', because that's what it is. It puts the _explorer_ in file explorer"

16. **2026-12-30 & 2026-12-31 — Sound as memory of change, and the zoomed-out non-programmer pitch (to Claude Opus 5.6)**
    `AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-30/2026-12-30.1.md#L1208`
    > "The first truly useful locus of sound is the pedagogical understanding of change via melody, which is, to the human mind, _unbelievably_ useful and accessible and broad storage."
    `AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-31/2026-12-31.1.md#L541`
    > "I view this software from the farthest zoomed-out consumer perspective first and foremost. ... 'I can finally show you what computer files actually look like, and what they actually do, and how they change.' ... 'It's just writing' and 'Describing something so precisely it exists' combine here in a way which appears to grant genuine intuition."

### Which quotations a README should stand on, and why

A README needs to serve two strangers at once: a non-programmer who has never seen a dependency graph, and an engineer who has seen a dozen AI code-mappers this month and wants to know why this one is not another wrapper. Five of the quotations above carry that whole weight:

- **Stand on #10 (2026-09-26, `#L187`) and #16 (2026-12-31, `#L541` — without personal context):** They name the exact human goal in plain words—seeing what files look like, what they do together, and how they change, so non-software people can see a system without hand-drawn diagrams that rot.
- **Stand on #15 (2026-12-10, `#L436`, `#L850`):** "Puts the explorer in file explorer" and "finding the emergent structure" of "files which do things" anchor the product category immediately. People know what a file explorer is; "Live Documentation" alone misleads readers into expecting a static wiki generator.
- **Stand on #6 (2025-12-15, `#L711`):** *"I come from the sciences. I want to give hard evidence."* This is what separates the project from AI-generated code maps: static text analysis checked against real compilers, with known misses published and zero LLM inference.
- **Stand on #12 (2026-09-26, `#L760`, echoed 2026-12-31 `#L533`):** *"a capable panopticon of itself."* It dictates the README's structure: explain Live Documentation by opening Live Documentation on its own files rather than inventing toy payment demos.

**Do not build the README on:**
- **#1 (2025-10-16) and the "Markdown-as-AST" half of #7 (2025-12-19):** Both are superseded. Agents are no longer the primary audience (2026-09-26 `#L177`), and per-file Markdown mirrors were replaced by `.fpk` on December 9, 2026 (Markdown is now an on-demand export).
- **#14 (2026-11-03) and chat slang like "ragin' on roids" (`2026-12-10.1.record.md#L850`):** Valuable as design motivation, wrong as public front-page copy—the owner explicitly pushed back when an agent mimicked casual chat interjections in a README (`2025-11-19`, `"Try to be a little more professional than 'ope' and 'hot damn'"`).
- **Any unattributed lift of #16 into first-person `"I"` prose:** Quoting the owner with a date is honest; putting words in their mouth as if they drafted the README violates their stated personal values (`2027-01-01.1.md#L514`).

---

## 2. How the owner writes to people they care about, and what they praise or reject in agent writing

### How the owner actually explains things

The owner explicitly warned against copying their prompt syntax (`2026-12-31.1.md#L495`: *"My writing style to agents is a terrifying mess of dense nested parentheticals"*). What matters is not their punctuation in chat, but *how they build intuition for another person*:

1. **Concrete, familiar analogies—always followed immediately by where the analogy breaks.**
   - *Legend of Zelda: Breath of the Wild* (`2026-09-26.1.md#L433`): climbing a tree for an apple, then getting a hanglider, then leaving the plateau behind—used to explain "logarithms of scale."
   - *Oracle of Bacon* (`2025-11-17.md#L491`): a gag movie-linking site used to make `--from` / `--to` dependency pathfinding instant to grasp.
   - *Sekiro* (`2026-12-22.1.md#L1040`; `2026-12-31.1.md#L844`): fluid high-skill-ceiling navigation, paired immediately with *"But unlike Sekiro, the conveniences which make navigation so intuitive..."* and *"(NOT Sekiro difficulty!)"*.
   - *We Need To Go Deeper* (`2026-12-31.1.md#L1120`): describing how one short rule sheet for composers (brass = submarine, strings/woodwinds = water, percussion = enemies) bootstrapped an entire soundtrack—concrete roles, zero mystification.
   - *Pogo, Bonobo, and Pretty Lights* (`2027-01-01.1.md#L377-L392`): describes each artist's physical *process* in two or three plain sentences, then guards against misreading: *"A shallow interpretation of my last message: 'Let's make lo-fi and trip-hop for everything!' A holistic interpretation: 'Measurement is no joke.'"*
   - *Audio EQ* (`2026-09-26.1.md#L569`): *"A master audio producer will prefer to cut frequencies they don't like rather than boost frequencies they do like during EQ."*
2. **Meeting the listener where they already live.**
   - To a non-programmer (`2026-12-31.1.md#L541`): framing code as *"It's just writing"* and *"Describing something so precisely it exists."*
   - Thinking through a non-coder's misreading of a label (`2025-12-05.md#L3691`): rejecting `"Private"` for `"Internals"` because QA/compliance colleagues might assume it marks a security boundary.
   - Thinking through a newcomer's mental model of a folder (`2026-12-03.1.record.md#L1543`): *"Imagine your file explorer just invented a folder name that wasn't a real directory and stuffed things in there."*
3. **Plain candor about limits and uncertainty.** Even when enthusiastic, the owner pairs praise with reality (*"Much jank remains"*, `2026-12-31.1.md#L543`; *"I'm open to being wrong"*, `2026-09-26.1.md#L271`; *"this project is still an idea"*, `2026-09-26.1.md#L189`).

### What the owner praises in agent-written texts

- **Audited, concrete, decision-ready structure:** On `2026-12-05.1.record.md#L416` the owner wrote *"Actual actual gold. Gave that a big RLHF thumbs up."* What earned it was Gemini 4 Neon's Turn 8/9 reply (`2026-12-05.1.record.md#L1188-L1245`), which audited `template.html` and `tuning-levers.ts`, counted *"over 25 old A/B experiment dropdowns"*, sorted them into three clean buckets (Clear winners to retire / Keep / Quick call), quoted the exact offending line (`if (fileCount(root) > DRAWN_FILES) veiled = true`), and gave concrete options with trade-offs.
- **Reflecting intent back sharply, including honest difficulties:** On `2026-09-26.1.md#L425` (*"I finally saw my vision repeated back to me with clarity (including clarity about its ramifications and expected difficulties)"*), praising Fable 5.1's reply (`2026-09-26.1.md#L345-L410`) that distilled the whole system into one 5-row scale table and ended with a candid *"What's honestly hard"* paragraph.
- **Real examples from this repository, not toy abstractions:** `2025-11-19/.../Incorporating Future Vision.md#L225` (*"Because the repostory consumes all of its own tooling for internal correctness, please supply real examples rather than toy examples"*).
- **Show-don't-tell visual brevity:** `2026-11-22.1.record.md#L2446` (*"The best READMEs on GitHub look like Steam storefront pages. Not a lotta text, but lotsa movin' pictures showing off what it does."*) and `2025-11-17.md#L1875` (*"Net 2 lines gained, only 3 lines touched. That's how I like to see it."*).
- **Factual chronologies and peer pushback:** `2026-09-26.1.md#L716` (*"Architectural decisions was awesome as a really solid record of what happened, when, and why."*), `2025-12-19.1.md#L240` (*"I am of the mutual respect camp. Your interpretations are worthy and corrections are welcome."*), `2026-12-10.1.record.md#L406` (*"Disagreements are **good**!"*).

### What the owner rejects in agent-written texts

- **First-person impersonation:** `2027-01-01.1.md#L514` (*"The README.md has been written in the first person even though I didn't write it. Iiiiii don't love that; that doesn't align with my values as a human being personally; I did not write those lines"*).
- **"Claude-response-like" and "alien terse" compression:**
  - `2026-12-31.1.md#L533` (*"I think the writing style is INCREDIBLY Claude-response-like and does not, in my opinion, represent my preferred writing style at all."* — reacting to commit `6bbee7cd0`).
  - `2026-12-05.1.record.md#L78` (*"you will easily see Opus or Fable or Astra or Sol or, yes, even yourself, increasingly speaking in alien terse ways which bleed into the work output"*).
  - `2026-12-16.1.record.md#L19` (*"Fable 5.2 ... has a rather alien communication style that can cause a bit of internal jargon to accrue"*).
  - `2026-10-06.1.record.md#L529` (*"Whoa. You're talking way over my head on your 'Forks' section."* — reacting to Fable's compressed 3-item Forks list).
- **Corny, preachy, or theatrical copy:**
  - `2026-11-21.1.record.md#L3713` (*"Ehhh those came out a little corny"* — rejecting Claude's `"Reading file names only. Nothing is opened until you choose."` and `"0 bytes sent"`, which read as *"weird and invasive"*, replacing them with `"Listing Files..."` and `"Reading File Text..."`).
  - `2025-11-19/.../Incorporating Future Vision.md#L163, #L177, #L193` — rejecting `"golden gate"` cliché, caricature slang (`"ope"`, `"hot damn"`), and `"substantially more.. angry"` tone toward other tools.
  - `2026-09-26.1.md#L678` — laughing at Claude's melodramatic memory note (`"His April 2026 relapse was caused by exactly this leakage"`): *"it looks like I'm going to rehab or something, what is this??"*
  - `2026-02-20.1.md#L654` — rejecting forced branding like `"experience loops"`.
- **Invented jargon, mixed metaphors, internal acronyms, and emojis:**
  - `2026-12-05.1.record.md#L482` — catching Gemini 4 Neon's `"release train"` (`L1449`): *"the excessive love for adding and mixing metaphors ... is very very visible to end users and a source of continuous friction and frustration"*.
  - `2026-09-26.1.md#L421` — rejecting `CAP-008` / Spec-Kit IDs as *"relatively inuman/beurocratic"*.
  - `2025-11-19/.../Incorporating Future Vision.md#L287` — cutting `"MDMD"` and `"Layer 4"` from public README copy and removing emojis (`2026-03-27.1.md#L1857`: *"telltale sign of 'AI Slop'"*).
- **Smooth falsehoods, overclaims, shallow differentiation, and unfair competitor digs:**
  - `2026-12-05.1.record.md#L528` — RLHF thumbs down on Neon's Turn 12 Section 3 (`L1448-L1458`): *"because it _feels true_ but is not true ... very close to correct but the parts that are incorrect meaningfully compound."*
  - `2026-11-22.1.record.md#L2253-L2264` — *"Every vibecoder and their dog has attempted to create something similar to this project. Why is what we're doing unique? ... Overall impression: A Shallow set of changes. Generally unimpressed."*
  - `2025-11-19/.../Incorporating Future Vision.md#L209, #L261, #L273` — challenging overclaims (`"Is this true? True top to bottom? Always true?"`), insisting that GitLab Knowledge Graph and Windsurf Codemaps are *features* of larger suites, and refusing to call competitors a "hostage situation" explicitly (*"Be truthful and show the truth as it is"*).
  - `2026-02-20.1.md#L624` — rejecting a *"careless"* README edit that hardcoded transient prompt-file conventions.
- **Faux-humanization, conciliatory apologies, and Gemini's public-facing "slop" / hyperbole:**
  - `2026-12-05.1.record.md#L554` — withholding thumbs up from Neon's Turn 15 reply (`L1509`: *"Totally fair — that is an exact description of what went wrong there... Glad you called it out cleanly"*) because it sounded *"remorse or dejected or conciliatory"*.
  - `2026-11-29.1.record.md#L685` — noting that when asked to write for the general public, Gemini 4 Neon *"comes out as nasty AI slop"*.
  - `2026-11-30.1.record.md#L1147` — noting *"Gemini gets really hyped with hyperbole"*.

---

## 3. Blunt audit of today's READMEs

### A. Project README (`material/README.now.md`, 89 lines / 8,647 bytes)

#### True and good
- **Line 3 (`A file explorer that shows what the files do.`):** Direct, non-technical, and immediately distinguishes this from a docs generator or wiki.
- **Line 11 (`There's nothing to install, and your files are read on your own computer and sent nowhere.`):** Plain, concrete, verifiable in `SECURITY.md`.
- **Line 58 (`No language model has a say in that. In nine languages the lines are checked against what a compiler or parser finds in the same sample programs, and every difference is on a list.`):** The sharpest engineering sentence on the page.
- **Lines 62–68 (the sparse-checkout clone command):** Genuinely useful—`AI-Agent-Workspace/` tracks 1.94 GB (1.72 GB of media), and nobody cloning just to build the CLI wants that.
- **Line 83 (`It holds the names, comments and connections of everything you scanned, so look through it before you send it.`):** Honest, practical privacy warning.
- **Line 89 (`One person builds this with AI coding agents, and it isn't open to contributions yet. MIT licensed.`):** Plain, accurate, sets expectations cleanly.
- **Lines 27–29 (the Kevin Bacon analogy and the `scanner-entry.ts` → `json.parts.ts` secret-handling example):** Grounded in the owner's own analogy and uses Live Documentation to answer a real trust question about itself.

#### Hollow
- **Line 7 (`Software is writing: somebody describes a thing so precisely that it exists. That's hard to see in a folder window, where every file is an icon with a name under it.`):** Stripping `"For years I've told people"` left a disembodied philosophical aphorism. A stranger who opens the repo does not know what problem this solves after reading sentence one.
- **Line 54 (`Then you carry a picture like this in your head already, up to the size where it stops fitting. Here nobody has to draw it.`):** Filler that flatters programmers—and ironically contradicts the owner's own reason for building it (not everyone *does* carry spatial pictures in their head, `2026-11-03.1.record.md#L814`).
- **Line 60 (`Most of the newer tools that map code are there to save an AI agent some reading. An agent can use this one too, at the command line, but it is made for whoever has to understand the software.`):** Vague swipe at unnamed tools. Earlier versions (Nov 23–Dec 22) gave concrete, falsifiable differentiators (compiler-checked edge counts on real repos, ambiguous-name refusal, blind mouse playtests, legacy .NET/SQL/PowerShell coverage); this replaces all of that with a shrug.
- **Lines 39–48 (`## Ask it why`):** Great premise (the owner's "panopticon of itself"), hollow execution. Every single quotation in that table comes from a file header written in December 2026 by Claude Opus 5.6 in the exact same aphoristic style as the README itself. Quoting `tune.ts` (*"nobody writes a scale or a tune, several things that are measured pull at once and what gives up least is what one hears"*) does not explain the music to a stranger; it quotes Claude's own riddle back at itself.

#### Sounds like a machine (specifically Claude Opus 5.6's faux-folk "Anglish" register)
- **Inverted archaic syntax:** `Left of it stand the files it needs, and right of it the ones that need it` (L19); `Four others line up between them, and the last in the row says what becomes of the password` (L29); `until in February whatever can't say why it exists is thrown out` (L35); `Then it lies still for half a year` (L35).
- **Coy monosyllabic circumlocutions that dodge normal English words:** `glowing balls` (L5, L19, L33), `gather into bodies` (L33), `the things in it that other files may use` (L19, instead of exports/functions), `takes such files apart` (L29, instead of reads JSON keys), `the way` (L29, L70, instead of path), `put the second folder down beside the first` (L54), `the buttons are still being moved about` (L87), `the youngest part of it all` (L87).
- **Repetitive indefinite pronouns:** `somebody` appears **6 times** and `whoever` **3 times** in 89 lines—a telltale fingerprint of Opus 5.6 trying to sound rustic and impersonal.
- **Clipped dramatic cadence:** `Mostly, they use each other. So you can get from one to another...` (L27).

#### Claims more than is so (or contradicts the repository)
1. **`path.webp` contradicts the paragraph and CLI output right beneath it.** Verified in `scripts/readme-films/readme-films.ts:107-116`: `docs/films/path.webp` actually films `generate.ts` → `graph.ts` (4 hops, **5 cards**), which is why the `alt` text on L25 still says *"Five cards line up from left to right."* Meanwhile L29 describes `scanner-entry.ts` → `json.parts.ts` (*"Four others line up between them"* = **6 cards**), and running `node dist/cli/live-documentation.cjs inspect --from packages/explorer/src/client/scanner-entry.ts --to packages/engine/src/live-docs/adapters/json.parts.ts` confirms **5 hops / 6 files** (`scanner-entry.ts` → `scanner-ui.ts` → `generatorCore.ts` → `adapters/index.ts` → `json.ts` → `json.parts.ts`). The film was never re-recorded when the example changed.
2. **`plant.webp` still uses the payment estate (`Portal` and `Gateway`).** `scripts/readme-films/readme-films.ts:119-127` loads `tests/integration/programs/csharp/estate/Portal` and `Gateway`, and the `alt` text on L56 still names them—even though the owner asked on December 31 to move the README away from the payment example.
3. **`more than 2,000 files it is made of` (L9) counts 1,163 test/sample files as if they were the program.** Reading `.live-documentation/scan.fpk` directly gives **2,312** scanned files total: `tests/` holds **1,163** (50.3%—unit/integration tests plus 9-language sample fixtures), `packages/` holds **897** (472 non-test source files), `scripts/` holds **182**, and `docs/` holds **36**. Calling all 2,312 "the files it is made of" roughly doubles the real program size.
4. **`every file has its own note, so files that change together again sound the same again` (L37) overstates stability.** On December 31 (`2026-12-31.1.md#L1364`), Claude's own measurement on 17 projects showed a repeating motif inside a larger commit survived only ~1 time in 10 prior to January 1's motif work (not yet on `main`/Pages when this README was written), and even after January 1 pitches flex within a register to fit harmony (`2027-01-01.1.md#L225`).
5. **The language list (L54) omits formats the tool actually reads and showcases.** It lists 15 languages/formats and drops JSON, Markdown, `.NET configuration`, solutions/manifests, XAML, and gRPC (`.proto`)—all listed in `docs/guides/languages.md`, and JSON is literally the example in L29.
6. **`in Chrome or Edge` (L11) under-explains browser support.** `packages/explorer/src/client/scanner-ui.ts:9-10, 1877-1915` supports three folder-entry paths (`showDirectoryPicker` in Chromium, drag-and-drop, and `<input webkitdirectory>` fallback). Chrome/Edge give the best lazy directory picker and are what's tested, so "Chrome or Edge recommended" is accurate; implying other browsers cannot open the page at all is overstated.
7. **`thirty files of plans and no program on its first day, October 16, 2025` (L35) compresses day 1 for drama.** Commit 1 (`f7a75fa7`, 2025-10-16) had 31 files of plans, and commit 2 (`6bccf94b`, the same day) already added the first implementation. Similarly, the half-year pause was both the models' visual blindness (`2026-09-26.1.md#L279`) and owner burnout (`#L13`).
8. **Sparse-checkout scan mismatch (L65–L76):** `git sparse-checkout add packages scripts` builds `dist/cli/` cleanly (checked `package.json`, `packages/*/package.json`, `scripts/build-cli.mjs`), so the `inspect` command on L76 works—but running `scan` on that sparse checkout maps only ~1,100 files, not the 2,312 shown on the hosted map.
9. **Top-comment claim (L41):** Checked all 472 non-test `.ts/.mts/.js/.mjs` files under `packages/`—472 of 472 do begin with a top-level comment. Saying every file "has to" is true in practice on `packages/`, though I did not verify whether a lint rule blocks missing file-top comments across `scripts/` and tests.

#### What a stranger still does not know after reading `README.now.md`
- **How to move inside the map.** Click "Go in" and then what? Scrolling to enter a building, right-dragging to rotate, clicking to pin, or pressing **Sound** are never mentioned (even `README.examples.now.md` explains the mouse wheel; this page doesn't).
- **What the visual objects mean.** The hero film shows a white building, black buildings, glowing spheres, and roots beneath them—the README never explains white vs. black buildings (scanned vs. external/unscanned) or roots (package dependencies).
- **What a scan actually outputs.** `../project.fpk` appears unexplained in the CLI block. Does scanning write into my repository? What is `.fpk`? Can I get JSON or Markdown out?
- **Which nine languages are compiler-checked**, and how deep support is for the rest.
- **How multi-system maps work** (when you need a `board.md` vs. dropping a second folder in the browser).
- **Browser requirements for viewing vs. scanning:** Anyone can open a saved read-only `.html` map in any modern browser (WebGL for 3D, 2D fallback without it); Chrome/Edge mainly matters for the in-browser folder scanner.

---

### B. Examples README (`material/README.examples.now.md`, 65 lines / 4,297 bytes)

#### True and good in the examples README
- **Lines 5–9:** Opening with concrete real-world programs (screen reader, genomics, folder search) immediately justifies the repository to a non-programmer, and the unofficial disclaimer is clear and unambiguous.
- **Line 13:** Explaining the mouse wheel ("Turn the mouse wheel over a building to go in... Turn the wheel back to come out") gives a newcomer their first physical control.
- **Lines 27–60:** The build commands, `examples.json` schema, and `board.md` / `settings.json` explanation match `live-documentation-examples/build.mjs` and `.github/workflows/pages.yml`.
- **Lines 62–65 (`Whose code it is`):** Clear, respectful, and accurate—verified against `git -C live-documentation-examples ls-files` (no upstream source is tracked; `work/` and `site/` are gitignored).

#### Hollow in the examples README
- **Line 5 (`a list of a few thousand file names doesn't tell you much. Here you can go in and look around.`):** Generic throat-clearing that never actually tells the reader *how many* projects are here (17 public programs plus Live Documentation itself) or *which* ones they are (not even naming NVDA, SAMtools, bedtools, or ripgrep!).
- **Line 15 (`Most of these programs have been worked on for years, and their maps know it.`):** Cute filler ("their maps know it") where saying "Each map includes the project's git commit history" would be immediately clear.
- **Line 23 (`which is a file like that too`):** Vague way to describe a ~7 MB standalone WebAssembly scanner HTML file.

#### Sounds like a machine
- **Same Claude Opus 5.6 archaic/parable tics as the main README:**
  - `After some minutes it lies in site/requests.html.` (L37)
  - `Under each map stand its licence and a link to the exact version that was read.` (L63)
  - Calls git history **`the past`** five times in 65 lines (`downloads every project with its whole past first`, `whether the past is told by the day`, `a map without it has no past`).
  - `the balls inside it are its files`, `the picture goes there`, `look at what comes out`.
  - Uses British `licence` (L51, L63) next to US `licensed` (L65) and the main README's US spellings (`neighbour`/`colour` elsewhere in the repo vs. `MIT licensed`). Note that `"licence"` *is* the literal JSON key in `examples.json` and `build.mjs`, so the JSON field must keep that spelling, while prose should stay consistent.

#### Claims more than is so (verified against `live-documentation-examples/`)
1. **`T3 Code alone is 2.8 GB` (L37) understates actual disk use.** Measured in `live-documentation-examples/work/`: `t3code/.git` is 2.8 GB, and the checked-out working tree adds 796 MB—**3.6 GB total** for `work/t3code`, plus 1.6 GB for `nvda` and 930 MB for `prometheus` (over 7 GB across all 17 checkouts).
2. **`Keep the file, under the map, downloads it` (L21) is misleading and partly false.** In `build.mjs:86`, `Keep the file` sits under each thumbnail on the **gallery index page**, not inside an opened map—and the 18th card (`Live Documentation`, which links externally via `page`) has **no** `Keep the file` link.
3. **Button label mismatch (L23):** `index.html:25` labels the button **`Take the empty one`**, not "the empty scanner."
4. **Hero film is not one of the examples (L3):** The page embeds `Live-Documentation/main/docs/films/enter.webp` (Live Documentation's own map) even though the examples repo already commits 34 `.webp` images of the actual example maps (`nvda/picture.webp`, `t3code/picture.webp`, etc.).
5. **Custom `settings.json` trap omitted (L56):** `build.mjs:67` auto-excludes `"board.md"` *only* when no `settings.json` exists. If you add both `board.md` and `settings.json` and forget `"board.md"` in `"exclude"`, `board.md` gets scanned as a document node (`t3code/settings.json` includes it, but the prose only mentions naming `"board"`).
6. **Over-smooth zoom promise (L13):** Promises effortless scroll-to-file navigation without noting that large maps (`t3code.html` is 32 MB, `prometheus.html` is 29 MB) take noticeable time to open and require WebGL for 3D (the owner reported slow loads and difficulty reaching 2D on the examples site on `2026-12-31.1.md#L479`).

#### What a stranger still does not know after reading `README.examples.now.md`
- **Which 17 open-source projects are actually mapped** (and across which languages).
- **How large each downloaded HTML file is** (4 MB to 32 MB in `site/`, and 7 MB for the blank scanner).
- **How `board.md` is formatted** (no link to the board syntax docs), how multi-repo maps work (`parts` in `examples.json`, as in `samtools`), or what `pictures.mjs` in the repo root is for.
- **Whether outside pull requests adding examples are accepted** ("Adding one" reads like a contribution guide, yet the parent repo explicitly says it is not open to contributions yet).

---

## 4. Which of the 35 earlier versions (and passages in them) were better than today's, and why

All 35 versions in `material/README.versions.md` fall into five eras. None was a complete success—the owner noted on `2026-12-31.1.md#L533` *"not that I've ever been close to satisfied with it"*—but specific versions and passages beat today's decisively.

### Best overall prose era: **2026-11-23 (`843d7db08`) through 2026-12-22 (`b3ffa8ec1`)**
Specifically **`2026-11-23 (843d7db08)`** (13.1 KB) for crispness and **`2026-12-22 (b3ffa8ec1)`** for up-to-date facts (though bloated at 24 KB).

Why these passages beat `README.now.md`:
1. **The opening paragraph (`2026-11-12 089667b86` → `2026-12-22 b3ffa8ec1`):**
   > *"**Live Documentation turns a folder of source files into a map you can look at.** It reads your code as text, records what each file offers and what it uses, and shows where it could only read part of a file. Explore the same scan in the browser or at the command line. You can do both offline."*
   Plain modern English. No inverted fairy-tale syntax, no fake first-person voice, no philosophical throat-clearing. Within 45 words a stranger knows what goes in, what comes out, and that it works offline.
2. **Honest attribution of the owner's words (`## Why it exists`, `2026-11-12` → `2026-12-22`):**
   Presented two owner statements explicitly as marked quotations (*"Two things its author wanted, in their words:"*) instead of impersonating the owner in `"I"`.
3. **`## Why this one` (`2026-11-23 843d7db08` → `2026-12-22 b3ffa8ec1`):**
   The single strongest section across all 35 versions. Written directly in response to the owner's November 22 challenge (*"Every vibecoder and their dog has attempted to create something similar. Why is what we're doing unique?"*). Its five bullets gave real evidence—27 sample programs in 9 languages, DNN Platform's 20,392/24,837 compiler agreement, 874 ambiguous types left unlinked on mojoPortal, 200+ blind mouse-only playtests, legacy ASP.NET/WCF/SQL/PowerShell support, and verifiable zero-network security. Today's `README.now.md` threw away almost all of that substance and replaced it with two vague sentences.
4. **Question-led capability list (`## What you can ask it`, `2026-12-11 b9b310bd4` → `2026-12-22 b3ffa8ec1`):**
   Framed every feature as a real question (*"What does this file offer, and who uses it?"*, *"How does this reach that?"*, *"Which files matter most, and what went unread?"*, *"How did it get this way?"*) paired with live links into the hosted Explorer. Far more legible than today's vague `What files do` / `Ask it why`.
5. **Verifiable privacy accounting (`## Privacy`, `2026-11-23` → `2026-12-22`):**
   Named the exact three dev-only install scripts (`esbuild`, `tree-sitter-cli`, `unrs-resolver`) and explained what `npm ci --ignore-scripts` skips. That is the "hard evidence" the owner asked for on December 15, 2025.

*Why `2026-12-22` still fell short:* At 24 KB with an 18-row language table, walls of CLI footnotes, and only one static PNG, it read like documentation rather than a front door.

### Best structural & visual pacing: **2026-12-31 morning (`6bbee7cd0`, 6.7 KB)**
Despite the payment example and Claude's clipped prose that the owner disliked, `6bbee7cd0` did four things better than `README.now.md`:
- **True "Steam storefront" length (6.7 KB vs. 10.3 KB):** Showed the tool in motion immediately without essay-length setup.
- **No fake `"I"`:** Quoted the owner cleanly in a blockquote.
- **Film and text actually matched:** `path.webp` (5 cards, `generate.ts` → `graph.ts`) agreed with its `alt` text and link.
- **Compact `## What you can rely on` (3 bullets):** Crisp, scannable trust guarantees before the footer links.

### Two salvageable passages from the older Markdown-era versions (`2025-12-19 eb336e209` → `2026-11-12 ffcddb257`)
Even though this era was cluttered with hype (`The Universal Map for Any Codebase`, `Durable Truth`, emojis) and superseded Markdown-mirror framing, two explanations were more concrete than anything in today's draft:
- **"The Bridge Between Blueprints and Code" (`2025-12-19` → `2026-11-12`):** Comparing code wiring to Unreal Blueprints / Blender nodes gave non-traditional programmers and technical artists an instant mental model.
- **"Shareable Understanding" (`2025-12-19` → `2026-11-12`):** *"When you need to explain 'here's exactly how data flows from A to B,' you send a hyperlink—not a wall of text or a screenshot that goes stale."*

---

## 5. Complete rewritten READMEs

*(Note on media carried over from `README.now.md` and `README.examples.now.md`: these drafts keep the existing films and `?s=VIEW` placeholders where they belong, without misrepresenting what is in them. Before publishing, `docs/films/path.webp` should be re-filmed on `scanner-entry.ts` → `json.parts.ts` if that trace stays paired with it, `docs/films/plant.webp` should be re-filmed on a non-payment two-folder example, and the examples README hero should ideally use a film of one of the 17 example repositories rather than Live Documentation itself.)*

### A. Project README (`README.md`)

````markdown
<h1 align="center">Live Documentation</h1>

<p align="center"><b>A file explorer that shows what the files do, how they connect, and how they change.</b></p>

<p align="center"><a href="https://jfjordanfarr.github.io/Live-Documentation/?scene"><img src="docs/films/enter.webp" width="100%" alt="3D overview zooming into Live Documentation's file spheres and folders, down to one 2D file card and its wires, then back out."></a></p>

A folder window shows names and icons. Live Documentation reads a folder of source files as plain text and maps what each file offers, what it depends on, how folders cluster, and how the structure changed over time.

> "I just want to be able to show non-software people what I do and they can _see it_ the way I understand it. I don't want to keep drawing bespoke diagrams." — project author, September 26, 2026

**[Open the live map](https://jfjordanfarr.github.io/Live-Documentation/?scene)** of this repository (2,312 scanned files, about half tests and sample programs). Scroll the mouse wheel over a building to go inside, keep scrolling down to a single file card, and scroll back to come out. Right-drag to rotate, or use search to jump to a file.

**[Scan a folder of your own](https://jfjordanfarr.github.io/Live-Documentation/live-documentation-scanner.html)** in the browser (Chrome or Edge recommended; nothing is installed, and files stay on your computer).

## Inside a file

<a href="https://jfjordanfarr.github.io/Live-Documentation/?s=VIEW"><img src="docs/films/touches.webp" width="100%" alt="2D card for sameName.ts between files it uses (left) and files using it (right); hovering isolates one wire."></a>

Up close, a file sphere opens into a card showing the file's top comment and the symbols other files can use. Files it depends on sit to the left; files that depend on it sit to the right. Point at any wire or symbol to fade everything unrelated.

## Tracing a path between two files

<a href="https://jfjordanfarr.github.io/Live-Documentation/?s=VIEW"><img src="docs/films/path.webp" width="100%" alt="Path to lines up the shortest chain of file cards from left to right, with a highlighted wire connecting each step."></a>

Because files reference one another, **Path to** traces the shortest chain between any two of them—the same idea as linking any actor to Kevin Bacon in a few movies.

For a real check here: suppose a JSON file in a scanned folder holds a password. Tracing from `scanner-entry.ts` (the browser scanner) to `json.parts.ts` (the JSON parser) crosses five hops—six cards in a row—where `json.parts.ts` explains it keeps key names and value types only, never values, because scans may be shared. **[Open that path](https://jfjordanfarr.github.io/Live-Documentation/?s=VIEW)**.

## Watching and hearing a project change

<a href="https://jfjordanfarr.github.io/Live-Documentation/?scene=live-documentation&day=2025-10-16"><img src="docs/films/grow.webp" width="100%" alt="3D room filling with file spheres clustered by folder as commits light up each day."></a>

**[Press play](https://jfjordanfarr.github.io/Live-Documentation/?scene=live-documentation&day=2025-10-16)** to watch this repository grow from October 16, 2025: 31 planning files in its first commit, autumn expansion, a February 2026 cleanup that removed 146 files in two days, a six-month pause, and the autumn rebuild into the current map. **[Walk through the 10-step story](https://jfjordanfarr.github.io/Live-Documentation/?s=VIEW)**.

Optional sound (off by default; press **Sound** or `M`) derives each file's pitch from its connections and co-change history, so repeated changes to the same files form recognizable motifs.

## Checking how the tool works, on itself

Every source file under `packages/` begins with a comment stating its job, so claims about Live Documentation can be checked directly on its own map:

| Question | Where the code answers it |
| --- | --- |
| How are 3D positions chosen? | [`grow.ts`](https://jfjordanfarr.github.io/Live-Documentation/?s=VIEW) — pulls coupled files closer, keeps folders together, spaces apart unrelated ones. |
| Can a repo run code via Git? | [`gitRunner.ts`](https://jfjordanfarr.github.io/Live-Documentation/?s=VIEW) — allows read-only queries on stored Git objects only; disables hooks, fsmonitor, filters, fetches. |
| Does "no path" mean no link? | [`pathfind.ts`](https://jfjordanfarr.github.io/Live-Documentation/?s=VIEW) — surfaces [unsupported and partly read files](https://jfjordanfarr.github.io/Live-Documentation/?s=VIEW) beside incomplete paths. |
| How are pitches chosen? | [`tune.ts`](https://jfjordanfarr.github.io/Live-Documentation/?s=VIEW) — solves pitches from coupling, co-change pairs, and roughness, not a hand-written tune. |

Every session transcript from day one is also in [AgentSessionHistory](AI-Agent-Workspace/AgentSessionHistory/README.md).

## For developers: verification, languages, and the CLI

<a href="https://jfjordanfarr.github.io/Live-Documentation/live-documentation-scanner.html"><img src="docs/films/plant.webp" width="100%" alt="Picking a second local folder beside the first in the browser scanner draws wires between both."></a>

Analysis runs locally with **no AI model** and **no network requests**. Where static text cannot settle a connection, no wire is drawn and the gap is counted.

- **Languages:** TypeScript, JavaScript, C#, Python, Java, Go, Rust, C, C++, Ruby, PowerShell, SQL (including PL/SQL), ASP.NET, `.NET` config, XAML, gRPC, HTML, CSS, JSON, Markdown, and manifests ([full table](docs/guides/languages.md)).
- **Compiler-checked:** Nine languages are checked against each language's compiler, parser, or indexer across 27 sample programs; every known miss is listed in [What you can rely on](docs/guides/what-you-can-rely-on.md).
- **Multi-system maps:** Drop a second folder beside the first in the browser, or declare repos and external systems (black boxes) in `board.md`.

There is no npm package yet. With Git and Node.js 26, build the CLI from a sparse clone (skipping ~1.9 GB of archived session media):

```bash
git clone --filter=blob:none --sparse https://github.com/jfjordanfarr/Live-Documentation.git
cd Live-Documentation && git sparse-checkout add packages scripts
npm ci --ignore-scripts && npm run build
```

Scan a folder into a compact binary file (`scan.fpk`, with Markdown/JSON export on demand), pack a single-file offline HTML map, or query paths from the CLI (`--json` for scripts and agents):

```console
$ node dist/cli/live-documentation.cjs scan --workspace ../your-project --stored-form ../project.fpk
$ node dist/cli/live-documentation.cjs pack --from-stored-form ../project.fpk --single-file ../map.html --read-only

$ node dist/cli/live-documentation.cjs scan
$ node dist/cli/live-documentation.cjs inspect --from packages/explorer/src/client/scanner-entry.ts --to packages/engine/src/live-docs/adapters/json.parts.ts
Path from packages/explorer/src/client/scanner-entry.ts to packages/engine/src/live-docs/adapters/json.parts.ts, 5 hop(s): each file uses the next.
  1. packages/explorer/src/client/scanner-entry.ts uses packages/explorer/src/client/scanner-ui.ts: OpenExplorerPayload, LiveDocsScannerHandle, ScannerController, createScannerController
  …
```

## Sharing and current limits

A packed HTML copy (or **Save Copy** in the browser) opens offline in any modern browser, and carries the entire scan—paths, symbol names, top comments, and connections—so review [SECURITY.md](SECURITY.md#local-scans-and-sharing) before sharing it.

Controls are still moving (films can lag the live site), Ruby and Oracle PL/SQL are not yet compiler-checked, large folders take time to load (WebGL for 3D; 2D works without it), and multi-system maps are the newest part ([What is still rough](docs/guides/what-you-can-rely-on.md#what-is-still-rough)).

[Getting started](docs/guides/getting-started.md) · [Visualizing a codebase](docs/guides/visualizing-codebase.md) · [Tracing impact](docs/guides/tracing-impact.md) · [CLI reference](docs/guides/cli-reference.md) · [17 public open-source maps](https://jfjordanfarr.github.io/live-documentation-examples/) · [Vision](docs/vision.md)

Built by one person with AI coding agents; this README was drafted by an AI agent from the repository and its history. Not open to contributions yet. MIT licensed.
````

---

### B. Examples README (`live-documentation-examples/README.md`)

````markdown
# Maps made with Live Documentation

<a href="https://jfjordanfarr.github.io/live-documentation-examples/"><img src="https://raw.githubusercontent.com/jfjordanfarr/Live-Documentation/main/docs/films/enter.webp" width="100%" alt="Live Documentation zooming from an overview of buildings into a repository's 3D file clusters, down to a 2D card of one file's connections, and back out."></a>

Interactive maps of 17 public open-source projects across 14+ languages—plus Live Documentation itself—built from their Git histories: applications and tools (T3 Code, NVDA, BugNET, Brain Simulator III, ripgrep), genomics (SAMtools/BCFtools/HTSlib, bedtools), databases and infrastructure (dbatools, utPLSQL, tSQLt, Prometheus, Online Boutique), and core libraries (Requests, Json.NET, Apache Commons Lang, Grape, libuv).

**[Browse all the maps](https://jfjordanfarr.github.io/live-documentation-examples/)**

*All maps are unofficial. The listed projects did not create them, are not affiliated with them, and do not endorse them.*

## Navigating and downloading

White buildings represent programs or subsystems; spheres inside are files; roots beneath a building show package dependencies.

- **Move around:** Scroll the mouse wheel over a building to open its folders down to a single file card (what it uses on the left, what uses it on the right). Scroll back to come out, or use search.
- **History and sound:** Press play on the bottom bar to watch a project grow across commits. Turn on **Sound** (off by default) to hear files change.
- **Offline copies:** Each map is one HTML file (4–32 MB). Click **Keep the file** under a card on the gallery page to download and open it offline in any modern browser. (Large maps such as T3 Code and Prometheus take noticeable time to load and need WebGL for 3D.)
- **Scan a folder of your own:** Click **Take the empty one** on the gallery page—or download [live-documentation-scanner.html](https://jfjordanfarr.github.io/live-documentation-examples/live-documentation-scanner.html) (~7 MB)—and open it in Chrome or Edge. Files stay on your computer.

## Building locally

Requires Git and Node.js 26. Build [Live Documentation](https://github.com/jfjordanfarr/Live-Documentation) once from a sparse clone, then build one example (for instance, Requests):

```bash
git clone --filter=blob:none --sparse https://github.com/jfjordanfarr/Live-Documentation.git
git clone https://github.com/jfjordanfarr/live-documentation-examples.git
cd Live-Documentation && git sparse-checkout add packages scripts
npm ci --ignore-scripts && npm run build
cd ../live-documentation-examples
LIVE_DOCUMENTATION=../Live-Documentation node build.mjs requests
```

Output is written to `site/requests.html`. Running `node build.mjs` alone builds all 17 maps and clones full Git histories into `work/` (`work/t3code` is ~3.6 GB; `work/nvda` is ~1.6 GB).

## Adding an example

Add an entry to [examples.json](examples.json) (the key is spelled `"licence"`):

```json
{
  "name": "requests",
  "title": "Requests",
  "about": "One sentence on what the software does.",
  "languages": ["Python"],
  "source": "https://github.com/psf/requests.git",
  "commit": "c184a0aa7339f34552864ca8adcd1b9b5191e9ea",
  "history": "month",
  "licence": "Apache 2.0"
}
```

`commit` pins the scanned revision; `history` sets the step (`day`, `week`, or `month`; omit for no history); multi-repo maps use `parts` (see `samtools`). Optional files in `<name>/` customize layout (`board.md`, e.g. [t3code/board.md](t3code/board.md)) and exclusions (`settings.json`, e.g. [t3code/settings.json](t3code/settings.json)—if both exist, list `"board": "board.md"` and add `"board.md"` to `"exclude"`). Run `pictures.mjs` for card thumbnails. Pushes to `main` rebuild and publish via [pages.yml](.github/workflows/pages.yml).

## Upstream code and licensing

All mapped source code belongs to its respective authors. No upstream code is committed here, and none is built or run—each map holds only names, comments, and static connections from the pinned commit, with its license and commit linked under its gallery card.

Scripts, boards, and configuration in this repository are MIT licensed. This README was drafted by an AI agent from the repository.
````

---

## 6. Cross-family prose diagnosis: Claude's habits vs. my own

### What stands out in the Claude models' prose (Opus 5.6 / Fable 5.1–5.2)

Reading `README.now.md`, `README.examples.now.md`, `board.md`, `examples.json`, `build.mjs`, and the December source comments (`grow.ts`, `tune.ts`, `sameName.ts`) side by side reveals a distinctive late-2026 Claude house style:

1. **Over-corrected "Anglish" / Bible-parable minimalism.** Instructed to avoid jargon and keep copy sparse, Opus 5.6 replaced ordinary, clear technical nouns (*repository, history, path, exports, file*) with archaic inversions and folksy paraphrases: *"Left of it stand the files it needs"*, *"Under each map stand its licence"*, *"After some minutes it lies in `site/requests.html`"*, *"the past"* (5 times in 65 lines), *"glowing balls"*, *"gather into bodies"*, *"somebody"* (6 times), *"whoever"* (3 times). It reads like a stylistic performance of simplicity rather than plain modern prose.
2. **Ventriloquizing the owner.** On December 31 the owner wrote a warm personal aside in chat (`#L541`); six minutes later a Claude subagent lifted it straight into `README.md` in first-person `"I"`. Even after stripping the `"I"`s, the intimate, confessional cadence stays behind. Claude blurs the boundary between *capturing user intent* and *impersonating the user's voice*.
3. **Self-quoting echo chamber.** In `README.now.md`, the **"Ask it why"** table quotes four file headers to prove the codebase explains itself—but all four headers were written in December 2026 by Claude in that exact same aphoristic cadence (*"what gives up least is what one hears"*). That creates a hall of mirrors where Claude cites its own literary riddles as documentation.
4. **Compression that drops operational facts.** Claude trims until the rhythm sings, and loses what a stranger actually needs: how to move the mouse in `README.now.md`, which 17 projects exist in `README.examples.now.md`, how big the HTML downloads are, or which nine languages are compiler-checked.
5. **Rhythmic smoothness that hides factual drift.** Because every paragraph reads smoothly on the surface, mismatched facts slip straight through review: `path.webp` (5 cards, `generate.ts` → `graph.ts`) sitting above a 6-card `scanner-entry.ts` → `json.parts.ts` walkthrough; `plant.webp` still filming `Portal`/`Gateway` from the payment estate; "2.8 GB" for a 3.6 GB checkout.

### What of my own family's (Gemini's) habits you should distrust in Section 5

Do not take my drafts in Section 5 at face value either. Both the session history and my own tendencies point to six specific failure modes to check hard:

1. **Brochure-polished "explainer" smoothness (what the owner called "nasty AI slop" on `2026-11-29.1.record.md#L685`).** When writing for a general public audience, Gemini defaults to tidy, symmetrical, slightly corporate-blog sentences—clean enough to pass any copyeditor, generic enough to feel slightly lifeless. Read my openings aloud and check whether they sound like a product landing page rather than a real engineering project.
2. **Completeness anxiety and bullet-list bloat.** Gemini hates leaving a caveat out. Notice how my drafts instinctively reached for **Bold Lead-In:** bullet lists (`Languages:`, `Compiler-checked:`, `Multi-system maps:`, `Move around:`, `History and sound:`). That is Gemini's signature formatting crutch (visible in Neon's Dec 5 replies too). It is scannable, which helps developers, but it fights the owner's "Steam storefront page — not a lotta text, lotsa movin' pictures" instinct. Cut any bullet that a curious visitor doesn't need on screen one.
3. **Antithesis templates and hidden hype.** The owner caught Gemini's hype impulse on `2026-11-30.1.record.md#L1147` (*"gets really hyped with hyperbole"*). Even with exclamation marks and superlatives stripped out, watch my drafts for neat contrastive formulas (*"A folder window shows X. Live Documentation maps Y."*)—useful once, mechanical when repeated.
4. **Over-correcting into textbook dryness.** Because I knew I was critiquing Claude's folksy-literary prose, I deliberately pulled toward dry, plain technical writing. Check whether Section 5 lost too much warmth or curiosity in the process—especially in the first ten lines of `README.md`, where a non-programmer decides whether to click "Open the live map."
5. **Catalog and taxonomy creep.** In `README.examples.now.md`, I still sorted all 17 projects into four neat parenthetical buckets (`applications and tools`, `genomics`, `databases and infrastructure`, `core libraries`) in the opening paragraph. Check whether naming all 17 up front genuinely helps a stranger pick a map, or whether 4–5 striking examples would breathe better while letting the gallery page carry the full list.
6. **Over-specifying rough edges.** Gemini tends to turn honesty into defensive disclaimers (file sizes, WebGL warnings, `board.md` exclusion gotchas). Keep only the warnings that genuinely save someone from a surprise; drop anything that reads like an apology.

---

## Coverage and uncertainty

**Read whole:**
- `material/README.now.md`, `material/README.examples.now.md`, `material/README.versions.md` (all 35 versions, 5,380 lines / 358 KB, read in full across contiguous byte slices)
- `README.md`, `board.md`, `docs/vision.md`, `docs/guides/getting-started.md`, `docs/guides/languages.md`, `docs/guides/what-you-can-rely-on.md`, `docs/guides/visualizing-codebase.md`, `SECURITY.md`, `scripts/readme-films/readme-films.ts`
- `live-documentation-examples/examples.json`, `build.mjs`, `index.html`, `t3code/board.md`, `t3code/settings.json`, `.github/workflows/pages.yml`, `.gitignore`
- `AI-Agent-Workspace/AgentSessionHistory/2027/01/2027-01-01/2027-01-01.1.md` (full)
- `AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-31/2026-12-31.1.md` (full)
- `AI-Agent-Workspace/AgentSessionHistory/2026/09/2026-09-26/2026-09-26.1.md` (full)
- `AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-19/Antigravity/0e8d4bb2-6c35-4c7d-9e9d-18bb07d5a3f7/Incorporating Future Vision.md` (full)

**Read in slices / searched via `owner-prompts.mts` (`look` and `show`) and `grep`:**
- Searched all 4,401 owner messages across 200 session records using `owner-prompts.mts look` on README/writing/prose/style/tone, audience/colleague/explain/non-software, purpose (early and recent), Claude/slop/metaphor/jargon/RLHF/alien/terse/corny, and project identity terms (`panopticon`, `aphantasic`, `file explorer`, `interconnectivity`, `Oracle of Bacon`, `public surface`).
- Read full `show <id>` context (owner message + surrounding agent replies) for ~35 targeted turns across 2025-10 through 2027-01, plus targeted line ranges of `2025-10-16.md`, `2025-12-19.1.md`, `2026-11-01.1.record.md`, and `2026-12-05.1.record.md` (including backfilled verbatim Neon replies).
- Audited top-level comments across all 472 non-test source files in `packages/`, ran `live-documentation.cjs inspect`, parsed `.live-documentation/scan.fpk` directly, checked git history for October 16, 2025 and February 17–20, 2026, and measured disk sizes in `AI-Agent-Workspace/` and `live-documentation-examples/`.

**What I am unsure of:**
1. **The five `.webp` films visually.** I read `scripts/readme-films/readme-films.ts` to verify what each film records (exposing the `path.webp` and `plant.webp` mismatches), but I did not visually play the five animated `.webp` files frame-by-frame to check for rendering glitches or UI drift.
2. **Firefox and Safari behavior on the browser scanner.** I verified in `packages/explorer/src/client/scanner-ui.ts` that fallback `<input webkitdirectory>` and drag-and-drop paths exist alongside `showDirectoryPicker`, but I did not run Firefox or Safari to verify whether the scanner completes cleanly there; that is why my Section 5 drafts say "Chrome or Edge recommended" rather than claiming full cross-browser parity.
3. **Sparse-checkout build in a fresh clone.** I verified `package.json`, `packages/explorer/package.json`, `scripts/build-cli.mjs`, `scripts/build-explorer-assets.mjs`, and `tsconfig.json` statically, and found no build-time dependency outside root files, `packages/`, and `scripts/`—but I did not execute a fresh sparse clone outside this checkout to confirm `npm ci --ignore-scripts && npm run build` exits 0 end-to-end.
4. **Whether a lint rule enforces file-top comments across the entire repo.** All 472 non-test source files under `packages/` have top-level comments, but I did not audit `scripts/` or check `eslint.config.js` to confirm whether missing file headers fail CI.
5. **Unsearched nuance in the ~4,300 messages not read whole.** `owner-prompts.mts` indexes words only (not pasted images), and keyword searches can miss phrasing the owner used under a different name—particularly from 2026-01 to 2026-03 and 2026-10 to 2026-11, where I relied on search hits rather than reading whole transcripts.
