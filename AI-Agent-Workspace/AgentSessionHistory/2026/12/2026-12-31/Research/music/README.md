# What would make each codebase sound like itself

_December 31, 2026. Research with trials to hear; nothing in the product was changed. Base: the sound code at `1368de0d2`. I cannot hear. Everything here was measured and looked at as pictures; no sentence says that something sounds good. A source marked † was seen only as an abstract or in a search excerpt._

## One page, without theory

**What you have.** Every file has a note, every change strikes its files. You tuned that by ear on our own repository.

**Why it is oatmeal.** Everything *around* the notes is the same for every project: the same home note (41.7 Hz), the same seven notes, 117 beats a minute, a bar of sixteen, a phrase of nine seconds. Two projects put their loudness on the same places of the bar (alike by r = 0.94). A program tells the pieces apart easily (93% of 20-second stretches), which is just what [Kate Compton](https://galaxykate0.tumblr.com/post/139774965871/so-you-want-to-build-a-generator) means by ten thousand bowls: each one different, and "the user will likely just see a lot of oatmeal". Of seven things an ear goes by, two projects differ in 1.9 today.

**Three things that were hidden:**
1. **A change comes back with the same notes in the same order only half the time** (50%; 44% in our own repository, change by change). The run starts wherever that building last stopped. A fixed order gives 91%. You said "I absolutely recognize a change when I hear it again"; this is the cheapest thing to do for it.
2. **Only your nine days are as you tuned them.** They had their middle at 561 Hz and 10% of the notes over 2 kHz. Our own whole history has 24% up there, the middle project 25%, Online Boutique 96%.
3. **You had found a Japanese scale.** 93% of the files you tuned stand on five of your seven notes, 0 2 5 7 9. That is the [yo scale](https://en.wikipedia.org/wiki/Yo_scale)† of Japanese folk song, to the note.

**What I propose:** the same files always in the same order; each project its own bar, speed and home, from how people work on it; a history told at speeds named *Years, Months, Weeks*; swells only where work really built up. Your own repository keeps its tuning, because every rule is anchored there.

**What to listen for.** Open [`Listen.html`](../../../../../../../dist/December-31/music/Listen.html); all trials are beside it.

| Trial | Ask yourself |
| --- | --- |
| 1, four projects in a row, now and proposed | In which one do you notice that the project changes? |
| 2 to 5, ripgrep, T3 Code, NVDA, Prometheus, each now and proposed | Is it still the thing you tuned? ripgrep and Prometheus count in threes now, NVDA in fives. |
| 6, ripgrep with a change of key at 16 s | Do you hear that something moved? |
| 7, NVDA with a note from outside at 0.6, 4.7 and 13.5 s | A wrong note, or a wink? |
| 8, T3 Code, calm | Could this run for an hour? |
| 9, ten weeks, at three settings | Can you hear the weekends? |
| 10, ripgrep in six scales, eight seconds each | Which would you stay in? |
| 11, NVDA with strings where two systems first meet: none, plucked, bowed, sliding, both ends at once, and one more for each change | Which one tells you something, and which is only more? |
| 12, samtools: all, one kind "not there", the same kind muted | Is it the same music with something gone? |

**Asked later, answered in [a second file](hidden-range-strings.md):**

- **A hidden kind of file** is muted and nothing else moves. Left out before the notes are chosen, it makes the rest fill up: samtools without 73% of its notes came out half a decibel *louder*. One rule for eye and ear: each thing has a presence, light to the one and loudness to the other.
- **Poor speakers:** 40 to 4,200 Hz by itself, 200 on a laptop, 500 on a telephone. Fold single notes by octaves; at 200 Hz 18% move and 6% of the steps turn over.
- **Strings:** for the first connection between two buildings, some 22 in a history. Always bowed, held until one of its two files is struck again. Short and long come by themselves, and nothing is told before it happens.

## The vision

Your message set the measure: music is "instructions for emotion", and Live Documentation should have "as little of its own voice as possible". So each device was weighed twice: how well it tells things apart, and what it makes people feel. Eerola, Friberg and Bresin had [200 examples rated](https://pmc.ncbi.nlm.nih.gov/articles/PMC3726864) and give the share of the feeling that each cue explains.

| Device | What listeners take it to mean | Share of feeling | Tells apart | Has the data that meaning? | Use |
| --- | --- | ---: | --- | --- | --- |
| Major or minor | glad, sad | 0.29 | badly: [0.61, untrained young people 0.54, chance 0.50](https://labs.utdallas.edu/mpac/files/2021/03/1998-2.pdf) | no | **never** |
| Speed | energy; faster is gladder and [tenser](https://research.bond.edu.au/en/publications/a-comparison-of-acoustic-cues-in-music-and-speech-for-three-dimen/)† | 0.14 | from [3 to 6%](https://link.springer.com/content/pdf/10.3758%2FBF03207998.pdf)† | yes, how quickly work follows | within 12% |
| High or low | light, heavy; very low is threatening | 0.08 | two semitones, [70% right](https://sites.utm.utoronto.ca/sites/sites.utm.utoronto.ca.glenn_website/files/download/S%26T2003PsychSci.pdf) | yes, small and large | yes |
| Loudness | force | 0.04 | well | yes, how much was changed | as now |
| Short or long notes | crisp, smooth | 0.02 | fairly | yes, seldom touched rings long | buildings |
| Colour of the sound | bright, dark | 0.01 | best: [a song from 0.2 s](https://sites.utm.utoronto.ca/sites/sites.utm.utoronto.ca.glenn_website/files/download/SchellenbergPB%26R1999.pdf); [which instruments play](https://archives.ismir.net/ismir2022/paper/000056.pdf) matters most in most tests of genre | yes | **buildings, kinds** |
| Rhythm and grouping | not in that study | – | 0.83 | yes, how work comes in sittings | **projects** |
| The rise and fall of a figure | not in that study | – | 0.82 | yes, which files | **changes** |
| Rubbing notes | unpleasant to most, [not to all](https://news.mit.edu/2016/music-tastes-cultural-not-hardwired-brain-0713)† | – | – | no | as tuned |
| A key change | [tension grows with the distance](https://labs.utdallas.edu/mpac/files/2021/03/2014-2.pdf) | – | once | how much was moved | off |
| A note from outside | ["wrong or out of place"](https://atonal.ucdavis.edu/manuscripts/Janata_etal_2003.pdf) | – | at once | rare, not wrong | off |
| Coming to rest | an end | – | – | a pause in the calendar | as now |

Major and minor is the worst trade: most feeling, least telling. Colour, rhythm and figure are the best. Hence:

- **To a project** belong its bar, its speed, its home note.
- **To a building** belongs its body: how long it rings, how many overtones it has.
- **To a file** belongs its note, for ever; its kind decides the voice, as you tuned it.
- **To a change** belongs its figure: the same files, the same notes, the same order.
- **To the calendar** belongs the form: what is a beat, a bar and a breath.

It stays one family because all of it is one drum: the same tuning, the same voices, other sizes.

**Over an hour.** Liking grows with repetition when people [listen in passing, and rises and then falls when they attend](https://sites.utm.utoronto.ca/sites/sites.utm.utoronto.ca.glenn_website/files/download/Szpunar.pdf). What will weigh is the top end (above), and the same gesture: today every project and every length has about 320 phrases an hour, each swelling, slowing and resting. **Calm** halves that to 180 with longer phrases, less swell, a slower pulse and fewer notes.

## 1. How alike they are

47 features (notes, steps, contour, register, density, rhythm, loudness, voices, repetition), each in units of how much it varies within one piece. Three-minute versions.

| | Now | Proposed |
| --- | ---: | ---: |
| Two halves of one piece, apart | 0.86 | 0.81 |
| Halves of two projects, apart | 2.24 | 2.91 |
| Halves that find their own other half, of 34 | 32 | 33 |
| Two halves of one building; two buildings | 1.32; 2.79 | 1.24; 2.88 |
| Halves of a building that find their own | 77% | 83% |
| **Of seven things an ear goes by, two projects differ in** | **1.9** | **3.7** |
| Pairs of projects that differ in two or fewer | 74% | 23% |

The program was near its ceiling before, so the last two rows are the ones to judge by. The limits were set before the trials: speed by 8% (what people [keep in memory](https://web-archive.southampton.ac.uk/cogprints.org/644/1/tempo.htm)†), home by two semitones, beat in threes, fours or fives, accents r < 0.8, register by half an octave, density by half, voices by a quarter. The last four limits are my choice.

![Loudness by place in the bar for seventeen projects: today the same stripes for all, proposed with bars of different length in threes, fours and fives](bars.png)

## 2 and 3. What music has, and what our data has to answer it

Stretches of 100 changes, up to 14 to a project. The number is the share of all variance that belongs to the project; a half means it differs between projects as much as within one.

| Measured | Share | From … to | Means | Answers to |
| --- | ---: | --- | --- | --- |
| Changes in one sitting (pauses under 8 h) | 0.76 | Json.NET 2, ripgrep 9, dbatools 16 | how people work | grouping of the beat |
| How much used what is touched is | 0.67 | Online Boutique … NVDA | work at the rim or the core | nothing: it had been major and minor |
| Code that comes with a test | 0.67 | bedtools 1% … Json.NET 70% | | the balance of voices, already heard |
| Files shared with the change before | 0.66 | T3 Code 7% … tSQLt 67% | staying at one thing | repetition, already heard |
| Files that use one another in a change | 0.59 | 11% … 79% | | nearness of notes, already heard |
| Changes that cross buildings | 0.55 | Requests 13% … Json.NET 64% | | unison, already heard |
| Pause between two changes of a sitting | 0.53 | 1 min … 52 min | quick hands | speed |
| Weekend share | 0.44 | 3% … 46% | job or hobby | the week, [below](#how-time-should-pass) |
| Age of what is touched; new files; bursts | 0.35 | | | too uneven within a project |

- **1/f.** Composed rhythm has [a slope of 0.5 to 1](https://pmc.ncbi.nlm.nih.gov/articles/PMC3309746). Ours has 0.40 to 0.83 today. Nothing to cure.
- **Metre.** Of the features found all over the world, [two- or three-part beats stand at 99%, at most seven notes at 96%, repeated figures at 90%, short phrases at 81%](https://pmc.ncbi.nlm.nih.gov/articles/PMC4517223). We have all but the threes.
- **Evenly spread strokes** ([Toussaint](https://cgm.cs.mcgill.ca/~godfried/publications/banff.pdf)) put five over seven as `x.xx.xx`. Real weeks are five and a gap. The rule would write a rhythm that nobody worked, so it is not used.
- **Figure.** People remember [the ups and downs, hung on the ladder of a scale](https://labs.utdallas.edu/mpac/files/2021/03/1978-2.pdf). That is why the fixed order matters, and why another scale leaves a change recognisable.
- **Raga** shows that notes alone are not a style: ragas with one scale differ in [which note follows which](https://archives.ismir.net/ismir2007/paper/000431.pdf). Ours follow from which files change together.
- **Zipf.** [Steady use of a few notes makes a context](https://ar5iv.arxiv.org/html/cs/0406015). We have that: five or six notes hold 90% everywhere.

What each project gets:

| Project | Sitting → beat | Speed | Home | Key would change (* a turning point a person had picked) |
| --- | --- | ---: | ---: | --- |
| bedtools | 3 → 3 | 0.96 | +5 | 2011-06, 2013-09, 2019-03* |
| Brain Simulator | 2 → 4 | 0.89 | +4 | 2023-12*, 2024-05*, 2024-08*, 2025-09* |
| BugNET | 3 → 3 | 0.94 | +3 | 2012-09*, 2014-05* |
| Commons Lang | 6 → 3 | 1.01 | +5 | 2009-03, 2025-06 |
| dbatools | 16 → 4 | 0.97 | +2 | 2017-05*, 2018-01, 2018-10, 2023-01* |
| Grape | 3 → 3 | 0.96 | +6 | 2013-01, 2014-08*, 2024-04*, 2026-09 |
| Json.NET | 2 → 4 | 0.90 | +4 | 2009-10, 2013-01*, 2017-01* |
| libuv | 4 → 4 | 0.98 | +6 | 2011-08*, 2012-08, 2017-04 |
| NVDA | 5 → 5 | 0.91 | +4 | 2009-08, 2010-11 |
| Online Boutique | 6 → 3 | 1.13 | +8 | none |
| Prometheus | 6 → 3 | 0.92 | −1 | none |
| Requests | 4 → 4 | 1.01 | +9 | 2011-10*, 2012-06, 2014-04, 2017-05* |
| ripgrep | 9 → 3 | 1.11 | +9 | 2016-10*, 2018-08*, 2020-02*, 2023-11* |
| samtools | 4 → 4 | 0.94 | +3 | 2013-10* |
| T3 Code | thousands → 4 | 1.08 | −2 | Oct 4*, Nov 1*, Nov 22*, Dec 6*, Dec 27* |
| tSQLt | 6 → 3 | 1.00 | +7 | 2013-06*, 2020-09, 2021-09 |
| utPLSQL | 5 → 5 | 0.93 | +4 | 2017-01*, 2017-08, 2018-04*, 2019-06 |
| **ours** | 83 → 4 | 1.00 | 0 | none |

_Sitting:_ half of all changes were made in one of at most so many. _Home:_ two semitones lower for each doubling of files, from ours.

## 4. Accidentals

An event that is rare, local and true exists: **a file is woken**. A small change touches a file nobody had touched for a quarter of the project's life. That is 2.3% of changes in the middle project, from 0.1% (T3 Code) to 12% (BugNET). One a phrase gives 2 to 21 in three minutes; trial 7 has it as a short note a semitone off that leads into the file's own.

I advise against it. Listeners who were asked for nothing else pressed the button at such notes because they "sounded wrong". The data says *rare*. A tongue drum has no wrong notes to play, and that is much of why it suits. If a woken file should be told, let it ring twice as long.

## 5. Key changes

- **What calls for one:** a step that moved a fifth of everything there is, by [the measure of the landmarks](../landmarks/README.md), and not within 20 seconds of the last, since [an old key is remembered for 15 to 20 s](https://bpb-us-e1.wpmucdn.com/wp.nyu.edu/dist/f/11865/files/2020/08/Farbood_MP_2016_Memory_after_Modulation.pdf).
- **How often:** 48 in the seventeen, 0 to 5 each, in the table above. **29 of 48 (60%) fall at or beside a turning point a person had picked**; about 22% would by chance. "The work moved to other buildings" found 25% and was dropped.
- **How it gets there:** to the neighbouring key. One note is retuned by a semitone, home moves by a fifth, the kind of scale stays, so nothing turns glad or sad. It takes the way that retunes the fewest struck files: 14% (the other way 23%).
- **Does an ear follow it?** Probably little. Only about a quarter of the last chords of phrases stand on home, where one in five would by chance. This music has almost no home to leave, and that is part of its calm. **Leave it off.**

## 6. What tells projects and buildings apart

![Sixteen seconds of four projects, now and proposed; the proposed ones reach less high and keep four octaves](notes.png)

| | Our own whole history, now | 17 projects, now | Proposed |
| --- | ---: | ---: | ---: |
| Different notes in ten seconds | 22.4 | 15.5 (fewest 5.9) | 17.1 (11.3) |
| Notes over 2 kHz; most | 24% | 25%; 96% | 8%; 14% |
| Roughness | 0.036 | 0.025 | 0.037 |
| The beat comes again | 0.12 | 0.29 | 0.30 |
| The same files, the same figure | 44% (every change) | 50% | 91% |
| Pairs of buildings that differ in register or body | – | 54% | 84% |
| Which building, from four pitches (chance 17%) | – | 56% | 56% |

- **From the sound alone** (6 s, chance 6%): a program names the project by its beat 40% of the time (13% now), by its notes 88% (73%), by the colour of the sound 53% (75%). The colour told more before only because each project sat at another height by accident.
- **Register cannot carry the buildings.** Narrow bands told them apart (71%) and killed the tune: 9 different notes in ten seconds, one building on a single pitch. Only the picture showed it; none of my first measures did. Buildings now differ by body alone, so pitch tells them no better than today.
- **The same change across a key change** keeps its figure and most of its notes.

**Neighbours that sound together.** Within one beat 5 buildings sound in the middle project, 11 in Prometheus, 10 in T3 Code. I found no source I could read for how many an ear follows.

- **At one instant it is already true.** Of what is struck at the same moment in two buildings 91% is one and the same change, 5% has only a road between them, 4% nothing. An ear takes sounds [20 to 40 ms apart](https://webpages.mcgill.ca/staff/Group2/abregm1/web/pdf/2005_Turgeon_Bregman_Roberts.pdf)† as two. So: **struck together means one change, apart means a coincidence.** My first device passed a change on from building to building and broke exactly that.
- **Filling gaps** belongs after the first note. Buildings begin together, and their later notes take turns, as the two halves of a [kotekan](https://en.wikipedia.org/wiki/Kotekan)† do. The busiest keeps the pulse. Order within a stroke is ours to choose; order between changes is not touched. Built: 2.4 notes at an instant instead of 2.7, a small gain. Indoors one hears one's own half, which is a whole figure.
- **No call and answer along roads.** After a change in a system that is called, a caller changes within three days 1.46 times as often as chance; two systems without a road 1.35 times. A dialogue would be invented.
- **Where:** `form.ts`, where strokes are placed; `estate.ts` for every change by itself. The tuning already draws files that change together to notes that agree, across buildings too.

## How time should pass

**Now.** A change waits by the logarithm of the pause before it, and phrases give busy times more room. Against an even calendar the marker runs up to 4.9 times as fast as its mean and down to a thirtieth (middle of seventeen), and is off by 30% of the whole at worst (T3 Code 52%, ours 58%). Who looks and listens at once sees a marker that crawls while much is heard and jumps over years: two clocks.

**A history has octaves,** as in Perlin noise. Unevenness of work against the same days shuffled, middle of seventeen:

| Octave, days | 1 | 2 | 4 | 8 | 16 | 32 | 64 | 128 | 256 | 512 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| | 0.7 | 0.9 | 0.9 | 1.2 | 1.5 | 2.2 | 2.8 | 4.6 | 7.7 | 11.5 |

The great rises and falls are quarters and years long. Up to two weeks there is little more than chance.

**What each length lets one hear,** in seconds. A beat lasts about 0.3 to 1.5 s, a bar 2 to 8, a phrase 8 to 30.

| Length | History | Day | Week | Month | Quarter | Year |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 3 min | 1 year | 0.5 beat | 3.4 **bar** | 15 phrase | 45 | 180 |
| | 5 years | 0.1 | 0.7 beat | 3 bar | 9 phrase | 36 |
| | 20 years | 0.02 | 0.2 | 0.7 beat | 2.2 bar | 9 phrase |
| 10 min | 1 year | 1.6 beat | 11 phrase | 50 | 150 | 600 |
| | 5 years | 0.3 beat | 2.3 **bar** | 10 phrase | 30 | 120 |
| | 20 years | 0.1 | 0.6 beat | 2.5 bar | 7.5 | 30 phrase |
| 40 min | 1 year | 6.6 bar | 46 | 200 | 600 | 2,400 |
| | 5 years | 1.3 beat | 9 phrase | 40 | 120 | 480 |
| | 20 years | 0.3 beat | 2.3 **bar** | 10 phrase | 30 | 120 |
| Every change | (6 to 179 min) | | 2 to 14, T3 Code 230 | | | |

So yes, there is a speed at which the working week is heard: **2 to 4 seconds a week**. A year then takes about two and a half minutes, a quarter 35 seconds, twenty years three quarters of an hour. Hence speeds that are named by what one hears, with the length shown beside them:

| Speed | Beat | Bar | Phrase | One year | Good for |
| --- | --- | --- | --- | ---: | --- |
| **Years** | month | quarter | year | 10 s | twenty years in 3½ min |
| **Months** | week | month | quarter | 31 s | five years in 2½ min |
| **Weeks** | day | week | month | 140 s | one year, or a stretch chosen on the bar of time |
| **Every change** | | | | as long as it takes | listening closely |

The one that comes nearest to three minutes is chosen at first. Javanese music has the same idea: as the cycle slows, other layers fill it.

**Is there a week to be heard?** Changes a day in the author's own zone, return after seven days against shuffled days:

| | Return | Weekend | |
| --- | ---: | ---: | --- |
| NVDA | 0.38 | 7% | 36% fall on Fridays, when translations come in from a server |
| Online Boutique, Prometheus, tSQLt, samtools | 0.17 to 0.20 | 5, 11, 19, 3% | weekday work |
| bedtools, Brain Simulator, libuv, dbatools | ≤ 0.04 | 15 to 21% | mostly weekdays, too thin or uneven to be heard |
| BugNET, Json.NET, ripgrep, utPLSQL | ≤ 0.02 | 46, 44, 35, 32% | weekend work (an even share is 29%) |
| Commons Lang, Grape, Requests, T3 Code | none | 26 to 28% | every day alike |

**Between changes and calendar: one number,** how long a day lasts on which nothing was done, against a day of work. At 0 it is told as now. At 1 every day is a beat, every week a bar, a free weekend a rest of two beats, and empty weeks shrink to a breath. I told ten weeks from each project, up to eight times, and set each against the same days in another order:

| An empty day lasts | Real week beats the shuffled one, weekday projects | Weekday or weekend project told rightly |
| --- | ---: | ---: |
| ¼ | 53% | 56% |
| ½ | 59% | 66% |
| ¾ | 76% | 71% |
| 1 | 81% | 71% |

![Loudness over ten weeks of samtools and utPLSQL at three settings, a line at every Monday](weeks.png)

- **It takes about three quarters.** Below that the week is there for the eye only.
- **What it costs:** in my trial the swells and rests of the phrases are gone; months would have to become the phrases.
- **A holiday** is a nearly empty bar: the last week of December has 0.1 of its share in samtools, 0.5 in Online Boutique, 3.0 in T3 Code. **A release** is a strong beat with no run-up: 6.5 times the usual work that day, 1.15 times the week before, nothing after. **A team across time zones** fills the whole day (the busiest eight hours hold 44% in NVDA, 78% in samtools). **A project that lives at night** strikes late in each beat.
- **A gap in our data:** `touched.ts` reads the time without its zone (`%cI` is kept as milliseconds), so nights and weekends fall wrong for much of the world.

**Rises toward the great changes.** I looked at the five largest steps of each project, 72 in all.

| Work a day, against the year around it | 2 to 4 weeks before | 1 to 2 before | Last week | The day | Week after | 2nd | 3rd and 4th |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| | 0.93 | 0.66 | 1.0 | 6.1 | 1.8 | 1.3 | 1.1 |

**Great changes are not built up to.** Work had grown before 38% of them, and by the same test before 32% of ordinary working days. What is real is what follows. A great change has the shape of a struck bell, not of a swell.

Today the music says otherwise. `form.ts` makes every phrase grow toward its largest change and holds its breath before a large one, whatever was there: of the phrases that get louder, the work had grown in 56%; the two hardly go together (r = 0.13). So:

- **Swell and breath in the measure of the real growth:** the last two weeks against the ten before; none where there was none. That still leaves 38% with a true arc.
- **Let it ring out:** the two or three weeks after a great change keep some of its loudness and its notes, as they kept its work.
- **Arcs within arcs** hold for the year and the quarter. A release is no arc, a week is a pulse. One long arc over a phrase, none on every bar.

## Packages as long low notes

**A held tone under each building: no.**

- It is the sound of nothing changing. "[O]nly that which brings about change onscreen" should sound, and twice you were troubled by a sound that did not stop: the air that "keeps playing even when I arrive", and a wind "too continuous".
- **Mud.** Two horns a whole tone apart at 200 Hz count as 1:

| Held at once | 2 | 3 | 4 | 6 | 12 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Any of the five notes, 42 to 160 Hz | 1.2 | 3.4 | 6.9 | 18 | 72 |
| Only home and its fifth | 0.6 | 1.7 | 3.4 | 8.4 | 35 |

- Walls let through what lies under 240 Hz, so out on the board all twelve would be heard, and little else.
- **It would make one note home** and give every other its colour ([in raga the drone is that home](https://www.swarganga.org/articles/icmconcepts/icm43)†). Mood would come back by accident. It would also make key changes plain, which is one more reason to have neither.
- [A steady low tone annoys more than its loudness explains](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8297235/)†.

**A long note on the day it changes: yes, and there is room for it.** In three minutes the packages change every 4 s in T3 Code, 7 in ripgrep, 14 in NVDA, 59 in Requests. A blown note that swells over half a second, holds until the next one comes, eight seconds at most, and is gone, is legato and still tells an event. Leave out "only another version": Commons Lang would blow every 1.4 s. At most two at once, the nearest buildings; the third waits or is short. While other notes sound it goes down by some 6 to 9 dB, side-chained. The longest written note is 5.5 s today (`writtenOut` in `mixer.ts`), but what rings along (`Ring`) is made as it plays and may last longer; it needs more overtones, and `seek` looks back only 12 s.

## Why Japan, and who else

**It is mostly the wood.** I took what sounds at once in the seventeen pieces and counted how much rubs (as tuned, with a ring of 0.9 s, is 1):

| | Rings 1.7 s | 0.9 s | 0.24 s | Tuned wooden bar, 0.24 s |
| --- | ---: | ---: | ---: | ---: |
| The seven notes as tuned | 1.60 | 1.00 | 0.40 | 0.12 |
| 0 2 5 7 9 (yo) | 1.45 | 0.88 | 0.39 | 0.09 |
| Akebono | 1.48 | 0.95 | 0.34 | 0.09 |
| Hirajoshi; in | 2.07; 2.37 | 1.42; 1.48 | 0.60 | 0.20 |
| Slendro | 1.82 | 1.17 | 0.47 | 0.08 |
| Pelog | 2.07 | 1.28 | 0.53 | 0.11 |
| One measured mbira | 2.19 | 1.35 | 0.52 | 0.13 |

1. **Short notes** save more than any scale: 60% against 12%. Ten or more notes a second can only stay clear if each is soon gone.
2. **Few overtones, far apart.** A bar cut to sound at 1, 4 and 10 leaves little to rub.
3. **Five notes without a semitone.** Not one pair clashes, so no order of changes can be wrong. Sellers of [tongue drums](https://www.sweetwater.com/c1372--Tongue_Drums)† promise the same. The famous *dark* Japanese scales do have semitones and rub more; what suits is the plain one. Such music [stirs people less and pleases them more](https://frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2024.1414014/full) than major and minor (65 Chinese students).
4. **Sounds nobody plays.** [Suikinkutsu](https://en.wikipedia.org/wiki/Suikinkutsu)†, wind bells: chance in time, a tuning somebody chose. That is exactly our recipe. For *ma*, the silence between, I found no research, only sellers.

It is not peculiar to Japan: the same five notes stand on the black keys and in folk song from Scotland to China. And familiarity is real: you know these sounds.

**Who else has met our problem:**

| Music | What it would give | What people from there hear that we do not mean |
| --- | --- | --- |
| Xylophones of Uganda (amadinda) | [Melodies that nobody plays](https://journal.ru.ac.za/index.php/africanmusic/article/view/1437/708)†: wide leaps in interlocked parts split into lines that only the ear puts together. The best description of what happens here, and a reason to keep our wide leaps | court and song texts |
| Bali (kotekan) | two halves of one line; one beating pair of bars ([ombak](https://en.wikipedia.org/wiki/Ombak)†), where rubbing is wanted | temple and offering |
| Java | cycles whose layers fill in as they slow: our speeds | the same |
| Mbira, Zimbabwe | seven nearly even steps, interlocked | [calling the ancestors](https://en.wikipedia.org/wiki/Bira_ceremony)†: never borrow the name |
| Aka singing, Central Africa | [a pattern repeated with variations, the pattern itself never sung whole](https://www.cambridge.org/core/books/african-polyphony-and-polyrhythm/831AF8A34F15E39DC8E8F42104B46EB3)†: a busy file is such a pattern | |
| [English change ringing](https://en.wikipedia.org/wiki/Change_ringing)† | order as the whole art: every bell once a row. Our fixed order in a change | weddings, mourning |
| Raga, maqam | identity in how one moves, not in which notes | hour, season, mood |
| Minimal music | small change over a steady pulse for an hour | |
| Steel pan, balafon | short bright strikes, clear in a crowd | carnival; the griot |

**Naming.** A control is named by what it does: *Wooden bar*, *Reed pipe*, *Bowl*, *Low horn*. The people's own word belongs in the tip, as thanks: "as in Japanese folk song (yo)".

## A choice of scales for anyone

I had the product's tuning find the notes for eight projects in twenty scales and compared the steps one then hears. Two projects in one scale stand 0.06 apart. Major, minor five, rast, bayati, hijaz and marwa land within 0.13 of what we have: **the pull toward agreement gives the notes that make them special only 2 to 6% of the strokes.** Under their names they would be a false promise.

Six are far enough apart (0.13 to 0.71) and enough:

| Drawn as a ring with dots | Called | Steps | Apart from ours | Rubs | In the tip |
| --- | --- | --- | ---: | ---: | --- |
| 1 | As tuned | 0 2 3 5 7 9 10 | – | 1.00 | |
| 2 | Open five | 0 2 5 7 9 | 0.13 | 0.91 | Japanese folk song (yo) |
| 3 | Near five | 0 1 5 7 8 | 0.19 | 0.83 | koto and shamisen (in) |
| 4 | Even five | 0 2.4 4.8 7.2 9.6 | 0.48 | 1.19 | close to slendro, Java |
| 5 | Far and near | 0 1.2 2.6 6.8 7.9 | 0.42 | 1.28 | close to pelog, Java |
| 6 | Even seven | seven equal steps | 0.39 | 1.45 | close to many mbiras |

- **On screen:** six small rings in a row in the sound panel, each an octave with a dot for every note. Resting on one strikes its notes once round; pressing it keeps it. No word is needed. It is the listener's own setting, apart from language, and does not travel with a map.
- 3 carries the most mood of its own; 5 and 6 want wood.
- **A fault to mend first:** `tune()` drops steps that are not whole tenths of a semitone, since it looks for a place on one side only. Of slendro's five notes two came into use. The mend is one line ([`tune-steps.diff`](trial/tune-steps.diff)).

## Choices for anyone, and what stays on the desk

| Choice | Why it is needed |
| --- | --- |
| **Speed:** Years, Months, Weeks, Every change | It changes what is told. In Weeks an empty day lasts a whole one, in Years nothing; the number itself is on the desk. |
| **Scale:** six rings | taste, and nothing else |
| **Calm … Full:** one slider | three minutes with full attention, or an hour beside work |
| **Which kinds sound:** a press on the kind in the key that is there | code, tests, documents, pictures, unread files, packages |

Bodies, bars, home, order and arcs are no choices. They are either right or they go.

## What to build, in order

| | What, where | Size | Gives | Risks | On the desk |
| --- | --- | --- | --- | --- | --- |
| 1 | **Same files, same order.** `form.ts`, `cadence.ts`: what more files use first. (Begin there and then go the shortest way: the same 89%, and 94% where the files are nearly the same; but 87% of runs go one way and 3.0 shapes are in use, against 51% and 3.6) | 10 lines | figures that return: 50 → 91% | runs lose their smooth way | Order: nearest, fixed |
| 2 | **True arcs.** `form.ts`: swell and breath by the real growth, ring out after | 20 | no invented drama | less drama | Swell: 0 is none |
| 3 | **Its own bar, speed, home.** New `character.ts`; 16 and 4 in `form.ts` become the project's; kept with `tuned`, so tomorrow's commit moves nothing | 90 + 25 | 1.9 → 3.7 of seven | threes may not suit you | one switch each |
| 4 | **Heights spread by what is struck.** `piece.ts`, for boards of several buildings; pulls 1.5 instead of 3, tried only with the open five | 10 | over 2 kHz 25 → 8%; more notes | every note of the examples changes; ours do not | Spread |
| 5 | **Speeds and the empty day.** `tuner.ts`, `form.ts`, zone in `touched.ts`, bar of time in `scene.ts` | 150 | looking and listening agree; the week | phrases must be rebuilt on months | Empty day: 0 to 1 |
| 6 | **A body for each building.** `mixer.ts`: ring and overtones as a factor on the voice you build | 15 | 65% of pairs differ | twelve bodies may be a zoo | Body: 0 to 1 |
| 7 | **Six scales,** the mend in `tune.ts` | 40 | places to be | | the rings |
| 8 | **Long low note for packages** | 30 | your horns | mud if more than two | length, how far it gives way |
| 9 | Calm; taking turns after the first note | 15 | | | |
| – | Key changes, notes from outside | built | | | off |

**Tried and dropped:** major and minor by project (a lie about mood); narrow registers (dull); passing a change on (untrue); key by where the work goes (chance); evenly spread strokes; leaving out only the third (home is too weak for it to matter); 1/f (there already); maqam and raga by name.

**What I do not know:** whether any of it pleases; whether people hear threes in strokes this dense; how the bodies sit with the voices you are building now, since mine were made on the old ones; whether five notes everywhere, as in the proposed trials, lose something your seven had. The trials take 1, 3, 4, 6, five notes and the turns together, so one cannot hear which does what. Item 2 was not built.

## Again

[`trial/`](trial/) holds what was built: `character.ts`, all changes to the sound code as `changes.diff` (against `1368de0d2`), and `week.mts`, which tells by the week. The measuring scripts are in the same folder; they read the scenes out of `live-documentation-examples/site/`.

## What was built from it

_Written by the root the same evening. Everything else above is a proposal._

- **The same files, the same figure,** in another form than item 1. A building begins each change on its most used file, and then takes the shortest way as before. Measured with the same question on the same seventeen scenes ([`order/`](order/)):

| A change begins | The same files, the same figure | Runs that go one way | Shapes in use |
| --- | ---: | ---: | ---: |
| where the building last stopped (until today) | 50% | 75% | 3.8 |
| on its lowest note | 89% | 100% | 1.1 |
| **on its most used file** (as it is) | **89%** | **85%** | 3.1 |
| and goes in a fixed order throughout | 89% | 53% | 3.7 |

- **Hidden kinds are mute,** as [the second report](hidden-range-strings.md) advises, and files for which there is no time are told by a note of their own kind.
- **A range for whoever listens,** folded note by note, with the ends it proposes; and three bands of equalizer for the whole and for each voice.
- **`tune()` keeps every step of a scale,** with a test. The bowed and the plucked string are beginnings on the bench.
- **Not mended:** the author's time zone in `touched.ts`. Nothing on the page says a weekday or an hour yet.
