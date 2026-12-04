# The tool on a real Windows machine, without the owner's hands

Historical: an account of 2026-12-04, written by the builder `windows` (Claude Opus 5.5) for the root (Claude Fable 5.2), from `2b6ea2b3e`. The job it describes has not yet run on Windows when this is written: nothing of it runs until it is on `main` and pushed. What is said here of Windows is what the job will show, and what was found came from running its steps here, on Linux.

## Why

The owner shows the scanning page at work in three or four days: one file, `dist/scanner/live-documentation-scanner.html`, opened from disk in Edge or Chrome on a Windows VM, a solution's folder dropped on it. Everything had run in this Linux container, and the page had never been opened on Windows. Asked for a dry run, the owner answered "Not super comfortable with this or sharing such results. More example software that we can scan from out in the wild is generally preferred" ([Turn 1](../../2026-12-04.1.record.md#turn-1)). Their bar, of 2026-11-19: "I wouldn't dare run anything on that machine until I'm really confident our software has been battle-tested against many others." GitHub's hosted Windows runners are the Windows this project can reach, and the repository is public, so the minutes cost nothing.

## What was built

`.github/workflows/windows.yml`, with its scripts in `scripts/windows-proof/`. [Internal tooling](../../../../../../../.mdmd/layer-2/internal-tooling.mdmd.md#proven-on-windows) says what each job proves and how to read a run; in short:

- **Scanning page in chromium,msedge on windows-latest** (and in Chromium on Linux, for its bytes). The page opened from disk takes five sample folders (C# with Web Forms, PowerShell, SQL Server, TypeScript with pictures and sounds), chosen through Choose Folder and dropped by the browser's own drag, each as checked out, with CRLF line endings, and under a path of 300 characters or more with spaces in its names; it scans each to its first map. Every copy by one road gives one stored form; the two roads give the same facts. One picture of the first map is kept per browser. Then the suite's walk of the page (`scanner-page.spec.ts`, which reopens the saved copies and draws 3D) in both browsers, and the engine in a page against Node over all 55 samples (`page-scan.spec.ts`) in Chromium.
- **Command line on windows-latest and ubuntu-latest.** Under Windows PowerShell 5.1, whether `npm run live-docs:generate -- --version` reaches the tool as typed (item 1 of [the Windows list of 2026-11-19](../../../../11/2026-11-19/Probes/windows-and-cli/README.md#what-only-windows-can-show-and-what-to-try-first)); `live-docs:generate -- --check`, which says whether every Live Doc of this repository, written on Linux, is what Windows writes; all 55 samples scanned three ways each into the stored form; and, on the schedule or on demand only, the standing run over the ten pinned real repositories, held to finish with every file mapped.
- **Engine's own tests on Windows.** `test:unit` and `test:integration`, the history taken whole as `ci.yml` takes it.
- **Same bytes on Windows as on Linux.** Every folder's stored form, from the command line and from the page in each browser, held byte for byte across the machines.

## What was found here, before any Windows run

**1. A premise of the brief does not hold for this repository: its checkout is LF on Windows too.** `.gitattributes` says `* text=auto eol=lf`, which wins over `core.autocrlf`. So "a checkout made as Windows makes one" has to be made on purpose for the CRLF case. `scripts/windows-proof/copies.ts` makes it as git with `core.autocrlf=true` writes it: every lone LF of a text file made CRLF, a file with a zero byte in its first 8,000 bytes left alone. The standing run over real repositories fetches with `core.autocrlf=false` and `core.eol=lf` by its own rule (`scripts/real-repositories/fetch.ts`), so its corpora are LF on Windows as well. That is what lets their bytes be compared across the machines; CRLF is met in the samples.

**2. CRLF changes no fact.** All 55 samples, each copied as checked out and as CRLF (2 to 81 files converted each) and scanned into the stored form under Node, give text forms identical line for line, source lines and multi-line summaries included. Then `scripts/windows-proof/facts.ts` over all 55, as the job runs it: the CRLF copy and the long copy (301 to 337 characters here, spaces in its folders) each gave the LF copy's stored form byte for byte, and no file failed to map. So a difference on Windows will be Windows' own, not the line endings' or the path's.

The copies are made a file at a time through Node's plain calls, not `fs.cpSync`: Node's native copy is not known here to reach a path past 260 characters on Windows, and a copy that failed there would read as the tool's fault. A copy that cannot be made is said as the proof's own failure.

**3. The page records what it left out differently by the road a folder came in by.** The first run of the page's spec, in Chromium here, failed on `typescript/tidepool`: chosen through the input its stored form was 4,894 bytes, dropped it was 4,912. Every fact of every file was the same. The one line apart is the head's record of what was left out: `[null,"left-out","own output",5,"1 folder"]` chosen, `[null,"left-out","own output, folders not looked inside",1,"1 folder"]` dropped. The sample keeps a `.live-documentation` folder, which the page leaves out by a fixed rule; chosen, the browser has already listed its five files and the record counts them; dropped, the folder is never looked inside. `summarizeLeftOut` in `packages/explorer/src/client/scanner-ui.ts` says the same folder and list give "the same saved scan whatever the person did on the way", and the road is such a way, so this is the page's to mend, by the builder who owns its screens. The spec holds it in `ROAD_LEDGER`, which fails on any other difference between the roads and on this one once it no longer occurs.

**4. A public run's annotations are readable without an account; its log is not.** Asked anonymously of this repository's latest commit on `main`: `GET /repos/jfjordanfarr/Live-Documentation/commits/<sha>/check-runs` and each check run's `annotations_url` answered; `GET /repos/.../actions/jobs/<id>/logs` answered 403. So every verdict of the job is an annotation, and each step keeps to GitHub's ten of each level.

**5. Read in the code for what a Windows disk would take, nothing found to mend in the scripts or the engine's host.** `enginePath.ts` reads drive and UNC roots and backslashes on every function the scan uses; the Node host lists a folder and joins the names it found, so a file is opened by the spelling the disk gave, and a disk that does not tell case apart is never asked a spelling of the engine's making on the scan's path; `nodeOutputSink.ts` uses Node's own `path` for what it writes; `gitIgnored.ts` takes git's answers relative to the folder. The case question is no longer the one of 2026-11-19, when three readers probed the disk by spellings they built: since 2026-11-24 every reader answers from the scan's listing. What is left of case is what only a Windows disk can show, and the job's three roads and the engine's own tests are where it would show.

## What only the run on GitHub can show

- Whether Edge and Chromium on Windows take a folder by both roads, and one under a path past 260 characters, and draw the first map; how long each scan takes there; and what the first map looks like in each (the picture is in the page job's artifact).
- Whether the stored form is the same bytes on Windows as on Linux, from the command line and from the page.
- Whether the engine's tests pass on Windows: a test written on Linux may assume `/` paths, a shell, or `taskset`; those are faults of the tests, and the job names each.
- Whether `generate -- --check` finds this repository's Live Docs unchanged on Windows: a doc Windows writes differently would be a fact the owner's colleagues would see differ.
- Whether Windows PowerShell 5.1 passes `--` to npm.
- The standing run's ten corpora on Windows, on the first scheduled or requested run.

## Forks decided

- **One workflow of four jobs,** so that each proof's colour is read apart: a red engine test does not hide a green page. The comparison runs whatever the others did, on what they left.
- **Linux runs beside Windows** in the page and command-line jobs: "the same bytes as on Linux" needs Linux's bytes from the same commit, and the job then needs nothing from this container.
- **On a push to `main`, on demand, and daily;** never required for a merge. The real repositories only on the schedule and on demand, by internal tooling's standing rule for that run ("never on every push").
- **The checkout without the record's pictures,** since nothing of the job reads them, and `generate --check` reads none (`AI-Agent-Workspace/**` is excluded from the map).
- **Actions by major version,** as the other workflows here name them; none here is pinned to a commit.
- **Copies made outside every git repository,** as the owner's folders have no git and as the page has none.
- **The road difference held by a ledger** rather than mended or ignored: mending is the page owner's, and a check that went red on Linux for a known cause would hide what Windows adds.

## An independent read of the workflow

Since the workflow cannot run before it is pushed, a subagent of the builder's tier (Claude Opus) read it and its scripts cold, given the code and not these findings. It found no syntax or input fault (it checked each action's inputs against its tags, the sparse patterns, the artifact layout, Git Bash's paths and Playwright's globs on Windows), and five ways a run would fail or mislead, all mended before handing back:

1. A push cancelled the day's scheduled run, whose real repositories a push does not run: the two now hold separate concurrency groups.
2. The comparison ran on a cancelled run's partial legs: now `!cancelled()`.
3. A failing page case gave two error annotations, and GitHub keeps ten a step, so Edge's would have been dropped behind Chromium's: each case now asserts once, its message carrying every fault.
4. One copy that would not scan threw away its folder's digests, so the comparison could have passed it over: each copy's failure is now a fault of its own, the rest still scanned and digested; and the comparison is told the five legs a run must have, so that a leg that never ran is an error.
5. One red verdict skipped the next: every proof step now runs once the build stands, and the real repositories' verdict runs whenever their table was written.

Left unsettled by reading: whether Windows PowerShell 5.1 on the image runs `npm.ps1` or `npm.cmd` (the step reports what it meets either way), whether Chromium and Edge read a folder past 260 characters, how slow the history tests are in a clone that fetches blobs on demand, and whether the job's time limits fit.

## Repeating it here

```bash
npm run build
npx tsx --tsconfig tsconfig.base.json scripts/windows-proof/facts.ts --out /tmp/legs/node-linux.digests.json
npm run live-docs:scanner && node tests/page-scan/build-page.mjs --out dist/page-scan
node scripts/browser-lane.mjs --label <who> -- npx playwright test --config scripts/windows-proof/playwright.config.ts scripts/windows-proof/scanning-page.spec.ts
npx tsx --tsconfig tsconfig.base.json scripts/windows-proof/compare.ts /tmp/legs dist/windows-proof/digests
```

The page's spec held the lane 107 s here for its five folders in one browser.
