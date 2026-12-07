# `packages/engine/grammars/c-sharp/test/corpus/declaration_ends.txt`

## Metadata
- Layer: 4
- Archetype: unsupported
- Code Path: `packages/engine/grammars/c-sharp/test/corpus/declaration_ends.txt`
- File Bytes: 1648
- Generated At: 2026-12-07T05:04:50.463Z

## Authored
### Purpose
Corpus tests, in tree-sitter's format, for the patch's ends of a declaration and of a directive: a semicolon after a type's closing brace and a space, and a directive on a file's last line with no line break after it.

### Notes
_No reader handles this kind of file yet, so the generated sections are empty for that reason, not because the file exposes or uses nothing. Revisit this note when a reader arrives._

- Each test is a title between `=` lines, C# source, a `-` line, and the tree of named nodes the grammar must produce. Run only by [`build.sh`](../../../build.sh.mdmd.md), which copies this file beside upstream's corpus and runs `tree-sitter test` before building the wasm.
- Three tests of [`grammar.patch`](../../grammar.patch.mdmd.md): Subtext's `} ;` after an enum and a `;` on the line after a class; `#pragma warning restore 1591` as the last line of a file, as Visual Studio ends a web reference and a designer file; and `#endregion` there, as Subtext's `GlobalSuppressions.cs` ends. The last two hold no line break after the directive: `tree-sitter test` takes a test's source up to the line before its `-` line, without the final line break, which is the case the patch's `_directive_end` reads.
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
