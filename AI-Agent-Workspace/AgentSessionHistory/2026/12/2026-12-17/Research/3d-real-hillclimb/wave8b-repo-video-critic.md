# Final Repo Video & Pose-Restore Verification (`aa28804a`)

Independent blind review of `Dec17-Repo-Hybrid-and-Themes.webm` (`10.38 MB`, `76` sampled frames `00:00`–`01:15`, ~1 fps sampling caveat), `Dec17-Repo-Hybrid-and-Themes-strip.jpg`, and lossless `1280×800` PNGs `05-05-3d-struct-orbit.png`, `07-07-flow-hover-client.png`, and `08-08-struct-pose-restored.png`.

## Scorecard
1. **Opening frame (`00:00`) — PASS:** Crisp, fully rendered, un-dimmed light Repo World Map; no blank dark frame or leftover scrim.
2. **Light KC drawer (Beat 2, Strip 2) — PASS:** Held across `00:03`–`00:05` (`~3 s`); thin (`~6 px` native) dark-slate scrollbar thumb (`#404855`/`#5D6572`) on light-slate track (`#DDE0E5`) visibly rendered; `History` cleanly readable. *(Minor note: thumb starts alongside the header row above the divider.)*
3. **Dark World Map (Beat 3, Strip 3) & entry — PASS:** Crisp dark board, crescent moon, `Light board (D)` tooltip; enters directly into dark 2D with no Dark → Light flash in any sampled frame.
4. **3D Structure starburst & gentle right-drag orbit (Beats 4–5, Strips 4–5) — PASS:** Distinct bright-blue `R` pointer cue (`00:35`–`00:37`), monotonic orbit, cleanly released to red ring at `00:38`.
5. **3D Flow label stability (Beats 6 & 10) — PARTIAL:** Dashed mixed vs. solid pure pills clearly distinct; `programs · 102` (`15/15` Dark + `6/6` Paper) and `scripts + tests + ... · 297` (`15/15` + `6/6`) rock-solid; `oracle` crisp; settled Dark Flow (`00:49`–`00:56`) and Paper Flow (`01:10`–`01:15`) rock-solid (10 labels, zero blinks). During late Dark Flow settle (`00:42`–`00:49`), `live-docs (129/185)` jumps bottom-left → upper-right → bottom-center → bottom-left (`00:46`–`00:49`) and `procedures · 31` drops for 1 sample at `00:43`.
6. **Hover `client` (Beat 7, `07-07`) — FAIL (capture pointer position):** Hold `~2–4 s` **PASS**; bright diagonal doorway light shafts **GONE** (`mean luma ~26–30`, subtle recessed frames only); pointer ring centered at `(522, 341)` crosses the closing `)` of `client (82/125)` and grazes `5`.
7. **Structure pose restore (Beat 8, `05-05` vs `08-08`) — PARTIAL:**
   - **Camera angle, zoom, floor tilt — PASS (exact match):** `0` pixels with `max|ΔRGB| > 3` across every unobstructed wall, floor, room edge, and doorway (`max Δ ≤ 2`).
   - **3D cluster positions — PASS (exact match):** `.devcontainer` `max Δ = 0`, `.github` `max Δ = 1`, `tests` & `Live-Documentation` exact zero displacement; only `2.23%` of total frame pixels changed (`Δ > 3`), solely from the pointer cue and 2D labels/leaders.
   - **`.github · 7` visibility — PASS:** Exact same position (`0/2,700` px `Δ > 3`), stays visible into Paper.
   - **2D label pills:** 5 unchanged (`tests`, `Live-Documentation`, `.github`, `.devcontainer`, `.agents/...`); 3 moved to neighboring sides of the same unchanged 3D clusters (`packages`, `docs`, `scripts`).
   - **Defect queued for next pass:** 3 extra interior `peek-file` pills (`tree-sitter-c-sharp.wasm`, `historyPack.ts`, `template.html`) appear over `packages` on return (plus 1-sample `computeLibrary.ts` pop at `01:00`) and persist into Paper Structure (stale `peekArrivalDistance` / `peekZoomEngaged` across layout return).
8. **Paper 3D Structure & Flow (Beats 9–10) — PASS:** Clean transition, crisp borders/wires, `6/6` identical Paper Flow frames ending cleanly.

## Repo video verdict: `RE-RECORD` (after next hillclimb pass)
Exact items queued: (1) hover pointer cue offset off `client (82/125)` `)`; (2) preserve `peekArrivalDistance` / `peekZoomEngaged` & label-side memory across Flow → Structure return so `packages` does not spawn 3 interior file pills; (3) stabilize `live-docs` late Dark Flow settle jump (`00:46`–`00:48`) and trim long static idle wait before Structure orbit.
