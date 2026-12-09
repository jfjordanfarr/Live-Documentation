# `packages/explorer/src/client/reader-links.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/reader-links.ts`
- File Bytes: 7193
- Generated At: 2026-12-09T01:05:32.740Z

## Authored
### Purpose
Current shared resolver for links in canonical documentation, used by on-map text and the full reader.

### Notes
Extracted from the existing reader during native card integration to keep document-relative resolution, exact symbol anchors, re-export origins and unavailable-link behavior identical on both surfaces. It resolves only against the bundled graph and Markdown inventory; it does not read source files or fetch missing content.

Introduced during the [November 4 portrait integration](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-04/2026-11-04.1.record.md#turn-2).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Shared documentation link resolver used by both inline 2D card prose and the
full detail reader so relative paths, symbol anchors, and re-exports resolve
identically everywhere.

Resolves strictly against the bundled graph and Markdown inventory, follows
documented re-exports to their origin file, and renders missing local targets
as unavailable spans instead of broken links.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ReaderLinkContext` {#symbol-readerlinkcontext}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/reader-links.ts#L21)

##### `ReaderLinkContext` — Summary
The bundled facts against which every documentation surface resolves a link.

#### `headingSlugsOf` {#symbol-headingslugsof}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/reader-links.ts#L46)

##### `headingSlugsOf` — Summary
Computes GitHub-style heading anchor slugs in document order for a file's symbols, matching the `#id`
attributes produced by `renderMarkdown` and the Markdown adapter's `#fragment` resolution.

#### `fileInspection` {#symbol-fileinspection}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/reader-links.ts#L59)
- Parameters: `node`: [`ExplorerNodePayload`](../shared/types.ts.mdmd.md#symbol-explorernodepayload); `context`: [`ReaderLinkContext`](#symbol-readerlinkcontext)

##### `fileInspection` — Summary
Follow a documented re-export to its origin where the bundle carries that evidence.

#### `resolveReaderTarget` {#symbol-resolvereadertarget}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/reader-links.ts#L94)
- Returns: [`InspectionTarget`](./types.ts.mdmd.md#symbol-inspectiontarget)
- Parameters: `context`: [`ReaderLinkContext`](#symbol-readerlinkcontext)

##### `resolveReaderTarget` — Summary
Resolve a documentation link to an exact bundled file, symbol, directory or authored document.

#### `readerLink` {#symbol-readerlink}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/reader-links.ts#L124)
- Parameters: `target`: [`InspectionTarget`](./types.ts.mdmd.md#symbol-inspectiontarget)

##### `readerLink` — Summary
An escaped, inert-until-activated link to known evidence within the bundle.

#### `createReaderLinkHandler` {#symbol-createreaderlinkhandler}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/reader-links.ts#L135)
- Parameters: `context`: [`ReaderLinkContext`](#symbol-readerlinkcontext)

##### `createReaderLinkHandler` — Summary
Authored Live Doc prose and bundled Markdown use exactly the same navigation rules.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`document.symbolName`](../../../engine/src/live-docs/document.ts.mdmd.md#symbol-symbolname)
- [`graph.GraphFile`](../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-graphfile) (type-only)
- [`graph.fileAt`](../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-fileat)
- [`GitHubSlugger`](../../../engine/src/tooling/githubSlugger.ts.mdmd.md#symbol-githubslugger)
- [`githubSlugger.slugText`](../../../engine/src/tooling/githubSlugger.ts.mdmd.md#symbol-slugtext)
- [`markdownLinks.linkPath`](../../../engine/src/tooling/markdownLinks.ts.mdmd.md#symbol-linkpath)
- [`graph-helpers.escapeHtml`](./graph-helpers.ts.mdmd.md#symbol-escapehtml)
- [`graph-helpers.filePathOf`](./graph-helpers.ts.mdmd.md#symbol-filepathof)
- [`types.InspectionTarget`](./types.ts.mdmd.md#symbol-inspectiontarget) (type-only)
- [`types.ExplorerNodePayload`](../shared/types.ts.mdmd.md#symbol-explorernodepayload) (type-only)
<!-- LIVE-DOC:END Dependencies -->
