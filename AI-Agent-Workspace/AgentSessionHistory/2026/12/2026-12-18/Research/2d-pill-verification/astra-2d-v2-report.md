# Visual review — 2D directory pills v2 (2026-12-18)

- **Date:** 2026-12-18
- **Model:** `gpt-6.3-astra` (`xhigh`, `codex exec -m gpt-6.3-astra -s read-only`, `1m40s`, `45,104` tokens verified via stderr `tail -n 3`, exit `0`)
- **Role contract:** [designer.md](../../../../../../Roles/designer.md)
- **Base commit:** `d0eb4611e` (*Avoid wire bundles and tether outside-band 2D far-zoom directory pills*)
- **Ruling:** `MODIFY` (critic-verified only, not owner-accepted).
- **Index & record:** [README.md](README.md) · [2026-12-18.1.record.md](../../2026-12-18.1.record.md)
- **Archived from:** `/tmp/ld-audit-out/astra-2d-v2-report.md` (`2,062 B`, `34` lines, no trailing newline; preserved byte-for-byte verbatim below `---`).

---

## Ruling — **MODIFY**

Measured directly against the seven supplied 1440 × 900 PNGs, using native screenshot coordinates.

### 1. Physical clearance — PASS

All four v2 images retain **`0×0 px` directory-pill overlap** against cards, sockets, hip pins, collapsed folder tiles, file-pin pills, sibling directory pills, viewport edges, top bar and dock. Arrival remains clean.

### 2. Wire clearance — PASS with one minor exception

| View | `packages` | `live-docs` |
|---|---:|---:|
| Paper Fit | `0×0 px` | `0×0 px` |
| Dark Fit | `0×0 px` | `0×0 px` |
| Structure Fit | `0×0 px` | `0×0 px` |

The original **`77×15 px`** obstruction is completely gone in both themes. The descending bundle is uninterrupted, and `live-docs` sits comfortably inside the open area.

In Structure Fit, `history` still grazes the faint upper horizontal wire at `x914–966, y119` — **`53×1 px`** of opaque pill border. Visually negligible compared with v1's dense-bundle obstruction.

### 3. Ownership tethers — FAIL

The dots are quiet and discernible in both themes. The connecting strokes are incomplete.

- **Both Fits:** `stored-form/src` ends at `x267`. The tether first becomes visible at `x281`, leaving approximately **13 px disconnected** before the dot at `(285,178)`.
- **Structure Fit:** `stored-form/src` ends at `x546`, while the stroke begins at `x559`, leaving **12 px disconnected**. Its endpoint reaches the stepped contour.
- **Structure Fit:** `live-docs` has a dot at `(418,373)` sitting in empty space. No visible contour passes through that point.
- **Structure Fit:** `history` correctly connects to the upper contour at approximately `(943,143)`.

### Single minimal change required

**Require every outside-band placement to produce one continuous, visible tether from the pill rim to an actual segment of its owning stepped contour.** Reject placements where that connection is clipped or terminates in empty space.

Keep the existing stroke weight, dot size and wire-avoidance scoring. The remaining defect is geometric continuity.