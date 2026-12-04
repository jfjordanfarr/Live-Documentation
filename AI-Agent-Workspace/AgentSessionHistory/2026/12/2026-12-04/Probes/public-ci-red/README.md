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

## The mend, and what was weighed

`tsconfig.base.json` maps `@live-documentation/stored-form` onto `packages/stored-form/src/storedForm.ts`, as it maps the other three packages. Three forms were weighed:

- **A mapping onto the source (chosen).** One form of the code in development: the commands, the tests (already) and the page's bundle (esbuild reads the same `paths`) all run the source, and lint resolves the types without a build. It is what the other three packages do. The package's manifest is untouched and still exports `dist/` to `import` and `require`, which is what it needs to stand alone as a published package; the mapping is this repository's view of it, not the package's. Its cost: the compiled projects that import it (the generator's, the Explorer's, the Explorer page's and the tests' type-checks) would have checked its source under their own options, and failed on its `rootDir` and on `String.prototype.isWellFormed`, which needs the ES2024 library the stored form declares and they do not. So its project became `composite`, and those four reference it and read its declarations, built first by `npm run build`, as the generator and the Explorer already read the engine's.
- **A build the commands take themselves** (a `prepare` script, or the gate building first). It keeps two forms of the code, so a stale `dist/` goes on standing in for the source in any command run without a fresh build, and every command or install pays for a build that the other three packages do without.
- **An export condition naming the source** (a `source` condition in the manifest, with `--conditions` for Node). It changes what the published package promises, pointing at a `src/` its `files` do not ship.

The mapping moves the history's lens key (it keys on `tsconfig.base.json` and every file of the stored form but its tests), so the Pages build's next history starts cold under a new lens, as it does after any change to the engine or the generator.

`scripts/workspace-sources.test.ts`, in the unit project, now fails when any import of a workspace package is not mapped onto that package's source. Run against `2b6ea2b3e` it failed and named `@live-documentation/stored-form (imported by packages/explorer/src/client/scanner-ui.ts)`; after the mend it passes.
