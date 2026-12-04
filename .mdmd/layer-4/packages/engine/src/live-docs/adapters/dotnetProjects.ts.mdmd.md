# `packages/engine/src/live-docs/adapters/dotnetProjects.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/adapters/dotnetProjects.ts`
- Generated At: 2026-12-04T18:56:30.718Z

## Authored
### Purpose
Says which projects a C# file's names can bind to, the way the compiler sees them: the file's own project (the nearest folder above it with a project file), then the projects it references with `ProjectReference` or by a `HintPath` to the very file a project of the scan builds, then, for an SDK-style project only, what its project references reference in turn. The C# reader uses these tiers to link a name to the namesake the compiler would bind, and to none it cannot see; the configuration reader uses the output set; the project reader draws a project file's line for a `HintPath` and says one that settles on no one project.

### Notes
- Written on November 19, 2026, after a comparison with Roslyn over mojoPortal found about one in six C# dependency lines linked to a same-named type in a project the file's project does not reference ([the .NET gaps probe](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/dotnet-gaps/README.md)).
- Classic and SDK-style projects differ as MSBuild has them: a classic project passes only its direct references to the compiler; an SDK-style one passes its references' references too, unless `DisableTransitiveProjectReferences` is set. A reference with `ReferenceOutputAssembly="false"` gives the compiler nothing.
- Since the joining of 2026-11-21 ([the work item](../../../../../../../AI-Agent-Workspace/Work/readers-on-main.md)) each project file is read through the engine's one reading step, and a failure of the machine's in reading one is thrown on to the generator, which names it; until then any failure read the project as referencing nothing, which narrows what every file of the projects above it can see.
- Since 2026-12-04 ([the shared Bin record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/shared-bin/README.md)) a `<Reference>` whose `<HintPath>` names the file one project builds (its `OutDir`, else its `OutputPath`, with an SDK-style project's framework and runtime folders, joined with its assembly's file name) is a reference to that project: legacy solutions joined their tiers so, every project building into one shared `Bin`. The path and not the name decides, because a checkout of copies has eleven projects of one assembly name and each copy's path names its own `Bin`; measured by plain text on ten corpora before the rule was built: 216 of the 899 such references of WebsitePanel's whole export name one project's build, each its own copy's, 3 on DNN Platform and 2 on Appleseed, and the product's reading agrees with that census on every corpus. A path that settles on no one project joins nothing and is said where a project of the scan builds that name; it is never guessed by name or nearness. An independent review broke the first form once (a shared `Bin` above the scanned folder clamped away, a project whose output could not be placed taken for a vendor's, `OutDir` read beside `OutputPath`, the first `AssemblyName` taken where MSBuild takes the last); each is now a test.
- The same evening a second review broke the reading of a project's build as MSBuild chooses it for one configuration a second time, by other means: an `AssemblyName` or `OutDir` under a condition, a classic project's default `Exe`, an SDK `Exe` that builds a `.dll`, a `.winmd`. By the stop rule the promise was dropped for the simplest reading that does not need it: a project may build its assembly under every name it writes into every folder it writes, of any configuration, its extension not asked. Joined, said and vendor's are the same on every corpus as before ([the record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/what-a-file-sees/README.md)). The reference's own name must be the file's assembly, and its last `HintPath` counts, as MSBuild reads it. A third review added two: a reference naming a version, without `SpecificVersion` false, is not joined, since MSBuild checks the file's version and the text does not give it; and a project of that name whose output the text does not place may build the file too, so no other is the one. The same review's two other readers use what this one knows: the projects that build an assembly of a name (`projectsBuilding`), and whether a project holds code no reader reads as C#, VB.NET or a `.svc` holding its code (`holdsUnreadCode`).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ASSEMBLY_REFERENCE_REASON` {#symbol-assembly_reference_reason}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/dotnetProjects.ts#L61)

##### `ASSEMBLY_REFERENCE_REASON` — Summary
Why a project's reference to a built file draws no line though a project of the scan builds an assembly of its name.

#### `AssemblyReference` {#symbol-assemblyreference}
- Type: interface
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/dotnetProjects.ts#L64)

##### `AssemblyReference` — Summary
A file a project references by a `<Reference>` with a `<HintPath>`, and what of the scan builds it.

#### `ProjectReach (interface)` {#symbol-projectreach-interface}
- Type: interface
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/dotnetProjects.ts#L87)

##### `ProjectReach (interface)` — Summary
The projects of a workspace, and what a file's project lets it see.

#### `projectReach (function)` {#symbol-projectreach-function}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/dotnetProjects.ts#L113)
- Parameters: `fileIndex`: [`WorkspaceFileIndex`](./index.ts.mdmd.md#symbol-workspacefileindex)

##### `projectReach (function)` — Summary
The workspace's project graph, read once per file index.

#### `readProjectReferences` {#symbol-readprojectreferences}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/dotnetProjects.ts#L124)
- Parameters: `fileIndex`: [`WorkspaceFileIndex`](./index.ts.mdmd.md#symbol-workspacefileindex)

##### `readProjectReferences` — Summary
The project folders a project file references for its compiler, and whether it passes on its references' references.

#### `projectProperty` {#symbol-projectproperty}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/dotnetProjects.ts#L142)

##### `projectProperty` — Summary
A property a project file sets, as MSBuild reads it: the last element of that name, its text trimmed; undefined when
it sets none. The project reader's name and kind of a project and the reading of what it builds ask this one question.

#### `readProjectBuild` {#symbol-readprojectbuild}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/dotnetProjects.ts#L193)

##### `readProjectBuild` — Summary
Where a project file may put its assembly, and which files it references by a `HintPath`, each a path as
{@link builtPath} reads it. Every configuration's answer is taken, every condition met, as the reader takes every
`ProjectReference`; the extension is not asked, since an `.exe`, a `.dll` or a `.winmd` of one name is one assembly:

- its names: each `AssemblyName` it writes, and the project file's own name where it writes none, an empty one or
  `$(MSBuildProjectName)`; a name written with another property is no name the text gives;
- its folders: each folder an `OutputPath` or `OutDir` it writes names; for an SDK-style project, a target
  framework's folder under each `OutputPath`, and under that its `RuntimeIdentifier`'s, and the `OutputPath` itself
  where it sets `AppendTargetFrameworkToOutputPath` false. A default it does not write (an SDK-style project's
  `bin\Debug\net48\`) is no folder the text gives;
- its builds: each of its names in each of its folders, written `folder/name` without an extension;
- a reference: a `<Reference>` with a `<HintPath>`, the last it writes, as MSBuild takes it.

Until a second independent review (2026-12-04) this read the build as MSBuild would choose it for one configuration:
the last `AssemblyName`, an `OutDir` over every `OutputPath`, `.exe` for an `Exe`. Each was broken by a case MSBuild
answers otherwise (a name or an `OutDir` under a condition, a classic project's default `Exe`, an SDK `Exe` that
builds a `.dll`, a `.winmd`), the second time a review broke that promise; this reading does not make it.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dotnetPaths.folderOf`](./dotnetPaths.ts.mdmd.md#symbol-folderof)
- [`dotnetPaths.isProjectFile`](./dotnetPaths.ts.mdmd.md#symbol-isprojectfile)
- [`dotnetPaths.joinWorkspacePath`](./dotnetPaths.ts.mdmd.md#symbol-joinworkspacepath)
- [`dotnetPaths.nearestProjectFolder`](./dotnetPaths.ts.mdmd.md#symbol-nearestprojectfolder)
- [`dotnetPaths.workspaceFile`](./dotnetPaths.ts.mdmd.md#symbol-workspacefile)
- [`dotnetXml.XmlElement`](./dotnetXml.ts.mdmd.md#symbol-xmlelement) (type-only)
- [`dotnetXml.withoutXmlComments`](./dotnetXml.ts.mdmd.md#symbol-withoutxmlcomments)
- [`dotnetXml.xmlElements`](./dotnetXml.ts.mdmd.md#symbol-xmlelements)
- [`dotnetXml.xmlText`](./dotnetXml.ts.mdmd.md#symbol-xmltext)
- [`index.WorkspaceFileIndex`](./index.ts.mdmd.md#symbol-workspacefileindex) (type-only)
- [`enginePath.path`](../../tooling/enginePath.ts.mdmd.md)
- [`sourceText.readSourceText`](../../tooling/sourceText.ts.mdmd.md#symbol-readsourcetext)
- [`sourceText.throwIfMachineFailure`](../../tooling/sourceText.ts.mdmd.md#symbol-throwifmachinefailure)
<!-- LIVE-DOC:END Dependencies -->
