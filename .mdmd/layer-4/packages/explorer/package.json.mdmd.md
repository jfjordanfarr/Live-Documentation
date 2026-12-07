# `packages/explorer/package.json`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/package.json`
- Entry: tooling
- File Bytes: 1092
- Generated At: 2026-12-07T05:04:52.526Z

## Authored
### Purpose
Defines the Explorer workspace package, its static builder exports and the dependencies used by its browser client and bundling tools.

### Notes
Three.js is a direct runtime dependency for camera projection; its matching type declarations support type-aware checks. The same Three.js runtime also supplies the force-graph renderer.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `@live-documentation/explorer` {#symbol-live-documentationexplorer}
- Type: package
- Source: [source](../../../../packages/explorer/package.json#L1)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@types/three@^0.186.0`
- `d3-force-3d@^3.0.6`
- `esbuild@^0.28.2`
- `jszip@^3.10.1`
- `lz-string@^1.5.0`
- [`package.@live-documentation/engine`](../engine/package.json.mdmd.md#symbol-live-documentationengine)
- [`package.@live-documentation/generator`](../generator/package.json.mdmd.md#symbol-live-documentationgenerator)
- [`package.@live-documentation/stored-form`](../stored-form/package.json.mdmd.md#symbol-live-documentationstored-form)
- `three@^0.186.1`
<!-- LIVE-DOC:END Dependencies -->
