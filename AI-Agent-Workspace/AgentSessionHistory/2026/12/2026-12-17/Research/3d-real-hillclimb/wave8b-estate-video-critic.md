# Final Estate Video & Scrollbar Verification (`200491fc`)

Independent blind review of `Dec17-Estate-EndToEnd.webm` (`5.86 MB`, `00:00`–`00:42`, ~1 fps sampling caveat), `Dec17-Estate-EndToEnd-strip.jpg`, `02-02-gateway-panel.png`, `06-06-3d-orbit.png`, `03-estate-gateway-3d-entry.png`, `d04-repo-kc.png`, `m04-kc.png`, `d05-repo-3d-paper.png`, and `16-bugnet-3d-flow.png`.

## Scorecard
1. **Scrollbars visible (`d04`, `m04`, `02-02`) — PASS:** Crisp thin (`~6 px`) right-edge scrollbar thumb clearly visible on all three stills; `d04` `History` remains sharp, uncut, and readable; `02-02` bottom shadow is smooth (~14–16 px) without a harsh grey slab.
2. **Estate `00:00` opening frame — PASS:** Clean, un-dimmed light World Map; no blank dark frame and no accidental hover popover.
3. **3D `□`/`○` endpoints (`03` lossless + `.webm`) — PASS:** All 8 endpoint markers (4 cyan `□`, 4 green `○`) are intact, closed, crisp, and readable as `□` vs `○` (two inner green `○` on `PaymentsController.cs` overlap ~30–40% into a tight figure-8, both individually readable).
4. **Estate right-drag orbit (`06-06` + `.webm`) — PARTIAL:** Pacing & blue `R` badge **PASS** (`00:20`–`00:21`, calm); focused wall aperture **PASS** (calm, recessed muted warm-taupe/bronze frame, zero bright tan/gold glare); **`Contracts · 2` bottom clearance FAIL** (in `06-06`, the 2-sphere blob itself clips the bottom-left edge at `y = 100%` / `x = 0` while its label pill stays inside — capture-script drag angle).
5. **Estate full journey & pointer cue — PASS:** `+ Add another folder` shifts cleanly, zoomed Portal pan-only keeps exact scale (`~24%` right-face width), Pin Tray shows both single-line paths cleanly, pin badge `0 → 1 → 2`, comfortable 2–4 s dwells, clean `L`/`R` release.
6. **Paper 3D (`d05`) — PASS:** `?` button matches `0 pins` crisp 1 px dark border; foreground, diagonal, and dimmed rear containment wires are all unbroken and cleanly legible.
7. **`BugNET` Flow (`16`) — FAIL (non-video):** Top-right unlabeled pink/blue cluster (`~x = 75%–79%`) still sliced flat at the header border (`0 px` clearance).

## Estate video verdict: `RE-RECORD` (capture-script orbit angle only — zero product defect)
Adjust the right-drag orbit endpoint so the entire 2-sphere `Contracts · 2` blob stays cleanly inside the viewport during `00:22`–`00:24` / `06-06-3d-orbit.png`.

## Re-record spot-check addendum (`5ae050f9`, `44.20 s`, `6.16 MB`) — **`SHIP`**
After flipping the right-drag orbit drag endpoint in `record-walkthroughs.mjs`, `5ae050f9` verified `05-05-3d-pan.png`, `06-06-3d-orbit.png`, and `Dec17-Estate-EndToEnd-strip.jpg`:
- **Orbit & viewport bounds — PASS:** Genuine 3D parallax orbit (`Contracts · 2` `(233,593) → (388,438)`). Zero clipping against `x=0`, `x=1280`, `y=97`, `y=736`, or `y=800` (`GatewayClient` top `y≈167`, `Post` pill right `x≈1131`, `GatewaySettings` bottom `y≈683`, entire `Contracts · 2` 2-sphere blob + pill within `x≈325..454, y≈394..516`).
- **All 12 strip tiles — PASS:** Clean opening frame, visible thin right-edge scrollbar on Tile 2 (no sliced bottom line), unclipped endpoints on Tile 4, calm recessed aperture on Tile 6, clear `+ Add another folder` on Tile 9, and single-line unwrapped paths in Pin Tray on Tile 12. **Verdict: `SHIP`.**
