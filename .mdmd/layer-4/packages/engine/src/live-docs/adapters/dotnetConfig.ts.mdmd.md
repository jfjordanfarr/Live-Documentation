# `packages/engine/src/live-docs/adapters/dotnetConfig.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/adapters/dotnetConfig.ts`
- File Bytes: 20778
- Generated At: 2026-12-08T20:42:21.462Z

## Authored
### Purpose
The adapter for .NET configuration files. A `Web.config` or `App.config` publishes the names code reaches into it by, appSettings keys, connection string names, WCF client endpoint names and WCF service names, and the addresses its services listen on, so that a generated link to a key or an endpoint has somewhere to land. It depends on the workspace types its endpoints and services name through `contract` and `service name` and, observed from configuration, on the file that listens on the address each client endpoint points at. A `packages.config` lists its packages as externals.

### Notes
- Written on 2026-09-27 in the C# rewrite ([Turn 3](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/09/Summarized/2026-09-27.1.SUMMARIZED.md#turn-3)), when configuration keys held in constants and WCF endpoint names began to resolve and their targets had to publish anchors; until then ten docs under the fixtures carried hand-written headings that faked those anchors, a case [the decisions log](../../../../../../layer-3/architectural-decisions.mdmd.md) keeps. On 2026-09-28 it grew the listening addresses, the client-address edges with `configuration` as their basis, the walk of elements in place of flat tag matching, single-quoted attributes and the join of a relative service address to its host's base address ([Turn 34](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/09/Summarized/2026-09-27.1.SUMMARIZED.md#turn-34)).
- The walk is a tag scanner with a stack of open elements, not an XML parser: it keeps the names of the elements each one sits under, which is what the rules need (`add` under `appSettings` or `connectionStrings`, `endpoint` under `client` or `service`). A `<service>` resets the base address, so a host's base addresses apply to that service's endpoints only.
- - Types named by `contract` and `service name` resolve through `resolveWorkspaceTypes` from `csharp.ts`, the table the C# adapter builds, so a configuration file and the code it configures agree on where a type lives. Since 2026-12-04 the type is drawn only from the configuration's own project or the projects its output holds, where WCF loads it (or the assembly a qualified name names); one only another project declares is said, not drawn, since where else the running program loads it from is not in the text: until then every declaration of the scan was linked, and each of Microsoft's WCF samples' configurations ran to every sample that declares its contract ([the record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/what-a-file-sees/README.md)).
- Its symbol kinds are `setting`, `connection-string`, `service`, `endpoint` and `address`; the C# dependency heuristics link to the first four by name, and `address`, an opening kind, is a door on a board. Measured by `dotnetConfig.test.ts`.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
.NET configuration files (`Web.config`, `App.config`, `packages.config`).

A configuration file's public symbols are the names code reaches into it by:
appSettings keys, connection string names, WCF client endpoint names and WCF
service names, and the addresses its services listen on. Its dependencies
are the workspace types its endpoints and services name through `contract`
and `service name`, and, observed from configuration, the file that listens
on the address each client endpoint points at. A `packages.config` lists the
packages the project stands on.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `dotnetConfigAdapter` {#symbol-dotnetconfigadapter}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/dotnetConfig.ts#L75)
- Returns: [`LanguageAdapter`](./index.ts.mdmd.md#symbol-languageadapter)

##### `dotnetConfigAdapter` — Summary
Language adapter for `.config` files: configuration names and service addresses as symbols; contracts, services and the files behind client addresses as dependencies.

#### `entityModelNames` {#symbol-entitymodelnames}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/dotnetConfig.ts#L244)
- Returns: `EntityModelName`[]

##### `entityModelNames` — Summary
The models an Entity Framework connection string's `metadata=` names, each by its conceptual part (`.csdl`): the
designer writes `metadata=res://` then `*` and `/Model.csdl` (and the same for `.ssdl` and `.msl`) for a model embedded in an assembly, the
resource's name being the `.edmx`'s path in its project with dots for its folders, and the files' paths when the
model is copied to the output folder instead.

#### `connectionStringValue` {#symbol-connectionstringvalue}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/dotnetConfig.ts#L267)

##### `connectionStringValue` — Summary
A connection string's value for a keyword, read as ADO.NET's connection string builder reads one: `keyword=value`
pairs parted by `;`, the keyword in any case, a value in double or single quotes holding `;` and its own quote
doubled, and the last of a keyword written twice winning (an independent review's cases of 2026-12-04: a quoted
`metadata`, and `metadata=` inside another keyword's quoted value).

#### `ENTITY_MODEL_REASONS` {#symbol-entity_model_reasons}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/dotnetConfig.ts#L302)

##### `ENTITY_MODEL_REASONS` — Summary
What this reader says it left unlinked of a connection string's model.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`csharp.resolveWorkspaceTypes`](./csharp.ts.mdmd.md#symbol-resolveworkspacetypes)
- [`csharp.wcfServiceContracts`](./csharp.ts.mdmd.md#symbol-wcfservicecontracts)
- [`dotnetProjects.projectReach`](./dotnetProjects.ts.mdmd.md#symbol-projectreach-function)
- [`dotnetXml.XmlElement`](./dotnetXml.ts.mdmd.md#symbol-xmlelement) (type-only)
- [`dotnetXml.xmlAncestor`](./dotnetXml.ts.mdmd.md#symbol-xmlancestor)
- [`dotnetXml.xmlElements`](./dotnetXml.ts.mdmd.md#symbol-xmlelements)
- [`dotnetXml.xmlRoot`](./dotnetXml.ts.mdmd.md#symbol-xmlroot)
- [`index.LanguageAdapter`](./index.ts.mdmd.md#symbol-languageadapter) (type-only)
- [`index.WorkspaceFileIndex`](./index.ts.mdmd.md#symbol-workspacefileindex) (type-only)
- [`core.DependencyEntry`](../core.ts.mdmd.md#symbol-dependencyentry) (type-only)
- [`core.PublicSymbolEntry`](../core.ts.mdmd.md#symbol-publicsymbolentry) (type-only)
- [`core.SourceAnalysisResult`](../core.ts.mdmd.md#symbol-sourceanalysisresult) (type-only)
- [`core.WorkspaceSymbolIndex`](../core.ts.mdmd.md#symbol-workspacesymbolindex) (type-only)
- [`coreTypes.SourceNotice`](../coreTypes.ts.mdmd.md#symbol-sourcenotice) (type-only)
- [`openings.ADDRESS_KIND`](../openings.ts.mdmd.md#symbol-address_kind)
- [`openings.SERVICE_CONTRACT_KIND`](../openings.ts.mdmd.md#symbol-service_contract_kind)
- [`compareText`](../../tooling/compareText.ts.mdmd.md#symbol-comparetext)
- [`enginePath.path`](../../tooling/enginePath.ts.mdmd.md)
- [`pathUtils.normalizeWorkspacePath`](../../tooling/pathUtils.ts.mdmd.md#symbol-normalizeworkspacepath)
- [`sourceText.readSourceText`](../../tooling/sourceText.ts.mdmd.md#symbol-readsourcetext)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/openings.mdmd.md`](../../../../../../layer-3/openings.mdmd.md)
<!-- LIVE-DOC:END Cited By -->
