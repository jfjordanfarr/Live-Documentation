# `scripts/oracle/classic-scripts.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/oracle/classic-scripts.ts`
- File Bytes: 14484
- Generated At: 2026-12-07T05:04:56.098Z

## Authored
### Purpose
The oracle for classic scripts: writes the measured rule for a script's use of another's global over what the TypeScript compiler binds, runs the product's reader over the same folder as the generator would, and sets the two side by side name by name; with `--json` it writes its lines, paths and names only.

### Notes
- Written on 2026-12-04 for the owner's showing on their work's vanilla front ends ([the day's record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1); [the measurement and the review](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/classic-scripts/README.md)).
- It shares nothing of the reader's reading but the parser: the compiler's binder says which names are free and which file is a module, where the reader walks scopes of its own. On the nine corpora it was run on, the reader of the day and it agreed on every name (106 lines).
- It grades the reading, not the rule; the rule was graded by the hand reading and the independent review in the probe.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ScriptLine` {#symbol-scriptline}
- Type: interface
- Source: [source](../../../../scripts/oracle/classic-scripts.ts#L51)

##### `ScriptLine` — Summary
One line between two scripts: the caller, the script it uses and the names it uses there, sorted.

#### `scriptFiles` {#symbol-scriptfiles}
- Type: function
- Source: [source](../../../../scripts/oracle/classic-scripts.ts#L60)

##### `scriptFiles` — Summary
Every `.js` file of a folder, workspace-relative with `/`, sorted.

#### `oracleLines` {#symbol-oraclelines}
- Type: function
- Source: [source](../../../../scripts/oracle/classic-scripts.ts#L76)

##### `oracleLines` — Summary
The oracle's lines over a folder's scripts, by the compiler's binder.

#### `NearMisses` {#symbol-nearmisses}
- Type: interface
- Source: [source](../../../../scripts/oracle/classic-scripts.ts#L167)

##### `NearMisses` — Summary
Uses of another script's global the rule draws no line for, each counted once a place: a name two or more other
scripts declare; a global named as a property of the global object (`window.X`, `self.X`, `globalThis.X`), which the
rule does not read; and a name the browser gives every script that a script declares again.

#### `readerLines` {#symbol-readerlines}
- Type: function
- Source: [source](../../../../scripts/oracle/classic-scripts.ts#L174)
- Parameters: `classic`: `ReadonlySet`

##### `readerLines` — Summary
The reader's lines over the same scripts, run as the generator runs it.

#### `differences` {#symbol-differences}
- Type: function
- Source: [source](../../../../scripts/oracle/classic-scripts.ts#L196)

##### `differences` — Summary
Each caller, used script and name of one side that the other side lacks.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs`
- `node:path` - `path`
- `node:process` - `process`
- [`index.WorkspaceFileIndex`](../../packages/engine/src/live-docs/adapters/index.ts.mdmd.md#symbol-workspacefileindex) (type-only)
- [`discovery.buildWorkspaceIndexes`](../../packages/engine/src/live-docs/discovery.ts.mdmd.md#symbol-buildworkspaceindexes)
- [`sourceAnalysis.analyzeSourceFile`](../../packages/engine/src/live-docs/sourceAnalysis.ts.mdmd.md#symbol-analyzesourcefile)
- [`nodeHost.registerNodeDiskFallback`](../../packages/engine/src/tooling/nodeHost.ts.mdmd.md#symbol-registernodediskfallback)
- `typescript` - `ts`
<!-- LIVE-DOC:END Dependencies -->
