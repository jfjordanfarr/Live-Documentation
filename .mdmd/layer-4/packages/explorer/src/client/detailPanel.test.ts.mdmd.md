# `packages/explorer/src/client/detailPanel.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/explorer/src/client/detailPanel.test.ts`
- File Bytes: 12842
- Generated At: 2026-12-08T22:05:36.379Z

## Authored
### Purpose
Holds the reader's inspected-symbol panel ([detailPanel.ts](detailPanel.ts.mdmd.md), `inspectedSymbolHtml`) to what the doc's reader reads. A name whose written form is quoted or held in a longer backtick fence shows as itself, and a parameter's type links through the reader's handler. An unclosed fence in one section ends with that section.

### Notes
- Written 2026-11-19 ([the probe](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/markdown-link-targets/README.md)), when the panel stopped rendering `renderSymbolBlocks`, the doc's written form, through the markdown renderer. That form showed a quoted name as `"a\nb"`, quotes and backslash included. The written form keeps changing on the names' branch, so the panel reads the parsed block instead.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`document.SymbolBlock`](../../../engine/src/live-docs/document.ts.mdmd.md#symbol-symbolblock) (type-only)
- [`document.renderSymbolBlocks`](../../../engine/src/live-docs/document.ts.mdmd.md#symbol-rendersymbolblocks)
- [`graph.GraphFile`](../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-graphfile) (type-only)
- [`detailPanel.inspectedSymbolHtml`](./detailPanel.ts.mdmd.md#symbol-inspectedsymbolhtml)
- [`detailPanel.renderBundledDocumentNode`](./detailPanel.ts.mdmd.md#symbol-renderbundleddocumentnode)
- [`detailPanel.renderDocumentation`](./detailPanel.ts.mdmd.md#symbol-renderdocumentation)
- [`detailPanel.unreadLinesRow`](./detailPanel.ts.mdmd.md#symbol-unreadlinesrow)
- [`markdown.renderMarkdown`](./markdown.ts.mdmd.md#symbol-rendermarkdown)
- [`reader-links.ReaderLinkContext`](./reader-links.ts.mdmd.md#symbol-readerlinkcontext) (type-only)
- [`reader-links.fileInspection`](./reader-links.ts.mdmd.md#symbol-fileinspection)
- [`reader-links.headingSlugsOf`](./reader-links.ts.mdmd.md#symbol-headingslugsof)
- [`reader-links.resolveReaderTarget`](./reader-links.ts.mdmd.md#symbol-resolvereadertarget)
- [`card-reading.purposeOf`](./views/localView/card-reading.ts.mdmd.md#symbol-purposeof)
- [`types.ExplorerNodePayload`](../shared/types.ts.mdmd.md#symbol-explorernodepayload) (type-only)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
