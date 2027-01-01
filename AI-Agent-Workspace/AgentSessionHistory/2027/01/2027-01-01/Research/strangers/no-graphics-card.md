# An office worker with no graphics card opens two maps, January 1, 2027

Live pages, window 1366x768, scale 1, headless Chromium from the repository's node_modules. I drove by mouse and wheel and looked at pictures only.

- **A**: WebGL drawn by the processor (SwiftShader), page's main thread slowed 4 times. The slowing does not touch the process that draws WebGL, which still had the use of 20 cores.
- **B**: no WebGL (`getContext("webgl2")` and `"webgl"` both null, checked), same slowing.
- **C**: as A, not slowed.

## How far to trust the numbers

- The machine was shared: load 16 to 39 on 20 cores during every run kept here (one run at load 151 was thrown away). Most of my own runs overlapped too. A and C would be faster on a quiet machine of this size; a real laptop has 4 to 8 cores, not 20, and would be slower in the WebGL.
- Two or more runs each, better one given. Given once only, marked (1).
- "Arrived" = the first picture after which nothing more than 1% of the screen changed. "Frames per second" = different pictures the browser presented per second between the first and last change, not the page's own clock.
- A screencast ran throughout and costs a little.
- Download here: ripgrep 1.8 MB in 0.6 s, T3 Code 23 MB in 3.3 s. An office line at 20 Mbit/s adds about 6 s more to the second.

## Waits, seconds

| ripgrep (204 files) | A | B | C |
|---|---|---|---|
| dark empty page until the first words | 8.1 | 7.7 | 1.9 |
| a map to look at | 12.6 | 10.8 | 2.9 |
| the map that stays | 24.4 | 11.3 | 7.6 |
| click on "rg" until inside | 5.9 | card 1.2, then Open 24.8 | 3.9 |
| wheel into a file until its functions can be read | 5.4 (1) | already there | 3.0 (1) |
| all the way out again | 23 by wheel (1) | wheel never; the diamond 4.2 (1) | 35 by wheel (1, beside A) |
| another date | 3.9 | clock button 12.7, then the date 5.7 | 3.8 |

| T3 Code (12,309 files) | A | B | C |
|---|---|---|---|
| dark empty page until the first words | 11.7 | 10.9 | 4.2 |
| a map to look at | 66.5 | 73.0 | 11.6 |
| the map that stays | 95.2 | 73.7 | 25.1 |
| click on "web" until inside | 37 (1) | card 2.4, then Open 12.7 | 26 (1) |
| click on a file until its card or lines show | 68 (1) | nothing | 47 (1) |
| another date | 41 (1) | clock button 88, then the date 12.8 | 66 (1) |

Longest single freeze: A 15 s (T3 opening), B 88.7 s (T3, clock button; 85.2 s the other time), C 10 s (T3 opening).

## Pictures per second

| | A | B | C |
|---|---|---|---|
| ripgrep, turning the whole map | 2.9 | 2.0 (1) | 4.4 |
| ripgrep, wheel on the whole map | 2.9 | 9 | 4.2 |
| ripgrep, turning inside "rg" | 2.6 | cannot turn or move | 2.0 |
| ripgrep, playing | 2.2 | 2.8, nothing visible | 2.4 |
| T3, turning the whole map | 0.15 | 1.0 (1) | 0.2 (1) |
| T3, wheel on the whole map | 0.3 (1) | 4.0 | 0.2 (1) |
| T3, turning inside "web" | 0.15 (1) | cannot turn or move | 0.2 (1) |
| T3, playing | 0.1 (1) | 0.2: a step every 5 s or more | 0.2 (1) |

On C every T3 picture takes 4 to 8 s, on A 6 to 14 s. Slowing the page is not what makes T3 unusable; C is not slowed.
When nobody touches the whole map all three sit still and the page's own clock runs at 59. Inside a building in A and C small things go on moving for 35 to 70 s after every act, at 2 to 3 pictures a second, with the page busy all that time.

## What I saw and where I first missed

1. **Opening.** Dark page, then "Opening saved scan on your machine...", then on all three the same drawn map: sharp, readable. On A and C another map takes its place 5 to 42 s later: the cubes are elsewhere and of other sizes, a row of years appears. First miss (A, T3): I took the first map for the finished one. I turned it at 89 s and the turn was thrown away when the second came; another time I clicked where "web" would be in the second map and hit a line in the first.
2. **The biggest part.** ripgrep: "workshop", 34 files on A and C, 35 on B. T3: "web", 2,390. On A and C size shows it. On B all cubes are one size and only the small numbers tell. First miss: in ripgrep the biggest part is READMEs and build scripts, the program itself is "rg".
3. **Going in.** The front page says "turn the mouse wheel over a building to go in". First miss: three notches only bring it nearer; it took 9 to 13 on A and C, 19 to 23 on B. A single click goes in at once on A and C. On B a click gives a card with an Open button.
4. **A file and its functions.** A and C: the biggest ball is nameless until pressed (CHANGELOG.md, then in "rg" lowargs.rs). First miss: the click gives what it uses and who uses it, no functions. Wheel into the ball gives the list of functions, sharp, letters 7 pixels high. B: Open "rg" gives file cards with functions straight away, more at a time than A. On T3 I read no function on any laptop: A and C are too slow to aim, B shows settings files.
5. **B, the dead picture.** Inside "rg" and "web" wheel, drag, click, double click do nothing. Two maps, slowed and not slowed, and after reloading the page. The buttons (+, -, fit, back, clock) do work. On C, with "One scene" switched off in the "..." menu, a flat file map that looks the same does zoom by wheel.
6. **Coming out.** A and C: the wheel works. B: 17 notches back, nothing. Back and the diamond work; the diamond lands on a corner of the map, not the whole.
7. **The past.** A and C: the years are on screen; click and play work. ripgrep is worth watching even at 2 pictures a second. First miss on B: there are no years on the map at all; the clock is only inside a building. Then a click on 2018 leaves an empty coloured floor in both tries on "rg"; "fit" brings the files back. In "tests" and in T3 the files stayed in view.
8. **A setting.** First misses: "..." (Blank copy, One scene), the sliders (musical scales and instruments), "?" (how to move). It is under the list icon, tooltip and all: **Picture**: As fine as it goes smoothly / Always sharp / Always smooth. Tried on A, ripgrep, turning: 2.9, 3.0, 4.2 pictures a second. So it changes the look more than the speed. B has no such setting. "One scene" switched off on C put me in a flat file map that zoomed at about 20 pictures a second (1): much the fastest thing I met, and nothing says so.

## Coarse or wrong (sheet 2)

- A and C draw coarser when they move. Often they stay coarse after they stop: on C six seconds later nothing had changed, until I moved the mouse. Then it became fine.
- Even at its finest every cube outline is a row of dots and broken strokes. B's drawn cubes have whole lines.
- Numbers on the floor ("53") become specks when coarse. Labels are always sharp, which makes the rest look worse.
- On T3 the building "shared" has no name on A and C at rest; on B it has.

## What B is told

Nothing on the page, at opening or later. Two tooltips, if one happens to rest on them: on the greyed "3D" button inside a building, "3D needs WebGL, which this browser does not offer"; on "One scene" in the "..." menu, "THREE.WebGLRenderer: Error creating WebGL context." (The browser without a screen does not draw such tooltips, so I asked it for the words.)
Given instead: a clean drawn map, cards on each part with what it uses, connections by a button. Useful. Not whole: no years on the map, sizes not shown, and the file map cannot be moved by mouse.

## Files

- `sheet-1-six-moments.jpg`, `sheet-2-crops.jpg`, `sheet-3-laptop-B.jpg`
- `hand.mjs` the driver (copy of tools/hand.mjs with the three laptops), `run.py` timed walks, `arr.py` and `opens.py` arrival times; each folder holds `log.jsonl` and every picture of one session.
