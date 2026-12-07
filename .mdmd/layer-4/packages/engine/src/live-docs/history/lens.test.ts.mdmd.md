# `packages/engine/src/live-docs/history/lens.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/engine/src/live-docs/history/lens.test.ts`
- File Bytes: 5601
- Generated At: 2026-12-07T05:04:51.904Z

## Authored
### Purpose
Vitest over the lens's key: the same for the same generator and configuration whatever the order of their keys, and different for another configuration, commit, uncommitted change or version.

### Notes
- Written 2026-10-17 for C1.

The lens's tests since the evening of 2026-10-18 hold that a commit which touches no generator code keeps the key while the commit still rides in the lens, and that other code is another lens.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`liveDocumentationConfig.DEFAULT_LIVE_DOCUMENTATION_CONFIG`](../../config/liveDocumentationConfig.ts.mdmd.md#symbol-default_live_documentation_config)
- [`liveDocumentationConfig.normalizeLiveDocumentationConfig`](../../config/liveDocumentationConfig.ts.mdmd.md#symbol-normalizelivedocumentationconfig)
- [`lens.canonicalJson`](./lens.ts.mdmd.md#symbol-canonicaljson)
- [`lens.lensOf`](./lens.ts.mdmd.md#symbol-lensof)
- [`lens.summarizedConfiguration`](./lens.ts.mdmd.md#symbol-summarizedconfiguration)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
