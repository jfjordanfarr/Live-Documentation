# The song of a history, as a file

_January 1, 2027. The owner asked whether the whole history could be exported from the browser "(Big asterisks: from which vantage point(s), and determined how?)", bet "that fixed vantage points will fail in complex board scenarios like t3code specifically", asked how the song as a story relates to the history of a repository and its marks on the bar of time, and "what, necessary to create the best sonic exports possible, might need to change in other parts of the application?" A helper read the vision, built it on a copy and measured; the root took it in and answered the last question._

**In short.** The note beside the speed in the bar of time saves the whole history as an MP3, with its chapters. **MIDI** at the sound desk saves the notes. `live-documentation export song <map>` writes the same file, byte for byte.

## From where

A note counts as told apart when, at its stroke, it is at least as loud as everything else together in one band of hearing at one ear.

| T3 Code at Weeks, 60 to 90 s | Notes told apart | Buildings apart in level |
| --- | ---: | ---: |
| From in front of the board, where the page opens | 42% | 9 dB |
| From inside the busiest building | 28% | 26 dB |
| A seat that goes along with the work | 42% | 8 dB |
| **No seat: every building heard from close by, each where it stands from left to right** | **75%** | **2.7 dB** |

On ripgrep 45 and 86, on Requests 42 and 97, on NVDA 60 and 84. So the owner's bet holds, and not only for T3 Code. A seat that travels does not help either: most phrases of T3 Code span several buildings, and the ear gets into none of them. **It is the walls that bury the notes, and hardly the distance.** A record is mixed the same way: every instrument has its own microphone.

So nobody chooses a place, and the same history is always the same song.

## What kind of file

| | Browsers can write it | Opens everywhere |
| --- | --- | --- |
| Opus | Chrome, Edge, Firefox 130, Safari 26 | no |
| AAC | not Firefox, not Linux | yes |
| MP3 | none | yes |
| FLAC | none | nearly |
| WAV | yes | yes, 10 MB a minute |

Hence MP3 by an encoder of our own, 172 lines, no dependency ([`mp3.ts`](../../../../../../../packages/explorer/src/client/scene/sound/mp3.ts)). ffmpeg, Chromium and Firefox read it back. T3 Code at Weeks is 2.3 minutes and 4.1 MB, ripgrep at Months 5 minutes and 5 MB. It is written at some twelve times the speed at which it plays. It is as quiet as a record of classical music (−17 to −24 LUFS), since nothing is pressed together. Not tried: Safari, a double press on a real Windows or Mac, Slack, Teams, FL Studio.

## Is it a story?

![Bar by bar: how much moved, and what is heard](arcs.jpg)

- **It goes as the history goes.** How loud a bar is follows how much the map moved in it: 0.75 by rank for T3 Code at Weeks, 0.69 for ripgrep at Years. It had been measured in files touched. Since then it takes the number that makes the marks on the bar of time tall, and it is 0.83 and 0.79.
- **A great day stands out** by 7.6 decibels at T3 Code's Days, where it had been 5.1. At Weeks it is 1.8: a project on which everybody works every week is loud from end to end, and that is true of it.
- **Chapters are not where the great days are.** What is worked on is no more another thing after a great day than after any other. They begin where the work went elsewhere, or where a busy time became a quiet one. That gives 3 or 4 in two minutes and 8 in five ([`chapters.ts`](../../../../../../../packages/explorer/src/client/scene/sound/chapters.ts)). A great day is what a chapter goes toward.
- **It did not end, it stopped.** Now the last stroke of every year, quarter or month leans to home, its fifth or the third between, as far as any note may give way.

## What the best export asks of the rest, and the root's answers

| A promise | What it costs | Worth it? |
| --- | --- | --- |
| **The song is a function of the scene's data**, the speed, the voices and what is hidden. Two faults broke that and are mended | Another tuning makes another song of an old history | Yes. It holds beyond music: a link, a film, a picture and the command line can say the same thing only where nothing hangs on a clock or on where somebody stood |
| **One number for eye and ear:** what is tall on the bar of time is loud | A day on which many files were touched by little is soft now | Yes, and it is built |
| **A chapter comes from the history alone** | Nothing | Yes. Next: the same chapters on the bar of time, as places to jump to, and in "Its largest changes", which today has no beginnings. A picture for the owner first |
| **A way written beforehand**, which film, guided walk and song share | A second way for the camera | No. The root had thought so. The ear gains nothing by it, by measure |
| **Walls only from inside another building** | One no longer hears a building open as one goes in | The owner's ear. They asked for the muffled sound and called it "cool"; 42 notes of 100 against 72 is what it costs on a large board |
| **Silence is true:** a pause in the work is a pause in the song | ripgrep at Weeks is a third pauses. But any number of empty bars was played as one, so the longest pauses were not the longest silences ([found the same night](../negative-space/README.md)); now they are | Yes |

## To do it again

[`lab/`](lab/): `pieces.mts` writes every history at every speed, `vantage.mts` with `seats.ts` and `ear.ts` compares places, `arc.mts` goes bar by bar, `closing.mts` looks at endings, `chapters.mts` holds the chapters against chance, `whole.mts` measures loudness.
