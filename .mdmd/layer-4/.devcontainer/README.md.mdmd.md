# `.devcontainer/README.md`

## Metadata
- Layer: 4
- Archetype: document
- Code Path: `.devcontainer/README.md`
- File Bytes: 11883
- Generated At: 2026-12-08T22:05:34.697Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
This devcontainer provides a fully-configured Linux environment for developing and testing Live Documentation, including the SCIP indexers the oracle uses to write a sample program's expected edges.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Live Documentation Development Container` {#symbol-live-documentation-development-container}
- Type: heading
- Source: [source](../../../.devcontainer/README.md#L1)

##### `Live Documentation Development Container` — Summary
This devcontainer provides a fully-configured Linux environment for developing and testing Live Documentation, including the SCIP indexers the oracle uses to write a sample program's expected edges.

#### `Compatibility` {#symbol-compatibility}
- Type: heading
- Source: [source](../../../.devcontainer/README.md#L5)

##### `Compatibility` — Summary
**This is the same configuration file for both environments:**

#### `Quick Start` {#symbol-quick-start}
- Type: heading
- Source: [source](../../../.devcontainer/README.md#L14)

#### `VS Code Dev Containers (Local Docker) (heading)` {#symbol-vs-code-dev-containers-local-docker}
- Type: heading
- Source: [source](../../../.devcontainer/README.md#L16)

#### `GitHub Codespaces (Cloud) (heading)` {#symbol-github-codespaces-cloud}
- Type: heading
- Source: [source](../../../.devcontainer/README.md#L24)

#### `What's Included` {#symbol-whats-included}
- Type: heading
- Source: [source](../../../.devcontainer/README.md#L30)

#### `Base Environment` {#symbol-base-environment}
- Type: heading
- Source: [source](../../../.devcontainer/README.md#L32)

#### `Language Toolchains` {#symbol-language-toolchains}
- Type: heading
- Source: [source](../../../.devcontainer/README.md#L40)

#### `SCIP Indexers (installed via post-create.sh) (heading)` {#symbol-scip-indexers-installed-via-post-createsh}
- Type: heading
- Source: [source](../../../.devcontainer/README.md#L51)

#### `Verifying the Environment` {#symbol-verifying-the-environment}
- Type: heading
- Source: [source](../../../.devcontainer/README.md#L63)

##### `Verifying the Environment` — Summary
After container creation, verify everything works:

#### `The SCIP Indexers` {#symbol-the-scip-indexers}
- Type: heading
- Source: [source](../../../.devcontainer/README.md#L79)

##### `The SCIP Indexers` — Summary
The indexers above are the compiler-backed oracle for measuring the analyzers: they resolve symbols with each language's own compiler, so their output can be compared with what Live Documentation generates without either side grading itself. `npm run oracle:index -- <fixture>` picks the indexer from the fixture's project file (`.sln` or `.csproj`, `go.mod`, `Cargo.toml`, `pom.xml`, `tsconfig.json`) or, for Python, from the presence of `.py` files. `scip-dotnet` is built for an older runtime than the container's .NET 10, so the script runs it with `DOTNET_ROLL_FORWARD=Major`; do the same when running it by hand.

#### `The Engine's Own Grammars` {#symbol-the-engines-own-grammars}
- Type: heading
- Source: [source](../../../.devcontainer/README.md#L83)

##### `The Engine's Own Grammars` — Summary
`packages/engine/grammars/build.sh <name>` rebuilds a committed grammar, `powershell` (`tree-sitter-powershell.wasm`, since 2026-10-16) or `c-sharp` (`tree-sitter-c-sharp.wasm`, since 2026-12-04), from the pinned upstream grammar and this project's patch, after running both their corpus tests. It needs what the container already has: `git`, Node, the base image's C compiler (for the native parser the tests build), and the `tree-sitter-cli` that `npm install` puts in `node_modules`. The CLI compiles the wasm with wasi-sdk 34 and binaryen 132, which it downloads into `~/.cache/tree-sitter` on the first build; it needs no Emscripten, so `post-create.sh` installs nothing for it.

#### `The Host's Graphics Card (Windows, WSL2) (heading)` {#symbol-the-hosts-graphics-card-windows-wsl2}
- Type: heading
- Source: [source](../../../.devcontainer/README.md#L87)

##### `The Host's Graphics Card (Windows, WSL2) (heading)` — Summary
A headless Chromium draws WebGL in software unless it is given a graphics card, and the Explorer's 3D pictures are WebGL. In software this repository's own 3D picture draws at about four frames a second and keeps most of the machine's threads busy; on a card it draws at about fifty. The browser tests wait for such pictures to come to rest, so the card is most of the difference between a short run and a long one.

#### `What a Rebuild Keeps` {#symbol-what-a-rebuild-keeps}
- Type: heading
- Source: [source](../../../.devcontainer/README.md#L113)

##### `What a Rebuild Keeps` — Summary
Rebuilding the container discards everything in it but the workspace. Two named Docker volumes keep the coding agents' own folders across rebuilds, in both configurations:

#### `Dependencies on the Container's Own Disk` {#symbol-dependencies-on-the-containers-own-disk}
- Type: heading
- Source: [source](../../../.devcontainer/README.md#L128)

##### `Dependencies on the Container's Own Disk` — Summary
`node_modules` is a third volume, named for the container, mounted over the workspace's folder of that name and filled by `post-create.sh`. It is there for speed. Where the workspace is a folder on a Windows drive, each file a tool opens in it is a round trip to Windows: 4 to 6 ms each, against 0.01 ms on the container's own disk (measured on this repository, 2026-11-17). A tool's start is thousands of such files in `node_modules`:

#### `Troubleshooting` {#symbol-troubleshooting}
- Type: heading
- Source: [source](../../../.devcontainer/README.md#L145)

#### `scip-java fails on first run` {#symbol-scip-java-fails-on-first-run}
- Type: heading
- Source: [source](../../../.devcontainer/README.md#L147)

##### `scip-java fails on first run` — Summary
scip-java uses Coursier to download dependencies. If it fails, try:

#### `Slow container startup` {#symbol-slow-container-startup}
- Type: heading
- Source: [source](../../../.devcontainer/README.md#L156)

##### `Slow container startup` — Summary
The first build downloads ~2GB of language toolchains. Subsequent rebuilds use cached layers.

#### `GitHub Codespaces Notes` {#symbol-github-codespaces-notes}
- Type: heading
- Source: [source](../../../.devcontainer/README.md#L160)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`devcontainer`](./wsl2-graphics-card/devcontainer.json.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->
