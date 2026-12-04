# A large folder in the page: opening it, scanning it, the page's start, and what a person is told

_Historical: measured on 2026-12-04 by the builder `scale` (Claude Opus 5.5), the second milestone of [the large-folders record](README.md), from `9d341ff1c`, at root's brief. The machine was the shared one (20 cores) beside other builders; the browser was Playwright's Chromium, held to two or four cores (`taskset`, as `tests/e2e/browser-launch.ts` does under `LIVE_DOCS_BROWSER_CORES`) and, where said, its page's processor slowed four times (`Emulation.setCPUThrottlingRate`, which slows the page's thread and not a worker). Load moved times by up to half between holds, so each before and after was taken in one hold, one after the other, where a hold allowed; the whole export's two did not fit one hold of five minutes and were taken in two holds running back to back._

The stored forms opened were scanned at the command line from the code at `9d341ff1c` with each corpus's standing leave-out list: WebsitePanel's trunk (3,965 files, 1.0 MB), DNN Platform (10,750, 1.8 MB) and WebsitePanel's whole export (45,247, 6.5 MB). The page "before" is the scanning page built at `9d341ff1c`; "after" is the page built at the commits named below.

## 1. The page that does not answer while a large scan opens

**Before.** Opening a stored scan ran on the page's thread as two tasks: `readScan` (every section read back and checked) and `graphOf` (the graph), and the Explorer's projection of the graph (`explorerGraphOf`) ran inside the Explorer's first task after them. On the whole export, on two cores slowed four times, the longest of them held the page for **36 to 59 s** (two holds at different loads).

**Measured in Node** ([instruments/weight.mts](instruments/weight.mts), [instruments/slices.mts](instruments/slices.mts)):

| | Trunk | DNN | Whole export |
| --- | --- | --- | --- |
| `readScan` | 1.2 s | 1.3 s | 6.7 s |
| `graphOf` | 1.7 s | 2.1 s | 16.9 to 19.3 s |
| Live heap the graph holds | 35 MB | 68 MB | **383 MB** |
| The graph as JSON (its values) | 20 MB | 32 MB | 257 MB |
| A structured clone of it (what a worker's message to the page costs): size, write, read | 25 MB, 0.5 s, 0.7 s | 38 MB, 0.7 s, 0.9 s | 313 MB, 7.4 s, **15.3 s** |

**What the graph's weight is made of** (the whole export; shares of its values as JSON): 598,906 symbols (13 a file) and 236,099 edges. Each symbol's `source` (the path back to its file and a line) is **28 %**; the edges' `to` 9 %; the symbols' type references 8 %; the files' dependencies 7 %; the symbols' slugs 7 %, sections 6 % and names 5 %; edges' links 5 %; each file's `inbound` and `outbound` 5 % each. In memory the strings are shared from the stored form's table, so the weight is in the objects: about 600,000 symbol objects with their arrays, each copied out of the stored form for every file. **What the Explorer needs at once** is each file's path, kind, wires and its symbols' names (the cards and the unconnected rows count every symbol of every file at the first picture: `unconnectedSymbols` took 2.0 s of the first picture's 7.2 s, unslowed on two cores). **What it could ask for when a person looks**: a symbol's sections, type references and source, and a file's dependency lines and entries, which only a card or the detail panel opened on that file shows. **What is carried twice**: a file's links are in its `dependencies` and again in its `edges`, and every symbol carries its file's source path again. Making the graph's files lazy would change what every view is handed; it is a design for root, not built.

**Forks decided.**
- *Off the page's thread, or in slices on it?* In slices. A worker would hand the page the graph by a structured clone, whose reading back on the page's thread is 15.3 s on the whole export, against 16.9 s of `graphOf` it would spare: the page's work would be a copy instead of a derivation, and still one task. Slices give the page its turns with no copy.
- *How long a slice:* 50 ms, the work a page can do and still answer within a tenth of a second (RAIL). At 30 ms the turns cost the trunk 17.0 s where one task had taken 13.3 s.
- *The turn:* a message, not a timer: a timer nested many times waits 4 ms, and a browser runs a hidden tab's timers about once a second (the review below).

**The mend** (`a4c91497c`, `2ebc0d6d0`, and the review's `e05f749e4`):
- `readScan` takes an optional `step`, called after each section of records (`packages/stored-form/src/storedForm.ts`). The stored form is unchanged.
- `hydrateStoredScan` (`packages/explorer/src/client/stored-scan.ts`) builds `graphOf`'s graph file by file through `graphViewOf`, and the Explorer's projection through `explorerGraphInTurns`, taking a turn for the page each 50 ms and telling the page the work done of the whole, in files' worth.
- `explorerGraphOf` (`packages/explorer/src/shared/graph.ts`) is one generator with two drivers: the one it always was, and one that takes turns and keeps what it made for the next `explorerGraphOf` of the same graph, once.
- The progress view sets its words only when they change.

**After**, opening a saved scan in the page, the processor slowed four times: time from choosing the file to the Explorer, and the longest task.

| | Two cores, before | Two cores, after | Four cores, before | Four cores, after |
| --- | --- | --- | --- | --- |
| Trunk | 7.7 s, 2.9 s | 9.6 s, 2.3 s * | 6.7 s, 2.8 s | 6.4 s, **1.5 s** |
| DNN Platform | 10.7 s, 3.9 s | 9.0 s, 2.2 s * | 11.3 s, 4.1 s | 13.9 s, 4.2 s |
| Whole export | 74.1 s, 36.1 s | 68.6 s, **11.8 s** | 76.6 s, 36.5 s | 78.3 s, **21.5 s** |

\* with turns taken by a timer, before the review's mends; the rest with the code as committed. The lines are in [page-opening.txt](page-opening.txt).

**What is left is one task: the Explorer's first picture.** Profiled on the unminified page (whole export, two cores, unslowed, [instruments/openprof.mjs](instruments/openprof.mjs)), the one long task after the mend is `startExplorer`: the first render 2.8 s (of which the cards' `unconnectedSymbols` 2.0 s), `explorerGraphOf` 1.9 s (now made beforehand in turns), and collections 1.8 s. On DNN and the trunk it is the whole of the longest task (4.2 s and 1.5 s). The first render is the maps' and the cards' (other builders' today), so it is named here and not changed.

**An independent review** (one reviewer of this builder's tier, given the code and the guarantees, not these numbers) found the graph and the projection identical to the old ones on all three scans, refusals surfacing as before, and three faults, all mended in the review's commit: the progress bar fell from full to nothing when the reading ended; turns by timer would stretch to minutes in a hidden tab; the test of the projection's hand-over could not fail. It also found the design system's rule on the page's thread stale; corrected in the same commit.

## 2. How long a scan takes in the page, and why

At the same load, one after the other in one hold ([instruments/scan-compare.sh](instruments/scan-compare.sh)): the trunk at the command line **93.1 s** (with the command's start), in the page **85.7 s** from the scan's start to "Saving" (listing 2.3, Reading File Text 70.9, Connecting Files 12.4), every core given. **The page is not slower than the command line.** The 141 s of this morning's reading was the machine's load at the time, not the page.

On two cores, DNN Platform scanned whole in the page in **184 s** (Reading 116 s, Connecting 52 s), its page answering throughout (one task of 0.4 s while reading).

Where the time goes is the engine's own work, the same as Node's: profiled at the command line on the trunk, tree-sitter's parse and the readers' walks over its trees are about 70 % of the CPU (`readTree` inclusive 116 of 164 s, under load). Files are handed to the worker one by one through the page, and that hand-over is not where the time goes: the page and the command line take the same time.

**Sharing the reading among cores** is not built. What it would take: the first pass (each file parsed and its facts extracted) is independent file by file, but its results are kept for the second pass and joined in path order (the symbol index, the C# type table, the readers' caches). Several workers would each parse a share of the files and send their facts back as messages; the facts would have to be plain data that crosses a message (today some are classes and closures), and the join would have to give the same order and so the same bytes. What it would gain: on two cores at most about 1.7 times on the 70 % that is parsing, so about 40 % of the time; on four cores about 2 times. What it would cost: each worker starts its own grammars and TypeScript (about 100 MB of memory each, measured as fixed in the first milestone), on the weak machine whose memory is the other limit; and a second path through the first pass, against "one engine, one way of doing each thing". Root's to weigh.

## 3. The page's own start

On two cores slowed four times, the first screen answered **10.9 s** after the page was asked for, the whole in one task of **8.7 s** ([instruments/start.mjs](instruments/start.mjs), a trace of the page's thread): the HTML read (8 MB, of which the grammars, gzipped as base64, 2.2 MB) and, inside it, the one script: compiled in 2.5 s and run at its top in 4.1 s. Unslowed on all cores it is one task of 2.0 s; on two cores unslowed, 4.4 s.

**What is in it** ([instruments/bundle-weight.mts](instruments/bundle-weight.mts), and a profile of the unminified page): the script is 5.67 MB, of which **TypeScript 3.42 MB**, the Explorer 0.94 MB, three.js 0.57 MB and the engine 0.45 MB. Its run at the top is mostly the engine's modules starting (the scan worker's generator and the readers, 1.5 s; TypeScript's own start inside `processMark.ts`, which imports it, 0.7 to 1.2 s) and the Explorer's.

**What of it must happen before the folder is chosen: none of the engine.** The page's thread never runs a reader: the scan runs in a worker made from the same script. Splitting the page into the page's script and the worker's (the engine, carried as a non-executable block as the grammars are, and made into the worker from it) would take TypeScript, the readers and the generator out of the page's compile and start: about 3.9 of the 5.67 MB. A saved copy keeps the same script hash, since the page's own script is unchanged by a scan. Not built: it changes the page's build and its security policy's checks, and it is the next thing to do for the owner's first screen.

## 4. What a person is told before a folder too large for their machine

What the page knows, honestly, in Chromium: the folder's files and their sizes (from the folder input), the cores (`hardwareConcurrency`), the device's memory rounded (`deviceMemory`, here 32: Chromium's alone and coarse), and **the heap the browser gives a page** (`performance.memory.jsHeapSizeLimit`, here 3.76 GB; Chromium's alone). What a scan will need it can only estimate: about 29 KB of heap a file at the command line after the first milestone (1.3 GB for the whole export), plus the opened graph (383 MB more on the page's thread). And it knows exactly that the export holds **ten folders that repeat one tree** (`Branches/*` and `Releases/*` beside `Trunk`, 39,740 files).

The stills, each the real leave-out screen with the whole export chosen, the alternatives drawn into it for the picture ([instruments/stills.mjs](instruments/stills.mjs)):

- [a-today.png](stills/a-today.png): the screen as it is. "32,123 files will be read", and nothing of the machine. A person learns how large the folder is only after a long wait.
- [b-said-with-the-machine.png](stills/b-said-with-the-machine.png): the screen's own banner (where it says the ignore files it found) says "This folder may need more memory than this browser gives a page: about 1.3 GB of 3.8 GB.", with one choice, "Keep one copy: WebsitePanel/Trunk". It tells the most, in a sentence of ours, and rests on an estimate and on numbers only Chromium gives; in another browser it has nothing to compare with.
- [c-a-gauge.png](stills/c-a-gauge.png): a small gauge after the counts, filled to the estimate's share of the page's heap in the caution colour, the numbers behind a hover ("About 1.3 GB of the 3.8 GB this browser gives a page"), and the suggestion to keep one copy first among the screen's starting lists. Almost no words; but a gauge looks more exact than the estimate is, and a person who does not hover learns only that something is cautionary.
- [d-copies-only.png](stills/d-copies-only.png): only the suggestion: "Keep one copy: WebsitePanel/Trunk · 10 folders · 39,740 files left out", first among the starting lists. It says only what the page knows for certain, and nothing of the machine: on a folder that is large without copies it says nothing.

Which value paid: in **b**, "almost no words of our own" paid for "what was unread, left out or hidden is said". In **c**, the words are held back to a hover, and honesty pays a little: an estimate is drawn as a measure. In **d**, nothing is estimated and nothing is said of the machine; the warning is given up, and the person keeps only the remedy. Builder's recommendation, for the owner to judge by eye: **d** with **c**'s gauge, or **d** alone: copies are the shape of the owner's own repositories (a TFS checkout with its releases), and the page can be sure of them.

## Verified

Lint; `npm run build`; `npx tsc -p tests/tsconfig.json`; `npm run live-docs:generate` and its `--check`; the three audits; the unit cases of the Explorer, the stored form, the page scan, the layout lab and the link command (141 files, 1,853 cases, 9 expected failures); the page's browser cases (below). `npm run -s livedocs -- --check` could not run in this worktree: its child looks for `node_modules/tsx` at the worktree's root, which a worktree does not have; `npm run live-docs:generate -- --check` ran in its place and passed.

Browser cases through the lane, built first: `tests/e2e/scanner-page.spec.ts`, `scanner-progress.spec.ts` and `scanner-same-bytes.spec.ts`, 7 passed (the longest task from "Saving... (100%)" to the first picture 2.1 s, during "Opening Map...", within its bound); `tests/e2e/page-scan.spec.ts`, 58 passed in a second hold (a first hold of it with `scanner-answers.spec.ts` was cut by the five minutes, no case having failed); `scanner-answers.spec.ts`, 1 passed; `scripts/windows-proof/scanning-page.spec.ts`, 5 passed. The stored form is not written by anything changed here; the page-scan and same-bytes cases compare it whole.

## Not done

- The Explorer's first picture is still one task (18 to 21 s on the whole export slowed, 1.5 to 4.2 s on the trunk and DNN): the cards' and the maps' to slice.
- The page's start: the split of the page's script from the worker's, proposed above, not built.
- Sharing the reading among cores: what it would take, above; root's to weigh.
- The alternatives of section 4 are stills; none is built.
- From the brief's fifth item: the readers' kept strings flattened, and the two spellings of one path, not reached.
