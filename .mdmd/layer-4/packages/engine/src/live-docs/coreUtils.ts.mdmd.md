# `packages/engine/src/live-docs/coreUtils.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/coreUtils.ts`
- File Bytes: 11226
- Generated At: 2026-12-09T00:46:56.457Z

## Authored
### Purpose
Stateless utility functions for Live Documentation generation. Provides helpers for path formatting, symbol slug creation, TypeScript AST node inspection, and dependency qualifier formatting used throughout the Live Doc system.

### Notes
- Extracted 2025-12-06 from the monolithic `core.ts` during the "break up core.ts" refactoring
- `formatSourceLink()` and `formatRelativePathFromDoc()` handle path-to-doc cross-referencing
- `createSymbolSlug()` produces `symbol-{name}` anchors for markdown headers. Since 2026-11-19 every name gets one: a name the GitHub slug empties, punctuation or symbols only, is anchored by its code points after tildes (`$` is `symbol-~24`), a form no other name's anchor can take since the slug removes every tilde. Before, such a name had no anchor and the history refused every file that exported `$` ([the independent review](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/Probes/history-data-review/README.md)).
- AST helpers (`hasExportModifier`, `hasDefaultModifier`, `getNodeLocation`) wrap common TypeScript inspection patterns
- All functions are pure with no side effects
- An empty name is anchored `symbol-~`, which no other name gives (2026-11-19).
- A lone surrogate, which a JSON key's `\ud800` escape gives and the slug keeps, is written in the anchor as `~d800`, the tilde form above (2026-11-19, [the third review](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/Probes/history-data-review/third-review.md)): no file can hold one, so two such keys had shared the anchor `symbol-` and U+FFFD on disk. `formatInlineCode`, which turned a label's backticks into apostrophes, went the same day with its last caller; `document.ts` writes every name so that it reads back.
- `createProximityAwareComparator` ends with `compareText` of the two paths (2026-11-19), so that no choice between two declarations equally near and equally deep is left to the order in which files were discovered, which differed between Windows and Linux. No doc of this repository resolved otherwise.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Pure formatting, slugging, TypeScript AST modifier, and origin-preference
ranking helpers shared across analyzers and Live Doc renderers.

`createSymbolSlug` guarantees every symbol name—even punctuation-only names
like `$` or lone surrogates—maps to a unique `symbol-` anchor via hex-tilde
encoding. `createProximityAwareComparator` prefers origin files over barrels
and breaks ties deterministically by path so Windows and Linux match.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `formatSourceLink` {#symbol-formatsourcelink}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/coreUtils.ts#L30)

##### `formatSourceLink` — Summary
Formats a source link with line number anchor.

##### `formatSourceLink` — Parameters
- `params.docDir`: Absolute path to the Live Doc directory
- `params.line`: 1-indexed line number
- `params.sourceAbsolute`: Absolute path to the source file

##### `formatSourceLink` — Returns
A relative path with #L{line} anchor

#### `formatRelativePathFromDoc` {#symbol-formatrelativepathfromdoc}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/coreUtils.ts#L42)

##### `formatRelativePathFromDoc` — Summary
Formats a relative path from a doc directory to a target file.

##### `formatRelativePathFromDoc` — Parameters
- `docDir`: Absolute path to the doc directory
- `targetAbsolute`: Absolute path to the target file

##### `formatRelativePathFromDoc` — Returns
A relative path, always starting with "./" or "../"

#### `createSymbolSlug` {#symbol-createsymbolslug}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/coreUtils.ts#L74)

##### `createSymbolSlug` — Summary
Creates a slug for a symbol name suitable for markdown anchors.

##### `createSymbolSlug` — Remarks
Every name gets one. A name the GitHub slug empties, being punctuation or
symbols only (`$`, `$$`, an operator such as `+`, `€`), is anchored by its
code points in hexadecimal, each after a tilde: `$` is `symbol-~24` and `$$`
`symbol-~24~24`. The slug removes every tilde, so no other name's anchor can
take that form, and two names give the same one only when they are the
same. Until 2026-11-19 such a name had no anchor, and the history, which
names each symbol by its anchor, could not summarize the file that
exported it.

A lone surrogate, which a JSON key's `\ud800` escape gives and the slug
keeps, is written the same way, `~d800`, since no file can hold one: two
such names would otherwise share the anchor U+FFFD on disk.

##### `createSymbolSlug` — Parameters
- `name`: The symbol name

##### `createSymbolSlug` — Returns
A slug like "symbol-myfunction"

#### `toModuleLabel` {#symbol-tomodulelabel}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/coreUtils.ts#L89)

##### `toModuleLabel` — Summary
Extracts a module label from a workspace-relative path.

##### `toModuleLabel` — Parameters
- `workspaceRelativePath`: Path like "packages/engine/src/core.ts"

##### `toModuleLabel` — Returns
Base name without extension, e.g., "core"

#### `formatDependencyQualifier` {#symbol-formatdependencyqualifier}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/coreUtils.ts#L107)
- Parameters: `dependency`: [`DependencyEntry`](./coreTypes.ts.mdmd.md#symbol-dependencyentry)

##### `formatDependencyQualifier` — Summary
Formats dependency qualifiers (re-export, type-only) for display.

##### `formatDependencyQualifier` — Parameters
- `dependency`: The dependency entry

##### `formatDependencyQualifier` — Returns
A qualifier string like " (re-export, type-only)" or empty string

#### `resolveExportAssignmentName` {#symbol-resolveexportassignmentname}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/coreUtils.ts#L131)
- Parameters: `expression`: `ts.Expression`

##### `resolveExportAssignmentName` — Summary
Resolves the name of an export assignment expression.

##### `resolveExportAssignmentName` — Parameters
- `expression`: The expression from `export = expr` or `export default expr`

##### `resolveExportAssignmentName` — Returns
The resolved name, or "default" for anonymous expressions

#### `hasExportModifier` {#symbol-hasexportmodifier}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/coreUtils.ts#L144)
- Parameters: `node`: `ts.Node`

##### `hasExportModifier` — Summary
Checks if a node has the `export` modifier.

#### `hasDefaultModifier` {#symbol-hasdefaultmodifier}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/coreUtils.ts#L155)
- Parameters: `node`: `ts.Node`

##### `hasDefaultModifier` — Summary
Checks if a node has the `default` modifier.

#### `getNodeLocation` {#symbol-getnodelocation}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/coreUtils.ts#L166)
- Returns: [`LocationInfo`](./coreTypes.ts.mdmd.md#symbol-locationinfo)
- Parameters: `node`: `ts.Node`; `sourceFile`: `ts.SourceFile`

##### `getNodeLocation` — Summary
Gets the source location (1-indexed line and character) of a node.

#### `displayDependencyKey` {#symbol-displaydependencykey}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/coreUtils.ts#L181)
- Parameters: `entry`: [`DependencyEntry`](./coreTypes.ts.mdmd.md#symbol-dependencyentry)

##### `displayDependencyKey` — Summary
Gets the display key for a dependency entry.

##### `displayDependencyKey` — Parameters
- `entry`: The dependency entry

##### `displayDependencyKey` — Returns
The resolved path if available, otherwise the specifier

#### `isBarrelFilePath` {#symbol-isbarrelfilepath}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/coreUtils.ts#L219)

##### `isBarrelFilePath` — Summary
Determines if a file path represents a barrel/index file.

##### `isBarrelFilePath` — Remarks
Barrel files (also known as index files) are TypeScript/JavaScript modules
that primarily re-export symbols from other files rather than defining them.
They are commonly used as public API entry points for packages.

When resolving symbol references, we generally prefer to link to the file
where a symbol is **defined** rather than a barrel that re-exports it.
This produces more accurate dependency graphs and clearer documentation links.

##### `isBarrelFilePath` — Parameters
- `filePath`: The file path to check (workspace-relative or absolute)

##### `isBarrelFilePath` — Returns
True if the file appears to be a barrel file based on its name

##### `isBarrelFilePath` — Examples
```ts
isBarrelFilePath("packages/foo/index.ts");      // true
isBarrelFilePath("packages/foo/src/utils.ts");  // false
isBarrelFilePath("lib/mod.ts");                 // true
```

#### `compareSymbolLocationsPreferOrigin` {#symbol-comparesymbollocationspreferorigin}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/coreUtils.ts#L241)

##### `compareSymbolLocationsPreferOrigin` — Summary
Sorts symbol locations to prefer non-barrel files over barrel files.

##### `compareSymbolLocationsPreferOrigin` — Remarks
When multiple files export the same symbol (e.g., an origin file and a
barrel that re-exports it), we want to resolve links to the origin file
where the symbol is actually defined.

This comparator:
1. Puts non-barrel files before barrel files
2. Among files of the same barrel-ness, prefers deeper paths (more specific)

##### `compareSymbolLocationsPreferOrigin` — Parameters
- `a`: First location to compare
- `b`: Second location to compare

##### `compareSymbolLocationsPreferOrigin` — Returns
Negative if a should come first, positive if b should come first

#### `commonDirectoryPrefixLength` {#symbol-commondirectoryprefixlength}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/coreUtils.ts#L263)

##### `commonDirectoryPrefixLength` — Summary
Counts the number of shared leading directory segments between two paths.
Used for proximity-based symbol resolution.

#### `createProximityAwareComparator` {#symbol-createproximityawarecomparator}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/coreUtils.ts#L282)

##### `createProximityAwareComparator` — Summary
Creates a comparator that ranks symbol locations by proximity to a reference path.

Priority: non-barrel > barrel, then closer directory > distant, then deeper > shallower.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`coreTypes.DependencyEntry`](./coreTypes.ts.mdmd.md#symbol-dependencyentry) (type-only)
- [`coreTypes.LocationInfo`](./coreTypes.ts.mdmd.md#symbol-locationinfo) (type-only)
- [`compareText`](../tooling/compareText.ts.mdmd.md#symbol-comparetext)
- [`enginePath.path`](../tooling/enginePath.ts.mdmd.md)
- [`githubSlugger.slug`](../tooling/githubSlugger.ts.mdmd.md#symbol-slug)
- `typescript` - `ts`
<!-- LIVE-DOC:END Dependencies -->
