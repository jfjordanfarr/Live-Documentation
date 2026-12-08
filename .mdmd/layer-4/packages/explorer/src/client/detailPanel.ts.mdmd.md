# `packages/explorer/src/client/detailPanel.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/detailPanel.ts`
- File Bytes: 42540
- Generated At: 2026-12-08T23:29:59.376Z

## Authored
### Purpose
The Explorer's evidence reader: renders a file or symbol from the bundled Live Docs, a directory from the graph's file inventory, or a bundled authored document. It presents navigation and retention controls supplied by the application without owning those state changes, and downloads the displayed document as Markdown.

### Notes

Current symbol-arrival correction, November 9 UTC, following the owner’s [additional reading feedback](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-08/2026-11-08.1.record.md#turn-3-additional-reading-feedback-during-the-review): changing the exact file/symbol target reveals the canonical symbol block’s own heading after the shell chooses the reader presentation. The block is marked with its complete documented name, preserving distinctions such as `Walk (interface)` versus `walk (function)` and `PaymentsContext (class)` versus `PaymentsContext (constructor)`. Refreshing the same target preserves scroll; switching symbols in one file no longer inherits the previous symbol’s scroll. The reproduced failure put `Walk (interface)` 330 pixels above the reader after following it from `reachability (function)`, although its target and content were correct. A newer target or closing the reader cancels a pending arrival. Scroll offsets round down to a whole scroll pixel: Chromium’s nearest-integer rounding otherwise clipped 0.453125 px from a heading’s top, exposed by the full-visibility regression. Short documents stop at their actual scroll limit instead of being required to align beyond it.

- Created during the [November 21, 2025 Explorer modularisation](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2025/11/Summarized/2025-11-21.SUMMARIZED.md), when the client gained separate state, DOM and reader modules.
- Since 2026-09-28 the panel reads the graph's file for a node instead of splitting the doc's markdown by regex, and `renderLiveDoc` gives back the doc's bytes for the download; the fetches from the retired server went with it.
- Inspecting evidence is independent of the map subject and retained pins. The application supplies the current Pin, Centre or Open actions and handles reader-link and Close callbacks; the panel renders native buttons with accessible labels and pressed states. This boundary follows the owner's [accepted inspect-first grammar](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/Summarized/2026-10-19.1.SUMMARIZED.md#turn-24), resumed in [October 20 Turn 2](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-20/2026-10-20.1.record.md#turn-2). The former unconditional view-switching footer is historical.
- Authored and generated links resolve through actual document/code paths and the bundled-document inventory, without assuming a documentation root or suffix. Documented re-exports can lead to their origin; a local target absent from the bundle is identified as unavailable. Bundled-document fragments name the section being read.
- Repeated rendering of the same target preserves reader scroll. Fragment navigation scrolls only the reader body, hidden content is inert, and action updates preserve keyboard focus. Responsive presentation and canvas orientation belong to the application shell.
- The Internals target describes file-level connections not attributed to a public symbol; it does not assert that private symbols have been documented. Downloading a file uses its actual configured Live Doc filename.
- `setNote` (2026-10-20, [Turn 9](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-20/2026-10-20.1.record.md#turn-9)) puts one line above the evidence; the application uses it to say that the reader shows today's version of a document while the 3D picture shows a past commit.
- A Live Doc's authored block, a bundled document and a directory's one-line summary are all marked `reader-prose`, the one set of prose rules in `shell.css` (2026-10-21, [Turn 2](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-21/2026-10-21.1.record.md#turn-2)). Until then a bundled document's container carried `detail-doc-content` and `bundled-doc-content`, which no stylesheet defined after the January 2026 bundling, so it read at the browser's 16 px with the browser's dark-blue links.
- `Cited By` (2026-10-22, [the decision](../../../../../../.mdmd/layer-3/architectural-decisions.mdmd.md#related-documents-run-both-ways-a-docs-cited-by-section-is-generated-from-the-documents-own-links-recorded-2026-10-22)): below the generated sections the reader lists the documents whose links name the file, from the doc's own section, each a link that opens the document here where the bundle carries it, resolved by the same rules as an authored link, and its path alone otherwise.
- A file's evidence reads in the order a question is answered (the owner's choice, 2026-10-30, [Turn 3](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-30/2026-10-30.1.record.md#turn-3)): metadata and any inspected symbol, Purpose, the generated sections and Cited By, then Notes and any other authored section. Until then the whole authored block stood first, and a long Notes, about 4,100 characters for `generator.ts`, kept the symbols a long scroll away. [reader-sections.ts](reader-sections.ts.mdmd.md) cuts and orders the block; the sections are rendered in the author's order with one slugger, so every heading keeps the anchor the whole block would give it, and then placed. A jump list at the top is filled from the sections drawn, each named by its own heading or label; a link scrolls only the reader and moves focus to the section's heading, so a keyboard continues from there. A file without its doc, the fallback view, has no list.

November 4 uses this same canonical reader for an explicitly opened full-text dialog. Selected-symbol content is rendered from the grammar’s complete symbol block, including references, Parameters and other sections; the former Summary-only fragment was insufficient for a full-description action. Link resolution is shared with on-map prose through reader-links. The ordinary directory/history/evidence functions remain available. See the [integration record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-04/2026-11-04.1.record.md#turn-2).

Since 2026-11-12 a dependency is listed once. A node's dependencies hold the doc's Dependencies lines and, beside them, the references its symbols' signatures make, which the doc states under the symbol; drawn without the symbol that makes them, a parameter's type that the file also imports drew the same row twice, as `types.ts` / `ViewName` under `dom.ts` ([the first-visit review](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-12/Screenshots/first-visit/README.md), finding 10). The doc was right; 191 of this repository's files had repeated rows. The rows are deduplicated as drawn.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Detail panel component for the Live Docs Explorer.

Renders a file's Live Doc from the graph in the bundle: its metadata, its
authored block as markdown, and its generated sections as navigable lists.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `DetailPanelAction` {#symbol-detailpanelaction}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/detailPanel.ts#L26)

##### `DetailPanelAction` — Summary
A reader control whose meaning and state belong to the application.

#### `DetailPanelApi` {#symbol-detailpanelapi}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/detailPanel.ts#L35)

##### `DetailPanelApi` — Summary
Public API surface of the Explorer detail panel component.

#### `DetailPanelOptions` {#symbol-detailpaneloptions}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/detailPanel.ts#L53)

##### `DetailPanelOptions` — Summary
Configuration options for the Explorer detail panel.

#### `createDetailPanel` {#symbol-createdetailpanel}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/detailPanel.ts#L83)
- Returns: [`DetailPanelApi`](#symbol-detailpanelapi)
- Parameters: `options`: [`DetailPanelOptions`](#symbol-detailpaneloptions)

##### `createDetailPanel` — Summary
Creates the detail panel component for viewing a file's Live Doc
and node metadata.

#### `renderDocumentation` {#symbol-renderdocumentation}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/detailPanel.ts#L413)
- Parameters: `file`: [`GraphFile`](../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-graphfile); `node`: [`ExplorerNodePayload`](../shared/types.ts.mdmd.md#symbol-explorernodepayload); `links`: [`ReaderLinkContext`](./reader-links.ts.mdmd.md#symbol-readerlinkcontext)

##### `renderDocumentation` — Summary
Render a file's Live Doc:
- Metadata: terse badge rendering
- Authored: full markdown rendering with smart links
- Generated: structured list rendering with clickable navigation

#### `renderBundledDocumentNode` {#symbol-renderbundleddocumentnode}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/detailPanel.ts#L486)
- Parameters: `node`: [`ExplorerNodePayload`](../shared/types.ts.mdmd.md#symbol-explorernodepayload); `file`: [`GraphFile`](../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-graphfile); `links`: [`ReaderLinkContext`](./reader-links.ts.mdmd.md#symbol-readerlinkcontext)

##### `renderBundledDocumentNode` — Summary
Renders a scanned Markdown `document` node with full rendered Markdown prose (relative links resolved against its
workspace path) followed by its graph `Dependencies` and `Dependents`, keeping section jumps intact.

#### `inspectedSymbolHtml` {#symbol-inspectedsymbolhtml}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/detailPanel.ts#L537)
- Parameters: `block`: [`SymbolBlock`](../../../engine/src/live-docs/document.ts.mdmd.md#symbol-symbolblock)

##### `inspectedSymbolHtml` — Summary
An inspected symbol as the doc's reader reads it: its name, its parameters' and types' names as code whatever
characters they hold, never the form the doc writes them in (a quoted name, a longer backtick fence, a line written
behind a backslash); its type and source; and each section's text, the docstring's own markdown, rendered on its
own, so that an unclosed fence in one section ends with that section.

#### `unreadLinesRow` {#symbol-unreadlinesrow}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/detailPanel.ts#L730)

##### `unreadLinesRow` — Summary
Where the file's reader stopped: the lines it could not read, as the doc's `Unread Lines` says, rendered as a
prominent parse-error metadata callout under the file's path so a reader immediately sees what failed to parse and
what symbols or connections may be missing (2026-12-04, upgraded 2026-12-08). Nothing for a file read whole.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`document.LeftUnlinked`](../../../engine/src/live-docs/document.ts.mdmd.md#symbol-leftunlinked) (type-only)
- [`document.SymbolBlock`](../../../engine/src/live-docs/document.ts.mdmd.md#symbol-symbolblock) (type-only)
- [`document.TypeRef`](../../../engine/src/live-docs/document.ts.mdmd.md#symbol-typeref) (type-only)
- [`document.renderLiveDoc`](../../../engine/src/live-docs/document.ts.mdmd.md#symbol-renderlivedoc)
- [`document.symbolName`](../../../engine/src/live-docs/document.ts.mdmd.md#symbol-symbolname)
- [`graph.GraphFile`](../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-graphfile) (type-only)
- [`leftOutPaths.connectionsToLeftOut`](../../../engine/src/live-docs/leftOutPaths.ts.mdmd.md#symbol-connectionstoleftout)
- [`GitHubSlugger`](../../../engine/src/tooling/githubSlugger.ts.mdmd.md#symbol-githubslugger)
- [`githubSlugger.slugText`](../../../engine/src/tooling/githubSlugger.ts.mdmd.md#symbol-slugtext)
- [`markdownLinks.readMarkdownLinks`](../../../engine/src/tooling/markdownLinks.ts.mdmd.md#symbol-readmarkdownlinks)
- [`dom.requireElement`](./dom.ts.mdmd.md#symbol-requireelement)
- [`dom.syncDetailDrawerState`](./dom.ts.mdmd.md#symbol-syncdetaildrawerstate)
- [`graph-helpers.escapeHtml`](./graph-helpers.ts.mdmd.md#symbol-escapehtml)
- [`graph-helpers.filePathOf`](./graph-helpers.ts.mdmd.md#symbol-filepathof)
- [`graph-helpers.isDocumentArchetypeLike`](./graph-helpers.ts.mdmd.md#symbol-isdocumentarchetypelike)
- [`moment.HistoryMoment`](./history/moment.ts.mdmd.md#symbol-historymoment) (type-only)
- [`markdown.renderMarkdown`](./markdown.ts.mdmd.md#symbol-rendermarkdown)
- [`sources-facts.UNREAD_LINES_LABEL`](./panels/sources-facts.ts.mdmd.md#symbol-unread_lines_label)
- [`sources-facts.leftOutWords`](./panels/sources-facts.ts.mdmd.md#symbol-leftoutwords)
- [`sources-facts.parseErrorDetailText`](./panels/sources-facts.ts.mdmd.md#symbol-parseerrordetailtext)
- [`sources-facts.unsupportedReason`](./panels/sources-facts.ts.mdmd.md#symbol-unsupportedreason)
- [`reader-links.ReaderLinkContext`](./reader-links.ts.mdmd.md#symbol-readerlinkcontext) (type-only)
- [`reader-links.createReaderLinkHandler`](./reader-links.ts.mdmd.md#symbol-createreaderlinkhandler)
- [`reader-links.fileInspection`](./reader-links.ts.mdmd.md#symbol-fileinspection)
- [`reader-links.headingSlugsOf`](./reader-links.ts.mdmd.md#symbol-headingslugsof)
- [`reader-links.readerLink`](./reader-links.ts.mdmd.md#symbol-readerlink)
- [`reader-links.resolveReaderTarget`](./reader-links.ts.mdmd.md#symbol-resolvereadertarget)
- [`reader-sections.AuthoredSection`](./reader-sections.ts.mdmd.md#symbol-authoredsection) (type-only)
- [`reader-sections.authoredSections`](./reader-sections.ts.mdmd.md#symbol-authoredsections)
- [`reader-sections.isPlaceholderNotes`](./reader-sections.ts.mdmd.md#symbol-isplaceholdernotes)
- [`reader-sections.isPlaceholderPurpose`](./reader-sections.ts.mdmd.md#symbol-isplaceholderpurpose)
- [`reader-sections.readerOrder`](./reader-sections.ts.mdmd.md#symbol-readerorder-function)
- [`types.InspectionTarget`](./types.ts.mdmd.md#symbol-inspectiontarget) (type-only)
- [`pin-state.INTERNAL_SYMBOL`](./views/pin-state.ts.mdmd.md#symbol-internal_symbol)
- [`types.ExplorerNodePayload`](../shared/types.ts.mdmd.md#symbol-explorernodepayload) (type-only)
<!-- LIVE-DOC:END Dependencies -->
