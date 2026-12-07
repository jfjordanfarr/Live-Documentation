# `tests/vitest-setup.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/vitest-setup.ts`
- File Bytes: 582
- Generated At: 2026-12-07T05:05:00.122Z

## Authored
### Purpose
Vitest setup module that calls `registerNodeGrammars()` once per worker so every unit and integration test calling tree-sitter adapters or `readTree` directly has `NODE_GRAMMAR_HOST` registered without `adapters/treeSitter.ts` touching the file system itself.

### Notes
- Added on 2026-11-24 for Step 7 of [the road to one engine for a page and a command line](../../layer-3/engine-and-hosts.mdmd.md#6-the-road) and wired into `vitest.config.ts` `setupFiles`.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`nodeGrammars.registerNodeGrammars`](../packages/engine/src/tooling/nodeGrammars.ts.mdmd.md#symbol-registernodegrammars)
- [`nodeHost.registerNodeDiskFallback`](../packages/engine/src/tooling/nodeHost.ts.mdmd.md#symbol-registernodediskfallback)
<!-- LIVE-DOC:END Dependencies -->
