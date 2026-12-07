# Live Documentation Explorer

_Current overview as of 2026-12-07. On 2026-12-07 the former 359 KB monolith was crystallized into three focused architecture specifications plus the existing World Map and History specifications so each topic has one canonical home._

## Metadata

- Layer: 3
- Subsystem: `packages/explorer/`

## Architecture Map (Canonical Specifications)

| Specification | Owns |
| --- | --- |
| [Explorer Shell](explorer-shell.mdmd.md) | App bootstrap, views & Bare frame, `?s=` URL state & `own-settings.ts`, Knowledge Center, Search & Path bar, Evidence reader, 5 unified Display checkboxes, surviving Tuning controls, static & scanner bundles, strict CSP |
| [2D Local Map](explorer-2d-local-map.mdmd.md) | Structure & Flow layouts (including on pinned files), Network Simplex placement, directory membranes, wire bundling & Wire Answers, `HUB_LIMIT = 48` folding & hip pins, doorway beams (`data-world-sky`), 3 zoom looks, tap reading, Mirror & transient route mirroring, 2D perf/UX debt |
| [3D Local Map](explorer-3d-local-map.mdmd.md) | Direct Three.js renderer, conservative physics & Barnes-Hut `0.3`, Structure Hand (`FieldLift`) & frosted-marble veiled membranes (`DRAWN_FILES = 4096`, `Membrane Frost`), Flow Leiden communities, hollow unsupported spheres, `0 hops` progressive reveal, backing marks, WebGL fallback |
| [World Map](world-map.mdmd.md) | System-level isometric board, Structure/Flow modes, dark-mode analytical moon, scale-consistent Local Map entry, multi-repo onboarding |
| [Change over Time](change-over-time.mdmd.md) | `live-docs-history/3`, 5-operation VCS seam, 2D and 3D history scrubber, step panel, and lens cache |
| [Explorer Design System](../layer-2/design-system/design-system.mdmd.md) | Standing cross-view visual tokens (`visual-foundations.mdmd.md`) and interaction/accessibility rules (`interaction-and-accessibility.mdmd.md`) |

---

## Preserved Section Pointers

The headings below preserve links from historical session records and older design notes, directing each topic to its canonical crystal specification.

### Remediation work

The October–November 2026 Explorer visual remediation checklists were completed and superseded by the standing specifications and automated Playwright/design-audit suites (`tests/e2e/`). Current acceptance rules live in [Visual Foundations](../layer-2/design-system/visual-foundations.mdmd.md) and [Interaction and Accessibility](../layer-2/design-system/interaction-and-accessibility.mdmd.md); remaining open items live in [direction.md](../../AI-Agent-Workspace/Memory/direction.md#next).

### Independent exploration

Pin retention, subject/evidence separation, directory opening, and URL persistence live in [Explorer Shell](explorer-shell.mdmd.md#2-persistence-shared-links-s-and-viewer-isolation) and [2D Local Map](explorer-2d-local-map.mdmd.md#1-modes-structure-and-flow-including-on-pinned-files).

### Native portrait reading

Portrait slot cards, tap-to-read descriptions, fixed map-space boxes, and the three held zoom looks live in [2D Local Map](explorer-2d-local-map.mdmd.md#3-cards-tap-reading-doorways-and-three-zoom-looks).

### Competing layout preferences

2D Network Simplex placement, pre-picture/continuing search (`8 / 0.1`), and 3D conservative physics live in [2D Local Map](explorer-2d-local-map.mdmd.md#2-layered-layout-pipeline-flow) and [3D Local Map](explorer-3d-local-map.mdmd.md#4-conservative-physics-barnes-hut-approximation-and-pacing). Surviving Tuning controls (after the 2026-12-06 retirement of 20 settled controls and legacy `Compact`/`Relaxed` presets) are inventoried in [Explorer Shell](explorer-shell.mdmd.md#5-display-filters-and-surviving-tuning-controls).

### Which way the 2D picture reads: the mirror (2026-11-22)

Manual 2D mirroring, the 3D plane-turn transition, and transient consumer-origin route mirroring live in [2D Local Map](explorer-2d-local-map.mdmd.md#5-mirroring-transient-routes-and-camera-framing).

### Pathfinding Rendering

The shared BFS pathfinder, Search/Path bar, disambiguated hop strip, and transient 2D route mirroring live in [Explorer Shell](explorer-shell.mdmd.md#3-search-bar-and-shared-path-report) and [2D Local Map](explorer-2d-local-map.mdmd.md#5-mirroring-transient-routes-and-camera-framing).
