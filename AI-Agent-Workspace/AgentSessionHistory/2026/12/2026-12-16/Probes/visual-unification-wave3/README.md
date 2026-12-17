# Live Crossings, Surface Orbit Pivot, Peek Wires, & Standalone Parity — Visual Audit

*Audited on December 16, 2026 by GPT-6.3 Astra XHigh in Chromium (ANGLE D3D12, NVIDIA GeForce RTX 3090) through `scripts/browser-lane.mjs --label astra-w3 --max-seconds 300`, paired with independent VP8 reviews from standing peers (`Project Historian`, `Link Format 4`), Root, and three fresh zero-context split-lens `research` subagents (one lens per subagent, staying well below Antigravity's 24 MiB cumulative inline media cap). Grounded in Owner [Turns 26–29](../../2026-12-16.1.record.md#turn-26-2026-12-16t210036z); prior rounds: [Wave 1](../visual-unification/README.md) · [Wave 2](../visual-unification-wave2/README.md).*

---

## Executive Verdict

- **GPT-6.3 Astra XHigh: formal `SIGN-OFF`** across all three VP8 walkthroughs (`9/9` studio films verified `V_VP8`, zero `V_VP9`), all three stepped contact sheets, [Print-WorldMap-Estate-Color.pdf](./Print-WorldMap-Estate-Color.pdf), and `dist/VisualUnification/Start.html` (`35/35` links, valid CSP style hash, zero horizontal overflow at `320`, `390`, and `1280 px`).
- **Standing peers (`Project Historian` + `Link Format 4`): `PASS`** on the crossing/pivot film, standalone/mobile film, their stepped sheets, and the estate PDF. *(Three other standing peers tripped Antigravity's 24 MiB cumulative inline media limit when loading all five Round 2 media files alongside earlier Round 1 media and could not complete Round 2 review; Claude Fable 5.2 remained at 0% quota.)*
- **Fresh zero-context split-lens reviewers (3 disposable readers, `~7–9 MB` each):** Every targeted repair landed cleanly and passed visual inspection, while each fresh reader returned `HOLD` on **pre-existing visual/UX polish defects** (logged in full below rather than introducing un-re-filmed edits against Astra's signed-off captures; carried forward into December 17's prioritized work).

---

## How the Audit Converged (Round 1 → Round 2 → Final Sign-Off)

1. **Round 1 (`7/7 HOLD`):** Astra's initial VP8 audit plus independent watches by all five standing Gemini 4 Neon peers and Root caught six concrete defects:
   - World Map PDF dropped all 7 call paths (duplicate `#world-grad-N` IDs colliding with hidden live `<defs>`, worsened by Chromium's `XMLSerializer` escaping `url(&quot;#...&quot;)`) and printed a duplicate mismatched bottom legend (`Offers` vs. `Provides`).
   - Live doorway crossing showed pale bleed-through inside the expanding clip, a `400 ms` `Back` double-fade flash, a missing caller wire (from `:contract` / `:source` / `:configuration` suffix mismatch), and a `242 px` entry-square snap.
   - Hovering `.pin-tray-toggle` or `+ Add another folder` over the pale World Map triggered white-on-white wipeout.
   - At `390 × 844`, the active filter chip pushed all 10 toolbar buttons offscreen.
   - The grouped `(18)` unmatched-reference capsule overlapped `CLOUD`, showed a duplicate `.w-doorlabel` on hover, repeated its panel heading, and read `0 pins` in the Pin Tray; CLI-packed `Repo.html` said `History: none (scanned in browser)`; `wire-answers` kept `"2 of 2 · 1 remaining"` and dropped `(parameter)` / `(import)` qualifiers during stepping.
   - In 3D, explicit `peek-pin` cropped `client · 91` (`881.9 px` blowout until `Fit`), hover wires flashed mid-wheel, right-half `index.ts` hopped when the Evidence Reader opened, and dense whole-repository floor rings competed with cluster names.
2. **Round 2 (1 remaining `HOLD`):** Every defect above passed, leaving one `HOLD`: opening `#detail-panel` on right-half peeked `index.ts` `(916.31, 201.78)` shifted `Pin` `−176.70 px` (`957.31 → 849.31 → 780.62`) and `label` `−68.70 px` (`879.31 → 810.62`, `Δy +13.58 px`) twice mid-slide while the sphere stayed at `0.00 px`.
3. **Reader-slide fix & diagonal-return discovery (1 mouse-journey `HOLD`):** Sharing `dockSpatialAccessory` and `SPATIAL_LABEL_GAP` (`10`) between `placeSpatialLabels` and `peekPinButton` and reserving `settledReaderLeftEdge(frame)` before opening brought Reader-slide drift to **`0.00 px` across `332/332` frames**. Moving the pointer straight back from the Reader `(1099, 348)` toward the recorded fixed `Pin` centre `(784.94, 163.57)` over `~850 ms` caught a real chain-reaction bug: grazing `scanGrowth.ts` for `19 ms` switched `peekPinButton` ownership away from `index.ts`, causing `refreshActionStrip()` to pop a duplicate floating action strip above `index.ts` and shove `Pin` down **`45.62 px`** (`−13.72, +43.51 px`), so the click at the original fixed point missed.
4. **Final fix (`SIGN-OFF`):** Added pure `resolveActivePeekTarget` in `forceGraphLabels.ts` (keeping Pin and hover priority locked on a selected peeked file until `350 ms` dwell, keyboard focus, or touch, while preserving instant feedback on first hover when nothing is selected), discarded un-dwelled neighbour grazes inside `nearPeekPin`, and suppressed `.force-graph-actions` while a selected file lives inside a peeking shell with `peekPinButton` mounted (unless its context menu is open).

---

## 1. World Map 3D-Surface Pivot, Live Doorway Crossing, Filters & Estate PDF

*Delivered artifacts: `dist/VisualUnification/Wave3-Crossing-and-Pivot.webm` (`94.92 s`, `1280 × 800`, `25 fps`, VP8, silent) · [Print-WorldMap-Estate-Color.pdf](./Print-WorldMap-Estate-Color.pdf).*

- **3D-surface orbit pivot (`OrbitPivot3D`, `hitPieceSurface3D`, `turnScreenAroundPivot`):** Right-drag on Gateway's roof `(501.70, 270.30)` held grip within **`0.000011 px`** over `228` samples; Hub's wall `(654.18, 394.29)` held within **`0.000009 px`** over `268` samples.
- **Live doorway crossing (`420 ms` entry & `Back`, controlled Chromium clock + live runs):**

| ms | Entry square | Live Post socket | Gap (px) | Entry opacity | Back square | Gap to door (px) |
| ---: | --- | --- | ---: | ---: | --- | ---: |
| `0` | `488.50, 307.80` | `995.00, 344.39` | `507.82` | `1` | `736.50, 399.00` | `264.25` |
| `140` | `636.75, 346.55` | `792.34, 387.20` | `160.81` | `1` | `699.80, 385.50` | `225.15` |
| `240` | `728.15, 391.55` | `744.53, 397.31` | `17.36` | `1` | `566.55, 336.50` | `83.17` |
| `315` | `736.50, 398.90` | `736.76, 398.95` | `0.263` | `1` | `504.00, 313.50` | `16.53` |
| `340` | `736.50, 399.00` | `736.51, 399.00` | **`0.006`** | `1` | `495.35, 310.35` | `7.32` |
| `400` | `736.50, 399.00` | `736.50, 399.00` | `0` | `0.023` | `488.60, 307.80` | **`0.114`** |
| `420` | `736.50, 399.00` | `736.50, 399.00` | `0` | `0` | `488.50, 307.80` | `0.014` |

- Live entry gaps at full opacity: **`0.001 px`** (`353 ms`) and **`0.027 px`** (`351 ms`). Opaque `rgb(30, 30, 30)` interior throughout both directions; zero pale bleed and zero post-cleanup double-fade across `27 / 28 / 25 / 28` samples over the `450 ms` tail (and through `>= 947 ms`). Caller wire `portal>gateway:POST api/payments:contract` visible in `5 / 9 / 10 / 10` live samples. Reduced motion reaches both destinations with zero overlays. *(Motion caveats: `126.5 ms` sample gap early in first live entry; repeat `Back` starts at Post's last eased position while the outgoing row reflows `12.98 px` — neither recreates the old snap or flash.)*
- **Directional filters & region links:** Gateway exposes **Filter connections** (`Uses 6/7`, `Used by 2/7`, `Both 7/7`); Portal omits the no-op button; `CLOUD` yields `2 / 7 / 7 / 2` across `Only / Both / Uses / Used by`; `CLOUD` and `ON-PREM` underlined external links copy cleanly via `.world-copy-url`.
- **World Map PDF ([Print-WorldMap-Estate-Color.pdf](./Print-WorldMap-Estate-Color.pdf)):** One `792 × 612 pt` Letter Landscape page, single `Payments estate` title, single header key `Offers □ — ○ Uses`, no footer key. Suppressing one stroke at a time in disposable copies at `216 dpi` confirmed all **7/7** call paths deposit ink (`Gateway → Hub` `1,630` px, `SQL → Oracle` `539`, `Hub → Payments` `360`, `Portal → Gateway GET` `265`, `Payments → SQL` `255` & `208`, `Portal → Gateway POST` `199`). Separate filtered print carries `WORLD MAP · Filtered to CLOUD (2 of 7)`. *(Note: `print-map.ts` + `controller.ts` double-prefix gradient IDs to `print-wm-world-print-world-grad-N` — harmless and collision-free.)*

![Stepped crossing, 3D-surface orbit pivot, directional filters, region links, and World Map Letter Color PDF verification sheet](./crossing-and-pivot-strip.jpg)

---

## 2. 3D Local Map Cursor Zoom, Live Peek Wires & Stationary Pin Return

*Delivered artifact: `dist/VisualUnification/Wave3-3D-CursorZoom-and-PeekWires.webm` (`63.76 s`, `1280 × 800`, `25 fps`, VP8, silent).*

- **Cursor-directed zoom & dwell-gated wires:** Wheeling `−240` in `28` events over `client · 25` grew radius `125.06 → 179.26 px` with **`0.13 px`** centre drift (`0` pan) and **`0`** mid-wheel wire flashes across `114 / 119 / 118 / 116` wheel samples; first four wires appeared on `tick-model.ts` `367.4–386.2 ms` after the final wheel event.
- **Reader opening & fixed-point diagonal return (`(1099, 348)` → `(784.94, 163.57)` without reacquiring):**

| Approach | Travel | Pause before press | First click result |
| --- | ---: | ---: | --- |
| Diagonal from Reader, filmed | `857.4 ms` | `1,100.0 ms` | **`2 pins`** (`history` + `client/index.ts`) |
| Diagonal from Reader, repeat | `856.3 ms` | `658.8 ms` | **`2 pins`** |
| Direct from sphere | `574.0 ms` | `839.0 ms` | **`2 pins`** |

- **`0.00 px` drift** on both Pin and label across **`209/209`** diagonal-return and pause samples (zero owner change, zero duplicate action strip, zero wire loss) and across **`331/331`** Reader-opening samples across four runs (ten depth-tested wires throughout; Reader still covers the rightmost `~27.7 px` of the sphere's bright half while leaving its centre and both controls clear).
- **Deliberate neighbour dwell:** Hovering `scanner-ui.ts` while `index.ts` stayed selected in the Reader transferred Pin and wires together (`10 → 4`) after `366.3`, `367.3`, and `366.8 ms` across three isolated repeats, with no duplicate action strip. *(One filmed callback showed the 10 wires return `20.4 ms` before Pin on exit; invisible in decoded frames and absent from three additional exits.)*
- **Explicit Pin framing & turns:** Settled `client · 91`, `history · 32`, and `index.ts` all inside `x 0–919, y 102–738` left of the Reader (`client` radius `201.94 px`, down from the earlier `881.9 px` blowout). Separate Day and Night `360°` turns closed within `0.00003°`. Whole-repository view holds `2,089` files, `13` names, and `16` softened floor footprints (`0.52×` density weight).

![3D cursor zoom, dwell-gated peek wires, stationary Reader opening, fixed-point diagonal return, deliberate neighbour dwell, Day and Night 360-degree turns, and whole-repository floor rings](./peek-wires-and-zoom-strip.jpg)

---

## 3. Standalone Offline Parity, Grouped Unmatched References, UI Polish & Phone

*Delivered artifact: `dist/VisualUnification/Wave3-Standalone-Repo-and-UI.webm` (`80.84 s`, `1280 × 800`, `25 fps`, VP8, silent).*

- **`Repo.html` offline:** Opens titled `Live-Documentation` (`◇ Browser scanner` breadcrumb) with `8` doors and zero fixture-stub comb (`sampleRoots` embedded from `.live-documentation.config.json`; `71` bundled Markdown docs — clicking `visualize-static.ts` inside `board.md` opens it inline). Knowledge Center reads `History: none (not included in this snapshot)` and folds `By directory` / `By extension` behind `<details>`. *(Quick direct check on `explorer-data.json` confirmed bucket counts sum to `2,089` exact: `1,282 + 683 + 71 + 35 + 18`.)*
- **Sandboxed preview (`tests/e2e/sandbox-preview.spec.ts`):** Single-file read-only HTML inside `<iframe sandbox="allow-scripts" srcdoc>` and hosted `/samples/estate/index.html?view=world` inside `<iframe sandbox="allow-scripts">` both pass with zero `SecurityError` / `TypeError` (opaque-origin guards in `persistence/history.ts`). *(Note: `crypto.subtle.digest` in `stored-form/src/framing.ts` works on HTTPS Teams/SharePoint and `localhost`/`127.0.0.1`, and fails cleanly on plain unencrypted `http://corp-host/` intranet origins.)*
- **Grouped unmatched references (`18` synthetic stubs injected in memory at Gateway):** `27 × 20 px` capsule clears `CLOUD` by **`27.96 px`**; redundant hover `.w-doorlabel` has `display: none`; single `18 unmatched references` heading; click and `Enter` each sync `1 pin` in the Pin Tray; `Clear all` resets to `0`. Portal + `PaymentsController.cs` clears from `2` to `0` together.
- **Hover contrast, wire panel & `Scanner.html`:** `.pin-tray-toggle` and `+ Add another folder` hover at **`16.44:1`** (white on opaque `#1f1f22`) with legible dashed cube outline. `One at a time` wire stepping reads `1 of 2` with `(parameter)` and `2 of 2` with `(import)` (no `· 1 remaining` suffix).
- **Phone `390 × 844`:** Zero horizontal overflow, **`5/5`** filter controls and **`10/10`** toolbar centres hit-testable in every direction (`12 px` text floor; `378 × 92 px` filter chip wraps `Show all` with `6 px` gap above the two-row toolbar; tray toggle clears evidence by `76 px`).

![Offline Repo.html, Knowledge Center, grouped 18 unmatched references, cross-scale Pin Tray, 2D wire panel, Scanner.html second-folder button, and 390x844 phone four-up](./standalone-and-ui-strip.jpg)

---

## Pre-Existing & Polish Findings Logged for December 17 (Not Regressions)

Surfaced independently by the three fresh zero-context split-lens reviewers and standing peers, intentionally left untouched here so the signed-off build and films stay 1:1:

1. **World Map & PDF (`70dcbbb1`, `361ad437`, `ee4aae73`):**
   - `gateway` pinned panel does not reset `scrollTop` when switching filter tabs (`00:52–01:00`), slicing the top row under the sticky header; primary actions sit below the initial scroll fold on `gateway`.
   - `Print-WorldMap-Estate-Color.pdf` is visually crisp, but Skia/PDF emits doubled glyphs (`WWOORRLLDD MMAAPP`) in the selectable text layer from `paint-order: stroke` halos; consider a separate non-selectable halo or disabling stroke halo on plain-white header/footer text so copy-paste and search stay clean.
   - `Show all` appears in three places simultaneously while sliced; `IPsec tunnel · declared` amber text has low contrast on the light board; `hub`'s dashed green stub sits close to the solid `Uses` port; live panels still write `provides` while the PDF key writes `Offers □ — ○ Uses`; `2089 files · 9108 symbols` omits thousands commas in the World Map card; `PaymentHub` / `{paymentId}` wrap mid-word; `Repo.html` shows `Read-only snapshot` while keeping the `Save board` icon visible; US `Color` vs. UK `Centre` (`Detail Panel`) and `Colour` (reel banner).
2. **Standalone, Wire Panel & Phone (`3f13906a`, `361ad437`):**
   - Pre-existing `One at a time` `<select>` dropdown in `wire-answers.ts` reverses `→` relative to the header and leaves a dangling `·` when `fromSymbol` is `Internals` (`2. PaymentsController.cs · → PaymentRequestModel.cs · ...`).
   - Pin Tray row for a grouped unmatched stub reads `unmatched references` without the `18` count; empty Pin Tray keeps a dim disabled `Clear all` button instead of hiding it.
   - `Scanner.html` landing radial halo is harsh against `#121212`; Knowledge Center header and `×` close button scroll out of view; `visualize-static.ts` `<pre>` lines clip right without a visible scroll affordance; `390 × 844` header stacks 3 rows (utility icons alone on row 3) and phone tool buttons (`32 × 32 px`) / filter chips (`36 px` tall) are compact for thumbs.
3. **3D Local Map (`abd1db60`):**
   - `Day` vs. `Night` (`data-world-sky` window-shaft tint on dark `Graphite vivid`) is barely distinguishable to a cold viewer without captions.
   - Once `index.ts` is pinned as a free sphere while the Reader stays open, `.force-graph-actions` floats above `[index.ts]` alongside its inline pin glyph; pin-button placement differs across folder pills (right), peek file pills (left), pinned inline glyph (right), and `history · 32` (none).
   - Whole-repository central floor footprints still stack/overlap beneath the centre mass without drop-lines connecting elevated clusters.
   - Reel-only: `00:56` Night closing frame released the cursor over `live-documentation · 3` long enough to trigger hover dim right before the cut.
