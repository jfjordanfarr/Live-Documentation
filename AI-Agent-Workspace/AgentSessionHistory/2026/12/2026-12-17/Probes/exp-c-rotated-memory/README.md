# Experiment C: Rotated-pose 3D spatial memory & hover targeting (`1cc3ae95f`)

Tested 2026-12-17 against an immutable copy of shipped `Repo.html` (`2,095` files, built from `main` merge `1cc3ae95f`) using a fresh, zero-bleed blind mouse-only **GPT-6.3 Astra** operator (`session id: 01a284b0-4b68-79f2-a2ec-cd6cb18c98b8`, isolated `cwd` `/tmp/exp-c-visit`, search disabled, no shortcuts, `0` `/workspaces/` touches outside the prompt's own prohibition line) on **ANGLE D3D12 / NVIDIA GeForce RTX 3090**.

Experiment C directly addresses [Experiment B](../exp-b-spatial-memory/README.md)'s caveat that all four `Exp-B` hidden-label returns used the same un-orbited camera pose, and tests the quiet-isolate picking fix (`1cc3ae95f`) and `onTheWay` 3D hover corridor live under mouse-only control.

## 1. Blind visit (`exp-c-visit`, `22` actions, `2m15s`, `28,554` tokens)

- **Structure arrival (`001-start.png`):** All three landmarks (`tests · 1,147`, `packages · 699`, `scripts · 190`) were immediately visible with none missing, oversized, empty, or clipped.
- **Hover dependability (Flow, `500 ms` dwell per step):**
  - `003` `(277, 347)` missed `client` because the Flow layout was still settling immediately after clicking Flow (`002`).
  - Once settled: `004` `(362, 406)` pill highlighted → `005` `(489, 404)` left bubble rim **held** → `006` `(519, 406)` bubble interior **held** → `007` `(581, 485)` neighbor `localView` **cleanly transferred**. *"No tiny background dot stole the hover during the settled sequence."*
- **Task completion:** Expanded `client` → `client / graph-search` and opened `packages/explorer/src/client/search/search-bar.ts` in the reader (`023`). Correctly inferred solid pills with single counts = pure folders vs. dashed pills with branching icon and fractions = mixed communities (while noting the bubbles themselves look similar and fractions are unexplained).
- **Drag intent & mode error** *(prompt explicitly asked operator to orbit at least once to build a 3D mental model)*: **`0` intended pans, `4` intended orbits** (`+42.98°`, `+43.99°` horizontal ≈ `+87°`, plus `36.21°` pitch), **`1` mode error** (`008` left-drag expecting orbit → panned `377 px`, `009` recovery pan).
- **Top 3 defects reported cold:**
  1. **Moving targets waste clicks during settle/camera shift** (first `client` hover missed at `003`, first `graph-search` click missed, first `search-bar.ts` double-click missed at `022` before camera finished shifting).
  2. **Undiscoverable navigation model** (ordinary left-drag pans; right-drag orbits with no obvious persistent cue).
  3. **Similar blue-green bubble silhouettes in dense Flow regions** (recognition relies heavily on neighboring landmarks and pill shapes).

## 2. Rotated hidden-label returns (`01a284b0`, `0` drags, `0` zooms)

Both returns opened a fresh `Repo.html` copy in `3D Flow`, waited for `aria-busy="false"`, applied a closed-loop real right-drag orbit (`rotateSpeed = 0.6`), and hid all `.force-graph-label`, `.force-graph-focus-label`, `.force-graph-focus`, and `.force-graph-leaders` elements before frame `001-start.png`.

| Trial | Requested / applied yaw | Seen during visit? | Predicted `(x, y)` | Revealed `client (82/125)` pill center | Offset (`dx`, total, `% diag`) | Nearest isolate to click | Result | Duration / tokens |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **`Exp-C-ret1`** | `+55°` / **`+54.81°`** | Interpolated (between `0°` and `+87°`) | **`(745, 358)`** (sector 4) | `(745, 299)` (`111×23`) | `dx = 0 px`, `59 px` (`3.9%`) | `TelemetryWorker.cs` at `(737, 355)` (**`9 px` away!**) | **Direct first-click hit** — expanded `client` | `28 s` / `34,082` |
| **`Exp-C-ret2`** | `-75°` / **`-74.46°`** | **Unseen** (opposite side, `129.3°` from `ret1`) | **`(498, 388)`** (sector 4) | `(500, 328)` (`111×23`) | `dx = 2 px`, `60 px` (`4.0%`) | `ConstantCondition.cs` at `(517, 405)` (`25 px` away) | **Direct first-click hit** — expanded `client` | `23 s` / `38,314` |

*(Combined with `Exp-B`'s `4/4` un-orbited returns, that is **`6/6` direct first-click blind hidden-label hits**.)*

### Honest caveats & subtle findings

- **Sample size:** `n = 1` operator across `2` rotated angles (`+54.81°` and `-74.46°`).
- **Coordinate shift asymmetry:** At `+54.81°`, `client`'s bubble swung **`~231 px`** across the screen (`(519, 406) → (745, 358)`) while `tests + engine` swung to `(363, 383)` — ruling out raw 2D pixel memory. At `-74.46°`, `client`'s 2D projection sat closer (`~28 px`) to its `0°` visit position `(519, 406)` while its entire surrounding constellation inverted (`tests + engine` moved to `(689, 365)`, `localView` to `(439, 425)`, `views` to `(700, 317)`), and the operator's pre-reveal rationale explicitly named the rotated constellation (*"opposite the pink-capped group"*).
- **Quiet-isolate picking proved under fire:** In `Exp-C-ret1`, an unreferenced Kuiper-belt isolate (`TelemetryWorker.cs`) sat **`9 px`** from `(745, 358)`. Prior to `1cc3ae95f` (`MIN_SPATIAL_HIT_RADIUS = 14`), that isolate would have stolen the click instead of expanding `client`.
- **Actionable next UI target:** Defect #1 (moving targets right after clicking Flow or expanding a cluster) and Defect #3 (similar blue-green Flow silhouettes relying on neighboring landmarks) remain our highest-leverage 3D UX improvements alongside `Exp-C`'s `0` pan / `4` orbit drag note when a task calls for 3D exploration.

## Evidence strips (`1920×400`, hidden → revealed → clicked)

- **`+54.81°` interpolated return:** ![Exp-C +54.81° hidden, revealed, clicked](exp-c-pos55-strip.jpg)
- **`-74.46°` unseen opposite-side return:** ![Exp-C -74.46° hidden, revealed, clicked](exp-c-neg74-strip.jpg)
