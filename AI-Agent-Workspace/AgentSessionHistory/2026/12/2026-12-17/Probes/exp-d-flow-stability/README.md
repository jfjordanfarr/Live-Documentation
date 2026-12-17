# Experiment D: 3D Flow transition, tooltip, and targeting (`20a2dfe87`)

Tested 2026-12-17 (`20:44Z`) against an immutable copy of shipped `Repo.html` (`2,099` files, built from `20a2dfe87` on `day/2026-12-17`) using a fresh, zero-bleed blind mouse-only **GPT-6.3 Astra** operator (`session id: 01a285c0-0d06-7880-bcf8-4796615c1369`, isolated `cwd` `/tmp/exp-d`, search disabled, no shortcuts, **`0` `/workspaces/` touches** in the `112`-line JSON event log, `423,773` input tokens / `402,032` cached) on **ANGLE D3D12 / NVIDIA GeForce RTX 3090** (`17` actions, `1m40s`, browser lane `139.4 s`).

Prior baseline: [Experiment C](../exp-c-rotated-memory/README.md).

## 1. Confirmed improvements

- **Structure arrival (`001`):** All three landmarks (`tests · 1,147` `(765, 515)`, `packages · 703` `(385, 385)`, `scripts · 190` `(728, 301)`) were immediately visible with no clipping or overlap.
- **Hover dependability & obstacle-aware tooltip once settled (`005–008`):** Hovering `client (117/150)` `(819, 324)` displayed the 3-line fraction explanation (`117 of 150 files inside packages/explorer/src/client (33 from other folders)`) with **zero overlap** on neighbor labels. Moving from pill → cluster rim `(755, 366)` and pill `(873, 324)` → `Open group` button `(914, 324)` preserved the tooltip and highlighted the button cleanly.
- **Folder vs. community legibility:** Operator distinguished pure folders (solid border, single count) from mixed communities (dashed border, dependency icon, fractional count) and confirmed the `client` tooltip settled the distinction without opening a legend.
- **Primary expansion click (`009`):** Clicking `client (117/150)` at `(818, 324)` expanded it cleanly on the first try.

## 2. Three concrete defects caught live

1. **Wrong-target click on nested `client (18/23)` (`011`, `(786, 499)`):** `events.jsonl` recorded `before.hit` as `button.force-graph-label "client (18/23)"` before the 6-step `mouse.move` + click, yet the click opened unrelated Go file `tests/integration/programs/go/depot/expected/compiler-edges.json` and replaced the entire map. *(Operator also observed layout continuing to shift at `010`.)*
2. **Actionable-looking labels shown mid-glide (`002 → 003`, `(686, 357)`):** After clicking Flow (`002`), the server captured after `900 ms` while `building` was still `"shown"` (before the `~2.0 s` `"rested"` exit). The full-opacity `client` pill appeared at `(686, 357)` mid-glide, baiting a hover that landed on `csharp / basic / compiler-edges` once `client` finished gliding to `(819, 324)`.
3. **Double-clicking an unpinned canvas file sphere did not open the reader (`017`, `(474, 394)`):** Double-clicking `dbo.Traps.sql`'s unpinned sphere pinned and isolated it without opening the reader (unlike rapid double-click on a label pill); a second double-click on its pinned label pill at `018` `(557, 431)` opened `tests/integration/programs/csharp/designers/Database/dbo.Traps.sql`.

## 3. Honest correction to `20a2dfe87` expand-`client` drift measurement

In `20a2dfe87`'s commit note, the scripted probe reported `tests + engine` drift dropping `530 → 51 px`. Inspecting `verify-w4.mjs` and `forceGraphLabels.ts` revealed the probe clicked `client`'s **pre-hover** center `(841.5, 343.4)` after a `600 ms` hover dwell had snapped `client`'s pill `~25 px` inward to `(828, 324)` (clearing the `23 px`-tall pill), so the probe missed the click (`n: 12 → 8, gs: null`) instead of actually expanding `client`.

In `Exp-D`, where `client` genuinely expanded at `009`:
- `tests + engine + …`: `(490, 365) → (364, 375)` (**`126 px`**, down from `530 px` = **`-76.2%`**, not `51 px`).
- `e2e (146/207)`: `(817, 465) → (857, 307)` (**`163 px`**).
- `client (117/150)`: `(828, 324) → (792, 449)` (**`130 px`**).

The hover-dwell `~25 px` pill jump is itself a real human click-miss bug queued directly into the next fix round alongside the three defects above.

## 4. Cumulative blind drag-intent tally (`Exp-A`, `Exp-C`, `Exp-D`)

| Study | Task / view | Intended `pan` | Intended `orbit` | Mode errors | Recovery drags |
| --- | --- | ---: | ---: | ---: | ---: |
| `Exp-A` | Mixed World/2D/3D (Estate) | `2` | `0` | `1` *(wanted pan, got orbit on Option C)* | `1` |
| `Exp-C` | 3D Flow mental model (Repo) | `0` | `4` | `1` *(wanted orbit, got pan on Option A)* | `1` |
| `Exp-D` | 3D Flow exploration (Repo) | `0` | `2` | `1` *(wanted orbit, got pan on Option A; left-drag panned `207 px` at `015`)* | `0` |

## 5. Evidence strip (`002, 003, 005, 008 / 009, 010, 011, 017`)

![Exp-D 8-frame evidence strip](exp-d-strip.jpg)
