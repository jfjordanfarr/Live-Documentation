# Visual review — 2D directory pills v3 (2026-12-18)

- **Date:** 2026-12-18
- **Model:** `gpt-6.3-astra` (`xhigh`, `codex exec -m gpt-6.3-astra -s read-only`, `1m32s`, `48,781` tokens verified via stderr `tail -n 3`, exit `0`)
- **Role contract:** [designer.md](../../../../../../Roles/designer.md)
- **Base commit:** `56850c0dd` (*Measure 2D directory pill widths and snap outside-band tethers to stepped contours*)
- **Ruling:** `MODIFY` (critic-verified only, not owner-accepted).
- **Index & record:** [README.md](README.md) · [2026-12-18.1.record.md](../../2026-12-18.1.record.md)
- **Archived from:** `/tmp/ld-audit-out/astra-2d-v3-report.md` (`1,397 B`, `21` lines, no trailing newline; preserved byte-for-byte verbatim below `---`).

---

**Ruling: MODIFY** — the previous tether defects are resolved, but `history` introduces a wire-clearance regression.

| Check | v3 finding |
|---|---|
| Physical clearance | **PASS** — folder pills retain `0×0 px` overlap with cards and other pills. Arrival displays no folder pills. |
| `packages` wire clearance | **PASS** — `0×0 px`. |
| `live-docs` wire clearance | **PASS** — `0×0 px`. |
| `stored-form/src` continuity | **PASS** — `0 px` gap in all three Fits. |
| Dark pill opacity | **PASS** — crisp interiors without visible stroke bleed-through. |

**Contour attachment**

- `stored-form/src` connects continuously from the rim at `x281` to `(285,178)` in both Fits, and from `x559` to approximately `(567,411)` in Structure.
- `live-docs` lands on the visible stepped boundary at `(511,373)` in Structure and `(426,796)` in both Fits. The former floating dot is gone.
- `history` connects continuously at `(896,143)` in Structure and `(1104,332)` in both Fits.

**Remaining regression**

In Paper Fit and Dark Fit, the relocated `history` pill obscures a near-vertical wire around `x1115–1116`, across `y323–340` — approximately **2×18 px**. The corresponding v2 pixels show the uninterrupted wire. Its disappearance behind the opaque pill is visible in both palettes.

Preserve the corrected tethers and opacity. Move `history` clear of that wire before shipping.