# `packages/engine/src/live-docs/adapters/markdown.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/engine/src/live-docs/adapters/markdown.test.ts`
- File Bytes: 17858
- Generated At: 2026-12-08T21:32:46.708Z

## Authored
### Purpose
Unit and end-to-end tests for the Markdown language adapter covering ATX and Setext headings, duplicate-heading GitHub anchor resolution, link resolution to code, assets, and Live Doc mirrors, file description extraction, and per-heading prose summaries.

### Notes
- Verifies that YAML frontmatter, fenced code blocks, inline code spans, and closed HTML comments never leak spurious headings or dependencies.
- Exercises `buildWorkspaceIndexes`, `analyzeSourceFile`, `composeDependencies`, `renderLiveDoc`, `parseLiveDoc`, and `deriveLiveDocGraph` together to prove duplicate headings (`#overview` and `#overview-1`) resolve to distinct target anchors.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs/promises`
- `node:os`
- `node:path`
- [`liveDocumentationConfig.normalizeLiveDocumentationConfig`](../../config/liveDocumentationConfig.ts.mdmd.md#symbol-normalizelivedocumentationconfig)
- [`index.WorkspaceFileIndex`](./index.ts.mdmd.md#symbol-workspacefileindex) (type-only)
- [`markdown.markdownAdapter`](./markdown.ts.mdmd.md#symbol-markdownadapter)
- [`compose.composeDependencies`](../compose.ts.mdmd.md#symbol-composedependencies)
- [`compose.composeDescription`](../compose.ts.mdmd.md#symbol-composedescription)
- [`compose.composeSymbolBlocks`](../compose.ts.mdmd.md#symbol-composesymbolblocks)
- [`compose.computePublicSymbolHeadingInfo`](../compose.ts.mdmd.md#symbol-computepublicsymbolheadinginfo)
- [`discovery.buildWorkspaceIndexes`](../discovery.ts.mdmd.md#symbol-buildworkspaceindexes)
- [`document.LiveDoc`](../document.ts.mdmd.md#symbol-livedoc) (type-only)
- [`document.parseLiveDoc`](../document.ts.mdmd.md#symbol-parselivedoc)
- [`document.renderLiveDoc`](../document.ts.mdmd.md#symbol-renderlivedoc)
- [`graph.deriveLiveDocGraph`](../graph.ts.mdmd.md#symbol-derivelivedocgraph)
- [`sourceAnalysis.analyzeSourceFile`](../sourceAnalysis.ts.mdmd.md#symbol-analyzesourcefile)
- `vitest` - `afterAll`, `beforeAll`, `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
