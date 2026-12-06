# `packages/engine/src/live-docs/adapters/csharp.minimalApis.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/adapters/csharp.minimalApis.ts`
- Generated At: 2026-12-06T05:37:05.261Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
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
