# `packages/stored-form/tsconfig.json`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/stored-form/tsconfig.json`
- Entry: tooling
- File Bytes: 477
- Generated At: 2026-12-07T05:04:55.551Z

## Authored
### Purpose
Builds the stored form to ECMAScript modules against the browser's library and no Node types (`types: []`), so that the type-check itself refuses any use of a Node-only interface: the module must run unchanged in Node 26 and in a page.

### Notes
It does not extend the repository's base configuration, whose options are not the module's: the base's Node types and ES2022 library would let a Node-only interface through. Every file of this package but its tests keys the history's cache (`keysTheLens` in the generator's `generatorIdentity.ts`), this one included, so a change here moves the key. It builds `src/` alone, which holds only the module; the tests, the fuzzer and their scans live in `test/` (since 2026-11-22).

Since 2026-12-04 it is `composite`: the base configuration maps the package's name onto its source, and the projects that import it (the generator's, the Explorer's, the Explorer page's and the tests') reference this one, so that each reads its declarations rather than checking its source again under its own options. The compiler's record of what it built (`tsBuildInfoFile`) stays inside `dist/`, beside the output it describes, for the reason [the generator's project](../generator/tsconfig.json.mdmd.md) gives.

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

#### `compilerOptions:skipLibCheck` {#symbol-compileroptionsskiplibcheck}
- Type: key

#### `compilerOptions:forceConsistentCasingInFileNames` {#symbol-compileroptionsforceconsistentcasinginfilenames}
- Type: key

#### `compilerOptions:sourceMap` {#symbol-compileroptionssourcemap}
- Type: key

#### `compilerOptions:declaration` {#symbol-compileroptionsdeclaration}
- Type: key

#### `compilerOptions:declarationMap` {#symbol-compileroptionsdeclarationmap}
- Type: key

#### `compilerOptions:composite` {#symbol-compileroptionscomposite}
- Type: key

#### `compilerOptions:rootDir` {#symbol-compileroptionsrootdir}
- Type: key

#### `compilerOptions:outDir` {#symbol-compileroptionsoutdir}
- Type: key

#### `compilerOptions:tsBuildInfoFile` {#symbol-compileroptionstsbuildinfofile}
- Type: key

#### `include` {#symbol-include}
- Type: key
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
