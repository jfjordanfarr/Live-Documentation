# What is hidden, what a speaker can play, and strings for new roads

_December 31, 2026, evening. Three later questions from the owner, answered beside [the report](README.md) and measured on the same seventeen histories, in the three-minute versions as they sound now. I cannot hear. † means seen only as an abstract or in a search excerpt. The trials are 11 and 12 on [`Listen.html`](../../../../../../../dist/December-31/music/Listen.html); within each number they differ in one thing only._

## 1. A kind of file is hidden: is it still heard?

**No. Its notes are muted, as a channel is in a mixer, and nothing else moves.** Of the four points of the rule, 1 (the tuning stays), 2 (the time stays) and 4 (nothing gets louder to make up) are right. Point 3 is not: "treated as a file that is not there" breaks point 4.

Take away the kind in samtools that no reader knows, 73% of its notes:

| | Notes in three minutes | Loudness |
| --- | ---: | ---: |
| All kinds | 2,681 | |
| Hidden kind **not there** (point 3) | 1,358 | 0.5 dB **louder** |
| Hidden kind **muted** | 717 | 1.6 dB softer |

Trial 12 has these three. The reason is in `form.ts`. How many notes a stroke gets, how far apart they stand and how loud each is all depend on how many there are. Take some out first, and others move up, come at another time, and are played louder.

What becomes of the notes that remain when a kind is "not there", over 60 cases (a project and a kind):

| | As they were | Other notes | At another time |
| --- | ---: | ---: | ---: |
| Middle of all | 90% | 6% | 5% |
| Where the hidden kind had a third of the notes or more | 61% | 23% | 14% |
| BugNET without its code | 30% | 55% | 16% |
| T3 Code without its code | 26% | 54% | 17% |

(The three need not add up to 100: each is the middle of its own column.) There is a second reason. A note that is made fainter and fainter should end in silence. With "not there" the last step from faint to gone would make other notes appear.

**One rule, then, for eye and ear:** *each thing has a presence between 0 and 1. The eye gets it as light, the ear as loudness. The tuning, the time and the choice of notes know nothing of it.* A hidden kind has 0. No case is special.

- **How:** the piece is written once, for everything. A kind that is hidden is a voice with its volume at 0, which `strike()` in `mixer.ts` already passes over. So it takes effect in about a third of a second, and nobody waits for a new piece.
- **Mend one thing with it.** Files that are not struck by themselves are given to the nearest note of *any* kind: in the middle project 15% of all touched files (5 to 36%) are told, and lit, by a note of another kind. Let them go to the nearest note of their own kind. Then every note is of one kind, and muting is clean.
- **Point 4, where most of a project is hidden.** BugNET without its code has no note in 57% of all seconds (13% with it). That silence is the answer to what one asked: here is little else. None of the seventeen is mostly documents; Grape has the most, a quarter of its notes, and without them the loudness stays the same.
- The limiter at the end gives back up to 2 dB by itself. Too little to mend.

**Search, a pressed file, a building one stands in.** The same number carries, if dimmed is not 0. With what is found at 1 and the rest at 0.3, the rest is 10 dB down, about half as loud. So the place you expected to break does not: **with a file pressed, its neighbours stand over the rest and the rest is still there.** For a note that stands for several files, the greatest presence among them counts.

Where it does break, and why the word is *presence* and not *brightness*:

1. **What the camera does not show is still there.** Behind one's back, too small, or inside a closed skin: not drawn, but heard. Presence is what somebody chose; distance, walls and side stay the ear's own.
2. **A struck file lights up because it sounds.** If loudness followed that light, it would feed itself. Presence is taken before the flash.
3. **A file that leaves** is heard as it goes, when it can no longer be seen. It has the presence of its last day.
4. **Roads, packages and air** are no files. A string has the lesser presence of its two ends, a package that of its building; air has none.

## 2. From how low to how high

**Good ends:** 40 to 4,200 Hz by itself, 200 to 4,200 on a laptop, 500 to 4,200 on a telephone.

- 4,200 Hz is the highest key of a piano. The code reaches 5,300 today, in the region where an ear is keenest.
- Laptops give little under [150 to 200 Hz](https://mic-tests.github.io/bass-test)†, a rule of thumb from a test page. The tiny speakers of telephones resonate [near 1,000 Hz](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/11443725)† and fall off fast below; better ones reach [300 to 600](https://www.cambridge.org/core/journals/journal-of-mechanics/article/bass-extension-of-microspeaker-system-on-mobile-device/2F765A1986D3D93F3D8A365ACC4C8A7A)†. I found no study that measured many of them.
- It matters more than one would think. That a low note is still known by its overtones holds for the plucked voice. In the nearly pure one, which plays code and tests, the first overtone is 24 dB down, so on a laptop such a note is simply gone.

**What folding by octaves costs,** middle of seventeen (worst):

| From … to, Hz | Notes moved | Two notes of a figure become one | A step turns over | Different notes lost in a building | Roughness |
| --- | ---: | ---: | ---: | ---: | ---: |
| as now | | | | | 0.025 |
| 40 … 4,200 | 1% (9) | 0% | 2% (20) | 5% | 0.027 |
| 200 … 5,400 | 17% (46) | 3% | 3% (6) | 8% | 0.027 |
| **200 … 4,200** | 18% (48) | 3% | 6% (21) | 12% | 0.027 |
| 200 … 3,000 | 26% (80) | 3% | 11% (28) | 22% | 0.029 |
| 500 … 4,200 | 32% (61) | 4% | 10% (28) | 18% | 0.031 |

- **Fold single notes.** Moving a whole building keeps every figure, but a building is three to four octaves wide: with 200 Hz as the lower end two thirds of all notes move, 21% land over 4,000 Hz (worst 44%) and 6% over 8,000.
- **The narrower, the worse, and the upper end costs as much as the lower.** Leave at least four octaves between the two sliders.
- **Another way for the lower end, if you like the sound of it:** leave the note and give it stronger overtones the lower it is, so that the ear supplies the missing tone. [Small speakers have long been helped so](https://www3.ntu.edu.sg/home/ewsgan/VBS.html)†; in a studio it is a saturator on the bass. It moves nothing. I did not try it.

**Correcting for the ear: no.** Two reasons:

- **There is such a correction already,** and the owner tuned with it: `strike()` makes low notes louder and high ones softer (+3.5 dB at 42 Hz, −6.4 at 4,000, against 500 Hz). Above 500 Hz it agrees with the measured curves for quiet listening (ISO 226:2003, worked out from its formula, which I had by heart and not before me). Low down the full curve asks for 24 to 39 dB more at 42 Hz: no speaker would bear it, and it would drown the rest.
- **The right amount hangs on how loud somebody listens,** by some 15 dB at the low end, and the page cannot know that.

The low shelf of the mix is the honest place for it. Two octaves of low shelf and ±12 dB are enough.

## 3. Strings for new connections

**Yes, for one kind of connection: the first between two buildings. And nothing has to choose between legato and staccato. A bow begins with the note that struck the file, and stops when either of its two files is struck again, after five seconds at most.** Touched again at once, it is short. Left in peace, it is long and fades by itself.

**Which connections.** The scenes know them by the step, which is a month in fifteen projects and a week in two, not a day. Which change made one is certain for about half.

| | Middle of seventeen | From … to |
| --- | ---: | --- |
| New connections in the whole history | 2,664 | 210 … 86,428 |
| Between two files that were both there before | 18% | 4 … 35% |
| That cross from one building to another | 35% | 0 … 77% |
| **The first of their road** | **22** | 1 … 73 |
| Changes that open a road | 12 | 1 … 35 |

So connections between buildings are *not* rare, against what we both thought: tests that stand in their own building use the code. Rare, and worth a sound, is that two systems come to know each other. Files that went whole to another folder were left out.

**Inside a building no strings.** You guessed that one stroke could stand for a change, and that is true: in the middle case all its new connections start from one file. But there are 208 such strokes in 26 seconds of NVDA, eight a second (trial 11f), and the same file is struck at that moment anyway.

**What can say how long.** In seconds of a three-minute piece:

| The string sounds until | under 0.3 | to 1.5 | to 6 | longer | never happens |
| --- | ---: | ---: | ---: | ---: | ---: |
| **either file is touched again** | 34% | 22% | 24% | 21% | 4% |
| both are, in one change | 6% | 6% | 18% | 70% | 28% |
| the connection is dropped | 1% | 2% | 7% | 91% | 55% |
| *first of a road:* either file touched | 51% | 24% | 17% | 8% | 1% |
| *the same, at 2.7 seconds a week* | 25% | 18% | 22% | 35% | 1% |

Only the first spreads. Two and a half days are a blink in three minutes and a second in *Weeks*, as they should be.

**Does it tell the future?** A plucked and a bowed note differ from their first moment. To choose between them by what comes later would tell something that has not happened yet. A bow that is *stopped* by the next touch tells nothing early: while it sounds nobody knows how long, and its end is itself the event. That is honest on a map that tells the past, and a listener takes it for what it is: *this still stands as it was made.* So: always bowed, never chosen.

**The two ends:**

| | For | Against |
| --- | --- | --- |
| **Two notes on one bow** (11c): a short one for the file that uses, then the held one for the file it uses, each from its own building | says both files, who came to whom, and where; no pitch that belongs to no file | |
| Slide (11d) | says the direction | the ends are 12 semitones apart in the middle, over 28 in a quarter of cases; a slide that long is a siren, and passes every note outside the scale. The bench bends an octave at most. |
| Both at once (11e) | simple | who uses whom is lost; one connection takes both of the places for held notes |
| An interval with a meaning | | there is none: connected files stand an octave, fifth or fourth apart in 48% of cases, any two files in 46% |

**Beside the rest.** A string for each change that opens a road, and for the road with the most connections if it opens several. Then there are never more than two or three at once, but in the first months of Prometheus (11), so two held sounds, strings and horns together, stays the limit; the older gives way. They rub no more than the notes do (0.018 against 0.017). In the trials they lie about 7 dB under the notes.

**What one hears in trial 11,** NVDA from late 2021 to early 2025: the add-in for Windows' accessibility interface and the core (0.8 and 1.1 s), a document that names a file of the speech engine (6.4 s, held for the whole five seconds), tests that begin to use the core (21.3 s), and at 24.4 s the day the remote control joins it. One road in twenty is opened by a document that only names a file; leave those out if a road should mean code.

**Two voices to begin from,** in the form of the bench. Paste one, or put both among `BEGINNINGS`. `length` and `release` of the bowed one are set anew for every note: `release` 0.12 where it is stopped, 0.9 where it fades.

Bowed:

```json
{"oscillators":[{"shape":"saw","coarse":0,"fine":-4,"loud":0.6,"phase":0,"width":0.5},{"shape":"saw","coarse":0,"fine":5,"loud":0.5,"phase":0.37,"width":0.5},{"shape":"noise","coarse":0,"fine":0,"loud":0.05,"phase":0,"width":0.5}],"attack":0.09,"hold":0.05,"decay":0.8,"sustain":0.8,"length":1.6,"release":0.3,"filter":{"kind":"low","cutoff":1300,"resonance":0.8,"track":0.6,"push":-1.3,"fall":0.3},"octave":0,"bend":0,"settle":0.08,"shake":11,"rate":5.4}
```

Plucked:

```json
{"oscillators":[{"shape":"saw","coarse":0,"fine":0,"loud":0.7,"phase":0,"width":0.5},{"shape":"triangle","coarse":0,"fine":0,"loud":0.5,"phase":0,"width":0.5},{"shape":"noise","coarse":0,"fine":0,"loud":0.06,"phase":0,"width":0.5}],"attack":0.002,"hold":0,"decay":0.55,"sustain":0,"length":0.1,"release":0.15,"filter":{"kind":"low","cutoff":700,"resonance":0.9,"track":0.7,"push":2.3,"fall":0.09},"octave":0,"bend":0,"settle":0.08,"shake":0,"rate":5}
```

They were built from numbers and a look at the spectrum. Your ear has not been near them.

**What it needs:** the first connections of each road, found in `sceneBuild.ts` from `days[i].uses` against what the file used before (a moved file is one of the same name that left and came in one step); a note that has a length of its own, where `played()` now writes one length for each voice and pitch.

Again: [`ties.py`](trial/ties.py), [`until.py`](trial/until.py), [`ends.py`](trial/ends.py), [`strings.mts`](trial/strings.mts), [`hidden.mts`](trial/hidden.mts), [`fold.py`](trial/fold.py).
