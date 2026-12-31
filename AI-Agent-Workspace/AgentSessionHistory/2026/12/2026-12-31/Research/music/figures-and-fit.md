# Figures that come back, and what a codebase may choose for itself

_December 31, 2026, near midnight UTC. Two messages of the owner's, measured on the seventeen published histories. **Nothing of this is built**; it is the first work of the next dev day._

## 1. The same files, the same motif, also inside a larger change

The owner: "the next time those 3 files change together in a changeset, the same motif is replayed again, even if composited inside of or smushed back-to-back with other repeating motifs … similar changes should hopefully sound similar".

**How it is today.** A change that comes back by itself already sounds the same: in the middle project 100% of the time, order and rhythm. Inside a larger change its files are scattered among the others.

| At the speed of every change | Middle of 17 | From … to |
| --- | ---: | --- |
| Changes of three or more files that hold a group which comes back | 27% | NVDA 10% … bedtools 49% |
| A group inside whatever change it comes in: the same order | 37% | Online Boutique 13% … NVDA 78% |
| … and nothing between its notes: **heard as a figure** | **10%** | Online Boutique 1% … ripgrep 41% |
| A group that is the whole change: the same order and rhythm | 100% | Grape 47%, NVDA 50%, all others 89% and more |
| Groups in which two files have the same note | 56% | T3 Code 36% … dbatools 78% |

A _group_ here is three to five files of one building that were changed together at least three times, and in at least a quarter of all changes that touch one part or the other. T3 Code has 310 of them; one came 508 times.

**How to build it.**

1. **Find the groups as text is packed:** the two files that belong together most become one, then that and the next, until nothing belongs together enough. Every change then falls into whole groups and single files, each file once. It takes 0.6 seconds for T3 Code's 25,000 changes, and at most 0.2 for each of the others. A part of a group that comes alone is the beginning of its figure.
2. **Play a group whole,** in its own order and its own rhythm, wherever it comes; then a short breath, then the next. Those heard most often come first, so larger changes that are alike begin alike.
3. **Let the note give way and keep the place.** The owner: "flexible with the exact note/tone a given file plays when played again, but … more rigid with its timbre class/tone class (bass/mid/high)". Within a group each file takes the nearest tone of a broken chord, never more than half an octave from its own note, so a large file stays low and its instrument stays the same. It is a small step: **0.9 semitones a file in the middle project, and 59% of the notes need not move at all.** The chord is the one the files nearly play already, so the arpeggio is found and not laid on. It also parts the files that share a note.
4. **Which way it goes** (up, down, there and back, by turns low and high) and which rhythm it has is for the groups to settle among themselves, the oldest first: each takes the form that is least like those before it, against a cost for wide leaps. That is what keeps ten thousand of them apart. No file is struck twice for the sake of a pattern, for that would say it changed twice.
5. **At the desk:** one choice, **Figures**: each its own, rising, falling, there and back; and one slider for how far notes may give way. At nought it is as it is today.

**What else makes a figure stay in the mind** besides breaking a chord, in the order of what the data can carry: [the ups and downs, more than the exact steps](https://labs.utdallas.edu/mpac/files/2021/03/1978-2.pdf); a rhythm of its own; few notes, three to five; a pause before and after; the same instruments in the same order, which code, test and document give for nothing; and coming back moved up or down as a whole, which could tell that the same _kind_ of change was made elsewhere. The last is a guess to try.

**What stands against it.** At three minutes T3 Code tells some dozens of changes with one stroke, and there is no time for figures of four notes: I expect it to help from about ten minutes on, and in smaller projects. In a board of many buildings each has one or two notes at a time. And the measure of success is ready: the 10% above.

## 2. Can a project's rhythm of work choose its music?

The owner: "Are there any reliable mathematical ways which we might measure the cadence of changes in a codebase over time and deterministically assign specific musical characteristics (i.e. musical scale/key/other potential characteristics)?"

**Yes for the beat, the speed and the home note. No for the scale.** A measure is worth using when it says the same of one half of a history as of the other, and something else of another project. [The report of this evening](README.md) had asked that of a dozen:

| What is measured | Reliable? | What it may set |
| --- | --- | --- |
| How many changes are made in one sitting (pauses under eight hours) | the best there is: 76% of all differences lie between projects | whether the beat falls in threes, fours or fives |
| The pause between two changes of a sitting | 53% | the speed, within 12% |
| How many files there are | certain | the home note, two semitones lower for each doubling |
| Which files change together, and who uses whom | certain | the notes themselves, as today, and the figures above |
| Share of weekends | 44% | nothing |

**The scale was tried tonight.** With no scale given, the files of thirteen projects found their notes freely, and then the six scales were asked which of them holds most of what was found.

- **The two halves of one history agreed in 6 of 13,** and four fifths of a history with the whole of it in 3 of 13. A project would change its scale from one month to the next.
- The scales lie too close together for that, while the notes themselves are steady: the two halves are 0.75 to 0.99 alike, 0.90 in the middle.
- **Left alone, 9 of 13 come nearest to Mixolydian or Lydian,** the first two on the owner's own list.

So a scale can be _given_ to a project and kept, like the colour of a book's back, but it would be a name and not a finding. And listeners take a scale for a mood. Which mood a codebase has, nothing in it says.

**What a user should turn.** Taste is theirs: the scale, the instruments, the volume, the speakers, how full it is. What says something about the code is not a taste and should be right by itself: beat, speed, home note, figures. The desk has both mixed today.

**A proposal for tomorrow:** build the figures first, since they answer the memory of a change and part of the oatmeal at once; then beat, speed and home note, which were measured and tried this evening; the scale stays the listener's.

## Again

[`figures/`](figures/) has the three scripts and what they printed. They want `lib.mts` and `extract.mjs` from [`trial/`](trial/) beside them, and `now` as a link to `packages/explorer/src/client/scene/sound`.
