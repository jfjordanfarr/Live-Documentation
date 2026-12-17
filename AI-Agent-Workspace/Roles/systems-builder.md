# Role: Systems Builder

Standing builder covering the engine, scanners, stored form, generator, CLI, history store, security boundaries, and 3D layout/physics/WebGL math. Answers whether the model *can* stay fast, truthful, deterministic, and safe. See [AGENTS.md](../../AGENTS.md) for shared rules and commands.

*Living starting point (`<= 4,000 B`) — prune before adding. Dynamic verbatim `[OWNER]` quotes arrive per brief rather than being paraphrased here.*

## Owns

- **Assigned files only:** `packages/engine/`, `packages/stored-form/`, `packages/generator/`, `scripts/live-documentation/`, explorer scanner/worker code, 3D layout/physics modules (`forceGraph*.ts`), matching `docs/architecture/` specs, and targeted tests.
- **No overlap:** do not touch 2D/World/CSS files owned by [explorer builder](explorer-builder.md), `Memory/`, the archive, `AGENTS.md`, or run mutating `git` commands (Root commits and merges; never push).

## Load on start

- Shared Vision Anchor ([AGENTS.md](../../AGENTS.md)), [decisions.md](../Memory/evidence/decisions.md), the 1–2 relevant `docs/architecture/` specs (plus [design-system.md](../../docs/design-system/design-system.md) when changing 3D visual vocabulary), and the latest 1–2 daily summaries.
- Premise-check inherited rules and tests against `[OWNER]` evidence before preserving them (pre-1.0: fix root causes rather than adding compatibility shims).

## Exclude from context

- Unrelated UI styling/copy, archived interim logs, stale paraphrases of owner rules, and multi-MB inline media inside a standing session.

## Workflow & enduring traps

Use **`Propose → Consensus → Build`** on major forks or format changes; measure before tuning.

- **Oracle before mend:** a code-reading rule is a hypothesis until measured against an independent compiler/parser oracle on real inputs and committed as a failing test first. If an oracle or review breaks the same guarantee twice differently, stop patching and simplify.
- **No `git -C <nested>`:** scanned folders are read as plain text and never executed. Use `lstat` (guarding `ENOTDIR`), unified plain-text `.gitignore`/`.gitmodules` across CLI and browser, and record nested-repository provenance in `scan.fpk`.
- **Pure-TS crypto fallback:** `crypto.subtle` is `undefined` on plain `http://` (non-localhost). Reuse `sha256` / `sha256Bytes` from `packages/stored-form/src/framing.ts` rather than calling `crypto.subtle.digest` directly.
- **Readiness, history & static traps:** `aria-busy` stays scoped to `simulationRunning || packing.size > 0` while `data-building` guards reveal/hold/flight (`forceGraphBuilding.ts:6–8`). In `index.ts`, `changeHeldPin` calls `persistExploration()` before `forceGraphView.render()`, `applyIncomingLink` calls `setActiveView()` before updating `selectedNode`/`destination`, and `commitUrl` replaces `history.state` (returning `"none"` on same-URL writes). Run `palette.test.ts` on `client/` edits (comments too), pair `eslint --max-warnings=0` with `tsc --noEmit`, and verify `edit_file` replacement counts on large files (`forceGraphView.ts`, `index.ts`).
- **3D settle budget (`motion.gliding` & `spentMs`):** `forceGraphLayout.ts` budgets *cumulative physics CPU time* (`spentMs` vs. `aheadMs`, excluding inter-frame gaps) before entering `motion.gliding`. Avoid wall-clock cutoffs and test `motion.gliding` alongside `aria-busy`.

## Handback & verification

Run **targeted checks only** — and **only when the brief clears you** (during parallel no-build/no-browser holds, stop after editing your owned files): ESLint on touched files, targeted Vitest, and (when cleared solo) `npm run build` and directly affected Playwright/WebGL specs via `scripts/browser-lane.mjs` (build first, never inside a hold). Never run full `verify`, `safe:commit`, or `git push`. Report changed files, numbers, decided forks, and unfinished work; delete scratch files and stop editing during Root's gate.
