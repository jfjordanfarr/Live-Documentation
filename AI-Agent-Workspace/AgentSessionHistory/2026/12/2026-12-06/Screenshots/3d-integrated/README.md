# Combined 3D Production Integration Evidence (2026-12-06)

Status: Historical visual evidence captured on 2026-12-06 at `1280×800` (ANGLE D3D12 RTX 3090) after integrating both winning 3D features onto `099d43b74` with all prototype query flags (`?veilStyle=`, `?veilBudget=`, `?veilFrost=`, `?drawnFiles=`, `?flowRoot=`) and losing prototype branches removed.

## Integrated features verified together

1. **3D Veiled Membranes (Part 1):**
   - Outside-in fair budget allocation (`allocatePictureUnits`) with `DRAWN_FILES = 4096` and deterministic file-count leaf ordering (zero symbol-count scrubbing jitter, zero top-level veiling cliff).
   - Front-face veiled shading (eliminating legacy `DoubleSide` latitude stripes) with Candidate B CPU-baked interior-dot marble `CanvasTexture` atlas derived strictly from `activePalette()`.
   - Independent **Membrane Frost** slider (`#tuning-force-veil-frost`, range `0.00–1.00`, step `0.05`, default `0.65`) wired under `3D Layout -> Appearance` without physics reheat (`aria-busy` remains `false`).
2. **3D Flow at `Context: Scan root` — Upgraded Leiden 2B (Part 2):**
   - Single shared pure engine `packages/engine/src/live-docs/communities.ts` imported by both the Explorer (`forceGraphScope.ts`) and the CLI (`npm run live-docs:inspect -- --communities`).
   - Deterministic multi-level Leiden refinement with connected-component enforcement, minimum Newman-Girvan modularity guard (`Q >= 0.15`), minimum component size (`12`), internal-centrality hub naming (zero directory stamps, zero `cluster001` IDs), coarsened recursive pops (~6–12 children, default max 10), and strictly zero 1-cell embryos.
   - Buoyant Kuiper-belt physics, nested directory chambers on large secondary islands, true wrapped-hull radius label clearance, rank-staggered priorities, and persistent wrap-back chips.

## Screenshots

| File | Repository & View | Palette | Verified visually |
| --- | --- | --- | --- |
| `repo-structure-marbles-graphite.png` | This repo (`1,876` files), 3D Structure Scan root, all 6 Display checkboxes | Graphite Vivid | `tests · 1,096`, `packages · 597`, `AI-Agent-Workspace · 223` open cleanly with zero gray blobs. |
| `repo-structure-marbles-paper.png` | This repo (`1,876` files), 3D Structure Scan root, all 6 Display checkboxes | Paper | Matched light-mode clarity with crisp blue/plum/magenta dots inside translucent glass chambers. |
| `repo-flow-leiden-graphite.png` | This repo (`945`-file main component), 3D Flow Scan root | Graphite Vivid | 8 emergent Leiden communities (`Q = 0.6794`) wired by bundled reference highways inside a symmetrical Kuiper belt, zero label collisions. |
| `repo-flow-leiden-paper.png` | This repo (`945`-file main component), 3D Flow Scan root | Paper | Clean light-mode emergent communities and warm-gray reference highways. |
| `repo-flow-popped-graphite.png` | This repo, clicked `graph.ts · 209` (`298 ms` pop) | Graphite Vivid | Popped into 9 coarsened sub-communities (0 1-cell embryos), naming `liveDocumentationConfig.ts · 47`, `graph.ts · 33`, `markdownLinks.ts · 29`, `cli.ts · 22`, `leaveOutModel.ts · 19`, `styles.css · 11`, plus dimmed `graph.ts` wrap-back chip. |
| `wsp-flow-leiden-marbles-graphite.png` | `websitepanel-trunk` (`3,965` files; `2,521` main component), 3D Flow Scan root | Graphite Vivid | 8 emergent Leiden communities (`Q = 0.6725`) including `WebsitePanelModuleBase.cs · 522` and `ecModuleBase.cs · 391`, all interior sub-chambers open cleanly at `DRAWN_FILES = 4096` (replacing prior flat gray balls). |
| `dnn-flow-leiden-marbles-graphite.png` | `dnn-platform` (`10,750` files; `3,871` main component), 3D Flow Scan root | Graphite Vivid | 8 emergent Leiden communities (`Q = 0.5285`) with Candidate B frosted-marble veiled chambers rendered seamlessly alongside open sub-clusters (`IFileInfo.cs · 501`, `mode/index.html · 261`) strictly within the `4,096`-dot budget. |
| `dnn-structure-marbles-graphite.png` | `dnn-platform` (`10,750` files), 3D Structure Scan root | Graphite Vivid | Outside-in fair budget + Candidate B frosted-marble veiled chambers inside `DNN Platform · 5,936` and `Dnn.AdminExperience · 2,588` (verified live `Membrane Frost` slider `0.65 -> 0.9 -> 0.15` with `aria-busy = false` and 0 console errors). |

## Measured Leiden Metrics & ARI Stability

| Repository | Total files | Main component | Communities | Modularity `Q` | Sub-community counts | 1-cell embryos | Compute time | ARI (shuffle) | ARI (1% edge drop, 5 trials) | ARI (5% edge drop, 5 trials) |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| Live-Documentation | 1,876 | 945 (3,139 edges) | 8 | 0.6794 | `[9, 8, 7, 10, 7, 8, 5, 4]` | 0 | 120.8 ms | 1.0000 | 0.8578 (`0.685..0.992`) | 0.7253 (`0.674..0.747`) |
| `websitepanel-trunk` | 3,965 | 2,521 (10,373 edges) | 8 | 0.6725 | `[8, 8, 10, 10, 9, 10, 9, 6]` | 0 | 120.3 ms | 1.0000 | 0.8275 (`0.713..0.880`) | 0.7747 (`0.715..0.834`) |
| `dnn-platform` | 10,750 | 3,871 (20,771 edges) | 8 | 0.5285 | `[10, 10, 10, 10, 9, 9, 9, 9]` | 0 | 225.5 ms | 1.0000 | 0.3870 (`0.316..0.557`) | 0.3577 (`0.250..0.460`) |
