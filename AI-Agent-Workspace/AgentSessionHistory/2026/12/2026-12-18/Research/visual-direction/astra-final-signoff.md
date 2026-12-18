# Visual audit — final sign-off (2026-12-18)

- **Date:** 2026-12-18
- **Model:** `gpt-6.3-astra` (`xhigh`, `codex exec -m gpt-6.3-astra -s read-only`, `1m13s`, `32,846` tokens verified via `tail -n 3 /tmp/ld-visual/astra-signoff-stderr.log`, exit `0`)
- **Role contract:** [designer.md](../../../../../../Roles/designer.md)
- **Base commit:** `921e00031` (*Reserve visible door ports and pin badges during World Map label settling*)
- **Inputs:** `4` PNGs (`plate-200-dense-l2-AB.png`, `plate-03-estate-hub-pinned-AB.png`, `motion-sheet-4x3-v2.png`, `motion-sheet-3x2-v2.png`)
- **Ruling & final scorecard (vs. Turn-8 baseline `da54ad4ab`):** **`World Map — SHIP`**, **`Five-surface suite — SHIP`** (`3/3 PASS`). `Board-200 L2` port `(1215, 325)` has `7` clear pixel rows (programmatic DOM check reported `0` overlaps at `0 px` and `2 px` pad across `84` visible names and `282` visible ports); Style Fork B overlay `.pin-tray` flattened; v2 trimmed `35.64 s` `V_VP8` reel shows `12/12` and `6/6` populated frames with `0` blank tiles. Final means: World Map `5.75 → 8.75`, Shell `4.50 → 8.00`, 2D `6.75 → 8.50`, 3D `5.75 → 8.25`, Knowledge Center & Scanner `5.00 → 8.50`, overall **`5.55 → 8.40`**. **Critic-verified only (`critic-verified` ≠ `owner-accepted`).**
- **Related:** [README.md](README.md) · [astra-round3b-and-fork.md](astra-round3b-and-fork.md) · [Screenshots/README.md](../../Screenshots/README.md) · [2026-12-18.1.record.md](../../2026-12-18.1.record.md)
- **Archived from:** `/tmp/ld-visual/astra-signoff-report.md` (`1,786 B`, `26` newlines / `27` lines, no trailing newline; `0` Markdown links, `0` fenced code blocks; preserved unfenced and byte-for-byte verbatim below `---`).

---

## Final ruling — `921e00031`

**World Map — SHIP**  
**Five-surface suite — SHIP**

The previous blocking obstruction is resolved. Direction A retains the stronger spatial hierarchy and figure-ground separation.

### Three checks

- **PASS — Board-200 L2.** At `(1215,325)`, the square port is fully exposed, with 7 clear pixel rows between the label halo and port. Both adjacent ports remain readable. No further label-over-port collisions found in either half. Residual crowding includes the fixed dock clipping a circular port near `(892,858)` and the pin tray covering a square near `(1399,840)`. These are viewport-overlay occlusions, separate from label settling.
- **PASS — 03 pinned estate.** B’s `1 pin` tray at `(2789,836)` has a flat hairline perimeter and no visible elevation. The help button matches. A preserves its rounded, shadowed controls.
- **PASS — Motion sheets v2.** All 12 `426×240` and six `640×360` tiles are populated. The 4×3 tile 8 shows the 3D file relationship, tile 12 shows the Scanner’s cyan **Choose folder** action. The 3×2 final tile shows the populated Browser scanner. Zero blank sampled frames.

### Final scorecard

| Surface | Turn 8 | `921e00031` |
|---|---:|---:|
| World Map | 5.75 | **8.75** |
| Shell | 4.50 | 8.00 |
| 2D Local Map | 6.75 | 8.50 |
| 3D Local Map | 5.75 | 8.25 |
| Knowledge Center & Scanner | 5.00 | 8.50 |
| **Overall mean** | **5.55** | **8.40** |

### Evidence boundary

**Critic-verified, pending owner acceptance.** World Map regains its pre-obstruction score. Unchanged surfaces retain prior review scores. The four PNGs establish sampled visual continuity. Continuous playback, intervening frames, interaction responsiveness and 60 fps smoothness remain unverified. The supplied reel is 25 fps.