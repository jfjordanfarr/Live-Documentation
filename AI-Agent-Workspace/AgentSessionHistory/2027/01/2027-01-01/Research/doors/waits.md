# Every wait on the page, January 1, 2027

Builds of 01:49 (`pages/ripgrep.html`, 204 files; `pages/t3code.html`, 12,309 files), opened from disk, 1600 by 900, headless Chromium with the graphics card (RTX 3090 through WSL2), load 8 to 17 on 20 cores. Driven by mouse and keyboard (`tools/waits.mjs`, a copy of hand.mjs with a stopwatch and a CPU profile round one act). Most acts once or twice: read them as sizes, not as benchmarks. A screencast ran and costs a little.

T3 Code was measured on a copy in which one fault of today's build was mended (the scene never came to rest, `scene.ts` `heeding`, told to the root at 02:22 and mended in the tree since). With the fault its thread was 99% busy at rest.

"First" is the first change on the screen, "done" the last one of more than about 1%, "frozen" the longest single standstill of the page's thread. Times in seconds. Line numbers are those of the working tree at 02:58; the files are being edited.

Kinds: **A** under 0.1, needs nothing. **B** 0.1 to 1, the thing pressed must answer at once. **C** over 1, must be told.

| What one does | ripgrep: first / done / frozen | T3 Code: first / done / frozen | What is shown meanwhile | Where the time goes | How far it is: known? | Ahead? | Kind (small, large) |
|---|---|---|---|---|---|---|---|
| Open the page | 1.3 words, 3.0 first map, **8.5 to 9.2** / 2.6 | 1.2 words, 6.2 first map, **11.6 to 20** (five openings) / 1.8 to 3.7 | Dark, the owner's line with a bar, then a whole other map (other places and sizes), then the scene | Unpacking and reading the scan (`stored-scan.ts`, `scanner-ui.ts:3777`, counts); drawing a World Map nobody asked for; `openScene`; shaders: 1.0 to 2.1 s in `getProgramInfoLog` (`graphics.ts:131`, three's check of each program); `goToDay` first day, `lightUp` | Yes: files unpacked of all; then programs made, buildings lit (`unlit`), skins made (`unbaked`) of all | The places of the buildings could lie in the file as a drawing | C, C |
| Press a building | 0.17 / 2.6 to 3.4 / 0.19 | 0.17 / **3.8** / 0.82 on the way | Card at once, flight, wall clears: a door already, which sticks on T3 | `decide` `scene.ts:597`, ties and light of all files each picture; skins handed in by the workers (`scene.ts:1764`); `lightUp` `:360` | Yes: skins made of skins owed | Yes, and mostly is | C with its own motion |
| Press a file | 0.25 / 0.3 / – | 0.6 to 0.7 / 0.7 / 0.92 | Nothing until the card | 2D map laid out 50 ms after the press (`an`, `host.say`), before the card is painted | No | Card first, then the map | B, B |
| ... and 4 s later, unasked | frozen **0.87** | frozen **2.4**, then 0.8 and 0.8 | Nothing, the picture sticks | `makeRoomSoon` `index.ts:4317`: makes the old 3D room ready. In the one scene **3D** goes to `scene.up()` (`index.ts:4344`), so nobody can get there | – | Should not happen | B, C |
| 2D | 0.8 / 2.6 / 0.15 | 0.7 / 2.5 / 0.13 | Ball turns into card: a door already | Flight and `localView` | No | Is | C with its own motion, but 0.7 s late |
| 3D | 0.3 / 1.8 / – | 0.4 / 2.0 / – | The same back | | | | C with its own motion |
| Out to the whole board | 0.12 / 3.1 / 0.14 | 0.4 to 0.5 / 3.8 / 0.45 | Flight | | | | C with its own motion |
| Type in the search | 0.14 / 0.6 / – | **2.2** / 2.2 / **2.1** | Nothing, not even the letters | `graph-search.ts:374` lowers the case of every name and symbol again at each letter, on the page's thread | No | The lower case once; beside the page | B, C |
| Enter on a result | 0.6 / 5.0 / 0.45 | 1.1 / 5.5 / 0.84 | Flight | 2D map, `render` | No | | C with its own motion |
| Another day, whole board | 0.16 / 1.4 / 0.31 | 0.5 / **3.6** / 1.0 | The knob, then sizes change | `goToDay` `scene.ts:1719` in one piece: all files, `plant` `:254`; `lightUp` and programs linked anew after it | Yes: buildings of 13; skins | The day before and after, while nothing moves | C, C |
| Another day inside "server" | – | 0.8 / **4.7** / 0.8 | The same | The same, and the skins of that day | Yes | The same | C |
| Play | 0.15 / – / 0.42 a day | 0.17 / – / **0.8 to 1.2 at each day**, 4 pictures a second at the end | Button goes down | `goToDay` at each day, as above | Yes, the next day is known long before | Yes: the next day during this one | B, C |
| Pause | 0.17 | 0.26 | | | | | B |
| Sound on | nothing to see beyond the button, frozen 0.14 | frozen 0.18 | Button | New `AudioContext` | | | A to B |
| First music after opening | written 0.5 s after it is asked for | **8.8 to 15.3 s** after it is asked for, 18 to 28 s after the page began to open | Nothing says it | `sound/tuner.ts:34`, beside the page | Yes: notes found, then one speed of five after another | It is written ahead while one looks about | C |
| Another speed | choice at once, heard after 0.3 | choice at once, heard after **5.9** | Nothing: it plays on at the old speed | `sound/tuner.ts:34` writes the piece at all five speeds each time and gives one away | Yes | It is: all five are written and four thrown away | B, C |
| Another scale | button 0.07, heard after 0.35 | button 0.07, heard after **12.8** | Nothing: the button says Lydian, one hears Dorian | The same with the notes anew | Yes | No | B, C |
| Shuffle | – | 0.9, frozen 0.8, heard after 11.7 | Nothing | Everything handed over again (`linksMade` `scene.ts:1563`), a new worker | Yes | The hand-over could be kept | C |
| Wood, Metal, Pure tones | at once | at once | | | | | A |
| Graphics: Low to Ultra | 0.1 | 0.15 | The button; "30 pictures a second · 1.8 ms each" for the one that is on | | Measured after | Measured before, see below | B |
| Another palette | 1.0 / 2.6 / 0.97 | 1.6 / **4.2** / 1.6 | The old picture, the panel goes away | `recolour` `in-explorer.ts:158`: page and scene built anew, all programs linked again | No as it is; yes if it only re-coloured | Should not rebuild | C, C |
| Night, and day again | 0.7 / 1.2 / 0.47 | **1.2** / 2.5 / 0.80 | Nothing at the moon | World Map behind drawn as well; light of every building; programs | Yes: buildings of 13 | The other light while nothing moves | C, C |
| Knowledge Center | 0.23 / 0.23 / 0.13 | **4.5** / 4.5 / **4.4** | Nothing, the button does not go down | `renderSourcesView` `panels/sources-view.ts:882`: 767,000 elements, most in lists that are closed (`:759`, `:763`) | No, it is one piece | The sums beside the page; a list when it is opened | B, C |
| ... and ever after | – | Building 7.5 instead of 3.8; a day inside 11.2 instead of 4.7; pause 2.8 instead of 0.26; palette 13 instead of 4.2 | Everything is slow, and nothing says why | The elements stay. `scene.ts:852` looks through the whole document every 180 ms: 250 to 300 ms each time | – | Should not happen | C |
| Share | 0.11 | 0.1 (0.9 after the Knowledge Center) | | | | | B |
| Menu, stories, key, desk | 0.03 to 0.16 | 0.09 to 0.2 | | | | | A to B |
| Scan 874 files (scanning page) | 0.05 / **25.8** / 0.47 | – | The owner's words and a true bar. No way to call it off on the screen | The scan, in a worker | Yes | No | C |
| The scene for what was scanned | 2.5 / 4.5 / 0.8 | – | The button breathes (`scene.css:31`) | `place.ts` in a worker, then `openScene` | Skins yes, places no | Begins when the pointer comes near | C |
| A folder put on the board (332 files) | 0.09 / **14.5** / 0.68 | – | **Glass that fills with its files, spots that light up, a cross to call it off.** From 8 s on it is full and still: "Placing...", then all is opened anew | `scan-here.ts`, `newcomer.ts`, then the whole page joins and opens again | Yes, until the last 6 s | No | C, told |
| No WebGL (not measured by me; the stranger's build of Dec 31) | card 1.2, Open 24.8, clock 12.7 | Open 12.7, **clock button 85 to 89**, frozen all the time | Nothing | Not profiled | ? | ? | C |

Also seen: the bar under "Opening saved scan" stands at 35% at 1.3 s and at 27% at 3 s on T3 (first the sign for "not known", then the true one). After the Knowledge Center is closed over the board by day the bars stay dark (ripgrep). Behind the search results a column of the scene is white in both maps; that may be the headless browser, not checked on a screen.

Not measured: One scene switched off (my press missed), a story's steps, saving a copy, printing, a board of several systems, phones, other browsers, a laptop without a card, a second run of most acts.
