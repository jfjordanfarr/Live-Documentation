# Change one can hear, and a room of water

_December 30, 2026, late. A trial, made on a branch of its own as the owner suggested, and merged into the day once they had heard it; not in the product, and off until somebody presses **Sound**. The owner's words are in [the day's conversation](../../2026-12-30.1.md)._

**The owner's verdict,** after more than an hour at the desk: "Water looks good. I absolutely recognize a change when I hear it again. It's astounding." Their settings are what it begins with now.

**To open:** `dist/December-30-Sound/`: `Nine-days.html` (74 changes, 3 minutes), `December.html` (605 changes, 17 minutes), `Another-codebase.html` (webpack-dev-server, its last 90 changes, 3 minutes), `Fifteen-months.html` (the history, day by day, 3 minutes) and `Payments.html` (the air). Films with sound: `Nine-days.webm`, `Arrow-to-arrow.webm`. **Desk**, beside **Sound**, turns everything that was chosen.

**I cannot hear it.** What is said here was measured, and looked at as a picture. Whether it is beautiful only an ear can tell.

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

## A file keeps its note

The owner knows a change again by its sound. Then it has to sound the same tomorrow, and it did not. Notes were found for each piece alone, and **of the files in both the nine days and December only 28% had the same note in both.** One could know a change again within a piece, and not from one piece to the next.

**An instrument is tuned to what is played on it, by the person who tunes it, and then it keeps its tuning.** So it is here. The files of the piece at the desk, and those they are tied to, settle first and all at once, just as they were heard. All others find their notes round them, in the order in which they came, and from then on every file keeps its note, until somebody tunes anew. Nothing is stored for it but from when to when that piece went. The nine days are, to the last of their 953 files, as the owner tuned them, and December and every other stretch of our history has the same notes. Since the sizes of files go on changing, what they tuned is also kept [note by note](as-tuned.json).

**The first way was the lesser one, and an ear heard it.** Each file had found its note on the day it came, and only among those that were there. The owner, side by side: "A little high/sharp at first, but filled out nicely quickly. My tuned one was a little better." I had written that it "costs the ear nothing that can be measured". I had measured only how rough it is. What was lost was something else: files that change together had often come to share a note, so that a change repeats and settles; the opening had 2,244 vibrations four times over, and 667 three times. On the day it comes no file knows yet with what it will change later. So nearly each had a note of its own, and the piece began with a run down from 3,563.

| Notes found | Rough together | The same note as one it changes with | Same in another stretch of time |
| --- | ---: | ---: | ---: |
| for the piece alone, as first | 0.037 | 8% | 40% |
| in the order they came | 0.039 | 6% | 100% |
| round the piece that was tuned | as tuned | as tuned | **100%** |

The last line was tried by tuning at the first half of a piece and letting the rest come, in all three pieces (`kept.mts`). Six other ways were measured for the nine days, such as counting late changes for more than early ones; none came as near to what the owner had tuned, and to keep that itself is simpler than all of them. Two things were learned on the way. Files that are not committed yet have to come last: when they came first, one new file moved the notes of nearly all others. And the piece has to be noted to the moment and not to the day, or the next commit that evening moves them.

**Still to do in the product:** a file's size is measured against the others', so when the largest files grow, all heights shift a little: in most weeks of this autumn fewer than 1 file in 20 by half an octave, but in one of them 1 in 3. The product has to find the notes with the sizes, and the ties, that the files had when it was tuned or when they came, which a scan that holds the history knows; the trial has only today's.

## The owner's settings

| | |
| --- | --- |
| Low note | A large file, as large as its ball is drawn |
| Loud | A large change |
| Scale | Dorian: C D E♭ F G A B♭ |
| Range | Seven octaves from 42 vibrations a second, the most the desk allowed |
| Voices | Code and tests nearly pure tones, code the louder; documents and the rest plucked |
| Pulls | Sounding well with what it uses and with what changes with it, both as strong as the desk allowed; close by |
| Time | Half as fast again, half drawn into step, **nothing rings along** |

So their two thoughts, big files low and big changes low, became two measures that are heard apart: *which* file by the note, and *how much* by the loudness. With nothing ringing along, the harmony of untouched files and the swell before a large change are gone, and those files no longer glow in the gold of change, which was not quite true of them. Three knobs had been turned to their very end, so the ends were mine and not theirs: the pulls now go to 8 instead of 3 and the range to eight octaves. At 6 the piece was smoother still (0.02 instead of 0.04) and had fewer notes, 21 instead of 35.

## The desk

![The desk beside the room: buttons to shuffle, undo, keep and copy; what makes a note low; what makes it loud; twelve keys filled as high as the piece stands on them; fourteen scales by name; range; voices](the-desk.jpg)

"[S]ooooo many things need to be able to be permuted by the user to find that rich subtle classy genuinely measurement-enhancing goldilocks setting or suite of settings" (the owner). Everything that is chosen and not measured can be turned while the piece plays, and it goes on from where it was; a turn takes a third to half a second, and two seconds where the scale has to be found anew.

- **What makes a note low:** standing low in the room, a large file, a large change (by lines), or being used by many. "[B]ig changes (or changes to big files?) produce lower-frequency tones" was the owner's thought. By the size of a change a file no longer has a note of its own, so one hears how much, and no longer which.
- **What makes it loud:** being used by many, a large change, or all alike.
- **The scale:** found, thirteen by name, or key by key. The keys are filled as high as the piece stands on them. Akebono and five-note major are what steel tongue drums are often tuned to.
- **Range, voices, pulls, time and space.** Six voices, one for each kind of file.
- **The air,** also on a page where no change can be played.
- **Shuffle** draws all of it anew. **Undo** goes back, sixty turns if need be. **Keep** holds a setting in this browser, so that several can be compared. **Copy** gives it as text, which can be sent, and **Paste** takes it.

## Nor the tune, the beat or the chords

![Forty-five seconds of the nine days in the owner's settings. Each dot is a file, blue code, green tests, purple documents; the higher the dot the higher the note. Dots stand on level lines, the steps of the scale; a large change is a slope or a valley through all of them, a small one a figure of a few notes](what-sounds.jpg)

What follows is how it is made. Voices, harmony and swell are as it first began; the owner's settings above have changed them.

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

- **The air** is heard only where one is carried: on a ride along a wire, on a step of a story, on a press that takes one somewhere. It took three forms. The first was too much. The owner, riding from wire to wire: outside it is "needlessly noisy", it "keeps playing even when I arrive at my destination and sit still sometimes", and it "should be _barely_ perceptible"; "I expect acceleration to have impact on it, and I notice that we tend to do a rather linear-speed path from point to point." All of it could be measured:
  - **It went on** because the page stops drawing once nothing moves, and only the next picture would have turned the sound down. Now each picture asks for a moment of air and no more. Whoever stops asking hears nothing: tried with a drag in the middle of a ride, and with pictures that stop altogether.
  - **It stood at one loudness** for the whole ride. Now it swells while one speeds up, is strongest for about a second, and lets go as soon as one slows down, so that it is gone before one arrives.
  - **It was dull and not fine.** I took "noisy" for too bright and made the second form duller and softer: "I can't hear the air anymore", and of the first, it "felt lo-fi before reaching liquid anyway. Its max frequency seemed quite low, and so it didn't gently tickle like passing air." It was so: its noise had next to nothing up high, and went through what takes the high end off the notes as well. The third form is made of air at an ear: every height up to where hearing ends, not the same in both ears, and never quite even, for moving air comes in small swirls. Outside nine tenths of it lie over 2,000 Hz; under water only what is under 330 is left.

  | On one ride, as an ear weighs it (A) | First | Second | Third |
  | --- | ---: | ---: | ---: |
  | Outside, at its strongest | −42 dB | −61 dB | −53 dB |
  | Of it over 2,000 Hz | under 10% | none | 90% |
  | In the room | −54 dB | −65 dB | −60 dB |

  The notes stand at about −15. The owner's last word on it: "A little sharp, but this will do well for now."
- **A ride speeds up and slows down.** For three seconds of a ride of seven, what one saw go by had gone at one speed. Now the whole way is laid out first, and one is carried along it as a hand moves to what it reaches for: slowly off, fastest in the middle, slowly in ([Flash and Hogan, 1985](https://pmc.ncbi.nlm.nih.gov/articles/PMC6565116)). Far is as the eye has it, so a bend or a turn is taken more slowly than a straight. Flights go by the same law.
- **Out through the window, not over it.** Where a wire rises, the camera was held above it and looked past the window; the picture was almost black for a moment. It may sink below the wire now, and the opening stays in sight.
- **Light loses its red** on its way through the room, as in water, the more the farther.
- **Specks** hang in it. They show while one moves among them, and hardly at rest, so that nobody takes one for a file.
- **Bubbles are no ornament.** I had written this evening that bubbles "would say nothing, so there are none". Here one leaves the stem of a package and rises to a file that uses it, and more of them leave what is used more. They rise while somebody is there and for fourteen seconds after; then the page rests.

![Our own room by day, as it is on the main line in grey, and filled with water in a deep blue-green](room-of-water.jpg)

## What came before

Three works do something near this, by what their summaries say; none of the papers could be opened from here, so what they learned is not known to us: [Git Sonifier](https://cs.unibg.it/esecfse_proceedings/fse15/p886-north.pdf) (conflicts in a team's history, 2015), [a paper from Lugano](https://www.inf.usi.ch/faculty/lanza/PUBS/P/Arme2025a.pdf) that gives files triads, and [Listen to Wikipedia](https://en.wikipedia.org/wiki/Listen_to_Wikipedia), where each edit is a note of a five-tone scale, the larger the deeper. In the last the notes are given beforehand. Of the owner's two pieces, "A Walk" is listed at [140 beats a minute](https://songbpm.com/@tycho/a-walk); of "Cellular" nothing was found.

## What it does not do, and what is chosen

- **Chosen and not measured:** all that stands on the desk. What it begins with is the owner's choice, by ear, but for the air, which is mine and made without ears.
- **A file that moves** to another folder counts as a new one and finds a new note.
- **The fifteen months** are heard by the day, and most of those days touched files from the bottom of the room to the top. They are runs more than tunes.
- **One person** has been asked whether they know a change again by its sound, and they do. Whether somebody does who has not spent an hour at the desk is not known.

```bash
node commits.mjs <repository> scene.json commits.json 2026-12-20
node ../zoom-in/build.mjs scene.json commits.json page.html   # the page; the scene comes from zoom-in/prepare.mts and beneath.mts
npx tsx tuned.mts scene.json commits.json
npx tsx kept.mts scene.json commits.json
node air.mjs /whole/path/to/page.html
node film.mjs /whole/path/to/page.html film.webm 25 "await wait(500); document.querySelector('#days button').click()"
```

To have another piece of the same history on the same tuning, add `"tuned": [from, to]` to its `commits.json`, as it stands in [as-tuned.json](as-tuned.json).
