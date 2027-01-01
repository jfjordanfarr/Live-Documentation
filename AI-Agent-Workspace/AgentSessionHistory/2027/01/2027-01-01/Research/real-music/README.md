# What music that people like has and ours did not

_January 1, 2027. The question: in which measurable ways does real music differ from the notes written from a git history, and which of those differences can be closed with choices that the data leaves free? Nobody in this study can hear. Every number is a count, and none says how anything sounds._

_Since that evening all three are in the product, with one addition: [a file that comes back between others](../fewer-sounds/README.md#a-file-that-comes-back-between-others) is struck again each time._

**Short answer.** The notes themselves were fine: range, notes per bar and how fast the harmony moves were already those of real music. **The order in time was not.** By most measures our pieces could hardly be told from the same notes dealt out at random. Three changes came of it, in one patch:

1. **One grid.** Strokes, runs and breaths fall on the same beat in all buildings.
2. **Only notes struck together lean to the chord.** A note struck alone keeps its own pitch, and so does a figure.
3. **Files that change together want to follow one another by a step,** and no longer to sound well at the same moment.

On eleven histories that nothing was tuned on, the sum of 28 goods went from **0.57 to 0.61**. A file is now 0.2 semitones off its own note on average, where it was 0.7. So the music moved toward real music and toward the measurement at once. Much is still missing, above all lines that come back.

## What differs, scale by scale

Reference: 272 pieces from [PDMX](https://zenodo.org/records/15571083), scores given away as public domain: 120 for mallets, 69 tagged ambient, minimal or new age, 83 under Satie or Debussy. Folk songs and well-rated piano pieces (240 more) agree with them. Real music got 8 ms of a hand's unevenness added, as ours has. Ours: middle of 17 histories, each at the speed it opens with. "Dealt anew": the same notes with pitches or waits shuffled.

| | Mallets | Ambient | Satie, Debussy | Before | After | Dealt anew |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| **From note to note** | | | | | | |
| Middle wait between strokes, ms | 202 | 251 | 274 | 135 | 184 | 135 |
| Waits under 100 ms | 3% | 1% | 9% | 37% | 24% | 37% |
| Moves of more than an octave | 16% | 13% | 15% | 31% | 23% | 31% |
| Moves by a step | 22% | 26% | 36% | 13% | 15% | 10% |
| A leap turns back | 71% | 72% | 75% | 71% | 75% | 69% |
| **Beat and bar** | | | | | | |
| Neighbouring waits as 1:1, 1:2 or 1:3 | 73% | 82% | 67% | 58% | 70% | 43% |
| Strokes a bar shares with the most alike of the last eight | 88% | 89% | 78% | 34% | 50% | 28% |
| Notes on the first beat, against an even spread | 2.6 | 3.7 | 3.2 | 1.1 | 1.6 | 0.8 |
| **Harmony** | | | | | | |
| Notes of a bar that lie on one chord | 80% | 80% | 68% | 97% | 79% | |
| Roughness, by our own yardstick | 0.11 | 0.13 | 0.15 | 0.07 | 0.11 | |
| Different note names in a bar | 4.8 | 5.0 | 5.7 | 4.1 | 5.3 | 4.9 |
| Pairs struck at once that stand a step apart | 2% | 2% | 2% | 12% | 13% | 12% |
| **Phrase and whole** | | | | | | |
| Four notes in a row that were heard before | 53% | 55% | 35% | 6% | 3% | 3% |
| Memory of the melody (0 a coin, 1 is "1/f") | 0.6 | 0.6 | 0.8 | 0.2 | 0.2 | 0.0 |
| How much the density swings from bar to bar | 0.43 | 0.36 | 0.35 | 0.72 | 0.74 | 0.72 |
| Range of eight notes in ten, in semitones | 27 | 29 | 31 | 31 | 22 | 31 |

- **Two of the existing goods asked for more than music gives.** "Smooth" gives nothing to most real pieces for mallets, and "one chord" wants 100% where liked music has 68 to 86%. Files paid for that by giving up their own notes. Both sums are shown below: with the goods as they were, and with these two full at the level of real music.
- **Nothing to build:** turning back after a leap. It happens as often in shuffled notes, as [von Hippel and Huron](http://mp.ucpress.edu/content/18/1/59) found for melodies at large.
- **Left alone on purpose:** the density swings twice as much as in music because the work did.

## What was changed, what it gained and what it cost

| | Before | 1 and 2 | All three |
| --- | ---: | ---: | ---: |
| **Eleven histories not tuned on:** 19 goods as they were | 0.719 | 0.716 | 0.714 |
| The 19, two of them set by real music | 0.763 | 0.784 | 0.786 |
| Nine new goods (0 as dealt anew, 1 as in the reference) | 0.253 | 0.379 | 0.381 |
| All 28 as they were, and with those two set by music | 0.569, 0.599 | 0.608, 0.654 | 0.607, 0.656 |
| Off a file's own note, in semitones | 0.70 | 0.37 | 0.22 |
| Files of one change that have the very same note | 16.5% | 16.5% | 3.9% |

At speeds nothing was tuned at, the 28 rose as well: Months 0.59 to 0.62, Weeks 0.56 to 0.61, Days 0.54 to 0.56. The tuning settles by chance: with three other seeds the sum lay up to 0.012 apart, so differences of about 0.01 mean nothing.

1. **One grid** (`calendar.ts`, `form.ts`). A breath of one and a half steps after each figure had pushed all that followed between the pulses; now it ends on the beat. A month of Years has three places for a stroke and not six. No run goes faster than one pulse (135 ms, or 180 and 90 with swing), since about [100 ms](https://emusicology.org/article/id/4587/) is where a subdivision stops being felt, and 80 to 90 in the fastest drumming measured. **Price:** in Years one hears a change to within ten days and not five, in Months to half a week, in Days to three hours. Swing is heard in runs, and in Weeks in the afternoons. Great days stand out a hair less (0.30 to 0.28), phrase ends too (0.66 to 0.63).
2. **Who leans** (`figures.ts`, shorter than before). **Price:** the two goods named above. Roughness is now that of music for mallets.
3. **Steps** (`tune.ts`, and the aim in `piece.ts`). The suspicion was right: of files struck one after another 7% were a step apart and 27% a fourth or fifth; now 19% and 26%, and leaps over an octave fell from 23 to 16%. **Price:** every file gets another note once. Eight notes in ten lie within 22 semitones and not 31. Large below small within a bar holds for 98.6% of pairs, against 99.0% without this part. In the sum it is **neutral** on unseen histories; what speaks for it is the 16.5 to 3.9%.

The rolls of plucks in T3 Code's great weeks are still at the same seconds, with about as many plucks (232 in all, 218 before).

## Tried and dropped

| | Why |
| --- | --- |
| Chords of three thirds in place of fourths | Rubbing at one moment falls from 13 to 2–4%, but notes give way farther (0.83 semitones, not 0.59) and "known" drops from 0.76 to 0.47–0.65 |
| The short note of the swing never under 100 ms | Fewer fast waits, but the ratio is no longer 2:1, and the sum does not gain |
| A figure said as often as it really came | True and harmless, but there is time for it too seldom: no gain beyond chance |
| Runs that take up the rhythm of earlier bars | Nothing: bars differ by where work was done, not by how runs go |
| Of files that cannot all be told, rather those just heard | Nothing |
| Runs that begin at their lowest or highest note, whichever is nearer | Nothing: the shortest way was good already |
| A stronger draw to steps | Leaps fall to 8%, but all files crowd into 15 semitones and "known" falls to 0.42 |

## What is still missing

- **Lines that come back.** 3% against some 50%. The same four files follow one another again in 8% of cases, so no choice of notes can mend it. It fell from 6% because different files no longer share a note, and those returns were false. Only what truly repeats can close this: a file that comes back between others, a figure, an echo. It matters most of all that is left: tone rows made by chance were [rated more musical once people had heard them looped](https://www.semanticscholar.org/paper/Repetition-Enhances-the-Musicality-of-Randomly-Tone-Margulis-Simchy-Gross/124e9757cb514f94c11c7f26cc528d88f315a958) (a small effect).
- **Rhythm that carries over:** 50% against 88%. Up to fifteen buildings each keep their own time.
- **Two buildings a step apart at the same moment:** 13% against 2%. A way out not tried: let the softer one come a pulse later.

## What nobody can know without hearing

- Whether any of this is heard as more musical. Being nearer to real music in sixteen numbers is no proof.
- Whether more passing notes read as a tune or as wrong notes, and whether 22 semitones sound calmer or duller than 31.
- Whether three places in a month still feel like the calendar.

To try first: ripgrep at Years and T3 Code at Weeks, before and after.

## How far to trust it

- The licence labels in PDMX were given by those who uploaded the scores, and some pieces are plainly arrangements of songs still in copyright. They were counted here, and nothing of them is kept or passed on.
- Scores say nothing of how loud a note was played or where a phrase slows, so loudness and phrase arches were **not** compared. Swing is written as even notes, so scores make swing look worse than it is.
- Six histories were used for tuning (ripgrep, NVDA, Online Boutique, Requests, SAMtools, utPLSQL), eleven only at the end. After seeing those eleven, one thing was added: the aim of the tuning, three semitones higher, since the middle of all notes had sunk in 16 of 17.
- "Before" is the code of 16:25 with the changes to `form.ts` and `piece.ts` made meanwhile. Against the base, those had widened the range from 28 to 34 semitones and made leaps a little larger (fourteen histories).
- The papers were read as abstracts and search extracts, not in full. Also used: [rhythm follows 1/f](https://mcgill.scholaris.ca/items/4dfd7100-671c-4b6d-bdfb-e1b95748d25e) (Levitin and others, 2012), [swing evens out as the tempo rises](http://kth.diva-portal.org/smash/record.jsf?pid=diva2:340275) (Friberg and Sundström, 2002).

## To do it again

In `src/`: `pick.py` chooses and `real.py` measures the references, `run.sh` with `dump.mts` writes our pieces, `table.py` prints the comparison, `ask.py`, `rough.py` and `intervals.py` answer single questions, `lab.py` has every idea that was tried as a switch. Paths are those of this study's folder.
