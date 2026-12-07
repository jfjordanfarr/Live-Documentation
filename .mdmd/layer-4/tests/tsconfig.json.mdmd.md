# `tests/tsconfig.json`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/tsconfig.json`
- Entry: tooling
- File Bytes: 865
- Generated At: 2026-12-07T05:05:00.120Z

## Authored
### Purpose
Type-check every executable TypeScript test without emitting files, so a transpile-only test run cannot hide type errors in assertions, fixtures, or browser specs.

### Notes
- Extends the repository's base TypeScript settings and includes package, script, integration, and browser tests, and, since 2026-10-22, the ambient contract for `d3-force-3d`, which the 3D layout's tests need and no longer receive through an import. Fixture and sample program sources are inputs to tests and are excluded from this project.
- Since 2026-11-21 it also checks `tests/page-scan/`, the check that the engine runs in a browser page ([its browser spec](./e2e/page-scan.spec.ts.mdmd.md)); its plain JavaScript modules, reached through the tests' imports, are read for their types but, as `allowJs` without `checkJs` has it, not checked.
- Since 2026-12-04 it references the stored form's project: the base configuration maps that package's name onto its source, which needs the ES2024 library this project does not have, so the tests read its declarations instead, built first by `npm run build`.
- The integration-only checker began as the VS Code Electron harness project and became a `noEmit` gate when that harness was retired on 2026-09-27. This file supersedes it with one test-wide gate; `scripts/verify.mjs` runs the checker.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `extends` {#symbol-extends}
- Type: key

#### `compilerOptions` {#symbol-compileroptions}
- Type: key

#### `compilerOptions:noEmit` {#symbol-compileroptionsnoemit}
- Type: key

#### `compilerOptions:composite` {#symbol-compileroptionscomposite}
- Type: key

#### `compilerOptions:declaration` {#symbol-compileroptionsdeclaration}
- Type: key

#### `compilerOptions:declarationMap` {#symbol-compileroptionsdeclarationmap}
- Type: key

#### `compilerOptions:sourceMap` {#symbol-compileroptionssourcemap}
- Type: key

#### `compilerOptions:allowJs` {#symbol-compileroptionsallowjs}
- Type: key

#### `compilerOptions:lib` {#symbol-compileroptionslib}
- Type: key

#### `compilerOptions:types` {#symbol-compileroptionstypes}
- Type: key

#### `include` {#symbol-include}
- Type: key

#### `exclude` {#symbol-exclude}
- Type: key

#### `references` {#symbol-references}
- Type: key
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`d3-force-3d.d`](../packages/explorer/src/shared/d3-force-3d.d.ts.mdmd.md)
- [`tsconfig.base`](../tsconfig.base.json.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->
