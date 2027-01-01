# Why the songs were too much, and what was taken away

_January 1, 2027, evening. The owner had listened to last night's songs: "very very crazy", "very attention-grabbing panflute hits and occasional synth-ey (X-files sounding pahahaha) string legatos", "The user is reasonably overwhelmed by the "now" songs." They proposed "sounds for file changes (melodic percussion-ish), sounds for dependency changes (subtle wind-ish), and sounds for system-to-system connection changes (subtle string-ish)". Nobody of us can hear; what follows is counted from the recordings._

**Short answer.** They were right, and it could be counted. In ripgrep's song the packages together were louder than all files together, and while one sounded it was 10 dB louder. Now files carry the piece, and packages and ways between systems are rare, soft and slow.

| A minute of the song | ripgrep, Dec 31 | this morning | now | T3 Code, Dec 31 | this morning | now |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Strokes of files | 803 | 288 | 317 | 1,944 | 667 | 678 |
| Breaths of packages | – | 172 | 5 | – | 331 | 7 |
| Bows between buildings | – | 14 | 8 | – | 102 | 12 |
| Plucks inside buildings | – | 36 | 20 | – | 408 | 103 |
| A package while it sounds, against the files of that moment, as the ear weighs it | – | +10 dB | -14 dB | – | +18 dB | -16 dB |
| A bow, the same | – | -4 dB | -12 dB | – | +2 dB | -13 dB |

## What was changed

1. **Packages.** One breath at a time over the whole board, with three seconds of rest, the largest first, on a trombone or a horn. Most of the "hits" were new versions of packages, 172 a minute in ripgrep. A new version is only seen now. The pan flute is no longer played by itself; it can still be chosen for any voice.
2. **Ways between systems.** One bow at a time, with the same rest. The slide at both ends of a bow is gone: a pitch that glides is what we took the "X-files" for. Two more ways are drawn in silence beside it.
3. **Plucks inside a building** are heard only in the bars in which most moved, one in ten. The owner had liked the roll of plucks at 0:17 to 0:24 of T3 Code: that is such a bar, and it is as full as before.
4. **Long notes come slowly,** as the owner asked later in the day: "as long of an attack as practicable". A breath had its full loudness after 0.3 seconds and has nine tenths of it after 1.7. It fades as gently.
5. **Tests are struck on the same bars as code,** more softly. They had a wood block of their own since the morning.
6. **Where the files lie.** Last night all heights were bent by one power so that the middle of all strokes lay where melodies are. That pushed half of T3 Code's strokes under 94 Hz. Now each size lies where its share of the strokes puts it: two thirds of them within an octave and a quarter of the middle. Leaps from stroke to stroke fell from some 24 semitones to 7 or 8 in seven of eight histories.
7. **The study of real music** took leaps, rhythm and harmony further ([real-music](../real-music/README.md)).

**What is gone from the song:** the wood block for tests, the pan flute as the one that is played by itself, a breath for every new version, four plucks in five, the slides. All packages and connections are still in the picture.

## A file that comes back between others

The owner named the intro of a song in which one note returns between all others, and was surprised that our songs had never come near it. Histories do have that shape. Six changes in a row of one building, in which one file is in four or more, with at least three different partners:

| | Of all such stretches | The same changes in another order | Most often |
| --- | ---: | ---: | --- |
| samtools | 6.7% | 1.0% | `NEWS`, `bamtk.c` |
| Prometheus | 5.8% | 2.1% | `scrape.go` |
| BugNET | 3.8% | 1.8% | |
| libuv | 3.7% | 2.4% | `test-list.h` |
| ripgrep | 3.6% | 1.6% | `core/args.rs` |
| bedtools | 3.3% | 0.1% | `bedFile.cpp` |
| NVDA, Online Boutique | 1.9% | 0.5%, 0.8% | `NVDAObjects.py`, `handlers.go` |
| T3 Code | 1.6% | 0.1% | `ChatView.tsx` |
| Requests, Commons Lang | 0.8% | 0.3% | `models.py` |
| Grape | 8.0% | 6.0% | `CHANGELOG.md` |

It was lost because several changes that share one place of the calendar were told as one heap of files, each file once. Now such a file is struck again between its partners. That makes three to ten such turns a minute more than chance and figures bring.

## Files that grow

"Yes", the owner said to a ball and a note that grow with a file. In T3 Code 7,229 of 15,732 files once had another size than they end with. The ball has the size of that day. The note keeps its name and is whole octaves higher while the file is so small that it would lie that much higher, and lower while it was larger. 23 files of ripgrep's song are heard in more than one octave, 24 in Requests, 81 in NVDA and 133 in T3 Code.

## To do it again

`lab/render.mts` writes a song and prints the first table, `old.mts` holds December 31's way of writing, `pedal.mts` the second table, `mid.mts` and `dens.mts` where the strokes lie and how many there are, `env.mts` how a long note comes, `grow.mts` the sizes. Paths are those of that day's scratch folder.
