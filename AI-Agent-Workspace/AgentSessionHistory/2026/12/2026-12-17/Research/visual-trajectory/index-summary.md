# Visual Archive Metadata Index — Summary

*Refreshed on `2026-12-17` by the standing text-only Project Historian using `npx tsx --tsconfig ./tsconfig.base.json AI-Agent-Workspace/scripts/historian-tools.mts media-index --out dist/visual-catalog/media-index.json` (pure-Node binary header inspection only — zero images, videos, or PDFs opened into context).*

## Current Scope (`1ef0ea16d` on local `main`, checkout `19407ab8a`)

- **Indexed root:** `AI-Agent-Workspace/AgentSessionHistory`
- **Total archived media:** **`6,946` files** · **`1,580,628,214` B (`1,507.40 MiB`)** across **`73` dev days** (`2026-09-27` through `2026-12-17`) — `~62.8×` Antigravity's `24 MiB` (`25,165,824` B) cumulative inline media cap for a single uncompacted session.
  - **Delta from `655834f2b` baseline (`6,930` files / `1,575,635,001` B / `1,502.64 MiB`):** **`+16` files** · **`+4,993,213` B (`+4.76 MiB`)**, all under `2026-12-17`:
    - `7` single-viewport `1280×800` PNGs in `Research/submodules-and-homology/screenshots/` (`01-world.png` through `07-history.png`, `614,943` B).
    - `5` probe comparison strips in `Probes/` (`exp-a-dual-lane`, `exp-c-rotated-memory` ×2, `floor-blobs`, `radical-prototypes`, `1,266,351` B).
    - `4` stitched chronological JPEG trajectory plates in `Research/visual-trajectory/` (`3d`, `world`, `2d`, `shell`, `2912×1982`, `3,111,919` B).
  - *(Prior delta from December 16 retrospective's `6,926` files / `1,488.93 MiB`: `+4` files in `d63b94a59` — `+3` `.jpg` strips and `+1` `Print-WorldMap-Estate-Color.pdf`.)*
- **Header readability:** **`0` unreadable image dimensions** across all `6,870` raster images (`.png` + `.jpg`).
- **Single-viewport stills (`800–1920 × 480–1250`):** `5,803` files (`+8` vs. `5,795` baseline: `7` PNGs + `1` `1288×808` probe strip); `5,683` excluding filenames matching `/sheet|grid|strip|contact/i` and `*.images/` (`5,675` excluding those tokens anywhere in the path).
- **Nearest-`README.md` caption coverage:** `5,096 / 6,946` (`73.4%`) files matched a referencing line in a `README.md` within two parent directories (`+5` vs. `5,091` baseline).
- **Full JSON output:** gitignored `dist/visual-catalog/media-index.json` — **`3,384,493` B (`3.23 MiB`, intentionally kept in `dist/` per the 2026-12-17 Turn 14 gitignored-artifacts invariant)**; regenerate anytime with the command above.
- **Draft chronological plates in this folder (v2 critic-audited, `3,111,919` B / `2.97 MiB`):**
  - `3d-trajectory.jpg` (`2912 × 1982`, `807,649` B / `0.77 MiB`)
  - `world-trajectory.jpg` (`2912 × 1982`, `662,149` B / `0.63 MiB`)
  - `2d-trajectory.jpg` (`2912 × 1982`, `910,698` B / `0.87 MiB`)
  - `shell-trajectory.jpg` (`2912 × 1982`, `731,423` B / `0.70 MiB`)

## Breakdown by Extension

| Extension | Files | Size (MiB) | Delta vs. `655834f2b` |
| --- | ---: | ---: | ---: |
| `.png` | `5,700` | `1,180.37` | `+7` (`+0.59 MiB`) |
| `.jpg` | `1,170` | `148.65` | `+9` (`+4.18 MiB`) |
| `.webm` | `75` | `178.00` | `0` |
| `.pdf` | `1` | `0.39` | `0` |
| `.jpeg` / `.webp` / `.gif` / `.mp4` | `0` | `0.00` | `0` |

## Breakdown by Month

| Month | Files | Size (MiB) | Delta vs. `655834f2b` |
| --- | ---: | ---: | ---: |
| `2026-09` | `98` | `17.53` | `0` |
| `2026-10` | `926` | `238.45` | `0` |
| `2026-11` | `4,426` | `1,029.78` | `0` |
| `2026-12` | `1,496` | `221.65` | `+16` (`+4.76 MiB`) |

Top five heaviest dev days: `2026-11-21` (`639` files, `114.40 MiB`), `2026-11-30` (`144` files, `101.12 MiB`), `2026-11-27` (`495` files, `95.68 MiB`), `2026-11-18` (`440` files, `90.54 MiB`), `2026-11-10` (`200` files, `76.52 MiB`).

## Breakdown by Heuristic `viewTag`

*Assigned deterministically by filename first, then enclosing probe/screenshot subfolder path below the date directory.*

| `viewTag` | Files | Size (MiB) | Delta vs. `655834f2b` |
| --- | ---: | ---: | ---: |
| `2d` | `1,774` | `383.65` | `+4` |
| `shell` | `1,280` | `306.46` | `+1` |
| `world` | `1,132` | `200.87` | `+3` |
| `3d` | `786` | `195.59` | `+2` |
| `history` | `226` | `58.75` | `+1` |
| `print` | `22` | `2.06` | `0` |
| `other` | `1,726` | `360.03` | `+5` |

## WebM Codec Audit (first 4 KB)

| Codec ID | Files | Size (MiB) |
| --- | ---: | ---: |
| `V_VP8` | `75` | `178.00` |
| `V_VP9` | `0` | `0.00` |
| `V_AV1` / `unknown` | `0` | `0.00` |

**Flagged `V_VP9` files:** **None (`0 / 75`).** Every archived `.webm` uses `V_VP8` (compatible with VS Code Video Preview).
