# 3D Local Map — Flow Mode at `Context: Scan root` (Visual Comparison)

**Status:** Historical prototype evidence (2026-12-06, Wave 1 comparison branch)  
**Viewport:** `1280×800` (canvas `1019×750` beside sidebar), headless Chromium via `scripts/browser-lane.mjs`  
**Switch:** `?flowRoot=before|2a|2b|2c` (or `globalThis.__flowRootMode`); default `"before"` and all pinned / Structure views remain untouched.

---

## Why This Prototype Exists

In the owner's 2026-12-06 Turn 1 screenshot (`Context: Scan root`, 3D Local Map **Flow**, `0 hops`, all 6 Display checkboxes checked), four defects compounded into *"the nearly-no-structure-to-speak-of flow mode"*:

1. **Flat confetti packing:** Wrapped emergent groups passed `directory = undefined`, skipping `bubbleOf` internal chambers and dumping ~1,500–2,500 files flat into one dense ball.
2. **Speck halo blowout:** Uniform electrostatic charge (`160`) on 159–843 disconnected specks pushed them out to `R = 1,000–2,400`, forcing auto-fit framing so far back that the entire main codebase shrank to a ~76–78 px marble (~10% viewport height).
3. **Zero labels at rest:** Unpinned seeds sat at `basePriority = 5` and `positionNames()` measured the single hidden seed *file* radius (~5 u) instead of the wrapped body's hull radius (~130–260 u), suppressing every rest label.
4. **Zero wires in Flow:** Disconnected components have no cross-component edges by definition, so Flow — whose purpose is showing how parts of the codebase connect — opened with zero wires.

All three prototypes respect every standing owner constraint: **no hand-placed island coordinates** (everything emerges from conservative `SpatialField` forces with buoyant charge/gravity stratification `q_main / g_main < q_speck / g_speck`), **no separate orphan shelf**, **no assumed hues** (all semantic colors from `palette.ts`), **no new permanent Tuning dropdowns**, and full interactive click-to-pop integrity.

---

## The Three Prototype Options

- **Option 2A — Top-level connected Flow shells wired by real reference bundles (`?flowRoot=2a`):**  
  Opens the main connected component one macro level into top-level directory shells (automatically unwrapping monolithic `>= 80%` single-root wrappers with `>= 2` subdirectories, such as `Sources/` in `websitepanel-trunk`, which holds 99.9% of its main component), reusing Flow's existing `shellPicture` bundling machinery (extended with optional `includeDocuments` so related docs stay honestly grouped when enabled). Macro shells are wired by real bundled reference counts; disconnected islands and lone files float in a symmetric surrounding Kuiper belt without shrinking the main codebase. Clicking any macro shell pops it in place into its sub-shells and wired files with a wrap-back chip.
- **Option 2B — Pure emergent connection communities wired by reference bundles (`?flowRoot=2b`):**  
  Partitions the main connected component purely from its weighted reference graph via deterministic multi-level Louvain modularity optimization (`w = 1 + log2(count)`, coarsening by modularity gain into 5–8 macro communities, **zero directory boundaries**). Each macro community packs its own level-1 Louvain sub-communities as internal chambers and wires to peer communities by real bundled references. Clicking any community pops it into its sub-communities and cross-wired bundles (with a wrap-back chip); clicking a sub-community releases its individual files.
- **Option 2C — Repaired Archipelago (`?flowRoot=2c`):**  
  Keeps 1 island per disconnected component while fixing the layout, chambering, framing, and labeling defects: multi-file islands pack with nested `bubbleOf` directory chambers instead of flat confetti; `positionNames()` measures true wrapped hull radii and ranks the main body + largest islands at rest; buoyant Kuiper-belt physics keeps 159–825 specks in a symmetric surrounding halo while the main body fills ~55–58% of viewport height.  
  *Candid caveat:* Because disconnected components have zero inter-component edges by definition, **Option 2C still draws 0 wires at Scan root** until the user clicks into the main island.

---

## Matched Metrics

*Note on settle times:* Wall-clock `Settle (ms)` was measured under headless Chromium (SwiftShader software WebGL) alongside parallel sibling builders on the same host, and includes initial chamber packing + camera settle; `Substeps` reports deterministic physics evaluations (`0` when the initial buoyant seed was already within stillness tolerance). `Visible bodies` counts unique rendered bodies in the viewport (`wrappers + free spheres`, without double-counting wrapped seeds in `Before`). `Main fill` measures the projected bounding span of the main connected mass across the `1019×750` canvas.

### 1. This Repository (`1,842` files, `265` related docs) — All 6 Display Checkboxes Checked

| Variant | Palette | Visible Bodies (Shells / Wrap / Free) | Bundled Wires | Labels at Rest (Overlaps) | Settle (ms) / Substeps | Main Mass Fill (%H / %W, px) |
| --- | --- | --- | --- | --- | --- | --- |
| **Before** | Graphite Vivid | `159` (`0` / `78` / `159`*) | `0` | `0` (`0`) | `6,706 ms` / `183` | `10.4%` / `7.6%` (`78×78`) |
| **Option 2A** | Graphite Vivid | `168` (`8` / `85` / `83`) | `24` | `4` (`0`) | `10,999 ms` / `342` | `56.3%` / `32.1%` (`327×423`) |
| **Option 2B** | Graphite Vivid | `166` (`8` / `85` / `81`) | `62` | `7` (`0`) | `11,768 ms` / `436` | `58.9%` / `38.0%` (`387×442`) |
| **Option 2C** | Graphite Vivid | `159` (`0` / `78` / `81`) | `0` | `2` (`0`) | `3,739 ms` / `0` | `56.1%` / `41.3%` (`421×421`) |
| **Before** | Paper | `159` (`0` / `78` / `159`*) | `0` | `0` (`0`) | `6,744 ms` / `183` | `10.4%` / `7.6%` (`78×78`) |
| **Option 2A** | Paper | `168` (`8` / `85` / `83`) | `24` | `4` (`0`) | `9,111 ms` / `342` | `56.3%` / `32.1%` (`327×423`) |
| **Option 2B** | Paper | `166` (`8` / `85` / `81`) | `62` | `7` (`0`) | `11,838 ms` / `436` | `58.9%` / `38.0%` (`387×442`) |
| **Option 2C** | Paper | `159` (`0` / `78` / `81`) | `0` | `2` (`0`) | `3,353 ms` / `0` | `55.9%` / `41.1%` (`419×419`) |

*\*In `Before`, all 78 wrapped groups also render a center seed sphere inside `Spatial nodes` (`78 + 81 = 159` total bodies).*

### 2. This Repository — Default Display Filters (`Show Related Docs` & `Show Citing Docs` Unchecked)

| Variant | Palette | Visible Bodies (Shells / Wrap / Free) | Bundled Wires | Labels at Rest (Overlaps) | Settle (ms) / Substeps | Main Mass Fill (%H / %W, px) |
| --- | --- | --- | --- | --- | --- | --- |
| **Option 2A** | Graphite Vivid | `281` (`4` / `99` / `182`) | `5` | `10` (`0`) | `7,236 ms` / `242` | `58.2%` / `28.4%` (`289×437`) |
| **Option 2B** | Graphite Vivid | `285` (`8` / `103` / `182`) | `19` | `10` (`0`) | `15,626 ms` / `475` | `41.8%` / `36.8%` (`375×313`) |
| **Option 2C** | Graphite Vivid | `278` (`0` / `96` / `182`) | `0` | `6` (`0`) | `4,539 ms` / `117` | `55.0%` / `40.5%` (`413×413`) |

### 3. `websitepanel-trunk` (`3,965` files, `3,480` after default `Show Assets` off)

| Variant | Palette | Visible Bodies (Shells / Wrap / Free) | Bundled Wires | Labels at Rest (Overlaps) | Settle (ms) / Substeps | Main Mass Fill (%H / %W, px) |
| --- | --- | --- | --- | --- | --- | --- |
| **Before** | Graphite Vivid | `843` (`0` / `18` / `843`*) | `0` | `0` (`0`) | `12,846 ms` / `196` | `10.1%` / `7.4%` (`76×76`) |
| **Option 2A** | Graphite Vivid | `897` (`41` / `58` / `839`) | `100` | `7` (`0`) | `14,425 ms` / `330` | `41.0%` / `33.5%` (`341×307`) |
| **Option 2B** | Graphite Vivid | `849` (`8` / `25` / `824`) | `28` | `9` (`0`) | `11,956 ms` / `260` | `49.9%` / `47.3%` (`482×374`) |
| **Option 2C** | Graphite Vivid | `843` (`0` / `18` / `825`) | `0` | `2` (`0`) | `5,833 ms` / `0` | `57.5%` / `42.3%` (`431×431`) |
| **Option 2A** | Paper | `897` (`41` / `58` / `839`) | `100` | `7` (`0`) | `15,660 ms` / `330` | `41.0%` / `33.5%` (`341×307`) |
| **Option 2B** | Paper | `849` (`8` / `25` / `824`) | `28` | `9` (`0`) | `11,101 ms` / `260` | `49.9%` / `47.3%` (`482×374`) |

### 4. Click-Through Verification (This Repository, All 6 Display Checkboxes, Graphite Vivid)

| Variant | Clicked Body | Settle After Click | Visible Bodies (Shells / Free) | Bundled Wires | Labels Placed (Overlaps) | Observed Result |
| --- | --- | --- | --- | --- | --- | --- |
| **Option 2A** | `packages · 586` | `3,684 ms` | `171` (`11` / `83`) | `45` (up from `24`) | `5` (`0`) | Opens cleanly into `explorer · 320`, `engine · 237`, `generator`, `stored-form` + `packages` wrap-back chip, wired cleanly to `tests`, `scripts`, `AI-Agent-Workspace`. |
| **Option 2B** | `document.ts · 267` | `14,506 ms` | `197` (`39` / `81`) | `200` (up from `62`) | `12` (`0`) | Opens cleanly into nested Louvain sub-communities (`pool.ts · 26`, `index.html · 8`, `copies.ts · 2`, etc.) wired across the remaining 7 macro clusters while keeping the full constellation inside the viewport. |

---

## Option 2B: Label Derivation & Measured Stability

**How labels are derived:**  
Each emergent community selects its **highest weighted-degree source file** inside the community (excluding documents and directory hubs; ties broken deterministically by path id). If two communities share a hub basename (e.g. `client/types.ts` vs `shared/types.ts`), `uniqueHubNames()` appends the shortest disambiguating trailing folder prefix. The tooltip also exposes informational dominant-folder metadata (`dominantDirectory` / `dominantShare`) when a folder holds `>= 50%` of members, without ever feeding directory paths into the clustering algorithm.

**Measured stability across input ordering, small edits, and Display filter toggles** (measured via Adjusted Rand Index `ARI` over shared files and hub-name retention, 5 deterministic perturbation seeds each):

| Graph | Communities (Runtime) | Input-Order Shuffle ARI | Drop 1% Edges Mean ARI (Min) / Hub Retention | Drop 5% Edges Mean ARI (Min) / Hub Retention |
| --- | --- | --- | --- | --- |
| This repo (All 6 filters, 1,672 main) | `8` (`73.2 ms`) | `1.0000` (`100%` identical) | `0.844` (`0.682`) / `88%` | `0.647` (`0.546`) / `58%` |
| This repo (Default filters, 943 main) | `8` (`29.6 ms`) | `1.0000` (`100%` identical) | `0.848` (`0.748`) / `78%` | `0.715` (`0.658`) / `63%` |
| This repo (No tests, no docs, 432 main) | `8` (`11.9 ms`) | `1.0000` (`100%` identical) | `0.880` (`0.795`) / `88%` | `0.692` (`0.636`) / `70%` |
| `websitepanel-trunk` (Default, 2,521 main) | `8` (`67.3 ms`) | `1.0000` (`100%` identical) | `0.865` (`0.841`) / `88%` | `0.772` (`0.733`) / `83%` |

**Filter-toggle boundary stability (this repo, shared files):**
- All 6 filters ↔ Default filters (toggling docs/assets): **`ARI = 0.741`**
- Default filters ↔ No Tests: **`ARI = 0.629`**

*Honest takeaway:* Option 2B is 100% deterministic (`ARI = 1.0000` across shuffles) and fast (`12–73 ms`), and holds reasonably well under 1% edits (`ARI = 0.84–0.88`). However, unlike Option 2A's directory shells (which keep `100%` stable names and boundaries across edits and filter toggles), Louvain boundaries and hub names shift noticeably under 5% edits (`ARI = 0.65–0.77`, `58–83%` hub retention) and when toggling Display filters (`ARI = 0.63–0.74`).

---

## Side-by-Side Screenshots

### This Repository — All 6 Display Checkboxes (Graphite Vivid)

| Before | Option 2A (Top-Level Shells) | Option 2B (Emergent Communities) | Option 2C (Repaired Archipelago) |
| :---: | :---: | :---: | :---: |
| ![Before](repo-all6-before-graphite.png) | ![2A](repo-all6-2a-graphite.png) | ![2B](repo-all6-2b-graphite.png) | ![2C](repo-all6-2c-graphite.png) |

### This Repository — All 6 Display Checkboxes (Paper)

| Before | Option 2A (Top-Level Shells) | Option 2B (Emergent Communities) | Option 2C (Repaired Archipelago) |
| :---: | :---: | :---: | :---: |
| ![Before Paper](repo-all6-before-paper.png) | ![2A Paper](repo-all6-2a-paper.png) | ![2B Paper](repo-all6-2b-paper.png) | ![2C Paper](repo-all6-2c-paper.png) |

### This Repository — Default Display Filters (Graphite Vivid)

| Option 2A | Option 2B | Option 2C |
| :---: | :---: | :---: |
| ![Default 2A](repo-default-2a-graphite.png) | ![Default 2B](repo-default-2b-graphite.png) | ![Default 2C](repo-default-2c-graphite.png) |

### `websitepanel-trunk` (`3,965` files) — Graphite Vivid

| Before | Option 2A (Auto-Unwrapped `Sources/`) | Option 2B (8 Emergent Communities) | Option 2C (Repaired Archipelago) |
| :---: | :---: | :---: | :---: |
| ![WSP Before](wsp-before-graphite.png) | ![WSP 2A](wsp-2a-graphite.png) | ![WSP 2B](wsp-2b-graphite.png) | ![WSP 2C](wsp-2c-graphite.png) |

### `websitepanel-trunk` — Paper (Top Two)

| Option 2A (Paper) | Option 2B (Paper) |
| :---: | :---: |
| ![WSP 2A Paper](wsp-2a-paper.png) | ![WSP 2B Paper](wsp-2b-paper.png) |

### Click-Through Verification (This Repository, All 6 Filters, Graphite Vivid)

| Option 2A after clicking `packages · 586` | Option 2B after clicking `document.ts · 267` |
| :---: | :---: |
| ![2A Click-through](repo-all6-2a-clickthrough-graphite.png) | ![2B Click-through](repo-all6-2b-clickthrough-graphite.png) |

---

## Candid Visual Critique & Recommendation

### What Our Eyes Actually See Across All 19 Shots

1. **Option 2A (Top-Level Connected Flow Shells):**
   - **Strengths:** Immediately intelligible in 1 second to both a newcomer and a non-software reader (`packages · 586`, `tests · 653`, `AI-Agent-Workspace · 218`, `.mdmd · 18` on this repo; `WebsitePanel.WebPortal · 1,722`, `WebsitePanel.Providers.Base · 180`, `WebsitePanel.EnterpriseServer · 164`, `WebsitePanel.EnterpriseServer.Base · 103`, `WebsitePanel.Server · 41` on `websitepanel-trunk`). Reuses Flow's exact shell-bundling vocabulary (`shellPicture`, `popShell`, `wrap-back` chips), keeps 100% stable boundaries across edits and Display filter toggles, and clicks through into `explorer · 320` + `engine · 237` in 3.7 s with crisp wires.
   - **Weaknesses:** Inherits the repository's directory skew. On `websitepanel-trunk`, `WebsitePanel.WebPortal` still holds `1,722` files in one giant bubble beside 40 smaller project shells (though the 6 main server/provider pillars and their 100 bundled wires still read clearly). On this repo with All 6 filters, `scripts · 176` tucked into the center behind `.mdmd · 18` and lost its rest label on the final framing (though it appears immediately on hover or with Default filters).

2. **Option 2B (Pure Emergent Connection Communities):**
   - **Strengths:** Visually the most dramatic **Flow-native** picture — *especially* on monolithic real-world repos like `websitepanel-trunk`, where it slices the 1,722-file `WebPortal` monolith cleanly across project boundaries into 8 balanced, richly wired functional verticals (`WebsitePanelModuleBase.cs · 505`, `WebsitePanelControlBase.cs · 373`, `ecStorehouseProxy.cs · 373`, `CollapsiblePanel.ascx · 327`, `ServersProxy.cs · 282`, `ResultObject.cs · 236`, `UserInfo.cs · 215`, `WebServerProxy.cs · 210` — all 8 labeled with zero overlaps!). On this repo it exposes true architectural clusters (`types.ts`, `document.ts`, `judgments.ts`, `coreTypes.ts`, `storedForm.ts`, `controller.ts`) wired by 62 bundled beams, and truly honors Flow's identity as distinct from Structure's directory tree.
   - **Weaknesses:** Hub filenames (`storedForm.ts · 208`, `ecStorehouseProxy.cs · 373`) are less immediately self-explanatory to a newcomer than folder names (`packages · 586`, `WebsitePanel.EnterpriseServer · 164`). Clicking a community releases ~30 fine sub-communities and 200 wires at once (busier and slower to settle: `14.5 s` vs `3.7 s` in 2A), and communities shift across 5% code edits (`ARI = 0.65–0.77`) and Display filter toggles (`ARI = 0.63–0.74`).

3. **Option 2C (Repaired Archipelago):**
   - **Strengths:** Fastest (`3.4–5.8 s`), cleanest silhouette, zero clutter, gorgeous nested directory chambers and symmetric Kuiper belt (`local-storage.ts · 1,672` and `ES.cs · 2,521` look like astronomical specimens).
   - **Fatal weakness for Flow mode:** Still shows **zero wires** at Scan root, and names the entire 1,672-file repository after one arbitrary highest-degree file (`local-storage.ts · 1,672` or `ES.cs · 2,521`), giving the viewer zero sense of how subsystems depend on one another until they click in.

### Recommendation

**Recommend Option 2A as the default Scan-root Flow landing** — with a strong case to show the owner **2A and 2B side by side** before deciding:
- **2A wins on *"A person can see it"* and *"As simple as possible, and no simpler"*:** zero new clustering engine, zero label-drift surprises across filter toggles or commits, instant comprehension by non-engineers (`packages`, `tests`, `EnterpriseServer`, `WebPortal`), crisp 3.7 s drill-down, and real macro dependency wires on frame 1.
- **2B is the genuine revelation on monolithic repos (`websitepanel-trunk`)** where directory boundaries hide the real architectural seams inside a 1,722-file folder — if the owner values Flow being 100% independent of the filesystem tree over folder-name familiarity and filter stability, 2B is ready to ship with one refinement (coarsening popped sub-communities to top ~8–12 rather than 31 so click-through stays as crisp as 2A).
- Regardless of whether 2A or 2B wins, **carry forward the three shared fixes proven across all three options:** (1) buoyant Kuiper-belt physics (`q_main / g_main < q_speck / g_speck`), (2) nested `bubbleOf` chambers for wrapped multi-file islands, and (3) true wrapped-hull radius measurement + rank-staggered priorities in `positionNames()`.
