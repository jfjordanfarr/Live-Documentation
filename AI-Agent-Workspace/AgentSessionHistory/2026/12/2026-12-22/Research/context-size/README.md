# How to divide work by the size of a context window

The owner asked on December 22 whether one could derive "equations for optimal distribution of the work by context window size". This is a first one, from one day's token counts. [sizes.mjs](sizes.mjs) reads only how large each reply's context was; it reads no text.

## What was measured

| | Lead agent | Second agent |
| --- | --- | --- |
| Replies | 750 | 332 |
| Took in | 5.36 million tokens | 3.49 million |
| Times its context was cut and summarized | 20 | 11 |
| Size when cut | about 360,000 | about 360,000 |
| Size it began again with | about 90,000 | about 60,000 |

Both are Claude Opus 5.6 in Claude Code, counted at 18:57 UTC.

## The equation

Call the size at which the context is cut **W**, and the size it starts again with **R**. Each round leaves **W − R** for new material, so taking in **T** tokens costs about

> cuts = T ÷ (W − R)

For the lead agent that gives 5,360 ÷ (360 − 90) ≈ 20, which is what happened.

A second agent has a price too: it must load the project before it can start (**S**, 34,000 tokens here) and the lead must write the request and read the answer (**H**, about 5,000). So:

- **Hand a job over when its reading is well above S + H**, about 40,000 tokens here, and its answer is short.
- **Keep it when both agents would have to read the same thing whole.** The year's messages were read twice today. That was a choice, to compare two independent readings, and it cost a round each.
- **More agents do not make a small window larger.** Each one pays S again, and what one learned reaches the others only as a summary.

## The bigger lever

The equation is ruled by W, and W is a setting. Opus 5.6 can hold a million tokens. This computer's Claude Code settings allow the full million for ten other models and say nothing for Opus 5.6, so it falls back to a smaller default. At a million, today's work would have been cut about 6 times rather than 20.

## Limits

One day, one model, one program. It counts how often memory is lost, not how much that loss hurts, nor how well a model uses a very full context, which would need its own test.
