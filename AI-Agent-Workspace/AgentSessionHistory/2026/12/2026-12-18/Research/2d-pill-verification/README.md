# 2D far-zoom directory-pill verification (2026-12-18)

- **Date:** 2026-12-18
- **Model:** `gpt-6.3-astra` (`xhigh`, `codex exec -m gpt-6.3-astra -s read-only`, exit `0` on all four rounds)
- **Role contract:** [designer.md](../../../../../../Roles/designer.md)
- **Record:** [2026-12-18.1.record.md](../../2026-12-18.1.record.md)
- **Status:** **`SHIP` — critic-verified only (not owner-accepted).** Final v4 keeper stills are stored in [Screenshots/README.md](../../Screenshots/README.md).

## Rounds archived verbatim

| Round | Report | Commit base | Commit subject | Runtime | Tokens (stderr `tail -n 3`) | Ruling | Key finding |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| v1 (+ World) | [astra-2d-world-report.md](astra-2d-world-report.md) | `49392a810` | Avoid unpinned cards and collapsed folders in 2D far-zoom directory pills | `3m4s` | `63,745` | `MODIFY` | `0×0 px` card/socket/tile overlap, but `packages` covers `77×15 px` of the dense horizontal wire bundle and outside-band pills need ownership tethers. Part B confirms live World Map floating-address clutter. |
| v2 | [astra-2d-v2-report.md](astra-2d-v2-report.md) | `d0eb4611e` | Avoid wire bundles and tether outside-band 2D far-zoom directory pills | `1m40s` | `45,104` | `MODIFY` | `77×15 px` wire obstruction gone (`0×0 px` on `packages`/`live-docs`; negligible `53×1 px` graze on `history` in Structure Fit), but tether strokes are incomplete (`12–13 px` gap on `stored-form/src`, `live-docs` dot in empty space). |
| v3 | [astra-2d-v3-report.md](astra-2d-v3-report.md) | `56850c0dd` | Measure 2D directory pill widths and snap outside-band tethers to stepped contours | `1m32s` | `48,781` | `MODIFY` | Tether continuity (`0 px` gap) and dark pill opacity pass, but relocated `history` hides a near-vertical wire (`2×18 px`, `x1115–1116, y323–340`) in Paper and Dark Fit. |
| v4 | [astra-2d-v4-report.md](astra-2d-v4-report.md) | `6971ae0a0` | Test continuous SVG wire segments instead of sparse samples for 2D directory pills | `1m27s` | `40,251` | **`SHIP`** | `2×18 px` wire obstruction gone (`0 px` interruption); `history` sits at `x1061–1123, y413–433` with `0 px` tether gap (`y409`). Critic-verified only; not owner-accepted. |

## Caveats and cross-links

- **`export.ts` file-pin pill (v1, separate from directory pills):** In v1 Structure Fit, `export.ts`'s *file-pin* pill covers approximately **`73×24 px`** of the unpinned card above it ([astra-2d-world-report.md](astra-2d-world-report.md#L38)). That lies outside the directory-pill collision count and remains a separate observation.
- **`01-arrival` comparison caveat (v4):** Arrival shows no directory-pill obstruction in v4, but its v3 counterpart was not supplied for direct side-by-side comparison ([astra-2d-v4-report.md](astra-2d-v4-report.md#L19)).
- **Live World Map baseline (Part B of v1):** Part B of [astra-2d-world-report.md](astra-2d-world-report.md#L44) also reviews the live active World Map captures (`25`, `25b`, `25c` in [Screenshots/](../../Screenshots/README.md)), confirming detached floating-address labels remain live even with connections switched off (cross-linked from [world-map-critique/astra-040-100.md](../world-map-critique/astra-040-100.md)).
