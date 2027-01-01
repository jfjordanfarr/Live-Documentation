# The whole scene with no WebGL at all

_January 1, 2027. A stretch goal of the owner's: "pure software rendering with no WebGL at all". A helper tried it on a copy of the code; nothing of it is in the product. [How it is made and every measurement](measured.md)._

**It works.** The scene stays as it is; in place of the browser's WebGL a small program of our own draws it, 86 KB of WebAssembly in as many workers as there are processors. On four of them, at 1366 by 768:

| | Turning the board | Inside a building |
| --- | ---: | ---: |
| No WebGL, this repository | 16 ms a picture | 17 ms |
| No WebGL, T3 Code | 23 ms | 38 ms |
| WebGL drawn by the processor, this repository | 883 ms | 600 ms |
| WebGL drawn by the processor, T3 Code | 2,617 ms | 3,400 ms |

While it moves it is drawn at some 40% of the pixels each way; at rest it becomes as smooth as the other within 0.2 to 2.4 seconds.

![Left WebGL, right none](side-by-side.jpg)

**What it costs.** Every shader is written twice, some 700 lines, and has to be kept the same. Each page carries 120 KB more, and its rules for what may run must allow WebAssembly. Missing in the trial: the gold light that changed files throw on the walls, and skins that flatten into the 2D map.

**Recommended:** not in place of WebGL, which is better wherever there is a card, but for those who have none. Today such a visitor gets either a picture every one to three seconds, or the World Map, without a history and without being told. That is the machine the owner named on November 21: "We want this to be able to run on absolute garbage". Whether it is worth a second renderer is best judged on a real office machine, with two pages that draw this way everywhere.


**The owner, January 1, 16:04 UTC:** "Surprisingly good! Way better than I expected!" It is not in the product yet. What is to be settled first: the two pages that draw this way, on a real office machine without a graphics card.
