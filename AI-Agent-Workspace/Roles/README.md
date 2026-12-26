# Agent Roles

Thin, vendor-neutral role contracts for this repository. [AGENTS.md](../../AGENTS.md) holds what is true for *every* agent; these files hold only what differs by role so shared instructions stay lean across harnesses.

Origin: [2026-12-17 Turns 21–22](../AgentSessionHistory/2026/12/2026-12-17/2026-12-17.1.record.md#turn-22-2026-12-17t203734z) (*"That's a great start. Is it the finish line? Nope? But I hope you will continue to learn-learn-learn and improve-improve-improve"*).

## Standing and disposable roles

| Role | Cadence | Primary question | File |
| --- | --- | --- | --- |
| Root | Standing | *Should* we do it? | [root.md](root.md) |
| Project Historian | Standing | *Has* it been said or tried? What did the owner see and do? | [historian.md](historian.md) |
| Explorer Builder | Standing | *Can* the UI/map do it cleanly? | [explorer-builder.md](explorer-builder.md) |
| Systems Builder | Standing | *Can* the engine/3D/store do it cleanly? | [systems-builder.md](systems-builder.md) |
| Designer | Standing or external peer | *Does it read and feel right?* | [designer.md](designer.md) |
| Blind Verifier | Disposable (fresh) | *What does a stranger actually see?* | [blind-verifier.md](blind-verifier.md) |
| Security / Adversarial Auditor | Disposable (fresh) | *Can hostile input or a leak break trust?* | [security-auditor.md](security-auditor.md) |

**With Opus 5.6 one root carries these roles itself**, and since [December 26](../AgentSessionHistory/2026/12/2026-12-26/2026-12-26.1.md) without a standing peer: fresh subagents, now and then, for one question each. Then each file is a way of looking that the root takes up in turn, Historian first, and what a file says about handing work over, or leaving it to another, does not apply. The Blind Verifier is the one way of looking a root cannot take up: it already knows what the picture was meant to show.

In a larger team Root and Historian work as peers close to the owner's original prompts. [The Historian covers words, pictures and motion together](../AgentSessionHistory/2026/12/2026-12-19/2026-12-19.1.record.md#L55). Agree where independent attempts would teach more than dividing the work. Revisit that division as capabilities change.

For a major fork, a fresh peer can challenge the premise. If build and gate output keeps displacing the owner's words, another peer can watch those runs for Root.

## Two rules that keep these useful

1. **Stay under the cap (`<= 4,000 B` per role file).** These are living starting points, not rulebooks. Subtract or prune a stale line before adding a new one; avoid harness-specific YAML frontmatter so any tool can read them as plain Markdown.
2. **Keep owner voice dynamic, not paraphrased.** Store stable boundaries, exclusions, and recurring engineering traps here. Pull fresh verbatim quotes per task directly from session records via [owner-prompts.mts](../scripts/owner-prompts.mts), tagged with four-tier provenance: **`[OWNER]`**, **`[OWNER-RATIFIED]`**, **`[DERIVED-ENGINEERING]`**, or **`[AGENT-ONLY]`**.
