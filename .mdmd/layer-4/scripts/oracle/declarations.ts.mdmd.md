# `scripts/oracle/declarations.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/oracle/declarations.ts`
- File Bytes: 12715
- Generated At: 2026-12-07T05:04:56.141Z

## Authored
### Purpose
The plain-text oracle of what a source file declares: comments and strings written over by a small lexer of each language's own, then a pattern for the words that begin a declaration, so that a file whose text declares things and whose reader drew nothing is found without trusting the tree-sitter grammar the reader parses with.

### Notes
- Written on 2026-12-04 for the census of files the readers could not read ([its record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/unread-files/README.md)), after another builder found a WebsitePanel proxy whose C# grammar's tree was an error at its root: the file read as declaring nothing, and nothing said so. The root asked for "an oracle that does not share the reader's eyes", committed as a test before any mend, as the guide asks of every rule a reader is held to.
- Each language's rule is one sentence in the module's comment, and no more: C# and Java's types, a C or C++ type with a body, Go's top-level `func` and `type`, Rust's items, PowerShell's `function`, `filter`, `class` and `enum`, Python's `def` and `class`, Ruby's `def`, `class` and `module`. It reads every branch of a conditional section, as the readers do, except C#'s `#if false`, which the language does not lex and the C# reader writes over.
- Its consumers: the census's `census.mts`, which counts each file of the corpora, and `unreadLines.test.ts`, which holds the C# reader to it: every type the text declares is drawn, or its line is among the lines the doc says were not read. A reader may draw fewer (one that draws only what is public) or more (members) than it counts; the census compares files that declare something with files drawn empty, which neither difference makes.
- Its own cases, one a language and the lexers' traps (verbatim, interpolated and raw strings, here-strings, docstrings, `@class`, `.class`, a forward declaration, a byte-order mark before `#if false`), are in [its test](declarations.test.ts.mdmd.md).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `OracleLanguage` {#symbol-oraclelanguage}
- Type: type
- Source: [source](../../../../scripts/oracle/declarations.ts#L19)

##### `OracleLanguage` — Summary
A language the oracle reads, by the tree-sitter reader that reads it.

#### `TextDeclaration` {#symbol-textdeclaration}
- Type: interface
- Source: [source](../../../../scripts/oracle/declarations.ts#L22)

##### `TextDeclaration` — Summary
One declaration the text makes: its keyword, its name and its line, counted from 1.

#### `languageOf` {#symbol-languageof}
- Type: function
- Source: [source](../../../../scripts/oracle/declarations.ts#L40)
- Returns: [`OracleLanguage`](#symbol-oraclelanguage)

##### `languageOf` — Summary
The language a file's extension names, of those the oracle reads; undefined for any other file.

#### `declaredInText` {#symbol-declaredintext}
- Type: function
- Source: [source](../../../../scripts/oracle/declarations.ts#L49)
- Returns: [`TextDeclaration`](#symbol-textdeclaration)[]
- Parameters: `language`: [`OracleLanguage`](#symbol-oraclelanguage)

##### `declaredInText` — Summary
The declarations `text` makes, read as `language`, in order.

#### `withoutCommentsAndStrings` {#symbol-withoutcommentsandstrings}
- Type: function
- Source: [source](../../../../scripts/oracle/declarations.ts#L84)
- Parameters: `language`: [`OracleLanguage`](#symbol-oraclelanguage)

##### `withoutCommentsAndStrings` — Summary
The text with every comment, string and character literal written over in spaces, its line breaks kept.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
