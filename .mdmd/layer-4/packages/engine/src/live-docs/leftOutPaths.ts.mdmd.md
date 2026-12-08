# `packages/engine/src/live-docs/leftOutPaths.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/leftOutPaths.ts`
- File Bytes: 11705
- Generated At: 2026-12-08T21:32:47.385Z

## Authored
### Purpose
The one rule by which a path a person left out of a scan is never named: the generator hands it every reader's answer for a file, after the reader and before anything is written, and each dependency that resolved to no kept file and might mean a left-out path becomes a line that names nothing, labelled `a file left out` and marked `(left out)`, one for each path as written. The lines are the count every surface says; `connectionsToLeftOut` reads it back from a doc's lines.

### Notes
Written on 2026-12-03 for the owner's ruling of that day (Turns 8, 9 and 11 of the day's record): "if it was deliberately excluded, we shouldn't even include its name. We could include the _number_ of excluded files, and we could state that connections on included files might _go_ to excluded files". Before it, the ASP.NET markup, PowerShell and TypeScript readers wrote left-out paths as written, and only TypeScript's marked them. It fails safe, by asking the scan's own rules of every path a reference might mean (from the file's folder and from the top, with every reader's extensions added and TypeScript's in place of a JavaScript one, as a folder and its index, with `~/`, a leading variable, `..` and backslashes read as the readers read them); the accepted cost is that a broken reference whose path a line would match goes unnamed. It does not reach what a left-out file declares and kept code names in its own signatures and calls, nor a kept file's comments: the promise is about paths. Held by `tests/integration/live-docs/left-out-names.test.ts`. The design and its costs: `.mdmd/layer-3/engine-and-hosts.mdmd.md`, "A path left out is never named, only counted".

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The one rule by which a path a person left out of a scan is never named: after a reader has answered and before
anything is written, each thing the reader could not resolve to a kept file is looked at once, here, for every
reader alike.

The owner's ruling of 2026-12-03: "if it was deliberately excluded, we shouldn't even include its name. We could
include the _number_ of excluded files, and we could state that connections on included files might _go_ to excluded
files". A file the scan leaves out has no doc and is never read; until this rule, the kept files that named it
wrote its path as written into their docs, the graph, the stored form and the command's notices.

**It fails safe.** A dependency that resolved to no kept file, and was not observed from a contract or configuration
(a route, a procedure, an address), is named only when no line of the scan's rules could leave out anything it might
mean ({@link mightNameLeftOut}): the path as written, from the file's folder and from the scan's top, with every
reader's extensions added (and TypeScript's in place of a JavaScript one), as a folder's index and as a folder,
with `~/`, a leading variable such as `$PSScriptRoot`, `..` and backslashes read as the readers read them; the rules
themselves say whether case counts.
Otherwise it is not named: it becomes a line of its own saying only that it leads to a file left out, and is counted.
The cost is known and accepted: now and then a truly broken reference whose path a line of the list would match goes
unnamed. A broken reference the rules cannot match is named as written, as before.

**What it cannot reach.** The rule sees what readers hand on as dependencies and notices. What a left-out file
declares (a type, a procedure) is still named wherever kept code uses it, in the kept code's own signatures and calls,
and a kept file's comments are copied as their author wrote them: the promise is about the paths of left-out files.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `LEFT_OUT_LABEL` {#symbol-left_out_label}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/leftOutPaths.ts#L34)

##### `LEFT_OUT_LABEL` — Summary
The label of a dependency that leads to a file the scan left out, in place of the path.

#### `LEFT_OUT_QUALIFIER` {#symbol-left_out_qualifier}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/leftOutPaths.ts#L37)

##### `LEFT_OUT_QUALIFIER` — Summary
The qualifier that marks such a dependency: the one mark every consumer counts by.

#### `LEFT_OUT_NOTICE` {#symbol-left_out_notice}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/leftOutPaths.ts#L40)

##### `LEFT_OUT_NOTICE` — Summary
The notice the command line counts such dependencies by, a line with its count, never with their paths.

#### `mightNameLeftOut` {#symbol-mightnameleftout}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/leftOutPaths.ts#L70)

##### `mightNameLeftOut` — Summary
Whether `specifier`, written in the file at `sourcePath` (workspace-relative), might mean a path the scan's rules
leave out: true when any of the paths it might mean is left out by `isLeftOut`.

#### `candidatePaths` {#symbol-candidatepaths}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/leftOutPaths.ts#L79)

##### `candidatePaths` — Summary
Every workspace-relative path `specifier` might mean, read from the file at `sourcePath`: as written and, for a
path-shaped specifier, with each extension a reader may add, TypeScript's in place of a JavaScript one, and as a
folder's index; any specifier also as a folder, by a path beneath it.

#### `withholdLeftOutPaths` {#symbol-withholdleftoutpaths}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/leftOutPaths.ts#L140)
- Returns: [`SourceAnalysisResult`](./coreTypes.ts.mdmd.md#symbol-sourceanalysisresult)
- Parameters: `analysis`: [`SourceAnalysisResult`](./coreTypes.ts.mdmd.md#symbol-sourceanalysisresult)

##### `withholdLeftOutPaths` — Summary
The reader's answer with every dependency that might lead to a left-out file put in place of its path: a dependency
labelled {@link LEFT_OUT_LABEL}, marked {@link LEFT_OUT_QUALIFIER}, with no symbols, one for each path as the reader
wrote it, so that a file's count of them is its count of connections to files left out; and the reader's notices
that named such a path taken away, the run counting those lines under {@link LEFT_OUT_NOTICE} from the doc.

##### `withholdLeftOutPaths` — Parameters
- `analysis`: The reader's answer for the file.
- `isLeftOut`: The scan's rules: true for a workspace-relative path they leave out. Without it, nothing changes.
- `sourcePath`: The file's workspace-relative path.

#### `connectionsToLeftOut` {#symbol-connectionstoleftout}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/leftOutPaths.ts#L198)

##### `connectionsToLeftOut` — Summary
How many of a doc's dependency lines lead to files the scan left out: its lines marked {@link LEFT_OUT_QUALIFIER}
with no link. The one count every surface says (a file's reader in the Explorer, Knowledge Sources), read from the
doc's lines as the graph and the stored form carry them.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`liveDocumentationConfig.LIVE_DOCUMENTATION_ASSET_EXTENSIONS`](../config/liveDocumentationConfig.ts.mdmd.md#symbol-live_documentation_asset_extensions)
- [`liveDocumentationConfig.LIVE_DOCUMENTATION_SOURCE_EXTENSIONS`](../config/liveDocumentationConfig.ts.mdmd.md#symbol-live_documentation_source_extensions)
- [`coreConstants.SUPPORTED_SCRIPT_EXTENSIONS`](./coreConstants.ts.mdmd.md#symbol-supported_script_extensions)
- [`coreConstants.TYPESCRIPT_SOURCES_FOR`](./coreConstants.ts.mdmd.md#symbol-typescript_sources_for)
- [`coreTypes.DependencyEntry`](./coreTypes.ts.mdmd.md#symbol-dependencyentry) (type-only)
- [`coreTypes.SourceAnalysisResult`](./coreTypes.ts.mdmd.md#symbol-sourceanalysisresult) (type-only)
- [`coreTypes.SourceNotice`](./coreTypes.ts.mdmd.md#symbol-sourcenotice) (type-only)
- [`enginePath.path`](../tooling/enginePath.ts.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/engine-and-hosts.mdmd.md`](../../../../../layer-3/engine-and-hosts.mdmd.md)
- [`.mdmd/layer-3/live-documentation-engine.mdmd.md`](../../../../../layer-3/live-documentation-engine.mdmd.md)
<!-- LIVE-DOC:END Cited By -->
