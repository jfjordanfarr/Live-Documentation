# The scanning page's journey on three public repositories

Historical: a measurement of 2026-12-03, made by a builder (Claude Opus 5.5) for the root (Claude Fable 5.2), on the worktree reset to `1f1fd4b40`. It mends nothing. It answers the root's question for the December showing: what would stop it, in the order it would be met.

## What was walked

The page the owner will open, `dist/scanner/live-documentation-scanner.html` (7.67 MB, built by `npm run e2e:bundles` at that commit), opened from disk (`file://`) in Playwright's Chromium 149, headless, at 1,280 by 800. A folder was chosen as `tests/e2e/scanner-page.spec.ts` chooses one, `setInputFiles` on `#scanner-folder-input` (the page's **Choose Folder** button). Then, as a person would: the leave-out screen read as it opens, each of its offers taken and taken back with its own Undo, **Scan** pressed with the list as it opened (empty), the first 2D picture, Knowledge Sources, a search by a file's name and Enter (which pins the file), **3D**, **Save Copy → Save Filled HTML**, and the saved file opened again from disk in a fresh tab.

Three repositories from `scripts/real-repositories/corpora.json`, fetched anonymously and shallowly at their pinned commits by that run's own `fetchCorpus`, then copied without their `.git` folder, since the owner's TFS folders have none:

| Corpus | Commit | Files in the copy |
| --- | --- | ---: |
| DNN Platform | `9bc6b06f4f15` | 10,940 |
| dbatools | `067b215bf843` | 2,002 |
| tSQLt | `4a921d0dacfb` | 471 |

Each was walked twice: as this repository's browser suite launches the browser (`tests/e2e/browser-launch.ts`; WebGL drawn by the RTX 3090 through Direct3D 12), and as the weak machine: `LIVE_DOCS_BROWSER_RENDERER=software` and the processor slowed four times by `Emulation.setCPUThrottlingRate` on each tab. The page's own WebGL said:

- card: `ANGLE (Microsoft Corporation, D3D12 (NVIDIA GeForce RTX 3090), OpenGL ES 3.1)`
- weak: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`

Two more readings on the card. DNN's clone with its `.git` folder, the leave-out screen only. And **DNN with build output**: the copy without `.git`, plus what a TFS workspace of the owner's kind carries and a clone does not. That is 40 NuGet `<Id>.<Version>` folders in its `Packages/` (dlls, XML docs, `.nupkg`, `tools/*.ps1`, jQuery-like scripts, a `Loader.cs.pp`), and `bin/` and `obj/` beside 30 of its project files: 954 files in all, a constructed case, walked whole.

## How each number was read

[walk.mts](walk.mts) drove the page and wrote one `run.json` per run, kept trimmed in [runs/](runs/). [table.mjs](table.mjs) made [table.md](table.md), the same numbers as the table below with the runs as rows.

- **Times.** In the page, a `MutationObserver` installed before the page's own script stamps the first appearance of each screen and every change of the progress heading (`#scanner-progress-heading`), with its detail line from the later runs on. The stamps are on the page's clock, as milliseconds since the epoch. Steps the driver takes are timed on its own clock.
  - Stages are cut at the heading's changes. Listing runs from **Scan** pressed to the first "Reading File Text...". Indexing runs from there to the moment the count goes back to the start. Reading runs to the first "Saving...", and Saving to "Saving... (100%)". The first 2D picture is the first `#map-container .local-placed`.
  - DNN on the card kept only a sample of its headings (about every 13th), so its indexing and reading split is good to about 3 s.
- **The page not answering.** Long tasks of the main thread come from a `PerformanceObserver` of type `longtask`, buffered and installed before the page's script. The driver also sent a trivial `evaluate` every 500 ms and timed its round trip, which waits for the main thread as a click would: that is the "slowest answer" below.
- **Memory.**
  - The JS heap is `Runtime.getHeapUsage` (used size) from the DevTools protocol, once a second.
  - The browser's memory comes from `/proc`, every 500 ms, for every Chromium process descended from the driver. PSS (`smaps_rollup`), which counts a shared page once, is summed over all of them and taken separately for the renderer, which is the tab. The sum of their RSS counts shared pages in each process.
  - The samples were kept every 2 s, so a peak is good to about that.
- **3D frames a second.** `requestAnimationFrame` callbacks counted over 5 s, from 13 s after the press, with the searched file pinned.
- **Weak machine.** Slowing one fast core four times does not imitate a two-core VM's memory bandwidth, its disk, or Windows' software drawing (WARP rather than SwiftShader). Read the weak column as a lower bound on the cost.

## The table

Seconds unless marked.

| | DNN card | DNN weak | dbatools card | dbatools weak | tSQLt card | tSQLt weak | DNN with build output, card |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Files the leave-out screen says will be read, as it opens | 10,940 | 10,940 | 2,002 | 2,002 | 471 | 471 | 11,894 |
| Files mapped (the Explorer's stats line) | 10,776 | 10,776 | 1,977 | 1,977 | 465 | 465 | 11,730 |
| Folder chosen → leave-out screen ready | 5.4 | 12.9 | 0.8 | 3.0 | 0.2 | 0.8 | 5.2 |
| — of it, the page frozen in one task | 3.8 | 11.0 | 0.7 | 2.4 | 0.1 | 0.5 | 3.9 |
| Scan pressed → progress shown | 0.1 | 0.1 | 0.0 | 0.1 | 0.1 | 0.1 | 0.1 |
| Listing | 0.3 | 0.8 | 0.1 | 0.3 | 0.1 | 0.1 | 0.3 |
| Indexing (shown as "Reading File Text...") | 64.3 | 171.4 | 24.4 | 111.9 | 1.9 | 5.1 | 50.6 |
| Reading (the count starts again) | 28.5 | 96.2 | 1.7 | 7.9 | 0.7 | 2.0 | 27.3 |
| Saving | 1.4 | 5.3 | 0.3 | 1.5 | 0.1 | 0.2 | 1.7 |
| "Saving... (100%)" → first 2D picture | 2.2 | 9.2 | 0.5 | 3.7 | 0.3 | 1.1 | 2.9 |
| **Scan pressed → first 2D picture** | **96.7** | **283.0** | **26.9** | **125.3** | **3.0** | **8.6** | **82.8** |
| Progress line unchanged, longest stretch | 42.4 | 119.7 | 22.3 | 102.8 | 0.5 | 1.6 | 34.6 |
| Longest long task during the scan | 4.5 | 15.9 | 0.6 | 3.7 | 0.3 | 1.1 | 3.8 |
| Long tasks during the scan: count, total | 71, 24.1 | 197, 96.3 | 10, 3.2 | 44, 19.9 | 3, 0.6 | 7, 2.4 | 69, 20.9 |
| Probe answers slower than 1 s during the scan | 4 | 16 | 0 | 7 | 0 | 1 | 3 |
| Peak JS heap (MiB) | 450 | 349 | 137 | 143 | 43 | 43 | 383 |
| Peak tab PSS (MiB), the scanning tab | 1,401 | 1,102 | 625 | 514 | 512 | 410 | 1,390 |
| — during the scan alone | 867 | 880 | — | 424 | — | — | — |
| Peak PSS of all the browser's processes (MiB) | 1,718 | 1,393 | 892 | 746 | 725 | 623 | 1,712 |
| Peak RSS summed over them (MiB) | 2,007 | 1,648 | 1,199 | 1,004 | 994 | 881 | 2,002 |
| Search: results after the last key (ms) | 235 | 659 | 13 | 72 | 9 | 26 | 157 |
| Enter (pin) → picture settled | 3.3 | 7.9 | 10.1 | 35.5 | 2.2 | 6.5 | 2.8 |
| — longest freeze in search and pin | 1.1 | 4.5 | 4.0 | 16.4 | 1.2 | 4.8 | 0.8 |
| 3D pressed → canvas | 1.4 | 5.3 | 1.6 | 4.3 | 0.7 | 1.7 | 1.4 |
| 3D frames a second, file pinned | 24.7 | 3.7 | 29.1 | 3.7 | 58.8 | 8.1 | 24.7 |
| Filled copy (MiB) | 10.1 | 10.1 | 8.6 | 8.6 | 7.8 | 7.8 | 10.1 |
| Save Filled HTML pressed → download | 0.8 | 4.0 | 0.6 | 4.0 | 0.5 | 1.9 | 0.8 |
| Saved copy opened → first 2D picture | 3.4 | 14.6 | 2.7 | 7.2 | 2.1 | 9.2 | 3.9 |
| — longest freeze while it opens | 1.9 | 8.5 | 1.7 | 4.4 | 1.5 | 5.8 | 2.1 |
| — peak tab PSS (MiB) | 385 | 314 | 197 | 210 | 170 | 174 | 329 |
| Errors in the console or the page | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

For comparison, the command line on DNN takes 36.5 s and peaks near 1,370 MiB under Node ([2026-11-27](../../../../11/2026-11-27/Probes/real-repositories/README.md)). The page on the card takes 96.7 s, 2.6 times as long, and its tab peaks at 867 MiB during the scan.

Every weak run logged the same four warnings, none an error: `[.WebGL-…]GL Driver Message (OpenGL, Performance, GL_CLOSE_PATH_NV, High): GPU stall due to ReadPixels`, the fourth ending "(this message will no longer repeat)", all while 3D was drawn.

## What a person sees, stage by stage

**Choosing the folder.** In this walk the folder came in through the input, as **Choose Folder** gives it, so the browser's own folder dialog is not in it.

- After the choice, the welcome screen stays on screen and the page is frozen for 3.8 s (DNN, card) or 11.0 s (weak), with no sign that anything is happening.
- Where the time goes: the input's `change` handler builds the whole listing in one task (`createFileListAdapter` in `packages/explorer/src/client/scanner-ui.ts`).

**The leave-out screen** ([as DNN opens it](stills/dnn-leave-out-as-opened.jpg)). "10,940 files will be read · 0 files left out", "Nothing is left out.", and "Your list is empty. Start from a suggestion:", with two cards.

- **What these folders hold** proposes only `/Packages/` on DNN (1 file).
- On the copy with build output it proposes `bin/`, `obj/` and `/Packages/`: 955 files, among them 118 `.cs` from `obj/`, 22 `.js`, 4 `.ps1` and 316 `.dll` ([taken](stills/dnn-built-leave-out-proposals-taken.jpg)).
- So `bin`, `obj` and `packages` are recognised. They are only **proposed**: as the screen opens, every one of them will be read. A person who presses **Scan** straight away scans them, and that walk mapped 11,730 files where the same code holds 10,776.
- The banner "Found 26 .gitignore files in this folder" offers Use, Add and Ignore, and applies nothing until one is pressed. Use would leave out 26 files.
- **GitHub's Visual Studio list** would leave out 71 files on DNN and 1,025 on the copy with build output. On dbatools its badge says 37 of its 90 "look like your own code", because dbatools keeps its own code under `bin/`.
- With `.git` and without, the screen is the same but for one row, "Version control's own folder · 1 folder · 8 files · always". The counts read are the same: 10,940.
- "Will Be Read" lists `.sqldataprovider 299` among the kinds that will be read. Kinds a reader reads are set in bold, the rest plain, and nothing else says that 299 files will be listed and not read.

**The scan.** Listing is under a second, its count moving (0, 30, 2,247, 3,989, 6,101, 8,448 within 0.3 s on DNN).

- Then the heading reads "Reading File Text... (25/10,776)", with "Indexing symbols..." beneath and an empty bar. It stays exactly so for **42 s on the card and 2 min on the weak machine** ([the still](stills/dnn-weak-indexing-counter-still.jpg)). On dbatools it is "(1/1,977)" for 22 s and 1 min 43 s. The page answers meanwhile, at worst 4 s, but nothing on it moves.
- Then the count runs to 10,776 and **starts again from the beginning** under the same words, "Reading File Text... (1/10,776)": the indexing pass and the reading pass are both shown as "Reading File Text...".
- During the second pass the page freezes in long tasks: 71 of them on the card, the longest 4.5 s, and 197 on the weak machine, the longest 15.9 s. Their total is 96 s of the scan's 283 s.
- "Saving... (0%)" to "(100%)" moves smoothly. After "(100%)" the page holds still 2.2 s on the card and 9.2 s on the weak machine before the map appears.
- No error appeared in any run.

**The first 2D picture** ([DNN, weak](stills/dnn-weak-first-picture.jpg); [dbatools](stills/dbatools-first-picture.jpg)) is the scanned folder's top level as a grid.

- DNN's grid leads with `.github`, `Packages` (1 file), `Build`, and cards for `.editorconfig`, `global.json`, `gitversion.yml` and `DNN_Platform.build`.
- `DNN Platform`, which holds 7,713 of the 10,776 files, is a folder at the right edge. `Dnn.AdminExperience` (2,883) is beyond it, behind a "› 19" at the edge.
- dbatools' grid leads with `.claude`, `.devcontainer`, `.github`, `en-us`, `opt`, `private` and `xml`. Its `public/`, which holds the module's functions, is off screen behind "› 6".
- The first thing the colleagues would see is the repository's housekeeping, not its software.

**Knowledge Sources** ([DNN](stills/dnn-knowledge-sources.jpg)) is where the page says what it could not read.

- Under its reachability sections, far down the page, it says "Not read 1,501 · implementation 1,487", then a list of file names, then "No reader handles these kinds of file yet, so what reaches them, and what they reach, is unknown." The list mixes `.yml`, `.editorconfig` and the 299 `.SqlDataProvider` files.
- No count is given by kind. "By extension" near the top lists ".sqldataprovider 299" and ".vb 87" beside the kinds that were read.
- For dbatools it says "Not read 115" and for tSQLt "Not read 118".
- The same view's History row says "none computed; `npm run live-docs:history` computes it, then rebuild the bundle", with a Copy button: a command the person at the page has no way to run.

**Search and pin** ([dbatools pinned](stills/dbatools-weak-pinned.jpg)). Results came within 0.7 s in every run.

- Enter pins the file. On DNN the picture settled in 3.3 s on the card and 7.9 s on the weak machine.
- On dbatools, `Get-DbaDatabase.ps1` is tested and used by many files: the pinned picture has 223 cards. It took 10.1 s on the card and **35.5 s on the weak machine, 16.4 s of it in one frozen task**.

**3D** ([DNN, weak, pinned](stills/dnn-weak-3d-pinned.jpg)) draws in every run.

- With the pinned file it shows 11 of 8,712 files on DNN, at 24.7 frames a second on the card and 3.7 in software. dbatools also draws at 3.7 in software, and tSQLt at 8.1.
- The DNN tab's memory is highest after 3D and the pin, not during the scan: 1,401 MiB on the card.

**Save Copy.** The filled copy is 10.1 MB for DNN: the blank page's 7.67 MB and the scan (1.9 MB of stored form) in base64. Its download took 0.8 s on the card and 4.0 s on the weak machine.

- It opens again from disk with "Opened from a saved file — facts verified" and the same stats line.
- On the weak machine that took 14.6 s to the first picture, 8.5 s of it frozen on "Opening saved scan on your machine...".

## Stumbles, ranked by what would stop the showing first

1. **A packages folder scanned whole.** The leave-out screen recognises `bin/`, `obj/` and NuGet `packages/` folders, but leaves them in unless the person presses a suggestion.
   - The owner's TFS portion holds "over 100k files", most in committed `packages` folders. At the page's measured rate (283 s for 10,776 files on the weak machine), a solution folder whose packages are scanned would take tens of minutes and map NuGet's scripts and `obj/`'s generated `.cs` as if they were the owner's.
   - What a person sees: "N files will be read · 0 files left out", and a **Scan** button.
   - Likely cause: `enterLeaveOut` in `scanner-ui.ts` starts from the remembered list (empty), and `renderOffers` only offers `proposeStartingLines()`.
   - Not measured beyond the constructed 954 files.
2. **The progress line stands still for minutes, then counts twice.** What a person sees: "Reading File Text... (25/10,776) · Indexing symbols..." with an empty bar, unchanged for 2 min on the weak machine (1 min 43 s on dbatools), then a count to the end that starts again from 1.
   - On a shared screen that reads as a hang.
   - Likely causes:
     - The C# reader builds its type table over every `.cs` file on its first file (`buildTypeTable`, cached per scan in `tableCache`, `packages/engine/src/live-docs/adapters/csharp.ts`), and the PowerShell reader its workspace (`workspaces`, `powershell.ts`). Both run inside `buildWorkspaceIndexes` (`packages/engine/src/live-docs/discoveryCore.ts`), which reports progress only per file.
     - `formatScanProgress` (`scanner-ui.ts`) gives the "indexing" and "reading" phases the same words.
3. **The page freezes for up to 16 s at a time in the second pass.** The longest single freeze was 15.9 s on the weak machine; 96 s of the 283 were spent in long tasks.
   - Likely cause: the scan runs on the main thread (`runScanWorkflow` calls `runLiveDocs` directly; no worker), and the page is given back only when the host is asked for bytes (`withPeriodicYield`). The reading pass takes every file's bytes from the run's own reads, which the indexing pass already filled ("A run's reads: each file read once…", `packages/engine/src/tooling/workspaceFiles.ts`), so it never asks the host and never yields. One task then holds many files. On DNN with build output the long task began as the heading named MonacoEditor's `workerMain.js`, ahead of its 2.3 MB `editor.main.js` and 3.5 MB `tsWorker.js`.
4. **The first picture shows housekeeping.** DNN and dbatools open on dot-folders and configuration files, with the code itself at or past the right edge.
   - For a showing whose point is "what my software systems actually look like", the first screen would need to be steered by hand.
5. **A pin on a well-used file freezes the page.** dbatools' `Get-DbaDatabase.ps1` took 35.5 s on the weak machine, 16.4 s of it in one task.
   - The owner's PowerShell has such central functions too.
6. **What could not be read is not plain.** The page says "Not read 1,501" with a list of names, deep in Knowledge Sources.
   - Nothing on the leave-out screen or the map says which kinds were not read, or why. The 299 `.SqlDataProvider` files are counted as "will be read" and listed by extension beside the read kinds.
   - The owner's stated plan is to tell this in their own words, so the screen must say it.
7. **The frozen moments at both ends of a scan.** The welcome screen is frozen 11 s after a 10,940-file folder is chosen. The page holds still 9 s after "Saving... (100%)". A saved copy opens with an 8.5 s freeze.
   - Each is short beside the scan, but each looks like a hang.
8. **3D on a machine with no card** draws at about 4 frames a second even with 11 files shown.
   - It works, and it is no picture to turn round live.
9. **A command on the page.** Knowledge Sources asks for `npm run live-docs:history`, which the person at the page cannot run.

Memory is not among them. The largest tab measured was 1.4 GB, and all of the browser's processes together came to 1.7 GB by PSS, on 8 GB. For the owner's solutions after their packages are left out, that holds only if they are near DNN's size: nothing measured larger.

## What this walk could not measure

- **The Pick Folder button.** Chrome and Edge offer it first (`showDirectoryPicker`), and its dialog cannot be driven, so the lazy directory-handle path (`createDirectoryHandleAdapter`) went unwalked. Drag and drop went unwalked for the same reason.
- **The browser's own dialogs.** These are the folder dialog and, as recalled but not checked here, Chrome's confirmation before an input takes a whole folder, which speaks of "uploading" the files to the site. A headless run sees neither. Neither is the download prompt.
- **The owner's machine.** Windows, Edge, WARP rather than SwiftShader, a VM's two cores and disk, the 8 GB shared with everything else.
- **A folder of the owner's real scale with packages scanned whole.** Only the constructed 954 files were.
- **Each frozen task's file.** The task in the reading pass is attributed to a file only on the copy with build output: the first runs kept no detail line.
- **A difference left open.** Each corpus's stored form came out slightly larger on the weak run than on the card, with the same stats line: DNN 1,895,040 and 1,907,797 bytes; dbatools 732,383 and 739,459; tSQLt 97,330 and 98,127. Whether that is a recorded time or a difference of facts was not looked into.

## Repeating it

The corpora go into a folder of your own, by the standing run's `fetchCorpus`. Copy each without its `.git` folder. Build first (`npm run build`, then `npm run e2e:bundles`). Then run each walk through the lane:

```bash
node scripts/browser-lane.mjs --label road --max-seconds 1800 -- \
  npx tsx AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/scanning-page-journey/walk.mts \
  --folder <copy> --name dnn --out <run folder> --renderer software --throttle 4 --search Login.ascx.cs
```

The search words used were `Login.ascx.cs` (DNN), `Get-DbaDatabase.ps1` (dbatools) and `tSQLt.AssertEqualsTable.ssp.sql` (tSQLt). `--leave-out-only` stops after the leave-out screen. The copy with build output was made by a script kept in the builder's scratch folder and not committed; this README describes what it added. The DNN weak walk held the lane 409 s, DNN on the card 162 s, dbatools weak about 250 s, and the rest under 100 s each.

## The stills

- [dnn-leave-out-as-opened.jpg](stills/dnn-leave-out-as-opened.jpg): the leave-out screen as it opens on DNN, nothing left out.
- [dnn-built-leave-out-proposals-taken.jpg](stills/dnn-built-leave-out-proposals-taken.jpg): the copy with build output after "What these folders hold" is pressed: `bin/`, `obj/`, `/Packages/`, 955 files.
- [dnn-weak-indexing-counter-still.jpg](stills/dnn-weak-indexing-counter-still.jpg): what stays on screen for two minutes.
- [dnn-weak-first-picture.jpg](stills/dnn-weak-first-picture.jpg): DNN's first picture.
- [dbatools-first-picture.jpg](stills/dbatools-first-picture.jpg): dbatools' first picture.
- [dnn-knowledge-sources.jpg](stills/dnn-knowledge-sources.jpg): Knowledge Sources on DNN, with its History row's command.
- [dbatools-weak-pinned.jpg](stills/dbatools-weak-pinned.jpg): `Get-DbaDatabase.ps1` pinned, after its 35.5 s.
- [dnn-weak-3d-pinned.jpg](stills/dnn-weak-3d-pinned.jpg): DNN in 3D, in software, 11 of 8,712 files.

## Second milestone, the same day: the bytes, the oracle and the mend

Historical, added later on 2026-12-03 by the same builder at the root's word. It starts from `47b722932`, where the walk above was merged. The oracle is `e73e523cd` and the mend is `fdaed934d`.

### What a scan's bytes depend on

The walk above left one difference open: the stored form came out larger on the slowed run than on the card. [compare-bytes.mts](compare-bytes.mts) reads each `.fpk` as the module's own text form (`textOf`) and compares the lines. The scans compared:

- tSQLt and DNN, each scanned twice on the card and once slowed, all before the mend.
- tSQLt, dbatools and DNN after the mend, against those.

**The bytes differ every time, even between two scans on the card. With each file's `generatedAt` set aside, the text is identical line for line in every pair.**

- DNN: 95,785 lines, 10,776 of them different only in `generatedAt`.
- dbatools: 16,218 lines, 1,977 such.
- tSQLt: 5,312 lines, 465 such.

So the facts do not move with the machine's speed, and they do not move with the mend. What moves is a recorded time.

- **Where it is set:** each file's `generatedAt` is the clock when that file's doc was built (`timestampNow` in `packages/generator/src/generatorCore.ts`, carried by `storedFormSink.ts`), to the millisecond.
- **Why the slowed run is larger:** its times are further apart and compress less well.
- **What the specification says:** section 8 names the field (`[path,"file",layer,archetype|null,generatedAt|null]`). It does not say that the field is a clock, nor that two scans of one folder therefore never give the same bytes. That bears on "one byte form for one set of facts", and the choice is the root's.

### The oracle, before the mend

The oracle is [`tests/e2e/scanner-progress.spec.ts`](../../../../../../../tests/e2e/scanner-progress.spec.ts), run on a made folder ([`scanner-sample.ts`](../../../../../../../tests/e2e/scanner-sample.ts)). The folder is eight C# projects of 50 files and a PowerShell module of 250 functions, scanned with the processor slowed four times.

On the code before the mend all four cases failed:

1. The count went from 617 back to 1 under "Reading File Text...".
2. The progress stood still 15.8 s, from "Listing Files... (2)" to "Reading File Text... (1/662)".
3. One task took 7.8 s.
4. No "Listing Files..." appeared while the chosen folder was listed.

On the mend all four pass, together with `scanner-page.spec.ts` and `no-network.spec.ts` (15 cases in all).

- On the sample, the longest still stretch is 1.4 s and the longest task 1.4 s, both during "Opening Map...".
- Each bound is 3 s, twice the measured value or more.

### The mend

- **The engine gives a page its turn between files.**
  - `FileHost.pause` is optional and is the host's to offer. The engine calls it between one file and the next in four loops: the index pass (`buildWorkspaceIndexes`), the C# type table (`buildTypeTable`), the PowerShell workspace (`buildWorkspace`), and the mapping pass in `runLiveDocs`.
  - The page offers one function, `pageTurns` in `scanner-ui.ts`, which yields after 36 ms. The same function serves before each listing and read. It replaced `withPeriodicYield`.
  - The command line offers none, and the engine then awaits nothing.
- **The first pass counts the files whose text has been taken in**, whoever asks first (`ReadsWatch.onFirstRead` on the run's reads). The count therefore moves while the C# and PowerShell tables read every file of their language. Each event names the file.
- **The words live in one place, `SCAN_WORDS`:**
  - "Listing Files... (n)", "Reading File Text... (n/N)" and "Saving... (n%)" are the owner's.
  - "Connecting Files... (n/N)" for the second pass and "Opening Map..." for reading the stored form back and drawing the Explorer are the root's, and the owner's to change.
- **One bar runs across the whole scan** (`SCAN_BAR`). Its shares are DNN's slowed stage times: listing 0–1, reading 1–61, connecting 61–95, saving 95–97, opening 97–100.
- **A chosen folder is listed in turns under "Listing Files... (n)".**
- **The stored form is read back in two steps,** each followed by a turn (`hydrateStoredScan`'s `step`). This applies both after a scan and when a saved copy opens.
- **One unit test changed:** `storedFormSink.test.ts` now expects the first pass's count to start at 0 and rise one file at a time.

### Before and after, slowed four times, in software

The "before" runs are the walk above (`runs/dnn-weak.json`, `runs/dbatools-weak.json`). The "after" runs are in [after-mend/](after-mend/), and they stop at the first picture. Four other builders were using the machine throughout.

The longest still stretch here is counted from Scan pressed to the first picture. The walk above counted from the folder's choice, and for these rows the two agree.

| | DNN before | DNN after | dbatools before | dbatools after |
| --- | ---: | ---: | ---: | ---: |
| Longest still stretch of the progress line (s) | 119.7 | 7.3 | 102.8 | 1.9 |
| Longest task in the scan (s) | 15.9 | 5.2 | 3.7 | 1.2 |
| Long tasks in the scan, total (s) | 96.3 | 48.1 | 19.9 | 5.3 |
| Probe answers slower than 1 s | 16 | 9 | 7 | 2 |
| Scan pressed → first picture (s) | 283.0 | 285.9 | 125.3 | 81.4 |
| Files mapped, stats line | 10,776 files, 38,600 references, 6,560 dependencies outside the scan | the same | 1,977 files, 7,577 references, 945 dependencies outside the scan | the same |
| Stored form, `generatedAt` aside | — | identical to the card's before | — | identical to the card's before |

- **DNN's longest still stretch after the mend (7.3 s)** is from "Opening Map..." to the first picture. Inside the scan the longest is 5.2 s.
- **The longest task left is one file:** MonacoEditor's `editor.main.js`, 2.3 MB of bundled script, read in the "Connecting Files..." pass.
  - A slowed scan before the mend, run during this milestone ([its record](after-mend/dnn-weak-before-bytes-run.json)), timed it at 8.2 s, and the 3.5 MB `tsWorker.js` at 6.9 s.
  - Before the mend, those two and the files around them were one task of 21.4 s.
- **The wait between the folder's choice and the first sign of work is still 11 s on DNN slowed.** That task runs before the page's own `change` handler: it is the browser making 10,940 `File` objects for the input. "Listing Files..." now covers what follows. The page cannot shorten the browser's own part on this path. The Pick Folder path walks the folder lazily through a directory handle and does not build a `FileList`; it was not walked.
- **The command line on DNN,** with `npm run proof:real-repositories -- --only dnn-platform` on this shared machine: before the mend 70.3 s and 59.8 s; after it 95.9 s (beside the integration tests), 67.7 s and 71.5 s. Peaks were 1,202 to 1,441 MiB. That is within the machine's noise today. With no `pause` from Node the engine awaits nothing new; the only new cost is a set lookup per first read.

## Third milestone, the same day: the same bytes, the drag road, and the owner's scale

Historical, added later on 2026-12-03 by the same builder at the root's word, from `f5e16cfda`. The oracle is `0cce51656` and the mend is `0c07741d0`.

### The same folder, the same bytes

- **The oracle.** Two cases compare two stored forms byte for byte.
  - [`tests/e2e/scanner-same-bytes.spec.ts`](../../../../../../../tests/e2e/scanner-same-bytes.spec.ts) scans the estate sample twice in the page. Before the mend it gave 5,605 and 5,604 bytes.
  - [`tests/integration/live-docs/stored-form-same-bytes.test.ts`](../../../../../../../tests/integration/live-docs/stored-form-same-bytes.test.ts) runs `--stored-form-only` twice. Before the mend it gave 7,578 and 7,596 bytes.
  - Both failed before the mend and pass after it.
- **The mend.** Where no earlier doc gives a time (`generatorCore.ts`, the stored-form-only branch), a file now carries no `generatedAt`. The Markdown road is untouched: there a file's time is its earlier doc's, kept until the doc changes. Section 8 of [the specification](../../../../../../../.mdmd/layer-3/stored-form.mdmd.md) now says what the field is and when it is absent.
- **What the two readers of the field show then:**
  - The detail panel (`renderNodeMetadata`) shows no Generated row: no row, rather than an empty label.
  - Knowledge Sources (`sources-facts.ts`, then `sources-view.ts`) shows "Generated: unknown".
- **Where a time of the whole scan would go, if the format gains one after the showing.** A head line after `scanner` in section 8, which would be a field of `ScanHead`. It is not added.

### The History row

In an Explorer the scanning page filled, either by its own scan or by a copy it saved, Knowledge Sources' History row now reads: "none: a scan made in this page reads the folder's files, not its version history". It offers no command and no Copy button.

- **Why that is true:** the page's host has no version-control port (`FileHost.git` is absent in a page), so the scan never reads history. And nobody at the page can run a command.
- **What changed:** the panel takes `scannedInPage` from the Explorer's mount (`index.ts`: `mountOptions.scan` is present). This is a one-line change to a file not named as mine, since the panel cannot know otherwise.
- **Its case** is in `scanner-same-bytes.spec.ts`.

### The road the owner will take

The protocol's own drag gives the page a real handle on a folder on disk. Three `Input.dispatchDragEvent` calls (enter, over, drop) whose `files` name the folder hand the page's drop a `FileSystemDirectoryHandle`:

- the wrapped `getAsFileSystemHandle` answered `directory`;
- the page reports "Walked lazily".

That is the lazy walk Pick Folder also takes (`createDirectoryHandleAdapter`), on the disk's own folder, and no handle is made up in script. [drag-probe.mts](drag-probe.mts) is the first try, and the walk takes this road with `--road drag`.

Seen on that road:

- The leave-out screen is shown about 50 ms after the drop.
- Its line counts from the first moment, though in folders, not files: "Listing Files... (1,146 folders)", "(2,143 folders)", and on.
- The page answers throughout.

### The folder of the owner's scale

[make-scale-folder.mjs](make-scale-folder.mjs) has the shape of 2026-11-21's: DNN without `.git` and its `.gitignore` files; `bin` and `obj` beside all 82 projects; NuGet `packages` folders, 600 packages at the top and 80 in each of the first 45 projects; NuGet's `.tfignore` in 15 of them. 103,534 files.

It differs in one way: the files hold content, since the scan reads them. Binaries are random bytes; XML docs, MSBuild files and transforms are as such files are; `install.ps1` and `init.ps1` are real PowerShell; one package in twenty carries a 1,200-function script. That adds 196 MB.

The table ([table-scale.md](table-scale.md), from [table-scale.mjs](table-scale.mjs); records in [runs-scale/](runs-scale/)) is the following.

All four rows came by the drag road. They are DNN on the card, and the scale folder three ways: on the card with "What these folders hold" taken; slowed with it taken; and slowed with the list untouched.

| | DNN, card | Scale, card, suggestion taken | Scale, slowed, suggestion taken | Scale, slowed, untouched |
| --- | ---: | ---: | ---: | ---: |
| Files the screen says will be read | 10,940 | 103,534 | 103,534 | 103,534 |
| Drop → leave-out screen shown (s) | 0.1 | 0.1 | 0.1 | 0.2 |
| Drop → leave-out screen ready (s) | 2.9 | 56.9 | 164.9 | 424.1 |
| — longest task meanwhile (s) | 0.2 | 0.4 | 1.7 | 3.2 |
| Browser PSS / tab PSS before Scan (MiB) | 522 / 240 | 2,303 / 1,167 | 2,093 / 1,040 | 2,126 / 1,065 |
| "What these folders hold" → answer (s) | 0.0 | 0.0 | 1.7 | — |
| With it: will be read, left out | 10,939, 1 | 10,928, 92,606 | 10,928, 92,606 | — |
| One typed line (`*.png`) → answer (s) | — | 0.6 | — | — |
| Scan pressed → first picture (s) | 96.9 | 80.2 | 314.2 | not reached in 600 s |
| Longest still stretch in the scan (s) | 2.8 | 2.4 | 7.5 | 291.8, "Listing Files... (0)" |
| Longest task in the scan (s) | 1.5 | 1.4 | 5.2 | 3.2 |
| Browser PSS / tab PSS in the scan (MiB) | 1,361 / 994 | 2,983 / 1,727 | 2,771 / 1,604 | 3,524 / 1,818 |
| Peak JS heap (MiB) | 414 | 449 | 439 | 229 (to where it stopped) |
| Stats line | 10,776 files, 38,600 references | 10,764 files, 38,600 references | 10,764 files, 38,600 references | — |

Notes on the rows:

- **The slowed scale run with the suggestion taken was meant to be untouched.** The walk pressed the page's Undo too soon: Undo stays disabled until the page has answered the offer, which on 103,534 files slowed takes seconds. So that scan ran with the offer taken. The walk's `--untouched` now presses no offer, and the last column was run with it.
- **The untouched scan, slowed, in 600 s:**
  - 450 s of "Listing Files...". For its first 292 s the count stood at "(0)"; then it ran to the end in about 160 s.
  - 150 s of "Reading File Text..." reached 9,891 of 99,250 files, at a settled rate of 3,943 files a minute. Those were DNN's own `.cs` files; the packages' files come later in path order and were not reached.
  - At that rate the first pass alone would need about 25 minutes more, and the second pass and saving follow it. This is an extrapolation from 150 s of the first pass, not a measurement to the end.
  - At that point all the browser's processes held 3.5 GB by PSS.
- **The two slowed runs of the same folder by the same road took 165 s and 424 s to the leave-out screen.** The machine was shared by six other builders throughout, and I did not find a cause in the page for the difference.
- **Not measured:**
  - the input road at this scale, on the card or slowed;
  - DNN slowed by the drag road;
  - the progress cases' bounds with the machine idle, which never happened today;
  - the input road's comparison at scale. Its frozen choice was 3.8 s on the card and 11 s slowed at 10,940 files. At ten times the files that wait is in the browser itself, before any code of ours, and was not measured.
- **The command line on DNN** (`npm run proof:real-repositories -- --only dnn-platform`) took 150.6 s and 86.6 s, the machine's load average between 8 and 15 on 20 threads. Earlier today it took between 59.8 s and 95.9 s.
  - This milestone's mend cannot touch that run's road. It changes only the branch where no Markdown is read or written (`--stored-form-only` and the page); the run writes Markdown.

### What would stop the showing at this size, in the order met

1. **The input road (Choose Folder).** Each file of the folder becomes a `File` in the browser before any code of ours runs. At 10,940 files that was 3.8 s on the card and 11 s slowed, with nothing on the screen. At 103,534 it was not measured. The drag road and Pick Folder avoid it: the screen is up in 0.1 s.
2. **The leave-out screen's listing.** It takes 57 s on the card, and 165 s or 424 s slowed. Its count moves from the first moment, but it counts folders ("Listing Files... (3,450 folders)", under the owner's words for files), and nothing says how many there will be.
3. **Memory before anything is scanned.** The leave-out screen alone brings the browser to 2.1 to 2.3 GB by PSS on this folder. With an untouched list, the scan reached 3.5 GB in its first pass. That is 8 GB shared with Windows and everything else.
4. **An untouched list.** The scan's own listing showed "Listing Files... (0)" for almost 5 minutes, slowed. Then it read at about 3,900 files a minute: by that rate, the better part of an hour before a picture. With the suggestion taken, the same folder was a picture in 80 s on the card and 314 s slowed. The suggestion answers in under 2 s even slowed.
5. **One file's parse** is still up to 5 s slowed, as before.

## Fourth milestone, the same day: the folder listed once, counted in files, faster and lighter

Historical, added later on 2026-12-03 by the same builder at the root's word, from `d02023e0e`. The oracle is `7452f1700` and the mend `b53cc5d17`.

### The oracle

[`tests/e2e/scanner-listing.spec.ts`](../../../../../../../tests/e2e/scanner-listing.spec.ts) drops a folder by the browser's own drag. The folder is made by `makeScaleShapedSample` in [`scanner-sample.ts`](../../../../../../../tests/e2e/scanner-sample.ts): C# and PowerShell beside committed NuGet `packages` folders, `bin` and `obj`, images, and `.SqlDataProvider` scripts. It has the scale folder's shape at about a twentieth of its packages, which is honest because listing, counting and holding depend on how folders and files nest, and that is kept.

Before the mend:

- **One listing.** It failed: 2,188 listings were asked of the handles for 547 folders. The leave-out screen listed the folder once, and the scan's own walks listed it again several times.
- **Words.** It failed: the line said "Listing Files... (n folders)".
- **Three things apart.** It failed: images and unread kinds were counted as "will be read".
- **Generated row.** It failed: "Generated: unknown" was shown.
- **Weight.** This case was rewritten after its first run. Its first form, the JS heap, passed before the mend: 439 bytes a file on 20,000 files. The heap holds little of what costs, so it now reads the PSS of all the browser's processes. That form was run only on the mend. The evidence of the cost before is the heap reading below.

### Where the 2 GB was

[heap-at-leave-out.mjs](heap-at-leave-out.mjs) drops the scale folder, waits for the leave-out screen, collects garbage, and reads each of the browser's processes' PSS and a heap snapshot by kind. All on the card:

| At the leave-out screen, 103,534 files, nothing left out | Before | No handle a file | And a folder's handle only until it is listed |
| --- | ---: | ---: | ---: |
| Browser process PSS (MiB) | 959 | 623 | 84 |
| Tab (renderer) PSS (MiB) | 1,004 | 702 | 263 |
| JS heap (MiB) | 81 | 78 | 76 |
| `FileSystemFileHandle` objects in the heap | 103,534 | 0 | 0 |
| `FileSystemDirectoryHandle` objects in the heap | 64,504 | 64,504 | 0 |

The cost was the handles: about 3 KB each in the browser's own process and about 3 KB each in the tab, outside the JS heap, where the snapshot's own count of them shows only about 100 bytes each. A handle was kept for every file and every folder.

Now:

- No file keeps a handle; a file is found from the top by its folders' names when it is read.
- A folder keeps its handle only until it is listed, and the last 64 folders found are kept for the next file.
- Nothing else changed in what the screen holds: the leave-out model's per-file records and the path strings are the rest of the 76 MiB of heap.

### Faster

[listing-at-once.mjs](listing-at-once.mjs) is a page of its own, with nothing of the product in it. It walks a dropped folder with 1, 4, 8 or 16 folders asked at once:

| Folder | Machine | 1 | 4 | 8 | 16 |
| --- | --- | ---: | ---: | ---: | ---: |
| DNN, 2,254 folders | card (two rounds) | 2.4 / 2.5 s | 0.82 / 0.85 s | 0.65 / 0.64 s | 0.57 / 0.60 s |
| DNN | CPU ×4 | 3.7 s | 1.6 s | 1.7 s | 1.6 s |
| Scale, 64,504 folders | card | 66.9 s | 19.5 s | 13.9 s | 14.0 s |

- **The page asks 8 at once.** That is `LISTING_AT_ONCE` in `scanner-ui.ts`. It asks one level ahead, for the subfolders of a folder a walk asked for.
- **The scale folder slowed was not measured by this probe.**
- **The order of what is listed does not change what a scan writes.** Each folder's names are sorted, and the walks ask in their own order. The same-bytes cases hold it.

### What the mend is

All in `scanner-ui.ts`, plus one line of `sources-view.ts` and the stylesheet:

- **One listing.** The directory-handle adapter keeps each folder's listing, and the leave-out screen's walk and the scan's walks are answered from it.
  - What a single listing gets wrong: a file added after the listing is not scanned, and one deleted since fails as a file the scan could not map. The scan is of the folder the person saw on the leave-out screen, which I take to be right.
- **The count.** Each adapter counts the files its listing has found. The screen's line says `SCAN_WORDS.listing(n)` from the first moment, on every road.
- **Three things apart** on the leave-out screen:
  - The totals read, for example, "15,696 files will be read · 85,505 not read · 2,333 with nothing to read · 0 files left out". The last two are faded, and each has its reason as a title.
  - Folders count what will be read, with the rest faded beside it.
  - Kinds come read first, then not read, then nothing to read, the last two faded and labelled.
  - Bold for read kinds is gone; the irrelevant is faded instead.
  - The words are `KEPT_WORDS`, one place, so the owner's "Not Scanned" or "Scan Skipped" is one edit.
- **Knowledge Sources** shows no Generated row where no file carries a time.

### Said, not built

**Could the leave-out screen be used before the listing ends?** Yes, and it would buy more than any speed of listing.

- **Why it works.** "What these folders hold" is decided folder by folder. A `packages` folder is known by its own listing (a `repositories.config`, or NuGet's `<Id>.<Version>` folders), and `bin` and `obj` by the project file beside them. So the suggestions can be offered from the folders seen so far, and grow as the listing goes.
- **What it buys.** A person who takes the suggestion while the listing runs stops the walk from entering what it leaves out. On the scale folder, 92,606 of the 103,534 files lie in such folders, and most of its 64,504 folders with them.
- **What it costs.** The screen's counts change while the person reads them, with "so far" said beside each. An Undo then has to put back what the walk skipped. The model's walk (`evaluateLeaveOut` in `leaveOutModel.ts`, not one of my files) would have to yield its partial result and take a list change mid-walk.

**What the worker's day would buy now.** The listing is the browser's work behind `await`, not the page's thread, so a worker would not make it faster and would not hold less: the handles and the listing are held wherever the walk runs. What it would still buy is what it bought before: the scan's longest single file's parse off the page's thread, 5.2 s slowed on DNN (MonacoEditor's `editor.main.js`). The two costs the owner meets first at their scale, the listing and the memory, are this milestone's and not the worker's.

### Verified, and not

**Passed on the mend:**

| Check | Result |
| --- | --- |
| `npm run lint` | clean |
| `npm run build` | passes |
| `npx tsc -p tests/tsconfig.json` | clean |
| Unit tests | 4,252 passed, 9 expected to fail, on this worktree's own `npm ci` |
| Integration tests | 592 of 592 |
| Scanner's browser cases | 19 of 20, then the listing cases alone 4 of 4 |

The browser cases were the listing, same-bytes, scanner-page, no-network and progress cases. The one that failed asked for a kind the list had not yet shown, on its second page; the case now opens the later pages.

**Not run:**

- **The before-and-after walks at scale and DNN slowed by the drag road.** One builder's hold of 2,700 s stood ahead of them, and I stopped them rather than leave them waiting after this hand-back. The listing's time on the card at scale is the probe's 13.9 s, not the product's walk.
- **`tests/page-scan`.** It builds the engine's own page and does not load `scanner-ui.ts`, the only product code changed here besides `sources-view.ts` and the stylesheet.

## Fifth milestone, the same evening: the walks after the mend, and the leave-out screen looked at

Historical, added on 2026-12-03 by the same builder at the root's word, from `10ea92c6a`. Nothing in the product changed in this milestone. The walk gained `--strip <files>` (four stills while a folder is listed) and a reading of the leave-out screen's contrast. [count-early-suggestion.mjs](count-early-suggestion.mjs) counts what an early suggestion would spare.

The machine was shared with five other builders throughout. Its load average reached 21 on 20 threads during the slowed walk.

### The walks, beside the third milestone's

All by the drag road; the "before" column is the third milestone's walk at `0c07741d0`.

| | Before | After |
| --- | ---: | ---: |
| DNN, card: drop → leave-out ready | 2.9 s | 3.5 s |
| DNN, card: scan → first picture, suggestion taken | 96.9 s | 176.2 s |
| Scale, card: drop → leave-out ready | 56.9 s | 29.9 s |
| Scale, card: suggestion → answer; one typed line → answer | 0.0 s; 0.6 s | 0.0 s; 0.6 s |
| Scale, card: scan → first picture, suggestion taken | 80.2 s | 118.5 s |
| Scale, slowed: drop → leave-out ready | 164.9 s and 424.1 s | 110.6 s |
| Scale, slowed: suggestion → answer | 1.7 s | 1.7 s |
| Scale, slowed: scan → first picture, suggestion taken | 314.2 s | not reached in 700 s: 10,723 of 10,764 through the first pass |

The scans took longer after the mend in every walk. See the comparison below.

### The leave-out screen looked at

The stills, at 1280×800, JPEG at quality 90:

- [m5-dnn-leave-out.jpg](stills/m5-dnn-leave-out.jpg): DNN as the screen opens.
  - The totals read "6,797 files will be read · 1,810 not read · 2,333 with nothing to read · 0 files left out". The first is bold white; the middle two are grey and plainly softer, still readable.
  - "By folder" puts "+3,101" beside "4,735" in a dim grey I read with effort.
  - `.github`, which has nothing read, is faded in name and count.
  - "By kind" shows only read kinds on its first page (.cs, .js, .jsx, .css, .html, .ascx, .ts, .csproj, .json). The faded kinds are on later pages, below the column's fold, so none is in this picture.
- [m5-dnn-leave-out-suggestion-taken.jpg](stills/m5-dnn-leave-out-suggestion-taken.jpg): the same after "What these folders hold": `/Packages/`, one file left out.
- [m5-scale-leave-out.jpg](stills/m5-scale-leave-out.jpg): the scale folder as the screen opens.
  - "15,696 files will be read · 85,505 not read · 2,333 with nothing to read".
  - "packages 1,231 +12,000": the 1,231 read are the packages' `install.ps1`, `init.ps1` and scripts.
- [m5-scale-leave-out-suggestion-taken.jpg](stills/m5-scale-leave-out-suggestion-taken.jpg): with the suggestion taken.
  - "6,796 files will be read · 1,799 not read · 2,333 with nothing to read · 92,606 files left out".
  - The Left Out column's kinds end in a faded ".dll 37,812".

The contrast, as the browser computes the colours: the text's colour, its alpha times every opacity up to the page, laid over the first background colour behind it, then WCAG's ratio.

| Words | Seen as, over | Ratio | Size |
| --- | --- | ---: | ---: |
| "6,797 files will be read" | white over `rgb(31, 31, 34)` | 16.4 | 13 px |
| "· 1,810 not read" (opacity 0.55) | `rgb(126, 126, 128)` over `rgb(31, 31, 34)` | 4.06 | 13 px |
| "+3,101" in By folder (opacity 0.55 on the muted grey) | `rgb(94, 94, 94)` over `rgb(30, 30, 30)` | 2.58 | 12 px |
| ".cs" in By kind, read | `rgb(228, 228, 228)` | 13.1 | 12 px |

- **The totals' faded words** are at 4.06:1, just under WCAG AA's 4.5:1 for text of that size. They are readable, with a little effort.
- **The folders' "+n"** is at 2.58:1. That is a faded word a person reads with effort: the fade is applied on top of a grey that was already the muted one.
- **The faded kinds** were not measured. None was on the first page of the kinds in any walk.
- **At a glance**, which kinds will be read is plain, since the first page holds only read kinds. That a list of not-read kinds exists further down is not.

### What a person sees while the folder is listed (scale, slowed)

- [m5-scale-listing-1-first.jpg](stills/m5-scale-listing-1-first.jpg), 0.8 s after the drop: "Listing Files... (40)". The three columns stand empty, and Scan is already offered.
- [m5-scale-listing-2-quarter.jpg](stills/m5-scale-listing-2-quarter.jpg), 37.9 s: "Listing Files... (25,955)".
- [m5-scale-listing-3-half.jpg](stills/m5-scale-listing-3-half.jpg), 64.1 s: about half.
- [m5-scale-listing-4-ready.jpg](stills/m5-scale-listing-4-ready.jpg), 110.6 s: the screen ready.

The only sign of work is that one grey line at the top, in the totals' size. There is no bar, and nothing says how many files there will be, so "a quarter" is known only to the walk. Whether Scan pressed during the listing does what a person would expect was not tried.

### The leave-out screen before the listing ends: its size

[count-early-suggestion.mjs](count-early-suggestion.mjs) reads the scale folder by the evidence rules of `proposeLines`.

- **What the suggestion would spare.** A walk that had "What these folders hold" taken would never enter 62,043 of its 64,504 folders (96.2 %), holding 92,606 of its 103,534 files. On DNN it would spare nothing (one file).
- **What that is worth.** Drop to ready is 29.9 s on the card and 110.6 s slowed. If the listing's time goes with the folders listed, the suggestion taken early would bring the slowed wait towards a few seconds once the packages folders are seen. That holds only if the suggestion is offered as soon as the first `packages` and `bin` folders are listed, which in path order comes early.
- **Against the bar.** 110.6 s is over the minute root set, so by that rule it does not wait until after the showing. It is root's to weigh, with the costs said in the fourth milestone.

### Is the slower scan the mend's, or the machine's?

DNN was scanned by the drag road on the card twice, back to back under the same load: once with the page as it was before the fourth milestone (built from `d02023e0e`'s `scanner-ui.ts`) and once with the page at `10ea92c6a`.

| | Before the fourth milestone | At `10ea92c6a` |
| --- | ---: | ---: |
| Drop → leave-out ready | 4.7 s | 1.8 s |
| Scan: listing again, to "Reading File Text..." | 10.7 s | 0.3 s |
| "Reading File Text..." pass | 87.1 s | 82.5 s |
| "Connecting Files..." pass | 39.8 s | 52.0 s |
| Scan → first picture | 141.9 s | 139.9 s |

- **The scan as a whole is not slower.** The day's slow walks were the machine's load.
- **The mend did shift where time goes.** The listing no longer done twice saves about 10 s. The "Connecting Files..." pass is about 12 s slower, which I take to be asking the browser for a file's handle each time a file's first bytes or text are read, now that no handle is kept a file. That is the price of the 0.66 GB the file handles cost. It could be won back for the files a reader will read, which are a sixth of the scale folder, if it is worth a measure.
- **One pair only.** The second pair was stopped to free the lane.

### Not walked

The scale folder untouched, on the card and slowed, and DNN slowed by the drag road, were stopped in the queue after an hour and a half. Their before is the third milestone's table.

## Sixth milestone, the same evening: a scan in the page names nothing it left out

Historical, added on 2026-12-03 by the same builder at the root's word, from `02fdfdc6b`. The oracle is `105248f8a` and the mend `4af063968`. The owner's decision (Turns 9 and 11): "if it was deliberately excluded, we shouldn't even include its name. We could include the _number_ of excluded files".

### The sixth milestone's oracle

[`tests/e2e/scanner-left-out-names.spec.ts`](../../../../../../../tests/e2e/scanner-left-out-names.spec.ts) uses the engine builder's planted-names folder. The folder is dropped on the page by the browser's own drag, given the fixture's leave-out list, and scanned. Every planted name is then searched for, without regard to case:

- **in every view:** the 2D map, with `App/main.ts` pinned; its reader; the search's rows for "CanaryAlpha"; Knowledge Sources; the 3D map;
- **in what is saved:** the saved copy, the saved scan's bytes and its text form, and the saved copy opened again;
- **the list's own lines** are searched for in those saved bytes.

Before the mend it failed in two places:

- The saved copy carried the list's text in its scan-meta block, and with it `zzleftout` and `zzcasefold`.
- Knowledge Sources said nothing of what the scan left out.

### The sixth milestone's mend

- **The list's text no longer goes into a saved copy.** `leaveOutList` is gone from `EmbeddedScanMeta` and `ScannerEmbeddedMeta`. The session that scanned holds the list in memory, and "Save Leave-Out List" is offered only there and on the leave-out screen. A copy saved before today opens as before; its old `leaveOutList` is ignored and never written again. Nothing else read the field: a saved copy's New Scan starts a blank page, and the remembered list is the browser's own storage.
- **The scan's record (`ScanHead.leftOut`) holds counts only.**
  - A fixed rule's detail is "3 folders" where it was their paths.
  - Each rule gives the files it left out where they were counted. Folders left out whole without ever being listed get an entry of their own: "leave-out list, folders not looked inside".
- **The record reaches Knowledge Sources** through `StaticExplorerData.leftOut`, from `hydrateStoredScan`, and one line of `index.ts`. It is shown as "Left out by the list · 17 files left out", beside the engine builder's "Left out · 11 connections to files left out, from 4 files". The words are `scanLeftOutWords` in `panels/sources-facts.ts`.
- **A scan made on the command line passes no such record.** To build it: `scripts/live-docs/generate.ts` would hand `runLiveDocs` the counts that discovery's leave-out already knows, as the page hands it `storedForm.leftOut`. Not built.

### Looked at

- [m6-reader-main-ts.jpg](stills/m6-reader-main-ts.jpg): `App/main.ts` pinned with its reader open. Under Dependencies stand "zzsecret/Kept.ts · kept" and then "4 connections to files left out". No left-out path is shown.
- [m6-knowledge-sources.jpg](stills/m6-knowledge-sources.jpg): "This bundle" with "Left out · 11 connections to files left out, from 4 files", then History, then "Left out by the list · 17 files left out". The two "Left out" rows are a row apart, with History between them; they might sit together.
- [m6-dnn-leave-out-unsupported-kinds.jpg](stills/m6-dnn-leave-out-unsupported-kinds.jpg): DNN's kinds opened past the read ones. `.less`, `.sqldataprovider`, `.txt` and the rest are in the muted colour, each with "unsupported" before its count. The totals read "6,797 files will be read · 1,810 unsupported · 2,333 with nothing to read".
- [m6-scan-pressed-while-listing.jpg](stills/m6-scan-pressed-while-listing.jpg): Scan pressed on DNN, slowed, one second after the drop, at "Listing Files... (1,190)".

### Contrast after the mend

Each faded word and count is now one colour, the muted one, with no opacity laid on it. The read count stands in the normal colour beside it. As the browser computes them, on DNN:

| Words | Ratio |
| --- | ---: |
| "6,797 files will be read" | 16.4 : 1 |
| "· 1,810 unsupported" | 5.35 : 1 (was 4.06) |
| a folder's read count, "4,735" | 13.1 : 1 |
| its "+3,101" | 5.43 : 1 (was 2.58) |
| a faded folder's name (`.github`) | 5.43 : 1 |
| a read kind (`.cs`) | 13.1 : 1 |
| an unsupported kind (`.less`) and its label | 5.43 : 1 |
| a kind with nothing to read (`.png`) | 5.43 : 1 |

### Scan pressed while the folder is listed

Scan stands enabled from the first moment. Pressed at "Listing Files... (1,190)" on DNN slowed, the page went straight to scanning:

- It used the list as it stood, here empty, so nothing was left out.
- Its own walk went on listing, "Listing Files... (0)" to "(3,378)", then reading.
- The leave-out screen's walk was dropped unfinished. So the scan's record of what it left out would be empty even had the list held lines: Knowledge Sources would then say nothing was left out where something was.
- Nothing was changed. What I would propose: Scan waits, disabled, until the listing has been read once, with "Listing Files... (n)" beside it. Or Scan pressed early waits for the listing and then scans, the screen saying so. The second keeps the person's press.

### The foot's line

"Walked lazily · 2,254 folder listings · 2923 ms" told a builder how the listing went: the road, the listings asked, the time. Nobody at the page needs it. It is now the leave-out screen's `data-timings` attribute, read by the walk, and the foot keeps only the page's two promises.

## Seventh milestone, the same evening: the leave-out screen used before its walk ends

Historical, added on 2026-12-03 by the same builder at root's word, from `df7c365ab`. Counts are in folder listings and files, never seconds, beside other builders' load.

### The seventh milestone: Scan pressed while the folder is listed, mended

Root ruled as proposed: the press is kept. Scan pressed before the walk under the list as it stands has ended now:

- stands pressed (`aria-pressed="true"`);
- says "Listing Files... (n)" on the totals line;
- starts the scan at the walk's end, from that walk (`scanner-ui.ts`, `scanWaiting`, `settledResult`).

The case, `tests/e2e/scanner-scan-while-listing.spec.ts`, works as follows:

- It gives the page a remembered list (`packages/`, `bin/`, `obj/`) and slows every folder listing by 40 ms.
- It presses Scan at once, then compares the saved scan's `left-out` rows and Knowledge Sources' rows with the same list scanned after the listing ended. They are equal, and it passes.

It was not seen failing before the mend. Its one run on the old bundle waited 417 s for the lane, while I had edited the sources; the suite then refused bundles older than them. The fault it holds is the one recorded under the sixth milestone above.

### The seventh milestone: Knowledge Sources' order, and the counts' locale

What the scan left out now stands first, then the connections to files left out, then Generated and History (`panels/sources-view.ts`).

The Explorer writes its counts in the browser's locale: 30 sites use `toLocaleString()`, against 7 that use "en-US". The scanning page now does the same, so it no longer writes "en-US" anywhere.

### The seventh milestone: the model answers in parts

`session.evaluate({ onPartial, partialEveryMs })` hands the walk so far, at most every `partialEveryMs` (default 250 ms; the page asks 400). Each part:

- is a copy, never changed after;
- carries `ended: false`;
- holds what the walk has so far: kept files, the kept folders' counts summed so far, the groups, the totals.

The walk's end carries `ended: true`.

An edit while the walk goes needed no new machinery. An edit starts a new walk that supersedes the old one. The folder cache keeps every listing made, so the new walk decides afresh the folders already listed, in memory, and lists only what it now enters. A folder the list now leaves out whole is never entered; a folder an undo brings back is entered.

### The seventh milestone's oracle: an equivalence

The case is in `leaveOutModel.test.ts`, "ends a walk edited while it goes as the whole walk run with the list as it then stands".

It runs 150 seeded made trees:

- folders up to four deep, with names in more than one case;
- 1 to 6 edits, each made inside a folder's listing at random (a line added or removed, undo, redo, case folded or not);
- every walk answering in parts after every folder.

At the end it compares the edited walk with a fresh session's whole walk under the final list. Equal:

- kept files and the kept folder tree with its counts;
- notes and ignore files found;
- every line and rule's files, own code and folders left out;
- the totals read.

One difference is allowed, and checked rather than merely allowed. A folder the edited walk had listed whole before the list left it out is counted by the made tree's own count, where the whole walk says it did not look inside. Files left out, kinds and "not looked inside" are checked to differ by exactly those folders. The case asserts that such folders were met.

Every part must be the start of what follows it. Its counts only grow, and its tree's count equals its kept files. Over 1,000 parts were checked.

Seen failing on a cut wrong on purpose: a folder any earlier walk had left out was never entered again. Seed 35, after an undo brought `docs/` back, kept 76 files where the whole walk keeps 79. The case was reverted to the correct model and passes.

The allowed difference is a fork, decided here. A walk that listed a folder before the person left it out knows its count, and the screen and the scan's record say it: "5 files left out" where the list entered first says "not looked inside". Forgetting what was listed would make the page say less than it knows; both are true. `summarizeLeftOut` is a function of the evaluation alone, so its record follows the groups the case holds. It is not called by the engine's case, which cannot import the page.

### The seventh milestone: the screen drawn while the walk goes

The page draws each part (`renderLeaveOut(part)`), except while Scan waits.

**The form of a count still growing:** every count leans, set in italic, and the totals line keeps "Listing Files... (n)" at its head until the walk ends. Then the italic and the words go. `data-walk="going"`/`"ended"` on the screen marks it, and `data-timings` is written only at the end.

**The suggestions:** "What these folders hold" is drawn from the first part. It is proposed over the folders listed so far, and its numbers grow. The card never vanishes or moves, since it stands whenever the list is empty, and a press takes the lines proposed at that moment.

The browser case, `tests/e2e/scanner-leave-out-early.spec.ts`, runs on the scale-shaped sample with each listing slowed by 40 ms. It takes "What these folders hold" as soon as it proposes a line, while the walk goes. Folder listings asked of the handles:

| Walk | Listings |
| --- | --- |
| Left alone | 547 |
| Suggestion taken early | 100 |
| List entered before the drop | 45 |

The final counts:

- Taken early: "128 files will be read · 8 unsupported · 12 with nothing to read · 5 files left out · 11 folders not looked inside".
- Entered first: the same kept counts, then "0 files left out · 13 folders not looked inside".

The difference is exactly the allowed one: two folders, 5 files.

### The seventh milestone's fork, ruled by root in two halves

Root ruled the allowed difference the same evening.

- **The screen** may say what it happens to know. A folder it listed whole before the list left it out keeps its count there.
- **The saved scan** may not depend on what the person did on the way. The same folder and the same list must give the same saved scan, whenever Scan was pressed and whatever was typed and undone before. This morning's question of the same folder giving different bytes on a slower machine is the same question.

Written during the gate's quiet window, to be run after it:

- `asWalkedWhole(group, lazy)` in `leaveOutModel.ts` gives a rule's counts as the whole walk with the list as it stands would. Over a folder listed on demand, those are its files left out one by one, and its folders left out whole as not looked inside. Over a folder listed ahead, every walk knows every count.
- `summarizeLeftOut` now writes only that.
- The equivalence case now asserts `asWalkedWhole` equal for every rule, with no difference allowed. Since it also asserts that folders listed before the list left them out were met, the old record would fail it.
- A small case holds both kinds of source.
- `scanner-leave-out-early.spec.ts` now scans both walks and expects the two saved scans to be the same bytes, their `left-out` rows included. The byte comparison sits there rather than in `scanner-same-bytes.spec.ts`, since the walk edited on the way is that case's own.

### The seventh milestone's timing walks, on a quiet machine

Walked from 23:03 to 23:38 UTC, with the cards, procedures and pins builders held by root. The cameras builder took one 2-minute hold between two walks, and one build beside them. Each walk's load is the one-minute load average at its start and end, the walk's own browser included. All went by the drag road, with `walk.mts`, on the page at `bb3b1d799`, and the records are in [runs-m7](runs-m7/).

Since this milestone the screen is drawn while its walk goes, so `walk.mts` takes "ready" to be the walk's end (`data-walk="ended"`). It also marks the first part drawn, and gains `--strip-at`, `--take-early` and `--count-handles`.

| Walk | Load, start → end | First part drawn | Drop → walk's end | Long tasks in the walk |
| --- | --- | ---: | ---: | --- |
| Scale, card, untouched | 3.0 → 4.1 | 0.5 s | 45.5 s | 59, 20.5 s in all, longest 0.8 s |
| Scale, slowed four times, untouched | 4.1 → 1.3 | 0.7 s | 184.6 s | 128, 132.7 s in all, longest 2.2 s |
| DNN, slowed, untouched | 1.3 → 2.1 | 0.8 s | 5.5 s | |
| Scale, slowed, suggestion taken early | 3.4 → 1.2 | 0.7 s | 8.2 s | |
| Scale, slowed, untouched, after the mend below | 7.1 → 3.3 | 0.7 s | 107.7 s | 30, 26.1 s in all, longest 3.1 s |

The fifth milestone's walks, which drew no parts, were 29.9 s on the card and 110.6 s slowed, beside load.

**The parts cost too much, and are mended.** Drawn every 400 ms whatever they cost, the parts made the walk 1.5 times as long on the card and 1.7 times slowed. Their work grows with the folder: the whole screen drawn again, the two suggestions' previews over every folder listed, and the kept tree copied.

The model now waits, before the next part, at least four times what the last one cost (`PART_COST_SHARE`), so parts take at most a fifth of the walk. Walked again slowed, beside heavier load (7.1 at its start): 107.7 s, long tasks 26.1 s in all. The first part still comes at 0.7 s. The longest task left, 3.1 s slowed, is the walk's final render.

**The suggestion taken early, at the owner's scale.**

- "What these folders hold" offered three lines (`bin/`, `obj/`, `packages/`) 1.4 s after the drop, at "Listing Files... (1,369)". Taken then, the walk ended 8.2 s after the drop, against 184.6 s left alone.
- The screen then says "21 files left out · 208 folders not looked inside" ([still](stills/m7-scale-x4-taken-early-ready.jpg)): two of the 210 folders left out whole had been listed before the suggestion was taken. The saved scan records all 210 as not looked inside, as root ruled.
- Scanned: scan pressed → first picture 325.0 s for 10,750 files. That was listing 1.1 s, reading 193.3 s, connecting 118.4 s, then saving and opening 12.5 s. The browser peaked at 1,217 MiB.
- The fifth milestone's same walk, beside load, had not reached the picture in 700 s.
- The longest task, 5.5 s, fell in "Connecting Files...": the page does not answer for that long, slowed four times. It is the engine's connecting pass, and is not mended here.

**The scan untouched.** The first walk of the slowed scale scan left the list untouched, so the page scanned all 99,250 files, packages included. Its hold's 900 s cap cut it at "Reading File Text..." ([its record](runs-m7/scale-x4-scan/run.json)). That walk was mine to get wrong: the fifth milestone's scan had the suggestion taken.

**DNN, and the strip of the screen while it lists** (slowed four times):

- Untouched, at [1 s](stills/m7-dnn-x4-untouched-01s.jpg), [3 s](stills/m7-dnn-x4-untouched-03s.jpg), [10 s](stills/m7-dnn-x4-untouched-10s.jpg) and [the end](stills/m7-dnn-x4-untouched-end.jpg). The 30 s still is the same as the end.
- With the suggestion taken early, at [1 s](stills/m7-dnn-x4-early-01s.jpg) and [3 s](stills/m7-dnn-x4-early-03s.jpg).
- At 1 s and 3 s the totals read "Listing Files... (7,235) · 4,405 files will be read · ...", with every count in italic: the totals, the Will Be Read column's and the suggestions' numbers. At the end the words and the italic go.
- On DNN, "What these folders hold" proposes its one line, `/Packages/` (1 file), only once the walk has ended (5.5 s). So "taken early" changes nothing there; the scale folder above is where it matters.
- What I see: the italic is quiet but visible, and the line's head says why once. Two things move while the walk goes.
  - The folder rows re-sort as their counts grow: "Dnn.AdminExperience" arrives and pushes rows down, so a row can move under the pointer.
  - The ignore-file banner's count grows ("Found 11 .gitignore files" becomes 26).

  Neither is mended. Both are for root's eye with the italic.

**The handle question** (DNN, card, load 2.0 → 1.9). Scan pressed → first picture took 84.2 s: reading 50.5 s, connecting 30.4 s.

- The page asked the browser for 10,880 file handles, one a file and never twice. Their time sums to 7.8 s.
- Finding those files from the top took 3,823 folder handles, summing to 9.6 s.
- Opening the files (`getFile`) took 10,880 calls, summing to 7.5 s.
- Sums of calls that may overlap are an upper bound. So the "Connecting Files..." pass asks for no handle again. The fifth milestone's guess was wrong: what that pass gained came from elsewhere.
- What no longer keeping a handle per file costs is at most the 17.4 s of handle lookups in an 84.2 s scan. The folder lookups are the larger part, and a larger cache of recent folders (64 now) would win most of it back without keeping a handle per file.

### Not done in the seventh milestone

- The strip was first deferred: the DNN clone had gone with the scratch folder at the sixth milestone's end, and the gate's quiet window came before it could be taken again. It was walked after the gate, above, and is for root's and the owner's eye.
- Suggestions stay stable across parts only because the card stands. The lines a press takes are those of that moment.
- The folder rows that re-sort under the pointer while the walk goes, and the 5.5 s task in the slowed scan's "Connecting Files...", are seen and not mended.

## 2026-12-04: rows that hold their places while the folder is listed

Historical, added on 2026-12-04 by the listing builder (Claude Opus 5.5) for root, from `2b6ea2b3e`. The oracle is `8028d4855`; the mend follows it.

### The fault, measured

Root found it on the built page the evening before: "The folder rows re-sort as their counts grow, so a row can move under your pointer, and each row has a control that leaves its folder out." Measured on the page at `2b6ea2b3e`, three faults stood behind it, not one:

- **Rows moved.** Each part of the walk sorted Will Be Read's folders and kinds, and Left Out's blocks and lines, by counts that grow as the walk goes. On the scale-shaped sample (`makeScaleShapedSample`, every folder listing slowed 60 ms), with the hand away from the lists, 65 buttons moved between two parts of one walk.
- **A press held across a part was lost.** Each part drew every list afresh, so the button a press began on was gone when it ended: a mouse press aimed at `Contoso.Part0`'s "Leave out" with a part drawn while the hand travelled and another while the button was held down left out nothing.
- **Keyboard focus was lost at every part,** for the same reason: a button reached by Tab was replaced at the next part, and Enter then pressed nothing.

### What the mend does

All in `scanner-ui.ts`, and one rule of the stylesheet.

- **The lists are drawn into the rows already on screen** (`drawInto`): a row stands for its folder, kind, line or block by a key, and a part changes its counts in place. A button stays the same button from one part to the next, so a press held down and a keyboard's focus both survive a part.
- **Each list keeps the order its rows were first drawn in** (`inPlace`) while the walk goes, and while the hand is on its column: the pointer over it, or the keyboard's focus in it. A new row comes after the rows already drawn; only counts change.
- **Will Be Read shows a folder's row as soon as its parent is listed,** by name as a file explorer orders them (case aside, numbers by value), faded and with no count until the walk reaches it. So no folder's row comes in among the rows drawn, the whole top level of the folder is on screen from the first part, and a folder can be left out before the walk enters it.
- **A list takes its order by size, largest first, once the walk has ended and the hand is away** (`holdFor`); its rows glide there in 240 ms (`drawGliding`, none under reduced motion). With the hand on the column at the walk's end, the order waits for it to leave.
- **A change of height above the row under the pointer is taken up by scrolling its column** (`keepUnderHand`): a name that wraps, the found-files banner shown, the totals line wrapping.
- **Will Be Read's counts keep their room** (`.scanner-will-read .scanner-counts`, 7 em, figures of one width), so a name beside a count does not wrap anew when its count arrives.

### The alternatives weighed

| How rows keep their places | What it holds | What it costs |
| --- | --- | --- |
| Hold each list's drawn order while the walk goes and while the hand is on its column; by size at the end, gliding (built) | A press aimed from anywhere lands, mouse and keys; the size order the screen had, once there is one | One reorder at the walk's end, seen as motion; while the walk goes, the order is by name, not size |
| Hold only while the hand is on the column (re-sort freely otherwise) | A press from a hand already resting in the list | A row read from elsewhere moves while the hand travels to it: the case's mouse press fails this way |
| Freeze the column under the hand entirely, counts too | The same, simplest | The list stops growing while the person reads it, which is when they want it to |
| Name order always, size shown only by the counts | Nothing ever reorders | Changes what the screen shows after the walk: the largest folders are no longer first, and the owner's `packages` is found by reading, not at the top |
| Keep the drawn order forever, appending | Nothing ever reorders | After the walk the order is the walk's accident: neither by name nor by size |

The first is built. The fourth is the one a product choice would turn on, and is root's and the owner's: it is a smaller rule ("nothing ever moves"), at the cost of the size order.

### The scan's longest silence, and its cause

Yesterday's slowed scan at the owner's scale left the page unanswering for 5.5 s inside "Connecting Files...". The engine has given a page its turn between one file and the next since the third milestone, so the silence is one file: MonacoEditor's `editor.main.js` (2.3 MB), as the second milestone found.

- **Where the time goes in one file.** A minified TypeScript compiler (3.6 MB, made by esbuild from `node_modules/typescript/lib/typescript.js`) scanned alone by the command line, under `--cpu-prof`: 8.8 s of 17.3 s inside `ts.createSourceFile`, of which 7.5 s in the mapping pass's `analyzeSourceFile` and 5.0 s in the index pass. Each parse is one synchronous call, and alone it took 9.7 to 11.6 s on this machine at a load average of 45. Nothing inside it can give a turn.
- **So the mend is the thread, not the turns.** The scan now runs in a worker (`scan-worker.ts`), made from the page's own script as a `blob:` URL (the page's policy has allowed `worker-src blob:` since it was written). The worker runs `runLiveDocs` and asks the page for every folder's entries, every file's bytes and first bytes, and every grammar; the page answers from the same host it used to hand the engine, so the engine is handed the same answers. The page's thread only answers the worker and draws the progress.
- **The page's script runs in the worker unchanged but for its entry.** Checked before the browser was free by running the built script in a Node context with a worker's globals and no document ([worker-sim](#repeating-the-days-checks)): the only module that touched the page at load was `index.ts` (its error handler and the Explorer's boot), now guarded, and the entry branches on `document`.
- **The same answers give the same facts.** The protocol run offline on `tests/integration/fixtures/powershell-compendium` (copied outside the repository) gave a stored form whose text is line for line the command line's `--stored-form-only` of the same copy: 162 lines, 9 files.
- **The engine's turns are gone.** No host offers `FileHost.pause` now: the four loops that called it and `WorkspaceReads.pause` are removed, and `FileHost`'s comment says why.

### Repeating the day's checks

- **The rows.** `tests/e2e/scanner-rows-hold.spec.ts` through the lane. To see it fail on a page kept from before a mend, name the kept page in `LIVE_DOCS_SCANNER_HTML` (read by `tests/e2e/scanner-drop.ts`) and run the spec with a configuration that has no bundle check, since the suite's own refuses bundles older than the client's sources.
- **The worker, without a browser.** `node worker-sim.mjs dist/scanner/live-documentation-scanner.html <folder> <out.fpk>` runs the built page's script as the scan's worker in a Node context with no document, answering its questions from the disk; compare its stored form with `npm run live-docs:generate -- --workspace <folder> --stored-form <file> --stored-form-only`, by their text forms (`textOf`).
- **Where one file's time goes.** `node --cpu-prof --cpu-prof-dir <dir> --import tsx scripts/live-docs/generate.ts --workspace <folder> --stored-form <file> --stored-form-only`, then `node cpu-profile-summary.mjs <profile>` for the self and inclusive times by function.
- **Whether the page's script can be a worker, in the browser.** `npx tsx worker-probe.mts` opens the built page from disk, makes a worker from its script and reports the first error the worker meets, or none in 8 s.
### The answering case, before and after the worker

`tests/e2e/scanner-answers.spec.ts`: a made folder of 47 files (two C# projects, a PowerShell module) with one bundled script of 3 MB on one line, dropped and scanned with the page's processor slowed four times. The machine was shared throughout, its load average 45 to 51.

| | Before (`2b6ea2b3e`) | After (the worker) |
| --- | ---: | ---: |
| Longest task of the page from Scan pressed to "Opening Map..." | 49,649 ms, under "Connecting Files... (46/47)" | 548 ms, under "Listing Files... (0)" |
| Long tasks in that time | 70 | 7 |

The slowest answer to a question every 250 ms was reported as 1,086 ms before and 120 ms after, but that first form of the case read the progress heading untimed before its timed question, so a blocked page was spent in the read: the case now times the one question whole. Chromium's `Emulation.setCPUThrottlingRate` slows the page's thread; whether it slows a dedicated worker's was not measured, so the worker's own time is not compared here.

### The same folder by either road: one saved scan

Found by the `windows` builder's proof (`scripts/windows-proof/scanning-page.spec.ts`): on `tests/integration/programs/typescript/tidepool`, Choose Folder gave a stored form of 4,894 bytes and a drop 4,912. Only the head's record of what was left out differed: chosen `[null,"left-out","own output",5,"1 folder"]`, dropped `[null,"left-out","own output, folders not looked inside",1,"1 folder"]`. The sample keeps a `.live-documentation` folder, left out by a fixed rule; chosen through the input, the browser lists every file before the page sees any, so the walk knew the folder's five files.

- **Which is true.** Both: the browser did list five files, and the scan did not look inside the folder. What a saved scan says must not depend on the road, so it says what the scan did. A folder left out whole is recorded as a folder not looked inside on every road (`asWalkedWhole`, now one form with no road). The other choice, counting files on every road, would have the drop list every left-out folder whole, which is the walk a suggestion taken early spares (100 listings against 547 on the scale-shaped sample).
- **What a person is told.** On the leave-out screen, what the walk knows, as before. In Knowledge Sources, from the saved scan, "folders not looked inside" with the count of folders, on every road.
- **Held by** the model's case ("says what a rule left out as a scan says it, whatever the walk knew and however the folder was listed": a source listed ahead and one listed on demand give the same record), and by the Windows proof's spec, whose `ROAD_LEDGER` entry for `tidepool` went with the mend.
### Seen in the browser, after the mends

At a load average of 8 (05:41 UTC):

- **The page's script as a worker** (`worker-probe.mts`): a worker made from the built page's script met no error in 8 s: it waits for the page's request, as it should.
- **The minified TypeScript compiler alone** (3.6 MB, one file), dropped and scanned with the page slowed four times, by `walk.mts --road drag --throttle 4 --scan-only`: Scan pressed to "Saving... (100%)" 9.3 s, of which "Reading File Text..." 6.9 s. The page's long tasks from Scan pressed to the first picture: 2, 1,325 ms in all, the longest 1,016 ms, both after "Saving... (100%)", in "Opening Map...". The slowest of the walk's questions every 500 ms: 1,066 ms, also in "Opening Map..."; every question during the scan itself answered within 116 ms. The browser's processes peaked at 656 MiB by PSS.
- **The leave-out screen on DNN, slowed four times**: the stills and what they show are in [the day's screenshots](../../../2026-12-04/Screenshots/leave-out-screen/README.md).
- **The scanner's browser cases**, through the lane: `scanner-answers`, `scanner-rows-hold`, `scanner-leave-out-early`, `scanner-scan-while-listing` (6 of 6), then `scanner-listing`, `scanner-page`, `scanner-left-out-names`, `scanner-same-bytes`, `scanner-progress` and `copy` (23 of 23). In `scanner-progress` the longest task from Scan pressed to the first picture was 1,932 ms, in "Opening Map...".

What is left on the page's thread is "Opening Map...": the stored form read back and the Explorer drawn, in two steps, up to about 2 s on the made sample slowed.
