# `tests/page-scan/build-page.mjs`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/page-scan/build-page.mjs`
- File Bytes: 7530
- Generated At: 2026-12-08T20:42:28.580Z

## Authored
### Purpose
Builds the scanning page: the engine and generator as they stand, bundled by esbuild for a browser with the stand-ins in place of Node's modules and of `glob`, the grammars inlined as gzip in base64, and one inline script admitted by its hash. `npm run e2e:bundles` writes it to `dist/page-scan/`; `bundleScanner` is also the browserless first level of the check.

### Notes
- Written on 2026-11-21 for the standing check that the engine runs in a browser page ([the November 21 record, Turn 2](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/2026-11-21.1.record.md#turn-2)), where the owner asked for the tool as one HTML page that scans a folder and as a command line, both from one engine. It makes permanent the probe of 2026-11-19 ([its README](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/execution-surface/README.md)), whose page had stopped building two days later with nothing to say so; what the check found on its first runs is [the page check's evidence](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/page-check/README.md).
- The stand-ins are put in place by a plugin rather than esbuild's `alias`, so that a module of the engine or the generator importing any other of Node's modules stops the build with a sentence naming both; a named import of a function a stand-in lacks stops it too (esbuild's own "No matching export"). A package from `node_modules` may import modules without a stand-in (TypeScript does, for its command line); those are left unresolved and listed in `node-needs.json`.
- `adapters/treeSitter.ts` finds its grammars by `__dirname` and `require.resolve`: the build defines the first and injects a counted stand-in for the second, both answering under `ENGINE_ROOT`, and the page puts each grammar at the path the engine computes, so that the engine's choice between its own PowerShell grammar and the bundled ones is made as under Node.
- `inputs.json` holds the digest of every file the page was built from, so that the spec refuses a page built from other sources; esbuild's inputs that are no file (`(disabled):source-map-support`) are left out.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Builds the scanning page of the standing check that the engine runs in a browser page: the engine and generator core
as they stand, bundled by esbuild for a browser with ZERO Node stand-ins (Step 9 of
`.mdmd/layer-3/engine-and-hosts.mdmd.md`), the grammars the readers load inlined as gzip in base64 keyed by
`data-grammar`, and one inline script admitted by its hash. The page is test scaffolding, opened from disk by
`tests/e2e/page-scan.spec.ts`; nothing here is the product.

  node tests/page-scan/build-page.mjs --out <folder>      writes page.html and inputs.json there

`npm run e2e:bundles` runs it into `dist/page-scan`. `bundleScanner` is also the first level of the check, which
needs no browser (`node-needs.test.ts`): the bundle must build, and esbuild's own account of it (its metafile) says
which modules of the engine it holds and which of Node's modules each imports.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `REPO` {#symbol-repo}
- Type: const
- Source: [source](../../../../tests/page-scan/build-page.mjs#L22)

#### `STAND_INS` {#symbol-stand_ins}
- Type: const
- Source: [source](../../../../tests/page-scan/build-page.mjs#L31)

##### `STAND_INS` — Summary
The stand-in that answers in the page for each of Node's modules the scan's path still imports. A module of the
engine or the generator that imports any other of Node's modules stops the build, naming both: that is a new
dependence on Node, to be given a stand-in and listed. A package from `node_modules` may import others (TypeScript
does, for its command line's file system, which `createSourceFile` never touches); they are left unresolved, so
that a call of one throws in the page, and `node-needs.json` lists them.

#### `GRAMMARS` {#symbol-grammars}
- Type: const
- Source: [source](../../../../tests/page-scan/build-page.mjs#L44)

##### `GRAMMARS` — Summary
The `.wasm` files the readers load, as absolute paths: the tree-sitter runtime and the grammars the readers name
(`readTree("<grammar>", …)`), each the engine's own build under `packages/engine/grammars/<grammar>/` where there is
one (PowerShell's and C#'s), as the Node host prefers it, and otherwise the bundled one. The page inflates each into
`PAGE_GRAMMARS` by its `data-grammar` key (`"runtime"` or `<grammar>`). The packages' files are found by Node's
resolution; until 2026-11-30 they were read from a `node_modules` under the checkout, which a git worktree does not
have, and the suite's bundles could not be built there.

#### `bundleScanner` {#symbol-bundlescanner}
- Type: function
- Source: [source](../../../../tests/page-scan/build-page.mjs#L77)

##### `bundleScanner` — Summary
The bundle of the page's script, built in memory: its text and esbuild's metafile.

#### `bundleInputs` {#symbol-bundleinputs}
- Type: function
- Source: [source](../../../../tests/page-scan/build-page.mjs#L99)

##### `bundleInputs` — Summary
The files a bundle was built from, repository-relative, each with the digest of its bytes, to tell a page built
from other sources. Esbuild also names inputs that are no file (`(disabled):source-map-support`, a module a
package's `browser` field turns off), which are left out.

#### `buildScanPage` {#symbol-buildscanpage}
- Type: function
- Source: [source](../../../../tests/page-scan/build-page.mjs#L104)

##### `buildScanPage` — Summary
Writes `page.html` and `inputs.json` into `out`; returns the page's path.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `esbuild` - `build`
- `node:crypto` - `createHash`
- `node:fs` - `fs`
- `node:module` - `createRequire`, `isBuiltin`
- `node:path` - `path`
- `node:url` - `fileURLToPath`, `pathToFileURL`
- `node:zlib` - `gzipSync`
<!-- LIVE-DOC:END Dependencies -->
