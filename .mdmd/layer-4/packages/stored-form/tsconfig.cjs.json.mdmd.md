# `packages/stored-form/tsconfig.cjs.json`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/stored-form/tsconfig.cjs.json`
- Entry: tooling
- Generated At: 2026-11-25T06:09:17.462Z

## Authored
### Purpose
Secondary TypeScript build configuration emitting the CommonJS build (`dist/cjs/`) of `@live-documentation/stored-form` alongside its primary ESM build so CJS workspace packages (`packages/generator`, `packages/explorer`) can statically import it under `NodeNext`.

### Notes
Added on `day/2026-11-25` (Turn 4, Track 3; see `2026-11-25.1.record.md`) while keeping `packages/stored-form/src/storedForm.ts` zero-import and runtime-agnostic (`types: []`).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `extends` {#symbol-extends}
- Type: key

#### `compilerOptions` {#symbol-compileroptions}
- Type: key

#### `compilerOptions:module` {#symbol-compileroptionsmodule}
- Type: key

#### `compilerOptions:moduleResolution` {#symbol-compileroptionsmoduleresolution}
- Type: key

#### `compilerOptions:outDir` {#symbol-compileroptionsoutdir}
- Type: key
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`tsconfig`](./tsconfig.json.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->
