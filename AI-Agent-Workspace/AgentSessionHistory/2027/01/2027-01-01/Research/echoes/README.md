# Echoes that chance does not explain

_January 1, 2027. The owner: "any changes which are statistically significantly unlikely to be randomly occurring in close proximity temporally should be candidates for echo motifs; don't be afraid to go full tSNE-grade exploration early on to see if we can harvest such motifs across various temporal scales and then see if we can compute them cheaper than whatever overkill-grade computation you used to find them originally". A subagent did the search; this is its report. What was built from it stands at the end._

**Answer.** There are echoes across changes, of two kinds.

- **The same files again, soon.** In all 23 histories, at every speed. A change repeats more of the one before it than chance gives, 2.4 times as much (median); a day 1.6 times, a week and a month 1.5. This is the echo to build on.
- **One file answering another.** Rare, close in time, and mostly a ritual: a release, a round of translations, a run of dependency updates. 14 of 23 histories have any. NVDA: 51% of its changes; the other 22 together: 3%; T3 Code: none. Nearly all come at the next change, within 10 minutes or within 2 hours. At a day I found 5 pairs, at a week 5, at a month none.

Inside one change, 45% of all changes hold a motif beyond chance.

## Background

Whole changes are dealt anew among their own places in time, within one season (90 days or 256 changes). Each change keeps its content, the hours of work stay, and so does how busy each file was that season. Only who comes soon after whom is lost. The expected count is worked out, not drawn, as in closed-form jitter tests. The line allows one false pair in twenty, by the worse of two kinds of empty data: changes dealt anew, or each file moved by itself with its own rhythm kept.

Pairs within 10 minutes past 1 in 10,000, and in brackets the same where nothing is there:

| Background | ripgrep | NVDA |
| --- | ---: | ---: |
| Even rates | 1,957 (1,738) | 11,850 (24,852) |
| Whole history | 11 (0) | 8,260 (506) |
| **A season** | 0 (0) | 6,226 (2) |
| 16 times the distance | 0 (0) | 2,338 (0) |

In the owner's field, this is like matching the background to the neighbourhood instead of the whole genome.

**What it misses.** Of 20 planted pairs, 14 to 20 are found at the next change once they return 4 times. In our own history nothing planted at a day or a week was found, even at 20 returns, so silence there proves nothing.

**Second half** (ten histories, learnt on the first):

| Distance | Came back | If dealt anew | Times expected |
| --- | --- | --- | --- |
| Same change | 68–100% | 6–41% | 2.3–10 |
| Next change, NVDA | 89% | 51% | 15 |
| Next change, samtools | 94% | 12% | 10 |
| Next change, libuv | 62% | 69% | 4.3 |

At 10 minutes it is mixed. NVDA's 2-hour pairs did not hold (2% came back, 30% if dealt).

## Examples

- **ripgrep releases:** `globset`, `ignore`, … `Cargo.toml`, then `pkg/brew/ripgrep-bin.rb`. 14 times, about 43 minutes each, among them Nov 26, 2023 and Jul 15, 2026. On Nov 22, 2026 all crates came in one change and the tune ended.
- **libuv:** "Version 1.52.1", "Add SHA to ChangeLog", "Now working on version 1.52.2" (Mar 6, 2026). 96 times, 4 minutes each.
- **NVDA:** translations in the order of the alphabet. Finnish then French `changes.md` at the next change: 181 times, 6 expected.
- **Commons Lang:** two security workflows together 148 times, bound to one weekday. Six of 22 histories have something bound to a weekday.
- **Ours:** work, then a change that records it. 12 times, as far as listed all on Nov 21, 2026.

## The cheap way

One pass keeps counts for pairs of neighbouring changes and asks the same question at the third return.

- **Finds** 80% of the overkill's next-change pairs. 26% of its own are in no overkill list. On empty data it finds 91 to 169, against 2,587 on the real histories.
- **Costs** 440 to 790 ms on T3 Code, with the test suite running. Looking eight changes back takes 1.5 to 2.4 s and finds 39% of all distances.
- **Neither promise gives way.** What is learnt from part of a history is exactly the beginning of what the whole gives, and two runs agree.

The first kind of echo needs only when each file last came.

## Music

**The scale follows from the speed:** the last eight beats, whatever a beat is. The excess falls off smoothly with distance, so there is no scale to choose.

**A new good, "echoes", 0 to 1.** It joins two shares: how much of what truly came back is heard on its tone (the less expected, the more it counts), and how much of what is heard to come back truly did.

| Seven histories | Today | Echo only where true | And no softening |
| --- | ---: | ---: | ---: |
| Echoes | 0.28 | 0.29 | 0.31 |
| Other 19 goods | 0.719 | 0.719 | 0.723 |
| One speed slower: echoes | 0.35 | 0.37 | 0.39 |
| One speed slower: the 19 | 0.691 | 0.691 | 0.692 |

1. **Say a figure twice only when it came back within eight beats.** Today every figure is echoed: 1,202 of 1,633 notes in T3 Code by weeks, 599 after both changes. None of the 19 goods pays. This is in `form.ts` and `cadence.ts`, not `figures.ts`.
2. **Drop the rule in `form.ts` that softens a note heard a moment ago** (`freshOf`). It works against echoes. Varied pays 0.92 to 0.88, middle 0.53 to 0.50, smooth 0.30 to 0.28; "comes back" gains 0.47 to 0.52.

The second gain is small and not very specific: favouring the wrong files gave 0.32, the right ones 0.34.

## What I would not do

- **Change the three numbers in `figures.ts`.** A test against chance makes purer figures (whole in 12% of the times a part comes, not 8%), but the goods moved by -0.008 and +0.004.
- **Build a form for rituals.** At "every change", four ripgrep releases already strike the same ten notes in the same order, within 0.03 s. Holding them in step raised equal rhythm only from 0.31 to 0.40.
- **Look for motifs over days, weeks or months between different files.**

## For the owner's ear

- Is an echo understood as "this came back"?
- Does a note that is no longer softened wear on one?

## Surprises and doubts

- NVDA's 2-hour ritual vanished in the second half. I suspect it was automated, but did not check.
- `ai/read.py` leaves changes of the same second in reverse order; my reader corrects it. I did not check whether the product does the same.
- Most of the excess sits with one person's run of work: in ripgrep one person made both changes in 94% of answers, against 60% of all neighbours. I did not test a background that holds the person fixed.
- The map of files (UMAP) showed little that the lists did not.
- I read the methods of Russo and Durstewitz and of the closed-form jitter paper in part. The comparison of surrogates (Stella 2022) and the motif-background studies I know only from search summaries.

## What was built from it

- **A figure is played twice only when half of its files or more came back within the last eight beats** (`LATELY` in [`cadence.ts`](../../../../../../../packages/explorer/src/client/scene/sound/cadence.ts), used there and in [`form.ts`](../../../../../../../packages/explorer/src/client/scene/sound/form.ts)). Before, every figure was echoed, so an echo meant nothing. T3 Code at weeks: 588 echoed notes of 1,193 in figures.
- **A note is no longer softened because it was heard a moment ago.** The owner had asked for the opposite the same day: a file's "velocity should relate to its degree of change". The gain in the sum is small, and whether repetition tires a listener is for the owner to hear.
- **Not built:** other limits for figures, a form for rituals, motifs between different files over days and weeks.

To hear: `dist/January-1/Songs/`, 3 to 6: ripgrep at years and T3 Code at weeks, before and as they are now, with the loudness of strings and packages changed as well.

![How much more often work returns to the same files than chance gives, by distance](falls-off.jpg)

![ripgrep's releases: the same files in the same order, fourteen times](ripgrep-releases.jpg)

## Doing it again

`prep.py` reads the git logs that [`who-made-it/get.sh`](../who-made-it/get.sh) writes. `exact.py` is the search, `found.py` the list, `grounds.py` compares backgrounds, `planted.py` and `halves.py` test the method. `cheap/echoes.ts` is the one-pass version and `cheap/run.mts` times it. `music/climb.mts` measures the twenty goods, this one included. The paths in the scripts are those of that night's scratch folder.
