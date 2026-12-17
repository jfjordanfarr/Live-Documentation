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

### 3. Brief-purity A/B trial on three 3D design questions (Turn 20 → Wave 7)
- **Setup:** Two fresh zero-Memory `research` subagents read live code only (zero `AI-Agent-Workspace/` reads) on the same three 3D questions (`Flow` silhouette differentiation, docs-only bubbles, `poppedCommunities` persistence, and `292 → 2` overview double-click):
  - `7dae087a` (**Brief-A**): paraphrased summary of owner preferences.
  - `a5e33ffb` (**Brief-B**): verbatim `[OWNER]` quotes + counterexamples + `[AGENT-ONLY]` provenance tags.
- **Shared conclusions:** Both rejected rainbow cluster hues, shader stippling, `pushState` per pop, and raising `0 hops` globally; both chose persisting `poppedCommunities` via `LinkLook.popped` (`k`, `replaceState`) and keeping `292 → 2` open for the owner.
- **Where Brief-B beat Brief-A:** (1) avoided false `HARD` timidity on `"calm surfaces"` and zero color-overlap (proposing cross-scale `offers`/`uses` Fresnel rim tint vs. projected-radius veiled leaves, and separating rejected *procedural* marble from welcomed *pre-rendered* bags); (2) treated `2026-12-02` docs-only bubbles as a clear mandate (flagging `force-graph-pressable.spec.ts:111` as stale `[AGENT-ONLY]`) instead of hedging *"expressed interest"*; (3) framed both `292 → 2` alternatives cleanly and caught stale `docs/design-system/interaction-and-accessibility.md:59` (still said `Nothing.` for 3D double activation).
- **Where Brief-A beat Brief-B & shared blind spot:** Brief-A caught that `docs/architecture/explorer-shell.md:54` already defines `k` for popped 3D Flow shells. **Neither** knew commit `4b2fed8a3` (Dec 6) had already made `.mdmd`/`AI-Agent-Workspace` bubbles openable — only the builder reading live `forceGraphView.ts:1412-1428` caught that.
- **Verdict:** Verbatim quotes with provenance tags fix *intent* alignment; live code reads remain mandatory for *current-state* truth.

### 4. Logical extreme: 50%-context-window raw owner-voice audit (Turn 23)
- **Full archived report:** [raw-50pct-audit.md](raw-50pct-audit.md)
- **Setup:** Measured Antigravity's actual compaction trigger (`input_tokens + cache_read_tokens` on Root `CHECKPOINT` records: `~515K` tokens → 50% ≈ `256K` tokens ≈ `1,000,000 B` UTF-8). Project Historian (`59ea1fe5`) extracted and chunked **`1,259` raw verbatim `--own-only` owner turns (`999,861 B`, `2026-03-22` Turn `#4` → `2026-12-17` Turn `23`, `9` months)** into `25` chunks (`<= 42 KB`, `<= 413 L`, strict turn boundaries; stripping quotes cut `7,066,830 B` / `75.9%` all-time, `9,315,789 → 2,248,959 B`). Fresh zero-Memory `research` reader `b794204c` read all `25/25` chunks cold (`0` truncated; all 25 reported line counts matched `wc -l` `7,684` total; `0` compactions self-reported), then audited `owner.md`, `direction.md`, and `evidence/decisions.md`.
- **High-signal catches (spot-verified against source records):**
  - Inverted `"Unsupported"` rationale in `owner.md:97` (`2026-12-03.1.record.md#L2551` actually called it unclear who doesn't support it and held it reluctantly as the best mono-word; Root's tooltip at `#L2559` supplied the tool name).
  - Unattributed/pseudo-quotes (`owner.md:95` paraphrased phrase in quotes; `decisions.md:122` put Designer Astra's Turn 10 slogan in quotes without attribution).
  - Stale / contradictory `owner.md` lines (`Entity Framework is typical` vs. Dec 3 T12; `Code Like Clay` vs. Oct 19 T20; `fungal hyphae` / `embryos-in-embryos` vs. Dec 8 T2 & Dec 14 T19 electron density; `closed opaque primitives` vs. Dec 16 T23 `Clear glass`; `agent utility is a by-product` vs. line 28; `Read the whole active record` vs. `resume`; mis-cited Dec 16 T21 as 3D Local Map; over-hardened `CLI UX contract`, `map is not responsive`, and blanket ban on `"Follow"`/`"Next"`/`"Gather"`).
  - `decisions.md:51–61` mixed `[AGENT-ONLY]` constants under `Settled owner decisions` (e.g., `Door Pull = 4` was agent-tuned on Dec 8 from the owner's Dec 7 T10 preference for `5`).
  - `direction.md:71` drifted into compressed symbol soup and leaked sprint tags (`Wave 2B-2`, `Ticket T5`, `T8`, `Exp-C`).
  - Extractor leaks in `--own-only`: escaped `\>`, `\\>`, `<pasted_content>`, bare pasted agent text (`2026-11-19 T11`, `2026-10-17 T12`), and heavy IDE/browser footers.
- **Verdict:** **High ROI as a periodic `Memory/` audit** in a disposable fresh subagent (catches frequency/emotional voltage, silent reversals, and pseudo-quotes that layered summaries erase); **poor ROI as standing hydration** for Root or builders (`50–65%` boilerplate/noise, starves working window, and risks latching onto superseded old turns). Repeat periodically after fixing `--own-only` leakage and adding a `<= 120 char` `[re: ...]` anchor for stripped blockquotes.

## Next experiments queued (on real tasks only)
1. **Domain owner-voice pack:** test whether giving each long-lived builder a compact (`~4–8 KB`) verbatim owner-quote digest for its subsystem (3D/World, 2D/Shell, Engine/Security) reduces drift after builder compactions.
2. **Tightened `--own-only` audit pass:** once `historian-tools.mts` strips escaped `\>`, `<pasted_content>`, and IDE boilerplate and emits `<= 120 char` `[re: ...]` anchors, re-run the periodic audit across `collaboration.md` and `ideas.md`.
