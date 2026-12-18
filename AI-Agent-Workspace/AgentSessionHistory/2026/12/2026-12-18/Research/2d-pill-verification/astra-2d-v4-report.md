# Visual review — 2D directory pills v4 (2026-12-18)

- **Date:** 2026-12-18
- **Model:** `gpt-6.3-astra` (`xhigh`, `codex exec -m gpt-6.3-astra -s read-only`, `1m27s`, `40,251` tokens verified via stderr `tail -n 3`, exit `0`)
- **Role contract:** [designer.md](../../../../../../Roles/designer.md)
- **Base commit:** `6971ae0a0` (*Test continuous SVG wire segments instead of sparse samples for 2D directory pills*; keeper stills captured `02:23Z` on `13455a754`)
- **Ruling:** `SHIP` (critic-verified only, distinct from owner-accepted). Caveat: `01-arrival` had no v3 counterpart attached for side-by-side comparison.
- **Index, stills & record:** [README.md](README.md) · [Screenshots/README.md](../../Screenshots/README.md) · [2026-12-18.1.record.md](../../2026-12-18.1.record.md)
- **Archived from:** `/tmp/ld-audit-out/astra-2d-v4-report.md` (`1,119 B`, `9` lines, no trailing newline; preserved byte-for-byte verbatim below `---`).

---

**Ruling — `SHIP`** for the directory-pill correction.

1. **Wire continuity — PASS.** In both Paper Fit and Dark Fit, the wire at `x1115–1116, y323–340` is visible through all 18 rows. The former `2×18 px` obstruction is gone. **0 px interruption.**

2. **Relocated `history` — PASS.** The pill now occupies `x1061–1123, y413–433`. Its nearest horizontal wire ends at `y406`, leaving 6 clear pixel rows. The nearest card ends at `y401`, leaving 11 clear rows. No wire, card, socket, folder tile, or other pill overlaps it. The tether at `x1081–1082` meets the visible lower contour at `y409` continuously. **0 px gap.** Two enclosing folder outlines pass behind the opaque pill.

3. **Regression checks — PASS.** `packages` and `live-docs` retain wire clearance. The `live-docs` contour dot and `stored-form/src` tether remain attached. Structure Fit preserves the checked placements and clearances. Dark pills remain opaque. Arrival shows no directory-pill obstruction, although its v3 counterpart was not supplied for direct comparison.

The sole reported v3 regression is resolved in both themes.