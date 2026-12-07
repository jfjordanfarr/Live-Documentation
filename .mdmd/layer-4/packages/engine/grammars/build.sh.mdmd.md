# `packages/engine/grammars/build.sh`

## Metadata
- Layer: 4
- Archetype: unsupported
- Code Path: `packages/engine/grammars/build.sh`
- File Bytes: 3365
- Generated At: 2026-12-07T05:04:50.456Z

## Authored
### Purpose
Rebuilds one of the engine's own tree-sitter grammars, `<name>/tree-sitter-<name>.wasm` (`powershell` or `c-sharp`), from the upstream grammar at the commit `<name>/upstream.env` pins with `<name>/grammar.patch` applied, and writes nothing unless upstream's corpus tests and the folder's own all pass.

### Notes
_No reader handles this kind of file yet, so the generated sections are empty for that reason, not because the file exposes or uses nothing. Revisit this note when a reader arrives._

- Run by hand, from any directory, as `packages/engine/grammars/build.sh powershell` or `… c-sharp`, after `npm ci` at the repository root has installed the `tree-sitter-cli` the root `package.json` pins (0.27.1); it finds the CLI by Node's own resolution, so a git worktree, which has no `node_modules` of its own, builds too. It also needs git, Node and a C compiler. The CLI fetches its own wasm toolchain (wasi-sdk 34 and binaryen 132) into `~/.cache/tree-sitter` on the first build, so no Emscripten is needed ([the container notes](../../../../../.devcontainer/README.md#the-engines-own-grammars)). No npm script, test suite or CI workflow runs it: every run of the engine and every test uses the committed wasm.
- In order, it sources the folder's `upstream.env` ([PowerShell's](powershell/upstream.env.mdmd.md), [C#'s](c-sharp/upstream.env.mdmd.md)); fetches exactly that commit into a temporary folder with `core.autocrlf` off, so that a host set up for Windows line endings cannot change the grammar's text or the corpus's expected trees; applies the folder's `grammar.patch`; copies in the folder's corpus files, stopping if one would replace a corpus file of upstream's; runs `tree-sitter generate` and `tree-sitter test`, stopping on any failure; then builds the wasm into the folder, writes it as data (mode 644; the CLI writes it executable), and copies upstream's `LICENSE` beside it. Those two files are all it writes; the temporary folder is removed on exit.
- The same CLI and the same patch give the same bytes: two builds on 2026-10-16 were byte-identical, and on 2026-12-04 this script rebuilt PowerShell's committed wasm byte for byte (SHA-256 `eea0c65e…`). A rebuild that changes a wasm therefore means the CLI, the pin or the patch changed, and the wasm is committed with that change.
- Began as `grammars/powershell/build.sh` with the grammar folder on 2026-10-16 (`dc60acba`). The bundled grammar could not read a command's comma list, an unquoted path that begins with a variable, or `using` statements, and its error recovery could swallow every statement after one; shown the choice between landing the tree-sitter adapter with those holes recorded and building a grammar first, the owner asked for the durable shape, "What is the right final shape? Build that, and then commit it." ([Turn 4 of the October 16 session](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-16/2026-10-16.1.record.md#turn-4); [the decision](../../../../layer-3/architectural-decisions.mdmd.md#powershell-read-by-a-grammar-of-our-own-measured-against-powershells-own-parser-recorded-2026-10-16)). The first plan needed Emscripten; `tree-sitter-cli` 0.27.1 compiles with its own toolchain, so pinning the CLI pins the toolchain.
- Made one script for every grammar on 2026-12-04, when C#'s grammar became the engine's own too ([the census](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/unread-files/README.md)): two copies of one build would have been two implementations of one problem. What PowerShell's patch teaches its grammar moved from the old script's comment to [its `upstream.env`](powershell/upstream.env.mdmd.md).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
