# Screenshots (2026-12-18)

- **Date:** 2026-12-18
- **Record:** [2026-12-18.1.record.md](../2026-12-18.1.record.md)
- **Note:** All PNGs below were copied verbatim via `cp` from `/tmp/ld-audit-out/` (`9` files, `1,195,593 B`), `/tmp/ld-visual/` (`16` files, `4,957,163 B`), exact-seek Turn-9 extraction (`1` file, `594,356 B`), and `/tmp/ld-turn10/visual/` (`4` files, `167,626 B`) — **`30` files, `6,914,738 B` total (`6.59 MiB`)**. Dimensions were read from PNG IHDR headers (never opened inline by Root). **None are owner-accepted yet.**

## Visual transformation — before / after plates (`2884×900`)

LEFT = Turn-8 baseline (`da54ad4ab`); RIGHT = final shipped surface (right halves on `ba-01`, `ba-07`, `ba-10`, `ba-13`, and `ba-14` were captured on the listed earlier commits whose corresponding surfaces were untouched by subsequent commits through `921e00031`).

| File | Subject | Dimensions | Bytes | Commit base (L → R) | Status |
| --- | --- | ---: | ---: | --- | --- |
| [ba-01-world-estate-light.png](ba-01-world-estate-light.png) | World Map, Estate light at rest (quiet default, 48 px header, sculpted regions) | `2884×900` | `188,888` | `da54ad4ab` → `d14acab59` | `critic-verified (SHIP, not owner-accepted)` |
| [ba-03-world-estate-hub-pinned.png](ba-03-world-estate-hub-pinned.png) | World Map, Estate Hub pinned with evidence panel and dock | `2884×900` | `264,157` | `da54ad4ab` → `921e00031` | `critic-verified (SHIP, not owner-accepted)` |
| [ba-07-2d-estate-dark.png](ba-07-2d-estate-dark.png) | 2D Local Map, Estate dark (luminance lift, cards, dock) | `2884×900` | `322,269` | `da54ad4ab` → `38ba21a3c` | `critic-verified (SHIP, not owner-accepted)` |
| [ba-10-3d-estate-flow.png](ba-10-3d-estate-flow.png) | 3D Local Map, Estate Flow (chamber, lighting, opening sightline) | `2884×900` | `298,922` | `da54ad4ab` → `d14acab59` | `critic-verified (SHIP, not owner-accepted)` |
| [ba-13-knowledge-center.png](ba-13-knowledge-center.png) | Knowledge Center drawer over map | `2884×900` | `233,137` | `da54ad4ab` → `d14acab59` | `critic-verified (SHIP, not owner-accepted)` |
| [ba-14-scanner-arrival.png](ba-14-scanner-arrival.png) | Blank scanner arrival screen | `2884×900` | `73,325` | `da54ad4ab` → `04c8b4e9f` | `critic-verified (SHIP, not owner-accepted)` |

## Matched style fork — `A | B` plates (`2884×900`)

LEFT = Direction A (shipped architectural-model finish, recommended); RIGHT = Direction B (runtime DOM/CSS technical-illustration overlay inside the shipped Explorer). Plates `01`, `02`, and `06` were captured on `d14acab59` (corresponding surfaces untouched by `921e00031`); plates `03`, `200-dense-light`, and `200-dense-l2` were re-captured on `921e00031` with the `.pin-tray` flattening fix and door-port reservation.

| File | Subject | Dimensions | Bytes | Commit base | Status |
| --- | --- | ---: | ---: | --- | --- |
| [plate-01-estate-light-AB.png](plate-01-estate-light-AB.png) | Estate light at rest (`A` winner) | `2884×900` | `167,900` | `d14acab59` | `critic-verified (SHIP, not owner-accepted)` |
| [plate-02-estate-dark-AB.png](plate-02-estate-dark-AB.png) | Estate dark at rest (`A` winner) | `2884×900` | `168,799` | `d14acab59` | `critic-verified (SHIP, not owner-accepted)` |
| [plate-03-estate-hub-pinned-AB.png](plate-03-estate-hub-pinned-AB.png) | Estate Hub pinned with `.pin-tray` flattened in `B` (`A` winner) | `2884×900` | `220,130` | `921e00031` | `critic-verified (SHIP, not owner-accepted)` |
| [plate-06-repo-light-AB.png](plate-06-repo-light-AB.png) | Repository board light at rest (`A` winner) | `2884×900` | `142,793` | `d14acab59` | `critic-verified (SHIP, not owner-accepted)` |
| [plate-200-dense-light-AB.png](plate-200-dense-light-AB.png) | Synthetic `Board-200 L1` light (`A` narrow winner) | `2884×900` | `756,870` | `921e00031` | `critic-verified (SHIP, not owner-accepted)` |
| [plate-200-dense-l2-AB.png](plate-200-dense-l2-AB.png) | Synthetic `Board-200 L2` dense (`B` narrow winner; port `(1215, 325)` clear) | `2884×900` | `1,143,119` | `921e00031` | `critic-verified (SHIP, not owner-accepted)` |

## Visual transformation — motion contact sheet & final individual stills

| File | Subject | Dimensions | Bytes | Commit base | Status |
| --- | --- | ---: | ---: | --- | --- |
| [dec18-walkthrough-4x3.png](dec18-walkthrough-4x3.png) | `4×3` stepped contact sheet (`12/12` populated, `0` blank) from `dist/VisualUnification/Dec18-Visual-Transformation.webm` (`35.64 s`, `1280×720`, `25 fps`, `V_VP8`) | `1713×726` | `518,340` | `921e00031` | `critic-verified (SHIP, not owner-accepted)` |
| [final-2d-02-fit.png](final-2d-02-fit.png) | 2D Local Map Dark Fit (`export.ts` compact internal pill, `6/6 px` socket clearance) | `1440×900` | `184,896` | `d14acab59` (pre-2-line 3D-only guard; identical 2D/shell code) | `critic-verified (SHIP, not owner-accepted)` |
| [final-3d-10p-paper.png](final-3d-10p-paper.png) | 3D Local Map Estate Flow, `Paper` palette (outer rim lift, opening sightline) | `1440×900` | `149,639` | `d14acab59` | `critic-verified (SHIP, not owner-accepted)` |
| [final-kc-13-repo.png](final-kc-13-repo.png) | Repository Knowledge Center drawer (`Reading stops → Walkthroughs → Blank copy`, `456 px`, `20%` scrim) | `1440×900` | `123,979` | `d14acab59` | `critic-verified (SHIP, not owner-accepted)` |

Critique series: [Research/visual-direction/README.md](../Research/visual-direction/README.md) (final sign-off in [astra-final-signoff.md](../Research/visual-direction/astra-final-signoff.md)).

## 2D far-zoom directory pills — v4 keeper stills

| File | Subject | Dimensions | Bytes | Commit base | Status |
| --- | --- | ---: | ---: | --- | --- |
| [2d-pill-v4-02-fit.png](2d-pill-v4-02-fit.png) | Dark Fit (`02-fit.png`), v4 directory pills and stepped-contour tethers | `1440×900` | `176,257` | `6971ae0a0` (captured `02:22:59Z` on `13455a754`) | `critic-verified (SHIP, not owner-accepted)` |
| [2d-pill-v4-05-paper-fit.png](2d-pill-v4-05-paper-fit.png) | Paper Fit (`05-paper-fit.png`), v4 directory pills and stepped-contour tethers | `1440×900` | `194,485` | `6971ae0a0` (captured `02:23:10Z` on `13455a754`) | `critic-verified (SHIP, not owner-accepted)` |
| [2d-pill-v4-06-structure-2d.png](2d-pill-v4-06-structure-2d.png) | 2D Structure Fit (`06-structure-2d.png`), v4 directory pills and tethers | `1440×900` | `87,476` | `6971ae0a0` (captured `02:23:03Z` on `13455a754`) | `critic-verified (SHIP, not owner-accepted)` |

Critique series: [Research/2d-pill-verification/README.md](../Research/2d-pill-verification/README.md) (final v4 ruling in [astra-2d-v4-report.md](../Research/2d-pill-verification/astra-2d-v4-report.md); note `01-arrival` had no v3 counterpart attached).

## Live World Map baseline (`25`–`28`)

Captured alongside the v1 2D check (`00:51:32–00:51:37Z` on `HEAD` `8dd0ca01f`; latest Explorer client commit `49392a810`).

| File | Subject | Dimensions | Bytes | Commit base | Status |
| --- | --- | ---: | ---: | --- | --- |
| [world-baseline-25-estate-pinned-hub-trail.png](world-baseline-25-estate-pinned-hub-trail.png) | Estate World Map, Hub pinned/active, connections On | `1280×800` | `147,898` | `49392a810` (captured on `8dd0ca01f`) | `critic-inspected baseline (not owner-accepted; floating-address clutter live)` |
| [world-baseline-25b-estate-pinned-hub-quiet.png](world-baseline-25b-estate-pinned-hub-quiet.png) | Estate World Map, Hub pinned/active, connections Off | `1280×800` | `143,817` | `49392a810` (captured on `8dd0ca01f`) | `critic-inspected baseline (not owner-accepted; floating-address clutter persists)` |
| [world-baseline-25c-estate-pinned-payments-trail.png](world-baseline-25c-estate-pinned-payments-trail.png) | Estate World Map, Payments pinned/active, connections On | `1280×800` | `136,609` | `49392a810` (captured on `8dd0ca01f`) | `critic-inspected baseline (not owner-accepted)` |
| [world-baseline-26-estate-light-rest.png](world-baseline-26-estate-light-rest.png) | Estate World Map, light theme at rest | `1280×800` | `97,286` | `49392a810` (captured on `8dd0ca01f`) | `baseline capture (not owner-accepted; not attached to Part B critique)` |
| [world-baseline-27-repo-light-rest.png](world-baseline-27-repo-light-rest.png) | Repository board World Map, light theme at rest | `1280×800` | `96,371` | `49392a810` (captured on `8dd0ca01f`) | `baseline capture (not owner-accepted; not attached to Part B critique)` |
| [world-baseline-28-estate-dark-rest.png](world-baseline-28-estate-dark-rest.png) | Estate World Map, dark theme at rest | `1280×800` | `115,394` | `49392a810` (captured on `8dd0ca01f`) | `baseline capture (not owner-accepted; not attached to Part B critique)` |

Critique reference: Part B of [astra-2d-world-report.md](../Research/2d-pill-verification/astra-2d-world-report.md#L44) (inspected `25`, `25b`, `25c` as images 6–8) and [Research/world-map-critique/astra-040-100.md](../Research/world-map-critique/astra-040-100.md).

## Turn 9 crossing scrutiny (`2560×800`)

| File | Subject | Dimensions | Bytes | Source | Status |
| --- | --- | ---: | ---: | --- | --- |
| [dec17-crossing-1020-1100-exact.png](dec17-crossing-1020-1100-exact.png) | Exact-seek `4×2` strip of `Dec17-Repo-Hybrid-and-Themes.webm` (`10.20, 10.36, 10.44, 10.52, 10.60, 10.68, 10.76, 11.00 s`), showing the building wipe spawning `~101 px` above `live-documentation` | `2560×800` | `594,356` | `Dec17-Repo-Hybrid-and-Themes.webm` (`2026-12-17T14:51Z`) | `forensic capture` |

## Turn 10 verification keepers (`289910c37`)

| File | Subject | Dimensions | Bytes | Commit | Status |
| --- | --- | ---: | ---: | --- | --- |
| [turn10-estate-state-d-fit.png](turn10-estate-state-d-fit.png) | Estate World Map in State D (`hub` + `portal` pinned, panel dismissed via `×`, `fit()`): all `5` union wires bright (`0` `.dim-trail`), `portal`/`gateway`/`contracts`/`hub`/`payments` undimmed, `sqlserver`/`oracle` dimmed, `2 pins` tray visible | `1280×800` | `104,466` | `289910c37` | `verifier-inspected SHIP (72f443bc; not owner-accepted)` |
| [turn10-hdr-light-1280.png](turn10-hdr-light-1280.png) | Light World Map `1280×64` top bar with restored bordered `Knowledge Center` button + `2,101 files` count chip (`3.62:1` border vs header) | `1280×64` | `10,899` | `289910c37` | `verifier-inspected SHIP (72f443bc; not owner-accepted)` |
| [turn10-hdr-dark-1280.png](turn10-hdr-dark-1280.png) | Dark World Map `1280×64` top bar with restored bordered `Knowledge Center` button + recessed `2,101 files` chip (`3.54:1` border vs header) | `1280×64` | `9,442` | `289910c37` | `verifier-inspected SHIP (72f443bc; not owner-accepted)` |
| [turn10-hdr-dark-1280-kc.png](turn10-hdr-dark-1280-kc.png) | Dark World Map `1280×260` with `Knowledge Center` drawer open (distinct tinted active button vs closed focus ring) | `1280×260` | `42,819` | `289910c37` | `verifier-inspected SHIP (72f443bc; not owner-accepted)` |
