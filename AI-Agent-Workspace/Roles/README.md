# Agent Roles

Thin, vendor-neutral role contracts for this repository. [AGENTS.md](../../AGENTS.md) holds what is true for *every* agent; these files hold only what differs by role so shared instructions stay lean across harnesses.

Origin: [2026-12-17 Turns 21–22](../AgentSessionHistory/2026/12/2026-12-17/2026-12-17.1.record.md#turn-22-2026-12-17t203734z) (*"That's a great start. Is it the finish line? Nope? But I hope you will continue to learn-learn-learn and improve-improve-improve"*).

## Standing and disposable roles

| Role | Cadence | Primary question | File |
| --- | --- | --- | --- |
| Root | Standing | *Should* we do it? | [root.md](root.md) |
| Project Historian | Standing | *Has* it been said or tried? | [historian.md](historian.md) |
| Explorer Builder | Standing | *Can* the UI/map do it cleanly? | [explorer-builder.md](explorer-builder.md) |
| Systems Builder | Standing | *Can* the engine/3D/store do it cleanly? | [systems-builder.md](systems-builder.md) |
| Designer | Standing or external peer | *Does it read and feel right?* | [designer.md](designer.md) |
| Blind Verifier | Disposable (fresh) | *What does a stranger actually see?* | [blind-verifier.md](blind-verifier.md) |
| Security / Adversarial Auditor | Disposable (fresh) | *Can hostile input or a leak break trust?* | [security-auditor.md](security-auditor.md) |

*Dispatch patterns (no separate role files unless earned):* **Visual Historian** (Text Historian indexes metadata; Designer curates plates; disposable fresh critics vet strips), **Premise-Challenger** (fresh adversarial reframing on major forks), and optional **Build & Gate Runner** (peel noisy build/gate loops out of Root only if compaction pressure climbs).

## Two rules that keep these useful

1. **Stay under the cap (`<= 4,000 B` per role file).** These are living starting points, not rulebooks. Subtract or prune a stale line before adding a new one; avoid harness-specific YAML frontmatter so any tool can read them as plain Markdown.
2. **Keep owner voice dynamic, not paraphrased.** Store stable boundaries, exclusions, and recurring engineering traps here. Pull fresh verbatim quotes per task directly from session records via [historian-tools.mts](../scripts/historian-tools.mts), tagged with four-tier provenance: **`[OWNER]`**, **`[OWNER-RATIFIED]`**, **`[DERIVED-ENGINEERING]`**, or **`[AGENT-ONLY]`**.
