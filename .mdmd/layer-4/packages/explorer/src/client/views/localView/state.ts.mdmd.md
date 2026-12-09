# `packages/explorer/src/client/views/localView/state.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/localView/state.ts`
- File Bytes: 3433
- Generated At: 2026-12-09T01:05:33.067Z

## Authored
### Purpose

Observable state for Local Map hover and the explicit path from the newest pin to the destination asked in the search bar. Independent exploration pins belong to the shared pin-state module.

### Notes

The generic store notifies subscribers with the old and new snapshots. Setting an explicit path does not mutate exploration pins.

This pure-data boundary originated in the December 18, 2025 extraction from the renderer. The former hop-indexed, truncating pin actions were retired during the October 2, 2026 native branching pass.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Minimal observable store and immutable reducers for 2D Local Map view-local
state: the currently hovered symbol and any active FROM/TO path.

Keeps transient hover and path selection separate from the application's
shared pin set and suppresses notifications on unchanged state snapshots.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `HoveredSymbol` {#symbol-hoveredsymbol}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/state.ts#L10)

##### `HoveredSymbol` — Summary
Local rendering state; independent exploration pins live in the shared PinSet.

#### `PathResult` {#symbol-pathresult}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/state.ts#L13)

##### `PathResult` — Summary
A directed FROM/TO path, kept separate from the exploration branches.

#### `LocalMapState` {#symbol-localmapstate}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/state.ts#L23)

##### `LocalMapState` — Summary
The transient state owned by the Local Map renderer.

#### `createInitialState` {#symbol-createinitialstate}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/state.ts#L29)
- Returns: [`LocalMapState`](#symbol-localmapstate)

##### `createInitialState` — Summary
Begin outside pathfinding, with no transient hover.

#### `StateSubscriber` {#symbol-statesubscriber}
- Type: type
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/state.ts#L36)
- Parameters: `state`: `T`; `prevState`: `T`

##### `StateSubscriber` — Summary
Subscriber callback type for state changes.

#### `StateStore` {#symbol-statestore}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/state.ts#L53)

##### `StateStore` — Summary
Observable state store with type-safe subscriptions.

##### `StateStore` — Examples
```typescript
const store = createStateStore(createInitialState());
const unsubscribe = store.subscribe((state, prev) => {
  if (state.activePath !== prev.activePath) {
    console.log("Path changed:", state.activePath);
  }
});
store.update(s => ({ ...s, activePath: { nodeIds: ["provider", "consumer"] } }));
unsubscribe();
```

#### `createStateStore` {#symbol-createstatestore}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/state.ts#L68)
- Returns: [`StateStore`](#symbol-statestore)
- Parameters: `initialState`: `T`

##### `createStateStore` — Summary
Creates a new observable state store.

##### `createStateStore` — Parameters
- `initialState`: The starting state

##### `createStateStore` — Returns
A StateStore instance

#### `setActivePath` {#symbol-setactivepath}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/state.ts#L97)
- Returns: [`LocalMapState`](#symbol-localmapstate)
- Parameters: `state`: [`LocalMapState`](#symbol-localmapstate); `path`: [`PathResult`](#symbol-pathresult)

##### `setActivePath` — Summary
Enter or leave explicit pathfinding without changing shared exploration pins.

#### `setHoveredSymbol` {#symbol-sethoveredsymbol}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/state.ts#L102)
- Returns: [`LocalMapState`](#symbol-localmapstate)
- Parameters: `state`: [`LocalMapState`](#symbol-localmapstate); `hovered`: [`HoveredSymbol`](#symbol-hoveredsymbol)

##### `setHoveredSymbol` — Summary
Set the transient hover without rewriting equal state.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
