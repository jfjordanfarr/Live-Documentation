# One ordinary read

The [December 6 request](../../../2026-12-06/2026-12-06.1.record.md#L602) welcomed new boundaries when they made the documents easier to understand. [Turn 35](../../2026-12-12.1.record.md#turn-35) asked the historian to try this on Memory. The [shared guide](../../../../../../../AGENTS.md#documentation-and-correctness) now aims for at most **36,000 UTF-8 bytes and 750 lines** per Memory or project documentation Markdown file. These are editing targets. Keep the facts, their sources and the exceptions a decision depends on. Keep full session records intact.

## Which limit applies?

- **Neon in Antigravity.** Its [November 25 inventory read](../../../../11/2026-11-25/2026-11-25.1.record.md#L20) stopped at 46,080 of 135,463 bytes. [Google’s size limits](https://antigravity.google/docs/skills/#size-limits-and-token-budgets) specify 45 KiB (46,080 bytes) or 800 lines for on-demand skill reads. The byte observation agrees. The 800-line figure has no independent confirmation here for ordinary Markdown. [Antigravity’s reader](https://antigravity.google/docs/hooks/?tab=ide) accepts ranges. Preloaded [workspace rules](../../../../../../../GEMINI.md#L5) have a separate 24,000-byte ceiling.
- **Codex in this session.** The outer tool defaults to 10,000 estimated output tokens. The terminal estimator here counts roughly four bytes per token. With that explicit budget at the terminal boundary, ASCII payloads of 39,999 and 40,000 bytes arrived whole, 40,001 lost the middle. At 1,000 estimated tokens, 4,140 bytes of AGENTS showed the beginning and end around a 35-token omission. A script can receive much more before displaying it. In particular, reading all 333,406 bytes of the old narrative into a variable does not imply that they all reached the model. The budget can be raised. It is independent of the context window.
- **Margin.** The lower measured byte boundary leaves about 4,000 bytes for the tool’s output, line numbers or Markdown growth at our target. Long files still need consecutive ranges. In [Turn 21](../../2026-12-12.1.record.md#turn-21), the end of a record arrived without the middle. Check both the byte count and continuity.

## What changed

Read the four documents at startup. Each is an account in its own right. Follow the links to a period or a subject when a question calls for it. The chapter paths and lengths below describe this pass, through the owner’s [Cells feedback](../../2026-12-12.1.record.md#turn-42).

| Subject | Day start | Before this pass | Startup now | Further reading |
| --- | ---: | ---: | ---: | ---: |
| [Owner](../../../../../../Memory/owner.md) | 50,028 | 49,810 | 29,338 | [25,098](../../../../../../Memory/evidence/collaboration.md) |
| [Direction](../../../../../../Memory/direction.md) | 58,229 | 61,155 | 33,750 | [34,690](../../../../../../Memory/evidence/decisions.md) |
| [Ideas](../../../../../../Memory/ideas.md) | 55,237 | 55,136 | 29,812 | [27,589](../../../../../../Memory/evidence/map-ideas.md) |
| [Narrative](../../../../../../Memory/narrative.md) | 333,276 | 333,406 | 26,683 | 320,028 in 12 time periods and a [rule history](../../../../../../Memory/chapters/rules.md) |
| Total bytes | 496,770 | 499,507 | 119,583 | 407,405 |

**The trade-off is more writing overall.** Startup is 76% smaller. The new accounts and navigation bring the collection to 526,988 bytes, up 27,481. All 20 fit the targets. The longest is 34,690 bytes. The historian checked every default terminal read and compared quotations. Root independently verified every old top-level heading in its original document and all 892 previous Markdown link destinations with repetition after resolving relative paths. That can catch lost references, though a paraphrase can still lose meaning. The [closeout procedure](../../../../../../AgentSessionHistory/README.md) counts the deeper material when measuring growth.

## Repeat the size check

From the repository root, read the first two columns as lines and bytes.

```bash
find AI-Agent-Workspace/Memory -name '*.md' -print0 | xargs -0 wc -lc
git ls-files -z README.md 'docs/*.md' | xargs -0 wc -lc | awk '$NF!="total" && ($1>750 || $2>36000)'
```

At this checkpoint the long files under docs are architectural decisions, interaction and accessibility, visual foundations, stored form, internal tooling, and engine and hosts. Leave them usable while splitting along real questions during the next work on each subject. Blindly cutting at byte boundaries could separate a rule from its counterexample or break a link people rely on.
