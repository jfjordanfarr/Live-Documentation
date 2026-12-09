# `packages/explorer/src/client/styles.css`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/styles.css`
- Entry: declared
- File Bytes: 727
- Generated At: 2026-12-09T01:05:32.774Z

## Authored
### Purpose

CSS entry point for the Explorer client. Contains only `@import` statements that aggregate the domain-specific stylesheets from `styles/`, establishing the load order: theme variables first, then shell layout, shared view primitives, and finally per-view styles.

### Notes

- Created [2025-11-22](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2025/11/Summarized/2025-11-24.SUMMARIZED.md) as a monolithic stylesheet (`f1e2dec0`).
- Decomposed into `styles/` on [2025-12-04](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2025/12/Summarized/2025-12-04.SUMMARIZED.md) (Turn 19–20) after exceeding the 1000-line file-size threshold. The user identified it as "a big big big source of trouble" and the CSS was split into domain-specific files: theme, shell, view-shared, circuit, local, graph (`4504d36a`).

`history.css` joined the sheets on 2026-10-18 (the plan's C4).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Root stylesheet entry for the Explorer client, aggregating domain sheets in
cascade order: derived theme tokens first, then application shell, shared
view primitives, and per-view rules.

The build emits generated palette custom properties ahead of this entry so
every imported sheet reads semantic tokens rather than raw colour literals.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`graph`](./styles/graph.css.mdmd.md)
- [`history`](./styles/history.css.mdmd.md)
- [`local`](./styles/local.css.mdmd.md)
- [`reading`](./styles/reading.css.mdmd.md)
- [`search`](./styles/search.css.mdmd.md)
- [`shell`](./styles/shell.css.mdmd.md)
- [`sources`](./styles/sources.css.mdmd.md)
- [`theme`](./styles/theme.css.mdmd.md)
- [`view-shared`](./styles/view-shared.css.mdmd.md)
- [`world`](./styles/world.css.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->
