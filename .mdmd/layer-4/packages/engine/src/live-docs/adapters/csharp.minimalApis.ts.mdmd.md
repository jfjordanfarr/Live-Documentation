# `packages/engine/src/live-docs/adapters/csharp.minimalApis.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/adapters/csharp.minimalApis.ts`
- File Bytes: 51875
- Generated At: 2026-12-08T20:42:21.298Z

## Authored
### Purpose
Extracts and composes ASP.NET Core Minimal API routes (`MapGet`/`MapPost`/etc. + `MapGroup` prefix chains) and SignalR hubs (`MapHub`) from C# Tree-sitter syntax trees so external openings attach directly onto their declaring public symbols.

### Notes
- Added on `2026-12-06` as part of the "Third Way" endpoint architecture ([Third Way probe](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-06/Probes/third-way-endpoints/README.md)), replacing duplicate synthetic endpoint rows while composing extension-method `MapGroup` prefixes across call sites (`72/72` Bitwarden Minimal API & SignalR registrations composed with `0` false positives).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Pure syntax-tree reader and whole-scan route composer for ASP.NET Core Minimal API and SignalR registrations.

A Minimal API file rarely holds its whole URL in one place: a host calls `endpoints.MapGroup("/leases")`, hands the
group to an extension method `MapLeaseEndpoints(this RouteGroupBuilder group)`, and that method registers
`group.MapGet("active", ...)`. {@link readEndpointFacts} reads one C# syntax tree into raw registrations, group
mounts and group-method declarations without guessing across files; {@link composeEndpoints} joins them across a
scan so every route carries its full path, dropping anything whose prefix or verb is not a plain string literal or
whose mount target is missing or ambiguous.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `EndpointPrefix` {#symbol-endpointprefix}
- Type: interface
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/csharp.minimalApis.ts#L24)

##### `EndpointPrefix` — Summary
The literal `MapGroup` prefix segments leading to a registration or mount, from the chain's root outward.

A `builder` root is a concrete host builder (`WebApplication`, a `UseEndpoints` lambda parameter, a non-extension
route-builder parameter, or a local `app`/`endpoints` root); its segments already start at the application root.
A `parameter` root is the `this` parameter of an enclosing extension method whose concrete prefixes come from every
call site that mounts that method.

#### `MappedEndpoint` {#symbol-mappedendpoint}
- Type: interface
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/csharp.minimalApis.ts#L33)

##### `MappedEndpoint` — Summary
One Minimal API route registration (`MapGet`, `MapPost`, `MapPut`, `MapDelete`, `MapPatch`, or one literal verb of
`MapMethods`) whose template and prefix chain are plain string literals.

#### `MappedHub` {#symbol-mappedhub}
- Type: interface
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/csharp.minimalApis.ts#L46)

##### `MappedHub` — Summary
One SignalR hub registration (`MapHub<T>("template", ...)`) whose template and prefix chain are plain string
literals, with `hubType` recording the type argument as written.

#### `GroupMount` {#symbol-groupmount}
- Type: interface
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/csharp.minimalApis.ts#L60)

##### `GroupMount` — Summary
A candidate extension-method mount (`<chain>.SomeMethod(...)`) invoked on a resolved route-builder chain.

{@link composeEndpoints} retains a mount only when `method` is declared as a {@link GroupMethod} by exactly one
declaration across the scan.

#### `GroupMethod` {#symbol-groupmethod}
- Type: interface
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/csharp.minimalApis.ts#L70)

##### `GroupMethod` — Summary
An extension method whose `this` parameter is a route builder (`RouteGroupBuilder`, `IEndpointRouteBuilder` or
`WebApplication`), making it a candidate mount target during route composition.

#### `EndpointFacts` {#symbol-endpointfacts}
- Type: interface
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/csharp.minimalApis.ts#L79)

##### `EndpointFacts` — Summary
All Minimal API and SignalR facts read from one C# syntax tree before cross-file mount composition.

#### `ComposedEndpoint` {#symbol-composedendpoint}
- Type: interface
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/csharp.minimalApis.ts#L89)

##### `ComposedEndpoint` — Summary
A Minimal API route after resolving its prefix chain and mounts, named via {@link routeSymbolName}.

#### `ComposedHub` {#symbol-composedhub}
- Type: interface
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/csharp.minimalApis.ts#L99)

##### `ComposedHub` — Summary
A SignalR hub route after resolving its prefix chain and mounts, named via {@link routeSymbolName} without a verb.

#### `readEndpointFacts` {#symbol-readendpointfacts}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/csharp.minimalApis.ts#L199)
- Returns: [`EndpointFacts`](#symbol-endpointfacts)
- Parameters: `root`: [`SyntaxNode`](./treeSitter.ts.mdmd.md#symbol-syntaxnode)

##### `readEndpointFacts` — Summary
Reads ASP.NET Core Minimal API routes, SignalR hubs, candidate group mounts and route-builder extension methods
from a parsed C# syntax tree.

Only registrations with plain string-literal templates and literal `MapGroup` chains are kept; a non-literal
template, a `MapMethods` verb list containing any non-literal or non-HTTP verb, or a non-literal `MapGroup` prefix
drops every registration beneath it rather than guessing a path.

#### `composeEndpoints` {#symbol-composeendpoints}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/csharp.minimalApis.ts#L216)
- Parameters: `files`: `ReadonlyMap`

##### `composeEndpoints` — Summary
Joins per-file Minimal API and SignalR facts across a scan into concrete endpoint and hub routes.

A `builder`-rooted registration keeps its prefix segments as written. A `parameter`-rooted registration inside
extension method `M` is composed with every mount prefix of `M` found anywhere in `files` (recursively, guarding
cycles); if `M` has zero mounts, or if more than one declaration in `files` shares the name `M`, its registrations
are omitted rather than guessed. Templates are joined like ASP.NET Core's `RoutePatternFactory.Combine`: slashes
collapse, empty segments vanish, and a leading `/` or `~/` on a segment or leaf never resets an outer `MapGroup`
prefix. Only files that yield at least one composed endpoint or hub appear in the returned map.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`treeSitter.SyntaxNode`](./treeSitter.ts.mdmd.md#symbol-syntaxnode) (type-only)
- [`openings.isHttpMethod`](../openings.ts.mdmd.md#symbol-ishttpmethod)
- [`openings.routeSegments`](../openings.ts.mdmd.md#symbol-routesegments)
- [`openings.routeSymbolName`](../openings.ts.mdmd.md#symbol-routesymbolname)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/openings.mdmd.md`](../../../../../../layer-3/openings.mdmd.md)
<!-- LIVE-DOC:END Cited By -->
