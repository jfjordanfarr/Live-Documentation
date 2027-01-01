# Where the page stands still

_January 1, 2027. The owner: "We should perhaps measure where major halts are coming from primarily." [Every wait of the night before](../doors/waits.md) had been timed by hand; this goes through the same acts by itself ([`halts.mjs`](halts.mjs)) and counts every gap of more than 0.09 seconds between two pictures. A window of 1600 by 900, a strong graphics card, maps opened from disk._

The longest halt of each act, in seconds, and all of them together:

| | ripgrep, 229 files: before | after | T3 Code, 12,317 files: before | after |
| --- | ---: | ---: | ---: | ---: |
| Open the page | 1.47 / 3.6 | 0.97 / 2.9 | 1.40 / 6.1 | 1.04 / 4.7 |
| A file opens into its 2D map | 0.84 / 3.5 | 0.44 / 0.9 | 1.51 / 4.2 | 0.61 / 1.9 |
| Knowledge Center | 0.11 / 0.2 | none | 0.49 / 0.5 | 0.46 / 0.5 |
| Into a building | none | none | 0.38 / 1.4 | 0.11 / 0.1 |
| Back to today | 0.12 / 0.1 | none | 0.53 / 1.0 | 0.24 / 0.6 |
| Search | none | none | 0.40 / 0.9 | 0.22 / 0.3 |
| Play for 8 seconds | none | none | 0.43 / 1.1 | 0.25 / 0.5 |
| Another speed of the music | none, heard after 0.1 to 0.2 | none, 0 to 0.2 | 0.28 / 0.5, heard after 0.1 to 0.3 | 0.15 / 0.4, 0.1 to 0.2 |
| Another scale of the music | none, heard after 0.8 | none, 0.3 | 0.17 / 0.7, heard after **14.5** | 0.14 / 0.1, **10.3** |

"Before" is the build of the afternoon with helpers at work beside it, "after" that of the evening on a quieter machine, so part of every difference is the machine. Three things were mended in between or just before:

- **A file that opens** made the browser lay out the whole page again in the middle of each picture, to ask where the panels stand. It is asked now when the page has just been laid out. That alone was 0.74 seconds of the 1.51.
- **Another speed** had written the piece at all five speeds and thrown four away: 5.9 seconds the night before.
- **Another scale** lets the music stand back and the speed on the bar of time pulse until it is there, as the owner had waited without a sign.

**What is left, largest first:** opening the page; a file that opens into its map; another scale in a very large project, where finding the notes takes 7 to 9 of the seconds and nothing stands still meanwhile. No doors are needed for any of them: "Do we have big pauses on door entries now?" No.
