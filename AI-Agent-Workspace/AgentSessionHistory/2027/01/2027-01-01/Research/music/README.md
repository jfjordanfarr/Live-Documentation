# What the music of a history has to be good at, all of it together

_January 1, 2027. The owner asked for motifs that come back whole "even if composited inside of or smushed back-to-back with other repeating motifs", for the week, the month and the year to be felt, and for swing. Then: "I predict that "variety and coherence of music" and "ability to locate the same file by exact sound" are going to be values that are in contention", and that one should look for the greatest sum of goods that pull against each other._

**In short.** Fifteen goods were written down, each measured from 0 to 1 on real histories, and the piece was changed wherever the **sum** grew, never for one alone. Six histories: ripgrep, NVDA, Online Boutique, Requests, SAMtools, utPLSQL. The mean went from **0.61 to 0.74**, the weakest from 0.30 to 0.35.

| Good | December 31 | January 1 |
| --- | ---: | ---: |
| **Known:** two files of a building are told apart by pitch, in the right order | 1.00 | 0.89 |
| **Ballpark:** how near a file stays to its own note | 1.00 | 0.59 |
| **Comes back:** the same three files in a row, in the same order, heard before | 0.41 | 0.52 |
| **One chord:** how much of a bar lies on the four tones of one chord | 0.39 | 0.93 |
| **Smooth:** how little rubs | 0.59 | 0.35 |
| **Varied:** different notes in ten seconds | 0.86 | 0.97 |
| **Can be followed:** no more strokes in a second than an ear takes in | 0.36 | 0.68 |
| **Velocity:** loud where much of a file was touched | 0.40 | 0.46 |
| **Busy is loud:** a busy time against a quiet one | 0.60 | 0.88 |
| **Clock:** the piece goes as the days go | 0.41 | 0.94 |
| **The bar is felt:** its beginning stands out | 0.42 | 0.66 |
| **Middle:** lies where the owner tuned it | 0.30 | 0.62 |
| **Not shrill:** few notes over 2,000 Hz | 0.35 | 0.62 |

The other two, that chords move on and that every file is told, were whole before and are whole now.

**What paid.** Exact pitch: a note may give way by a step to the chord of its bar, half a semitone on average. And roughness: chords of four fourths rub more than single notes did. Both were given on purpose: the owner had said that "its pitch should be within the same ballpark on repeat plucks", and that sets how much there was to give.

## Motifs

Files that come together three times become one figure, up to five files, found as words are found in a language without a dictionary ([`figures.ts`](../../../../../../../packages/explorer/src/client/scene/sound/figures.ts)). The form is no template. It is a walk along the wires:

- a chain of files, each using the last, is a **run**;
- several files that hang on one come back to it, which is an **accompanying left hand**;
- two halves that have nothing to do with each other are **a call and an answer**.

The two songs whose notes the owner sent were examples of a family, they said, and not the pattern. Both have this in common: three to five notes, one of them comes back, it stays still while the harmony moves under it. The walk gives that by itself, and where the wires leave a choice, each figure takes the form least like those before it.

![Time goes up and pitch to the right; joined notes are one figure, pale ones its echo. ripgrep's first years and T3 Code, before and after](roll.jpg)

## The calendar

A beat at each speed is another part of the calendar, and the pulse under it is the same, so it is one song at four speeds. A week is seven, as 3+2+2 with the weekend last; a month four weeks or five; a year four times three, as 12/8. The second half of a day falls later, which is swing, and how late can be turned. Lengths: all of ripgrep in 1.9 minutes by years, 5 by months, 18.8 by weeks; T3 Code 2.3 minutes by weeks.

## What is large to the eye is large to the ear

[The work on the song as a file](../song/README.md) showed that the piece took a day for large by how many files it touched, and the bar of time by how much of the map moved. It is one number now, and three more things hang on it: how loud a bar is, how brightly its notes are struck, and how many of them there are. And a phrase ends on a tone of rest. Four more goods were added for that, and T3 Code as a seventh history, so these sums are not to be held against those above:

| | Before | After |
| --- | ---: | ---: |
| Loud as the map moved | 0.52 | 0.74 |
| Bright as the map moved | 0.49 | 0.78 |
| A phrase arrives | 0.37 | 0.75 |
| A great day stands out | 0.21 | 0.38 |
| Can be followed | 0.58 | 0.77 |
| Loud where many files were touched | 0.89 | 0.80 |
| Varied | 0.98 | 0.92 |
| All nineteen | 0.65 | 0.72 |

Files touched paid, as it should, and some variety.

## Two questions that were asked, and the answers

**Can the middle of all notes be moved on purpose, as by an LFO?** It moves by itself, 3 to 13 semitones, as the work goes from large files to small ones. A file's pitch is its name, so a hand on that dial would make every file lie. What may move from phrase to phrase is brightness and loudness, and the work turns those: a busy quarter is bright, a quiet one dark.

**Does a file change its voice as it grows?** No: its note is that of its size today, on every day of the history. So one knows it again. The other way, a note that sinks as the file grows over the years, would tell more about that one file and less about which file it is. It is the owner's to choose, and a ball that grows in the picture should then go with it.

**How many goods does the 2D map weigh?** Ten: eight lengths and crossings in "pixels of wire", and two that only rank. So the music weighs more of them than the map does.

## To do it again

`extract.mjs` takes a history out of a packed page into `data/`, `goods.mts` measures one, `climb.py` tries many settings on six histories at once and prints the table, `front.mts` turns one lever from end to end and shows what it gives and takes.
