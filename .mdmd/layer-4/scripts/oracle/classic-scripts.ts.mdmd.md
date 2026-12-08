# `scripts/oracle/classic-scripts.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/oracle/classic-scripts.ts`
- File Bytes: 14484
- Generated At: 2026-12-08T20:42:25.557Z

## Authored
### Purpose
The oracle for classic scripts: writes the measured rule for a script's use of another's global over what the TypeScript compiler binds, runs the product's reader over the same folder as the generator would, and sets the two side by side name by name; with `--json` it writes its lines, paths and names only.

### Notes
- Written on 2026-12-04 for the owner's showing on their work's vanilla front ends ([the day's record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1); [the measurement and the review](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/classic-scripts/README.md)).
- It shares nothing of the reader's reading but the parser: the compiler's binder says which names are free and which file is a module, where the reader walks scopes of its own. On the nine corpora it was run on, the reader of the day and it agreed on every name (106 lines).
- It grades the reading, not the rule; the rule was graded by the hand reading and the independent review in the probe.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Grades the JavaScript reader's reading of classic scripts on a whole folder against the TypeScript compiler's own
binder.

The rule measured on 2026-12-04 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/classic-scripts/
README.md): a classic script's use of a name that no scope of its own declares is drawn to the one other classic
script of the workspace that declares the name at its own level; a name two or more other scripts declare is drawn
nowhere, nor a name the browser itself gives every script. The reader offers classic scripts' globals and does not
draw by this rule until the owner chooses (an independent review found false lines on real code that no reading of
the scripts alone mends); on a branch that draws by it, this grades the drawing. Here the rule is written over what
the compiler says:

  classic   a `.js` file the compiler binds as neither an ES module nor CommonJS (its `externalModuleIndicator` and
            `commonJsModuleIndicator`, set as it binds the whole folder as one program);
  declares  what each classic script declares at its own level, read from its statements;
  uses      each identifier of a classic script the compiler's checker resolves (`getSymbolAtLocation`) to a symbol
            every declaration of which is at a classic script's own level or in the browser's own libraries
            (`lib.esnext.full.d.ts`), the identifier being no declaration's name and no property's after a dot, and
            standing outside every `with` statement's body: a name that reaches the page's global scope; a name any
            library declares is the browser's.

The reader is run as the generator runs it, every `.js` file of the folder indexed (`buildWorkspaceIndexes`) and
each classic script analysed (`analyzeSourceFile`) with the index; its lines are the dependencies of a classic
script on another classic script that name what is used. The two are set side by side by caller, used script and
name. It grades the reader's reading of the text (which file is a module, which names are free), not the rule,
which both sides hold alike; the rule is graded by the hand reading in the probe's README.

The folder's `.js` files are every one but those under `.git`, `node_modules`, `bin`, `obj` and `packages`.

Usage:
  npx tsx --tsconfig ./tsconfig.base.json scripts/oracle/classic-scripts.ts <folder> [--detail] [--json <out>] [--expect <answers.json>]

With `--json`, the oracle's lines are written (paths and names only); with `--expect`, the oracle's lines are held to
an answer committed earlier, and every difference is printed. It prints figures, and every disagreement with
`--detail`, and exits 1 when the reader and the oracle disagree, or the oracle and the committed answer.
<!-- LIVE-DOC:END Description -->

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
