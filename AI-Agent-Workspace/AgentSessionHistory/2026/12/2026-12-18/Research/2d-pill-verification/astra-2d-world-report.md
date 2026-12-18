# Visual review — 2D directory pills v1 and live World Map (2026-12-18)

- **Date:** 2026-12-18
- **Model:** `gpt-6.3-astra` (`xhigh`, `codex exec -m gpt-6.3-astra -s read-only`, `3m4s`, `63,745` tokens verified via stderr `tail -n 3`, exit `0`)
- **Role contract:** [designer.md](../../../../../../Roles/designer.md)
- **Base commit:** `49392a810` (*Avoid unpinned cards and collapsed folders in 2D far-zoom directory pills*; World Map stills captured `00:51Z` on `8dd0ca01f`)
- **Ruling:** `MODIFY` (critic-verified only, not owner-accepted). Separate observation: the `export.ts` file-pin pill covers ~`73×24 px` of the unpinned card above it in Structure Fit (outside directory-pill count). Part B reviews active World Map stills `25`, `25b`, and `25c` ([Screenshots/README.md](../../Screenshots/README.md)).
- **Index & record:** [README.md](README.md) · [2026-12-18.1.record.md](../../2026-12-18.1.record.md)
- **Archived from:** `/tmp/ld-audit-out/astra-2d-world-report.md` (`3,864 B`, `40` lines, no trailing newline; preserved byte-for-byte verbatim below `---`).

---

## Part A — 2D directory pills

**Ruling: MODIFY.** The candidate passes the physical collision check against cards, sockets, tiles and controls. Directory ownership remains ambiguous in several placements, and one conspicuous wire obstruction deserves correction.

Measurements use native screenshot pixels, including visible borders and excluding diffuse shadows. Wire crossings are reported separately from card and socket collisions.

| Image | Worst directory-pill collision | Finding |
|---|---:|---|
| 1. Baseline Paper Fit | **0×0 px** | No directory pills visible. |
| 2. Candidate Paper Fit | **0×0 px** | Four pills clear all protected objects. |
| 3. Candidate dark Fit | **0×0 px** | Same geometry and clearances as Paper. |
| 4. Structure Fit | **0×0 px** | Four pills clear every visible card and collapsed tile. |
| 5. Arrival | **0×0 px** | No directory pills visible. All three file-pin labels remain visible. |

### Paper and dark Fit

- **`stored-form/src`** sits 12 px left of the outer contour. Its isolation makes it readable, although several nested contours share almost the same left edge. Which one owns the label is uncertain.
- **`packages`** clears the card above and folder below, but interrupts the densest horizontal wire bundle across a **77×15 px** bounding region (x450–526, y150–164). This is the most conspicuous new obstruction in both themes.
- **`live-docs`** straddles several contour boundaries immediately above the lower card. Its left edge also interrupts the descending wire bundle. I cannot confidently assign it to one contour.
- **`history`** clears the `headCheck.ts` ring by 8 px horizontally and the unpinned card below by 5 px vertically. Proximity makes it look like a heading for that adjacent stack.

### Structure Fit

`live-docs` reads reasonably well against the left edge. `packages` and `history` occupy the upper contour strips, with `packages` crossing a thin vertical wire. `stored-form/src` is the weakest placement. It sits approximately 10 px below the preceding tall card but 18 px left of the next contour, making the preceding card a plausible owner.

Separately, the **`export.ts` file-pin pill** covers approximately **73×24 px** of the unpinned card above it. This falls outside the directory-pill collision count.

No directory pill touches a sibling pill, pin pill, visible socket, hip pin, viewport edge, top bar or dock.

**Baseline comparison and fix.** December 18 restores four useful directory names and substantially clearer schematic silhouettes. December 17 preserves uninterrupted wire runs. Retain the new collision avoidance, prefer positions clear of dense wire bundles, and give ambiguous outside placements a short visible attachment to their respective contour edges.

## Part B — Active World Map

**6. Hub active, connections On.** Yes, the floating-address clutter is still live. The staging address spans roughly 370 px across the upper-right background without a visible attachment. The `PaymentHub` address crosses the gateway–hub connection, while `to payments` sits over a dotted relationship below the hub.

**7. Hub active, connections Off.** Both long addresses and `to payments` remain in precisely the same positions. The toggle changes state and the connections lose their moving-looking highlight segments, with subtle changes in background emphasis. The explanatory clutter survives intact.

**8. Payments active, connections On.** This is appreciably cleaner. The long floating addresses disappear, although `to sqlserver` floats about 75 px above the upper database socket. The two database connections are distinguishable, and I see no new defect worse than the hub example.

**Priority — No reordering needed.** The active hub captures confirm that detached address labels remain a current problem even with connections switched off.