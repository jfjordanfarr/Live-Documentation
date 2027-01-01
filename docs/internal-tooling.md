# Internal Tooling Reference

_Current as of 2026-12-11. Audience: contributors._

Commands used to **develop** Live Documentation, as opposed to using it. Adopters never need these; the user-facing catalog is the [CLI Reference](guides/cli-reference.md). Several of these tools are scheduled for removal or replacement; the order of work is in [the vision](vision.md).

---

## Pre-commit gate

### `npm run safe:commit`

Runs, in order:

1. The Live Documentation pipeline (`live-documentation`): derives `<root>/scan.fpk`, then runs `live-documentation:lint`. Pass `--check-live-documentation` to run `live-documentation -- --check` (checking the existing `<root>/scan.fpk` without overwriting it). `npm run ci-check` runs `safe:commit -- --skip-git-status`.
2. `verify`: two phases — first, sharded ESLint (coarse package/folder shards on 4+ threads) overlapped with the workspace `tsc` build chain (`stored-form` first, then `engine` → `generator` → `explorer`, `explorer/src/client`, and `tests/tsconfig.json` concurrently); then a single Vitest run over ordered groups (`unit` at `groupOrder: 0`, deadline-bound `unit-serial` alone at `groupOrder: 1` with `maxWorkers: 1`, then `integration` at `groupOrder: 2` with capped workers so heavy git/fs loops never starve unit deadlines or thrash disk I/O).
3. SlopCop markdown, asset and symbol audits in parallel.

Flags: `--e2e` appends `npm run test:e2e`, which builds the suite's bundles and runs the Playwright suite; `--skip-git-status` skips the clean-tree check, which is what CI does as `npm run ci-check`.

Every command runs from a fresh checkout after `npm ci`, with nothing built first: `tsx` and the type-checks find each workspace package through the `paths` of `tsconfig.base.json`, which send its name to its source. A package left out of them is found through its manifest instead, whose `dist/` only a build makes, and a working copy built once hides it; `scripts/workspace-sources.test.ts` holds every import of a workspace package to a mapping onto its source. That was the stored form's case from 2026-11-22 until 2026-12-04, and every push to `main` from 2026-11-29 failed CI and the Pages build on it ([the probe](../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/public-ci-red/README.md)).

### After a push: `npm run ci:status`

GitHub runs CI, the Pages build and CodeQL on every push to `main`, and nothing here is told what they found. After the owner pushes, read them: `npm run ci:status` asks GitHub which commit `main` is at and says, for each workflow run of that commit, green, RED or still running, with each red job's failed steps and failure annotations, how long `main` has been red and its last green push. **A green push is not yet green:** the daily Windows run proves more than the one on a push, so while the last run on schedule is red the report stays red until one judges the commit, and otherwise its verdict names what is still to run. Read it again the next morning. `npm run ci:status -- <commit>` reads another commit. It needs no credentials (GitHub's public API allows about sixty unauthenticated calls an hour from one address; a report takes three to eight). The jobs' logs need credentials; the failed step's command is the one to run on a fresh checkout to see its error. Exit codes: 0 green, 1 red, 2 nothing red but something unfinished, cancelled or not started yet, 3 GitHub could not be asked. The Pages build runs for up to three hours on a cold history, so it may still be running when CI has finished; read it again later rather than waiting on it.

The gate stops at its first red stage, so the stages after it have not run. When that stage is red for a reason apart from the change (a deadline on a slow machine), run the rest one by one (`npm run live-documentation`, `lint`, `test:unit`, `test:integration`, `test:e2e`) before landing further work on top; a handful of browser files chosen by hand is not the suite. On 2026-11-13 rounds were landed on browser files chosen by hand, the gate then stopped at a unit deadline before its browser stage, and two more rounds landed on top; the suite, run that night, showed that an afternoon's round had broken the Local Map's layout search. A command started in the background reports its own end; a wait written as `until ! pgrep -f "<its command>"` finds its own shell and never ends (fourteen of them ran for ten hours that day).

### `npm run verify`

Parallel static phase (sharded ESLint + overlapped package builds, client type-check, and test type-check) followed by the unified Vitest run (`unit`, `unit-serial`, then `integration`), without the rest of the chain.

### Builder vs. root gate split

To avoid repeating the full gate twice per round, builders run only targeted verification (`npm run build`, ESLint on touched files, affected Vitest files, only the affected Explorer bundle rather than full `e2e:bundles`, and targeted Playwright specs + visual proof) and stay parked `idle` while the root agent runs the single authoritative commit gate (`safe:commit` + `e2e:bundles` + full `e2e-passes.mjs`). If the full gate flags a regression, the root wakes that warm builder directly instead of rehydrating a new one.

---

## Tests

| Command                    | What it runs                                                                                                                                                                               |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run test:unit`        | The Vitest `unit` and `unit-serial` projects: `packages/*/src`, `scripts/` and the SlopCop suites; the deadline-bound physics suite runs alone, after the rest |
| `npm run test:integration` | The Vitest `integration` project (`tests/integration/live-docs/`): generator determinism, polyglot fixtures, CLI pathfinding, Rosetta parity, the oracle (~20 s)                           |
| `npm run test:e2e`         | `npm run e2e:bundles`, then Playwright against the built Explorer and its estate, history and Rosetta samples (`tests/e2e/`): every view, explicit changes between 2D and 3D, Back and Forward, the design audit and the still-picture instrument |
| `npm run e2e:bundles`      | Builds the Explorer and every sample the browser suite serves, from the one list in `scripts/e2e-bundles.mjs` (below) |

Both Vitest projects import TypeScript sources directly, so neither needs a build first. The Playwright specs check each view's plumbing (state in the URL, containment, stable layout, explicit changes between 2D and 3D), not whether the picture is right; the owner said as much on 2026-09-28. Two instruments say a little more: `tests/e2e/design-audit.ts` (2026-09-29) fails a spec when words collide or are cut off, and `tests/e2e/still-picture.ts` (2026-10-01) measures what one picture shows legibly against predictions written in `AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-01/Probes/still-picture-deck.md`. Since 2026-11-22 the Local Map's arrival rests in the connections look, so the picture the second measures is a far look, and the two share one standard for a symbol's name there (`farLookNames` in `design-audit.ts`, from the design system's principle that a name out of room "is cut with an ellipsis or leaves the picture; it is never drawn smaller"): a name is right when what is drawn of it stands inside its own button and it is whole, or cut by its own ellipsis under a title that says the whole name. The still picture counts the names so shortened apart, in its own column and by name in its notes. The audit says which of its checks found each cut, and for a name that standard calls right the still picture sets aside the one check the standard replaces, the text past its element's own content box (in a far look the name's button reaches over the room of controls that look does not draw, by padding). A clip by the button or an ancestor, one text over another, and every other cut-off text still fail it; at reading size every cut is a fault, as before. Taste is still judged by eye. The AST accuracy benchmark was retired on 2026-09-27: it scored an inference path the product did not ship, against per-fixture thresholds as low as 5% recall. Its replacement is the oracle below.

**What the browser suite costs, and what changes it** (measured 2026-11-17; [the record of that day](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-17/2026-11-17.1.record.md#work-notes-after-turn-6-what-the-mount-costs-and-what-a-worker-costs)). Its 488 cases are about 88 minutes of case time, one after another, and no file is more than a fourteenth of it. A case is the page doing its own work: a cold load is about a second of the page's main thread, a 2D Local Map picture two to three and a half, so the suite's time follows the product's speed. Three things outside the product change it:

- **The renderer.** A headless Chromium draws WebGL in software unless the container was given the host's graphics card ([the devcontainer's README](../.devcontainer/README.md#the-hosts-graphics-card-windows-wsl2)). `tests/e2e/browser-launch.ts` launches on the card where it finds one, and the first line of every run names the renderer that drew it; read that line before any of a run's times. On the card the whole suite took 98 minutes at one worker where software took about two hours, and the 3D cases that stood on their time limits pass. Playwright is pinned at exactly 1.61.1 for it, because the Chromium of Playwright 1.62 and later does not reach the card through Mesa's `d3d12` driver (measured 2026-11-20); the pin is lifted when a later release's browser draws on the card under the suite's launch, as [the devcontainer's README](../.devcontainer/README.md#the-hosts-graphics-card-windows-wsl2) says how to test.
- **The workspace's disk.** Where the workspace is a folder on a Windows drive, each file opened in it costs 4 to 6 ms, and a run spent 54 s finding its cases before `node_modules` was moved to a volume on the container's disk ([the README again](../.devcontainer/README.md#dependencies-on-the-containers-own-disk)). A search across the whole tree while a browser run is under way slows that run's cases past their limits.
- **Workers and traces (updated 2026-12-11).** Pure DOM / 2D / World Map / Scanner specs scale cleanly to more workers than 3D WebGL specs, which contend on Mesa D3D12 (or SwiftShader in software). `npm run test:e2e` runs three mathematically partitioned passes (`scripts/e2e-passes.mjs`) configured in `tests/e2e/playwright.config.ts`:
  1. `dom`: pure DOM / 2D / World / Scanner specs (excluding `@alone`, `fullyParallel: true`), scaled adaptively (`clamp(floor(cpus / 3), 2, 6)` with hardware WebGL, `1..4` in software).
  2. `webgl`: 3D WebGL and History specs matched by `WEBGL_SPEC_PATTERN` (excluding `@alone`, `fullyParallel: true`), scaled adaptively (`clamp(floor(cpus / 5), 2, 4)` with hardware WebGL, `1..2` in software).
  3. `alone`: cases tagged `@alone`, strictly at `1` worker so their own work never contends with a neighbour (a case earns `@alone` only by failing under shared concurrency and passing alone).
  Set `LIVE_DOCUMENTATION_E2E_WORKERS=<n>` to override the adaptive worker count for `dom` and `webgl` (`alone` and direct `npx playwright test` stay at `1`). Playwright trace recording is off by default (even with `snapshots: false`, CDP screencast readbacks over D3D12 added 13.6% overall and 25–41% on 3D cases); failure screenshots and error context remain on, and `LIVE_DOCUMENTATION_E2E_TRACE=1` re-enables `{ mode: "retain-on-failure", snapshots: false }` when diagnosing a failure. Each pass keeps its own report and failure artifacts (`reports/e2e-dom/`, `reports/e2e-webgl/`, `reports/e2e-alone/`, and `test-results-{dom,webgl,alone}/`; direct `npx playwright test` writes `reports/e2e/`).


The [Explorer remediation checklist](architecture/live-documentation-explorer.md#remediation-work) records journeys and visual acceptance criteria. Try the relevant journeys in the built page on both the main repository and estate before writing their browser checks. Assert that path results and reverse recovery are rendered and usable in both representations, labels and controls remain readable, and identity survives orbit, zoom, filtering, history and representation changes. Element existence and persisted state alone did not catch the review's failures; DOM collision checks also cannot establish that projected 3D wires look attached to the right spheres. Keep the existing audits and thresholds. Non-finite layout positions must fail measurement, never be reported as settled.

### The browser lane

One machine runs every builder's browser. Until 2026-11-19 builders shared it by taking `flock -x /tmp/live-docs-browser.lock` round their runs by hand, each with a port of its own; one night of five to eight builders at once ([Turns 36 and 37 of the November 18 session](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-36)) showed seven faults in that, and each piece below answers one or more of them. The owner's aim that night: builders should "quickly hop in a browser, run their testing screenshots, and get back out".

```bash
npm run e2e:bundles                       # build first, outside the lane
node scripts/browser-lane.mjs --label my-round -- npx playwright test --config tests/e2e/playwright.config.ts tests/e2e/no-network.spec.ts
node scripts/browser-lane.mjs --status    # who holds, who waits, for how long
```

- **`node scripts/browser-lane.mjs [--label <who>] [--max-seconds <n>] -- <command…>`** ([`scripts/browser-lane.mjs`](../scripts/browser-lane.mjs)) queues first come, first served, runs the command while holding the lane, and always lets go.
  - *`flock` serves no queue*: one builder held the browser thirty-six minutes while seven waited, and a late arrival was sometimes served first. The lane serves numbered tickets in `/tmp/live-documentation-browser-lane/tickets/` in order, and skips a ticket whose process has died.
  - *Holds had no cap.* The cap is 300 s; at the cap the command's process group is ended and the exit is 124. `--max-seconds` may ask for less. *A cap anyone could raise was no cap*: on 2026-12-04 one builder asked for 2,400 s for a long run and two others each waited about an hour behind it, so a longer cap is now refused to every label but `gate`, whose browser stage runs with no builder at work (`--label gate --max-seconds 5400`); anyone else splits the run into holds that fit.
  - *A cut run read as failures*: a hold too large for its cap was cut mid-run and its remaining cases failed as the server went, which read like 21 failures. The lane's last line after a cut says "CUT", how many of a Playwright run's cases had finished, and that what failed after the cut is the cut.
  - *Servers outlived their holds*: an `npx http-server` kept the lock twenty minutes after its work, and cleanups that ended the `npx` wrapper left the server. Every process the command starts carries the hold's token in its environment, whatever process group it moves to, and the lane ends all of them at the end and logs the ports they held.
  - *Builds inside holds.* Building is not the browser's work: run `npm run build`, `npm run e2e:bundles` or `npm run live-documentation:visualize` before the lane, and put only the browser run inside it. The log's `held=` figures show a hold that built.
  - **The older lock.** While builders still take `/tmp/live-documentation-browser.lock` by hand, the lane takes it too while holding, and says so when it waits for someone outside the lane, so the two conventions never overlap. Do not put `flock` on that lock inside a lane command: the lane refuses it, since it would wait on the lane until the cap.
  - Each hold appends a line to `/tmp/live-documentation-browser-lane/lane.log`: label, seconds waited and held, exit, capped or not, cases finished of those announced, anything left behind with its ports, and the command.
- **A case that is red once in a full run is run beside itself before it is called a flake:** `node scripts/browser-lane.mjs --label again -- npx playwright test --config tests/e2e/playwright.config.ts <spec>:<line> --repeat-each 16 --workers 8` takes about a minute and loads the machine as the full run does. Of six such cases on 2026-12-30, each green four times of four alone, four failed again at once: three were faults a person on a slow machine meets, and one test asked at the wrong moment.
- **`npm run e2e:bundles`** ([`scripts/e2e-bundles.mjs`](../scripts/e2e-bundles.mjs)) refreshes pre-built Explorer assets (`npm run build -w packages/explorer` / [`scripts/build-explorer-assets.mjs`](../scripts/build-explorer-assets.mjs)) and `<root>/scan.fpk`, then builds the Explorer, every sample the suite serves, and the page-scan harness concurrently (reusing those pre-built assets with zero runtime `esbuild` across every bundle and copying the bit-for-bit identical blank scanner HTML from `dist/explorer/` to `dist/scanner/`). `npm run test:e2e` runs it first. *Stale sample bundles*: a check after a landing rebuilt the Explorer and the estate sample but not the history or Rosetta samples, and the history's cases then ran on a page hours old and failed for that alone. At its start the suite now refuses bundles that were not built together from the client as it stands, naming each and this command: every bundle carries its own copy of the client's script, so a sample whose copy differs from the Explorer's was built at another time.
- **The suite's own server** ([`tests/e2e/served-build.ts`](../tests/e2e/served-build.ts)). *Playwright reused whatever answered on its port*, so a builder given a port another builder's server still held would have tested the other's build without a word. The suite now starts its server on a port it finds free; a port named by `LIVE_DOCUMENTATION_E2E_PORT` that already answers is refused in a plain sentence, unless `LIVE_DOCUMENTATION_E2E_REUSE=1` asks to use it; and its first global setup proves the server serves this checkout's `dist/explorer` by fetching a file just written there. A builder needs no port of its own for the suite any more; a port is still needed for a page served by hand.
- *Shared scratch names*: two agents wrote a `hold.sh` in one scratch folder and one overwrote the other's. The lane needs no script of one's own to hold the browser; scratch files go in a folder named for their builder.


### The engine in a page

A standing check, since 2026-11-21 ([the record, Turn 2](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/2026-11-21.1.record.md#turn-2)), proving that the host-neutral `FileHost` engine and generator map every sample program and fixture inside a real Chromium page to the exact same `.fpk` stored-form scan that Node writes. All 11 temporary Node stand-ins (`tests/page-scan/stand-ins/`) were deleted on 2026-11-24 once `FileHost`, `GrammarHost`, `GitHost`, and pure `enginePath.ts` shipped (`node-needs.json` is empty and `differences.json` is empty). See [One Engine, Two Hosts](architecture/engine-and-hosts.md) for the shipped architecture and [the initial probe](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/page-check/README.md).

| Command | What it does |
| --- | --- |
| `npm run test:integration` (`tests/page-scan/*.test.ts`) | Without a browser: verifies the browser scanning bundle builds cleanly, asserts `tests/page-scan/node-needs.json` remains empty (zero Node module/global dependencies in the scan path), and checks that every registered language reader exercises at least one fixture |
| `node tests/page-scan/node-needs.mjs [--write]` | Audits what of Node the scan path imports from esbuild's bundle graph and ASTs; `--write` refreshes `node-needs.json` for review |
| `node tests/page-scan/build-page.mjs --out dist/page-scan` | Builds the browser test harness page (`npm run e2e:bundles` runs it) |
| `node scripts/browser-lane.mjs --label <who> -- npx playwright test --config tests/e2e/playwright.config.ts tests/e2e/page-scan.spec.ts` | Scans every fixture (51 fixtures) in Chromium opened from disk and under Node, asserting byte-for-byte parity, zero multi-read files, and zero unlisted entries in `tests/page-scan/differences.json` |


---

## Oracle

The oracle measures the shipped generator against a compiler, which shares no mechanism with it. Both commands take a fixture directory and never write into it except under `expected/`.

| Command                               | What it does                                                                                                                                                                                                                                                               |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run oracle:index -- <fixture>`   | Copies the fixture, runs the SCIP indexer its project file selects (`scip-dotnet`, `scip-go`, `rust-analyzer`, `scip-java`, `scip-typescript`, or `scip-python` for a directory of `.py` files), and writes every compiler-resolved edge to `expected/compiler-edges.json`. A C# fixture's project references are MSBuild's own evaluation of each project (`dotnet msbuild -getItem:ProjectReference`, since 2026-11-21), so the .NET SDK is needed for them as for `scip-dotnet`; a project MSBuild cannot evaluate stops the run |
| `npm run oracle:compare -- <fixture>` | Runs the generator over a copy of the fixture and lists every disagreement with `expected/compiler-edges.json` and, if present, `expected/hand-verified-edges.json`. A list, not a score; exit code 0 either way. `--json` for data                                        |

The converter lives in `scripts/oracle/scip-edges.ts` with its unit test beside it.

`tests/integration/live-docs/oracle.test.ts` runs the comparison over every sample program that keeps `expected/compiler-edges.json` and fails on a hand-verified edge the readers miss unless the program's `expected/hand-verified-misses.json` lists it with its cause, and on a listed edge that is drawn again; `oracle:compare` prints each missed edge's cause. The compiler's missing and extra edges are held the same way to `tests/integration/programs/compiler-differences.json`, a ledger by cause the programs share: each cause says what the reader does and what the compiler does, whether it is a gap or a difference of grain, and lists the edges it explains. A reader that comes to draw a listed edge, or stops drawing a listed extra one, removes its entry in the same commit ([the account](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/readers-gathering/sql-findings.md)).

The SQL reader has an oracle of its own, Microsoft's T-SQL parser (ScriptDom, the parser SQL Server's tools use), since 2026-11-19 ([the probe](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/sql-reader/README.md)):

| Command | What it does |
| --- | --- |
| `npm run oracle:sql -- <folder>` | Reads every `.sql` file of the folder with ScriptDom through `scripts/oracle/sql-scriptdom.cs` (a .NET file-based program; it needs the .NET SDK, and NuGet on its first run), reads the same files with the SQL adapter, and prints the figures: objects created and found, lines right, dependency lines right, missing and invented, by how each object is used, and the strings the scripts execute. `--only <prefix>` narrows the files, `--sample <n> --seed <s>` reports a seeded draw, `--detail` lists every disagreement, `--json` prints data. A fixture that keeps `expected/sql-scriptdom.json` is read from it without .NET |
| `npm run oracle:plsql -- <folder>` | Grades the SQL reader on the folder's PL/SQL against the ANTLR project's PL/SQL grammar at a pinned commit, built with the machine's Java around `scripts/oracle/PlSqlEmitter.java` (the tool jar and grammar cached, checksummed, under `~/.cache/live-documentation/oracle-plsql`; without Java it says so and exits). SQL*Plus lines are blanked for both readers; the grammar resolves no names, and what it cannot judge is stated at the head of `scripts/oracle/plsql-compare.ts`. `--detail` lists every disagreement, `--json` prints data |
| `npm run oracle:sql -- <fixture> --write` | Keeps ScriptDom's record as the fixture's `expected/sql-scriptdom.json`, which `tests/integration/live-docs/sql-oracle.test.ts` holds the adapter to, against a register of measured misses |
| `npm run oracle:sqlite -- <folder>` | Runs each `.sql` file of the folder alone in an empty SQLite database in memory, through the SQLite Node carries (`node:sqlite`, nothing to install), and sets the tables and views its `main` schema then holds beside what the SQL reader declares; `--detail` lists every difference, `--write` keeps the answer as the folder's `expected/sqlite-schema.json`, which `tests/integration/live-docs/sqlite-oracle.test.ts` holds the reader to. SQLite's spelling alone: no oracle of MySQL's or PostgreSQL's is at hand (since 2026-11-21, [the record](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/readers-batch/README.md)) |

The C# reader is graded on a whole folder by the C# compiler's own binding since 2026-11-21:

| Command | What it does |
| --- | --- |
| `npm run oracle:csharp -- <folder>` | Builds one Roslyn compilation for each project of the folder through `scripts/oracle/csharp-compiler.cs` (a .NET file-based program; it needs the .NET SDK, and NuGet on its first run), each project's references taken from MSBuild's evaluation or, where MSBuild cannot evaluate it, from its XML's elements, said in the report, a referenced folder found whatever its case, and an SDK-style project compiled against every project its references reach (a classic one only against those it names); binds every simple name; reads the same C# files with the C# adapter; and prints the C# file pairs each draws and both, the adapter's own by cause (a namesake, a reference under a condition the default configuration does not meet, the rest) and the compiler's own. `--detail` lists every disagreement, `--json` prints data, `--write` keeps the compiler's record as a fixture's `expected/csharp-compiler.json`, read thereafter without .NET. `--signatures <file>` prints no report: it writes what the compiler binds each type a signature writes to (a base list's, a constraint's, a return's, a parameter's), with the files that declare it |

The PowerShell reader is graded on a whole folder by PowerShell's own parser since 2026-11-21 ([the account of the grading](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/readers-gathering/README.md)); its fixtures are held file by file by `tests/integration/live-docs/powershell-oracle.test.ts`:

| Command | What it does |
| --- | --- |
| `npm run oracle:powershell -- <folder>` | Reads every `.ps1`, `.psm1` and `.psd1` file of the folder with PowerShell's parser through `scripts/oracle/powershell-ast.ps1` (it needs `pwsh`), asks the same pwsh, in a clean session, for the names it answers by itself (`scripts/oracle/powershell-shipped.ps1`: its commands, its functions without a module, its aliases), applies the rules of `scripts/oracle/powershell-wires.ts` to the parser's facts with those names, reads the same files with the PowerShell adapter, and prints the wires (file pairs, by a load or a call), the calls (file, function, defining file) and the programs each side draws, and how many both do. Every file of the folder is the adapter's index, but the version control's folder and a folder of Live Docs. `--detail` lists every disagreement, `--json` prints data |

What it grades is the adapter's reading of the facts and the adapter's fixed list of PowerShell's own names, against the parser and against pwsh. What it cannot grade is the rule which file a call reaches ("loaded, else unique"): both sides hold the same rule, so a wrong rule agrees with itself; nor which files are tests, which both sides take from the product's `resolveArchetype`; nor the names only Windows PowerShell 5.1 answers (`sort`, `curl`, `mkdir`), which the adapter takes from Microsoft's documentation and the pwsh here, 7 on Linux, does not have, so that where they matter the two readings differ by them. A record given in place of a run, as the fixtures' tests give one, is read with the names kept in `scripts/oracle/powershell-shipped.json`. Only the hand reading of 222 sampled wires of 2026-11-19 grades the rule itself ([its rows](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/powershell-wires/samples.md)): `npm run oracle:powershell -- <folder> --verdicts <samples.md> --corpus <name>` sets that corpus's rows beside the rule's calls and the adapter's, true wires drawn and missed and false wires spared and drawn, and names the rows it cannot score (the shop's, whose corpus was never committed). The table names the corpora `dbatools`, `al-go`, `azurestack-tools` and `tsqlt`; they are fetched by hand at the commits [the account of the grading](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/readers-gathering/README.md) names.

The readers of reStructuredText and AsciiDoc are graded by docutils with Sphinx and by Asciidoctor since 2027-01-01:

| Command | What it does |
| --- | --- |
| `npm run oracle:documents -- <folder> [--python <python>] [--asciidoctor <folder>]` | Reads every `.rst` of the folder with Sphinx through `scripts/oracle/documents-sphinx.py`, and every `.adoc` with Asciidoctor through `scripts/oracle/documents-asciidoctor.ts` (each says at its head how to install what it needs, apart from this repository), reads the same documents with the adapters, and prints every title, section and link that only one side has. No project's `conf.py` is run. `--write` keeps the answers in the folder's `expected/`, which `tests/integration/live-docs/documents.oracle.test.ts` holds the readers to |

What the comparison grades as a use of an object, and what it sets aside as no object of the folder (common table expressions, a statement's own table sources, temporary tables, SQL Server's system schemas and the `xml` type's methods), is stated once, at the head of `scripts/oracle/sql-compare.ts`. So is how it binds a name, since 2026-11-21 by the order Microsoft documents and not by the product's matching, each sentence quoted with its page: a one-part name in a procedure, function, view or trigger by the module's schema, then `dbo`; elsewhere, in a module's DDL and strings, and in `database..name`, by the user's default schema, taken as `dbo` ([the account](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/readers-gathering/sql-findings.md)).

**What a scan leaves out** (`packages/engine/src/tooling/leaveOut.ts`, since 2026-11-21) has two oracles of its own, both in the `unit` project.
- `leaveOut.oracle.test.ts` asks git itself, `git check-ignore -v -n --no-index`, of trees it makes in fresh repositories.
- `leaveOut.tfvc.test.ts` reads `__fixtures__/tfignore-oracle.json`: the verdicts of Microsoft's own TFVC matcher (Team Explorer Everywhere's, compiled unchanged), recorded by the probe's `record-tfvc-oracle.mjs`. Recording needs Java and Microsoft's sources. Reading needs neither, so the recording is redone only when the trees change, as `oracle:index` is for a compiler's edges.

[The probe](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/leave-out/README.md) says how the TFVC oracle is built and what the function agreed on.

---

## Proven on real repositories

`npm run proof:real-repositories` is the standing run over public code shaped like real enterprise estates, since 2026-11-27 ([the first table](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/real-repositories/README.md)). For each corpus of the pinned list, `scripts/real-repositories/corpora.json` (a public address, a full commit, its licence and what it stands for), it:

- makes an anonymous, shallow fetch of exactly that commit into `~/.cache/live-documentation/real-repositories` (`--cache` names another place), with none of this machine's git configuration, an empty `HOME` of its own (so no `.netrc` can be read; verified by a decoy `.netrc` test after review caught leaked `HOME`) and the `C` locale (suppressing `Accept-Language`), so requests carry no credential, identity, or machine language;
- scans it cold with this checkout's command line, as a stranger would, in a child process held to a constrained machine profile (8,192 MiB resident memory cap, 2,048 MiB V8 heap limit, 1,800 s timeout), writing nothing into the corpus folder: leave-out preview seeded from its own ignore files, then `live-documentation:generate --stored-form <run>/scan.fpk`, both with `--case-sensitive`, so that every machine is asked the same question (left unsaid, names are matched as the machine's git does, and Windows leaves out `log.LDF` for `*.ldf`) (verifying the resulting `.fpk` via `readScan`);
- writes one table, `real-repositories.md` and `real-repositories.json`, into `dist/real-repositories` (`--output` names another place): whether each scan finished and how it ended, wall time and peak memory, kept/left-out counts, unmapped files with reasons, unsupported kinds, and counts by kind of file.

**Baseline measurements (2026-11-27, 7 corpora: dbatools, tSQLt, DNN Platform, mojoPortal, utPLSQL, AL-Go, AzureStack-Tools):** all 7 finished with zero unmapped files and zero writes into the scanned folders under the 2 GiB heap / 8 GiB resident cap. Largest corpus (DNN Platform, 10,750 files): **36.5 s**, peak **~1,370 MiB** (peaks vary ~25% run-to-run). Reader blind spots exposed by this table (utPLSQL `.pks`/`.pkb`/`.tps`/`.tpb`, DNN `.SqlDataProvider` & `.vb`, mojoPortal `.config` SQL scripts, PowerShell ~300 MiB init cost) are catalogued in [Polyglot Adapters](architecture/polyglot-adapters.md#known-blind-spots-and-open-reader-work).

It never builds or runs a corpus's code, gives no score and holds no threshold; the table holds no line of any corpus's source. A corpus that cannot be fetched, or whose scan crashes, is a row, and the command exits 0 whenever it wrote the table; it exits 1 only when the run could not be made. `--only <name>` runs one corpus. Peak memory is measured on Linux only, and the table says so elsewhere. Open follow-ups: adding a parser-agreement column per corpus, turning any real-corpus failure into a minimal regression test, and surfacing an end-of-scan plain-language summary report containing counts/reasons without source text.

Run it before a landing of reader code and on a schedule, never on every push: a full run fetches from the network and takes minutes (about 95 seconds for the seven corpora here, once fetched).

---

## Proven on Windows

[`.github/workflows/windows.yml`](../.github/workflows/windows.yml), since 2026-12-04: the tool on GitHub's hosted Windows machine, which is the Windows this project can reach, beside the same steps on Linux. The owner shows the scanning page on a Windows machine at work, opened from disk in Edge, and until this job nobody had opened it on Windows. It runs on a push to `main`, on demand, and daily; it is never required for a merge, and `ci.yml` keeps its default without a browser.

| Job | What it proves |
| --- | --- |
| Scanning page in chromium,msedge on windows-latest | Edge and Chromium open `dist/scanner/live-documentation-scanner.html` from disk. [The browser check](../scripts/windows-proof/scanning-page.spec.ts) scans five samples by folder picker and drag and drop, plus CRLF copies by picker. It compares the facts and exclusions and saves a first map per browser. A separate probe tries both methods past 260 characters with spaces. On Windows a browser refusal there is a warning. The suite also exercises exclusions, 2D, 3D and reopening saved copies in both browsers (`scanner-page.spec.ts`), and compares Chromium with Node across the sample set (`page-scan.spec.ts`). |
| Command line on windows-latest and ubuntu-latest | Under Windows PowerShell 5.1, `npm.cmd run live-documentation:generate -- --version` reaches the tool as typed (bypassing `npm.ps1`, while also reporting what plain `npm` prints) and `npm.cmd --prefix <checkout> run live-documentation:generate -- --dry-run` from another folder maps that caller folder; `npm run live-documentation && npm run live-documentation:generate -- --check` generates, lints, and verifies this repository's `.live-documentation/scan.fpk` cleanly on Windows; every sample folder scanned three ways (as checked out, CRLF, a long path) gives one stored form (`scripts/windows-proof/facts.ts`); and, on a schedule or on demand only, the standing run over real repositories, each corpus to finish with every file mapped (`real-verdict.ts`) |
| Engine's own tests on Windows | `npm run test:unit` and `npm run test:integration` on a checkout with the whole history, as `ci.yml` takes it |
| Same bytes on Windows as on Linux | Every folder's stored form, from the command line and from the page in each browser, held byte for byte across both machines (`scripts/windows-proof/compare.ts`); a leg that never ran is an error, not a silence |

The checkout is the clone without the record's pictures ([the workspace guide](../AI-Agent-Workspace/README.md#which-pictures-are-kept)); nothing of the job needs them. This repository's `.gitattributes` holds every text file to LF on any machine, so the CRLF a Windows checkout of other code has is made on purpose, by `copies.ts`, as git with `core.autocrlf=true` writes it; the real repositories are fetched with LF by the standing run's own rule.

**How to read a run without an account.** GitHub serves a public run's jobs, steps and annotations to anyone, and its log and artifacts only to an account (a log answered 403 when this was written). So every verdict is an annotation: a `notice` when a proof holds (titles such as "Command line on win32", "Live Documentation on Windows", "Windows PowerShell 5.1", "Real repositories on win32", "The machine of the page", "Same bytes on every machine"), an `error` naming the folder, road or case when it does not, and Playwright's and Vitest's own annotations for a failing case with its file and line. From the commit: `GET https://api.github.com/repos/jfjordanfarr/Live-Documentation/commits/<sha>/check-runs?per_page=100` lists the four jobs (each matrix leg its own check run, named as the table's first column) with their conclusions; each check run's `output.annotations_url` gives its lines. GitHub keeps ten annotations of each level from one step, so each step says its verdict in a line or two and its log holds the rest. With an account, the artifacts `windows-proof-*` hold the digests, the pictures, the real repositories' table and each scan's own output, and a failing case's screenshot and error text; never a browser trace.

**Reading the [hosted run on `4e6eae106`](https://github.com/jfjordanfarr/Live-Documentation/actions/runs/49057328033).** Both command lines, both browser jobs, the byte comparison and Windows integration tests passed. [Six unit tests failed](https://github.com/jfjordanfarr/Live-Documentation/actions/runs/49057328033/job/150900473287) across discovery, C# routes, Go file reads, PowerShell paths and Git history. They are mended: the [hosted run on `04974c3cd`](https://github.com/jfjordanfarr/Live-Documentation/actions/runs/51220937089) of December 23 passed in all six jobs, the engine's own tests among them.

[Edge 158.0.4370.61 and Chromium](https://github.com/jfjordanfarr/Live-Documentation/actions/runs/49057328033/job/150900473373) each scanned all five ordinary folders both ways. Each refused all five folders under 309–313-character paths both ways. Those refusals produced warnings and no scans to compare. The [Windows CLI](https://github.com/jfjordanfarr/Live-Documentation/actions/runs/49057328033/job/150900473077) matched the ordinary copies for all 59 samples on long paths.

**Outside the workflow** are the Edge `--app` local shortcut and Windows MSBuild evaluation of classic web projects. On 2026-11-21 Linux .NET SDK MSBuild evaluated **50 of DNN's 84 `.csproj` files** and **21 of mojoPortal's 25**. The others needed either Visual Studio's `Microsoft.WebApplication.targets` or case-insensitive import paths. Grading their project references directly needs a Windows runner with the classic Web Application targets.

---

## SlopCop audits

Markdown, asset, and Live Doc symbol hygiene across the repository, configured in `slopcop.config.json` and run automatically as stage 3 of `npm run safe:commit`. (Replaces the retired Nov-2025 SlopCop specification.) The chat archive under `AI-Agent-Workspace/AgentSessionHistory/` (outside `Probes/`, `Research/`, and `Screenshots/`), legacy `Notes/`, and `scripts/` are excluded by default; `AI-Agent-Workspace/README.md`, `Memory/`, `board.md`, and `docs/` are audited.

| Command | Script | Checks | Exit codes |
| --- | --- | --- | --- |
| `npm run slopcop:markdown` | `scripts/slopcop/check-markdown-links.ts` | Parses markdown with CommonMark (`readMarkdownLinks`, skipping code spans/fences); asserts every local relative link/image target exists on disk and every reference label resolves | `0` clean, `3` broken links, `4` error |
| `npm run slopcop:assets` | `scripts/slopcop/check-asset-paths.ts` | HTML and CSS static asset references resolve on disk | `0` clean, non-zero on missing assets |
| `npm run slopcop:symbols` | `scripts/slopcop/check-symbols.ts` | Live Doc symbol references and heading anchors match well-formed targets | `0` clean, non-zero on broken symbols |

All three `slopcop:*` scripts accept `--json`, `--workspace <dir>`, and `--config <file>`.

---

## Fixtures

Fixture workspaces live under `tests/integration/fixtures/` (hand-authored scenarios) and `tests/integration/programs/` (per-language sample programs, including the nine Rosetta implementations). They are plain directories that the integration suites and the oracle copy into a temporary workspace; the only thing written back is a fixture's `expected/` directory, by `oracle:index`. See [Sample Programs](architecture/sample-programs.md).

---

## Other maintainer commands

| Command                                   | Purpose                                                                                                                                           |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run live-documentation:generate -- --dry-run` | Scan in memory and print summary stats without writing `<root>/scan.fpk` |
| `npm run live-documentation:generate -- --check`   | Compare a fresh scan against `<root>/scan.fpk` on disk without writing; exit `1` if missing or different |
| `npm run build`                           | `tsc` for the stored form, the engine, the generator and the Explorer |
| `npm run lint`                            | Type-aware ESLint over the configured source and tests. |
| `npm run live-documentation:visualize:estate`      | Build the estate sample's Explorer, from a copy of it, into `dist/explorer/samples/estate/`; `e2e:bundles` runs it before the suite                  |
| `npm run live-documentation:visualize:tidepool`    | Build the tidepool sample's Explorer, a small TypeScript game whose directories mix implementation, tests, binary assets and documents, into `dist/explorer/samples/tidepool/`; `e2e:bundles` builds it with the suite |
| `npm run live-documentation:visualize:shelf`       | Build the shelf sample's Explorer, a small TypeScript command-line tool whose registry is joined to 32 files (a file with many neighbours: tests how they gather into folders, and folded-folder conduits), into `dist/explorer/samples/shelf/`; `e2e:bundles` builds it with the suite |
| `npm run live-documentation:visualize:powershell`  | Build the PowerShell rollout sample's Explorer, from a copy of it (excluding `expected/`), into `dist/explorer/samples/powershell/`; `e2e:bundles` builds it with the suite |
| `npm run live-documentation:visualize:history-sample` | Build the scripted repository's Explorer with its complete history, a last-four-commit window and a symbol-identity collision sample under `dist/explorer/samples/history/`, `history-window/` and `history-collision/`. |

### The README's films

`npm run readme:films` films the moving pictures of the README from the product as it is built, into `docs/films/`, one after another or by name (`--only enter,grow`). The page's clock moves only when a picture has been taken, so a film is smooth however slow the machine is. Make them again when what they show has changed, and look at them picture by picture (`--keep <folder>` keeps the pictures): on the first day they showed a dark gap before the 2D map that nobody had noticed at full speed. `grow` needs a site with a prepared history: `scan history`, then `pack --scene`, named with `--with-history`.

### The examples' own repository

Maps of other people's code, and stories that are not this repository's to carry, live in a repository of their own with a site of its own, since GitHub gives each repository one. A working copy of it may stand in `live-documentation-examples/`, which git and the linter leave out here. Its `build.mjs` fetches each source at the commit that is named and uses this checkout's `dist/cli`. Nothing here needs it, so it is no submodule.

### 3D layout lab

`npm run layout:lab -- <spatial|drift|approximation> <bundle/scope>` eases the 3D map's picture headlessly from a built bundle, by the page's own forces and motion. `spatial` reports the picture at rest. `drift` takes one kind of file out and puts it back, and measures how far the unchanged spheres moved. `approximation` measures the shortened repulsion against the exact sum. Reports go to the open dev day's `Probes/layout-lab/` under `AI-Agent-Workspace/AgentSessionHistory/<year>/<month>/<day>/`, the newest day directory that holds a session's record, unless `--out` says otherwise. The lab also swept the 2D map's layout until 2026-12-22, when a held file's picture stopped having levers to sweep.

### Contact sheet

`npm run contact:sheet -- --bundle <built bundle> --preset <repository|estate|tidepool> --out <dir>` draws one built Explorer at 1,440 by 900 in a fixed list of views (the 2D map with a directory open at three zooms, a pinned file, both keys, the 3D map at its start, pinned and in Structure with assets and documents, the history's Dim and Glow, the World Map light and dark, the reader and Knowledge Center; those the bundle cannot show are left out) and writes each picture and `sheet.png`, one image of labelled tiles. `--hook <module>` names a module whose default export runs on each fresh browser context before its page loads, for a saved setting such as a palette; `--label` names the sheet; `--dir` and `--pin` replace a preset's directory and file; `--only` draws named views. Written for the colour pass of 2026-11-16, so that palettes are compared over the same views; its pictures go to scratch or the day's probe folder.

### Motion sheet

`npm run motion:sheet` captures an interaction of a built Explorer as many closely spaced pictures and lays them out in a grid, with a log beside each sheet. It is for checking that motion is sane when a change may alter it. The owner asked for it on 2026-11-30, before the 2D map was made quick: "taking many closely-spaced screenshots and placing them in a grid to make sure the motion is sane" ([Turn 1](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/2026-11-30.1.record.md#turn-1)). It grew out of the blind trial of 2026-11-27 ([its method](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/motion-reading/key/README.md)). That trial found two things. Events (a flash, a jump, a stall, a late arrival) are read reliably from such frames when an untouched sibling sits beside them. Curves are read only from logged positions.

It captures each interaction on two clocks, and each clock shows what the other cannot.

- **The stepped clock** is the trial's method. The page's clocks move only when the capture moves them, one 16 ms frame at a time:
  - Playwright's fake clock moves `performance.now`, timers and `requestAnimationFrame`.
  - The DevTools protocol stops CSS and Web Animations, which the capture then moves on by hand.

  A picture is taken between steps, so each picture shows the motion's own path at a known instant, whatever the machine's speed. Two builds whose motion agrees give identical pictures and identical logged places.

  With `--against`, the sheet draws a third row under the two builds. It shows the lower build's picture darkened, and tells two kinds of difference apart by their size, the largest difference of any colour channel of a pixel:
  - **strong**, a channel differing by more than 32 of 255, which an eye could see where the two pictures follow each other in one place, as a motion's frames do: drawn magenta, its regions outlined bold in yellow;
  - **faint**, 32 or less, such as the shading at the edges of letters when a picture moves by a hundredth of a pixel: drawn a dim blue, its regions outlined thin and dashed. A frame whose differences are all faint is dimmed and marked "faint only", as a frame of the same pixels is marked "same pixels".

  Under each differing frame are its count of pixels with its size ("164,223 px, all faint (none by more than 13 of 255)", or "140,462 px, 31,139 strongly (by more than 32 of 255, up to 125)") and its largest strong region; the line under the sheet, the printed line and the log say the same. The level of 32 rests on the pictures of 2026-11-30: the shading measured between two builds stopped at 13 levels, and the root could not tell those builds apart side by side at full size; the edges of letters set a fraction of a pixel over differed by up to 125. It is also between the defaults of the common screenshot comparers, which flag a grey difference above about 26 levels (pixelmatch) and about 53 (Playwright). The count alone misled that day, which is why the size is given wherever a count is. The log keeps every frame's count, largest difference and strong count, its regions (boxes in the picture's pixels, each strong or faint) and also compares:
  - the tracked cards' places to a thousandth of a pixel;
  - every card's box and every wire's path at rest before the act;
  - the camera's transform at every frame.

  These name what moved when the pixels differ and the places do not.

  To make the capture repeatable, the presses that bring the page to a scenario's start are made on the stepped clock too, and the clock stops only after every animation of a finite length has ended. Before 2026-11-30 the prepare steps ran in real time. The camera's hold on the held card reads its place in 64ths of a pixel each frame, so it ended a few thousandths of a pixel apart from run to run. The act's own move then tipped that into hundredths, and text was drawn a pixel differently in up to 9 of Pin's 16 frames. A directory's outline still changing colour after the prepare's Open was also caught at a different point each time.

  It cannot show a freeze, a late start, or a move drawn in three pictures, because the machine's time is not on it. It cannot step a page load either, since a load runs in real time between steps. So `landing` has no stepped capture.
- **The real clock** runs with no fake clock. It shows what a person is shown. The DevTools protocol's screencast hands over every picture the browser presents, with the time it was drawn. On the same clock the page logs:
  - the act;
  - every frame it is given: when the frame ran, whether the map says `data-moving`, its `data-layout-ms`, and the tracked cards' boxes as drawn;
  - its long tasks.

  The sheet's cells stand at an even step from just before the act. Each shows the picture on screen at its time.
  - A cell with nothing new since the one before is dimmed and marked "held".
  - A cell whose only new pictures changed under 0.3% of their pixels is dimmed and marked "little change". A loading spinner's turn is one: the browser presents it every 30 ms while the page loads.
  - Under every new picture after the act, a note says whether any card moved since the cell's last new picture ("moved 312 px", or "no card moved"), how many came into view ("9 cards came into view"), and names the look where it changed ("look reading to connections"). A change of look redraws every card where it stands, and at a cell 300 px wide it can be mistaken for the cards rearranging; on 2026-11-30 a landing's last picture was. The move is the larger of a tracked card's whole displacement between the two pictures and any card's largest move within one frame between them, counting only a card seen in the window both before and after: a card that comes from out of sight was not seen to move, it came into view. Each picture is matched to the last frame whose rendering was done before it, and a new picture to at least the frame after the one the picture before it showed, since the time a frame was done is read in the page's next task and the browser may present the frame a little earlier. A frame whose reading a long task held back past a later frame is logged as unread and passed over; where a picture can only be that frame's, the cell has no note rather than a guess.
  - A run of more than `--fold` such cells is folded into one cell that gives its length. Under the grid is one line of numbers: the act's task, when the first new picture came, how many pictures the move was given and how far apart, the longest gap, and the machine's load.

  It cannot show the motion's path apart from the machine. It cannot show how the owner's browser, which draws with a graphics card, would pace the same frames, because the suite's headless browser puts the page together on the processor. It cannot see anything finer than the pictures the browser presents.

`--plant stall:<ms>` or `--plant flash` (each optionally `@<frame>`, the page's frame after the act) proves that the real clock can see. The capture's own frame loop busy-waits, or lays a magenta band across the window for one frame; no product code changes. The log's `proof` then says how long the pictures held over the stall and when, or how many pictures showed the band and when. The first proofs, and what they measured, are in [the sheets of 2026-11-30](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/Screenshots/motion-sheets/README.md).

```bash
npm run build && npm run live-documentation:visualize        # and npm run e2e:bundles for the estate scenario
node scripts/browser-lane.mjs --label <who> -- npm run motion:sheet -- --only open-name --clock real
node scripts/browser-lane.mjs --label <who> -- npm run motion:sheet -- --repeatable --only open-name,close-name
node scripts/browser-lane.mjs --label <who> -- npm run motion:sheet -- --against <main's built site> --against-label main --label mend --only open-name,pin-neighbour
node scripts/browser-lane.mjs --label <who> -- npm run motion:sheet -- --only zoom-out-near,zoom-in-near,zoom-out-far,zoom-in-far,zoom-wheel-sweep,fit-and-reset --check
node scripts/browser-lane.mjs --label <who> -- npm run motion:sheet -- --static-audit --check
```

**A pitfall of comparing two builds.** Two builds made at different times carry different data whenever the repository changed between them. On 2026-11-30, one build's graph held twelve more files, and every stepped frame of an opened folder differed by 237 px although the two builds' code drew it identically. So `--against` shares the `--bundle` build's data by default. Use `--data own` only when the data is part of the change being judged.

The scenarios are declared in `scripts/motion-sheet/scenarios.ts`, each with:

- its bundle, address, and optional viewport (default `1800×1100`; closing-link zoom scenarios run at `1440×900` with optional native **1:1 card close-up crops**);
- the steps that bring the page to its start (`press`, or scale-driven `zoom-to-scale`);
- the act (`load`, `press`, or continuous `wheel-sweep`);
- the cards whose places are logged;
- the stepped clock's spacing.

Every capture evaluates breakpoint-agnostic product-truth **motion oracles** (`scripts/motion-sheet/oracles.ts`) — scale monotonicity across zoom direction, zero vanished filenames / blank description blinks / clipped `.test-backed` outer rings / intra-card text collisions, SVG wire-to-anchor attachment (`<= 3 px`), active-subject safe-viewport continuity after `Fit → ⟲`, and real-clock `< 200 ms` long-task budgets — writing structured verdicts into each `.json` log and `numbers.json`. `--static-audit` runs the companion closing-link static visual audit (`scripts/motion-sheet/static-audit.ts`, backed by `tests/e2e/design-audit.ts`: safe-area containment, 2D pin salience, raw JSDoc/`....` prose hygiene, directory-handle collisions & `< 8 px` floor, and card layout hygiene) across the opened link, Fit, `⟲ Reset`, Reading, `Paper`, and `Show connections`.

| Option | What it does |
| --- | --- |
| `--bundle <built site>` | The build to capture, by default `dist/explorer`; `--label` names it on the sheet |
| `--against <built site>` | A second build, captured the same way and drawn above the first on the same time axis; `--against-label` names it |
| `--data shared\|own` | With `--against`: `shared` (the default) serves the `--against` build's code (`index.html` and `static/`, in the site and each sample) with the `--bundle` build's data, so that the comparison is of code. `own` serves each build with its own data. The sheet's heading says which was used |
| `--repeatable` | Captures the `--bundle` build three times on the stepped clock. It compares the second and the third run with the first, draws each comparison, and exits non-zero if any frame differs, faint or strong. Its lines say how strongly ("1 frame differs, all faintly (none by more than 28 of 255)"), so that a failure of noise is told at once from one an eye could see. Run this before reading a comparison |
| `--only <names>` | Only these scenarios: `landing`, `open-name`, `close-name`, `pin-neighbour`, `open-folder`, `close-folder`, `zoom-out-near`, `zoom-in-near`, `zoom-out-far`, `zoom-in-far`, `zoom-wheel-sweep`, `fit-and-reset` |
| `--static-audit` | Run the 3-pin closing-link static visual & UX audit (`Arrival`, `Fit`, `⟲ Reset`, `Reading`, `Paper`, `Show connections`) at `1440×900`, saving state screenshots and `static-audit/static-audit.json` (skips motion scenarios unless `--only` is also given) |
| `--check` | Exit non-zero when any automated motion oracle or `--static-audit` verdict fails (default exits 0 for baseline diagnosis) |
| `--clock stepped\|real\|both` | Which clock; both by default |
| `--cpu-throttle <n>` | Slows the page's processor `n` times through the DevTools protocol, for the look of a weak machine |
| `--order-starts <0 to 16>`, `--least-gain <per cent>` | The 2D map's Starts Before The Picture and Least Gain: written into the page's stored settings before it loads, and named in the sheet's file names (`starts2`, `gain0`) and heading. Without them the page keeps its defaults, 8 and 0.1 since the owner's decision of 2026-11-30 (2 and 0 while the two were that evening's trials), so `--order-starts 2 --least-gain 0` draws the search as it was before |
| `--search on\|off` | The 2D map's continuing search, off by default as the suite has it. With it on, the picture may rearrange once more after it arrives, as on a person's page |
| `--step`, `--before`, `--fold` | The real clock's grid: cells every 50 ms from 100 ms before the act; runs of more than 4 held cells folded |
| `--cell <px>`, `--across <n>` | The real clock's sheet: a cell's picture width (300 by default) and how many cells across (6). Use a larger cell when a judgment by eye needs the cards' text |
| `--runs <n>` | Makes each real-clock capture `n` times, each its own sheet (`.run-<k>`), to see what varies from run to run |
| `--out <dir>` | Where sheets and logs go; by default the open dev day's `Screenshots/motion-sheets/`, found as the layout lab finds the day |

Sheets (PNG) and logs (JSON) are written, named `<scenario>.<clock>` followed by whatever differs from a plain run: the two builds' labels, `cpu<n>`, `search`, or the plant. `numbers.json` collects every scenario's numbers, and every run also prints a table of them.

The same build captured twice shows what each clock's noise is:

- **On the stepped clock,** a press agreed to the pixel, one kind of press only after its first frame. The page's own wires at rest after a load differ by a few thousandths of a pixel from load to load, which tips their rounding to a hundredth, while every card's box and the camera agree. So frame 1 of a press may differ, and the arrival's first nine frames do, until the wires are next drawn. [The sheets of 2026-11-30](../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/Screenshots/motion-sheets/README.md#is-the-stepped-clock-repeatable-second-round-the-same-day) give each cause found and the two small differences not explained. `--repeatable` says, for the scenarios named, whether this is still so.
- **On the real clock,** the wait and the gaps vary by a few per cent between runs. So a difference between two builds is read from the stepped clock's comparison and from the shape of the real clock's rows, not from a few milliseconds.

The pictures go to a work folder (`--work`, by default a fresh temporary folder) and are removed at the end. `--keep-pictures` leaves them there for a maintainer looking into a capture. Run it through the browser lane, a few scenarios a hold: each real capture of this repository's map takes about 15 s, and more under `--cpu-throttle`.

### One picture for every few percent of change

`npm run motion:watch -- <page> <out.jpg> '<acts>'` is for whoever can read only still pictures. It opens the page, does with the mouse and the keys what it is told, and lays out a picture each time five percent of the window has changed, with the curve of change under them: a jump is a spike, an even move a low hill. The idea is the owner's (December 30, 2026); [what it found on the first day](../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-30/Research/watching-motion/README.md) had passed every check that looked at each step once it was at rest. Use it after every change to something that moves.

```bash
npm run motion:watch -- dist/explorer/index.html /tmp/turn.jpg '[{"do":"click","to":[513,403]}]' '[{"do":"wheel","notches":-3}]'
```

Each list of acts is a sheet of its own, and the window goes on from one to the next. `--change 4` shows a small thing that moves, such as one card. `hand.mjs` and `look.mjs` beside it are its two halves, for a longer walk where one looks before each step.

### Reusable VP8 & fixed-pixel capture helper

`scripts/motion-sheet/studio-helper.ts` (with unit tests in `studio-helper.test.ts`) collects shared boilerplate for ad-hoc VP8 walkthroughs and mouse-only studies: `serveStatic`, CSP-safe CSSOM pointer cue injection (`installPointerCue` / `buildPointerCueScript`), EBML `V_VP8` inspection (`inspectWebmCodec` / `assertVp8AndDecodable`), `createFixedPixelMouse` + `classifyDragMode` (pan/orbit drag counters per view), `verifyHtmlLinks`, and re-exports of `tests/e2e/browser-launch.ts`.

---

## Related

- [AGENTS.md](../AGENTS.md) — working rules and the commands that matter day to day
- [CLI Reference](guides/cli-reference.md) — user-facing commands
