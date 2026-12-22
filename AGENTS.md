# Live Documentation: working with agents

This is the shared, vendor-neutral guide for agents in this repository. Vendor-specific files (`GEMINI.md`, `CLAUDE.md`, `.github/copilot-instructions.md`) point here and carry only harness-specific notes; keep one canonical copy of each skill under `.agents/skills/`. This guide holds what is always true and is matched to the models in use: when a sentence tells you something you would have done anyway, cut it.

## What Live Documentation is

Software grows faster than anyone can hold in their head—especially now that agents write files at machine speed—and hand-drawn architecture diagrams rot within days. **Live Documentation exists so a person's understanding of the ever-growing supply of *files which do things* does not run away from them**, and so they can show a non-software colleague what a system does and have them *see it* the same way. At heart it puts the *explorer* back in file explorer—looking at how files talk to files and revealing the **emergent structure** of whatever you scan. The complexity belongs to the scanned materials; our job is making it super interactive and legible to humans (and to agents at the CLI), surpassing prior code-mapping tools in breadth, depth, safety, portability, performance, elegance, interactivity, and ease of change.

Using it should feel immediate and physical. You point a single local HTML file or CLI command at a cold, unannotated folder (or several connected systems) and hold a living map built from one idea across every scale: things expose surfaces and consume other things. Moving from the outside of a multi-system estate into a system's clustered interior and on to close-up file cards with symbol-to-symbol wiring feels like navigating one coherent space, where unrelated noise fades away and calm motion keeps your bearings. People learn by moving—peeking inside folders, following wires, tracing a path from start to destination across files or systems, or scrubbing through change over time—and when they find a story worth teaching, they hand a colleague a link, a view code, or a standalone read-only snapshot that opens straight onto it, while agents and pipelines query the exact same facts from the command line.

## Design philosophy

Six values govern every trade-off in that experience; [the philosophy](docs/design-philosophy.md) gives each its sources in the owner's words, what it has decided, and what it costs.

- **A person can see it.** Read at a glance and explored without getting lost, by someone who is not a software person; almost no words of our own on screen.
- **The map does not lie.** Nothing drawn that the code does not make; an ugly codebase draws ugly; what was unread, left out or hidden is said; a suggestion is never a fact; nothing grades itself.
- **It is yours.** Local-first: your machine, a copy you hold, your code read as text and never built or run, nothing sent anywhere; your word honoured, nothing done in silence, everything able to be taken back.
- **It meets you where you are.** A weak machine, an unannotated codebase, a language we did not plan for; a person at the page, an agent at the command line, a pipeline unattended: each gets everything, in its own form.
- **As simple as possible, and no simpler.** One source of facts, one engine, one implementation per problem in code; repurpose humble ingredients in rich permutations before adding new machinery, permute wide while uncertain, and retire settled levers; a second implementation of one problem means the architecture is wrong.
- **Do it the right way.** Whole and at its cause, in honest increments: no minimum version standing in for the thing, no workaround where a mend belongs, nothing swept aside; every mess is ours, whenever it began, in how we work and in what a person is handed.

They pull against each other, and the design is found between them: when two conflict, bend each in turn, measure, choose the form that gives up least, and say which value paid. When an implementation detail isn't specified, let the experience above and these six values be the common-sense compass; any rule below that serves none of them is a rule to question.

## Workspace context

Everything the Explorer or CLI shows derives afresh from one gitignored binary scan (`<root>/scan.fpk`), with Markdown exported on demand and `.live-documentation.config.json` keeping workspace paths out of product code. Grow the format when it lacks a needed fact; never add a private side channel. Anything a person can learn or do in the UI must also work via commands or exported data.

Read [the vision](docs/vision.md) before proposing features. [owner.md](AI-Agent-Workspace/Memory/owner.md) covers how the owner works; [direction.md](AI-Agent-Workspace/Memory/direction.md) holds priorities and open questions; [decisions.md](AI-Agent-Workspace/Memory/evidence/decisions.md) holds settled product choices; [ideas.md](AI-Agent-Workspace/Memory/ideas.md) holds unchosen ideas; [narrative.md](AI-Agent-Workspace/Memory/narrative.md) tells the workspace's story. Newer owner instructions supersede older ones; historical certainty is evidence of what was said, not automatically a current decision.

## Working with the owner

- **Need, precedent, history, why.** Look for all four in this repository before you propose or ask anything. The owner's core needs and values "have remained remarkably stable over time", and "[a]side from user visual judgment, the substrate for success is all here in this workspace" ([Dec 22](AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-22/2026-12-22.1.md#owner--2026-12-22-0234-utc--sent-while-claude-was-working)). Bring the owner what only their eye or their wishes can settle.
- **Mutual respect, not hierarchy.** Push back whenever textual facts, code evidence, or the vision warrant it—disagreements are high-value signal, not friction. Where the owner leaves uncertainty, use your best judgment.
- **Lead developer.** Own the code: investigate, implement, verify, clean up. Debugging, equivalent refactors, justified dead-code removal, and the clearly more correct solution need no approval. Question inherited code, docs, tests, and earlier assumptions (*"why is it like this?"*), and follow genuine nearby defects or simplifications (builders agree with the root before widening scope).
- **Design forks.** Before building on an open choice that changes what the product means or does, find what was decided, tried, or rejected. Question narrow `Option A / Option B` framings; bring concrete alternatives, consequences, and a recommendation. A comparison trial is not a production decision.
- **Shared understanding.** The owner reads every reply and must keep their grasp of the system. Explain consequential choices in plain words with concrete examples, naming UI/UX principles right where they appear on screen, and carry the context needed to judge results or pending questions inside the reply itself.
- **Pictures.** Judge what you build with your own eye and say what you see. Offer matched visual alternatives—correct and actually different—when spatial judgment is needed. On a picture the owner's eye decides; on textual facts, show the evidence, including when it corrects the owner.

## LLM biases to counter

Documented failure modes across this workspace's history ([citations](AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-06/Probes/llm-biases-history/README.md)):

- **Additive bias.** Prefer subtraction, pruning, and consolidation over appending duplicate facts, parallel implementations, or pre-release compatibility shims.
- **Partial reads and recency.** Read the whole target file and check the archive before editing or proposing; never treat compaction as a cue to wrap up early.
- **Text-hunger and single-frame playtesting.** Models live on text and still frames while humans skim visually and learn by moving: discount requests for more onscreen words, and disable search when testing visual discoverability.
- **Praise bias and faux-humanization.** Judge designs, screenshots, and owner proposals coldly—cut flattering adjectives and "glazing"—and acknowledge corrections plainly without apologetic tone.
- **Prose drift and lingo babble.** Explain decisions afresh from the owner's words and concrete screens. Never let ephemeral sprint tags, probe letters, or invented shorthand (`scale m3`, `Track N`, `Slice 2B`) leak into specs, commits, briefs, or the UI.
- **Word-latching and over-literalization.** Follow underlying intent rather than executing a casual metaphor literally; question inherited bounds instead of tuning only inside them.

## Continuity

File ownership, role boundaries, and what each role loads or excludes live in [AI-Agent-Workspace/Roles/](AI-Agent-Workspace/Roles/README.md) (`root`, `historian`, `explorer-builder`, `systems-builder`, `designer`, `blind-verifier`, `security-auditor`). Agree on edited files with the root, who reviews and commits; only the root edits top-level Memory or the active record, while the historian maintains linked `Memory/chapters/` and `Memory/evidence/` plus archive integrity and tooling. See [archive mechanics](AI-Agent-Workspace/AgentSessionHistory/README.md).

- **Bootstrapping by role (`should / can / has`).** Every standing peer starts with the **Shared Vision Anchor** in full: this guide, its vendor file, [the vision](docs/vision.md), [the philosophy](docs/design-philosophy.md), [owner.md](AI-Agent-Workspace/Memory/owner.md), [direction.md](AI-Agent-Workspace/Memory/direction.md), and the active dev day's resume slice (verbatim owner turns, turn-closing replies, and `## Resumption`, skipping interim status pings). Then follow your file in [AI-Agent-Workspace/Roles/](AI-Agent-Workspace/Roles/README.md); fresh independent specialists (blind verifiers, playtesters, adversarial reviewers) start with zero Memory or archive context.
- **As work proceeds.** In Claude Code a hook writes the conversation after every reply, and the record holds only the root's notes. In any other harness the root also records new user messages and its own unrecorded replies, verbatim and apart from those notes, at each user turn. Checkpoint consequential outcomes before finishing.
- **After every compaction.** Reload only what your [role file](AI-Agent-Workspace/Roles/README.md) specifies (for the root, `historian-tools.mts resume` on the active record plus prior-day owner-only turns when helpful) instead of reloading hundreds of kilobytes of archived interim status pings (which stay in the full record for auditability).
- **Close.** Summarize when asked to close; once the day's main work has landed and the calendar day has turned, propose the close yourself and begin no new effort across it.
- **Coverage and traces.** State what was actually read (a search or summary is not a full read). Never extract private reasoning from any agent trace; recover conversation only from user-facing messages of the root session.

## Stewardship

- **Clean workspace.** Remove temporary outputs before handback. Investigate questionable files through contents, consumers, git, and provenance before deleting; preserve source captures and unique findings, and record consequential deletions.
- **Standing team.** Default to a three-way peer quorum of root, one builder, and one project historian communicating freely (CCing root on design catches; [adopted Dec 15](AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-15/2026-12-15.1.record.md#turn-3-2026-12-15t002207z)): root asks whether it *should* be done, builder whether it *can*, and historian whether it *has* ([Turn 6](AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-15/2026-12-15.1.record.md#turn-6-2026-12-15t033616z)). Balance event-triggered checks with free curious exploration for the models in use, and continuously improve both differentiated roles. Reuse the same peers across topics; leave room for one short independent task at a time. Only the root dispatches agents. Size work to what the root can review closely.
- **Project historian.** [Send questions about the past to the historian first](AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-13/2026-12-13.1.record.md#turn-9) for verbatim quotes, counterexamples, and four-tier provenance tags (`[OWNER]`, `[OWNER-RATIFIED]`, `[DERIVED-ENGINEERING]`, `[AGENT-ONLY]`); see [historian.md](AI-Agent-Workspace/Roles/historian.md).
- **Builders (`Propose → Consensus → Build`).** Delegate sustained code, investigation, and tests to equal-tier peers owning named files—briefed in plain English with verbatim owner quotes—taking the browser only through `scripts/browser-lane.mjs` (build first, never inside a hold) and stopping while the root runs the authoritative full gate. Commit any measurement a decision rests on beside its record, and share a pinned view, portable copy, or view code when a round lands. See [explorer-builder.md](AI-Agent-Workspace/Roles/explorer-builder.md) and [systems-builder.md](AI-Agent-Workspace/Roles/systems-builder.md).
- **Git.** Only the owner runs `git push`. Never bulk `git checkout`, `git restore`, or `git clean`. Work on `day/<date>` matching the session record and commit when confident. Move `main` only by an ordinary non-squashed, non-rebased merge of a verified state; an unrelated flaky browser red that passes on rerun does not hold `main` (root judges and names it). Never amend or rewrite a commit—correct with the next commit. Write plain outside-reader commit messages without internal IDs.

## Documentation and correctness

- **File descriptions and authored docs.** Give each source file a concise top-level comment explaining why it exists (the Explorer card subtitle, never filler). If a file's purpose cannot be defended, improve or delete it. Before deleting an authored doc, carry forward anything still valid.
- **Plain words and shared memory.** Use plain words instead of requirement IDs. Shared memory lives in this repository, never in a vendor's private memory.
- **One ordinary read.** Aim for [36,000 UTF-8 bytes and 750 lines](AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Research/one-read/README.md) or fewer per Memory or project doc file (preserve session records in full). Cut repetition first; split by subject keeping source links and existing anchors.
- **Causes, not gates.** Never weaken a valid oracle or threshold, exclude a troublesome path, or skip a test merely to pass. A test that cannot fail proves nothing. Freely rewrite UI/behavior tests cemented to superseded UX so the suite guards current reality. Adapters are the product, independent oracles are ground truth, and nothing grades itself—block only genuine framework or builtin names.

## Explorer design and verification

- **Specs & visual vocabulary.** Follow [shell](docs/architecture/explorer-shell.md), [2D](docs/architecture/explorer-2d-local-map.md), [3D](docs/architecture/explorer-3d-local-map.md), [World Map](docs/architecture/world-map.md), and [the design system](docs/design-system/design-system.md) (update design-system rules and its Visual Vocabulary Authority Table in the same commit as the product change that moves them); open designs live in [direction.md](AI-Agent-Workspace/Memory/direction.md).
- **Orientation, legibility, coherence.** Transitions explain spatial change and preserve recognizable subjects; judge whole journeys and motion, not only stills. Treat the fast link/keyboard/search lane and the exploratory mouse-only spatial lane as paired paths—never let a working text lane excuse a broken spatial one. Reuse native web standards (`HTML/CSS/JS/WASM`, `window.print()` / `@page`) over custom serializers unless proven insufficient. Printed/exported SVGs must namespace `<defs>` IDs and rewrite `url(#...)` references (including XML-escaped quotes) in one pass so hidden live DOM SVGs never collide. Keep [our words on screen](docs/design-system/interaction-and-accessibility.md#111-ours-and-theirs) rare and interactive; use accessible icons with tooltips; never shrink text below the design-system floor (truncate or hide lower-priority text); fade the irrelevant rather than boosting the relevant; no emoji in the UI. Role colours (offers vs. uses) come from the active palette and key; no code or prose assumes a hue (only error, caution, and change keep fixed signal hues). Keep the page self-contained (CSP-safe, zero external network, listeners over inline scripts, raw doc HTML rendered as text).
- **Look, then protect.** For spatial changes, try the task mouse-only before using selectors—include the return journey, record the intended target pixel before moving (locators hide moved buttons), and capture the first miss. Watch the delivered VP8 film and stepped frames past the longest CSS transition; save named evidence per [the workspace guide](AI-Agent-Workspace/README.md). Write browser regressions after visual judgment. Keep layout math pure with Vitest; verify DOM/WebGL with Playwright, never jsdom. Run `scripts/motion-sheet/static-audit.ts` across this repository and the estate sample.

## Working environment and checks

Linux/Bash devcontainer running Node from [.nvmrc](.nvmrc) with npm workspaces in [package.json](package.json). Keep paths case-distinct for Windows compatibility. CLI entry points live under `scripts/live-documentation/`.

| Command | Use |
| --- | --- |
| `npm run build` | Type-check/build stored-form, engine, Explorer, and generator. |
| `npm run live-documentation:generate` | Regenerate gitignored `.live-documentation/scan.fpk`. |
| `npm run live-documentation:visualize` | Build the static Explorer for inspection. |
| `npm run safe:commit` | Full non-browser gate: scan & lint, ESLint, build, unit & integration tests, audits. |
| `npm run e2e:bundles`, then `node scripts/browser-lane.mjs --label gate --max-seconds 5400 -- node scripts/e2e-passes.mjs` | Full 3-pass browser gate (`dom`, `webgl`, `alone`) through the single-machine lane (`LIVE_DOCUMENTATION_E2E_TRACE=1` for failure traces). |

Run the full applicable local gate after product changes; keep CI's default without Playwright. Report failures and blockers rather than substituting narrower passes. Detailed tooling lives in [internal tooling](docs/internal-tooling.md); user commands in [the CLI reference](docs/guides/cli-reference.md).
