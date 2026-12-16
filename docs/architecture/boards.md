# Boards

_Current as of 2026-12-16. Audience: contributors. Defines the board markdown file grammar, lint rules, and how `boardGraph.ts` and `estateGraph.ts` join a board to scanned graphs. For the World Map UI, sky theme, and multi-repository onboarding, see [World Map](world-map.md)._

## Purpose

Describe the board text: what a person declares about an estate in one small markdown file in the Live Doc family, and how it joins scanned Live Docs to give the World Map its pieces, doors, and wires. Landed on 2026-09-28 from the probe record's [board-text.md](../../AI-Agent-Workspace/AgentSessionHistory/2026/09/2026-09-28/Probes/board-text.md); traded-file and position-ownership tradeoffs live in [board-file.md](../../AI-Agent-Workspace/AgentSessionHistory/2026/09/2026-09-28/Probes/board-file.md).

## The model

- **A board is a markdown file** with a title, a Metadata block (`Layer: 3`), an Authored block, and strict sections that `board.ts` renders and parses with round-trip fidelity. Because people edit the strict sections directly, they carry no `LIVE-DOC` markers and lint validates their structure instead of refusing hand edits.
- A `Thing` is a piece or a region holding other pieces (`Holds`). `Serves` lists declared doors. `From` gives the folder to explore. A piece that has no folder in this scan might be an external service, a device or a proposal.
- **Every name is an identity.** Pieces are named once in backticks, and every other line refers to them by name, so moving a folder edits one `From` line.
- **A kind is any word**, mapped through the Legend to a solid shape for leaf pieces (`cube`, `tile`, `drum`, `figure`, `sheet`, or `cloud`) or a tint for regions (`blue`, `orange`, `green`, `grey`, `violet`, or `rose`). Built-in defaults cover manifest kinds (`web`, `service`, `program` → `cube`; `library` → `tile`) plus `database`, `person`, `cloud`, and `on-prem`; Legend lines override or add mappings, and the World Map's key displays the active legend.
- **Layout is positions only**, two decimal numbers per piece in board units, written by hand or exported via "Save board". Regions need no coordinates; they wrap what they hold.
- **Evidence.** Pieces without `From` have dashed outlines. Declared connections are dashed. An unmatched declared door has a short outward stub. The board counts problems beside the book or title and lists them in its info panel. `live-documentation:board -- --json` returns the issues and full evidence, including each reference.

## The grammar

| Section | Line | Meaning |
| --- | --- | --- |
| Metadata | `- Layer: 3` | One layer above a file's Live Doc. |
| Authored | `### Purpose`, `### Notes`, prose | What the board is for and what a reader must know. |
| Things | `` #### `name` `` then `- Kind:`, `- From:`, `- Serves:`, `- Holds:`, `- Links:` in order | Name of letters, digits, `_`, `-`; kind of the same characters; path in backticks; doors as `` `name` (kind) ``; held names in backticks; external web links as `[label](https://...)` or bare `https://...` separated by `, ` (strict `http://`/`https://` without credentials or control characters). Every field is optional. |
| Connections | `` - `a` to `b` `` or `` - `a` to `b.door` ``, optionally `` over `technology` `` | Declared wire (`basis: "declared"`). The first dot splits piece name from door name. |
| Connections | `` - `a` depends on `b` ``, optionally `` over `technology` `` | Declared dependency between pieces, drawn on the ground. It cannot join regions or name a door. |
| Legend | `` - `kind` as word `` | Built-in shape or tint name. Omitted when empty. |
| Layout | `` - `name` at x, y `` | Two board-unit coordinates. Omitted when empty. |

Empty `Things` or `Connections` sections read `_No things declared_` or `_No connections declared_`.

## What lint checks

`lintBoard` checks syntactic and structural invariants: unique names; every name referenced by `Holds`, `Connections`, or `Layout` is declared; a piece is held by at most one region with no cycles; door kinds are valid opening kinds; external `- Links:` entries use safe labels and `http://`/`https://` URLs with no embedded credentials, whitespace, backslashes, or control/bidi characters (rejected silently from `BoardThing.links` in `boardGraph.ts` too, without echoing hostile payloads); legend words are built-in shapes or tints; layout names each piece at most once; no self-connections. Graph-dependent checks run during the join and report issues without refusing the board: a `From` with no docs, a `From` outside the workspace, or a declared connection targeting a door the target neither serves nor declares.

## Where a board meets the graph

A workspace's board comes from `board` in `.live-documentation.config.json` unless overridden on the CLI (`live-documentation:visualize -- --board <file>` or `live-documentation:board <file>`).

`boardGraph.ts` joins a parsed board to the graph derived from the workspace's docs:

- **Files.** The deepest matching `From` folder owns the file. Paths resolve relative to the board. ``- From: `.` `` means the directory containing the board, including the scan root when the board lives there.
- **Doors (`symbolDoors`).** A piece serves the openings exposed by its files outside tests and contained samples — both standalone opening symbols (`route`, `address`, `service-contract`, `procedure`, `table`, `view`, `sql-function`) and real code symbols carrying Third Way `- Opening:` annotations (`symbolDoors` in `board.ts`, landed 2026-12-06; see [Openings](openings.md)) — followed by any extra doors promised in `Serves`, without duplicates.
- **Tests and samples.** The board keeps evidence from test files and configured sample folders in a separate `incidental` field. A sample's doors, unresolved names and dependencies remain inspectable without attributing them to its host. A board piece whose folder is itself in a configured sample treats that sample as its own system. Test files still count as tests.
- **Wires.** Group crossing references by the pieces, target door and basis. Separate references with a test or sample at either end, even when they share endpoints with another wire. Each retains its files and any known symbol rows, parameter and type-only information.
- **Declarations.** The join keeps one wire per distinct combination of source, verb, destination, optional door and optional `over` label. Repeating a declaration adds nothing. HTTPS and SFTP between the same two pieces therefore give two wires in either order. Both have `basis: "declared"`. A declared dependency also has `dependency: true`.
- **Standing on and ghosts.** External references named by manifests with no matching piece appear under what a piece stands on. Calls with an opening basis whose target nothing on the board serves become ghosts (one per name and basis, carrying calling files). A connection marked `leftOut` still counts on its file. It provides no name for either list or for joining scans.
- **Kinds.** A board's explicit `Kind` always wins; manifest kinds only fill in when `Kind` is omitted.

## Several scans, one graph

`readEstateGraph` (`graphFiles.ts`) reads the scans named by a board (the workspace root if scanned, plus each piece's `From` folder when scanned alone), and `estateGraph.ts` merges them into one workspace-keyed graph. Cross-scan calls left unlinked inside a single scan match across pieces by opening rules: route calls against route doors, exact address matches, SQL schema/name declarations, and project references by name. Browser-script calls stay inside their own scan; server-side clients also match routes hosted by other scans. Nested scans are refused with a warning (the outer scan stands for them). A single root scan behaves identically to before.

## Measured against

- **Estate sample (`tests/integration/programs/csharp/estate/board.md`):** nine pieces (two regions) and one declared IPsec tunnel. `tests/integration/live-docs/board.test.ts` verifies that all hand-verified remote edges resolve to observed wires between the right pieces across routes, addresses, stored procedures, and tables, alongside shared-library code edges and the declared tunnel.
- **This repository.** [The board](../../board.md) treats the checkout as a single system. The author describes how the scanning page reaches a browser and what it needs locally. The eight grammars and Tree-sitter runtime illustrate dependencies. The initial download illustrates a connection. The tests check file ownership and that the payment sample's services stay inside the example.

## Not covered

- Snapshots and `From` paths outside the workspace (reported; per-piece config is open under World Map T11).
- Implied region-to-region wires when collapsing regions (World Map T5; survey in `2026-09-28/Research/groups-and-nested-boards.md`).
- In-page editing of Legend, Things, or Connections beyond downloading an updated Layout (`save board`); self-saving traded files and merge diffs (World Map T6/T7).
- A board embedded as a piece on another board (World Map T9).
- Whether `person` / `figure` stays in the grammar long-term given the 2026-10-10 rule that pieces represent real or future code directories.

## System References

### Components

- [packages/engine/src/live-docs/board.ts](../../packages/engine/src/live-docs/board.ts)
- [packages/engine/src/live-docs/boardGraph.ts](../../packages/engine/src/live-docs/boardGraph.ts)
- [packages/engine/src/live-docs/estateGraph.ts](../../packages/engine/src/live-docs/estateGraph.ts)
- [packages/engine/src/live-docs/graphFiles.ts](../../packages/engine/src/live-docs/graphFiles.ts)
- [scripts/live-documentation/board.ts](../../scripts/live-documentation/board.ts)

### Related

- [Openings](openings.md) — opening kinds and Third Way `symbolDoors`
- [World Map](world-map.md) — UI view, scale-consistent entry, and open multi-repository work
- [This repository's board](../../board.md)
- [Architectural Decisions](architectural-decisions.md)
- [The vision](../vision.md)

## Evidence

- [packages/engine/src/live-docs/board.test.ts](../../packages/engine/src/live-docs/board.test.ts)
- [packages/engine/src/live-docs/boardGraph.test.ts](../../packages/engine/src/live-docs/boardGraph.test.ts)
- [tests/integration/live-docs/board.test.ts](../../tests/integration/live-docs/board.test.ts)
- [packages/engine/src/live-docs/estateGraph.test.ts](../../packages/engine/src/live-docs/estateGraph.test.ts)
- [tests/integration/live-docs/estate.test.ts](../../tests/integration/live-docs/estate.test.ts)
