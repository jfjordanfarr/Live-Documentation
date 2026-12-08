# `packages/engine/src/live-docs/adapters/dotnetSolutions.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/adapters/dotnetSolutions.ts`
- File Bytes: 7668
- Generated At: 2026-12-08T20:42:21.485Z

## Authored
### Purpose
The one reading of a Visual Studio solution file that every reader takes: which solutions a file belongs to, and what a solution holds. A file belongs to the solutions that list its project (a `.csproj`, `.vbproj`, `.sqlproj` or any project a solution lists, or a Web Site listed by its folder); a file in no listed project belongs to the nearest solution file above its folder. Written on 2026-12-04 so that a generated proxy is joined to its own copy's service where a repository holds copies side by side, and so that the SQL reader and the reader of DLL references through a shared `Bin` folder read a solution the same way ([the day's record, turn 1](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1)).

### Notes
Read once per scan, as `projectReach` reads the scan's projects, and cached on the file index. It reads the solution's own lines through `solutionProjects` (the solution adapter's parser) and every written path through `dotnetPaths`, as Windows would. The bound it serves was measured before it was built: on WebsitePanel's whole Subversion export, the solution told 557 of 557 proxies' services from their copies' ([the service-proxies probe](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/service-proxies/README.md)). A project no solution lists counts as no listed project, so its files fall to the nearest solution above.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The solutions of a scan, read once and the same way by every reader: which solutions a file belongs to, and what a
solution holds.

A solution file (`.sln`, or the XML `.slnx`) is text that lists the projects of one system, as a project file's
`ProjectReference` lists what a project stands on. The one reading (2026-12-04, the fourth milestone of the
service-proxies record, `AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/service-proxies/README.md`):

- *A file belongs to the solutions that list its project*: whatever a solution lists, a `.csproj`, `.vbproj`,
  `.sqlproj` or any other project file, or a Web Site project listed by its folder. A file's project is the nearest
  folder at or above its own that holds a project file of any kind or is a listed Web Site folder.
- *A file in no listed project belongs to the nearest solution file above its folder*, every solution file of that
  folder when it holds several. That is where a script that stands in no project, or a project no solution lists,
  belongs.

Paths a solution writes are read as Windows reads them, through `dotnetPaths`; a project it lists that the scan does
not hold is not one of its projects here; solution folders name no file and are not read (`solutionProjects`).
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Solution` {#symbol-solution}
- Type: interface
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/dotnetSolutions.ts#L30)

##### `Solution` — Summary
One solution of the scan.

#### `SolutionIndex (interface)` {#symbol-solutionindex-interface}
- Type: interface
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/dotnetSolutions.ts#L41)

##### `SolutionIndex (interface)` — Summary
The scan's solutions, read once per file index ({@link solutionIndex}).

#### `solutionIndex (function)` {#symbol-solutionindex-function}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/dotnetSolutions.ts#L79)
- Parameters: `fileIndex`: [`WorkspaceFileIndex`](./index.ts.mdmd.md#symbol-workspacefileindex)

##### `solutionIndex (function)` — Summary
The scan's solutions, read once per file index, as `projectReach` reads the scan's projects; none without an index.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`dotnetPaths.folderOf`](./dotnetPaths.ts.mdmd.md#symbol-folderof)
- [`dotnetPaths.joinWorkspacePath`](./dotnetPaths.ts.mdmd.md#symbol-joinworkspacepath)
- [`dotnetPaths.lookUpWorkspaceFile`](./dotnetPaths.ts.mdmd.md#symbol-lookupworkspacefile)
- [`index.WorkspaceFileIndex`](./index.ts.mdmd.md#symbol-workspacefileindex) (type-only)
- [`solution.solutionProjects`](./solution.ts.mdmd.md#symbol-solutionprojects)
- [`compareText`](../../tooling/compareText.ts.mdmd.md#symbol-comparetext)
- [`enginePath.path`](../../tooling/enginePath.ts.mdmd.md)
- [`sourceText.readSourceText`](../../tooling/sourceText.ts.mdmd.md#symbol-readsourcetext)
- [`sourceText.throwIfMachineFailure`](../../tooling/sourceText.ts.mdmd.md#symbol-throwifmachinefailure)
<!-- LIVE-DOC:END Dependencies -->
