# Boards

## Metadata

- Layer: 3
- Audience: Contributors

_Current as of 2026-12-07. Defines the board markdown file grammar, lint rules, and how `boardGraph.ts` and `estateGraph.ts` join a board to scanned graphs. For the World Map UI, sky theme, and multi-repository onboarding, see [World Map](world-map.mdmd.md)._

## Authored

### Purpose

Describe the board text: what a person declares about an estate in one small markdown file in the Live Doc family, and how it joins scanned Live Docs to give the World Map its pieces, doors, and wires. Landed on 2026-09-28 from the probe record's [board-text.md](../../AI-Agent-Workspace/AgentSessionHistory/2026/09/2026-09-28/Probes/board-text.md); traded-file and position-ownership tradeoffs live in [board-file.md](../../AI-Agent-Workspace/AgentSessionHistory/2026/09/2026-09-28/Probes/board-file.md).

### The model

- **A board is a markdown file** with a title, a Metadata block (`Layer: 3`), an Authored block, and strict sections that `board.ts` renders and parses with round-trip fidelity. Because people edit the strict sections directly, they carry no `LIVE-DOC` markers and lint validates their structure instead of refusing hand edits.
- **Two nouns.** A piece (`Thing`) is a system with a folder of docs, a database, a region holding other pieces, or an imagined system not yet built. A connection is a wire declared between two pieces. Three optional fields carry the structural distinctions: `Holds` (region containment), `Serves` (promised doors whether or not a scan finds them), and `From` (source folder, absent on imagined pieces).
- **Every name is an identity.** Pieces are named once in backticks, and every other line refers to them by name, so moving a folder edits one `From` line.
- **A kind is any word**, mapped through the Legend to a solid shape for leaf pieces (`cube`, `tile`, `drum`, `figure`, `sheet`, or `cloud`) or a tint for regions (`blue`, `orange`, `green`, `grey`, `violet`, or `rose`). Built-in defaults cover manifest kinds (`web`, `service`, `program` → `cube`; `library` → `tile`) plus `database`, `person`, `cloud`, and `on-prem`; Legend lines override or add mappings, and the World Map's key displays the active legend.
- **Layout is positions only**, two decimal numbers per piece in board units, written by hand or exported via "Save board". Regions need no coordinates; they wrap what they hold.
- **Imagined pieces and promised doors.** A piece without `From` draws hollow with dashed edges and its kind underneath, filling in once a `From` folder arrives. A declared door that nothing calls draws dashed with an outward stub, mirroring a ghost. Join diagnostics are counted beside the board title and listed in the board's info panel, matching `live-docs:board`.

### The grammar

| Section | Line | Meaning |
| --- | --- | --- |
| Metadata | `- Layer: 3` | One layer above a file's Live Doc. |
| Authored | `### Purpose`, `### Notes`, prose | What the board is for and what a reader must know. |
| Things | `` #### `name` `` then `- Kind:`, `- From:`, `- Serves:`, `- Holds:` in order | Name of letters, digits, `_`, `-`; kind of the same characters; path in backticks; doors as `` `name` (kind) ``; held names in backticks. Every field is optional. |
| Connections | `` - `a` to `b` `` or `` - `a` to `b.door` ``, optionally `` over `technology` `` | Declared wire (`basis: "declared"`). The first dot splits piece name from door name. |
| Legend | `` - `kind` as word `` | Built-in shape or tint name. Omitted when empty. |
| Layout | `` - `name` at x, y `` | Two board-unit coordinates. Omitted when empty. |

Empty `Things` or `Connections` sections read `_No things declared_` or `_No connections declared_`.

### What lint checks

`lintBoard` checks syntactic and structural invariants: unique names; every name referenced by `Holds`, `Connections`, or `Layout` is declared; a piece is held by at most one region with no cycles; door kinds are valid opening kinds; legend words are built-in shapes or tints; layout names each piece at most once; no self-connections. Graph-dependent checks run during the join and report issues without refusing the board: a `From` with no docs, a `From` outside the workspace, or a declared connection targeting a door the target neither serves nor declares.

### Where a board meets the graph

A workspace's board comes from `board` in `.live-docs.config.json` unless overridden on the CLI (`live-docs:visualize -- --board <file>` or `live-docs:board <file>`).

`boardGraph.ts` joins a parsed board to the graph derived from the workspace's docs:

- **Files.** A doc belongs to the piece whose `From` folder contains it, deepest folder winning. `From` paths resolve relative to the board's directory.
- **Doors (`symbolDoors`).** A piece serves every opening exposed by its files — both standalone opening symbols (`route`, `address`, `service-contract`, `procedure`, `table`, `view`, `sql-function`) and real code symbols carrying Third Way `- Opening:` annotations (`symbolDoors` in `board.ts`, landed 2026-12-06; see [Openings](openings.mdmd.md)) — followed by any extra doors promised in `Serves`, without duplicates.
- **Wires.** File-to-file edges crossing between pieces group by target door and observation basis, with edge counts and backing file pairs preserved for `way-down.ts` entry. Declared connections become wires with `basis: "declared"` and their `over` label.
- **Standing on and ghosts.** External packages named by manifests with no matching piece appear under what a piece stands on. Calls with an opening basis whose target nothing on the board serves become ghosts (one per name and basis, carrying calling files).
- **Kinds.** A board's explicit `Kind` always wins; manifest kinds only fill in when `Kind` is omitted.

### Several scans, one graph

`readEstateGraph` (`graphFiles.ts`) reads the scans named by a board (the workspace root if scanned, plus each piece's `From` folder when scanned alone), and `estateGraph.ts` merges them into one workspace-keyed graph. Cross-scan calls left unlinked inside a single scan match across pieces by opening rules: route calls against route doors, exact address matches, SQL schema/name declarations, and project references by name. Browser-script calls stay inside their own scan; server-side clients also match routes hosted by other scans. Nested scans are refused with a warning (the outer scan stands for them). A single root scan behaves identically to before.

### Measured against

- **Estate sample (`tests/integration/programs/csharp/estate/board.md`):** nine pieces (two regions) and one declared IPsec tunnel. `tests/integration/live-docs/board.test.ts` verifies that all hand-verified remote edges resolve to observed wires between the right pieces across routes, addresses, stored procedures, and tables, alongside shared-library code edges and the declared tunnel.
- **This repository (`.mdmd/layer-3/board.mdmd.md`):** checked on every integration run by `board.test.ts` and printable via `npm run live-docs:board`.

### Not covered

- Snapshots and `From` paths outside the workspace (reported; per-piece config is open under World Map T11).
- Implied region-to-region wires when collapsing regions (World Map T5; survey in `2026-09-28/Research/groups-and-nested-boards.md`).
- In-page editing of Legend, Things, or Connections beyond downloading an updated Layout (`save board`); self-saving traded files and merge diffs (World Map T6/T7).
- A board embedded as a piece on another board (World Map T9).
- Whether `person` / `figure` stays in the grammar long-term given the 2026-10-10 rule that pieces represent real or future code directories.

## System References

### Components

- [packages/engine/src/live-docs/board.ts](../layer-4/packages/engine/src/live-docs/board.ts.mdmd.md)
- [packages/engine/src/live-docs/boardGraph.ts](../layer-4/packages/engine/src/live-docs/boardGraph.ts.mdmd.md)
- [packages/engine/src/live-docs/estateGraph.ts](../layer-4/packages/engine/src/live-docs/estateGraph.ts.mdmd.md)
- [packages/engine/src/live-docs/graphFiles.ts](../layer-4/packages/engine/src/live-docs/graphFiles.ts.mdmd.md)
- [scripts/live-docs/board.ts](../layer-4/scripts/live-docs/board.ts.mdmd.md)

### Related

- [Openings](openings.mdmd.md) — opening kinds and Third Way `symbolDoors`
- [World Map](world-map.mdmd.md) — UI view, scale-consistent entry, and open multi-repository work
- [This repository's board](board.mdmd.md)
- [Architectural Decisions](architectural-decisions.mdmd.md)
- [The vision](../layer-1/vision.mdmd.md)

## Evidence

- [packages/engine/src/live-docs/board.test.ts](../layer-4/packages/engine/src/live-docs/board.test.ts.mdmd.md)
- [packages/engine/src/live-docs/boardGraph.test.ts](../layer-4/packages/engine/src/live-docs/boardGraph.test.ts.mdmd.md)
- [tests/integration/live-docs/board.test.ts](../layer-4/tests/integration/live-docs/board.test.ts.mdmd.md)
- [packages/engine/src/live-docs/estateGraph.test.ts](../layer-4/packages/engine/src/live-docs/estateGraph.test.ts.mdmd.md)
- [tests/integration/live-docs/estate.test.ts](../layer-4/tests/integration/live-docs/estate.test.ts.mdmd.md)
