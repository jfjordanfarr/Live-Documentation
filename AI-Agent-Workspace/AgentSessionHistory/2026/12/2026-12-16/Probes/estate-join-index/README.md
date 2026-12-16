# Estate Join Door Index: Before and After (`0afa2aeab` vs. Slice G1)

*Measured on December 16, 2026 by `@fable-security` (Claude Fable 5.2 XHigh) using [join-cost.mts](./join-cost.mts) against the pre-index baseline ([estateGraph.before.ts](./estateGraph.before.ts), committed at `0afa2aeab`) and the indexed `deriveEstateGraph` in `packages/engine/src/live-docs/estateGraph.ts`. Guarded permanently by `packages/engine/src/live-docs/estateGraph.test.ts` (`"the join's index of doors"`, 60 seeded estates). Related: [Grand Unification retrospective](../../Research/grand-unification/README.md) · [session record](../../2026-12-16.1.record.md).*

## What Changed — and What the Cost Test Caught First

Before Slice G1, every unlinked name in every scan was compared against every door in every other scan ($O(\text{names} \times \text{doors})$). Slice G1 indexes doors once per join: exact names by kind, database objects by own name, projects by lower-cased name, and HTTP routes in a path-segment tree — then runs the full matching rule on the index's candidate slice so every joined edge is identical (`same: true`).

**First design falsified by the benchmark:** An initial route index keyed routes by `(segment count, first segment)`. The synthetic cost check immediately caught it performing **250,500 comparisons for 1,000 names** because every route began with `api`. Replacing it with a path-segment tree brought comparisons down to **1,000** (exact $O(N)$).

## Measured Results

| Input | Scans / files | Names compared with doors (`before → after`) | Reduction | Whole join median (`before → after`) | Exact link parity |
| --- | ---: | ---: | ---: | ---: | --- |
| Estate sample, folder by folder (21 runs) | 7 / 35 | `193 → 12` | `16×` | `0.9 ms → 1.1 ms` | `yes` |
| 11 public repositories as one estate (3 runs) | 11 / 52,415 | `32,690,233 → 1,706` | `19,162×` | `17,027 ms → 1,221 ms` | `yes` (`49` joined, `73` unjoined) |
| Same + `websitepanel-trunk` (3 runs) | 12 / 97,662 | `87,181,238 → 8,319` | `10,480×` | `34,876 ms → 2,744 ms` | `yes` (`60` joined, `84` unjoined) |
| Two synthetic scans, `500` names each (7 runs) | 2 / 2 | `375,000 → 500` | `750×` | `95.6 ms → 7.1 ms` | `yes` |
| Two synthetic scans, `1,000` names each (7 runs) | 2 / 2 | `1,500,000 → 1,000` | `1,500×` | `372.5 ms → 13.6 ms` | `yes` |
| Two synthetic scans, `2,000` names each (3 runs) | 2 / 2 | `6,000,000 → 2,000` | `3,000×` | `1,464.9 ms → 27.7 ms` | `yes` |
| Two synthetic scans, `4,000` names each (3 runs) | 2 / 2 | `24,000,000 → 4,000` | `6,000×` | `5,804.2 ms → 59.1 ms` | `yes` |

## Honest Measurement Limits & Reproduction

- **Public-repo rows test scale, not dense cross-repo estates:** The 12 repositories (`appleseed`, `bitwarden`, `blogengine`, `bugnet`, `dnn-platform`, `eshop-modernizing`, `mojoportal`, `news-articles`, `subtext`, `tsqlt`, `wcf-samples`, `websitepanel-trunk`) are unrelated projects scanned afresh at layout 5 into `/tmp` (removed after).
- **Remaining runtime at 97,662 files (`2,744 ms`):** Dominated by cloning file records under folder prefixes, not door matching. On the tiny 35-file estate, index construction costs ~0.2 ms, offsetting the saved 181 comparisons.
- **Machine load:** Wall-clock timings were recorded while another scan was running on the container; comparison counts (`whole.compared` vs. `indexed.compared`) are deterministic.
- **Reproduce:** `npx tsx --tsconfig ./tsconfig.base.json AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-16/Probes/estate-join-index/join-cost.mts` (set `REAL=/path/to/fpk-dir` to include public-repository `.fpk` scans).
