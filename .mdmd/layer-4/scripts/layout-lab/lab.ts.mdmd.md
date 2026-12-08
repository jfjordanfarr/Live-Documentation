# `scripts/layout-lab/lab.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/layout-lab/lab.ts`
- Entry: command `layout:lab` of [`package.json`](../../package.json.mdmd.md)
- File Bytes: 29309
- Generated At: 2026-12-08T20:42:25.231Z

## Authored
### Purpose

The layout lab's command line: capture a retained scope, sweep and compare layout settings, run the continuing competition headlessly, and verify a configuration in the page.

### Notes

`npm run layout:lab -- capture|sweep|restarts|widen|refine|verify|spatial|drift|approximation <bundle/scope> [options]`. Capture writes the scope's capture under the open dev day's probe folder and runs the drift check at once; sweep evaluates the baseline, each lever alone and the sampled grid, and writes a markdown and a JSON report; restarts (2026-10-06) lays out every start of the order step alone (`--starts`, eight by default) and tries a grid of the page's costs (`--costs crossing=a,b;height=c,d`), saying at each which start the page would keep and which the full weighted score prefers; verify compares the lab's numbers for a configuration with the deck's reading of the page rendered with it, and says which start each drew and how long the page's layout took. The bundles must be built first. Reports go to the open dev day's `Probes/layout-lab/`, under `AI-Agent-Workspace/AgentSessionHistory/<year>/<month>/<day>/`, unless `--out` says otherwise. The open dev day is the newest day directory that holds a session's record, so a dev day that runs past midnight keeps its reports together and the clock does not choose the folder (since the archive's move of 2026-11-18, [where things are](../../../../AI-Agent-Workspace/AgentSessionHistory/README.md#where-things-are)). A dated folder for the reports was the owner's choice of 2026-10-06 ([Turn 9](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-06/2026-10-06.1.record.md#turn-9)). Since 2026-11-30 the open dev day is found by [`dev-day.ts`](dev-day.ts.mdmd.md), shared with the motion sheet.
- `restarts` also simulates the ordering-seed part of the search over the tabulated starts (`--churn 0,50,100,200,400` by default, `--first` the starts before paint, `--patience` the search's), printing each churn cost's moves and final picture (2026-10-07).
- `widen` (2026-10-07) tabulates the starts at every setting of the ranking's and the order's levers (`--grid`, by default `rankingPull=0,1,2,5;rankingTie=fewest,right,left;orderSweeps=2,4,8`; `--starts`, 16 by default) and simulates the ordering-seed search at each (`--churn` one cost, `--first` and `--patience` the page's defaults), writing `<scope>-wide.md` and its JSON under the day's probe folder; the October 7 run reported about nine minutes for 36 settings of 33 starts on the repository scopes and under a minute on the estate; those are historical measurements, not a runtime guarantee.

`drift` (2026-10-17) toggles one file type out of the full 3D picture and back in for a number of cycles (`--cycles`, five by default; `--ticks`, three hundred for the first settle), each change fed from the carried positions as the page feeds it, at every setting of `--gravity`, `--range` and, since 2026-10-18, `--energy` named (the page's default energy alone when none is; one is the full reheat the page made of every change before that day), in either or both layouts, and writes the table of extents, unchanged spheres' moves and ticks to settle under the day's probe folder; the measure is `drift.ts`, made for ticket C5 of [the change-over-time plan](../../../layer-3/change-over-time.mdmd.md#open-questions) and extended for its C2. Since 2026-10-28 it also takes `--approximation`, settings of the repulsion's approximation to measure the drift at.

`approximation` (2026-10-28) measures the repulsion's approximation against the exact sum, through [`approximation.ts`](approximation.ts.mdmd.md), at every setting `--approximations` names (0.3, 0.5, 0.7, 0.9 and 1.2 by default): with `--large` a large bundle's `explorer-data.json` and `--state` a file holding an address it is shown at, one evaluation's time at D3's seed at the picture's first spheres (`--counts`, a thousand and five thousand by default) and all of them, the forces' error there and, with `--tick`, the page's first tick at that setting; for each comma-separated scope's bundle, in either or both layouts, the forces' error at the exact field's rest and the pictures eased to rest from one seed, beside two measures of noise, the exact sum taken in another order and the exact rest eased again. It writes `measurements.md` and its JSON (`--label` renames them) under the day's probe folder's `approximation`. It was made for the owner's decision of that day that an approximation may be the 3D field's default, after the T3 bundle's 3D view froze on 2026-10-27; the large bundle is read where it lies and never rebuilt.

`refine` runs the same interleaved ordering and membrane-alignment competition as the page, from the captured measurements, and writes first/final metrics, all trial decisions and final geometry. `--starts`, `--patience` and `--churn` set the continuing search; `--config` accepts JSON or `@file`; `--label` and `--out` name the reports. The first-paint sweep and the ordering-only `restarts`/`widen` reports remain distinct tools. Shape-cost grids can vary `evenness`, `levelness` and `steps` while retaining the configured values for terms not varied. This command was added for the [October 13 weighted shape work](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-13/2026-10-13.1.record.md#turn-2--recovered-owner-scope-reply).

Every command accepts --preset compact|relaxed. The spatial command runs the shared D3 forces and graph projection, including optional --tests, --assets and --related-docs filters and `--layout connections|structure` (2026-10-14), then writes Markdown and complete JSON with coordinates, counts and diagnostics. The named scope identifies attention; all filtered files participate in the forces. Refinement, verification and spatial layout accept the page’s exported settings as --config @file. This supports [the shared-preset design](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-13/2026-10-13.1.record.md#turn-6--shared-presets-and-advanced-tuning-approved-for-implementation).
- `drift` gained `--spring a,b,c` on 2026-10-18, the springs' strength as a multiple of D3's rule, so that the owner's settings by eye could be measured for drift ([Turn 9](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-17/2026-10-17.1.record.md#turn-9)); the page's default alone when none is named.

Since 2026-10-21 `--ticks` is the most ticks any one easing may take, in `spatial` and `drift` alike, twenty thousand by default, since both run the page's motion until still; `drift` sweeps `--tether` beside the energy ([Turn 5](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-21/2026-10-21.1.record.md#turn-5)).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The layout lab: a headless sweep over the Local Map's layout levers, each
configuration laid out by the page's own ranking, order, scene and
placement with a capture of the page's cards in the page's place, scored
on the signals the still-picture deck reads, and reported for a person to
read. Commands:

  npm run layout:lab -- capture <bundle/scope> [--out <dir>]
  npm run layout:lab -- sweep <bundle/scope> [--capture <file>] [--grid <spec>] [--sample <n>] [--seed <n>] [--weights k=v,...] [--label <name>] [--out <dir>]
  npm run layout:lab -- restarts <bundle/scope> [--capture <file>] [--starts <n>] [--costs <spec>] [--churn a,b,c] [--first <n>] [--patience <n>] [--weights k=v,...] [--config <json>] [--label <name>] [--out <dir>]
  npm run layout:lab -- widen <bundle/scope> [--capture <file>] [--grid <spec>] [--starts <n>] [--churn <n>] [--first <n>] [--patience <n>] [--weights k=v,...] [--config <json>] [--label <name>] [--out <dir>]
  npm run layout:lab -- refine <bundle/scope> [--capture <file>] [--starts <n>] [--churn <n>] [--patience <n>] [--least-gain <per cent>] [--config <json or @file>] [--label <name>] [--out <dir>]
  npm run layout:lab -- verify <bundle/scope> --config <json or @file> [--capture <file>] [--shot <png>]
  npm run layout:lab -- spatial <bundle/scope> [--preset compact|relaxed] [--config @export.json] [--ticks <most>] [--code true|false] [--tests true|false] [--assets true|false] [--docs true|false] [--unsupported true|false] [--layout flow|structure] [--out <dir>]
  npm run layout:lab -- drift <bundle/scope> [--preset compact|relaxed] [--layout flow|structure|both] [--gravity a,b,c] [--range a,b,c] [--approximation a,b,c] [--spring a,b,c] [--energy a,b,c] [--tether a,b,c] [--cycles <n>] [--ticks <most>] [--toggle tests|assets|none] [--label <name>] [--out <dir>]
  npm run layout:lab -- approximation <bundle/scope>[,<bundle/scope>...] [--preset compact|relaxed] [--layout flow|structure|both] [--approximations a,b,c] [--ticks <most>] [--large <explorer-data.json> --state <file holding an address>] [--name <name>] [--counts a,b] [--runs <n>] [--tick <approximation>] [--label <name>] [--out <dir>]

Every command accepts --preset compact|relaxed; refinement, verification and
spatial layout also accept the settings JSON exported by the page.

The scopes are the deck's: repository/five, repository/chain, estate/five,
estate/chain. The bundles must be built first (`npm run live-docs:visualize`
and `:estate`). Reports go under the open dev day's probe folder unless `--out` says
otherwise. `widen` tabulates the starts at every setting of the ranking's
pull and tie rule and the order's sweeps (its default grid, or `--grid`)
and reports which start each judge would keep at each. `drift` toggles one
file type out of the full 3D picture and back in for a number of cycles,
each change eased as the page eases it at every setting of the update
energy named (`--energy`, the page's default alone by default), of the
tether, of gravity, of the repulsion's reach and of its approximation, and
tabulates the picture's extent after each cycle beside how far the
unchanged spheres moved and how many ticks each change took to be still
(2026-10-17, the energy 2026-10-18, the motion and its tether 2026-10-21).
`approximation` measures the repulsion's approximation against the exact
sum at each setting named (2026-10-28): with `--large` and `--state`, one
evaluation's time at D3's seed of a large bundle as a saved address shows
it, at its first spheres (`--counts`) and all of them, the forces' error
there and, with `--tick`, the first tick at that setting; for each scope's
bundle, the forces' error at the exact field's rest and the pictures eased
to rest from one seed at every setting, against the exact one's, with the
exact sum taken in another order (every cell opened) as the measure of
noise. Its report goes under the open dev day's probe folder's `approximation`.
`--ticks` is the most ticks any one easing may take, in `spatial`, `drift`
and `approximation` alike.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs/promises`
- `node:path` - `path`
- `node:process` - `process`
- [`layout-presets.applyLayoutPreset`](../../packages/explorer/src/client/layout-presets.ts.mdmd.md#symbol-applylayoutpreset)
- [`layout-presets.applyLayoutSettings`](../../packages/explorer/src/client/layout-presets.ts.mdmd.md#symbol-applylayoutsettings)
- [`layout-presets.readLayoutSettings`](../../packages/explorer/src/client/layout-presets.ts.mdmd.md#symbol-readlayoutsettings)
- [`local-storage.getDefaultTuning`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-getdefaulttuning)
- [`types.SpatialLayout`](../../packages/explorer/src/client/types.ts.mdmd.md#symbol-spatiallayout) (type-only)
- [`StaticExplorerData`](../../packages/explorer/src/shared/staticExplorerData.ts.mdmd.md#symbol-staticexplorerdata) (type-only)
- [`approximation.ApproximationReport`](./approximation.ts.mdmd.md#symbol-approximationreport) (type-only)
- [`approximation.firstTick`](./approximation.ts.mdmd.md#symbol-firsttick-function)
- [`approximation.forceErrors`](./approximation.ts.mdmd.md#symbol-forceerrors)
- [`approximation.renderApproximationReport`](./approximation.ts.mdmd.md#symbol-renderapproximationreport)
- [`approximation.restPictures`](./approximation.ts.mdmd.md#symbol-restpictures)
- [`approximation.restSubject`](./approximation.ts.mdmd.md#symbol-restsubject)
- [`approximation.savedPicture`](./approximation.ts.mdmd.md#symbol-savedpicture-function)
- [`approximation.seatedPrefix`](./approximation.ts.mdmd.md#symbol-seatedprefix)
- [`approximation.timeEvaluations`](./approximation.ts.mdmd.md#symbol-timeevaluations)
- [`Capture`](./capture.ts.mdmd.md#symbol-capture) (type-only)
- [`capture.captureScope`](./capture.ts.mdmd.md#symbol-capturescope)
- [`capture.readCaptureFile`](./capture.ts.mdmd.md#symbol-readcapturefile)
- [`capture.writeCapture`](./capture.ts.mdmd.md#symbol-writecapture)
- [`dev-day.openDevDay`](./dev-day.ts.mdmd.md#symbol-opendevday)
- [`drift.DriftReport`](./drift.ts.mdmd.md#symbol-driftreport) (type-only)
- [`drift.measureDrift`](./drift.ts.mdmd.md#symbol-measuredrift)
- [`drift.rangeOf`](./drift.ts.mdmd.md#symbol-rangeof)
- [`drift.renderDriftReports`](./drift.ts.mdmd.md#symbol-renderdriftreports)
- [`drift.toggledArchetype`](./drift.ts.mdmd.md#symbol-toggledarchetype)
- [`evaluate.LabConfig`](./evaluate.ts.mdmd.md#symbol-labconfig) (type-only)
- [`evaluate.baselineConfig`](./evaluate.ts.mdmd.md#symbol-baselineconfig)
- [`evaluate.driftOf`](./evaluate.ts.mdmd.md#symbol-driftof)
- [`evaluate`](./evaluate.ts.mdmd.md#symbol-evaluate)
- [`refine`](./refine.ts.mdmd.md#symbol-refine)
- [`refine.refinementJson`](./refine.ts.mdmd.md#symbol-refinementjson)
- [`refine.renderRefinement`](./refine.ts.mdmd.md#symbol-renderrefinement)
- [`report.ReportRow`](./report.ts.mdmd.md#symbol-reportrow) (type-only)
- [`report.RunReport`](./report.ts.mdmd.md#symbol-runreport) (type-only)
- [`report.differences`](./report.ts.mdmd.md#symbol-differences)
- [`report.renderMarkdown`](./report.ts.mdmd.md#symbol-rendermarkdown)
- [`report.toJson`](./report.ts.mdmd.md#symbol-tojson)
- [`restarts.DEFAULT_WIDE_GRID`](./restarts.ts.mdmd.md#symbol-default_wide_grid)
- [`restarts.parseCosts`](./restarts.ts.mdmd.md#symbol-parsecosts)
- [`restarts.renderRestarts`](./restarts.ts.mdmd.md#symbol-renderrestarts)
- [`restarts.renderWide`](./restarts.ts.mdmd.md#symbol-renderwide)
- [`restarts.simulateSearch`](./restarts.ts.mdmd.md#symbol-simulatesearch)
- [`restarts.tabulateStarts`](./restarts.ts.mdmd.md#symbol-tabulatestarts)
- [`restarts.trialCosts`](./restarts.ts.mdmd.md#symbol-trialcosts)
- [`restarts.widenStarts`](./restarts.ts.mdmd.md#symbol-widenstarts)
- [`scopes.ScopeRun`](./scopes.ts.mdmd.md#symbol-scoperun) (type-only)
- [`scopes.findScope`](./scopes.ts.mdmd.md#symbol-findscope)
- [`scopes.loadBundleData`](./scopes.ts.mdmd.md#symbol-loadbundledata)
- [`scopes.loadBundleGraph`](./scopes.ts.mdmd.md#symbol-loadbundlegraph)
- [`scopes.scopeSlug`](./scopes.ts.mdmd.md#symbol-scopeslug)
- [`spatial.renderSpatialReport`](./spatial.ts.mdmd.md#symbol-renderspatialreport)
- [`spatial.spatialReport`](./spatial.ts.mdmd.md#symbol-spatialreport)
- [`sweep.DEFAULT_GRID`](./sweep.ts.mdmd.md#symbol-default_grid)
- [`sweep.configurations`](./sweep.ts.mdmd.md#symbol-configurations)
- [`sweep.oneAtATime`](./sweep.ts.mdmd.md#symbol-oneatatime)
- [`sweep.parseGrid`](./sweep.ts.mdmd.md#symbol-parsegrid)
- [`sweep.parseWeights`](./sweep.ts.mdmd.md#symbol-parseweights)
- [`verify.compareTable`](./verify.ts.mdmd.md#symbol-comparetable)
- [`verify.verifyConfig`](./verify.ts.mdmd.md#symbol-verifyconfig)
<!-- LIVE-DOC:END Dependencies -->
