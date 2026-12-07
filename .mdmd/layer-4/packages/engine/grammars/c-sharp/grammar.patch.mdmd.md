# `packages/engine/grammars/c-sharp/grammar.patch`

## Metadata
- Layer: 4
- Archetype: unsupported
- Code Path: `packages/engine/grammars/c-sharp/grammar.patch`
- File Bytes: 6662
- Generated At: 2026-12-07T05:04:50.459Z

## Authored
### Purpose
This project's changes to tree-sitter's `tree-sitter-c-sharp` 0.24.0, so that it reads C# that real legacy code holds and the upstream grammar cannot; `build.sh c-sharp` applies it to the pinned commit before building the wasm the engine loads.

### Notes
_No reader handles this kind of file yet, so the generated sections are empty for that reason, not because the file exposes or uses nothing. Revisit this note when a reader arrives._

- A unified diff of `grammar.js` and `src/scanner.c` against the commit [`upstream.env`](upstream.env.mdmd.md) pins, applied by [`build.sh`](../build.sh.mdmd.md) with `git apply`; the generated parser is not in it, `tree-sitter generate` makes it.
- Three things, each from the census of 2026-12-04 over the standing run's corpora ([its record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/unread-files/README.md)), each a file Roslyn parses with no error:
  - **`async`, `await`, `required` and `with` may be names** (`_reserved_identifier`), as C# allows a contextual keyword wherever the keyword reading does not apply. `wsdl.exe` names a proxy method's parameter `async` and passes it on in an array (`new object[] { async, … }`), and in WebsitePanel's `BackupProxy.cs` and `ImportProxy.cs` the root of the tree was an error: 99 files of the corpora, 25 of them read as no C# at all. `with` names a pattern's designation in this repository's own `scripts/oracle/sql-scriptdom.cs`. To keep `async x => x` and `async () => { }` the async lambdas C# reads, a lambda's return type now stands only before a parenthesized parameter list (C#'s rule), and `async` before a lambda or an anonymous method is a modifier of higher dynamic precedence (`_lambda_async`, as upstream's `implicit_type` prefers `var`); four conflicts are declared for the parser to keep both readings until what follows decides.
  - **A directive ends at the end of the file** as well as at a line break (an external token, `_directive_end`, in the scanner): Visual Studio ends a web reference's or a designer's file with `#pragma warning restore 1591` and no line break, an error on the last line of 53 files.
  - **The semicolon C# allows after a type's closing brace may follow a space** (`} ;`, Subtext's enums): the scanner's optional semicolon skips white space first. 3 files.
- Proved by upstream's 193 corpus trees, every one still read as upstream expects, and by this folder's ([contextual names](test/corpus/contextual_names.txt.mdmd.md), [declaration ends](test/corpus/declaration_ends.txt.mdmd.md)), each of which fails on the unpatched 0.24.0. Over every C# file of the census (34,690, WebsitePanel's trunk counted again within its whole export) no file the bundled grammar read whole has an unread line under this one.
- Not mended: a conditional section inside a declaration or an expression (`#if` between a class's name and its base list, around a `catch`), which the grammar reads only between whole declarations and statements; 30 files, almost all of the log4net Dnn.Platform holds, whose lines the docs say are not read, and the cause the readers' ledger keeps.
- Written to be offered upstream with its corpus tests; once a release carries them, the pin moves to it and the patch empties, or the folder is deleted and the engine loads the bundled grammar again.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
