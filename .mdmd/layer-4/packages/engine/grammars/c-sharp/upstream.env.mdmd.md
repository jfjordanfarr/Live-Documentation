# `packages/engine/grammars/c-sharp/upstream.env`

## Metadata
- Layer: 4
- Archetype: unsupported
- Code Path: `packages/engine/grammars/c-sharp/upstream.env`
- File Bytes: 368
- Generated At: 2026-12-07T05:04:50.468Z

## Authored
### Purpose
Pins the upstream source the engine's C# grammar is built from: tree-sitter's `tree-sitter-c-sharp` repository and the commit of its v0.24.0 tag, which `grammar.patch` was written against.

### Notes
_No reader handles this kind of file yet, so the generated sections are empty for that reason, not because the file exposes or uses nothing. Revisit this note when a reader arrives._

- Two shell variables, `UPSTREAM_REPOSITORY` and `UPSTREAM_COMMIT`, read only by [`build.sh`](../build.sh.mdmd.md), which fetches that one commit at depth one: a commit rather than a tag, so that the build cannot drift with upstream. `d4bbe181` is what `refs/tags/v0.24.0^{}` named on 2026-12-04; its `grammar.js` and `src/scanner.c` are the same bytes as the npm package `tree-sitter-c-sharp@0.24.0`.
- Chosen on 2026-12-04 over the bundled 0.23.1, upstream's 0.23.5 and an unpatched 0.24.0 ([the census and the candidates measured](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/unread-files/README.md)): 0.24.0 already reads C# 12's collection expressions, C# 14's null-conditional assignment and the interpolated verbatim strings 0.23.1 lost whole files to; [the patch](grammar.patch.mdmd.md) adds what no release reads. Moving the pin means rebuilding, running both corpora and the census again, and committing the new wasm with it.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
