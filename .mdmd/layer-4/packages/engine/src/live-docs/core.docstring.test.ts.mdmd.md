# `packages/engine/src/live-docs/core.docstring.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/engine/src/live-docs/core.docstring.test.ts`
- File Bytes: 12935
- Generated At: 2026-12-07T05:04:51.555Z

## Authored
### Purpose
Verifies the Live Docs extraction engine emits structured docstrings for TypeScript sources, guarding the JSDoc bridge introduced for reverse documentation workflows.[AI-Agent-Workspace/AgentSessionHistory/2025/11/Summarized/2025-11-14.SUMMARIZED.md#turn-11-plan-the-typescript-docstring-bridge-lines-2101-2400]

### Notes
- Since 2026-11-08, also checks signature import identities and lexical generic shadowing, including same-name/same-role deduplication, namespace and default imports, heritage, mapped parameters and the true branch of conditional inferred types.
- Added while extending `extractJsDocDocumentation` so Live Docs could round-trip docstrings into generated sections without losing tags or formatting.[AI-Agent-Workspace/AgentSessionHistory/2025/11/Summarized/2025-11-14.SUMMARIZED.md#turn-11-plan-the-typescript-docstring-bridge-lines-2101-2400]
- Works in concert with the polyglot adapter tests landed the same week, ensuring the shared core honors language-specific docstring structures.[AI-Agent-Workspace/AgentSessionHistory/2025/11/Summarized/2025-11-12.SUMMARIZED.md#turn-08-stand-up-co-activation-infrastructure-lines-1101-1220]

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:path` - `path`
- [`liveDocumentationConfig.LIVE_DOCUMENTATION_FILE_EXTENSION`](../config/liveDocumentationConfig.ts.mdmd.md#symbol-live_documentation_file_extension)
- [`core.collectExportedSymbols`](./core.ts.mdmd.md#symbol-collectexportedsymbols)
- [`core.composeSymbolBlocks`](./core.ts.mdmd.md#symbol-composesymbolblocks)
- [`core.computePublicSymbolHeadingInfo`](./core.ts.mdmd.md#symbol-computepublicsymbolheadinginfo)
- [`document.renderSymbolBlocks`](./document.ts.mdmd.md#symbol-rendersymbolblocks)
- `typescript` - `ts`
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
