# Visual Grand Unification Wave 2 — Cold Visual Audit (`dof-pure`, World Map LOD, 3D Interior Peek & UI Harmonization)

*Audited cold on December 16, 2026 by GPT-6.3 Astra XHigh on the rebuilt Wave 2 `dist/explorer` bundles in Chromium through `scripts/browser-lane.mjs --label astra --max-seconds 300`. Grounded in Owner Turns 18–24 of the [December 16 session record](../../2026-12-16.1.record.md#turn-22-2026-12-16t160037z); prior round: [Visual Unification Wave 1](../visual-unification/README.md).*

---

## Executive Verdict & Three Audit Holds Fixed Immediately Post-Audit

- **Optical verdict (`dof-pure` empirically rejected as default):** **Keep `Clear glass` + Turn 17 neighbor bounce (`"clear"`) as default.** Across 48 locked live WebGL frames (Day, Night, Paper × Rest, Hover), pure optical Depth-of-Field without dimming (`"dof-pure"`) preserved physical light continuity **but let full-brightness blurred neighbors out-shout the crisp pinned subject** (`Web.config` competing equally with `GatewaySettings.cs` in Gateway; the bright soft blue cluster on the left out-shouting `history · 32` in Repository; purple groups merging on Paper). Dimmed DoF remains available as an optional sharper-separation alternative, while Clear yields the clearest file–wire–folder relationship.
- **Three concrete defects Astra caught and held sign-off on (all three fixed at root cause immediately after the audit before the final verification gate):**
  1. **3D In-Place Interior Peek click-jump (`forceGraphView.ts` around `activatePeekedFile`):** Approaching closed `client · 25` smoothly preserved membership (`671` animation samples, `5` file names entering at `95.23 px`, peek ending at `74.49 px`), **but a single short press on `index.ts` triggered full-graph pin regrouping (`onToggleNode`)** — flinging `index.ts` from `(608, 251)` to `(77, 443)`, exploding `client · 25 → 89` (`181 → 555 px` radius; `663 px` / `x = −20` on a fresh `212 px` run), and shifting `cursor.test.ts` by `287 px` (`(551, 442) → (734, 664)`, `25 → 24`).
  2. **World Map return-trip label stranding (`worldMap/controller.ts` around `1518–1549`):** Zooming Gateway `56.07 → 300.85 → 56.07 px` (`35` wheel steps in and `35` back out) returned every building to its original center while stranding three piece labels below the board (`payments` `277 px` left / `264 px` down; on wheel replay, `payments`, `sqlserver`, and `oracle` stuck `260`, `196`, and `193 px` left of center) because stale side offsets retained zero travel cost.
  3. **Phone wire-panel & piece-panel scroll fold (`390 × 844`):** Zero page-width overflow and `0 / 3,204` sampled peeled-wire centerline hits (`12.02 / 12.01 px` phone clearance, `83.44 / 59.47 px` desktop), **but action controls fell below the panel scroll fold** — `One at a time` started at `480 px` inside a `426 px` panel, `‹` `›` / `Show all` sat at `308 px` in `209 px`, and Portal / SQL Server external links sat at `367` / `348 px` inside `240 px`.
- **Post-audit verification:** All three defects were fixed directly at root cause (`activatePeekedFile` preserving packed membership & projected position during attention apply; `worldMap/controller.ts` recomputing side anchors against current outlines and discarding distant stale candidates on zoom return; flex-pinned wire-panel action bar keeping `One at a time`, `‹` `›`, and `Show all` above the scroll fold on phones) prior to the final full verification gate.

---

## 1. Pure Optical Depth-of-Field (`dof-pure`) vs. Clear + Bounce & Dimmed DoF (`48` Locked WebGL Frames)

Matched fixed cameras, exact projected sphere centers and radii within each room (`Day` & `Night` on `Graphite Vivid`; `Paper` daylight), alternating Rest and Hover on `client/index.ts` (Repository) and `PaymentsController.cs` (Gateway).

Measured lossless RGB deltas (`Clear bounce on` minus `Clear bounce off`) within the inner `87%` projected radius of `GatewaySettings.cs`:

| Sky / Palette | Rest Peak (`R, G, B`) | Hover Peak (`R, G, B`) | Mean Red (`Rest → Hover`) | Distant `Web.config` Peak |
| --- | --- | --- | ---: | --- |
| **Day** (`Graphite Vivid`) | `106, 24, 8` | `144, 43, 13` | `12.13 → 17.46` | `3, 2, 2` / `2, 2, 2` |
| **Night** (`Graphite Vivid`) | `79, 28, 20` | `105, 48, 28` | `8.60 → 12.47` | — |
| **Paper** (daylight) | `18, 11, 3` | `31, 18, 5` | `1.27 → 2.25` | — |

In Repository, adjacent `cursor.ts` reached `(27, 14, 8)` at rest with a facing shoulder and no convincing extra opening (no new blind false-positive run was conducted on this Wave 2 GPU pass; earlier `Lighting.html` SwiftShader daylight means were `10.51 → 15.31`, differing across renderers).

![48 locked live WebGL frames comparing Clear bounce off, Clear bounce on, Dimmed DoF, and Pure DoF across Repository and Gateway under Day, Night, and Paper](./dof-pure-compare.jpg)

---

## 2. World Map Continuous Semantic Zoom LOD (`L0–L3`), `ask.slice` & Return-Trip Label Audit

Measured across `129` wheel samples and a `153`-step scale sweep on Estate and Repository:
- **LOD bands holding cleanly on zoom-in:**
  - `L0` floor (`0.08` / `6.72 px` span): `0` doors, `0` piece names, `0` strands, `0` shadow filter; at `21 px` regions + trunks read cleanly.
  - `L1` (`34 px`): `7` names, `13` compact doors, `0` subtitles, `0` idle animation on unfocused flows.
  - `L2` (`56.07 px` Estate / `45.04 px` Repo): `7` subtitles visible.
  - `L3` (`192–295 px`): Gateway's `POST` aperture expands from `10 × 10 px` to a slanted wall-aligned `13.91 × 23.99 px` box.
  - First observed transitions with hysteresis: upward `30.1`, `43.6`, `162.9 px`; downward `139.7`, `35.7`, `22.8 px`.
- **Return-trip defect caught in Frame 06 (`56.07 → 300.85 → 56.07 px`):** `payments` drifted `277 px` left and `264 px` down while its building stayed at `(758, 404)` (fixed post-audit in `worldMap/controller.ts`).
- **`ask.slice` & `- Links:` check:** `CLOUD` slice showed `Showing 2 of 7` + `Show all` + two short boundary-crossing stubs at Gateway's wall; `Portal` alone transitively resolved to all `7` pieces with no reduced-count chip; `web-tree-sitter` displayed honest `"No folder in this scan"` beside its external `Tree-sitter docs ↗` link (`- Links:` external links verified by arrow + underline apart from rounded internal nav pills; route labels also use underlining).

![World Map continuous zoom strip L0 through L3 and return trip (showing Frame 06 pre-fix label stranding) alongside CLOUD 2-of-7 slice and pinned SQL Server / Oracle panels](./world-lod-strip.jpg)

---

## 3. 3D In-Place Interior Peek & Floor Footprints (`client · 25`)

Measured across `671` animation samples on a continuous in-and-out approach to closed `client · 25` (Repository Flow, `history · 32` pinned):
- **Zoom approach held smoothly (`Frames 01–04`):** Eight floor footprints stayed visible at overview; `client` held one fixed world position; five file names arrived smoothly at `95.23 px` projected radius and peek ended cleanly at `74.49 px`.
- **Selection click-jump caught (`Frames 05–09`):** Pressing `index.ts` flung it from `(608, 251)` to `(77, 443)` and exploded `client · 25 → 89` (`181 → 555 px` radius) while pressing `cursor.test.ts` shifted it `287 px` (`25 → 24`) — fixed post-audit in `forceGraphView.ts` so pressing a peeked file preserves packed membership and projected coordinates unless explicitly expanded.

![3D Interior Peek contact strip showing smooth zoom entry at 64 to 163 px radius and the pre-fix click-jump discontinuity on pressing index.ts and cursor.test.ts](./interior-peek-strip.jpg)

---

## 4. Plain-English Wire Panel, Browser-Native `Export to PDF` & Hosted `Walkthroughs`

- **Plain-English wire controls:** Replaced agent-invented `"Follow"` / `"Next"` / `"Gather"` with **`Go to <target>`**, **`One at a time`**, **`‹` `›`**, and **`Show all`**. Across `3,204` sampled peeled-wire centerline points (desktop + `390 × 844` phone), **`0 / 3,204`** hit the panel (`83.44 / 59.47 px` desktop min clearance; `12.02 / 12.01 px` phone min clearance).
- **Phone scroll fold caught (`390 × 844`):** `One at a time` (`480 / 426 px`) and `‹` `›` / `Show all` (`308 / 209 px`) sat below the panel scroll fold prior to the post-audit flex-pinned footer fix (Portal / SQL Server panel links also scrolled below `240 px` at `367 / 348 px`, with the pin tray crossing the panel's lower-right edge).
- **Browser-native `Export to PDF` & hosted `Walkthroughs`:** Popover reads `Export comparison` / `Export 2 sheets` with plain guidance (`"Choose Save as PDF in the print dialog for posters or sharing."`) over zero-serializer `window.print()` + `@page local-map` (Turn 24); hosted Knowledge Center `Walkthroughs` marks `Live Documentation` as `Here` with all 3 local sample destinations returning HTTP `200`, and standalone `Estate.html` omits the hosted card cleanly.

![Wave 2 UI verification sheet: World Map external links vs rounded pills, CLOUD slice, plain-English wire panel, browser-native Export to PDF dialog, hosted Walkthroughs, and pre-fix phone scroll fold](./ui-wave2-check.jpg)
