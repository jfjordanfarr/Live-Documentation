# `.mdmd/layer-2/internal-tooling.mdmd.md`

## Metadata
- Layer: 4
- Archetype: document
- Code Path: `.mdmd/layer-2/internal-tooling.mdmd.md`
- File Bytes: 57009
- Generated At: 2026-12-08T22:05:34.807Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
_Current as of 2026-12-07._
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Internal Tooling Reference` {#symbol-internal-tooling-reference}
- Type: heading
- Source: [source](../../../layer-2/internal-tooling.mdmd.md#L1)

##### `Internal Tooling Reference` — Summary
_Current as of 2026-12-07._

#### `Metadata (heading)` {#symbol-metadata}
- Type: heading
- Source: [source](../../../layer-2/internal-tooling.mdmd.md#L5)

#### `Pre-commit gate` {#symbol-pre-commit-gate}
- Type: heading
- Source: [source](../../../layer-2/internal-tooling.mdmd.md#L14)

#### `npm run safe:commit` {#symbol-npm-run-safecommit}
- Type: heading
- Source: [source](../../../layer-2/internal-tooling.mdmd.md#L16)

##### `npm run safe:commit` — Summary
Runs, in order:

#### `After a push: npm run ci:status` {#symbol-after-a-push-npm-run-cistatus}
- Type: heading
- Source: [source](../../../layer-2/internal-tooling.mdmd.md#L28)

##### `After a push: npm run ci:status` — Summary
GitHub runs CI, the Pages build and CodeQL on every push to `main`, and nothing here is told what they found. After the owner pushes, read them: `npm run ci:status` asks GitHub which commit `main` is at and says, for each workflow run of that commit, green, RED or still running, with each red job's failed steps and failure annotations, how long `main` has been red and its last green push. `npm run ci:status -- <commit>` reads another commit. It needs no credentials (GitHub's public API allows about sixty unauthenticated calls an hour from one address; a report takes three to eight). The jobs' logs need credentials; the failed step's command is the one to run on a fresh checkout to see its error. Exit codes: 0 green, 1 red, 2 nothing red but something unfinished, cancelled or not started yet, 3 GitHub could not be asked. The Pages build runs for up to three hours on a cold history, so it may still be running when CI has finished; read it again later rather than waiting on it.

#### `npm run verify` {#symbol-npm-run-verify}
- Type: heading
- Source: [source](../../../layer-2/internal-tooling.mdmd.md#L34)

##### `npm run verify` — Summary
Lint, build, type-check, both Vitest projects, and link enforcement, without the rest of the chain.

#### `Tests` {#symbol-tests}
- Type: heading
- Source: [source](../../../layer-2/internal-tooling.mdmd.md#L40)

#### `The browser lane` {#symbol-the-browser-lane}
- Type: heading
- Source: [source](../../../layer-2/internal-tooling.mdmd.md#L60)

##### `The browser lane` — Summary
One machine runs every builder's browser. Until 2026-11-19 builders shared it by taking `flock -x /tmp/live-docs-browser.lock` round their runs by hand, each with a port of its own; one night of five to eight builders at once (Turns 36 and 37 of the November 18 session) showed seven faults in that, and each piece below answers one or more of them. The owner's aim that night: builders should "quickly hop in a browser, run their testing screenshots, and get back out".

#### `The engine in a page` {#symbol-the-engine-in-a-page}
- Type: heading
- Source: [source](../../../layer-2/internal-tooling.mdmd.md#L83)

##### `The engine in a page` — Summary
A standing check, since 2026-11-21 (the record, Turn 2), proving that the host-neutral `FileHost` engine and generator map every sample program and fixture inside a real Chromium page to the exact same Live Docs and graph index that Node writes. All 11 temporary Node stand-ins (`tests/page-scan/stand-ins/`) were deleted on 2026-11-24 once `FileHost`, `OutputSink`, `GrammarHost`, `GitHost`, and pure `enginePath.ts` shipped (`node-needs.json` is empty and `differences.json` is empty). See One Engine, Two Hosts for the shipped architecture and the initial probe.

#### `Oracle` {#symbol-oracle}
- Type: heading
- Source: [source](../../../layer-2/internal-tooling.mdmd.md#L97)

##### `Oracle` — Summary
The oracle measures the shipped generator against a compiler, which shares no mechanism with it. Both commands take a fixture directory and never write into it except under `expected/`.

#### `Proven on real repositories` {#symbol-proven-on-real-repositories}
- Type: heading
- Source: [source](../../../layer-2/internal-tooling.mdmd.md#L143)

##### `Proven on real repositories` — Summary
`npm run proof:real-repositories` is the standing run over public code shaped like real enterprise estates, since 2026-11-27 (the first table). For each corpus of the pinned list, `scripts/real-repositories/corpora.json` (a public address, a full commit, its licence and what it stands for), it:

#### `Proven on Windows` {#symbol-proven-on-windows}
- Type: heading
- Source: [source](../../../layer-2/internal-tooling.mdmd.md#L162)

##### `Proven on Windows` — Summary
`.github/workflows/windows.yml` (its Live Doc), since 2026-12-04: the tool on GitHub's hosted Windows machine, which is the Windows this project can reach, beside the same steps on Linux. The owner shows the scanning page on a Windows machine at work, opened from disk in Edge, and until this job nobody had opened it on Windows. It runs on a push to `main`, on demand, and daily; it is never required for a merge, and `ci.yml` keeps its default without a browser.

#### `SlopCop audits` {#symbol-slopcop-audits}
- Type: heading
- Source: [source](../../../layer-2/internal-tooling.mdmd.md#L183)

##### `SlopCop audits` — Summary
Markdown, asset, and Live Doc symbol hygiene across the repository, configured in `slopcop.config.json` and run automatically as stage 3 of `npm run safe:commit`. (Replaces the retired Nov-2025 specification `.mdmd/layer-3/slopcop.mdmd.md`.) The chat archive under `AI-Agent-Workspace/AgentSessionHistory/` (outside `Probes/`, `Research/`, and `Screenshots/`), legacy `Notes/`, and `scripts/` are excluded by default; `AI-Agent-Workspace/README.md`, `Memory/`, and `.mdmd/` are audited.

#### `Fixtures` {#symbol-fixtures}
- Type: heading
- Source: [source](../../../layer-2/internal-tooling.mdmd.md#L198)

##### `Fixtures` — Summary
Fixture workspaces live under `tests/integration/fixtures/` (hand-authored scenarios) and `tests/integration/programs/` (per-language sample programs, including the nine Rosetta implementations). They are plain directories that the integration suites and the oracle copy into a temporary workspace; the only thing written back is a fixture's `expected/` directory, by `oracle:index`. See Sample Programs.

#### `Other maintainer commands` {#symbol-other-maintainer-commands}
- Type: heading
- Source: [source](../../../layer-2/internal-tooling.mdmd.md#L204)

#### `Local Map layout lab` {#symbol-local-map-layout-lab}
- Type: heading
- Source: [source](../../../layer-2/internal-tooling.mdmd.md#L219)

##### `Local Map layout lab` — Summary
`npm run layout:lab -- <capture|sweep|restarts|verify> <bundle/scope>` captures a deck scope's cards from the built page (the deck's scopes with every connected file a card; `shelf/folded` with performance-budget hub folding active, `HUB_LIMIT = 48`, its closed folders held at the page's measure of them), sweeps the pure layout's levers headlessly, compares ordering starts with the page's costs, or verifies a configuration in the page with the deck's instrument. Run reports go to the open dev day's `Probes/layout-lab/` under `AI-Agent-Workspace/AgentSessionHistory/<year>/<month>/<day>/`, the newest day directory that holds a session's record. Page captures are disposable and rebuilt on demand, not committed.

#### `Contact sheet` {#symbol-contact-sheet}
- Type: heading
- Source: [source](../../../layer-2/internal-tooling.mdmd.md#L223)

##### `Contact sheet` — Summary
`npm run contact:sheet -- --bundle <built bundle> --preset <repository|estate|tidepool> --out <dir>` draws one built Explorer at 1,440 by 900 in a fixed list of views (the 2D map with a directory open at three zooms, a pinned file, both keys, the 3D map at its start, pinned and in Structure with assets and documents, the history's Dim and Glow, the World Map light and dark, the reader and Knowledge Center; those the bundle cannot show are left out) and writes each picture and `sheet.png`, one image of labelled tiles. `--hook <module>` names a module whose default export runs on each fresh browser context before its page loads, for a saved setting such as a palette; `--label` names the sheet; `--dir` and `--pin` replace a preset's directory and file; `--only` draws named views. Written for the colour pass of 2026-11-16, so that palettes are compared over the same views; its pictures go to scratch or the day's probe folder.

#### `Motion sheet` {#symbol-motion-sheet}
- Type: heading
- Source: [source](../../../layer-2/internal-tooling.mdmd.md#L227)

##### `Motion sheet` — Summary
`npm run motion:sheet` captures an interaction of a built Explorer as many closely spaced pictures and lays them out in a grid, with a log beside each sheet. It is for checking that motion is sane when a change may alter it. The owner asked for it on 2026-11-30, before the 2D map was made quick: "taking many closely-spaced screenshots and placing them in a grid to make sure the motion is sane" (Turn 1). It grew out of the blind trial of 2026-11-27 (its method). That trial found two things. Events (a flash, a jump, a stall, a late arrival) are read reliably from such frames when an untouched sibling sits beside them. Curves are read only from logged positions.

#### `Related` {#symbol-related}
- Type: heading
- Source: [source](../../../layer-2/internal-tooling.mdmd.md#L313)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`README.Dependencies on the Container's Own Disk`](../../.devcontainer/README.md.mdmd.md#symbol-dependencies-on-the-containers-own-disk)
- [`README.The Host's Graphics Card (Windows, WSL2)`](../../.devcontainer/README.md.mdmd.md#symbol-the-hosts-graphics-card-windows-wsl2)
- [`windows`](../../.github/workflows/windows.yml.mdmd.md)
- [`cli-reference.mdmd`](../layer-1/guides/cli-reference.mdmd.md.mdmd.md)
- [`vision.mdmd`](../layer-1/vision.mdmd.md.mdmd.md)
- [`engine-and-hosts.mdmd`](../layer-3/engine-and-hosts.mdmd.md.mdmd.md)
- [`live-documentation-explorer.mdmd.Remediation work`](../layer-3/live-documentation-explorer.mdmd.md.mdmd.md#symbol-remediation-work)
- [`polyglot-adapters.mdmd.Known Blind Spots and Open Reader Work`](../layer-3/polyglot-adapters.mdmd.md.mdmd.md#symbol-known-blind-spots-and-open-reader-work)
- [`sample-programs.mdmd`](../layer-3/sample-programs.mdmd.md.mdmd.md)
- [`AGENTS`](../../AGENTS.md.mdmd.md)
- [`browser-lane`](../../scripts/browser-lane.mjs.mdmd.md)
- [`e2e-bundles`](../../scripts/e2e-bundles.mjs.mdmd.md)
- [`served-build`](../../tests/e2e/served-build.ts.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->
