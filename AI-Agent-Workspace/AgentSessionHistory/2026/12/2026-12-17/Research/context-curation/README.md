# Context-window curation log · 17 December 2026

Opened per Turn 20 ([2026-12-17.1.record.md](../../2026-12-17.1.record.md#turn-20-2026-12-17t202643z)): treat what enters (and stays out of) each subagent's context window as an explicit alignment lever, record concrete outcomes on real tasks, and keep only what measurably shifts decisions or catches defects (no rigid rules).

## Standing-peer transcript & compaction baseline (2026-12-17 ~20:29Z)

Measured strictly from file stats and `obj.type === "CHECKPOINT"` counts (zero message or private-reasoning content inspected).

| Peer | ID | Compact (`transcript.jsonl`) | Full (`transcript_full.jsonl`) | Lines | Compactions | Notes |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| Root | `a6527e3f` | `9.73 MB` | `19.05 MB` | `4,751` | `13` | `20` `USER_INPUT`, `1,507` `PLANNER_RESPONSE`, `2,837` `GENERIC`, `374` `SYSTEM_MESSAGE` |
| Project Historian | `59ea1fe5` | `2.40 MB` | `5.61 MB` | `915` | `4` | Mean `217` steps between compactions (`01:18Z–20:28Z`); stays text-only, no builds/tests |
| Systems Builder | `96381f48` | `7.10 MB` | `13.18 MB` | `3,010` | `9` | Mean `~334` steps between compactions; runs Vitest/ESLint/tsc, text-only |
| Explorer Builder | `a0f86b80` | `7.26 MB` | `11.14 MB` | `2,956` | `8` | Mean `~370` steps between compactions; runs Vitest/ESLint/tsc, text-only |
| Designer Astra (Codex) | `01a281de` | — | — | — | `0` *(thread resumed)* | `1,342,835` tokens at `20:30Z` (`~97%` cache hit) |

## Recorded trials & outcomes

### 1. Post-compaction resume slice (`historian-tools.mts resume`, Turn 17)
- **Before:** Re-reading the full active record (`419,177 B`, of which `~86.8%` was Root's own interim status pings and `~3.7%` was verbatim owner text) after each of Root's compactions (~10 `read_file` calls).
- **Change:** `historian-tools.mts resume` extracts verbatim `## Turn N` owner blocks, turn-closing replies, and trailing `## Resumption` while skipping interim pings (full record stays intact on disk for auditability).
- **Measured (compaction #13, `20:16Z`):** **`419,177 B → 134,354 B` (`32.1%` kept, `-67.9%` saved; `19` turns, `17` closing replies, `234` interim pings skipped)** — read completely in 4 `read_file` calls.
- **Verdict:** **Keep.**

### 2. Verbatim quotes + `[OWNER]` / `[AGENT-ONLY]` provenance tags on 2D Structure + overview cards (Turn 17 → Turn 20)
- **Context sent to Historian (`59ea1fe5`):** Plain design question plus Turn 17 contract: return verbatim quotes (not bare paraphrases) with `file#L`, counterexamples, and `[OWNER]` vs. `[AGENT-ONLY]` tags.
- **Context sent to Designer Astra (`01a281de`):** Exact verbatim `[OWNER]` guardrails (`2026-11-05` T14, `2026-12-11` T2/T5, `2026-11-08` T2, `2026-12-12` T14, `2026-10-31` T2, `2026-11-02` T4), explicit `[AGENT-ONLY]` labels on `branches.ts:831` `placeMembers([], ...)`, `ceil(sqrt(n))`, and `2026-11-15` `overview greeking`, plus 2 live screenshots.
- **Context withheld from blind visual verifiers (`23b74eff`):** Zero Memory, zero rationale, zero intended fixes — pixel coordinates and cold checks only.
- **Observed outcome:**
  - Overturned **2** inherited constraints before any code edit (`06-structure-2d`'s `314×699` tower was an accidental `party = []` anchor collapse; `2026-11-15` `overview greeking` was dropped by agents, never owner-rejected — tagged in [decisions.md](../../../../../../Memory/evidence/decisions.md#L39)).
  - Caught **3** stale docs claiming `layout-grid.ts` does Structure's grid, pin pills appear below `0.85` (live: `0.65`), and directory handles scale to `4×` (live: `3.8×`).
  - Designer Astra preserved exact card height and zero mid-zoom reflow while rejecting decorative per-symbol barcode stripes and catching **2** design hazards (hiding focusable controls with `opacity` alone creates invisible keyboard stops; `k = 0.18–0.38` directory-handle cliff needs hysteresis + minimum screen-space stroke).
  - Blind verifier `23b74eff` caught `01-repo-flow-client-hover.png` covering `71% × 91%` of neighbor pill `localView (104/...)` and `~63 px` empty `text-wrap: balance` wings without rationalizing them away.
- **Verdict:** **Keep** as default split (provenance-tagged verbatim owner voice for planners/builders; strict zero-memory isolation for verifiers/operators).

## Next experiments queued (on real tasks only)
1. **Complete baseline:** record `96381f48` and `a0f86b80` compaction counts and sizes on their next ordinary turn (zero extra wakeups).
2. **Brief-purity A/B:** on the next real non-trivial design fork, run one fresh peer with a paraphrased summary vs. one with verbatim `[OWNER]` quotes + counterexamples + `[AGENT-ONLY]` tags and record concrete divergences (which agent assumptions get challenged, which owner-rejected ideas get proposed).
3. **Domain owner-voice pack:** test whether giving each long-lived builder a compact (`~4–8 KB`) verbatim owner-quote digest for its subsystem (3D/World, 2D/Shell, Engine/Security) reduces drift after builder compactions.
