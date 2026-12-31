# Instruments: what is struck, blown and strung

_December 31, 2026, late evening. The owner had listened to T3 Code's whole history "on slowest speed for a good long while" and asked: "What would it take for us to have EXCELLENT timbres and still run blazing fast?"_

**In short.** It takes measuring real instruments once, and writing every note out before it is played. Thirteen instruments are measured from recordings that their makers gave to everybody; what the product carries of them is 19 KB of numbers. At the pitch of a recording, our note is about as far from it as another take of the same real note is. A new note costs some thousandths of a second, and nothing while it plays. **Nobody who made this can hear it.** All that stands here is measured, and the owner's ear decides: `dist/December-31/music/Instruments.html` puts each instrument beside a recording of a real one.

## Who plays what

The owner's plan, from the scores of a game of theirs: "The submarine would be the brass/french horns, the water would be the strings/woodwinds, the enemies would be the percussion. Just this set of basics was enough to bootstrap a really great soundtrack".

| On the map | The owner's words | Large, or far | Small, or near |
| --- | --- | --- | --- |
| A file, a ball: struck | "solid 3D spheres and therefore sound like melodic percussion" | Marimba | Xylophone |
| … that is a test, a document, a picture | "Wood blocks, chimes, bells, xylophones" | Hollow log, low kalimba, tubular bell | Wood block, high kalimba, glockenspiel |
| A package, a tube: blown | "A new massive dependency might sound like a trombone/french horn where a small dependency might sound like a panflute" | Trombone, then horn | Pan flute |
| A new connection inside a building, a line: plucked | "a tiny pluck on a much smaller string" | Low cello | High violin |
| … between two buildings: bowed | "a more legato string that sweeps in or sweeps out depending on the connection direction" | Cellos | Violins |

**Why the size needs no rule of its own.** What is large has a low note already: a large file, a package that brings much along, a long connection. So the pitch picks the instrument, and in a family one member hands over to the next across a few notes in which both play. There is no second scale of sizes to keep in step with the first.

**What a connection says.** Its note is that of the file that is used from now on, so it always goes with what is struck. Inside a building it comes 70 thousandths of a second after the file that reached out. From building to building it goes out of the one and comes into the other, and stops where either file is struck again. [An earlier report](../music/hidden-range-strings.md) had weighed this rule and found that it tells nothing beforehand that is not known yet. On the map the line is drawn while it sounds.

## How near they come

Each recording was compared with our note of its pitch: how loud each of forty bands of hearing is, at seven moments from the stroke to 1.2 seconds. The figures are the mean difference in decibels; the second and third columns say how far real recordings of the same instrument are from one another.

| Instrument | Ours | Another take of the same note | A neighbouring note | Recordings |
| --- | ---: | ---: | ---: | ---: |
| Xylophone | 2.0 | 1.6 | 4.5 | 16 |
| Marimba | 2.9 | 3.9 | 5.2 | 20 |
| Vibraphone | 3.1 | – | 6.0 | 11 |
| Glockenspiel | 3.2 | 3.7 | 7.8 | 12 |
| Chimes | 3.4 | – | 5.6 | 6 |
| Horn | 4.3 | 3.2 | 4.2 | 29 |
| Plucked violin | 4.4 | 3.0 | 4.6 | 23 |
| Plucked cello | 4.9 | 3.7 | 3.9 | 26 |
| Kalimba | 4.9 | – | 4.3 | 8 |
| Violins | 5.8 | 5.5 | 7.8 | 22 |
| Cellos | 6.1 | 9.0 | 6.1 | 27 |
| Tubular bell | 6.8 | 7.9 | 9.9 | 10 |
| Trombone | 6.8 | 9.4 | 5.0 | 20 |

**What this does not show.**

- The tables were made from these same recordings, so this says how much is lost on the way from a recording to a few numbers, not how an instrument does that was never measured. Takes of one note differ in loudness too, which is why they can lie farther apart than ours.
- **Between the recorded notes,** where most of our notes are, there is a second test: which of 22 real instruments is a note nearest to, among recordings within half an octave? Cellos were taken for cellos 10 times of 12, violins 9 of 10, the horn 8 of 10, the trombone 7 of 10, the marimba 9 of 12. Bars and bells were often taken for one another. So are the real ones: this test knows no real vibraphone and no real chime.
- **The pan flute and the wood block have no recording to be held against.** The first follows a published recipe, the second was measured from three instruments and never compared.
- A small difference in decibels can still be one that an ear minds, such as a wrong attack.

**Against what there was.** By the same second test, with the code of that afternoon: the horn built at the desk was 5.1 off, as near as the new one; the bowed string 7.0 (now 5.7); Glass as a glockenspiel 9.1 (now 7.1); Steel as a vibraphone 11.0 (now 4.7); Pluck as a kalimba 12.3 (now 4.7).

## What the recordings showed

- **What a bar is tuned to.** A marimba's second overtone lies at 4.0 times its note and the third at 10.1; a xylophone's at 3.0 and 6.7; a glockenspiel's at 2.9 and 5.5. The high ones are gone in a tenth of the time. That, more than anything, makes wood sound like wood.
- **A low horn hardly has its own note.** The lowest overtone lies 30 to 50 decibels under the fifth to seventh, and the ear adds it. A tubular bell has nothing at all at its note: it has two, three and four times that.
- **Loud is bright.** Every one of them has more high overtones when it is played harder, brass most of all. So a held note swings between two waves, one measured softly and one loudly, as it swells and fades. Fading one wave out sounds like somebody turning a knob.
- **A section is people.** Cellos that play together wander by 12 to 30 hundredths of a semitone, each on their own. One player with an even vibrato is what makes strings sound like an organ.
- **Hiss is no overtone.** The first horn was too bright, because everything 40 decibels down had been taken for part of the note. Overtones go on falling now where the recording drowns in its own noise.

## What it costs

On the owner's machine, for one new note at 44,100 samples a second, the middle of ten pitches and lengths and in brackets the slowest of them, in thousandths of a second:

| Struck and plucked | | Blown and bowed | |
| --- | ---: | --- | ---: |
| Wood block | 0.7 (1.2) | Trombone | 4.3 (4.8) |
| Plucked string | 1.2 (2.2) | Pan flute | 4.5 (4.8) |
| Marimba, xylophone, kalimba | 2.1 (3.5) | Horn | 5.4 (5.6) |
| Vibraphone, chimes | 2.9 (7.2) | Cellos, five players | 8.9 (9.1) |
| Glockenspiel, tubular bell | 6.3 (9.1) | Violins, six players | 12.2 (22.4) |

A note once written out is kept, for as long as the piece is open. Mixing the first ninety seconds took 2% of one processor's time for ripgrep and 4% for T3 Code at three minutes, on a machine busy with other work; the hardest quarter of a second took 0.17 seconds and is mixed five seconds ahead. In the page no note was late and none was left out. Where a stretch asks for more new notes than sixty thousandths of a second allow, a note is read from its neighbour within a sixth of an octave: 4 of 2,938 on T3 Code.

## What was weighed

- **Carrying the recordings themselves.** The surest way to a real sound, and free to use. By a rough estimate 1.3 MB in every page for a few notes of each, stretched in between; and one recording is always equally loud, equally long and equally bright, where a package here is held for as long as it weighs.
- **Building each by hand at the desk,** from three oscillators and a filter. That is what the owner "found … very hard for me". A bar's overtones lie at 4.0 and 10.1 times its note, and no oscillator there can be set to that.
- **Frequency modulation,** two sines for a whole brass section, as [Risset and Chowning](https://ccrma.stanford.edu/~jos/sasp/FM_Brass.html) did it. Small and quick, and made for machines that had to work while they played. Ours has all the time it wants beforehand.
- **Models of the thing itself,** a string or a tube with waves running to and fro, as in the [Synthesis Tool Kit](https://github.com/thestk/stk). The best of them are played by somebody; left alone, a bow model squeals or falls silent at some pitches, and each pitch would have to be listened to. Its bars are what is built here: a few overtones that die away, and a knock.

## Where it came from

- Recordings: [VCSL](https://github.com/sgossner/VCSL) and [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) by Versilian Studios, both given to everybody (CC0). [`recordings.txt`](recordings.txt) names every one that was read.
- [Synthesizing pan pipes](https://www.soundonsound.com/techniques/synthesizing-pan-pipes), [practical bowed-string synthesis](https://www.soundonsound.com/techniques/practical-bowed-string-synthesis) and [synthesizing brass instruments](https://www.soundonsound.com/techniques/synthesizing-brass-instruments), Gordon Reid in Sound on Sound.
- That a material is heard by how fast its high overtones die: [Aramaki and others](https://hal.archives-ouvertes.fr/hal-00462245).

## To do it again

The scripts stand here as they ran, side by side in one folder with Python's numpy, scipy and soundfile. The recordings go to `wav/<instrument>/`. `struck.py` and `held.py` measure, `canon.py` and `table.py` make the tables, `grid.*` with `best.py` found how loud the stroke and the breath are, `render.mts` with `judge.py` ask which instrument a note is nearest to, `same.py` compares at the recordings' own pitches, `where.py` says where the difference lies, `cost.mts` takes the time, and `pieces.mjs`, `runs.mts` and `page.py` make the listening page.

## What is open

- **How it sounds.** The owner's ear comes first: which instrument is wrong, and whether a family hands over in the right place.
- **Whether the oscillators at the desk are still wanted.** They are the only part of it that the measured instruments do not need.
