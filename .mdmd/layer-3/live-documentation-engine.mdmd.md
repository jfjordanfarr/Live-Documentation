# The Live Documentation Engine

_Current as of 2026-12-07._

## Purpose

`packages/engine` is the host-neutral analysis engine shared by the CLI, the generator, the browser scanning page, and the Explorer: configuration, language adapters, source analysis, Live Doc grammar, document composition, graph derivation, pathfinding, Leiden community detection, openings, and World Map boards. The adapters have [their own specification](polyglot-adapters.mdmd.md), and the `FileHost` browser/Node boundary is documented in [One Engine, Two Hosts](engine-and-hosts.mdmd.md).

## Core Modules (`packages/engine/src/live-docs/`)

- [document.ts](../layer-4/packages/engine/src/live-docs/document.ts.mdmd.md) — The Live Doc grammar (`renderLiveDoc` and `parseLiveDoc`), round-trip verified over every committed doc. Carries `Entry` lines, `Unread Lines` (partial or whole-file), `Left Unlinked` reasons, symbol-attached `- Opening:` / `- Contract:` bindings (Third Way, 2026-12-06), `##### Name — Links` documentation references (`documentationReferenceLine` / `readDocumentationReference`), percent-encoded relative links, JSON-string escaping for arbitrary names/paths, and LF/CRLF tolerance.
- [compose.ts](../layer-4/packages/engine/src/live-docs/compose.ts.mdmd.md) — Transforms file analysis into a `LiveDocModel`: unique headings and anchors, relative links from dependencies/types/doc-references to exact declaration anchors, entry reasons, and Third Way `openings` / `contracts` attached to symbols.
- [graph.ts](../layer-4/packages/engine/src/live-docs/graph.ts.mdmd.md) — Pure, filesystem-free derived graph index (`deriveLiveDocGraph`): resolves every doc link into `edges`, `outbound`, `inbound`, `openings`/`contracts` on symbols, and the separate author-word relation `documentation` / `documentedBy` (held apart from `edges` so reachability, paths, and dead-code reporting never follow doc comments).
- [graphFilesCore.ts](../layer-4/packages/engine/src/live-docs/graphFilesCore.ts.mdmd.md) and [graphFiles.ts](../layer-4/packages/engine/src/live-docs/graphFiles.ts.mdmd.md) — Host-neutral (`OutputSink`) and Node disk facades for reading docs into a graph and writing `<root>/index.json`.
- [discoveryCore.ts](../layer-4/packages/engine/src/live-docs/discoveryCore.ts.mdmd.md) and [discovery.ts](../layer-4/packages/engine/src/live-docs/discovery.ts.mdmd.md) — Host-neutral (`FileHost` + `leaveOut.ts`) and Node Git-aware workspace discovery and index building (file, symbol, and entry indexes).
- [leftOutPaths.ts](../layer-4/packages/engine/src/live-docs/leftOutPaths.ts.mdmd.md) and [leftUnlinked.ts](../layer-4/packages/engine/src/live-docs/leftUnlinked.ts.mdmd.md) — Fail-safe scrubbing so unresolved references matching left-out patterns become anonymous `a file left out (left out)` lines (never leaking excluded filenames), plus structured `Left Unlinked` recording.
- [pathfind.ts](../layer-4/packages/engine/src/live-docs/pathfind.ts.mdmd.md) — Shared BFS engine behind both the CLI (`live-docs:inspect`) and Explorer Search/Path: shortest file and symbol paths, directory endpoints, reachability from a file or from declared entry points, and disconnected groups (`fileGroups`).
- [communities.ts](../layer-4/packages/engine/src/live-docs/communities.ts.mdmd.md) — Deterministic multi-level Leiden modularity community partitioning over weighted reference topology (zero directory bias, `Q >= 0.15`, recursive sub-communities with zero 1-cell embryos, internal-centrality hub naming), shared by the 3D Flow Scan-root view and `live-docs:inspect --communities`.
- [openings.ts](../layer-4/packages/engine/src/live-docs/openings.ts.mdmd.md) — External doors, route grammar and matching, home-and-away precedence, database-object binding, and `openings` / `contracts` vocabulary (see [Openings](openings.mdmd.md)).
- [board.ts](../layer-4/packages/engine/src/live-docs/board.ts.mdmd.md), [boardGraph.ts](../layer-4/packages/engine/src/live-docs/boardGraph.ts.mdmd.md), and [estateGraph.ts](../layer-4/packages/engine/src/live-docs/estateGraph.ts.mdmd.md) — World Map board markdown grammar (`symbolDoors()` unifying standalone and symbol-attached openings), board linting, and multi-scan estate joining (see [Boards](boards.mdmd.md)).
- [core.ts](../layer-4/packages/engine/src/live-docs/core.ts.mdmd.md) and [sourceAnalysis.ts](../layer-4/packages/engine/src/live-docs/sourceAnalysis.ts.mdmd.md) — Analysis entry point coordinating TypeScript compiler extraction, dependency resolution, heuristics, and polyglot adapters.
- `packages/generator/src/storedFormSink.ts` — Streaming sink writing compact binary `.fpk` scans directly from the generator pipeline (see [Stored Form](stored-form.mdmd.md)).

## Who Reads the Facts

Today, Markdown Live Docs are parsed solely through `parseLiveDoc` (never ad-hoc regexes) into `LiveDocGraph` (`index.json`), while the scanning page and `--stored-form` / `--stored-form-only` paths write and read `.fpk` directly into the identical graph model (`graphViewOf` / `graphOf`). Every consumer — `live-docs:lint`, `inspect`, `board`, `oracle:compare`, and the Explorer — operates on that canonical graph.
