# `packages/engine/src/live-docs/adapters/project.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/adapters/project.ts`
- File Bytes: 8709
- Generated At: 2026-12-08T20:42:21.665Z

## Authored
### Purpose
The adapter for .NET project files: what a project stands on. The project is the file's one public symbol, named by its assembly name or the file's stem, and its kind says what it builds, `library`, `program` or `web`, read from the SDK, the output type or the classic web-application project type GUID. Its dependencies are its project references, linked to the project files they name and to the names those publish; its package references, external as `name@version`; and its assembly references, external by name, except one whose `HintPath` names the very file one project of the scan builds, which is linked to that project's file (`dotnetProjects.ts`). Compiled files are not listed: a system is a folder, and the folder already says which files belong to it.

### Notes
- Written on 2026-09-28 for the openings ([Turn 34](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/09/Summarized/2026-09-27.1.SUMMARIZED.md#turn-34)), as the fourth fact the World Map needs; the oracle comparison gained a bucket for project references that day, 3 of 3 on the estate. The kinds it publishes are `PROJECT_KINDS` in `openings.ts`, shared with the board's join, which reads what a thing stands on from the docs whose symbols carry them.
- Regular expressions over the XML, enough for SDK-style and classic project files; the assembly name and output type are asked of `dotnetProjects.ts`'s `projectProperty` since 2026-12-04, the last the file writes as MSBuild takes it, so that the project's name and the file it builds are one reading ([the shared Bin record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/shared-bin/README.md)). A reference by `HintPath` that settles on no one project, where the scan builds an assembly of its name, is said as a notice. A `packages.config` beside a classic project is read by `dotnetConfig.ts` and lists its packages as externals of its own doc, which the join does not read as standing-on, since that doc publishes no manifest symbol; the project file's assembly references are read. A `.vbproj` or `.fsproj` is read the same way; none is in a sample yet.
- Measured by `project.test.ts`.
- Since 2026-10-09 ([Turn 10 of the October 9 session](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-09/2026-10-09.1.record.md#turn-10)) a project reference whose file lies outside the scan or does not exist is kept as the referenced project's name, the file's stem, so that the estate graph can match it to the project another scan publishes by its symbol or its stem; before, it was dropped, which [the probe](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-09/Probes/two-scans.md) found when the estate's projects were scanned apart.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
.NET project files (`.csproj`, `.vbproj`, `.fsproj`): what a project stands on.

The project is the file's one public symbol, and its kind says what the
project builds: a `library`, a `program`, or a `web` application. Its
dependencies are its project references, linked to the project files they
name, in any case as Windows reads them (see `dotnetPaths`), or kept as the
referenced project's name when the file lies outside the scan, does not
exist, or is one of two whose names differ only by case, so that a map of
several scans can match the name to the project that publishes it; its package references, external as
`name@version`; and its assembly references, external by name, except one whose `HintPath` names the very file
one project of the scan builds, which is linked to that project's file as a project reference is
(`dotnetProjects`; one that settles on no one project, where the scan builds an assembly of that name, is said
as a notice). Compiled
files are not listed: a system is a folder, and the folder already says
which files belong to it. The folder, and whether the project is a test
project, go to the first pass's test index (`tests`), by which a file of a
test project's folder is a test.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `projectSdk` {#symbol-projectsdk}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/project.ts#L47)

##### `projectSdk` — Summary
The SDK a project file's `Project` element names, or `""` for a project of the classic format, which names none.

#### `projectKind` {#symbol-projectkind}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/project.ts#L52)

##### `projectKind` — Summary
What the project builds, read from a project file's text, what its comments hold set aside.

#### `projectAdapter` {#symbol-projectadapter}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/project.ts#L68)
- Returns: [`LanguageAdapter`](./index.ts.mdmd.md#symbol-languageadapter)

##### `projectAdapter` — Summary
Language adapter for .NET project files: the project as a symbol, and what it references as dependencies.

#### `projectStem` {#symbol-projectstem}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/project.ts#L140)

##### `projectStem` — Summary
The name a project reference stands for when its file cannot be found: the file's stem.

#### `referencedProjectName` {#symbol-referencedprojectname}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/project.ts#L145)
- Parameters: `symbolIndex`: [`WorkspaceSymbolIndex`](../coreTypes.ts.mdmd.md#symbol-workspacesymbolindex)

##### `referencedProjectName` — Summary
The name the referenced project publishes, from the index when it is there, else the file's stem.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dotnetPaths.folderOf`](./dotnetPaths.ts.mdmd.md#symbol-folderof)
- [`dotnetPaths.joinWorkspacePath`](./dotnetPaths.ts.mdmd.md#symbol-joinworkspacepath)
- [`dotnetPaths.workspaceFile`](./dotnetPaths.ts.mdmd.md#symbol-workspacefile)
- [`dotnetProjects.ASSEMBLY_REFERENCE_REASON`](./dotnetProjects.ts.mdmd.md#symbol-assembly_reference_reason)
- [`dotnetProjects.projectProperty`](./dotnetProjects.ts.mdmd.md#symbol-projectproperty)
- [`dotnetProjects.projectReach`](./dotnetProjects.ts.mdmd.md#symbol-projectreach-function)
- [`dotnetXml.withoutXmlComments`](./dotnetXml.ts.mdmd.md#symbol-withoutxmlcomments)
- [`index.LanguageAdapter`](./index.ts.mdmd.md#symbol-languageadapter) (type-only)
- [`core.DependencyEntry`](../core.ts.mdmd.md#symbol-dependencyentry) (type-only)
- [`core.PublicSymbolEntry`](../core.ts.mdmd.md#symbol-publicsymbolentry) (type-only)
- [`core.SourceAnalysisResult`](../core.ts.mdmd.md#symbol-sourceanalysisresult) (type-only)
- [`core.WorkspaceSymbolIndex`](../core.ts.mdmd.md#symbol-workspacesymbolindex) (type-only)
- [`coreTypes.SourceNotice`](../coreTypes.ts.mdmd.md#symbol-sourcenotice) (type-only)
- [`openings.PROJECT_KINDS`](../openings.ts.mdmd.md#symbol-project_kinds)
- [`compareText`](../../tooling/compareText.ts.mdmd.md#symbol-comparetext)
- [`enginePath.path`](../../tooling/enginePath.ts.mdmd.md)
- [`pathUtils.normalizeWorkspacePath`](../../tooling/pathUtils.ts.mdmd.md#symbol-normalizeworkspacepath)
- [`sourceText.readSourceText`](../../tooling/sourceText.ts.mdmd.md#symbol-readsourcetext)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/openings.mdmd.md`](../../../../../../layer-3/openings.mdmd.md)
<!-- LIVE-DOC:END Cited By -->
