# Design philosophy

_Current as of 2026-12-14. First minted on 2026-11-22 at the owner's request ([Turn 13 of the November 21 record](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/2026-11-21.1.record.md#turn-13)) from the owner's own words in [owner.md](../AI-Agent-Workspace/Memory/owner.md), [the vision](vision.md), and WCAG's four principles. The owner confirmed the first five values on 2026-11-22 ([Turn 1](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/2026-11-22.1.record.md#turn-1), [Turn 2](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/2026-11-22.1.record.md#turn-2)) and promoted the sixth after [a blind reading of their own statements](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Probes/design-philosophy-reading/README.md) ([Turn 3](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/2026-11-22.1.record.md#turn-3); [how it was found](#how-the-sixth-value-was-found)). [AGENTS.md](../AGENTS.md#design-philosophy) carries the short form; this document carries the reasons and sources._

[The vision](vision.md) says what the product is. This document says what we value when we have to choose.

## The purpose

**Live Documentation exists so that a person's understanding of their own software does not run away from them.**

The owner, shown the market of tools that make agents faster ([the owner's rulings](../AI-Agent-Workspace/Memory/evidence/owner-rulings.md#what-the-tool-has-to-serve), 2026-10-08): "Live Documentation's greatest relative strength is that it exists to **prevent your understanding of complex systems run away on you**"; "In a world of more and ore agent code, _understanding_ is the real bottleneck." And of their own need (2026-09-26): "I just want to be able to show non-software people what I do and they can _see it_ the way I understand it."

Six values serve that purpose. Each names what it has already decided and what it costs, because a value that has never made us give something up is a slogan.

## The six values

### A person can see it

The map is read at a glance and explored without getting lost, by someone who is not a software person, and it invites them further in.

- **In the owner's words.** "We are trying to build something very very common-sense: we want to be able to look at directories and understand their contents well, especially if those contents have interconnectivity of some kind." "Consistency of view -- the ability to keep one's bearings as they click around." "I do very much want a brand new user to feel the excitement of exploration and discovery." "We should strive heavily to avoid _text authored by us onscreen_."
- **What it has decided.** Wherever role colour is drawn (2D pins and wires, World Map doors and roads, and 3D hover/path highlights), one palette-chosen colour identifies what offers and another what uses (3D spheres wear kind colours and resting 3D wires stay neutral; 2D mirroring exchanges sides while keeping role colours). Names are never shrunk below the design system's floor to make room (truncated with ellipsis or lower-priority text hidden instead). Motion explains changes of place or scale. The irrelevant is faded rather than the relevant boosted. Our own interface prose stays off screen until needed (tooltips on hover/focus, descriptions on tap, guarantees only where a person decides to trust). A finding that someone could not find a thing is a finding about the door, not about them.
- **What it costs.** We leave things unexplained on screen that a paragraph would explain. We spend effort on motion, lighting, and framing that no test of a still picture rewards.
- **Where its rules live.** [The design system](design-system/design-system.md), [Explorer Shell](architecture/explorer-shell.md), [2D Local Map](architecture/explorer-2d-local-map.md), [3D Local Map](architecture/explorer-3d-local-map.md), and [World Map](architecture/world-map.md).

### The map does not lie

Nothing is drawn that the code does not make. What could not be read, was left out, or is hidden is said. A suggestion is never a fact until a person accepts it.

- **In the owner's words.** "I'm open to ways to reduce that mess which don't lie to the user, but I'm not open to having the user open the shape of their software and believe it's all fine and dandy when it's not." Of names that cannot be bound for certain: "I'm not gonna even try and guarantee these things get linked together because we're going to get a hailstorm of false positive links to allow that kind of flexibility". Of renames: "Trust what git says." Of an author's reference in a doc comment: "we should honor their word."
- **What it has decided.** Every reader is held to an independent oracle, and nothing grades itself. A name the scan cannot find is shown as a ghost or listed under `Left Unlinked`, never guessed at. Unsupported, partly read, and unreadable files are named explicitly. A cut list says how much it cut. Known differences from a language's own answer are kept in a ledger that fails when one is mended in silence. An ugly system is drawn ugly.
- **What it costs.** Fewer lines on the map than a guess would give. Slow work on readers, one measured language at a time. Things shown as unlinked that we suspect are linked.
- **Where its rules live.** [Polyglot Adapters](architecture/polyglot-adapters.md), [Openings](architecture/openings.md), and [Testing and Integration Architecture](architecture/testing-integration-architecture.md).

### It is yours

Local-first: it runs on your machine from a copy you hold, reads your code as text and never builds or runs it, sends nothing anywhere, and keeps what it makes in files you own. Your word is the truth: what you choose, configure, or write is honoured, nothing is applied or overridden in silence, and what it does can be taken back.

- **In the owner's words.** "Tests proving that Live Documentation cannot and will not ever access the internet." "Our software will be beholden to no corporate overlord." "Nothing leaves the machine". "everything happening now is happening on _your_ machine". "The list the user sees for ignore patterns is the source of truth for our software". "are we confident that doing something the user didn't ask for, silently, should be our default?" "we need to ensure that our interactions are reversible. If they are not, then we need to be rethinking a bit."
- **What it has decided.** A page that cannot use the network, held by a CSP and a browser test. No protocol door for agents. Nothing built or run of the code it maps. One self-contained HTML scanning page (`live-documentation-scanner.html`) that scans a folder locally and saves a filled or blank copy of itself, with no installed web app tied to a remote origin. Pure data kept apart from the program in the stored form (`.fpk`), so a scan from someone else is read as data and never executed. Pre-scan one-list leave-out (`leaveOut.ts`) letting a person choose what to skip before any file is read, with every edit reversible.
- **What it costs.** No account, no sync, no silent update, no telemetry to learn from. Pickers and prompts where an installed program would simply read the disk.
- **Where its rules live.** [Engine and Hosts](architecture/engine-and-hosts.md), [Stored Form](architecture/stored-form.md), and [Interaction and Accessibility](design-system/interaction-and-accessibility.md).

### It meets you where you are

A weak machine, a codebase nobody annotated, a language we did not have in mind. A person at the page, an agent at the command line, a pipeline with nobody watching. Each gets everything, in the form that suits it.

- **In the owner's words.** "We want this to be able to run on absolute garbage, even if some amount of precomputation time with reasonable progress indicators is required to do so." "It is not in my best interest to make only my use case look pristine and then look in disbelief at others who somehow can't get the same level of quality out of the software." "Both need everything we give. They just enjoy it in different formats." "expect there to almost always be _at least two_ ways to do anything in the program". "What if we required less of the end user than that? Can we? How?" And its bound, of 2026-12-03 ([their words](../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/2026-12-03.1.record.md#turn-13)): "Should we never bend over backwards for our users? Possibly not"; "I want Live Documentation to be the _incentive_ portion for my colleagues and myself to pay down technical debt".
- **What it has decided.** Measurements taken on a slowed machine and on real public repositories before a design is believed. Readers ranked by breadth across real codebases, not by one codebase's shapes. Automatic 2D fallback where the browser refuses WebGL or loses its context. A useful map from a cold scan, with authoring an addition and never a precondition. Functional parity between the Explorer and non-interactive CLI commands, tracked in [parity.md](parity.md).
- **What it costs.** Nothing that needs a graphics card, an install, or a fast disk can be the only way. Any one language improves more slowly than if it were the only one.
- **Where its rules live.** [Parity](parity.md), [Internal Tooling](internal-tooling.md), and [Engine and Hosts](architecture/engine-and-hosts.md).

### As simple as possible, and no simpler

One source of facts, one engine, one implementation per problem in code—and a small set of humble, composable ingredients woven into many permutations across views, scales, and time before inventing new machinery. Explore wide by permuting concrete alternatives, retire settled levers once a winner is clear, and keep only the orthogonal user switches whose combinations reveal real structure. The system itself must stay within its owner's understanding, which is the purpose turned on ourselves. (This speaks of code and primitives, never contradicting the UI principle of offering at least two ways to trigger user actions.)

- **In the owner's words.** "A thing should be as simple as possible, *and no simpler*." "wherever you see yourself reaching for two implementations to maintain for the same problem, ask whether the right architectural choices have been made." "If we think of code not as an explicit asset but as a liability, code must justify itself." "Better yet, only one pure implementation should underlie both." Of how a reader detects, 2026-12-03 ([their words](../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/2026-12-03.1.record.md#turn-13)): "Shallow but at least reliable"; "pretty clear and obvious mechanisms that a user can easily intuit for _how detection works_", so that a person can "clean up their code _to make it more legible to Live Documentation_". Across design, user switches, and recombination: "exploring a wide variety of possibility space enabled (forced, really) more parsimonious and simple design to accommodate the ability to measure and detect honestly in more contexts" ([2026-11-21](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/2026-11-21.1.record.md#L265)); "I would hope to see different structures depending on which permutation of file types I have active" ([2026-11-18](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#L1679)); "When settings permutations derive the best choice by a mile, the choice can be retired" ([2026-12-07](../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-07/2026-12-07.1.record.md#L90)); "the particular permutation of valid ingredients that you have cooked with is cumulatively less correct than some other permutation of those same valid design ingredients, whose substrates we have built up over the course of more than a year" ([2026-12-13](../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/2026-12-13.1.record.md#L2177)); and "A great game developer finds ways to milk the mechanics they have to the fullest. They are notorious for being able to repurpose the same few assets and scripts in interesting permutations, over and over until the entire design space has been explored. The totality of a game could be made with rather humble ingredients, simply woven together very cleverly" ([2026-12-14](../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-14/2026-12-14.1.record.md#turn-12-2026-12-14t163356z)).
- **What it has decided.** Everything shown is derivable from the Live Docs or stored form, with no private side channel. One graph walk behind Explorer paths and CLI `inspect`. One engine reading through one `FileHost` interface across both Node and browser hosts, with zero stand-ins. One pattern list deciding what a scan leaves out, replacing five layers of precedence. Repurpose existing substrates across jobs—one scan, one diff engine, one membrane primitive, and a few orthogonal Display switches producing many narrative webs—before building a parallel stack. Permute concrete alternatives visibly while a design is uncertain (by eye in pictures and motion, not in prose), then retire settled Tuning levers once a winner is clear rather than letting old knobs crowd out the user's code. Fail an idea early when no permutation congeals with the whole, and test a different recombination of existing valid ingredients when hill-climbing dials hits diminishing returns. Dead code deleted without asking. A guarantee broken twice by review is replaced by a simpler design that does not need it. Readers match what the source plainly holds by a rule a person can be told in a sentence rather than emulating a full compiler.
- **What it costs.** A quick second copy is refused even when it would ship sooner. Rewrites of things that worked when a simpler whole becomes visible. Discarding tuned trials and retiring levers we already built when a cleaner recombination supersedes them.
- **Where its rules live.** [Engine and Hosts](architecture/engine-and-hosts.md) and [Live Documentation Engine](architecture/live-documentation-engine.md).

### Do it the right way

What we build is built whole and at its cause, in honest increments. No minimum version stands in for the thing, no workaround stands where a mend belongs, and nothing is swept aside. Every mess is ours, whenever it began. It holds for how agents work here and for what a person is handed.

- **In the owner's words.** "Do it _the right way!_ Solve problems and solve them completely!" "I don't want to compromise on quality in the slightest. I don't want to hear words like \"MVP\" and things like deadline-hitting causing us to cut corners." "You have enough good judgment to build the right thing, fully. Not in a night, but in honest common-sense increments." And on making it a value (2026-11-22): "It is true up and down the agent stack and true up and down what we ultimately present to users."
- **What it has decided.** Comparison trials built side-by-side stay labeled as trials until chosen; defaults that clearly win are shipped directly and remain open to the owner's eye to reverse. Workarounds are used only when the owner asks for one. A check is never weakened to pass, and a check found wrong is corrected with its evidence. A reader's rule is held to an independent oracle before its mend. A problem met is ours to mend, whenever it began. No date buys a shortcut.
- **What it costs.** Time, always: where speed of delivery paid in the trades below, this is what it was paid to. Work that passed is opened again when it is found wrong.
- **Where its rules live.** [AGENTS.md](../AGENTS.md) ("Lead developer", "As simple as possible, and no simpler", and "Causes, not gates").

## The method: the design is found between them

The values pull against each other, and that is expected. The owner (2026-11-20): "You are listing off important values that we care about maximizing. Reality will likely push back against us and force us to be unable to maximize all of our values simultaneously." And of the layout (2026-11-15): "maximizing competing concerns to produce a good layout _emergently_. That is what I believe is genuinely unique and interesting about our layout strategy".

So a list of values is a set of things to trade, never a set of gates. When two conflict: bend each in turn, follow each bend to its end, measure, choose the form that gives up least, and say which value paid. Uncertainty is healthy here; a design or a name stays on trial until it has earned itself.

Trades already made, each naming the value that paid:

| Between | What happened | Which paid |
| --- | --- | --- |
| A person can see it, and the map does not lie | Dense wires overwhelm an unfamiliar folder; hiding them silently would lie. An open folder in 2D is calm, with no wires until something is pointed at or pinned, and a dot on **Show connections** says that some are not drawn. 3D opens at 0 hops with veiled wrappers. | Immediate completeness at rest |
| A person can see it, and almost no words of ours | Testers ask for more labels. Interface prose waits behind hover/focus tooltips, descriptions open on tap, and guarantees stand only where a person decides to trust. | On-screen explanation |
| It is yours, and it meets you where you are | An installed web app would remember folders and open files by a double click, but stays tied to a remote origin. The owner refused it; the single local HTML file stays the product. | Convenience |
| It meets you where you are, and simple | Two surfaces invite two implementations. One engine reads through `FileHost` across Node and browser hosts with zero stand-ins. | Speed of delivery |
| The map does not lie, and it meets you where you are | More languages, each measured. What a reader gets wrong is ledgered by cause, not hidden. | Coverage claimed |
| A person can see it, and a weak machine | Changing 2D card looks mid-motion caused a large restyle stall on slow CPUs. Arrival pull-back shipped as the default with look switches held until the ease comes to rest (`Look After`). | Mid-flight card morphing |

## WCAG's four principles, and where they sit

Perceivable, Operable, Understandable, and Robust are the accessibility standard we measure the product against across all three audiences — not only a person at the page. This table states the **target lens**, not a blanket claim of full conformance; measured pass/fail status, contrast proofs, and remaining shortfalls (such as World Map keyboard stops and touch arrival timing) live in [Visual Foundations](design-system/visual-foundations.md) and [Interaction and Accessibility](design-system/interaction-and-accessibility.md).

| Principle | A person at the page | An agent at the command line | A pipeline |
| --- | --- | --- | --- |
| **Perceivable** | Readable names above the floor; a second sign beside colour; honest signs of hidden or unread content | Plain text; bounded output with a count of what was cut | A log of what was read and what was not |
| **Operable** | At least two ways to anything, keyboard among them; reversible; nothing moves under the pointer | No question in the middle of a run; flags and files | Configuration alone |
| **Understandable** | Bearings kept across a change; consistent role colours and sides; few words of our own | Stable shapes; a refusal in one line that says what to do | Exit codes that are a contract |
| **Robust** | Automatic 2D fallback where WebGL is unavailable or lost; usable on a weak machine | Any shell, Windows PowerShell 5.1 included | The same bytes for the same input |

The first three rows widen "A person can see it" to every audience; the fourth is "It meets you where you are". The four principles say nothing of whether what is shown is true, whose machine it runs on, or how large the system has grown, so they serve as a check inside the philosophy rather than the whole of it.

## Other ways of cutting it, tried and set aside

- **The four WCAG principles as the pillars.** They cover the interface and leave out truth, ownership, and simplicity, which are where this product differs from others.
- **By audience** (person, agent, pipeline). An axis every value crosses, as the table above shows, and not a value.
- **A standard list of software qualities** (usability, correctness, security, portability, performance, maintainability, reliability). Complete and generic: it gives no instinct and names no trade. As a cross-check it found nothing unowned: usability is the first value, correctness the second, security and privacy the third, portability and performance the fourth, maintainability the fifth; reliability sits under the third and fourth.
- **The seven clusters the owner's own statements fall into** (understanding; honesty; local and yours; reach; orientation; emergence and simplicity; a quiet interface). Orientation and the quiet interface joined the first value; emergence became the method.

## Design values and working instincts are two lists with one root

How agents work in this workspace is not design philosophy, and [AGENTS.md](../AGENTS.md) keeps it apart. Yet the same six values, turned on the workspace, explain why those rules feel of a piece:

| Value | Turned on the product | Turned on the workspace |
| --- | --- | --- |
| A person can see it | The map | Explanations at the owner's level; pictures; links that open the subject |
| The map does not lie | Readers and oracles | Say what was read; evidence; a reply counted as told only when the log shows it |
| It is yours | Local-first, your word honoured | The owner decides the forks; nothing pushed, nothing rewritten |
| It meets you where you are | Any machine, code, or audience | Vendor-neutral; a new chat resumes from the record |
| As simple as possible, and no simpler | One engine; humble ingredients woven in rich permutations; settled levers retired | A clean workspace; concrete alternatives tested, dead ends cut, a guide holding only what is always true |
| Do it the right way | Whole and at its cause; no minimum version standing in for the thing | Every problem ours; causes, not gates; nothing weakened to pass |

### How the sixth value was found

The first version had five values. In [the blind reading of 2026-11-22](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Probes/design-philosophy-reading/README.md#the-comparison-the-builders-reading-not-the-judges), a judge who had never seen those five grouped the same selections three times. "Do it the right way" emerged as a distinct value each time, with about a tenth of the selected passages.

None of the five yielded it. "And no simpler" limits how far simplicity may go; it asks nothing of completeness, of owning a mess that began before us, or of refusing a shortcut that ships sooner. At the November 22 review, root initially recommended keeping it as the working standard beneath the five rather than a sixth value, observing that in the record up to that date it had not been the one to pay in a trade. **The owner decided otherwise** ([Turn 3 of the November 22 record](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/2026-11-22.1.record.md#turn-3)): "I'm happy for \"Do it the right way\" to be a pillar. It is true up and down the agent stack and true up and down what we ultimately present to users." Their reason is the stronger one: a value is known by where it holds, and this one holds on both sides of the table above.

## The values and the work items

Active work is tracked in [direction.md](../AI-Agent-Workspace/Memory/direction.md#next) rather than on a separate issue board. In the November 2026 `Work/` trial (retired 2026-12-07), the owner tested whether product issues map cleanly to these six values and approved tagging each item with its primary value metadata ([Turn 2 of the November 22 record](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/2026-11-22.1.record.md#turn-2): "Sure! Metadata's fine :)"). That finding stands: product work serves a primary value (and often a second), while milestones and workspace process cross all six.

## What this rests on, and what would correct it

- **Read for it:** every entry's lead in `owner.md` (249) and in full its sections on what the tool has to serve and what the owner holds about the product, with twelve further entries read for their words; the vision's opening; `AGENTS.md`.
- **The [blind reading on 2026-11-22](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Probes/design-philosophy-reading/README.md)** used 3,548 messages after filtering pasted material and exact repeats. Readers were asked to select statements of principle and leave out tasks and bug reports. A judge grouped the 1,715 selections three times from fresh starts, finding 12 to 14 values.
  - **One the five did not hold:** "Do it the right way", which the owner made the sixth value the same day ([above](#how-the-sixth-value-was-found)).
  - **"The map does not lie"** sat inside a wider cluster the judge named in the owner's words, "publication-grade rigor": how anything is known to be right, measured and held to ground truth.
  - **"It is yours"** joins two things every grouping kept apart: local, open, and beholden to nobody; and the person's word honoured, nothing in silence, everything reversible.
  - **"A person can see it"** had the most selections in all three groupings. **"As simple as possible, and no simpler"** appeared on the most distinct dates in all three. **"It meets you where you are"** emerged separately once.
  - **With no home among the five (mostly pre-September 2026):** leaning on problems others have solved; working docs first and letting a design be found; the committed record as a web of truth; and the product's promise ("what will happen if I make this change?"), which [the vision](vision.md) holds.
  - **Limits of the reading.** All models came from one provider. On the six sections both readers saw, one selected 212 passages and the other 380. The judge saw no dates. The [2026-12-14 recount](../AI-Agent-Workspace/AgentSessionHistory/2026/11/Summarized/2026-11-22.1.SUMMARIZED.md#how-much-could-the-blind-reading-tell-us) found overlapping selections and six flagged as inexact quotations. Frequency alone cannot tell us what the owner would choose when values compete.
- **The owner corrects it.** These are their values in root's arrangement. Where a title, gloss, or trade is wrong, it is changed here and in `AGENTS.md` in the same commit.
