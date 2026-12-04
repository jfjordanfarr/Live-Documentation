# A large folder: where the scan's memory went, and what the page does

_Historical: measured and mended on 2026-12-04 by the builder `scale` (Claude Opus 5.5), from `1074dad90`, at root's brief. Every figure below was taken on the shared development machine (20 cores) while other builders worked, at load averages of 7 to 40; times are given with their load, and memory figures, which load does not move, are what the decisions rest on._

## The fault

The standing run's row `websitepanel-svn`, the whole Subversion export of WebsitePanel (45,252 files: a trunk beside three branches and seven releases, each a copy of about 4,000 files), ran out of heap at the command line's 2,048 MiB cap after about 630 s. The trunk alone finished in 50 s.

## 1. Where the heap went, by measurement

**Instrument.** [instruments/live.mjs](instruments/live.mjs), loaded into the generator, forces a full collection every 10 s and prints the live heap, so that the figure is what the scan holds, not what the collector let pile up; [instruments/run.sh](instruments/run.sh) runs the generator over a folder with it (stored form only, no leave-out). The sizes are the export's own folders, linked into scratch: the trunk (3,965 files); the trunk and `Branches/1.2.0` (8,230); the trunk and `Releases/1.0` and `1.0.1` (11,699); the trunk, the three branches and `Releases/1.0` (20,018); the whole (45,252).

**Before** (`1074dad90`, heap cap raised to 4 to 8 GiB so that every size finishes):

| Files | Largest live heap (MiB) | Live at the end | Array buffers | Peak resident | Time (load) |
| --- | --- | --- | --- | --- | --- |
| 3,965 | 254 | 208 | 52 | 609 | 74 s (7) |
| 8,230 | 484 | 403 | 65 | 865 | 166 s (11) |
| 11,699 | 646 | 532 | 81 | 1,075 | 282 s (14) |
| 20,018 | 1,122 | 908 | 133 | 1,603 | 843 s (24) |
| 45,252 | **2,471** | 1,986 | 261 | 3,198 | 2,050 s (25) |

**It is linear, not quadratic**: about 55 KB of live heap a file at every size (64, 59, 55, 56, 55). The brief's guess that something grows faster than the files was wrong; the scan simply held about 55 KB a file to the end, and 45,000 files of that is past 2 GiB.

**What held it**, read from heap snapshots of the trunk after the first pass ([instruments/heap.mjs](instruments/heap.mjs): self size by kind, the dominator tree, and the objects the root dominates grouped by shape). Of 344 MB in the snapshot (live heap and array buffers together):

| Holder | MB | Grows with |
| --- | --- | --- |
| The C# reader's facts of every file, kept from the first pass to the second (`factsCache`, `csharp.ts`): 2,040 objects | 112 | C# files |
| of which the name uses (`nameUses`) | 78.5 | |
| of which the peer member uses (`peerMemberUses`) | 19.3 | |
| The declared types and the symbol index's entries | about 25 | declarations |
| The run's reads (`workspaceFiles.ts`): every file's text, and the first 8,000 bytes of every file kept beside it | about 39, and the buffers | files |
| The stored-form collector's files, held as objects until the end (`storedFormSink.ts`), measured apart with [instruments/fpkheap.mts](instruments/fpkheap.mts) | 36 (104 at 11,699 files) | files |
| tree-sitter's WebAssembly memory, the TypeScript compiler, code | about 120 | nothing: fixed |

Read further: a file wrote each name in its scope **2.7 times over** (276,722 name uses, 102,426 distinct in their file and scope; 181,401 peer member uses, 50,273 distinct), and the identifiers were **659,579 strings for 26,054 names**; 37 of the 71 MB of strings were repeats of an equal string. The collector held **9 KB a file** as objects to write a stored form of **0.25 KB a file**. The run's reads kept a copy of each file's first 8,000 bytes, and the heads asked of files not read whole, for the one question the generator asks of them: whether the file is binary.

Nothing here is quadratic in the namesakes: at 8,230 files (two copies) every holder is twice the trunk's ([heap-8230-files-at-end.txt](heap-8230-files-at-end.txt)).

## 2. The mends, each at its cause

Three commits, each holding what is needed and nothing more; the stored form is the same, byte for byte, on every corpus compared (below).

1. **The stored form is written as the files come** (`storedFormSink.ts`, `generatorCore.ts`). The collector is told every path the run will hand it and writes each file once every path before it in the stored order has come or been passed over (a file the run could not map); it holds only those that came early, since the run's order (UTF-16) and the stored order (UTF-8) differ only for code points above U+FFFF against U+E000 to U+FFFF. A file it cannot place (a path given twice, which two names one normalized path collapses make) fails the finish, as the writer's refusal did before.
2. **A C# file's name uses are kept once in their scope, and each identifier once for the run** (`csharp.ts`). What the second pass draws from a file's uses is a set in the order first met, so a repeat drew nothing. This is a reader: root was to be told before it changed; it stands as a commit of its own to be taken or left.
3. **The reads keep each file's answer to the binary test, not its first 8,000 bytes** (`workspaceFiles.ts`: `isBinary` in place of `headOf`).

**After**, the same instrument:

| Files | Largest live heap (MiB) | Live at the end | Array buffers | Peak resident | Time (load) | Same bytes |
| --- | --- | --- | --- | --- | --- | --- |
| 3,965 | 153 (was 254) | 133 | 34 | 524 | 98 s (12) | yes |
| 8,230 | 284 (was 484) | 242 | 35 | 643 | 517 s (38) | yes |
| 11,699 | 364 (was 646) | 316 | 35 | 745 | 220 s (7) | yes |
| 20,018 | 606 (was 1,122) | 526 | 36 (was 133) | 1,064 | 333 s (7) | yes |
| 45,252 | **1,312** (was 2,471), mends 1 and 2 only, **under the 2,048 MiB cap** | 1,135 | 250 (the third mend not yet in) | 1,971 | 2,094 s (14 to 40) | yes |

The array buffers fall to the fixed 35 MB with the third mend, at every size. The whole export now finishes at the command line under the standing run's cap; the standing run's own figure with all three is below. The 8,230-file row ran at load 38, so its time says nothing.

**What it holds now**, per file at 8,230 files ([heap-8230-files-at-end.txt](heap-8230-files-at-end.txt); [heap-trunk-after-two-mends.txt](heap-trunk-after-two-mends.txt) for the trunk): the C# facts about 18 KB a C# file (77.6 MB for 4,207), of which name uses still 21 MB on the trunk; the text of every file, about 12 KB a file, held both by the run's reads and by strings the C# facts slice from it; the declared types and symbols. The fixed part is about 120 MB.

**Tried and set aside: releasing every text between the passes.** A trial that cleared the reads after the first pass ([the trial's figures](runs.txt), `s04alt`) held as much at its largest (174 MiB against 154): the texts stay reachable through strings the readers' facts slice from them (V8 keeps a slice of 13 characters or more as a view of its parent), and the second pass reads each file again anyway. Releasing text needs the readers' kept strings flattened first; not done.

## Compared on every corpus

[instruments/compare.sh](instruments/compare.sh) scans each corpus with the tree at `1074dad90` and with the mended tree, one after the other so that both meet the same load, with the standing run's own leave-out list and the 2,048 MiB cap, and compares the stored forms with `cmp`. The lines are in [compare.txt](compare.txt).

The mended tree was the working tree as it stood when each pair began: the first nine pairs ran with the first two mends, the rest with the third as well; the review's mend below changes no bytes.

- **The same bytes on all fifteen corpora compared** (every corpus of the standing run but the two of WebsitePanel, whose trunk and whole export are compared in the tables above; the row named `websitepanel-trunk` there scanned the whole export, the trunk's subfolder not being named, and was stopped once the whole export had been measured apart).
- **Live heap at the end** fell or held on every one: bitwarden-sql 750 to 259 MiB (its resident peak 1,414 to 911), DNN Platform 254 to 187, mojoPortal 240 to 155, Appleseed 132 to 111, BugNET 88 to 72, BlogEngine 77 to 68, Subtext 76 to 62; the small corpora the same within 1 MiB.
- **Peak resident memory** fell or moved within the collector's spread (the record of 2026-12-04's [service-proxies memory section](../service-proxies/README.md) found 660 to 930 MiB on one tree): mojoPortal 787 to 815 and dbatools 569 to 580 are the two that rose, both by less than that spread.
- **CPU time** within ±7 % on every corpus, each pair at one load; Subtext, 36 to 47 s at load 17, was run twice more at loads 6 and 4: 22.4 against 24.0 s, then 18.7 against 18.3. The large ones are faster: bitwarden-sql 234 to 203 s, DNN 298 to 283.

## The standing run, strict, with all three mends

`npm run proof:real-repositories -- --strict` from 14:59 to 15:16 UTC at `74976bb6e` (every mend and the review's), on a quiet machine (load 4 to 10): **exit 0, all seventeen corpora finished, `websitepanel-svn` among them: 535 s, peak 1,958 MiB resident, 45,247 files mapped**, under the run's 2,048 MiB heap cap that it ran out of this morning. Every line read by hand as in this morning's strict table (no false line drawn, no true line lost on any corpus; Appleseed's procedures 17 joined, 17 rightly joined to nothing, 38 known misses, none broken). Peaks against this morning's: DNN Platform 966 MiB (1,243), Appleseed 973 (1,107), mojoPortal 660 (1,003), the trunk 787. [The table as the run wrote it](standing-run-strict.md).

## The independent review

One reviewer of this builder's tier, given the code and the guarantee (the same bytes, nothing lost) and none of these measurements, built made cases (astral and private-use names across a section of 256 records, NULs at bytes 7,999 and 8,000, UTF-16 with and without a mark, C# repeats in partial halves, an unreadable file, a path the writer refuses, a doc write that fails after the file was added, `--include` and `--changed` runs in both modes), ran BlogEngine and two WebsitePanel folders, and fuzzed the new collector against the old one over 300 rounds (188 written, 112 refused, the same bytes or the same refusal in every round; a sabotaged collector failed 15 of 15). One finding changed an output: two files that one normalized path collapses (`src/a\b.ts` and `src/a/b.ts` on Linux) had failed the run at the end, and the streaming collector let it finish with the second named as unmapped. Mended: a file the collector cannot place is refused at the finish, as the writer's own refusal is (the message now names the path given twice); the fuzz, run again, 0 differing. The collapse itself is older, in the path's normalization, and not mended here. Its other findings: the writing progress now says the whole once (by design, its test says so), and `add` and `pass` could throw where they were typed to reject (mended with the same commit).

## 3. The page

[instruments/page.mjs](instruments/page.mjs) opens the built scanning page (`npm run live-docs:scanner`) in Chromium through the browser lane, gives it a folder through its folder input as the page's own tests do, starts the scan from the leave-out screen as proposed, and records each thing the page says, how long it stays, the longest task that held the page's own thread within it (the browser's long-task timing) and the renderer's resident memory. A saved scan is opened through the page's "open a saved scan" input, which reads it back and draws it by the same steps as "Opening Map..." after a scan (`hydrateStoredScan`, then the Explorer). All with the mended code.

| | Trunk (3,965), scanned | DNN Platform (10,948), scanned | DNN, saved scan opened | The whole export (45,247), saved scan opened |
| --- | --- | --- | --- | --- |
| Page loading, before anything can be done | 13 s, one task of **6.1 s** | 17 s, one task of **9.4 s** | 2.6 s, one task of 2.4 s | 3.6 s, one task of 3.2 s |
| Listing, then the leave-out screen | 3 s | 2 s | | |
| Reading File Text | 141 s, longest task 58 ms | 206 s, none | | |
| Connecting Files | 21 s, none | cut by the lane's five minutes at 6,716 of 10,776 | | |
| Saving | 0.1 s | | | |
| Opening Map (or opening the saved scan) | 8.8 s with the drawing, longest task **1.1 s** | | 5.1 s, longest task **2.0 s**, 5.1 s of long tasks | 29.3 s, longest task **16.7 s**, **29.2 s of long tasks** |
| The Explorer drawn and after | | | 5.6 s, longest 134 ms | 5.6 s, longest 53 ms |
| Renderer's peak resident memory | 703 MiB | 898 MiB when cut | 433 MiB | 917 MiB; page heap 290 MiB |

What a person sees: on the trunk, the page answers throughout the scan (the scan runs in its worker) and stops answering for about a second while the map opens. **On the whole export the page does not answer for 29 seconds after "Opening Map..."**, 16.7 of them in one task, with the words standing still. Measured at the command line with [instruments/hydrate.mts](instruments/hydrate.mts): reading the 6.5 MB stored form back takes 8.4 s and deriving the graph from it (`graphOf`) 23.8 s, and the graph as JSON is **318 MB** (DNN: 1.1 s, 2.4 s and 39 MB; the trunk: 0.7 s, 1.6 s and 25 MB). Both steps run on the page's thread (`stored-scan.ts`). The page's own loading, a task of 6 to 9 s on a loaded machine before the first screen answers, is the 8 MB page's script being compiled and run.

Not measured: a scan of the whole export in the page (it would take longer than the lane's five-minute hold; the scan of DNN was cut there), and the worker's own heap (Chromium gives a worker no `performance.memory`; the renderer's resident memory holds the page and its worker together).

## What was decided, and what is open

- The three mends above, at their causes. The C# one is the reader's and awaits root.
- **Open, for root and the owner: what the person is told before a scan this large.** At the command line the whole export now needs about 1.3 GB of heap and 2 GB resident. A tab on a weak machine holds the scan's worker and, at "Opening Map...", the page's graph of the whole (290 MB of the page's heap after opening). Whether the page should, at the leave-out screen, say that a folder of this many files may not fit and propose the folders to leave out (the screen already proposes folders), or say nothing and let it run, changes what a person is shown; the measurement says a weak machine with 4 GB would be at its edge.
- **Next, by size**: move the stored form's reading back and the graph's derivation off the page's thread (into the worker the scan already has, or into one for a saved scan), and find why the graph of the whole export is 318 MB from a stored form of 6.5 MB; then flatten the strings the readers keep, so that a file's text can be let go after its second pass.

## The second milestone

The same day's second brief, on the page: opening a large scan in slices, how long a scan takes in the page and why, the page's own start, and what a person could be told before a folder too large for their machine, with stills: [the-page.md](the-page.md).

## Run it again

From the repository root, with the corpora fetched by `npm run proof:real-repositories`: `instruments/run.sh <tree> <folder> <label> [heap MiB]` (each instrument's paths name the builder's scratch folder, as run); `node --max-old-space-size=24000 instruments/heap.mjs <snapshot> [MB] [depth]` with `SIGNATURE=0`, `FIELDS=<id>`, `SHAPES=1`, `DEDUPE=1` or `RETAINERS=<id>` for the readings above (a snapshot is written by `run.sh` with `SNAP_ON="Built symbol index"` or `SNAP_EXIT=<file>`); `node scripts/browser-lane.mjs --label <who> -- node instruments/page.mjs scan <folder> <label>` or `open <file.fpk> <label>`, with `TREE` naming the checkout whose `dist/scanner` is opened.
