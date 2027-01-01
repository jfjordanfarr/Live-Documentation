# The history played by things that were recorded

_January 1, 2027. The owner wrote about three musicians. Pogo finds music in recordings of speech and footsteps, cut into pieces as long as a note. Bonobo: "Every sound must have traveled over air and been captured by microphone". Pretty Lights makes mosaics. And then, so that nobody would read it as a wish for trip-hop: "A holistic interpretation of my last message: "Measurement is no joke. Measurement is a source of much inspiration and root material for growing emergent and productive results.""_

A helper made a page to listen to, `dist/January-1/Found-sound.html` (9 MB, not committed): the same notes from the same places, equally loud, in four forms. This is what it found. None of us can hear; every number is a machine's.

**In short.** A note alone cannot name a file. In a stretch of T3 Code 257 files share 58 sounds, and real recordings of the same instruments hardly change that. A voice does, since every syllable is another sound: there a machine knows a file again by its sound in 95 cases of 100. Nothing of it is in the product. It is the owner's to hear first.

| | Made from | How far sounds were moved | A file known again by its sound alone (T3 Code, ripgrep) | Notes told apart from the rest |
| --- | --- | --- | --- | --- |
| Today | numbers, nearly all measured from recordings | | 17%, 18% | 74%, 75% |
| Every note a recording | 128 takes, all CC0 | 0.8 semitone in the middle | 21%, 21% | 68%, 78% |
| One voice | 419 and 163 syllables, with consonants and breaths | 0.5 semitone in the middle | 95%, 93% | 81%, 78% |
| NVDA's own sounds | 7 of the 16 in its repository | 1.3 semitones in the middle | 14% (today 16%) | 90% (today 82%) |

- **The voice** is Availle's, reading Charles Babbage's own chapter on the Analytical Engine for LibriVox (public domain), in the part where he tells how Ada Lovelace came to write her notes. Two notes of three are sung in another octave, so "large is low" is mostly lost.
- **What came along unasked.** NVDA begins on a rising A, C sharp, E, A and closes on the same notes falling; *connected* rises a fifth and *disconnected* falls one. Both of T3 Code's sounds rise a fifth. The reader ends phrases lower and softer but hardly slower, by 4%; we slow the end of a phrase by 16%.

## What in the music is measured, and what was chosen

| | Measured | Chosen | Could be measured from |
| --- | --- | --- | --- |
| When, how loud, how bright | git: dates, lines, how much moved | the curves, four places a second | |
| How high | the size of the file | seven octaves with the middle at 560 Hz, by the owner's ear | |
| Which note exactly | connections, files that change together, listeners' judgments of roughness | the overtones it reckons with | the instruments' own, which are in `timbres.ts` |
| Scale and chords | which note is home, which chord when | Dorian, chords of fourths | the instruments' overtones, or a project's own sounds |
| Figures | files that came together | three times, five files, the echo | chance: [asked the same night](../echoes/README.md) |
| Pulse, swing, slowing | the calendar | how much of each | the hours of the changes, a reader |
| Instruments | overtones from recordings | who plays what | |
| Left and right | the file's place on the map | | |
| The room | nothing: noise that dies away in 3.2 s | all of it | a knock in a real room, or the size of the building |

**A sentence of ours that was not true.** `tune.ts` said of the overtones it reckons with: "The instrument plays these". Since December 31 it does not. A marimba has overtones at 4 and nearly 10 times its note and none at 2, 3 or 5; with those, the calm places at a fourth and a fifth are gone. The sentence is mended, and the reckoning is not: that would move every note, and it is to be weighed with the other goods.

## The measurement to take next is not about sound

**Which names go through several files in the same change.** We record that files changed together and not what they had in common. In ripgrep 241 of 739 changes that touch several files put the same rare name into at least two of them. Of 184 such pairs that are still there, 99 have no connection on the map on any day; `ci.yml` and `release.yml` did it nine times. In Requests it is 66 of 122. It is text we already hold, and a fact of the history. It would give "follow one value" something to stand on where it has only a likeness today. One quick look, and what is "rare" was the helper's own rule (`hands.py`).

## What each would cost

- **Recordings:** some 2 MB for two passages, against 20 KB of numbers. Browsers may read MP3 differently, so the same song everywhere would need a reader of our own.
- **A voice:** 0.35 to 0.9 MB a passage. One that we ship is a voice of our own in somebody's work. One that the listener drops on the page is theirs; three minutes of reading hold some 450 syllables. That is the form worth trying, if the owner likes the voice at all.
- **A project's own sounds:** nothing to ship, but only three of our seventeen examples have any.

## Where the sounds are from

VCSL and VSCO 2 Community Edition by Versilian Studios, kalimbas by hollandm, nemaavla, cabled_mess and the FreePats project, marimba by stomachache, plucked violin by ldk1609, double bass by D. Smolken: all CC0. The reading: archive.org/details/life_of_a_philosopher_1909_librivox, public domain. NVDA's sounds are under GPL 2 and were used to listen to here only.

## The owner's answers, January 1, 16:04 UTC

"Every note a recording" was "simiar to "Today" but perhaps for a few moments ever-so-slightly nicer". The one voice was "craaaaaaaaaazy beyond any crazy thing I'd have our software do sonically". So the voice is dropped. Recordings in place of our twenty kilobytes of numbers are not worth two megabytes for a few moments.
