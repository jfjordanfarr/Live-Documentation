# `packages/engine/src/live-docs/adapters/markdown.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/adapters/markdown.ts`
- File Bytes: 37983
- Generated At: 2026-12-09T00:03:26.131Z

## Authored
### Purpose
Reads Markdown files (`.md`, `.markdown`) as first-class scanned files: headings become public symbols indexed by their GitHub anchor slugs, opening prose becomes the file description, per-heading prose becomes symbol summaries, and workspace links resolve to code files, documents, assets, Live Doc mirrors, and `#anchor` symbol targets.

### Notes
- Added 2026-12-08 so Markdown documents participate in the same symbol and dependency graph as code files rather than living behind a separate `related:*` side channel.
- Reuses the engine's single CommonMark link reader (`markdownLinks.ts`) and GitHub heading slugger (`githubSlugger.ts`), with no Node filesystem imports so the browser scanning page bundles it cleanly.
- Skips YAML frontmatter (`---` closed by `---` or `...`), fenced code blocks, and closed block HTML comments while preserving exact 1-based source line numbers.
- Indexes target symbols per scan in a `WeakMap` keyed by `WorkspaceSymbolIndex` so `#anchor` lookups (including duplicate-heading collision slugs such as `#overview` and `#overview-1`) run in linear time without collapsing distinct targets.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Markdown language adapter for Live Documentation.

Treats Markdown documents (`.md`, `.markdown`) as first-class source files:
headings become public symbols indexed by their exact GitHub anchor slugs,
opening prose becomes the file description, per-section prose becomes symbol
summary documentation, and CommonMark links resolve to workspace files
(including code files, other documents, image/media assets, and Live Doc
mirror links) and specific `#anchor` symbol targets.

Reuses the engine's single CommonMark link reader (`markdownLinks.ts`) and
single GitHub heading slugger (`githubSlugger.ts`), and stays free of Node
filesystem imports so the browser scanning page bundles it cleanly.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `markdownAdapter` {#symbol-markdownadapter}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/markdown.ts#L964)
- Returns: [`LanguageAdapter`](./index.ts.mdmd.md#symbol-languageadapter)

##### `markdownAdapter` — Summary
Language adapter for Markdown (`.md`, `.markdown`).

Extracts ATX and Setext headings as public symbols indexed by their exact GitHub anchor
slugs, opening prose as the file description, per-heading prose as symbol summary
documentation, and CommonMark links as resolved file and `#anchor` symbol dependencies.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`index.LanguageAdapter`](./index.ts.mdmd.md#symbol-languageadapter) (type-only)
- [`index.WorkspaceFileIndex`](./index.ts.mdmd.md#symbol-workspacefileindex) (type-only)
- [`spaces.inSpaces`](./spaces.ts.mdmd.md#symbol-inspaces)
- [`coreTypes.DependencyEntry`](../coreTypes.ts.mdmd.md#symbol-dependencyentry) (type-only)
- [`coreTypes.PublicSymbolEntry`](../coreTypes.ts.mdmd.md#symbol-publicsymbolentry) (type-only)
- [`coreTypes.ResolvedSymbolLocation`](../coreTypes.ts.mdmd.md#symbol-resolvedsymbollocation) (type-only)
- [`coreTypes.SourceAnalysisResult`](../coreTypes.ts.mdmd.md#symbol-sourceanalysisresult) (type-only)
- [`coreTypes.WorkspaceSymbolIndex`](../coreTypes.ts.mdmd.md#symbol-workspacesymbolindex) (type-only)
- [`graph.DocLocation`](../graph.ts.mdmd.md#symbol-doclocation) (type-only)
- [`compareText`](../../tooling/compareText.ts.mdmd.md#symbol-comparetext)
- [`enginePath.path`](../../tooling/enginePath.ts.mdmd.md)
- [`githubSlugger.createSlugger`](../../tooling/githubSlugger.ts.mdmd.md#symbol-createslugger)
- [`githubSlugger.slug`](../../tooling/githubSlugger.ts.mdmd.md#symbol-slug)
- [`githubSlugger.slugText`](../../tooling/githubSlugger.ts.mdmd.md#symbol-slugtext)
- [`markdownLinks.LinkDefinitions`](../../tooling/markdownLinks.ts.mdmd.md#symbol-linkdefinitions) (type-only)
- [`markdownLinks.inlineTokens`](../../tooling/markdownLinks.ts.mdmd.md#symbol-inlinetokens)
- [`markdownLinks.isLink`](../../tooling/markdownLinks.ts.mdmd.md#symbol-islink)
- [`markdownLinks.leadingDefinitions`](../../tooling/markdownLinks.ts.mdmd.md#symbol-leadingdefinitions)
- [`markdownLinks.linkPath`](../../tooling/markdownLinks.ts.mdmd.md#symbol-linkpath)
- [`markdownLinks.readMarkdownLinks`](../../tooling/markdownLinks.ts.mdmd.md#symbol-readmarkdownlinks)
- [`pathUtils.normalizeWorkspacePath`](../../tooling/pathUtils.ts.mdmd.md#symbol-normalizeworkspacepath)
- [`sourceText.readSourceText`](../../tooling/sourceText.ts.mdmd.md#symbol-readsourcetext)
- [`workspaceProbes.pathKind`](../../tooling/workspaceProbes.ts.mdmd.md#symbol-pathkind)
<!-- LIVE-DOC:END Dependencies -->
