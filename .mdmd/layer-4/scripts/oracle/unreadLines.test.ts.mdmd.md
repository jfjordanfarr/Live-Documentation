# `scripts/oracle/unreadLines.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `scripts/oracle/unreadLines.test.ts`
- File Bytes: 16377
- Generated At: 2026-12-08T20:42:25.719Z

## Authored
### Purpose
Holds the readers to say what they could not read: the lines a grammar could not follow, and the C# reader against the plain-text declarations oracle and against C# the compiler parses whole, so that a file the grammar cannot read is never shown as one that declares nothing.

### Notes
- Written on 2026-12-04 with `unreadLines` of [treeSitter.ts](../../packages/engine/src/live-docs/adapters/treeSitter.ts.mdmd.md), after a WebsitePanel proxy (`BackupProxy.cs`, a parameter named `async`) read as no C# at all and nothing said so; the census, its causes and their numbers are in [the probe's record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/unread-files/README.md).
- It lives beside [the oracle](declarations.ts.mdmd.md) rather than beside the readers, since the engine's own tests may import nothing outside the engine.
- Three parts. The lines themselves: none for a clean tree, each error's lines apart and in order, neighbours joined, a token the grammar hides and supposes (C#'s `_identifier_token`, which no cursor visits) named by the node that holds it, and a root that is itself an error spanning every line; the last two with the C# grammar of `@vscode/tree-sitter-wasm`, the one that showed both. **Nothing silently missing**, held over one reproduction of each cause and every C# file of this repository's samples: every type the text declares ([the oracle](declarations.ts.mdmd.md)) is drawn, or its line is among the unread. **C# read whole**: each reproduction, which Roslyn parses with no error, read with no unread line and every declared type drawn, held to [the readers' ledger](../../packages/engine/src/live-docs/adapters/knownDifferences.ts.mdmd.md): a cause not yet mended is listed there, and a mend takes it out in the same change.
- Each reproduction names the corpus file it stands for and was read by hand. Their order follows the census's causes: contextual keywords as names, C# newer than the grammar, a declaration's or a directive's end, and conditional sections the grammar cannot read, which the reader reads in their first branch (`withoutSplitSections` in `csharp.ts`), saying the other branches' lines unread.
- **Members too**, since the evening of 2026-12-04: a reproduction may list the members it declares (read by hand and by Roslyn), each drawn or on a line said unread, and the runs of unread lines in order and apart. log4net's `RollingFileAppender.cs` had lost eleven methods with no unread line, since the grammar paired a `try {` and its `} finally` across two `#if !NETCF` otherwise than any build does; and `SmtpAppender.cs`'s unread lines first came out of order, a section inside another being written over after the one around it, which the stored form refused.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The readers held to say what they could not read (2026-12-04). Two properties, each against an oracle that shares
nothing with the grammars: the plain-text count of a file's declarations (`declarations.ts`, beside this), and C#
the compiler's own parser takes whole (each reproduction below was parsed by Roslyn with no error, by the census's
`roslyn-declarations.cs`).

- **Nothing silently missing.** Every type a C# file's text declares is drawn, or its line is among the lines the
  doc says its reader could not read. Held over the reproductions and over every C# file of this repository's
  samples, so that a file the grammar cannot read is never shown as one that declares nothing.
- **C# read whole.** A reproduction of each cause the census found, read with no line unread and every declared type
  drawn: held to the readers' ledger of known differences (`knownDifferences.ts`), each cause not yet mended listed
  there.

The census, its numbers and its causes: `AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/unread-files/README.md`.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs`
- `node:module` - `createRequire`
- `node:os`
- `node:path`
- [`csharp.csharpAdapter`](../../packages/engine/src/live-docs/adapters/csharp.ts.mdmd.md#symbol-csharpadapter)
- [`knownDifferences.heldToLedger`](../../packages/engine/src/live-docs/adapters/knownDifferences.ts.mdmd.md#symbol-heldtoledger)
- [`knownDifferences.listedButNotRun`](../../packages/engine/src/live-docs/adapters/knownDifferences.ts.mdmd.md#symbol-listedbutnotrun)
- [`treeSitter.getGrammarHost`](../../packages/engine/src/live-docs/adapters/treeSitter.ts.mdmd.md#symbol-getgrammarhost)
- [`treeSitter.readTree`](../../packages/engine/src/live-docs/adapters/treeSitter.ts.mdmd.md#symbol-readtree)
- [`treeSitter.setGrammarHost`](../../packages/engine/src/live-docs/adapters/treeSitter.ts.mdmd.md#symbol-setgrammarhost)
- [`treeSitter.unreadLines`](../../packages/engine/src/live-docs/adapters/treeSitter.ts.mdmd.md#symbol-unreadlines)
- [`coreTypes.SourceAnalysisResult`](../../packages/engine/src/live-docs/coreTypes.ts.mdmd.md#symbol-sourceanalysisresult) (type-only)
- [`declarations.declaredInText`](./declarations.ts.mdmd.md#symbol-declaredintext)
- `vitest` - `afterAll`, `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
