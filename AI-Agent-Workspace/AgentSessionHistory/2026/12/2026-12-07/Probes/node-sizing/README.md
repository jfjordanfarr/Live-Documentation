# 3D Local Map Node Sizing Probe (Public Surface + File Bytes)

**Status:** Current probe evidence (2026-12-07).  
**Scope:** Comparing 3D Local Map file-sphere sizing curves across four real repositories (`Live-Documentation`, `websitepanel-trunk`, `dnn-platform`, `eshop-modernizing`) with matched Playwright/WebGL screenshots.

## Question

Baseline 3D file volume is `(1 + symbols)^symbolScale` (radius `4 * cbrt(1 + symbols)` at default `nodeSize = 4`, `symbolScale = 1`). Directory hubs and `related-doc` nodes remain fixed at volume `4` (radius `4 * cbrt(4) ≈ 6.35`).

Two structural blind spots appear when sizing by public symbols alone:

1. **Zero-symbol heavy files vanish.** Unsupported files (rendered as hollow dark-center outlined spheres) and binaries/assets (`.dll`, `.wasm`, `.mdf`, `.snap`, `.xml`) expose 0 symbols and render at minimum radius `4.0` regardless of whether they are 40 bytes or 26 MB.
2. **Dense low-surface implementation files look tiny beside narrow wrappers.** For example, `forceGraphView.ts` (230.9 KB, 6 exported symbols) renders at radius `7.7` while much smaller helper modules with more exports tower around it.

## Corpus Normalization Finding: Positive-Only Medians

Across real repositories with substantial assets or unsupported files (`eshop-modernizing`, `bugnet`, `blogengine`), more than half of all files expose `0` public symbols. Taking `median(allFiles.symbols)` collapses `medianSymbols` to `0`.

Computing medians over strictly positive values (`symbols > 0` for `medianSymbols`, `fileBytes > 0` for `medianBytes`, excluding directory hubs, shells, and `related-doc` nodes) stays stable across every surveyed repository:

| Repository | Files | Unsupported | Assets | `medianSymbols` (`> 0`) | `medianBytes` (`> 0`) | Largest file |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| `Live-Documentation` | 1,880 | 33 | 18 | 3 | 2.7 KB | `tree-sitter-c-sharp.wasm` (7.01 MB) |
| `websitepanel-trunk` | 3,965 | 675 | 485 | 6 | 3.6 KB | `Microsoft.SharePoint.dll` (8.83 MB) |
| `dnn-platform` | 10,750 | 1,632 | 2,063 | 4 | 1.3 KB | `ui.test.js.snap` (7.16 MB) |
| `eshop-modernizing` | 1,291 | 266 | 401 | 4 | 5.6 KB | Kindle `.mobi` (26.43 MB) |

Corpus medians are computed once over the unfiltered graph (`graph.nodes`) so sphere sizes never shift as a reader pins, changes hop count, or toggles filters. Scans without `fileBytes` (legacy Live Docs or historical snapshots) omit `medianBytes` and fall back exactly to `(1 + symbols)^symbolScale`.

## Candidate Curves

With $z_s = \log_2(1 + \text{symbols} / m_s)$ and $z_b = \log_2(1 + \text{bytes} / m_b)$, each curve produces a radius multiplier $M \ge 1$ (radius $= \text{nodeSize} \cdot M$, volume $= M^{3 \cdot \text{symbolScale}}$):

- **(A) Surface only (baseline):** $M = (1 + \text{symbols})^{1/3}$
- **(B1) Pure bytes — Hill `[0, 1]` rational (numerical check):** $u = r/(1+r)$, $M = 1 + 4 u^2$ (evaluated numerically; eliminated before screenshot pass because it flattens everything from 79 KB to 8.83 MB into radius 18.6–20.0 while bloating p90 ordinary files)
- **(B2) Pure bytes — median-normalized $\log_2$:** $M = 1 + 0.62 \, z_b$
- **(C) Weighted 50/50 — $\log_2$ average:** $M = 1 + 0.62 \, (0.5 \, z_s + 0.5 \, z_b)$
- **(D1) Envelope $L_3$ — linear $\log_2$:** $z = (z_s^3 + z_b^3)^{1/3}$, $M = 1 + 0.52 \, z$
- **(D2) Envelope $L_3$ — power-tail + soft ceiling:** $z = (z_s^3 + z_b^3)^{1/3}$, $\text{raw} = 0.42 \, z^{1.25}$, $M = 1 + 14 \tanh(\text{raw} / 14)$ (asymptotic ceiling $15 \times \text{nodeSize} = 60$ units)

## Real-Repository Radius Distributions (`nodeSize = 4`, `symbolScale = 1`)

Directory hub / `related-doc` reference radius: **6.35**.

### `Live-Documentation` (`n = 1,880`, `medSym = 3`, `medBytes = 2.7 KB`)

| Curve | p10 | p50 | p90 | p99 | max | code p50 | unsup p90 | unsup max | asset max |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| (A) Surface only | 4.0 | 5.0 | 8.6 | 13.6 | 31.6 | 5.8 | 4.0 | 4.0 | 4.0 |
| (B1) Bytes Hill `[0,1]` | 4.0 | 8.0 | 16.6 | 19.1 | 20.0 | 4.9 | 12.0 | 15.0 | 20.0 |
| (B2) Pure bytes log2 | 4.2 | 6.5 | 11.8 | 16.9 | 32.2 | 5.0 | 8.4 | 10.3 | 32.2 |
| (C) Weighted 50/50 | 4.6 | 6.1 | 9.5 | 13.9 | 18.8 | 5.8 | 6.2 | 7.2 | 18.1 |
| (D1) Envelope linear | 4.9 | 7.0 | 11.2 | 16.0 | 27.7 | 6.2 | 7.7 | 9.3 | 27.7 |
| **(D2) Envelope tanh** | **4.6** | **6.6** | **11.8** | **18.6** | **35.1** | **5.8** | **7.4** | **9.4** | **35.1** |

Landmarks (`Live-Documentation`):

| File | Kind | Symbols | Bytes | (A) | (B1) | (B2) | (C) | (D1) | **(D2)** |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `tree-sitter-c-sharp.wasm` | asset | 0 | 7.01 MB | 4.0 | 20.0 | 32.2 | 18.1 | 27.7 | **35.1** |
| `forceGraphView.ts` | impl | 6 | 230.9 KB | 7.7 | 19.6 | 20.0 | 13.9 | 17.5 | **20.8** |
| `types.ts` | impl | 57 | 39.0 KB | 15.5 | 18.0 | 13.8 | 14.3 | 14.9 | **17.0** |
| `storedForm.ts` | impl | 48 | 100.6 KB | 14.6 | 19.2 | 17.0 | 15.6 | 16.4 | **19.3** |
| `windows.yml` | unsup | 0 | 13.2 KB | 4.0 | 15.0 | 10.3 | 7.2 | 9.3 | **9.4** |
| `powershell-ast.json` | impl | 492 | 60.7 KB | 31.6 | 18.7 | 15.3 | 18.8 | 20.4 | **25.2** |

### `websitepanel-trunk` (`n = 3,965`, `medSym = 6`, `medBytes = 3.6 KB`)

| Curve | p10 | p50 | p90 | p99 | max | code p50 | unsup p90 | unsup max | asset max |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| (A) Surface only | 4.0 | 6.3 | 11.2 | 20.5 | 75.4 | 7.3 | 4.0 | 4.0 | 4.0 |
| (B1) Bytes Hill `[0,1]` | 4.4 | 8.0 | 12.8 | 19.4 | 20.0 | 7.3 | 12.0 | 19.9 | 20.0 |
| (B2) Pure bytes log2 | 4.6 | 6.5 | 8.8 | 18.0 | 32.0 | 6.2 | 8.4 | 26.0 | 32.0 |
| (C) Weighted 50/50 | 4.4 | 5.9 | 9.0 | 15.2 | 27.9 | 6.3 | 6.2 | 15.0 | 18.0 |
| (D1) Envelope linear | 4.7 | 6.8 | 9.6 | 17.8 | 29.4 | 6.6 | 7.7 | 22.5 | 27.5 |
| **(D2) Envelope tanh** | **4.4** | **6.4** | **9.8** | **21.4** | **37.3** | **6.2** | **7.4** | **28.1** | **34.9** |

Landmarks (`websitepanel-trunk`):

| File | Kind | Symbols | Bytes | (A) | (B1) | (B2) | (C) | (D1) | **(D2)** |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `Microsoft.SharePoint.dll` | asset | 0 | 8.83 MB | 4.0 | 20.0 | 32.0 | 18.0 | 27.5 | **34.9** |
| `Microsoft.ReportViewer.Common.dll` | asset | 0 | 3.46 MB | 4.0 | 20.0 | 28.6 | 16.3 | 24.6 | **31.1** |
| `CRMProxy.cs` | impl | 6,690 | 2.07 MB | 75.4 | 19.9 | 26.8 | 27.9 | 29.4 | **37.3** |
| `Resources.xml` | unsup | 0 | 1.69 MB | 4.0 | 19.9 | 26.0 | 15.0 | 22.5 | **28.1** |
| `Merak.vb` | unsup | 0 | 79.2 KB | 4.0 | 18.6 | 15.2 | 9.6 | 13.4 | **14.9** |

### `dnn-platform` (`n = 10,750`, `medSym = 4`, `medBytes = 1.3 KB`)

| Curve | p10 | p50 | p90 | p99 | max | code p50 | unsup p90 | unsup max | asset max |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| (A) Surface only | 4.0 | 5.0 | 8.9 | 14.1 | 32.3 | 5.8 | 4.0 | 4.0 | 4.0 |
| (B1) Bytes Hill `[0,1]` | 4.3 | 8.0 | 16.8 | 19.5 | 20.0 | 9.9 | 17.0 | 20.0 | 20.0 |
| (B2) Pure bytes log2 | 4.5 | 6.5 | 12.1 | 18.9 | 34.8 | 7.3 | 12.3 | 34.8 | 34.7 |
| (C) Weighted 50/50 | 4.3 | 5.9 | 9.6 | 14.4 | 21.4 | 6.6 | 8.2 | 19.4 | 19.3 |
| (D1) Envelope linear | 4.5 | 6.5 | 11.3 | 17.1 | 29.8 | 7.3 | 11.0 | 29.8 | 29.7 |
| **(D2) Envelope tanh** | **4.3** | **6.1** | **12.0** | **20.3** | **37.8** | **7.0** | **11.6** | **37.8** | **37.7** |

Landmarks (`dnn-platform`):

| File | Kind | Symbols | Bytes | (A) | (B1) | (B2) | (C) | (D1) | **(D2)** |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `ui.test.js.snap` | unsup | 0 | 7.16 MB | 4.0 | 20.0 | 34.8 | 19.4 | 29.8 | **37.8** |
| `DNN_510_Test.mdf` | asset | 0 | 7.00 MB | 4.0 | 20.0 | 34.7 | 19.3 | 29.7 | **37.7** |
| `DotNetConfig.xsd` | unsup | 0 | 3.44 MB | 4.0 | 20.0 | 32.2 | 18.1 | 27.6 | **35.1** |
| `tsWorker.js` | impl | 0 | 3.33 MB | 4.0 | 20.0 | 32.0 | 18.0 | 27.5 | **34.9** |
| `DataProvider.cs` | impl | 524 | 173.5 KB | 32.3 | 19.8 | 21.4 | 21.4 | 22.4 | **28.0** |
| `Constants.cs` | test | 346 | 24.4 KB | 28.1 | 18.4 | 14.6 | 17.3 | 18.6 | **22.5** |

### `eshop-modernizing` (`n = 1,291`, `medSym = 4`, `medBytes = 5.6 KB`)

| Curve | p10 | p50 | p90 | p99 | max | code p50 | unsup p90 | unsup max | asset max |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| (A) Surface only | 4.0 | 4.0 | 8.0 | 17.9 | 58.2 | 5.0 | 4.0 | 4.0 | 4.0 |
| (B1) Bytes Hill `[0,1]` | 4.1 | 8.0 | 19.2 | 20.0 | 20.0 | 6.6 | 19.4 | 19.7 | 20.0 |
| (B2) Pure bytes log2 | 4.3 | 6.5 | 17.2 | 27.9 | 34.4 | 5.8 | 18.4 | 21.3 | 34.4 |
| (C) Weighted 50/50 | 4.2 | 6.3 | 11.0 | 16.9 | 24.5 | 6.2 | 11.2 | 12.6 | 19.2 |
| (D1) Envelope linear | 4.3 | 7.4 | 15.2 | 24.7 | 29.5 | 7.0 | 16.1 | 18.5 | 29.5 |
| **(D2) Envelope tanh** | **4.2** | **7.1** | **17.4** | **31.1** | **37.4** | **6.7** | **18.8** | **22.3** | **37.4** |

Landmarks (`eshop-modernizing`):

| File | Kind | Symbols | Bytes | (A) | (B1) | (B2) | (C) | (D1) | **(D2)** |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Kindle `.mobi` | asset | 0 | 26.43 MB | 4.0 | 20.0 | 34.4 | 19.2 | 29.5 | **37.4** |
| Spanish `.pdf` | asset | 0 | 5.71 MB | 4.0 | 20.0 | 28.9 | 16.5 | 24.9 | **31.5** |
| `schema.json` | impl | 3,085 | 690.0 KB | 58.2 | 19.7 | 21.3 | 24.5 | 26.2 | **33.3** |
| `schema537093963` | unsup | 0 | 690.0 KB | 4.0 | 19.7 | 21.3 | 12.6 | 18.5 | **22.3** |

Extreme upper-tail check (hypothetical 0-symbol binary with `medianBytes = 3 KB`):

- 500 MB -> `(D2)` radius `48.0` (`12.0x nodeSize`)
- 5 GiB -> `(D2)` radius `52.7` (`13.2x nodeSize`)
- Asymptotic bound -> `60.0` (`15.0x nodeSize`), strictly monotonic and smooth throughout.

## Visual Comparisons & Cold Judgment

Each comparison sheet below was captured at 1280x800 in headless Chromium via `scripts/browser-lane.mjs` with explicit per-tile verification that the selected curve drove `spatialNodeValue`.

### 1. WebsitePanel `Sources/Tools` — Default Group Shells (`groupWrappers: "skin"`)
![WebsitePanel Tools with default shells](./websitepanel-tools-structure.jpg)

- **(A) Surface only:** `Lib · 33` (tens of megabytes of compiled DLLs) collapses into a tiny nub smaller than `Database · 2`. The 1.69 MB hollow `Resources.xml` inside `LocalizationToolkit.Setup` is invisible.
- **(B) Pure bytes:** `Lib · 33` inflates larger than the entire `Sources/Tools` code tree; C# tool projects lose internal differentiation by public surface.
- **(C) Weighted 50/50:** Cuts `Lib · 33` and hollow `Resources.xml` roughly in half because 0 symbols drag down the average.
- **(D1) Envelope linear:** Clean proportion on `Lib · 33` relative to `Sources/Tools` (slightly calmer than `(D2)`).
- **(D2) Envelope tanh:** `Lib · 33` is noticeably heavier than in `(D1)` — the one place where `(D1)` is slightly calmer — yet it stays clearly below `(B)` and truthfully conveys ~20 MB of compiled dependencies beside small C# tools, while making hollow `Resources.xml` read cleanly at overview scale.

### 2. WebsitePanel `Sources/Tools` — Close-up (`groupWrappers: "off"`)
![WebsitePanel Tools close-up](./websitepanel-tools-closeup.jpg)

- **(A):** Hollow `Resources.xml` (1.69 MB) and installer assets vanish into pinpoint dots.
- **(B):** Hollow `Resources.xml` appears cleanly as a dark ring, while compact high-surface C# files in the upper-right and lower-left clusters flatten toward boilerplate files.
- **(C):** Hollow `Resources.xml` shrinks to barely larger than adjacent small icons.
- **(D1) vs (D2):** Both preserve C# hierarchy and reveal hollow `Resources.xml`. `(D2)` keeps small 1–3 KB files tighter while giving `Resources.xml` a clearly stronger hollow-ring presence.

### 3. WebsitePanel `Lib/` — 33 Compiled `.NET` DLLs (`groupWrappers: "off"`)
![WebsitePanel Lib close-up](./websitepanel-lib-closeup.jpg)

- **(A):** Completely flat constellation of identical pinpricks; zero labels qualify.
- **(B):** Heavy spheres crowd near the hub and flatten the visual step between ~1 MB and 8.83 MB DLLs.
- **(C):** Halves all 33 DLLs; only `Microsoft.SharePoint.dll` earns a label.
- **(D1) vs (D2):** Both space cleanly around the directory hubs. `(D2)` gives visibly sharper separation between 20–100 KB helper DLLs and the multi-megabyte dependencies (`Microsoft.SharePoint.dll` 8.83 MB, `Microsoft.ReportViewer.Common.dll` 3.46 MB).

### 4. DNN Platform `Prompt.Web` — React/JS Code + 7.16 MB Hollow `ui.test.js.snap`
![DNN Platform Prompt.Web close-up](./dnn-prompt-closeup.jpg)

- **(A):** The 7.16 MB unsupported snapshot `ui.test.js.snap` is an invisible speck, as is the large low-export `utilities.js`.
- **(B):** `ui.test.js.snap` renders as an unmistakable hollow dark-void circle ("black hole") with its own label alongside `utilities.js`, at the cost of flattening high-export React components in the lower-left cluster.
- **(C):** `ui.test.js.snap` loses half its radius and drops its label, defeating the black-hole signal.
- **(D1) vs (D2):** Both keep the lower-left code cluster differentiated while surfacing `ui.test.js.snap`. `(D2)` makes the 7.16 MB hollow snapshot clearly dominant over 1–5 KB files without crowding the scene.

### 5. `Live-Documentation` — `forceGraphView.ts` 1-Hop Flow
![Live-Documentation forceGraphView.ts 1-hop flow](./livedocs-flow-closeup.jpg)

- **(A):** `forceGraphView.ts` (230.9 KB, 6 symbols) is dwarfed by much smaller neighbors (`forceGraphLayout.ts`, `forceGraphBatches.ts`, `forceGraphWrappers.ts`).
- **(B):** `forceGraphView.ts` becomes the clear central mass, while compact high-surface neighbors flatten.
- **(C):** `forceGraphView.ts` is dragged down by its 6 symbols and still crowded by neighboring helpers.
- **(D1) vs (D2):** Both show `forceGraphView.ts` as a heavy hub while preserving high-surface neighbors. `(D2)` gives noticeably crisper size contrast between tiny helpers, medium modules, wide-surface modules (`forceGraphLayout.ts`), and the 231 KB orchestrator.

### 6. `Live-Documentation` — `packages/engine/grammars` (7.01 MB & 980 KB `.wasm` + Hollow Patches)
![Live-Documentation grammars close-up](./livedocs-grammars-closeup.jpg)

- **(A):** Both `.wasm` binaries collapse to tiny specks indistinguishable from 1 KB patch files.
- **(B):** Both `.wasm` binaries pop out, but 7.01 MB `tree-sitter-c-sharp.wasm` and 980 KB `tree-sitter-powershell.wasm` look nearly the same size (`1.28x` radius ratio).
- **(C):** Both `.wasm` binaries shrink awkwardly because they have 0 symbols.
- **(D1) vs (D2):** `(D2)` keeps the small hollow `.patch` files more restrained while widening the readable step between 980 KB `tree-sitter-powershell.wasm` and 7.01 MB `tree-sitter-c-sharp.wasm` (`1.38x` radius / `2.6x` visual volume).

## Recommendation

Adopt **(D2) Envelope $L_3$ with power-tail and soft ceiling** (`DEFAULT_NODE_SCALE_CURVE = "envelope"` in `packages/explorer/src/client/views/forceGraphNodeScale.ts`) as the **single built-in default**, with **no new UI blend slider or mode toggle**:

- Median code files stay calm and right beside the 6.35-unit directory hub (`code-p50` = `5.8` on `Live-Documentation`, `6.2` on `websitepanel-trunk`).
- Compact high-surface interfaces (`types.ts`, `Constants.cs`, `DataProvider.cs`) keep strong size without needing large byte counts.
- Dense low-surface implementations (`forceGraphView.ts`, `tsWorker.js`) read truthfully by implementation bulk.
- Multi-MB unsupported files (`ui.test.js.snap`, `Resources.xml`) and binaries (`Microsoft.SharePoint.dll`, `tree-sitter-c-sharp.wasm`) render as unmistakable hollow or solid heavy bodies without being penalized for having 0 symbols.
- Extreme outliers (`CRMProxy.cs` at 6,690 symbols, or multi-gigabyte binaries) stay smoothly bounded below `15 * nodeSize` (`60` units) rather than swallowing the scene.
- Existing `tuning.symbolScale` remains the sole size-emphasis control (`0` -> uniform spheres; `1` -> default envelope).

## Integration Snippet (For Post-Merge Wiring)

In `packages/explorer/src/client/views/forceGraphData.ts`:

```ts
import { nodeScaleReferenceOf, type NodeScaleReference } from "./forceGraphNodeScale";
// On SpatialGraphNode:
scaleRef?: NodeScaleReference;
// In spatialGraphOf (computed over unfiltered graph.nodes so sizes stay invariant under filtering/pinning):
const scaleRef = nodeScaleReferenceOf(graph.nodes);
const nodes: SpatialGraphNode[] = graph.nodes.filter(include).map(node => ({ ...node, scaleRef }));
```

In `packages/explorer/src/client/views/forceGraphLayout.ts`:

```ts
import { nodeScaleValue, type NodeScaleReference } from "./forceGraphNodeScale";
// On SpatialNode:
fileBytes?: number;
scaleRef?: NodeScaleReference;
// Replace spatialNodeValue body:
export function spatialNodeValue(node: SpatialNode, tuning: ForceGraphTuning): number {
  return nodeScaleValue(node, tuning, node.scaleRef);
}
```
