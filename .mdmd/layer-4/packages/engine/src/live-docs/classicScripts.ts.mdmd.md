# `packages/engine/src/live-docs/classicScripts.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/classicScripts.ts`
- File Bytes: 5793
- Generated At: 2026-12-08T20:42:21.838Z

## Authored
### Purpose
Tells a browser's classic script from a module and names what it declares at its own level, so that a page's plain `.js` files, which share one global scope and export nothing, carry their functions and variables as symbols. Read from the compiler's syntax tree alone; `symbolExtraction.ts` offers what it names, each marked a global.

### Notes
- Written on 2026-12-04 for the owner's showing on their work's vanilla front ends ([the day's record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1); [the measurement and the review](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/classic-scripts/README.md)).
- Before this, a classic script had no symbol at all: BlogEngine.NET's 954 scripts, `admin/app/common.js` with its 11 functions among them, were cards with nothing on them.
- A file is a module, and offers no global, when it holds an `import` or `export`, `import.meta`, an `await` outside every function, a call of `require`, or names `module.exports` or a property of `exports` in any form; a library written for Node and a page alike is read as CommonJS, losing its globals rather than claiming any falsely. The independent review of the day found the forms `module["exports"]`, `Object.assign(module.exports, …)` and a top-level `await`, each now a case in `classicScripts.test.ts`.
- Which script uses another's globals is not drawn. The rule measured (the one other script of the workspace that declares the name) drew 4 false lines and 1 arguable of 106 read on nine real repositories, by means no reading of the scripts alone mends: a page's inline script, alternative builds of one library, a script's own undeclared global. That choice is the owner's.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
What a browser's classic script offers other scripts.

A `.js` file a page loads with `<script src>` and no `type="module"` runs in the page's one global scope: what it
declares at its own level, a `function`, a `class`, a `var`, `let` or `const`, every other script of the page can name,
with no import. This module tells such a file from a module and names what it declares at its own level, read from the
compiler's syntax tree alone, so that nothing a comment or a string holds is read as code. Which script uses another's
globals is not drawn: no rule measured on 2026-12-04 drew such a use without false lines on real code
(AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/classic-scripts/README.md).
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `isClassicScript` {#symbol-isclassicscript}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/classicScripts.ts#L29)
- Parameters: `sourceFile`: `ts.SourceFile`

##### `isClassicScript` — Summary
Whether a parsed file is a classic script: a `.js` file that is neither an ES module (an `import` or `export`
statement, an `export` modifier, `import.meta`, or an `await` outside every function, which only a module may hold)
nor CommonJS (a call of `require`, or any naming of `module.exports`, dotted or bracketed, or of a property of
`exports`, read or written), whose own-level declarations a bundler or Node would keep to the file. A library that
offers itself to Node and to a page alike (a guarded `module.exports = …`) is read as CommonJS: its globals are not
offered, which loses a symbol and draws no false one. Only `.js` is read so: `.mjs` is always a module, `.cjs` always
CommonJS, and a TypeScript file is compiled before a page loads it.

#### `ScriptGlobal` {#symbol-scriptglobal}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/classicScripts.ts#L60)

##### `ScriptGlobal` — Summary
A name a classic script declares at its own level.

#### `scriptGlobals` {#symbol-scriptglobals}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/classicScripts.ts#L74)
- Returns: [`ScriptGlobal`](#symbol-scriptglobal)[]
- Parameters: `sourceFile`: `ts.SourceFile`

##### `scriptGlobals` — Summary
The names a classic script declares at its own level, in the order written: each `function` and `class` statement,
and each name a `var`, `let` or `const` statement binds, a destructuring pattern's names among them. A declaration
inside a block, a function or a wrapping function expression is not one: what a library keeps inside its wrapper is
its own, and what it hands the page it hands by assignment (`window.jQuery = …`), which is not read here.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`coreTypes.LocationInfo`](./coreTypes.ts.mdmd.md#symbol-locationinfo) (type-only)
- [`coreUtils.getNodeLocation`](./coreUtils.ts.mdmd.md#symbol-getnodelocation)
- `typescript` - `ts`
<!-- LIVE-DOC:END Dependencies -->
