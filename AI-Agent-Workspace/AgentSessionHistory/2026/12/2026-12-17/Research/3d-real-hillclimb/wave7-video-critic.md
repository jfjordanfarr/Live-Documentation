# Wave 7 Video & Contact-Strip Independent Review (`cb9d8fab`)

Independent motion & UX review. Files inspected strictly via `read_file` (zero repo Memory or source code read):
- `/workspaces/Live-Documentation/dist/VisualUnification/dec17/Dec17-Estate-EndToEnd-strip.jpg` (12 frames, 4x3)
- `/workspaces/Live-Documentation/dist/VisualUnification/Dec17-Estate-EndToEnd.webm` (32 s, `00:00`–`00:31`)
- `/workspaces/Live-Documentation/dist/VisualUnification/dec17/Dec17-Repo-Hybrid-and-Themes-strip.jpg` (10 frames, 4x3)
- `/workspaces/Live-Documentation/dist/VisualUnification/Dec17-Repo-Hybrid-and-Themes.webm` (47 s, `00:00`–`00:46`)

Sampling caveat: `.webm` playback is inspected at ~1 fps alongside the stepped contact strips. Sub-second easing curves, micro-stutters, or transient frames lasting `< 1 s` between samples cannot be ruled out without burst strips or slowed clips; every defect below is directly visible in the loaded frames/strips.

---

## 1. `Dec17-Estate-EndToEnd.webm` + `Dec17-Estate-EndToEnd-strip.jpg`

### 1.1 Pacing & smoothness
- **Opening (`00:00`–`00:02`):** Starts cleanly on the rendered light World Map (~2–2.5 s hold, adequate).
- **Gateway panel (`00:03`–`00:04`):** ~1.5–2 s before entering 2D. Slightly brisk for a panel with multiple links, barely readable.
- **2D `POST` (`00:05`–`00:08`):** Opens closer-in on `PaymentsController.cs` and sits static for ~2 s (`00:05`–`00:06`), then clicks Fit (`[ ]`) at `00:07` to zoom out and reveal `Contracts` (`PaymentRequest.cs`, `PaymentQuery.cs`). Holds ~1.5 s at `00:07`–`00:08`.
- **3D swoop (`00:09`–`00:11`):** Smooth 2D-tilt (`00:09`) -> distant 3D box (`00:10`) -> framed close-up (`00:11`). Strip 4 was captured mid-swoop (~`00:10.5`), still zoomed out and off-center, rather than settled (`00:11`).
- **Pan (`00:11`–`00:14`):** Calm, subtle rightward shift (~6–9% viewport width) over ~1.5–2 s, then ~1.5 s hold. Readable.
- **Orbit (`00:14`–`00:16`):** Entire ~35–45 deg azimuth/elevation swing happens inside `<= 1 s` (`00:14` -> `00:15`), with no intermediate frame visible at 1 fps, then holds ~1.5 s (`00:15`–`00:16`). Not dizzying, but noticeably brisker than the pan.
- **Return to 2D (`00:17`–`00:19`):** Clean perspective unfold (`00:17`–`00:18`), but **rushed dwell**: `00:19` is already flat 2D with the cursor clicking the top-left breadcrumb, and `00:20` is back on the World Map (~0.5–1 s settled stop).
- **World Map + zoom + click (`00:20`–`00:26`):** ~1.5–2 s hold on World Map (`00:20`–`00:21`), rapid zoom centered steadily under cursor across `00:22`–`00:23` (~1x -> ~2.5x -> ~5.5x), smooth pan-out from behind the Portal panel (`00:24`–`00:25`), ~1.5 s hold (`00:25`–`00:26`). Good cadence.
- **Portal 2D `POST` (`00:27`–`00:29`):** ~2.5–3 s steady hold, comfortable to read.
- **Ending Pin Tray (`00:30`–`00:31`):** **Slightly abrupt ending** (~1.5 s on the payoff frame before the video cuts).

### 1.2 Journey accuracy (12 beats)
1. **World Map (`00:00`–`00:02`, Strip 1) — PASS.** All 7 pieces (`portal`, `gateway`, `contracts`, `hub`, `payments`, `sqlserver`, `oracle`), `CLOUD`/`ON-PREM` zones, header stats (`38 files, 105 references, 15 dependencies outside the scan`), and `0 pins` are crisp.
2. **Gateway panel (`00:03`–`00:04`, Strip 2) — PARTIAL (clipped).** Opens cleanly, fades unrelated pieces, shows inline edge labels (`POST api/payments`, `GET api/payments/{paymentId}`, `IPsec tunnel · declared`). However, the bottom of the panel cuts off right below `Controllers/PaymentsController.cs` with no `Open gateway` button visible, no scroll fade, and no visible scrollbar (compare Strip 10 where `portal` fits `Open portal`). Also `net.tcp://hub.onprem.example:8731/PaymentHub` wraps mid-word (`exampl` / `e:8731/PaymentHub`). Note: `0 pins` increments to `1 pin` immediately upon clicking `gateway`.
3. **2D `POST` (`00:05`–`00:08`, Strip 3) — PASS.** Breadcrumb shows `estate / Gateway / Controllers / PaymentsController.cs`; `Post` is in the toolbar filter; `POST api/payments` and `GET api/payments/{paymentId}` pills are highlighted amber (with `POST` slightly brighter/thicker). `Contracts` appears after Fit at `00:07`.
4. **3D `Gateway/Controllers/PaymentsController.cs · Post` + directional `□`/`○` endpoints (`00:10`–`00:11`, Strip 4) — PARTIAL / ENDPOINTS UNVERIFIED.** The label `Gateway/Controllers/PaymentsController.cs · Post` is present and readable (with a tiny muted icon at its right end), and `4 of 38 files shown` updates in the header. However, **directional `□` vs `○` wire endpoints are not visually distinguishable** in either the video (`00:11`–`00:16`) or Strips 4–6; they read only as ~2–3 px specks (one small warm-amber speck on the left side of the central blue sphere and faint grey/cyan dots on neighbor spheres), unlike the crisp `□`/`○` ports on the zoomed World Map cubes in `00:23`. Strip 4 is also captured mid-zoom-in (`~00:10.5`), leaving the scene tiny in a mostly black frame.
5. **Left-drag pan, no rotation (`00:11`–`00:14`, Strip 5) — PASS.** Pure screen-plane translation rightward (central blue sphere moves ~49.5% -> ~58.5% X with normal perspective parallax across depth; cube wireframe edges keep unchanged slope and metaball/`Contracts · 2` orientations do not rotate).
6. **Right-drag orbit (`00:14`–`00:16`, Strip 6) — PARTIAL.** Genuine calm-to-brisk ~35–45 deg orbit (`HubProxy.cs` separates left-down into its own bubble; camera pivots cleanly around `PaymentsController.cs`). However, **`Contracts · 2` exits the frame completely** (`00:15`–`00:16`, Strip 6), and the orbit rotates a single isolated tan/gold vertical wall-plaque into view (`00:15`–`00:17`), which in pitch-black space reads like a stray floating rendering artifact.
7. **Back to 2D (`00:17`–`00:19`, Strip 7) — PASS (rushed).** Clean perspective unfold (`00:17`–`00:18`) restoring Strip 3's layout at `00:19`, though dwell before clicking out is only ~0.5–1 s.
8. **Back to World Map with black `1` pin badge on Gateway roof (`00:20`–`00:21`, Strip 8) — PARTIAL (stale toolbar).** The black circular `1` badge on `gateway`'s roof is present and readable (and crisp when zoomed in at `00:22`–`00:24`), and bottom-right shows `1 pin`. However, the top toolbar retains the 2D **`Post` dropdown and `Path to...` field** (`00:20`–`00:26`, Strips 8–10) instead of restoring `Search files, symbols and directories Ctrl+K` (if intentional carryover, it reads like leftover 2D state on the World Map).
9. **Rapid wheel zoom over Portal roof, stays on World Map (`00:22`–`00:23`, Strip 9) — PARTIAL (tooltip collision).** Zooms deeply (~5.5x) centered steadily under the cursor and stays on the World Map without auto-diving. **Defect:** At `00:22`–`00:23` (Strip 9), the bottom-left `portal` hover tooltip collides directly with `+ Add another folder` (overlapping its border and `named in Portal.csproj`). Also at `00:23`, `portal`'s roof label is cropped off the top edge, leaving a large unlabeled grey cube until clicked.
10. **Click zoomed Portal roof — pan-only, no shrink (`00:24`–`00:25`, Strip 10) — PASS.** Verified directly: `portal`'s visible cube spans ~49% viewport width and ~60.5% vertical edge height at `00:23`, ~49% x ~60.5% at `00:24`, and ~48% x ~60% at `00:25` while sliding smoothly down-right out from behind the Portal panel. `+ Add another folder` relocates cleanly to top-left once clicked. Pin count immediately updates from `1 pin` to `2 pins` upon click (`00:24`).
11. **Open Portal `POST` (`00:27`–`00:29`, Strip 11) — PASS.** Opens framed cleanly on `estate / Portal / Controllers / PaymentsController.cs` with `Globals.cs`, `GatewayClient.cs`, and `portal.js` visible.
12. **Pin Tray open showing both Gateway & Portal `Post` retained (`00:30`–`00:31`, Strip 12) — PASS.** Displays `2 pins` and lists both `Post` (`Portal/Controllers/PaymentsController.cs`) and `Post` (`Gateway/Controllers/PaymentsController.cs`) with `Clear all` and per-row remove buttons. Minor polish defect: both filenames wrap mid-word (`Payments` / `Controller.cs`) due to the narrow popover width.

### 1.3 Motion defects, transient pops, flashes, cursor cue
- **No blank white/black frames**, **no stray progress bars**.
- **Three abrupt full-screen light-to-dark / dark-to-light theme cuts:** `00:04`->`00:05`, `00:19`->`00:20`, and `00:26`->`00:27`.
- **UI collision:** `portal` hover tooltip overlaps `+ Add another folder` (`00:22`–`00:23`, Strip 9).
- **Clipped drawer/panel:** Gateway panel (`00:03`–`00:04`, Strip 2) cuts off below `offers` with no `Open gateway` button or scroll cue.
- **Stray-looking background plaque:** Single vertical tan/gold rectangle floats against pitch-black void during `00:15`–`00:17` (Strip 6).
- **Cursor cue:** Faint hollow translucent red ring with no center dot/pointer tip, invisible across several spans; left-drag fills solid amber/orange (clear); right-drag switches to a narrow vertical capsule (~1:2) and stays visible at `00:16` after the orbit stops.
- **Strip 4 selection:** Mid-swoop (`~00:10.5`) instead of settled `00:11`.

### 1.4 Verdict — **RE-RECORD** (after fixing product defects)

---

## 2. `Dec17-Repo-Hybrid-and-Themes.webm` + `Dec17-Repo-Hybrid-and-Themes-strip.jpg`

### 2.1 Pacing & smoothness
- **Opening (`00:00`–`00:02`):** Starts on a completely blank solid dark frame at `00:00`, then flashes abruptly to the bright light World Map at `00:01`.
- **Knowledge Center drawer (`00:04`):** Way too fast (~1 s only).
- **Dark board toggle (`00:06`–`00:09`):** ~2 s on Dark World Map (`00:07`–`00:08`), then `00:09` toggles back to Light for ~1.5 s before opening the repo.
- **2D root & 3D entry (`00:11`–`00:17`):** Sits ~5 s on static 2D root grid, including ~1.5–2 s freeze (`00:14`–`00:15`) after clicking `3D` (header flips while canvas waits). `00:16` tilts, `00:17` flashes unlabeled close-up with top metaballs clipped off, `00:18` settles.
- **Structure orbit (`00:19`–`00:24`):** Smooth, gentle orbit across ~4 s (~30–40 deg). Best-paced segment in either video.
- **3D Flow (`00:25`–`00:31`):** `00:25`–`00:26` pulls back; `00:27`–`00:31` drifts gently, exposing repeated label popping.
- **Hover `client` (`00:32`):** Way too fast (~1 s only).
- **Return to Structure (`00:34`–`00:37`):** ~2 s morph, ~2 s settled.
- **Paper theme (`00:38`–`00:46`):** Display popover `00:38`->`00:39`; Paper Structure holds ~2 s; Paper Flow holds ~3 s (`00:44`–`00:46`), exposing label thrashing.

### 2.2 Journey accuracy (10 beats)
1. **Repo World Map, flush 32 px header (`00:01`–`00:03`, Strip 1) — PASS (after blank `00:00`).**
2. **Light KC drawer over light World Map + scrim + scroll fade (`00:04`, Strip 2) — PARTIAL (too brief).**
3. **Dark World Map (`00:07`–`00:08`, Strip 3) — PASS (minor tooltip nit: still reads `Dark board (D)` while dark mode is already active).**
4. **3D Structure compact starburst (`00:18`–`00:19`, Strip 4) — PASS.**
5. **Gentle right-drag orbit (`00:20`–`00:24`, Strip 5) — PASS (weak cursor cue; no right-drag indicator visible).**
6. **3D Flow with dashed mixed-community pills + glyph (`00:27`–`00:31`, Strip 6) — PARTIAL (label flicker: `programs · 102` blinks on/off/on/off; `localView (104/145)` pops in/out).**
7. **Hover `client` (`00:32`, Strip 7) — PARTIAL (too brief, red ring sits over `client` text, bright warm diagonal light shafts stay prominent while graph dims).**
8. **Switch back to Structure — restores orbited pose (`00:34`–`00:37`, Strip 8) — FAIL.** Does not restore Beat 5's pose; zoomed ~1.6–1.7x closer straight-on circular pinwheel; `.github · 7` disappears after `00:35`.
9. **Paper 3D Structure (`00:40`–`00:42`, Strip 9) — PASS (minor: `.github · 7` still missing; Paper node palette nearly monochromatic muted purple/slate-grey).**
10. **Paper 3D Flow (`00:43`–`00:46`, Strip 10) — PARTIAL (severe label thrashing/occlusion: `scripts + tests + ... · 297` teleports bottom -> upper-left -> bottom; `oracle (24/41)` washes out to `acle (24/41)` at `00:45`; `localView` pops; `live-docs` jumps).**

### 2.4 Verdict — **RE-RECORD** (blocked by Beat 8 failure, `00:00` blank frame, label thrashing, and ~1 s dwells)
