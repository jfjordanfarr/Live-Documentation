# `tests/e2e/force-graph-chamber-doors.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/force-graph-chamber-doors.spec.ts`
- File Bytes: 16006
- Generated At: 2026-12-08T04:17:16.859Z

## Authored
### Purpose
Playwright browser regressions locking the 3D Local Map's `125°` upright under-floor look-up, settled `Terrarium` / `Off` chamber options, live `Door Pull` spread slider, and interactive wall-door exit back outside to the World Map (including non-boarded scan honesty).

### Notes
Added on 2026-12-07 for [Turn 9](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-07/2026-12-07.1.record.md#turn-9) alongside [Probes/3d-door-pull/README.md](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-07/Probes/3d-door-pull/README.md). Measures live D3D12 WebGL camera polar clamping, horizontal constellation spread (`diamXZ`) across `Door Pull = 0 → 5`, wall-door hover highlighting and `Outside → ...` tooltip, drag-over-door orbit safety, click exit to `#view-world` pinning the matching door or piece, and non-interactive walls on `/samples/tidepool/`.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Page`, `expect`, `test`
- [`force-graph-observation.observeGraph`](./force-graph-observation.ts.mdmd.md#symbol-observegraph)
- [`force-graph-observation.renderedNodes`](./force-graph-observation.ts.mdmd.md#symbol-renderednodes)
- `three` - `PerspectiveCamera`, `Scene` (type-only)
<!-- LIVE-DOC:END Dependencies -->
