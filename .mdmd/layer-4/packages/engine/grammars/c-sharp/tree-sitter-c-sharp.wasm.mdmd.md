# `packages/engine/grammars/c-sharp/tree-sitter-c-sharp.wasm`

## Metadata
- Layer: 4
- Archetype: asset
- Code Path: `packages/engine/grammars/c-sharp/tree-sitter-c-sharp.wasm`
- File Bytes: 7352243
- Generated At: 2026-12-07T05:04:50.465Z

## Authored
### Purpose
The compiled C# grammar the engine reads `.cs` files with: tree-sitter's `tree-sitter-c-sharp` 0.24.0 with this project's patch, built by `build.sh c-sharp` and committed so that a user of the engine builds nothing.

### Notes
_No reader handles this kind of file yet, so the generated sections are empty for that reason, not because the file exposes or uses nothing. Revisit this note when a reader arrives._

- Loaded by [treeSitter.ts](../../src/live-docs/adapters/treeSitter.ts.mdmd.md) through `web-tree-sitter` for the [C# reader](../../src/live-docs/adapters/csharp.ts.mdmd.md): for the grammar named `c-sharp` the Node host (`nodeGrammars.ts`) takes this file when it exists and otherwise the copy `@vscode/tree-sitter-wasm` bundles, and the scanning page inlines it by the same rule (`SCANNER_GRAMMARS` in `scannerBuilder.ts`, `GRAMMARS` in the page-scan suite's `build-page.mjs`).
- Never edited or replaced by hand: it is the output of [`build.sh`](../build.sh.mdmd.md) from [`upstream.env`](upstream.env.mdmd.md) and [`grammar.patch`](grammar.patch.mdmd.md), and a rebuild with the pinned `tree-sitter-cli` gives the same bytes. Distributed under upstream's MIT licence, the `LICENSE` beside it.
- 7.4 MB, 407 KB gzipped, where the bundled 0.23.1 is 5.1 MB and 303 KB: the scanning page grows by about 139 KB of base64. It loads in about 23 ms in Node where the bundled one took 15, and parsed the census's 34,690 C# files 2 % slower ([the census](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/unread-files/README.md)).
- Since 2026-12-04, in place of the bundled grammar, which could not read a parameter named `async`, a collection expression or an interpolated verbatim string with a doubled quote, and read 28 files of the corpora as no C# at all; with it, 31 files of 34,690 have lines the grammar cannot read, every one of them a conditional section inside a declaration or the line separator a sample tests, and each says so in its doc.
- The fallback is silent, as PowerShell's is: were this file missing, the engine would read C# with the bundled grammar. What would notice is `scripts/oracle/unreadLines.test.ts`, whose reproductions the bundled grammar fails, and the estate sample's service contracts, whose named attribute arguments the reader reads in this grammar's shape.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
