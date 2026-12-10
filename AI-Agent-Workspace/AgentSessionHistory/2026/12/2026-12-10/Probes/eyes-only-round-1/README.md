# Round 1: Minimum-Reasoning Eyes-Only Walkthroughs (`gemini-4-neon-low`)

- **Date:** 2026-12-10
- **Status:** Historical probe record (Round 1 baseline on `main` commit `f7f294142`)
- **Model & Effort:** `gemini-4-neon-low` via `/home/node/.gemini/bin/agy` (`--effort none` is rejected by `gemini-4-neon`; `low` is the minimum allowable reasoning effort)
- **Isolation:** Each lane ran in its own clean real project folder under `/home/node/projects/<repo-walkthrough>/` (`--new-project`, no `AGENTS.md`, no "playtest" or "quest" wording anywhere in prompt/tools/paths), with `PreToolUse` hook enforcement preventing direct source reading or DOM inspection.

## Summary of Round 1 Lanes

| Lane | Repo & Methodology | Wall | Actions | Thinking tokens | Delivered Videos | Links | Source Fact-Check |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1. `scanner-eshop` | `eShopModernizing` via `file://` Browser Page Scanner (mouse-only) | 223.4s | 21 | 4,667 | `eshop-modernizing-walkthrough.webm` (6s, 3 slides) | 2 (`file://...?s=`, unshareable as-is) | Accurate on 6 solutions, `eShopLegacy.Utilities` → `src`/`eShopPorted`/`.sln`, `Convert-ToPackageReference.ps1`; shallow (never opened a `.cs` file or 3D) |
| 2. `cli-eshop` | `eShopModernizing` via `live-docs` CLI + `serve_folder` + Explorer | 184.7s | 14 | 3,984 | `eshop-modernizing-walkthrough.webm` (10s, 5 slides incl. 3D) | 3 (`http://127.0.0.1/?s=`) | Verified 6 app clusters + `CatalogItem.cs` hub; **1 visual-clip error**: misread clipped `ImageMockStorage.cs` as `ImageBlobStorage.cs`, and slightly overstated `.config` as unsupported |
| 3. `explorer-livedocs` | `Live-Documentation` hosted Explorer (`dist/explorer`, mouse-only) | 239.2s | 22 | 4,999 | `architecture-walkthrough.webm` (8s, 4 World Map slides) | 1 primary + 1 optional | 100% accurate to what the World Map & Knowledge Center show (also exposed that `board.mdmd.md` omits `packages/stored-form` and `dist/explorer` history stopped 2026-11-23) |
| 4. `livedocs-deep` | `Live-Documentation` `packages/` internals (`dist/explorer`, mouse-only, 2D+3D) | 230.3s | 26 | 4,164 | `packages-walkthrough.webm` (8s, 4 slides) + `packages-3d-orbit.webm` (2.3s) | 2 (2D + 3D) | Code facts 100% verified (`storedForm.ts` +75 connections, `stored-form → engine → generator → explorer`); **video defect**: `packages-3d-orbit.webm` was frozen because 3D HTML label pill swallowed `orbit` drag |
| 5. `scanner-tsqlt` | `tSQLt` (T-SQL) via `file://` Browser Page Scanner (mouse-only) | 222.2s | 18 | 4,336 | `tsqlt-walkthrough.webm` (6s, 3 slides) | 2 (`file://...?s=`, unshareable as-is) | 100% verified (`tSQLt.Private_SqlVersion.sfn.sql` → `tSQLt.Info.sfn.sql` + `InfoTests.class.sql` / `InstallAssemblyKeyTests.class.sql` / `RemoveAssemblyKeyTests.class.sql`); slight phrasing gloss on `Source → tSQLtCLR → Build` direction |

## 3D Shim Accounting

- Lanes 1, 2, 3, and 5 called `orbit`/`pan`/`zoom` **0 times**.
- Lane 4 called `orbit(45, 15)` and `orbit(45, -15)` starting at default `(640, 400)`. Because the sidebar occupies `x = 0..260`, `(640, 400)` landed directly on the HTML `.force-graph-label` pill `packages/stored-form`, which had `pointer-events: auto` and swallowed `pointerdown` without forwarding drag gestures to Three.js `OrbitControls` — leaving the camera frozen. This is both a real 3D product UX defect (humans dragging from a center label cannot orbit) and a harness default-coordinate bug (canvas center is `x ≈ 770`, not `640`).

## Prioritized Product Defects Observed (Disregarding Text-Hunger)

1. **Dead `World Map` tab in single-file scanner** (`evidence/01-scanner-world-map-dead-end.jpg`): Every Browser Scanner run clicked `World Map`, got flashed with a blinding white page inside the dark shell, and was told to run internal repo command `npm run live-docs:visualize -- --board <board.md>`.
2. **Book icon (`📖`) on cards erases card description instead of reading the file** (`evidence/04-book-icon-blanks-readme.jpg`): Clicking `📖` on `README.md` hid its summary and left a blank purple card, causing Lane 3 to abandon Local Map immediately.
3. **`Save Copy` + link sharing wall in Browser Scanner**: Both finished scanner runs (Lanes 1 and 5) guessed that `Save Copy` exports a `.fpk` file (never clicking it) and had no way to copy or share a working link to their scanned map.
4. **Opening views land zoomed too close & clipped** (`evidence/02-tsqlt-root-clipped-source.jpg`, `evidence/08-sidebar-context-covers-buttons.jpg`): Scanning `tSQLt` hid `Source` inside `> 8` off-screen; opening `CatalogItem.cs` via `live-docs link` clipped `ImageMockStorage.cs` at the right viewport border and caused a misread (`ImageBlobStorage.cs`); Back-button navigation returned zoomed in and clipped.
5. **Unanimous `Show Unsupported Files` clutter** (`evidence/02-tsqlt-root-clipped-source.jpg`, `evidence/03-eshop-stray-self-loop-and-nuget.jpg`): Every single scanner run manually unchecked `Show Unsupported Files` within its first 5 map clicks; even after unchecking it, `nuget.exe` remained visible.
6. **2D Flow sibling folder box collision** (`evidence/06-2d-flow-sibling-box-collision.jpg`): Expanding both `packages/stored-form` and `packages/engine` caused `packages/engine`'s bottom border to cut straight through `packages/stored-form`.
7. **2D Flow zoomed-out closed folder headers shrink below text floor** (`evidence/10-2d-flow-shrunk-folder-headers.png`): `Services`, `Controllers`, `Modules`, `Middleware` shrank to ~7–8px beside ~15px sibling cards.
8. **Sidebar `Context:` footer overlaps `TUNING` and `BLANK COPY` buttons** (`evidence/08-sidebar-context-covers-buttons.jpg`).
9. **World Map selection omitted from URL `?s=` + scattered road labels** (`evidence/05-world-map-scattered-labels.jpg`): Clicking a World Map node does not update `?s=`, so a shared link cannot open with a component card selected; `live-docs` callout labels (`from vscode-panel`, `to generator`) float far from their roads and overlap unrelated boxes.
10. **3D Local Map drag-on-label freeze, misleading file count, stale 2D transition, unlabeled 3D Flow** (`evidence/07-3d-label-blocks-orbit-and-count.jpg`, `evidence/09-3d-flow-unlabeled-clusters.jpg`): HTML labels block orbiting; footer reports `20 of 1,966 files shown` when 5 directory shells visibly render 1,747+ spheres; 2D→3D leaves 2D cards painted >1s after sidebar/dock switch; 3D Flow has zero cluster labels; stray floating rectangle artifact at top-right.
11. **Smaller polish nits**: Stray peach self-loop doodle on collapsed `README.md`/`winforms-wcf.md` corners (`evidence/03-eshop-stray-self-loop-and-nuget.jpg`), `tsconfig.base.json` wearing green `Test-backed` ring for `tests/tsconfig.json` (`evidence/04-book-icon-blanks-readme.jpg`), top path-to input clipping final letter (`Nothing connects to eShopModernizedMVCSolutio`), wrapped `...` button on narrow cards, and bright-Paper vs. dark-Graphite flash when switching between World Map and Local Map / Knowledge Center.
