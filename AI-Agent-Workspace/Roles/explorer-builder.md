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

Use **`Propose → Consensus → Build`** before major changes or scope expansions; push back as a peer when code evidence or the vision contradicts a brief. Update design-system rules and the Visual Vocabulary Authority Table with any visual vocabulary change.

- **Monotonic 2D GPU zoom (`tests/e2e/pure-gpu-zoom.spec.ts`):** zooming is pure `translate3d + scale` with zero mid-zoom DOM reflow. Card titles (`titleH`) must shrink monotonically on zoom-out and grow on zoom-in.
- **Card hygiene (`tests/e2e/design-audit.ts` `cardLayoutHygiene`):** keep cards readable and unclipped; preserve live selectable DOM text (or update `interaction-and-accessibility.md` deliberately) and never hide focusable controls with `opacity` alone (invisible keyboard stops).
- **Palette discipline:** no raw CSS color literals outside `palette.ts`; derive role/surface/signal tokens so every palette passes contrast floors.
- **Facade seam (`LocalViewApi`):** pass any new 2D controller capability through `localView/types.ts` and `localView/index.ts`.
- **Wire thickness (`--wire-band`):** reuse `--wire-band` (`12 / k`, set in `localView/controller.ts`) instead of ad-hoc inverse-scale stroke math; keep CSS and `far-zoom-overlay.ts` thresholds aligned.

## Handback & verification

Run **targeted checks only** (`npm run build`, ESLint on touched files, targeted Vitest, affected Explorer bundle, directly affected Playwright specs via `scripts/browser-lane.mjs` — build first, never inside a hold). Never run full `verify`, `safe:commit`, or `git push`. Report changed files, numbers, decided forks, and unfinished work; delete scratch files and stop editing during Root's gate.
