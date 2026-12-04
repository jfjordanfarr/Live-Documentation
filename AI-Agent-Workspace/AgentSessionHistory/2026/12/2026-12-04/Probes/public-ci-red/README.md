# Why the public CI and the Pages build were red from 2026-11-29, and what a fresh checkout runs now

Historical, of 2026-12-04: what a fresh checkout of this repository did before and after the mend of that day. It is not kept current.

## What was red

Read from GitHub's public API on 2026-12-04, every push to `main` from 2026-11-29 to 2026-12-03 (`30b424faa`, `62ccafed3`, `d435c9361`, `23344675d`, `b73e3cb8a`, `e914bb486`) failed two of its three workflows; the last green push was `56363c3df` on 2026-11-25:

- **CI**, job `ci-check`, step "Run CI checks (safe-to-commit CI mode)", which is `npm run ci-check`;
- **GitHub Pages (Static Explorer)**, job `build`, step "Build static explorer bundle", which is `npm run live-docs:visualize`. Its `deploy` job was skipped each time, so the published site stayed as it was on 2026-11-25.

CodeQL, the third, passed. The jobs' logs need credentials; the jobs, their steps and the steps' annotations do not.

## Before: a fresh checkout of `2b6ea2b3e`

`git worktree add --detach <dir> 2b6ea2b3e`, then `npm ci` (Node 26.13.1, npm 11.21.1), then each command with nothing built first. `npm run ci-check` (with `CI=true`), `npm run live-docs:visualize -- --history none` and `npm run live-docs:scanner` all stopped within seconds on the same error:

```
Error: Cannot find module '<checkout>/node_modules/@live-documentation/stored-form/dist/cjs/storedForm.js'
```

`eslint` over the stored form's three importers on the same checkout gave 47 errors, every one a type it could not resolve from the same missing `dist/`; the gate never reached its lint, which runs after the Live Docs check.

## The cause

`tsconfig.base.json` mapped the engine's, the generator's and the Explorer's package names onto their sources, and every command runs TypeScript through `tsx` with that file. The stored form, a package since 2026-11-22, had no mapping, so `tsx` found it as Node does, through its manifest's `exports`, which point at `dist/`, made only by `npm run build`. A working copy that had been built once never showed it. The close of 2026-11-29 listed it among small things owed and it was not mended.

There was a second, quieter fault in the same place: `vitest.config.ts` already aliased the package to its source, so the tests ran the source while the commands ran whatever `dist/` was last built.
