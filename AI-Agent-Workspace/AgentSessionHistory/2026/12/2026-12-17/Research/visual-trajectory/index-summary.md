# Visual Archive Metadata Index — Summary

*Generated on `2026-12-17` by the standing text-only Project Historian using `npx tsx --tsconfig ./tsconfig.base.json AI-Agent-Workspace/scripts/historian-tools.mts media-index --out dist/visual-catalog/media-index.json` (pure-Node binary header inspection only — zero images, videos, or PDFs opened into context).*

## Baseline Scope (`655834f2b`, before adding the 4 draft plates)

- **Indexed root:** `AI-Agent-Workspace/AgentSessionHistory`
- **Total archived media:** **`6,930` files** · **`1,575,635,001` B (`1,502.64 MiB`)** across **`72` dev days** (`2026-09-27` through `2026-12-16`) — `~62.6×` Antigravity's `24 MiB` (`25,165,824` B) cumulative inline media cap for a single uncompacted session.
  - *(Delta from December 16 retrospective's `6,926` files / `1,488.93 MiB`: `+4` files committed in December 16 closeout `d63b94a59` — `+3` `.jpg` Wave 3 sheets and `+1` `Print-WorldMap-Estate-Color.pdf`.)*
- **Header readability:** **`0` unreadable image dimensions** across all `6,854` raster images (`.png` + `.jpg`).
- **Single-viewport stills (`800–1920 × 480–1250`):** `5,795` files (`5,636` excluding filenames matching sheet/grid/strip/contact patterns and `*.images/`).
- **Nearest-`README.md` caption coverage:** `5,091 / 6,930` (`73.5%`) files matched a referencing line in a `README.md` within two parent directories.
- **Full JSON output:** gitignored `dist/visual-catalog/media-index.json` — **`3,378,514` B (`3.22 MiB`, `> 500 KB`, intentionally not committed)**; regenerate anytime with the command above.
- **Newly added in this folder (after the `6,930` baseline, v2 critic-audited):** `4` stitched chronological JPEG plates totaling **`3,111,919` B (`2.97 MiB`)** (`6,934` total files once included):
  - `3d-trajectory.jpg` (`2912 × 1982`, `807,649` B / `0.77 MiB`)
  - `world-trajectory.jpg` (`2912 × 1982`, `662,149` B / `0.63 MiB`)
  - `2d-trajectory.jpg` (`2912 × 1982`, `910,698` B / `0.87 MiB`)
  - `shell-trajectory.jpg` (`2912 × 1982`, `731,423` B / `0.70 MiB`)

## Breakdown by Extension

| Extension | Files | Size (MiB) |
| --- | ---: | ---: |
| `.png` | `5,693` | `1,179.78` |
| `.jpg` | `1,161` | `144.47` |
| `.webm` | `75` | `178.00` |
| `.pdf` | `1` | `0.39` |
| `.jpeg` / `.webp` / `.gif` / `.mp4` | `0` | `0.00` |

## Breakdown by Month

| Month | Files | Size (MiB) |
| --- | ---: | ---: |
| `2026-09` | `98` | `17.53` |
| `2026-10` | `926` | `238.45` |
| `2026-11` | `4,426` | `1,029.78` |
| `2026-12` | `1,480` | `216.89` |

Top five heaviest dev days: `2026-11-21` (`639` files, `114.40 MiB`), `2026-11-30` (`144` files, `101.12 MiB`), `2026-11-27` (`495` files, `95.68 MiB`), `2026-11-18` (`440` files, `90.54 MiB`), `2026-11-10` (`200` files, `76.52 MiB`).

## Breakdown by Heuristic `viewTag`

*Assigned deterministically by filename first, then enclosing probe/screenshot subfolder path below the date directory.*

| `viewTag` | Files | Size (MiB) |
| --- | ---: | ---: |
| `2d` | `1,770` | `382.20` |
| `shell` | `1,279` | `305.76` |
| `world` | `1,129` | `200.12` |
| `3d` | `784` | `194.68` |
| `history` | `225` | `58.66` |
| `print` | `22` | `2.06` |
| `other` | `1,721` | `359.17` |

*(Note on `other`: mostly generically named trial captures such as `2026-12-12/Probes/follow-reference/layout` (`55`), `2026-11-15/Screenshots/directory-handles` (`51`), `2026-11-18/Probes/text-shape/trials` (`37`), `2026-11-02/Screenshots` (`34`), and `2026-11-15/Screenshots/fewest-returns-2` (`29`).)*

## WebM Codec Audit (first 4 KB)

| Codec ID | Files | Size (MiB) |
| --- | ---: | ---: |
| `V_VP8` | `75` | `178.00` |
| `V_VP9` | `0` | `0.00` |
| `V_AV1` / `unknown` | `0` | `0.00` |

**Flagged `V_VP9` files:** **None (`0 / 75`).** Every archived `.webm` uses `V_VP8` (compatible with VS Code Video Preview).
