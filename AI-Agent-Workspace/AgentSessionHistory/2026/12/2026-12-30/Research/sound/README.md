# Change one can hear, and a room of water

_December 30, 2026, late. A trial on a branch of its own, `trial/sound-and-water`, as the owner suggested; not in the product, and off until somebody presses **Sound**. The owner's words are in [the day's conversation](../../2026-12-30.1.md)._

**To open:** `dist/December-30-Sound/`: `Nine-days.html` (74 changes, 4 and a half minutes), `December.html` (605 changes, 27 minutes), `Another-codebase.html` (webpack-dev-server, its last 90 changes, 4 minutes), `Fifteen-months.html` (the history, day by day, 5 minutes) and `Payments.html` (the air). Films with sound: `Nine-days.webm`, `Riding-with-air.webm`. **Desk**, beside the slider, turns everything that was chosen.

**I cannot hear it.** What is said here was measured, and looked at as a picture. Whether it is beautiful, or can be remembered, only an ear can tell.

## What may sound

The owner's rules, given while this was made:

1. **Only what the software itself changes on the screen.** Turning and zooming by hand are silent. The wrapping of a skin might be an exception, and is not tried.
2. **Never in the way, and only where it is truly useful.**
3. **First, change as melody.** "Remembrance by sound and remembrance of melodies is the low-hanging fruit."
4. **Perhaps, the air one is carried through,** dull once one is inside.
5. **A melody must be emergent.** "Competing things which we want to maximize? Oh yes. The pattern continues."

The fifth came when I had just written a melody down: a five-tone scale of my choosing, a chord for each folder, a beat of 140. All of it is gone.

## Nobody wrote the scale

`tune.ts` gives each file a pitch the way the room gives it a place. Five things pull, and what gives up least is what one hears:

| A file wants | Measured by |
| --- | --- |
| to be as high as it stands in the room, or by another measure (see the desk) | what is used lies below what uses it |
| to sound well with what it uses | how often the two use one another |
| to sound well with what changes together with it | the commits |
| to be near those, so that a change is a figure and no scatter | the commits |
| not to be the same note as they are, or an octave off | |

**What sounds well** is no rule of music here. It is how rough two tones are together, as listeners judged it in a laboratory (Plomp and Levelt, 1965, in the formula Sethares gave it), for the overtones that our notes really have.

**A scale came out.** Where the notes of a piece stand within the octave, in semitones above the fullest place:

| Piece | The seven fullest places | Hold |
| --- | --- | ---: |
| Our last nine days, 74 changes | 0 · 1.7 · 2.9 or 3.8 · 4.9 · 7.0 · 8.9 · 9.9 | 89% of all notes |
| Our December, 605 changes | 0 · 1.8 · 3.7 · 5.1 · 6.9 · 8.9 · 10.1 | 90% |
| `webpack-dev-server`, 90 changes | 0 · 1.9 · 3.1 · 5.0 · 6.9 · 8.9 · 10.0 | 92% |
| Our nine days, with the ear's pull taken away | no such places | 44% |

These are the seven notes of the ordinary scales, the white keys of a piano, found and not given. The last row says that it is the ear that makes a scale of it, and not the way I count.

**What dictates it,** then, is three things: the overtones of the notes we play, how rough people hear two tones, and that very many files have to sound well with very many others. It is not the code. Another codebase settles on the same seven notes. **Which of the seven is home is partly chance:** the nine days came out the same way in five runs of five, but December came out once as major, once as minor and once in between. I had told the owner "December in major" after a single run; that was too much said.

So the scale carries nothing one would lose by choosing it. What is measured is *which step each file takes*, and that is for the pulls to say in any scale.

| The nine days | Rough together | Apart, octaves | The same note | Off its height, octaves |
| --- | ---: | ---: | ---: | ---: |
| By the pulls | 0.28 | 0.82 | 5% | 0.31 |
| A five-tone scale, each file at its nearest step | 0.35 | 0.74 | 11% | 0.09 |
| By height alone | 0.41 | 0.75 | 5% | 0 |
| By chance | 0.15 | 1.74 | 2% | 1.86 |

Chance is the smoothest, since notes far apart cannot rub; but then height says nothing, and a change is no figure any more. The pulls are smoother than the five-tone scale and tell files apart better, and pay for it with a third of an octave.

**The range** is five octaves and a half, from 65 to 2,760 vibrations a second. I had first drawn it in for the sake of small speakers. The owner: "Don't limit yourself too harshly on frequency range until you are confident in the inadequacy". They were right: every note has six overtones, so a low one keeps its pitch on a small speaker, and the wider the range the fewer files share a note.

## The desk

![The desk beside the room: buttons to shuffle, undo, keep and copy; what makes a note low; what makes it loud; twelve keys filled as high as the piece stands on them; fourteen scales by name; range; voices](the-desk.jpg)

"[S]ooooo many things need to be able to be permuted by the user to find that rich subtle classy genuinely measurement-enhancing goldilocks setting or suite of settings" (the owner). Everything that is chosen and not measured can be turned while the piece plays, and it goes on from where it was; a turn takes a third to half a second, and two seconds where the scale has to be found anew.

- **What makes a note low:** standing low in the room, a large file, a large change (by lines), or being used by many. "[B]ig changes (or changes to big files?) produce lower-frequency tones" was the owner's thought. By the size of a change a file no longer has a note of its own, so one hears how much, and no longer which.
- **What makes it loud:** being used by many, a large change, or all alike.
- **The scale:** found, thirteen by name, or key by key. The keys are filled as high as the piece stands on them. Akebono and five-note major are what steel tongue drums are often tuned to.
- **Range, voices, pulls, time and space.** Six voices, one for each kind of file.
- **Shuffle** draws all of it anew. **Undo** goes back, sixty turns if need be. **Keep** holds a setting in this browser, so that several can be compared. **Copy** gives it as text, which can be sent.

## Nor the tune, the beat or the chords

![Forty seconds of the nine days. Each dot is a file, blue code, green tests, purple documents; the higher the dot the higher the note. Dots stand on a few level lines, and each change is a valley or a slope of its own. Pale lines are files that nobody touched and that ring along](what-sounds.jpg)

- **The order within a change** goes from file to file as they use one another, by the shortest way for the ear, and what is used tends to come before what uses it.
- **The time between two notes** is longer where the next has nothing to do with the last. So a commit that did two things sounds like two things.
- **Between two changes** there is the pause there was, by its logarithm: ten minutes hardly, a night clearly.
- **The pulse** forms by itself. Each note is drawn to it, and it gives way to the notes.
- **The harmony** is what rings along: files that nobody touched, tied to those that are struck, as strings do that are tuned alike. A file that much depends on makes a chord, and a file on its own does not.
- **A large change is heard coming:** its own notes swell before it, those first that most of the others are tied to.
- **A voice for each kind:** code is plucked, tests are glassier, documents are breathed. One that is new has its octave over it; one that leaves comes from nothing and is gone.
- **Each file lights up as it is struck,** in the gold of change, and fades as it fades. One that rings along glows.

**A steel tongue drum** was the owner's example: "Simple as chimes … tuned wisely to produce emergent melodies that are sure to please", which "does not have to contend with needing to be hit potentially _thousands_ of times in a single timestep". Both hold here. The nine days settled on 58 tongues for 467 files that were touched. And a tongue is struck once at a time, so from eleven files on, those that share one are a single stronger stroke, and a commit of a thousand files is over in under five seconds.

## Air, and water

- **The air** is heard only where one is carried: on a ride along a wire, on a step of a story, on a press that takes one somewhere. It is as strong as one is fast. On a ride from `portal` to `gateway`, measured: silence at rest; about 850 Hz at its middle and some 35 decibels under full scale outside; and from the moment one is through the wall about 250 Hz.
- **Light loses its red** on its way through the room, as in water, the more the farther.
- **Specks** hang in it. They show while one moves among them, and hardly at rest, so that nobody takes one for a file.
- **Bubbles are no ornament.** I had written this evening that bubbles "would say nothing, so there are none". Here one leaves the stem of a package and rises to a file that uses it, and more of them leave what is used more. They rise while somebody is there and for fourteen seconds after; then the page rests.

![Our own room by day, as it is on the main line in grey, and filled with water in a deep blue-green](room-of-water.jpg)

## What came before

Three works do something near this, by what their summaries say; none of the papers could be opened from here, so what they learned is not known to us: [Git Sonifier](https://cs.unibg.it/esecfse_proceedings/fse15/p886-north.pdf) (conflicts in a team's history, 2015), [a paper from Lugano](https://www.inf.usi.ch/faculty/lanza/PUBS/P/Arme2025a.pdf) that gives files triads, and [Listen to Wikipedia](https://en.wikipedia.org/wiki/Listen_to_Wikipedia), where each edit is a note of a five-tone scale, the larger the deeper. In the last the notes are given beforehand. Of the owner's two pieces, "A Walk" is listed at [140 beats a minute](https://songbpm.com/@tycho/a-walk); of "Cellular" nothing was found.

## What it does not do, and what is chosen

- **Chosen and not measured:** all that stands on the desk. What it begins with is my choice, made without ears.
- **The tuning is one for a whole piece.** A later day may tune a file otherwise. A file that should be known by its note for years would have to keep it, as it keeps its place in the history.
- **The fifteen months** are heard by the day, and most of those days touched files from the bottom of the room to the top. They are runs more than tunes.
- **Nobody has yet been asked** whether they know a change again by its sound. That is the claim it stands on, and it can be tried: play three changes, and ask which of them one saw.

```bash
node commits.mjs <repository> scene.json commits.json 2026-12-20
npx tsx tuned.mts scene.json commits.json
```
