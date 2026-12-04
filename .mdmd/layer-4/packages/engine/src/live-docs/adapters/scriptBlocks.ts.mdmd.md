# `packages/engine/src/live-docs/adapters/scriptBlocks.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/adapters/scriptBlocks.ts`
- Generated At: 2026-12-04T13:34:37.564Z

## Authored
### Purpose
Reads a page's own `<script>` blocks (in `.html`, Web Forms and Razor markup) as the page's own script: each block a browser runs is parsed at the page's lines, what the server writes into it held as holes, and the routes it calls joined by the rule a `.js` file's calls are joined by.

### Notes
- Written on 2026-12-04 for the second brief of the day's builder `scripts` ([the day's record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1); [the hand readings and the numbers](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/inline-scripts/README.md)).
- A block is script when its `type` is none, a JavaScript MIME type or `module`, its `language` names JavaScript, and it has no `src` and no `runat="server"`. Web Forms' `<%= %>`, `<%: %>`, `<%# %>`, `<%$ %>` and Razor's expressions stand as `{}`, code blocks as nothing; a URL that is holes alone names nothing (`heuristics/routes.ts`).
- Read by hand before it was built: 82 calls in pages' own blocks on six repositories, none of them joined to a file by the route rule (11 literal URLs to MVC actions, ASMX and page methods, which no reader serves as routes; the rest built on the server or after a computed base). On the owner's kind of page, a literal `fetch('/api/…')` or `$.ajax({ url: '/api/…' })` to a Web API 2 route is what it joins.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `MarkupDialect` {#symbol-markupdialect}
- Type: type
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/scriptBlocks.ts#L29)

##### `MarkupDialect` — Summary
How the server writes into a page: not at all, Web Forms' `<% … %>`, or Razor's `@`.

#### `tagAttributes` {#symbol-tagattributes}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/scriptBlocks.ts#L40)

##### `tagAttributes` — Summary
A start tag's attributes by lower-cased name, each value as written without its quotes.

#### `runsAsScript` {#symbol-runsasscript}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/scriptBlocks.ts#L50)
- Parameters: `attributes`: `ReadonlyMap`

##### `runsAsScript` — Summary
Whether a `<script>` element's own text is script a browser runs, by its attributes.

#### `ScriptBlock` {#symbol-scriptblock}
- Type: interface
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/scriptBlocks.ts#L60)

##### `ScriptBlock` — Summary
A block of script a page writes in its own markup, parsed at its own lines.

#### `pageScriptBlocks` {#symbol-pagescriptblocks}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/scriptBlocks.ts#L71)
- Returns: [`ScriptBlock`](#symbol-scriptblock)[]
- Parameters: `dialect`: [`MarkupDialect`](#symbol-markupdialect)

##### `pageScriptBlocks` — Summary
The page's own blocks of script, each parsed as a classic script whose lines are the page's: the block's text,
what the server writes into it held as holes ({@link holed}), after as many line breaks as come before it.

##### `pageScriptBlocks` — Parameters
- `markup`: The page's text with its server comments (`<%-- --%>`, `@* *@`) written over, as the markup readers
read it, so that a block such a comment holds is none.

#### `holed` {#symbol-holed}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/scriptBlocks.ts#L89)
- Parameters: `dialect`: [`MarkupDialect`](#symbol-markupdialect)

##### `holed` — Summary
A block's text with what the server writes into it held apart: each expression as `{}` and each code block as
nothing, each keeping its line breaks.

#### `pageScriptRoutes` {#symbol-pagescriptroutes}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/scriptBlocks.ts#L173)
- Returns: [`DependencyEntry`](../coreTypes.ts.mdmd.md#symbol-dependencyentry)[]
- Parameters: `fileIndex`: [`WorkspaceFileIndex`](./index.ts.mdmd.md#symbol-workspacefileindex); `symbolIndex`: [`WorkspaceSymbolIndex`](../coreTypes.ts.mdmd.md#symbol-workspacesymbolindex)

##### `pageScriptRoutes` — Summary
The routes a page's own blocks of script call, by the rule a `.js` file's calls are joined by
(`heuristics/routes.ts`), each block read as the page's own script: one dependency for each file that serves a route
called, with the routes it serves, and each route nothing in the workspace serves kept by its name.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`index.WorkspaceFileIndex`](./index.ts.mdmd.md#symbol-workspacefileindex) (type-only)
- [`markupText.scriptElements`](./markupText.ts.mdmd.md#symbol-scriptelements)
- [`coreTypes.DependencyEntry`](../coreTypes.ts.mdmd.md#symbol-dependencyentry) (type-only)
- [`coreTypes.WorkspaceSymbolIndex`](../coreTypes.ts.mdmd.md#symbol-workspacesymbolindex) (type-only)
- [`routes.inferRouteDependencies`](../heuristics/routes.ts.mdmd.md#symbol-inferroutedependencies)
- [`compareText`](../../tooling/compareText.ts.mdmd.md#symbol-comparetext)
- `typescript` - `ts`
<!-- LIVE-DOC:END Dependencies -->
