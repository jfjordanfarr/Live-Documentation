# `.devcontainer/post-create.sh`

## Metadata
- Layer: 4
- Archetype: unsupported
- Code Path: `.devcontainer/post-create.sh`
- File Bytes: 6056
- Generated At: 2026-12-07T05:04:50.391Z

## Authored
### Purpose
Sets up the development container once it is created: lets git work on the bind-mounted checkout, installs and builds the workspace, installs Chromium and its Linux dependencies for the Explorer's browser tests, and installs the SCIP indexers the oracle measures the adapters against.

### Notes
_No reader handles this kind of file yet, so the generated sections are empty for that reason, not because the file exposes or uses nothing. Revisit this note when a reader arrives._

- Run by the dev container as its `postCreateCommand` in `.devcontainer/devcontainer.json`, after the image and the language toolchains that file's features install; the README beside it lists what it installs and how to check it. It stops at the first failing step (`set -e`), except scip-dotnet's install, whose failure is taken to mean it is already there.
- The indexers serve `npm run oracle:index` alone, which picks the one a sample program's files call for (its project file, its compilation database or its `.py` files) to write the program's compiler-resolved edges. Nothing Live Documentation ships needs them, by the owner's rule when scip-clang was added: "use an install only if it's for this project and not at runtime for users of Live Documentation" ([Turn 8 of the October 15 session](../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-15/2026-10-15.1.record.md#turn-8)). scip-typescript is not installed here; it is a development dependency, run through `npx`. scip-java (0.11.2, bootstrapped by Coursier) and scip-clang (v0.4.0, checked against its SHA-256) are pinned; scip-go (`@latest`), scip-python and scip-dotnet take whatever version is current when the container is built.
- `safe.directory '*'` lets git trust every repository: a checkout bind-mounted from Windows belongs to another user than the container's, which git refuses since 2.35.2. The wildcard, rather than the workspace's own path, was settled on 2026-02-03 after the owner questioned its breadth and asked for research, when benchmark fixtures cloned vendor repositories inside the checkout, each needing an entry of its own ([Turns 10 to 14 of the second February 3 session](../../../AI-Agent-Workspace/AgentSessionHistory/2026/02/Summarized/2026-02-03.2.SUMMARIZED.md#turn-10)); those fixtures were retired on 2026-09-27, and the comment no longer names them.
- Began on 2026-02-03 with the dev container, to unblock scip-java and scip-python, which failed on Windows ([Turn 11 of the first February 3 session](../../../AI-Agent-Workspace/AgentSessionHistory/2026/02/Summarized/2026-02-03.1.SUMMARIZED.md#turn-11)). It also installed the libraries the VS Code test harness needed, from that evening until the harness was retired on 2026-09-27; scip-java became a pinned bootstrap on 2026-02-17, and scip-clang was added on 2026-10-16 to measure the C and C++ include rule. Gained a Live Doc on 2026-10-22 ([Turn 8 of the October 21 session](../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-21/2026-10-21.1.record.md#turn-8)).
- Since 2026-11-17 it installs Mesa's EGL where the host passed its graphics card in (the device `/dev/dxg` and Direct3D's libraries under `/usr/lib/wsl`), and says so either way; Playwright's own dependencies already bring Mesa's Direct3D 12 driver. The card reaches the container through `wsl2-graphics-card/devcontainer.json` and is used by `tests/e2e/browser-launch.ts` ([Turn 1 of the November 17 session](../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-17/2026-11-17.1.record.md#turn-1)).
- Since 2026-11-18 its first step installs npm 11, pinned to one release, over the npm 10 that Node 22 brought (since 2026-11-19, over the npm 11.20 that Node 26 brings). npm 10.9 cannot resolve the dependency tree once `vite` is past 8.3.1, which that month's security advisories required ([the round](../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#work-notes-the-dependency-round-landed)). Asked whether to raise it, the owner: "Any reason not to raise it? Raising it sounds fine" ([Turn 8 of the November 18 session](../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-8)). The lockfile is written by npm 11, and npm 10's `npm ci` still installs from it, which is what the GitHub workflows run. npm 11 warns that three packages' install scripts are not yet listed under `allowScripts` and runs them; npm 12 would not, so a move to it needs that list first.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
