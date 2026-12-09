# Live Documentation

_Current as of 2026-12-09. This document states the product's identity, model, and north star. Active work and open design forks live in [direction.md](../../AI-Agent-Workspace/Memory/direction.md); the chronological story of how it was built lives in [narrative.md](../../AI-Agent-Workspace/Memory/narrative.md); detailed component designs live in `.mdmd/layer-3/`._

**Live Documentation turns a folder of source files into a map you can look at.**

It exists so that a person can see how a system's pieces connect without holding the whole system in their head or drawing diagrams by hand: someone learning a codebase, an author checking a change's blast radius, a senior engineer tracing an estate of systems, a non-software stakeholder who wants to see what the software does, or an AI agent querying the same facts from the command line.

Every scan writes one compact binary stored form (`<root>/scan.fpk`, derived and gitignored) recording what each file exposes and what it is wired to, with file descriptions read directly from top-level source comments and canonical Live Doc Markdown exported on demand (`live-docs:export-markdown`). Everything the Explorer shows and every answer the CLI prints derives afresh from those canonical facts and nothing else, leaving zero committed churn in a repository.

It is local-first and portable: it runs on your machine without calling a model or touching the network, reads your code as text without building or executing it, and produces a useful map on a cold, unannotated codebase.

A system is a folder. A distributed system is a canvas of folders. The model is the same at every scale.

## Who looks at it

- **A non-software reader or stakeholder** receiving a map to see what a system does and how its parts connect, without reading source code.
- **A developer** learning an unfamiliar codebase or returning to their own after time away.
- **The author of a change**, asking what else it touches before editing.
- **A senior engineer** reasoning about how several systems, services, and databases connect across an estate.
- **An AI agent or CI/CD pipeline**, consuming the same graph facts headlessly through non-interactive CLI commands and structured JSON.

People primarily use the browser Explorer; agents and pipelines primarily use the CLI. Both surfaces read the same engine and aim for full functional parity (tracked in [parity.mdmd.md](../layer-2/parity.mdmd.md)).

## One model at every scale

| Scale  | Node                      | Exposes                                                 | Consumes                                                          |
| ------ | ------------------------- | ------------------------------------------------------- | ----------------------------------------------------------------- |
| Symbol | a function, class, route  | —                                                       | the symbols it references                                         |
| File   | a source file             | public symbols and symbol-attached openings             | imports, references, type usage, and external calls               |
| Folder | a directory               | the sum of its files                                    | the sum of its files                                              |
| System | a repository or app       | endpoints: routes, service contracts, stored procedures | remote endpoints: HTTP calls, service proxies, connection strings |
| Zone   | cloud, on-prem, a network | —                                                       | —                                                                 |

What holds at every scale is the model: a thing offers and consumes, and the map shows what connects to what. Two visual instincts sit under every scale: focusing on something fades what is unrelated to it, and wherever role colour is drawn (2D pins and wires, World Map doors and roads, and 3D hover/path highlights), one palette-chosen colour marks what offers and another marks what uses (blue and green in the default palette; no code assumes a fixed hue).

## Scale is a design law, not a zoom slider

Each scale is its own designed experience, complete on its own terms:

- **World Map** is the outside of an estate: systems as closed pieces on an isometric orthographic board (cubes for services, tiles for libraries, drums for databases, hollow dashed forms for imagined systems), with doors where they offer or use openings, wires between doors, tinted districts, and dependency beards beneath each piece. It supports both **Structure** and **Flow** arrangements, and entering a piece carries the reader down into the Local Map at matching scope.
- **Local Map** is the inside of one system — its folders, files, and public symbols — offered in two perspectives with shared selection, pins, paths, and history:
  - **2D Local Map:** file cards with symbol rows inside directory membranes. Providers sit left and consumers right by default, with a **Mirror** toggle (and automatic transient mirroring on consumer-origin paths) that swaps sides while keeping role colours. Both **Structure** (default: calm folder grid with a cue counting undrawn connections) and **Flow** (provider-to-consumer columns with bundled wires and Network Simplex placement) are available, including on pinned files. A shared 2D exploration can open on a single framed card and ease out to its neighbourhood.
  - **3D Local Map:** files as kind-coloured spheres (and hollow rings for unsupported files) with neutral resting wires in a conservative physics field. Both **Structure** (default: directory hand and frosted-marble veiled membranes) and **Flow** (Leiden community clusters and connectivity springs) open at **0 hops** by default so large repositories stay legible and expand on demand.
- **Knowledge Center** is the inventory, entry points, reachability walk (what entries reach, what only tests reach, what nothing reaches, and what is unsupported or unread), disconnected groups, unreferenced symbols, related documentation, and exports.

You move deliberately between scales and perspectives (`2D` / `3D`, `World Map` / `Local Map` / `Knowledge Center`); scrolling stays within the active representation and never surprises the reader with an unrequested perspective switch.

## Where edges come from

Within a folder, edges are observed from source: imports, references, type usage, markup-to-code-behind, configuration keys, and SQL references. Between systems there are three tiers, kept visually and structurally distinct:

1. **Observed from contracts.** A client calls `GET /payments/{id}` and a server declares that route; a proxy and a server implement the same service contract; a Minimal API or SignalR hub binds a route to a handler symbol.
2. **Observed from configuration.** Base URLs, endpoint addresses, and connection strings in `web.config`, `appsettings.json`, and similar files matched to the systems that answer to them.
3. **Declared.** A person writes an edge in a board file: a linked-server query, an external database, or a tunnel across network zones.

Every edge carries its evidence (where in source it was found) and its tier. Suggestions never become facts without acceptance.

## Delivery: one engine, two hosts

The same pure analysis engine (`FileHost`) runs in both Node.js and the browser with zero Node shims:

- **Single-file scanning page (`live-documentation-scanner.html`):** one self-contained HTML file that opens directly from disk (`file://`) with no server, lets a person pick or drop a folder, review and edit a one-list leave-out filter before reading file contents, scan locally in-browser into `.fpk`, explore the map immediately, and save either a filled portable copy or a fresh blank copy of itself.
- **CLI and static site bundle (`dist/explorer/`):** non-interactive commands for agents, developers, and CI/CD pipelines (`generate`, `export-markdown`, `leave-out`, `inspect`, `lint`, `history`, `board`, `visualize`, `link`, `scanner`). Multi-file Explorer bundles are static files served over HTTP (no backend server; browsers block local `fetch()` over `file://`).

## Snapshots

Static Explorer bundles and portable `.fpk` scan files already capture a point-in-time snapshot that opens cleanly with no live access to the source folders. First-class multi-repo snapshot composition — stamping each World Map piece with its repository, commit, and scan timestamp, and combining live local folders with detached remote snapshots on one board — is part of the target design and remains open work (tracked in [World Map](../layer-3/world-map.mdmd.md) and [Boards](../layer-3/boards.mdmd.md)).

## Correctness

The map's edges are checked against independent oracles that share no mechanism with the analyzer: compiler and language-parser resolution (TypeScript, Roslyn/MSBuild for C#, ScriptDom for T-SQL, `node:sqlite` for SQLite, ANTLR for PL/SQL, PowerShell's parser, SCIP indexers for Python/Java/Go/Rust/C/C++), hand-verified fixtures for reflection and markup-to-code-behind, and a nine-language Rosetta parity suite. Known disagreements are held in explicit ledgers that fail CI when an unlisted miss appears or a listed miss closes silently. Files no reader handles (`unsupported`) and unreadable lines (`Unread Lines`) are reported honestly rather than guessed at or marked dead.

## What it is not

- **Not an LLM tool.** It calls no model and makes no network requests. Agents read its output like anyone else.
- **Not a backend server.** Multi-file bundles are pure static sites served over HTTP, and the single-file scanner runs directly from `file://`.
- **Not editor-bound.** An editor panel, if one ever returns, would host the same static Explorer with a watcher; nothing works only inside an IDE.
- **Not a behavioural specification.** The map records interface, structure, and wiring, not runtime behaviour.

## Where this stands

_Summary as of 2026-12-09. See [narrative.md](../../AI-Agent-Workspace/Memory/narrative.md) for the chronological record and `.mdmd/layer-3/` for authoritative component specifications._

- **Engine and language readers:** One host-neutral engine (`FileHost`, zero stand-ins) with adapters across TypeScript/JavaScript, C#/ASP.NET/Web Forms/Razor/Minimal APIs/.NET config/solutions/projects/designers, SQL/T-SQL/SQLite/PL/SQL, PowerShell, Python, Java, Go, Rust, C/C++, Ruby, HTML/CSS/JSON, Markdown (`.md`/`.markdown` headings, descriptions, and CommonMark links as first-class files), and manifests. Symbol-attached openings and contracts (Third Way) model routes, WCF services, SignalR hubs, and Minimal APIs directly on the symbols that host them. See [Polyglot Adapters](../layer-3/polyglot-adapters.mdmd.md) and [Openings](../layer-3/openings.mdmd.md).
- **Stored form and scanning page:** Compact binary `.fpk` format (`packages/stored-form`, layout version 2) is the sole live base substrate (`<root>/scan.fpk`, derived and gitignored), carrying direct canonical target paths, file byte sizes, and top-level source file descriptions, with canonical Markdown exported on demand (`live-docs:export-markdown`). Shipped single-file scanning page (`live-documentation-scanner.html`) with pre-scan one-list leave-out (`leaveOut.ts`, `.gitignore`/`.tfignore` translation) and worker progress. See [Stored Form](../layer-3/stored-form.mdmd.md) and [Engine and Hosts](../layer-3/engine-and-hosts.mdmd.md).
- **Explorer (World Map, 2D & 3D Local Map, Knowledge Center):** Seven selectable palettes under one semantic token table (`visual-foundations.mdmd.md`); unified `Structure`/`Flow` across World Map, 2D, and 3D; 2D Network Simplex layout with performance-budget folding (`HUB_LIMIT = 48`), hip pins, doorway beams, tap descriptions, wire answers, and transient route mirroring; 3D direct Three.js renderer with conservative physics, Barnes-Hut gravity, frosted-marble veiled membranes (`DRAWN_FILES = 4096`), Leiden Flow communities, hollow unsupported spheres, and automatic 2D WebGL fallback; unified `Show Docs` and all five Display filters defaulting on; streamlined Tuning panel; 2D and 3D change-over-time playback (`live-docs-history/3`). See [Explorer Shell](../layer-3/explorer-shell.mdmd.md), [2D Local Map](../layer-3/explorer-2d-local-map.mdmd.md), [3D Local Map](../layer-3/explorer-3d-local-map.mdmd.md), [World Map](../layer-3/world-map.mdmd.md), and [Change over Time](../layer-3/change-over-time.mdmd.md).
- **CLI and verification:** Complete non-interactive CLI suite (`generate`, `export-markdown`, `leave-out`, `inspect` including `--reachable`, `--groups`, `--communities`, `--at`, `--between`, `lint`, `history`, `board`, `visualize`, `link`, `scanner`), verified by unit, integration, oracle, Playwright E2E, design-audit, real-repository proof, and Windows CI pipelines. See [CLI Reference](guides/cli-reference.mdmd.md) and [Internal Tooling](../layer-2/internal-tooling.mdmd.md).

## The order of work

The foundational milestones from September–December 2026 — polyglot adapters with independent oracles, the unified 2D/3D Local Map, entry-point reachability, change-over-time playback, the World Map, the host-neutral `FileHost` engine, pre-scan leave-out, the single-file browser scanner, and cutting over to `<root>/scan.fpk` as the sole live substrate with on-demand Markdown export — are shipped on `main`.

Active priorities and open design forks are maintained in a single live queue in [direction.md](../../AI-Agent-Workspace/Memory/direction.md#next), led by:

1. **3D Local Map legibility and visual perception** (size encoding, lighting/shading and Paper contrast, emergent Flow topology).
2. **Multi-repository World Map onboarding** (one-command or browser multi-folder board assembly, detached snapshot stamping, intellisense-assisted cross-piece wiring).
3. **Breadth on real public repositories and Windows proof** (reader blind spots, Windows CI completion, standalone CLI packaging).
