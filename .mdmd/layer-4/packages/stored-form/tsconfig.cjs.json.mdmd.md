# `packages/stored-form/tsconfig.cjs.json`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/stored-form/tsconfig.cjs.json`
- Entry: tooling
- File Bytes: 202
- Generated At: 2026-12-07T05:04:55.549Z

## Authored
### Purpose
Secondary TypeScript build configuration emitting the CommonJS build (`dist/cjs/`) of `@live-documentation/stored-form` alongside its primary ESM build so CJS workspace packages (`packages/generator`, `packages/explorer`) can statically import it under `NodeNext`.

### Notes
Added on `day/2026-11-25` (Turn 4, Track 3; see `2026-11-25.1.record.md`) while keeping `packages/stored-form/src/storedForm.ts` zero-import and runtime-agnostic (`types: []`).

Since 2026-12-04 it inherits `composite` from the primary configuration and keeps its own record of what it built in `dist/cjs/`, apart from the primary build's. The repository's commands no longer load this build: they run the source through the base configuration's mapping. It remains what the package's manifest exports to `require`, for the compiled packages and for the day the stored form is published on its own.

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

#### `compilerOptions:tsBuildInfoFile` {#symbol-compileroptionstsbuildinfofile}
- Type: key
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`tsconfig`](./tsconfig.json.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->
