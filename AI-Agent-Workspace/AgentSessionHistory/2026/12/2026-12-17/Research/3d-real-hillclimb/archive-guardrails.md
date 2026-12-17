# Archive Guardrails for Real-Explorer UI/UX Waves

_Date: 2026-12-17 · Compiled by Project Historian (`59ea1fe5`, strictly text-only across `2026/09`–`2026/12` owner-only turns)._

1. **World Map `w-strands` / `w-root` (`controller.ts:1405–1426`):** **Keep the concept, fix the uncapped craft.** Explicitly requested by the owner (`2026-09-26` L186, `2026-09-27` L1165/L1527, `2026-12-13` Turn 18 L2169) as dangling underside roots/vines showing external dependency weight ("SBOM cruft"). Currently drawn unconditionally with **no cap** on `n` and `pointer-events: none` / no tooltip. Cap/bundle cleanly for dense pieces (`live-documentation` 15+ strands) and make the meaning discoverable on hover/legend.
2. **Bright outside / dark inside (`shell.css:1777`, `controller.ts:4798`):** **Keep light World Map & dark Local Map** (`2026-09-27` L2477, `2026-12-05` Turn 9 L355). **Do not** flip Local Map to light `Paper` (rejected glare on `2026-12-06` Turn 20, `2026-12-10` Turn 4, `2026-12-15` Turns 25 & 27). **Do** fix the unintended dark `#frame-crumbs` / World popovers / bottom pills over `html[data-world-sky="light"]` by matching shell chrome to the active sky.
3. **2D floating pinned pill & dense-graph landing zoom (`far-zoom-overlay.ts`, `camera-intent.ts`):**
   - Lower `PIN_PILL_THRESHOLD` (currently `0.85`, L23 — fires while `13 px` card titles are still readable).
   - Seat pill cleanly **above** the card rim instead of `cardTop - PIN_PILL_HEIGHT * 0.55` (L268–269) + `Math.max(minTop, rawTop)` shoving it over header icons.
   - Tone `.local-pin-pill--primary` (`palette.ts:358–359` `#c9ced8` / `local.css:1649–1652`) down from a harsh off-white slab on `#0c0d10`.
   - Raise `ARRIVAL_FLOOR_RATIO` (`camera-intent.ts:77`, currently `1.2 ** -6 ≈ 0.335` → `4.35 px` micro-text on dense 83-file graphs) and add a sensible floor to `multiPinArrivalFrame` (`L144–155`). Keep reading-size rest intact (never auto-fit on arrival, never auto-switch 2D → 3D).
4. **3D Flow `Kuiper belt` & bloated empty shells (`forceGraphLayout.ts`, `forceGraphShells.ts`):**
   - **Keep** the `Kuiper belt` for degree-0 orphans (`2026-11-02` Turn 3 L224); **never** add hand-placed island centres, rigid orphan shelves (`2026-10-31` Turn 3), 1-cell embryos (`2026-11-07` Turn 2), or forced directory labels on emergent Flow islands. Fix isotropic origin gravity pulling huge orphan sets inward into an unlabeled central heap.
   - `shellRadiusOf` (`forceGraphLayout.ts:104–130`): `SHELL_PADDING = 1.5` / `SHELL_PACKING = 0.6` yields **`26.0×`** bare solid volume (`96%` empty) — tighten cleanly while keeping nested *"embryos in embryos"* and avoiding the Nov 6 pop-size surprise.
5. **3D `Show connections`, `#knowledge-center-btn`, & legend:**
   - Keep `Show connections` **OFF at rest** in 3D (`2026-12-14` Turn 19 L939) with honest hidden-count cue.
   - Keep `#knowledge-center-btn` live count visible as the clickable button label (`2026-12-12` Turn 23).
   - Keep legends concise: **swatch + `<= 2` words, details in tooltip** (`decisions.md` L76); never move file-archetype toggles into the top bar (`2026-12-12` Turn 31).
