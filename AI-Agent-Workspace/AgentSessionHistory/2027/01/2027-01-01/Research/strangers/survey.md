# The seventeen published maps, looked at on January 1, 2027

Copies fetched with curl into `published/`; the published pages are all of one build (ff3f9ac995ab). Measurements in `survey.json`.
Fault numbers are the tiles of `sheet-faults.jpg`; "sheet 3" and so on are the contact sheets `sheet-<number><name>-1/2.jpg`.

## Whole and right

- All 17, the scanner, the front page, its 34 pictures, 404 and every source link answer. Old addresses (`/t3code/`, `/payments/`) lead on.
- No console error or warning, no page error, no request to anywhere, in any of the 17.
- Four opened from the site itself (Grape, utPLSQL, SAMtools, T3 Code): same file counts, same picture as the copies.
- **Scan** opens the scanner, **Blank copy** downloads the same file, and the downloaded copy takes a folder and lists what it will read (I did not press Scan in it).
- What the scene is drawn from is the same, byte for byte, as in the hand-made copies for 14 of the 17. Different: SAMtools (published 909 files over all time, by hand 2,801: the hand-made copy is the old one, before the test data was left out), T3 Code (other build), Prometheus (what 3 files use, among them web/ui/react-app/src/pages/graph/Graph.tsx, with the same engine: a small difference between two machines).
- 34 stories, 254 steps: none names something that is not there. 19 of 19 numbers that a story says of a file ("89 files use this one") are what the map has.
- Every past plays.

## Faults in all or many maps

1. **D makes buildings jump** (01, 02; sheet 1 against sheet 3). A building that was larger once is drawn smaller today; after D it stands at its largest size, its name on its roof, and D again does not take it back (measured in Requests: `share` stays 0.67, the wall's scale goes from 0.67 to 1.00). NVDA voices and uia, Brain Simulator python and workshop, bedtools workshop, utPLSQL core and workshop, Prometheus workshop, Requests requests, Grape workshop, libuv common.
2. **A link to a file does not open its 2D map** (12). `?scene=src/requests/compat.py`, a reload, and the page's own address all end before the ball, with no card and without the file's name in the path. The newer build (local ripgrep) does the same. The spec says `above` is what keeps one out of the 2D map.
3. **Light on empty ground on early days** (05, 06; sheet 9). The glow of today's packages stays where no building stands yet. Plain in T3 Code, NVDA, Brain Simulator, ripgrep, dbatools, utPLSQL, tSQLt, Prometheus, Online Boutique, Commons Lang, libuv; faint in others. Still there nine seconds later; the same by link, by story and by the Home key.
4. **"Parse error" printed over the functions** (03, 04). A long list of line numbers runs over the first rows and out of the card. SAMtools, libuv, Json.NET.
5. **C read in part**, drawn in the grey of files that nobody can read: SAMtools 128 of 306 .c, bedtools 23 of 48 .c, libuv 50 of 341 .c; also 43 of 1,834 PowerShell files in dbatools. Stories lead into them: SAMtools 6 of its 6 files, libuv 3 of 4, dbatools 1 of 5, Json.NET 1 of 7.
6. **Packages** (07; sheet 2).
   - Under the wrong building where the manifest lies at the root: Requests' urllib3, certifi, idna and charset_normalizer hang under "workshop, tools", and the library stands on nothing; the same for ripgrep's own (rg stands on 2), Prometheus' 122 Go modules, NVDA's.
   - Without a lock file they are marks of a few pixels: Requests, Commons Lang, Json.NET, BugNET. Roots one can see: T3 Code, NVDA, ripgrep, Prometheus (page), Online Boutique (currency, payment).
   - Grape has none at all, though its gemspec asks for six (rack, mustermann, dry-types, dry-configurable, activesupport, zeitwerk).
   - BugNET: twelve of thirteen buildings stand on "a file left out" (15). Online Boutique has it under frontend, checkout and catalog.
7. **Signs that cry wolf.** utPLSQL 322 amber (08): of the 151 it lists, all I read are methods of its own variables, PL/SQL's collections, or Oracle's packages and views. Commons Lang 147 red (09): at least 39 of the 40 it lists come from one old report, `lang2-lang3-clirr-report.html`.
8. **The card covers what a file uses** in the 2D map (11; sheet 7): NVDA, Brain Simulator, dbatools, utPLSQL, tSQLt, Prometheus, Json.NET, Commons Lang, Grape.
9. **Names on the opening board.** T3 Code: building "shared" has none (13), nor have the grounds YOUR-MACHINE and YOUR-SCREENS. No name for the ground: BugNET THE-SERVER, Brain Simulator THE-PROGRAM, Grape A-PROGRAM-WITH-GRAPE. utPLSQL "expectations" is written over a black building (14). Names never overlap names.
10. **Arriving on the wrong side** (17): libuv uv.h (used by 341) and utPLSQL ut.pks (used by 71) are reached from where not one of those lines can be seen; they are there after a turn.

## Front page against map

- SAMtools' picture is of an older map (10): bcftools-tests 1,724 files and htslib-tests 188, where the map has 20 and 68. T3 Code's second picture shows an older arrangement too.
- "C, Perl" for SAMtools: none of its 29 Perl files is read. T3 Code says TypeScript only; its 138 Kotlin and 121 Swift files are there, grey.
- "MIT" for SAMtools leaves out that HTSlib's cram folder is BSD; BCFtools is MIT or GPL.
- "MIT, (c) 2026 T3 Tools Inc.." has two full stops.
- The region names at the lower edge of several pictures are cut in half (sheet-front-pictures.jpg).
- Sizes, other languages and licences agree.

## Smaller

- NVDA uia, 40 files, is the smallest building of its board, half as wide as magnifier with 15 (16).
- tSQLt: five files say "Build+" of themselves, a mark for its build script (18). requests/__version__.py says of itself the letters of a drawing; SAMtools csq.c a list of wishes.
- How many files say what they do: NVDA 42 of 100, Requests 31, bedtools 28, ripgrep 24, SAMtools 19, Online Boutique 12, the rest under 10, Json.NET 5 files of 1,175.
- The first day of Requests and of Commons Lang holds no file: the board is empty and the bar says nothing came (sheet 9).
- Brain Simulator's story says "April 14, 2024" while the bar says April 11: the end of the week against its last change. T3 Code is told by the week as well.
- In three steps (bedtools 1-3, requests 1-2, grape 2-2) and in two of T3 Code in an earlier run the story took its own move for the reader's and showed the way back. The machine was very busy.
- At night a strong white beam goes from dbatools' commands to its tests (sheet 3).
- Largest buildings are tests in 7 of 17 (dbatools, utPLSQL, Requests, Json.NET, Commons Lang, Grape, libuv): all green.

## Not a fault, though it looked like one

- Specks and tiny nameless buildings on a past day (BugNET, Online Boutique) were the change still under way: gone a few seconds later. Sheet 8 has the later pictures.

## Times (rough; 20 processors with a load of 20 to 140, other work on the same card)

To the scene, quickest of two or three openings: Grape 3.8 s, most 4.5 to 8 s, utPLSQL 10.5, NVDA 12.8, T3 Code 18.3 (34 from the site). To the 2D map by the button: 3 to 5 s for most, T3 Code 14, tSQLt 17, Prometheus 27.
Playing ran at 6 to 41 frames a second, T3 Code and Prometheus slowest.

## Not checked

Sound; printing and export; the Knowledge Center and the reading view; phones and narrow windows; other browsers; a whole scan in the blank copy; playing to the end (eight seconds from the first day only); every text of every story against its project's real history; the eighteenth card (Live Documentation) behind its link.
