# `packages/engine/grammars/c-sharp/test/corpus/contextual_names.txt`

## Metadata
- Layer: 4
- Archetype: unsupported
- Code Path: `packages/engine/grammars/c-sharp/test/corpus/contextual_names.txt`
- File Bytes: 4759
- Generated At: 2026-12-07T05:04:50.461Z

## Authored
### Purpose
Corpus tests, in tree-sitter's format, for the patch's reading of C#'s contextual keywords `async`, `await`, `required` and `with` as names.

### Notes
_No reader handles this kind of file yet, so the generated sections are empty for that reason, not because the file exposes or uses nothing. Revisit this note when a reader arrives._

- Each test is a title between `=` lines, C# source, a `-` line, and the tree of named nodes the grammar must produce. Run only by [`build.sh`](../../../build.sh.mdmd.md), which copies this file beside upstream's corpus and runs `tree-sitter test` before building the wasm.
- Three tests of [`grammar.patch`](../../grammar.patch.mdmd.md): a parameter named `async` passed on as an argument and in an array's initializer, as `wsdl.exe` writes every proxy method of WebsitePanel's `BackupProxy.cs`; and a parameter named `await` and a control named `required`, as BugNET's code-behind writes `required.Checked`; and a property pattern's designation named `with`, as this repository's `sql-scriptdom.cs` writes `{ WithCtesAndXmlNamespaces: { } with }`. Upstream's own `Async Lambda` and `Lambda expression with modifiers` trees hold that `async` before a lambda stays its modifier.
- Written on 2026-12-04 ([the census](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/unread-files/README.md)); all three fail on the unpatched 0.24.0.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
