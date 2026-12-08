# `packages/engine/src/live-docs/adapters/dotnetProjects.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/adapters/dotnetProjects.ts`
- File Bytes: 28947
- Generated At: 2026-12-08T20:42:21.477Z

## Authored
### Purpose
Says which projects a C# file's names can bind to, the way the compiler sees them: the file's own project (the nearest folder above it with a project file), then the projects it references with `ProjectReference` or by a `HintPath` to the very file a project of the scan builds, then, for an SDK-style project only, what its project references reference in turn. The C# reader uses these tiers to link a name to the namesake the compiler would bind, and to none it cannot see; the configuration reader uses the output set; the project reader draws a project file's line for a `HintPath` and says one that settles on no one project.

### Notes
- Written on November 19, 2026, after a comparison with Roslyn over mojoPortal found about one in six C# dependency lines linked to a same-named type in a project the file's project does not reference ([the .NET gaps probe](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/dotnet-gaps/README.md)).
- Classic and SDK-style projects differ as MSBuild has them: a classic project passes only its direct references to the compiler; an SDK-style one passes its references' references too, unless `DisableTransitiveProjectReferences` is set. A reference with `ReferenceOutputAssembly="false"` gives the compiler nothing.
- Since the joining of 2026-11-21 ([the work item](../../../../../../../AI-Agent-Workspace/Work/readers-on-main.md)) each project file is read through the engine's one reading step, and a failure of the machine's in reading one is thrown on to the generator, which names it; until then any failure read the project as referencing nothing, which narrows what every file of the projects above it can see.
- Since 2026-12-04 ([the shared Bin record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/shared-bin/README.md)) a `<Reference>` whose `<HintPath>` names the file one project builds (its `OutDir`, else its `OutputPath`, with an SDK-style project's framework and runtime folders, joined with its assembly's file name) is a reference to that project: legacy solutions joined their tiers so, every project building into one shared `Bin`. The path and not the name decides, because a checkout of copies has eleven projects of one assembly name and each copy's path names its own `Bin`; measured by plain text on ten corpora before the rule was built: 216 of the 899 such references of WebsitePanel's whole export name one project's build, each its own copy's, 3 on DNN Platform and 2 on Appleseed, and the product's reading agrees with that census on every corpus. A path that settles on no one project joins nothing and is said where a project of the scan builds that name; it is never guessed by name or nearness. An independent review broke the first form once (a shared `Bin` above the scanned folder clamped away, a project whose output could not be placed taken for a vendor's, `OutDir` read beside `OutputPath`, the first `AssemblyName` taken where MSBuild takes the last); each is now a test.
- The same evening a second review broke the reading of a project's build as MSBuild chooses it for one configuration a second time, by other means: an `AssemblyName` or `OutDir` under a condition, a classic project's default `Exe`, an SDK `Exe` that builds a `.dll`, a `.winmd`. By the stop rule the promise was dropped for the simplest reading that does not need it: a project may build its assembly under every name it writes into every folder it writes, of any configuration, its extension not asked. Joined, said and vendor's are the same on every corpus as before ([the record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/what-a-file-sees/README.md)). The reference's own name must be the file's assembly, and its last `HintPath` counts, as MSBuild reads it. A third review added two: a reference naming a version, without `SpecificVersion` false, is not joined, since MSBuild checks the file's version and the text does not give it; and a project of that name whose output the text does not place may build the file too, so no other is the one. The C# reader takes an assembly-qualified type name from the projects that build that assembly (`projectsBuilding`).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
What a C# file's project lets it see: the projects whose types the compiler
binds its names against.

A file belongs to the project in the nearest folder above it that holds a
project file (a system is a folder). Its project sees its own files and the
output of the projects it references with `ProjectReference`, except a
reference marked `ReferenceOutputAssembly="false"`, which orders the build
and gives the compiler nothing. What else it sees depends on the project's
form, as MSBuild has it:

- an SDK-style project (`<Project Sdk="…">`) also sees what its references
  reference, transitively, unless it sets `DisableTransitiveProjectReferences`;
- a classic project gives the compiler only its direct references: the
  references of a reference are copied to the output folder but not passed
  to the compiler, so a name declared there does not bind.

A project also sees a project of the scan that it references as a built
file: a `<Reference>` of that assembly whose `<HintPath>` names a file that
project may build, one of the folders its file writes for its output with
one of the assembly names it writes (`readProjectBuild`).
Solutions of the 2005 to 2012 era joined their tiers so: every project
builds into one shared `Bin` folder and the next tier references the DLL
there (WebsitePanel's portal, `..\..\Bin\WebsitePanel.EnterpriseServer.Client.dll`).
The path, not the name, says which project: a checkout that keeps a trunk
beside its releases has eleven projects of that assembly name, and each
copy's path names its own copy's `Bin`. A path that names no one project's
build (a vendor's DLL, a checked-in copy, a copy another build left in its
own `bin`) joins nothing; where a project of the scan does build an assembly
of that name, the reference is said as left unlinked, never guessed by name
or nearness. Such a reference is a direct one: the compiler is given that
one assembly, so what the built project references is not passed on, as it
is not for a classic project's references
(AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/shared-bin/README.md).

The reach is given in tiers, nearest first: the own project, the projects it
references directly, then those reached further. A project reference is
looked up in the workspace's files as Windows reads it (see `dotnetPaths`); a
`HintPath` and an output folder are compared as Windows reads them, without
regard to case, and above the scanned folder too, where a shared `Bin` often
lies. A project whose output folder the text does not place (a property, a
default it does not write, an absolute path) still builds a file of its name:
a reference to that name is said, not taken for a vendor's.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ASSEMBLY_REFERENCE_REASON` {#symbol-assembly_reference_reason}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/dotnetProjects.ts#L90)

##### `ASSEMBLY_REFERENCE_REASON` — Summary
Why a project's reference to a built file draws no line though a project of the scan builds an assembly of its name.

#### `AssemblyReference` {#symbol-assemblyreference}
- Type: interface
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/dotnetProjects.ts#L93)

##### `AssemblyReference` — Summary
A file a project references by a `<Reference>` with a `<HintPath>`, and what of the scan builds it.

#### `ProjectReach (interface)` {#symbol-projectreach-interface}
- Type: interface
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/dotnetProjects.ts#L116)

##### `ProjectReach (interface)` — Summary
The projects of a workspace, and what a file's project lets it see.

#### `projectReach (function)` {#symbol-projectreach-function}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/dotnetProjects.ts#L137)
- Parameters: `fileIndex`: [`WorkspaceFileIndex`](./index.ts.mdmd.md#symbol-workspacefileindex)

##### `projectReach (function)` — Summary
The workspace's project graph, read once per file index.

#### `readProjectReferences` {#symbol-readprojectreferences}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/dotnetProjects.ts#L148)
- Parameters: `fileIndex`: [`WorkspaceFileIndex`](./index.ts.mdmd.md#symbol-workspacefileindex)

##### `readProjectReferences` — Summary
The project folders a project file references for its compiler, and whether it passes on its references' references.

#### `projectProperty` {#symbol-projectproperty}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/dotnetProjects.ts#L167)

##### `projectProperty` — Summary
A property a project file sets, as MSBuild reads it: the last element of that name, its text trimmed; undefined when
it sets none. The project reader's name and kind of a project and the reading of what it builds ask this one question.

#### `readProjectBuild` {#symbol-readprojectbuild}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/dotnetProjects.ts#L218)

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
- [`dotnetPaths.projectFolders`](./dotnetPaths.ts.mdmd.md#symbol-projectfolders)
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
