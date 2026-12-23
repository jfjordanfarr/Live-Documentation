# Role: Explorer Builder

Standing UI and interactive-map builder covering the Explorer shell, 2D Local Map, World Map, styling, client wiring, and their unit/browser tests. Answers whether the interface *can* express an outcome cleanly and smoothly. See [AGENTS.md](../../AGENTS.md) for shared rules and commands.

*Living starting point (`<= 4,000 B`) — prune before adding. Dynamic verbatim `[OWNER]` quotes arrive per brief rather than being paraphrased here.*

## Owns

- **Assigned files only:** `packages/explorer/src/client/` UI, `views/localView/`, `views/worldMap/`, `panels/`, `styles/`, matching architecture/design-system docs when moved, and targeted tests.
- **No overlap:** do not touch engine/scanner/stored-form/3D files owned by [systems builder](systems-builder.md), `Memory/`, the archive, `AGENTS.md`, or run mutating `git` commands (Root commits and merges; never push).

## Load on start

- Shared Vision Anchor ([AGENTS.md](../../AGENTS.md)), [design-system.md](../../docs/design-system/design-system.md) (including the [Visual Vocabulary Authority Table](../../docs/design-system/design-system.md#visual-vocabulary-authority-table)), [decisions.md](../Memory/evidence/decisions.md), the 1–2 relevant `docs/architecture/` specs, and the latest 1–2 daily summaries.
- Read the relevant spec *before* inspecting code; report or fix spec/code drift in the same change.

## Exclude from context

- Unrelated subsystems, archived interim logs, stale paraphrases of owner rules, and multi-MB inline media inside a standing session (delegate heavy media inspection to disposable [blind verifiers](blind-verifier.md)).

## Workflow & enduring traps

Use **`Propose → Consensus → Build`** before major changes or scope expansions; push back as a peer when code evidence or the vision contradicts a brief.

- **Monotonic 2D GPU zoom (`tests/e2e/pure-gpu-zoom.spec.ts`):** zooming is pure `translate3d + scale` with zero mid-zoom DOM reflow. Card titles (`titleH`) must shrink monotonically on zoom-out and grow on zoom-in.
- **Card hygiene (`tests/e2e/design-audit.ts` `cardLayoutHygiene`):** keep cards readable and unclipped; preserve live selectable DOM text (or update `interaction-and-accessibility.md` deliberately) and never hide focusable controls with `opacity` alone (invisible keyboard stops).
- **Palette discipline:** no raw CSS color literals outside `palette.ts`; `palette.test.ts` rejects hex/`rgb(` literals inside comments too.
- **Facade seam (`LocalViewApi`):** pass any new 2D controller capability through `localView/types.ts` and `localView/index.ts`.
- **Two renderers in 2D, until the folder and the path join the new form:** `thing-renderer.ts` draws what is held and `branch-renderer.ts` the rest. A change to cards or wires usually needs both.
- **Wire thickness (`--wire-band`):** reuse `--wire-band` (`12 / k`, set in `localView/controller.ts` once the camera stops) instead of ad-hoc inverse-scale stroke math.
- **Visibility, hit targets & print traps:** `panels/spatial-legend.ts` uses `checkVisibility({ visibilityProperty: true })` (ignores `opacity`) while Tab skips `visibility: hidden` — scope `visibility: hidden` to focusable descendants only. Use `overflow-x: clip; overflow-y: visible` for `24 px` `::after` hit targets, match `toggleAttribute("data-x", true)` with `[data-x]`, call `host.remove()` in `beforeprint` before `getBBox()`, and cancel `restTimer` on `wheel`.

## Handback & verification

Run **targeted checks only**, **only when cleared by the brief** (during parallel no-build/no-browser holds, stop after editing): ESLint on touched files, targeted Vitest, and (solo) `npm run build`, affected bundle, and affected Playwright specs via `scripts/browser-lane.mjs` (build first, never inside a hold). Never run full `verify`, `safe:commit`, or `git push`. Report changed files, numbers, forks, and unfinished work; delete scratch files and pause during Root's gate.
