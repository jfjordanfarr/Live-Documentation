# Experiment B · Blind Mouse-Only Usability, Crossed Drag, and Delayed Spatial-Memory Return (2026-12-17)

**Operator:** Fresh cold Codex CLI `gpt-6.3-astra` sessions (`medium` reasoning effort, isolated empty `/tmp/exp-b-*/cwd` working directories, randomized `map.html` filename, zero workspace file reads, no keyboard/shortcuts, search disabled). Visit 1 and delayed Return within each `Exp-B2` condition used the **same** operator via `codex exec resume <session_id>` (per [design-spec.md](../../Research/3d-real-hillclimb/design-spec.md)).  
**Build tested:** Wave 5b committed checkpoint `75b508ab6` (`Estate-Control.html`, `Repo-Control.html`, `Repo-VarA.html`, `Repo-Control-Pan.html`, `Repo-VarA-Orbit.html`).  
**GPU & zero-bleed proof:** Every 3D session verified `ANGLE (Microsoft Corporation, D3D12 (NVIDIA GeForce RTX 3090), OpenGL ES 3.1)` and **`workspaceTouches === 0`**, **`blockedSearch === 0`**, **`errors === 0`** across all 9 runs (`9/9` exited `0`).

---

## 1. `Exp-B1` · Estate End-to-End Cross-Scale Regression (`Estate-Control.html`, orbit-first)

- **Duration & counts:** `164.3 s` (`26` actions: `12` clicks, `6` drags, `2` wheel bursts, `0` blocked search, `0` errors).
- **Task result:** Correctly identified `Portal/Controllers/PaymentsController.cs` → `Post` as using `Portal/App_Code/Globals.cs` → `PaymentsEnabled` (and `Default.aspx.cs` → `Page_Load`), showed `Get` has no demonstrated dependency, and accurately stated where static-scan proof stops.
- **Checks:**
  - Gateway `Post` + `Environment` pinned in 2D → retained in 3D → retained in 2D → retained on World Map with black **`2`** roof badge on `gateway`: **PASS**.
  - Rapid roof zoom (`wheel -180 × 8`) on `Portal` stayed on World Map (no involuntary wheel-in entry): **PASS**.
  - Gateway pins retained after opening `Portal`'s `POST api/payments` door link (`a.door`): **FAIL** — `replaceLocalHeld` silently replaced both Gateway pins with `1` Portal pin.
- **Drags (excluding `1` recovery):** World Map `1` pan (`1` mode error), 3D `1` pan + `1` orbit (`0` mode errors), 2D `2` pans.
  - **Reverse cross-view mode error (`014-drag-right.png`):** Immediately after returning from 3D (where right-drag panned), the operator right-dragged on World Map intending to pan `Portal` to center and got unexpected rotation (*"The controls actively punished muscle memory"*).
- **Top defects surfaced (all fed into Wave 6):**
  1. Opening another system's door silently wiped retained pins (`replaceLocalHeld` → fixed to `retainLocalHeld` with active-subject framing).
  2. Mouse buttons reversed roles between 3D and World Map (now observed in **both** crossing directions: World → 3D in [Experiment A](../exp-a-dual-lane/README.md) and 3D → World here).
  3. Clicking an already-zoomed `Portal` roof (`016–017`) shrank the building while opening its details drawer; `Environment` shifted `(316,350) → (523,304)` between the `900 ms` capture and `5 s` click; `Portal` opened with `Globals.cs` above viewport (keeping `Post` at reading scale per `ARRIVAL_FLOOR_RATIO = 0.482`); Gateway details drawer clipped its lower line; 3D labels omitted `Gateway/` and `· Post`.

---

## 2. `Exp-B2` · 2×2 Crossed Geometry × Drag-Binding (`Repo`, `2,096` files)

### Visit 1 (Structure arrival → Flow exploration → open member file)

| Run | Build | Session ID | Time | Structure (`tests`/`packages`/`scripts`) | `client (81/99)` settled pos | File opened | `client` label kept at rest? |
|---|---|---|---:|---|---|---|---|
| `B2a` | `Repo-Control` (orbit-first) | `01a28341-b4d7-7a71-9dc6-cdf47256073e` | `123.5 s` | 3/3 immediate | `(570, 396)` | `packages/explorer/src/client/index.ts` | **Yes** |
| `B2b` | `Repo-VarA` (pan-first) | `01a28344-8ead-7110-bb07-31bccfafeec7` | `124.9 s` | 3/3 immediate | `(675, 386)` | `packages/explorer/src/client/panels/arrival-bar.ts` | **No** (vanished during settle; hover restored) |
| `B2c` | `Repo-Control-Pan` (pan-first) | `01a28348-0e4d-7e12-a397-0ba3850fd96a` | `122.2 s` | 3/3 immediate | `(572, 390)` | `packages/explorer/src/client/index.ts` | **Yes** |
| `B2d` | `Repo-VarA-Orbit` (orbit-first) | `01a2834a-7898-75c0-afdf-9b5836e89920` | `120.0 s` | 3/3 immediate | `(676, 385)` | `packages/explorer/src/client/panels/share-popover.ts` | **No** (vanished during settle; hover restored) |

- **Cold cross-session determinism:** `Control` placed `client (81/99)` **`6.3 px`** apart across independent cold sessions (`(570, 396)` vs `(572, 390)`); `VarA` placed it **`1.4 px`** apart (`(675, 386)` vs `(676, 385)`).

### Drag Intent & Mode Errors (excluding `--recovery`)

| Run | Condition | 3D Pan intent | 3D Orbit intent | 3D Mode errors | Recoveries | First 3D drag | Notes |
|---|---|---:|---:|---:|---:|---|---|
| `Exp-A` *(prior)* | Estate Control (orbit-first, from World) | 1 | 0 | 1 | 1 | left-pan → orbit | World → 3D crossing |
| `B1` | Estate Control (orbit-first, to World) | 1 | 1 | 0 *(+1 on World)* | 1 | left-orbit → orbit `72.8°` | 3D → World crossing `right-pan → orbit` |
| `B2a` | Repo Control (orbit-first) | 2 | 0 | 1 | 1 | left-pan → orbit `36.3°` | "Rotation disproportionately disruptive" |
| `B2b` | Repo VarA (pan-first) | 1 | 4* | 1 | 0 | left-orbit → none (grabbed group) | *Includes 2 unintended grabs of outer groups (`workspace / Default`, `ledger`) + 1 `left-orbit → pan` + 1 right-orbit `51.0°` |
| `B2c` | Repo Control (pan-first) | 2 | 0 | 1 | 1 | right-pan → orbit `37.7°` | "Disproportionately aggressive (`65×60 px → 38°`)" |
| `B2d` | Repo VarA (orbit-first) | 1 | 1 | 0 | 0 | left-orbit → orbit `47.3°` | "Orbit felt sensitive" |
| **Total `B2a–d`** | **4 crossed Repo runs** | **6** | **5*** | **3** | **2** | — | *(By distinct geometry: `Control` = `4 pan / 0 orbit`; `VarA` = `2 pan / 5* orbit`)* |
| **Total all (`A` + `B`)** | **6 runs** | **8** | **6*** | **4** *(+1 World)* | **4** | — | Orbit did **not** win a majority; `2/2` cross-view crossings errored under orbit-first |

---

## 3. Delayed Hidden-Label Spatial-Memory Return Trials (`--start repo-flow --hide-labels`)

After running interleaved trials (`~9–13 min` wall-clock delay for `B2a`–`B2d`), each operator resumed on a fresh clean reload of `map.html` in 3D Flow with all `.force-graph-label`, `.force-graph-focus-label`, `.force-graph-focus`, and `.force-graph-leaders` elements hidden until `predict <x> <y> "client"` was recorded.

| Run | Condition | Delay | Predicted `(x, y)` | Grid sector | Expanded `client` on 1st click? | Revealed label center `(x, y)` & diag error | Visible labels on reveal | Operator drags / zooms / time |
|---|---|---:|---|---|---|---|---:|---|
| `B2a-ret` | `Control` (orbit-first) | `~12 min` | `(570, 396)` | `4` (center) | **Yes (direct hit)** | `(496, 345)` — `89.9 px` (`0.0596` diag) | `12` (`client` shown) | `0 / 0 / 21 s` |
| `B2b-ret` | `VarA` (pan-first) | `~11 min` | `(670, 375)` | `4` (center) | **Yes (direct hit)** | *(omitted until hover)* | `9` (`client` hidden) | `0 / 0 / 28 s` |
| `B2c-ret` | `Control-Pan` (pan-first) | `~10 min` | `(572, 390)` | `4` (center) | **Yes (direct hit)** | `(496, 345)` — `88.6 px` (`0.0587` diag) | `12` (`client` shown) | `0 / 0 / 25 s` |
| `B2d-ret` | `VarA-Orbit` (orbit-first) | `~9 min` | `(671, 380)` | `4` (center) | **Yes (direct hit)** | *(omitted until hover)* | `9` (`client` hidden) | `0 / 0 / 29 s` |

- **Score: `4 / 4` (`100%`) direct first-click bubble hits, `0` drags, `0` zooms, `21–29 s` each.**
- **Honest scoring & scope caveats:**
  1. `exp-b-score.mjs`'s substring scorer matched `"client"` against a projected fixture file path (`.../client/views/localView/__fixtures__/hub-91.json.gz`, `distDiag = 0.0212–0.0378`) rather than the composite community hull centroid, because the community wrapper is drawn separately from unit nodes. The table therefore reports the **exact revealed `client (81/99)` label-center distance** (`0.0587–0.0596` diag, well below the `0.10` target) alongside the **direct hover/click expansion of `client (81/99)` at the exact predicted pixel (`4/4`)**.
  2. All four return runs opened at the **same** un-orbited settled camera on the same repository (testing deterministic layout permanence & landmark recall rather than rotated-pose mental rotation). All `12` `Control` labels landed within `0–1 px` of each other between `B2a-ret` and `B2c-ret`.

---

## 4. Convergent UX Findings Across All 4 Repo Operators

1. **Pure folder vs. mixed community look identical (`4/4`):** Every operator could only guess from label notation (`· N` vs `(81/99)` vs `a + b + … · 325`); the translucent shells themselves offered no visual distinction, and hovering truncated mixed labels did not reveal omitted folders (tooltip added in Wave 6; broken-boundary / glyph distinction queued next).
2. **`OrbitControls` `rotateSpeed = 1.0` is too sensitive (`3/4`):** `B2a` (`36°`), `B2c` (`65×60 px → 38°`), and `B2d` (`47°`) all flagged accidental or small orbits as disproportionately disruptive (lowered to `0.6` in Wave 6).
3. **Accidental drag-grabs of outer groups (`B2b`):** Dragging what looked like empty background at `(1010, 322)` and `(342, 177)` grabbed tiny `workspace / Default` and `ledger` groups instead of moving the camera. Secondary-button/modifier drags are now guarded in `forceGraphRenderer.ts`; dimmed/tiny isolate grab suppression is queued next.
4. **`VarA` Flow drops `client (81/99)` label at rest (`4/4` `VarA` runs):** Both `B2b` and `B2d` (and both their returns) showed only `9` labels and dropped `client (81/99)` until hover, whereas `Control` kept all `12` labels including `client (81/99)` every time.
5. **History `Back` lost `Flow` (`B2d` Step 7) & recycled label click (`B2d` Step 6):** Clicking `client (81/99)` at `(675, 481)` selected `report.rb`, and clicking `←` returned to `Structure` instead of `Flow` (queued for investigation).
6. **Pre-registered drag decision ([design-spec.md](../../Research/3d-real-hillclimb/design-spec.md)):** Orbit did **not** win a majority of independent 3D intentions (`6 pan / 5 orbit` on `Repo`, `8 pan / 6 orbit` overall; `4 pan / 0 orbit` on `Control`), and orbit-first produced first-drag mode errors on **`2/2`** cross-view World ↔ 3D crossings. Pending Designer Astra confirmation, **Option A (left-drag pan everywhere, right/Shift-drag orbit)** meets the pre-registered criterion.
