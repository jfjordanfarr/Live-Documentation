# `packages/engine/src/live-docs/adapters/css.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/adapters/css.ts`
- File Bytes: 11763
- Generated At: 2026-12-08T20:42:21.432Z

## Authored
### Purpose
Language adapter that extracts dependency relationships from CSS files by parsing `@import` rules, `url()` references, and `@font-face src` declarations, enabling CSS assets to display connectivity to their font, image, and nested stylesheet dependencies in the Live Documentation Explorer.

### Notes
- Created 2025-12-09 alongside the HTML adapter to provide full web asset graph coverage
- Uses `findDocumentRoot()` to resolve server-root-relative paths (same algorithm as HTML adapter)
- Handles both quoted and bare (unquoted) `url()` syntax
- Deduplicates repeated references to the same resource across different quote styles
- Strips query strings and fragments from URLs (e.g., cache-busting `?v=123` suffixes)
- Returns empty symbols array since CSS files have no TypeScript-style exports
- Since 2026-11-21 ([the comment guard](./commentGuard.test.ts.mdmd.md)) no `@import` or `url()` inside a comment is read (`withoutCssComments`): until then a commented-out rule was read as real, as in mojoPortal's `Web/Data/style/adminmenu/style.css`, whose 38 icons are in a comment, and jQuery UI's header comment, whose theme roller address holds six `url(…)`. The bundled CSS grammar was not used: it reads `/*` inside a string as a comment and `//` as one, which CSS does not.
- Since the evening of 2026-11-21 a backslash outside a string escapes the character after it, so `.a\"b` opens no string ([the record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/readers-batch/README.md#the-second-round-after-an-independent-review)).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
CSS language adapter for Live Documentation.

Extracts dependencies from CSS files by parsing:
- `@import` rules for nested CSS dependencies
- `url()` references for fonts, images, and other assets
- `@font-face src` declarations

This enables CSS assets to show connectivity to their font, image,
and nested stylesheet dependencies in the Live Documentation Explorer.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `withoutCssComments` {#symbol-withoutcsscomments}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/css.ts#L53)

##### `withoutCssComments` — Summary
The style sheet with every comment written over in spaces, its line breaks kept, so that positions keep: a comment
is `/*` to the first `*\/` after it (CSS Syntax, "Consume comments"), and none starts inside a string, which runs to
its closing quote past any escaped character or to the line's end, nor inside an unquoted `url(…)`, which runs to its
`)`. Outside a string a backslash escapes the character after it ("Consume an escaped code point"), so `.a\"b` opens
no string. `//` is no comment in CSS. A comment left open runs to the end. The guard of 2026-11-21
(`commentGuard.test.ts`): until then a commented-out `@import` or `url()` was read as real.

#### `cssAdapter` {#symbol-cssadapter}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/css.ts#L335)
- Returns: [`LanguageAdapter`](./index.ts.mdmd.md#symbol-languageadapter)

##### `cssAdapter` — Summary
Language adapter for CSS (`.css`). Extracts `@import` and `url()` dependencies, none inside a comment ({@link withoutCssComments}).
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`index.LanguageAdapter`](./index.ts.mdmd.md#symbol-languageadapter) (type-only)
- [`spaces.inSpaces`](./spaces.ts.mdmd.md#symbol-inspaces)
- [`core.DependencyEntry`](../core.ts.mdmd.md#symbol-dependencyentry) (type-only)
- [`core.SourceAnalysisResult`](../core.ts.mdmd.md#symbol-sourceanalysisresult) (type-only)
- [`compareText`](../../tooling/compareText.ts.mdmd.md#symbol-comparetext)
- [`enginePath.path`](../../tooling/enginePath.ts.mdmd.md)
- [`pathUtils.normalizeWorkspacePath`](../../tooling/pathUtils.ts.mdmd.md#symbol-normalizeworkspacepath)
- [`sourceText.readSourceText`](../../tooling/sourceText.ts.mdmd.md#symbol-readsourcetext)
- [`workspaceProbes.ListedFiles`](../../tooling/workspaceProbes.ts.mdmd.md#symbol-listedfiles) (type-only)
- [`workspaceProbes.pathKind`](../../tooling/workspaceProbes.ts.mdmd.md#symbol-pathkind)
<!-- LIVE-DOC:END Dependencies -->
