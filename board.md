# Live Documentation estate

## Metadata
- Layer: 3

## Authored
### Purpose
This repository as the estate it is meant to be: the parts that exist, drawn from their docs, and beside them the delivery shape chosen on 2026-10-10, drawn as imagined pieces until each is built. Since November 2026 two delivery paths stand alongside each other: the single-file browser scanning page (`live-documentation-scanner.html`, built from `packages/engine`, `packages/generator`, `packages/stored-form`, and `packages/explorer` and shipped beside the hosted Explorer on GitHub Pages) for zero-install local scanning in a browser, and the planned `live-documentation` CLI package (plus GitHub Action, VS Code panel, publish/CI/Pages workflows, and npm registry) drawn below as imagined pieces that fill in as their folders arrive.

### Notes
Written by hand on 2026-09-28 and re-authored on 2026-10-10 after [the delivery-shape probe](AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-10/Probes/delivery-shape.md) to draw the package-first delivery shape trimmed to pieces that are, or will be, directories of interconnected files ("A colleague is not a pseudo-directory to one day be populated with interconnected files. Meanwhile, a deployment target of almost any kind _is_ a directory populated with interconnected files.").

What exists comes from the docs: `packages/engine`, `packages/generator`, and `packages/explorer` (plus `packages/stored-form`, added in November 2026 for the compact binary `.fpk` substrate and scanning page, not yet broken out as its own declared tile below), `scripts/`, `tests/`, and the carved `programs` and `fixtures` directories so test samples do not pollute the repository's own openings. What is imagined has no `From`: the `live-documentation` package, the `action`, `vscode-panel`, the three workflows, the `pages` site, and the `registry`. Declared wires carry the mechanism (`import`, `npx live-documentation`, `npm run ci-check`, etc.) and become observed evidence when real folders arrive or when World Map T4 reads workflow files. Read the board with `npm run live-documentation:board -- board.md`; `tests/integration/live-docs/board.test.ts` and `tests/e2e/world-map.spec.ts` keep it valid against the docs.

Nothing in the repository is the published `live-documentation` npm package yet (the old non-publishable `packages/cli` shell was removed on 2026-11-19 at the owner's word, [Turn 2](AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/2026-11-19.1.record.md#turn-2)). Its planned binary name (`live-documentation`) and commands (`generate`, `lint`, `inspect`, `visualize`, `orphans`, `history`, `board`, `leave-out`, `scanner`, `link`) live under `scripts/live-documentation/` until compiled into that package. Meanwhile, the zero-install single-file browser scanning page (`npm run live-documentation:scanner`, documented in [Engine and Hosts](docs/architecture/engine-and-hosts.md)) already ships the full scanning and viewing experience as one standalone HTML file alongside the hosted GitHub Pages site.

## Declared

### Things

#### `REPOSITORY`
- Kind: repository
- Holds: `engine`, `generator`, `explorer`, `live-documentation`, `action`, `vscode-panel`, `scripts`, `tests`, `programs`, `fixtures`

#### `GITHUB`
- Kind: cloud
- Holds: `publish-workflow`, `ci-workflow`, `pages-workflow`, `pages`

#### `engine`
- Kind: library
- From: `packages/engine`

#### `generator`
- Kind: library
- From: `packages/generator`

#### `explorer`
- Kind: web
- From: `packages/explorer`

#### `live-documentation`
- Kind: package

#### `action`
- Kind: action

#### `vscode-panel`
- Kind: extension

#### `scripts`
- Kind: program
- From: `scripts`

#### `tests`
- Kind: tests
- From: `tests`

#### `programs`
- Kind: samples
- From: `tests/integration/programs`

#### `fixtures`
- Kind: samples
- From: `tests/integration/fixtures`

#### `publish-workflow`
- Kind: workflow

#### `ci-workflow`
- Kind: workflow

#### `pages-workflow`
- Kind: workflow

#### `pages`
- Kind: site
- Serves: `https://jfjordanfarr.github.io/Live-Documentation/` (address)

#### `registry`
- Kind: registry
- Serves: `https://registry.npmjs.org/live-documentation` (address)

### Connections
- `live-documentation` to `engine` over `import`
- `live-documentation` to `generator` over `import`
- `live-documentation` to `explorer` over `import`
- `action` to `live-documentation` over `npx live-documentation`
- `vscode-panel` to `live-documentation` over `bundled`
- `publish-workflow` to `registry.https://registry.npmjs.org/live-documentation` over `npm publish`
- `ci-workflow` to `scripts` over `npm run ci-check`
- `pages-workflow` to `action` over `uses`
- `pages-workflow` to `pages` over `actions/deploy-pages`

## Legend
- `repository` as grey
- `registry` as cloud
- `workflow` as cube
- `action` as cube
- `package` as tile
- `extension` as tile
- `site` as sheet
- `tests` as sheet
- `samples` as sheet

## Layout
- `registry` at 2, 2
- `publish-workflow` at 8, 2
- `ci-workflow` at 12, 2
- `pages-workflow` at 16, 2
- `pages` at 20, 2
- `vscode-panel` at 3, 9
- `live-documentation` at 10, 9
- `action` at 17, 9
- `engine` at 3, 16
- `generator` at 7, 16
- `explorer` at 11, 16
- `scripts` at 15, 16
- `tests` at 19, 16
- `programs` at 23, 16
- `fixtures` at 27, 16
