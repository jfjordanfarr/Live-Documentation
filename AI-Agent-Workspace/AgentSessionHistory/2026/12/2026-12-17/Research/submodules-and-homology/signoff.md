# Nested repository boundary & World Map panel polish — visual sign-off (2026-12-17)

Verification record for the shipped safe/honest submodule and nested-repository boundary (stored-form `LAYOUT_VERSION = 6`, zero `git -C <nested>`, single-scan folder-first with `lstat` detection and hierarchical plain-text `.gitignore`/`.gitmodules`, `160000` index-vs-`HEAD` checks in `gitUtils.ts`, honest `history --check-head` skip, and the shared `─○─` + double-rule mark across all five Explorer surfaces) alongside the four World Map pinned-panel and edge-label fixes from the preceding [World LOD & 3D label sign-off](../3d-real-hillclimb/world-lod-bundles-and-3d-labels-signoff.md).

## Fixture & privacy checks

Generated a temporary fixture workspace (`App`) containing:
- `libs/shared-auth` — initialized Git submodule imported by `src/login.ts` (`verifyToken`), holding nested-ignored `zzsecret-inside.ts`.
- `tools/helper-repo` — non-ignored plain nested Git repository (no parent-recorded SHA).
- `vendor/missing-sdk` — uninitialized (empty) Git submodule whose parent folder `vendor/` holds no other scanned files.
- `scratch-clone/` — outer-ignored nested Git repository holding `zzhidden-sub.ts`.
- `board.md` — `App` (`Kind: web`, `From: .`) alongside declared `billing-api` (`Kind: service`, no nested repos).
- `2` outer commits on `main` (so `history.fpk` carries `2` steps).

Checks passed (`0` console/page errors, `0` leaked bytes of `scratch-clone`, `zzhidden-sub`, or `zzsecret-inside` in raw `scan.fpk` and packed `App.html`):
- `live-documentation:history --check-head` exited `0` without excluding submodules: printed `Checked: the last step's 4 files, 3 symbols with their words, and 1 links match .live-documentation/scan.fpk ..., read afresh; not compared, since they belong to a separate repository: libs/shared-auth (pinned at <sha8>); tools/helper-repo; vendor/missing-sdk (pinned at <sha8>).`
- `dist/explorer/explorer-data.json` for this repository (zero nested repos) omits the `nestedRepositories` key entirely (`hasNestedKey: false`).
- Estate PDF export remained `99,983 B`, `Type3: 0`, `dupIds: []`, `liveRoadsFront: 7`, `liveExclClips: 3`.
- Targeted Playwright before the full gate: `84/84` (`page-scan` `59/59` with `0` Chromium-vs-Node diffs on `LAYOUT_VERSION = 6`, `scanner-page` `6/6`, `scanner-left-out-names` `1/1`, `knowledge-sources`, `history-2d`, `print-map`), `force-graph-membranes` green, and `100/100` (`world-map-design`, `world-map-estate`, `world-map`, `print-map` after the sticky fade and `.wire-link` baseline fixes).

## Independent visual reviews

- **Blind Neon Round 1 (`8c69b8df`, 10 PNGs):** Confirmed zero leak strings, clean `200-L1` edge-sliver zone-header culling, clean bundle header (no orphaned `· `), clean `from`/`to` baseline alignment, crisp 2D double-rule membrane (`3 px` dark gap, concentric corners), and visible 3D double Fresnel rim on `libs/shared-auth`. Caught four CSS/layout defects: sticky `.world-evidence.pinned::after` stopping `16 px` above the bottom border due to `padding-bottom: 16px` (plus `4–5 px` `.wire-link` offset from Flexbox baseline on the SVG icon), `.world-evidence .list .f { display: block; }` overriding `.world-nested-row` flex gap/indent, initialized `button.file[data-open-directory]` styled identically to uninitialized `vendor/missing-sdk`, and wispy Unicode `<tspan>─○─</tspan>` in World Map (plus empty `vendor/missing-sdk` dropped in 2D root when `vendor/` had no scanned files).
- **Blind Neon Round 2 (`9e115d4a`, 10 PNGs):** Confirmed **`3/3 PASS`** on the 200-piece World Map pinned panels (`200-L0-bundle-real`, `200-L1-focused`, `200-L2-focused-p041` — monotonic bottom fade flush to `y=782`, `0` unmasked strip, exact `0 px` baseline delta across `from`/`to`, pill first line, and `over …` on every row), **`PASS`** on `01-world.png` (`6 px` gap, crisp inline SVG `g.w-nested-glyph` optically centered at `y=246.5`), **`PASS`** on `02-world-pinned.png` (`6 px` gap, hanging indent, bordered `h=18 px` pills vs. muted italic `vendor/missing-sdk` at `7.56:1`), **`MINOR`** on `05b-3d-shared-auth.png` (smooth double Fresnel rim `5–7 px` peak-to-peak; slight existing top-edge membrane clip under the `y=97` search bar when tightly zoomed), and flagged `.local-nested-empty-root` (`left: 8px; top: 8px`) overlapping the top-left folder tab in `04`/`06` plus `.sources-directory-name` overriding `.sources-nested-btn` link color in `03-kc.png`.
- **Designer Astra Round 2 (`01a281de`, 7 PNGs, `18 s`):** `5/7 PASS` (`01-world`, `02-world-pinned`, `05b-3d-shared-auth`, `06-2d-login` double rule + wire, `07-history`), `1 MINOR` (`03-kc` click affordance), `1 BLOCK` (`04-2d-root` placeholder covering `libs` tab; also noted lone trailing `here` wrap in `07-history`).
- **Fixes applied between Round 2 and Round 3:** Moved `.local-nested-empty-root` to `left: 0; top: calc(100% + 16px)` in `local.css` and added it to `computeLayoutExtents` in `layout-measure.ts`; restored `var(--state-selected)` on `.sources-nested-btn .sources-directory-name` and `.sources-nested-glyph` vs. muted weight-`400` italic `.sources-nested-label` in `shell.css`; added `text-wrap: balance` on `.history-step-note[data-nested-history-note]` in `history.css`.
- **Designer Astra Round 3 (`01a281de`, 4 PNGs, `15 s`):** **`4/4 PASS` — `SHIP TO FULL GATE`** (`7/7 PASS` combined).
- **Blind Neon Round 3 (`7b763f7c`, 4 PNGs):** **`03-kc PASS`** (`#046AAC`, `5.73:1`, exact RGB match to `Most used` links; `vendor/missing-sdk` muted `#4B5563` `7.56:1` with italic status), **`04-2d-root PASS`** (`vendor/missing-sdk · Not checked out` at `y=499..519`, `16 px` below `.gitignore`, `109 px` below `libs`, `7.53:1` CR, `0` overlap), **`06-2d-login PASS`** (`tools` uncovered `15 px` below top bar, pill `11 px` below `src` and `16 px` above dock, teal wire crossing double-rule cleanly), **`07-history MINOR`** (two-line note itself `PASS`, `0.85` balanced width ratio, `7.53:1` CR, `9 px` right-border clearance from `tools`; existing history scrubber dock rises to `y=657` with `v 1` overflow pill).

## Keeper screenshots (`1280×800` lossless PNG)

| Surface | Frame |
| --- | --- |
| World Map inline SVG `─○─` beside `App` | ![World Map App revision glyph](screenshots/01-world.png) |
| World Map pinned panel (pills vs. muted empty) | ![World Map pinned nested repositories](screenshots/02-world-pinned.png) |
| Knowledge Center `Nested repositories` | ![Knowledge Center nested repositories](screenshots/03-kc.png) |
| 2D Local Map root with reserved empty placeholder | ![2D root empty submodule pill](screenshots/04-2d-root.png) |
| 3D Local Map `libs/shared-auth` double Fresnel rim | ![3D shared-auth double Fresnel rim](screenshots/05b-3d-shared-auth.png) |
| 2D Local Map cross-boundary wire & double-rule membrane | ![2D login wire across double rule](screenshots/06-2d-login.png) |
| History step panel separate-history note | ![History separate-history note](screenshots/07-history.png) |
