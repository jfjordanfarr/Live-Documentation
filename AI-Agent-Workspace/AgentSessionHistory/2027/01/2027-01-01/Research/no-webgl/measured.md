# The one scene with no WebGL at all

January 1, 2027. A trial, thrown away after reading. Nothing in the repository was changed.

## How it is made

`scene.ts` already says everything there is to draw as a Three.js scene: what stands where, in which order, in which light. Three needs no WebGL for that; only its `WebGLRenderer` does. So the trial keeps the whole scene and puts something else where `WebGLRenderer` and `Fineness.draw(scene, camera, share)` stand:

1. The page reads the Three scene at every picture and writes it down as one list of numbers (`src/soft.ts`, 1 to 2 ms).
2. Workers, each with a strip of the picture, draw that list with a small WebAssembly program written for these fifteen things and no others (`src/raster.rs`). Strips are cut so that all workers finish together, by what the last picture cost.
3. While it moves the picture is drawn at 30 to 100 % of the window's pixels each way, chosen by the scene's own `Chooser`, and made larger by the workers.
4. At rest it is drawn whole, then sixteen times, each from a hair beside, and the sum is shown. Each pass is one message, so a movement never waits for more than one.
5. Buffers are handed over, not shared: it works from disk and from GitHub Pages.

The WebAssembly is 86 KB (36 KB packed). It was compiled with the Rust that is in the container, whose own library had to be built for WebAssembly once (46 s, `tools/wasm.sh`).

## What was measured, and what that is worth

`measured.jsonl` has every run, `tools/table.py` makes the table. Each number is the best of five windows of 0.9 s (of two of 5 s where the processor draws WebGL, which is too slow for less) in which the view turns by 20 degrees a second, its median and its worst picture. A picture counts when it is on the canvas, not when it is asked for.

- The machine was busy with other work all the time, mostly 10 to 30 other threads. `clock` in each row says how fast one core ran a fixed loop then: 1.6 to 3.9 of what would be about 4.9 alone. Only the row of this repository at 1366 x 768 without WebGL was taken in a quiet moment (3.9); all others, WebGL's too, at 2.0 to 3.2. So T3 Code and 1920 x 1080 look worse here than they are, and the rows are to be compared with care.
- Four cores means four real cores (`taskset -c 0,2,4,6`), three workers and the page.
- "Page 4x slower" slows the page's own thread only, as Chromium does it. The workers run on.
- WebGL on the card runs through WSL here. On Windows itself it is faster, so its pace is a lower bound.
- Not measured: T3 Code with the page slowed down, this way of drawing on all twenty cores, and WebGL by the processor at 1920 x 1080.
- After the paces were taken two things were corrected in how a picture at rest is written out (small balls and ties in their true size, no pattern in pure colours). Neither touches a picture that moves.

## The paces

Median and worst time from one picture to the next while it turns, and how fine it was drawn then, as a share of the window's pixels each way. Then, at rest: milliseconds until the first whole picture and until the sixteenth, which is as good as it gets.

| | Window | Cores | Drawn by | Board by day | Inside | Board by night |
| --- | --- | --- | --- | --- | --- | --- |
| This repository | 1366 × 768 | 4 | WebGL by the processor | 883 / 1517 ms at 30 % | 600 / 1033 ms at 30 % | 717 / 1483 ms at 30 % |
| This repository | 1366 × 768 | 4 | no WebGL | 16 / 20 ms at 59 %; whole 70, best 194 | 17 / 22 ms at 40 %; whole 152, best 1302 | 17 / 20 ms at 40 %; whole 73, best 247 |
| This repository | 1366 × 768 | 20 | WebGL, RTX 3090 | 17 / 33 ms at 59 % | 33 / 50 ms at 50 % | 17 / 33 ms at 50 % |
| This repository | 1366 × 768 | 20 | WebGL by the processor | 1467 / 1533 ms at 30 % | 1983 / 2633 ms at 30 % | 1316 / 2150 ms at 30 % |
| This repository | 1366 × 768 | 4, page 4× slower | no WebGL | 88 / 110 ms at 40 %; whole 81, best 383 | 38 / 61 ms at 40 %; whole 477, best 5765 | 64 / 110 ms at 40 %; whole 98, best 607 |
| This repository | 1920 × 1080 | 4 | no WebGL | 30 / 48 ms at 40 %; whole 103, best 741 | 58 / 68 ms at 40 %; whole 343, best 3784 | 26 / 35 ms at 40 %; whole 99, best 687 |
| This repository | 1920 × 1080 | 20 | WebGL, RTX 3090 | 17 / 33 ms at 84 % | 17 / 33 ms at 100 % | 17 / 17 ms at 84 % |
| T3 Code | 1366 × 768 | 4 | WebGL by the processor | 2617 / 2617 ms at 100 % | 3400 / 3400 ms at 50 % | 2533 / 2533 ms at 30 % |
| T3 Code | 1366 × 768 | 4 | no WebGL | 23 / 35 ms at 40 %; whole 75, best 250 | 38 / 50 ms at 40 %; whole 209, best 2418 | 41 / 62 ms at 40 %; whole 101, best 649 |
| T3 Code | 1366 × 768 | 20 | WebGL, RTX 3090 | 33 / 67 ms at 50 % | 17 / 50 ms at 100 % | 33 / 33 ms at 50 % |
| T3 Code | 1920 × 1080 | 4 | no WebGL | 26 / 34 ms at 40 %; whole 87, best 517 | 42 / 57 ms at 40 %; whole 249, best 2781 | 28 / 44 ms at 40 %; whole 128, best 1310 |

## What cost time, for whoever builds it

- Numbers so small that the processor treats them specially (below 1e-38) come out of high powers. Powers begin above nothing for that reason.
- The browser puts the page together by itself without a card. A canvas it has to enlarge cost it 28 ms a picture on the busy machine, one of the window's own size 14. So the workers enlarge.
- Skins are most of the work inside. Coarser ones while it moves, made from the finer ones, took two thirds off.
- On T3 Code the page's own thread is the limit, not the drawing: `decide()` goes over 15,700 files and 62,000 ties at every picture, with WebGL too.
- While the skins of a large map are still being made it is two to three times slower on four cores.

## What is not done

Eight things are missing or only nearly right: the light that changed files throw on the walls; the last stretch on which skins go flat to become the 2D map (they only fade); where somebody puts a building on a free place; bubbles stand still at rest; round buildings are drawn but were not seen in these two maps; a ball that lets a little through takes the colour of the room behind it at its middle; one thin stripe can show where two strips meet on such a ball; a thin neck of a skin can come apart in the coarse form it has while it moves (first row of `close-up.jpg`). Only Chromium was tried.

## The files

- `Ours-by-software.html`, `T3-Code-by-software.html`: open by double click. They draw without WebGL everywhere, also where there is a card.
- `side-by-side.jpg` (T3 Code), `side-by-side-ours.jpg`, `close-up.jpg`, `close-up-ours.jpg`; single pictures in `pictures/`.
- `src/`: the trial. `tools/`: what built, measured and photographed it. `source/` is the repository's committed source of December 31 (1fd24cef0), since others were changing it meanwhile.
