# `tsconfig.base.json`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tsconfig.base.json`
- Entry: tooling
- File Bytes: 886
- Generated At: 2026-12-07T05:05:00.123Z

## Authored
### Purpose
The TypeScript compiler options every package and script of this repository shares, and the project references that build the three packages in order.

### Notes
- The `paths` map `@live-documentation/<package>/*` onto `packages/<package>/src/*`, so that sources import each other without a build; `vitest.config.ts` mirrors the same aliases for the tests. `composite` with declarations is what `tsc -b` needs to build the referenced packages; CommonJS output on an ES2022 target is what Node 22 runs, and the engine's tree-sitter loader relies on `require.resolve` to find its grammars.
- Since 2026-12-04 the `paths` also map `@live-documentation/stored-form` onto its one module, `packages/stored-form/src/storedForm.ts`. The package joined on 2026-11-22 without a mapping, so every command run through `tsx` found it through its manifest's `exports`, which point at a `dist/` only a build makes: a fresh checkout could not generate, build the Explorer or start the gate, and every push to `main` from 2026-11-29 to 2026-12-03 failed CI and the Pages build on that first error. The mapping also ends a quieter fault: the tests ran the stored form's source through the Vitest alias while the commands ran whatever `dist/` was last built. The compiled projects that import it (the generator's, the Explorer's, the Explorer page's and the tests') reference its project and so read its declarations, checked once under its own ES2024 library. Its manifest still exports `dist/`, for the day it stands alone as a published package ([the record of the day](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/public-ci-red/README.md)).
- Since 2026-10-22 modules resolve as Node does (`module` and `moduleResolution` `NodeNext`), the packages being CommonJS by their manifests, and the `paths` are written relative to this file, in place of `moduleResolution: node` and `baseUrl`, which TypeScript 6 deprecates and 7 removes ([the decision](../../.mdmd/layer-3/architectural-decisions.mdmd.md#no-formatter-for-typescript-lint-for-correctness-on-eslint-10-and-the-tsconfig-off-baseurl-and-node10-recorded-2026-10-22)). Two things moved with it: a dynamic `import()` names its file with its extension, as Node resolves it, and the ambient contract for `d3-force-3d` became a declaration file, since a `.ts` script's `declare module` for a package that resolves is read as an augmentation under this resolution. The browser client resolves as a bundler does (`Bundler`), being bundled by esbuild.
- Began with the repository's first scaffolding on 2025-10-16; its references followed the packages through their renames, the last on 2026-09-28 when `packages/scripts` became `packages/explorer`. It gained a Live Doc on 2026-10-16, when discovery began reading every file an adapter can read and the owner's rule put a doc on every file that carries a decision ([Turn 9 of the October 15 session](../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-15/2026-10-15.1.record.md#turn-9)).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `compilerOptions` {#symbol-compileroptions}
- Type: key

#### `compilerOptions:target` {#symbol-compileroptionstarget}
- Type: key

#### `compilerOptions:module` {#symbol-compileroptionsmodule}
- Type: key

#### `compilerOptions:moduleResolution` {#symbol-compileroptionsmoduleresolution}
- Type: key

#### `compilerOptions:lib` {#symbol-compileroptionslib}
- Type: key

#### `compilerOptions:types` {#symbol-compileroptionstypes}
- Type: key

#### `compilerOptions:strict` {#symbol-compileroptionsstrict}
- Type: key

#### `compilerOptions:esModuleInterop` {#symbol-compileroptionsesmoduleinterop}
- Type: key

#### `compilerOptions:skipLibCheck` {#symbol-compileroptionsskiplibcheck}
- Type: key

#### `compilerOptions:forceConsistentCasingInFileNames` {#symbol-compileroptionsforceconsistentcasinginfilenames}
- Type: key

#### `compilerOptions:resolveJsonModule` {#symbol-compileroptionsresolvejsonmodule}
- Type: key

#### `compilerOptions:sourceMap` {#symbol-compileroptionssourcemap}
- Type: key

#### `compilerOptions:declaration` {#symbol-compileroptionsdeclaration}
- Type: key

#### `compilerOptions:declarationMap` {#symbol-compileroptionsdeclarationmap}
- Type: key

#### `compilerOptions:composite` {#symbol-compileroptionscomposite}
- Type: key

#### `compilerOptions:outDir` {#symbol-compileroptionsoutdir}
- Type: key

#### `compilerOptions:paths` {#symbol-compileroptionspaths}
- Type: key

#### `compilerOptions:paths:@live-documentation/engine/*` {#symbol-compileroptionspathslive-documentationengine}
- Type: key

#### `compilerOptions:paths:@live-documentation/explorer/*` {#symbol-compileroptionspathslive-documentationexplorer}
- Type: key

#### `compilerOptions:paths:@live-documentation/generator/*` {#symbol-compileroptionspathslive-documentationgenerator}
- Type: key

#### `compilerOptions:paths:@live-documentation/stored-form` {#symbol-compileroptionspathslive-documentationstored-form}
- Type: key

#### `references` {#symbol-references}
- Type: key
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`storedForm`](./packages/stored-form/src/storedForm.ts.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->
