# Experiment E: 3D Flow verification after Wave 6 (`d674786c8`)

Tested 2026-12-17 (`21:05Z`) against an immutable copy of shipped `Repo.html` (`2,099` files, built from `d674786c8` on `day/2026-12-17`) using a fresh, zero-bleed blind mouse-only **GPT-6.3 Astra** operator (`session id: 01a285d3-ea91-7810-93af-bd5eca4fd08c`, isolated `cwd` `/tmp/exp-e`, search disabled, no shortcuts, **`0` `/workspaces/` touches** in the `118`-line JSON event log, `450,457` input tokens / `428,384` cached) on **ANGLE D3D12 / NVIDIA GeForce RTX 3090** (`18` actions, `1m45s`, browser lane `134.2 s`).

Prior baselines: [Experiment C](../exp-c-rotated-memory/README.md) · [Experiment D](../exp-d-flow-stability/README.md).

## 1. Click-miss scorecard (`Exp-C → Exp-D → Exp-E`)

| Study | Build | Moving-target **click** misses | Unpinned `<canvas>` sphere double-click → reader | Hover misses during cold Flow settle |
| --- | --- | :---: | :---: | :---: |
| `Exp-C` | `1cc3ae95f` | `2` (`graph-search`, `search-bar.ts`) | Fail | `1` (`002→003`) |
| `Exp-D` | `20a2dfe87` | `1` destructive (`client (18/23)` → `compiler-edges.json`) | **Fail** (`dbo.Traps.sql` `017`, `lostpointercapture` bug) | `1` (`002→003`) |
| **`Exp-E`** | **`d674786c8`** | **`0 / 3`** *(all 3 clicks landed first try!)* | **`PASS`** (`graph-search.ts` `014` opened directly on first try!) | `2` (`002→003`, `003→004` `12 px` shift on hover exit) |

### Clean hits verified in `Exp-E`
- **Structure arrival (`001`):** `tests · 1,147` `(755, 291)`, `packages · 703` `(399, 382)`, `scripts · 190` `(528, 484)` — all immediately visible, zero clipping.
- **Step 9 `client (130/163)` `(919, 373)`:** Clean first-try click, expanded cleanly.
- **Step 11 `client / graph-search · 10` `(763, 300)`:** Clean first-try click, expanded cleanly (zero `compiler-edges.json` hijack).
- **Step 13 `packages/explorer/src/client/search/graph-search.ts` `(711, 405)`:** Direct `dblclick` on the unpinned `<canvas>` sphere opened the reader directly on the first attempt with description, public symbols, and automatic pin.
- **Settled hover & tooltip (`005–009`):** Once acquired, pill `(918, 374)` held steady, pill → rim `(754, 380)` held, pill `(953, 372)` → `Open group` `(1003, 373)` held, and the 3-line tooltip clearly explained `130 of 163 files inside packages/explorer/src/client (33 from other folders)` with zero overlap on neighboring labels.

## 2. Remaining subtleties surfaced cold

1. **Settling pills at `opacity: 0.28` are still readable enough to bait mid-glide aiming (`002 → 003`):** On the `900 ms` still captured during `data-building="shown"`, the operator could still read dimmed `client` at `(579, 565)` and aimed at it `~320 px` before it settled at `(918, 374)`. Raising the veil to `opacity: 0` during `data-building="shown"` (keeping `toBeVisible()` intact) prevents aiming at transient mid-glide labels until they fade in settled.
2. **Whole-scene neighbor label shift on hover (`003 → 004` & `010 → 011`):** In `d674786c8`, `pinRemembered` locked only the *hovered* anchor pill. On hover (`011`), fading non-partners opened inner slots for *other* labels, causing `tests + engine + …` to jump **`257 px`** (`(747, 215) → (490, 290)`), and similarly at `003 → 004` exiting `scripts + tests` hover shifted `client` slightly before `(846, 374)` landed on `slopcop-assets / workspace · 14`. Extending `pinRemembered` to **all** visible labels while `hoveredId !== null` (freezing every still-visible label on its remembered ring+side unless directly overlapped by a non-faded body) eliminates hover-induced label jumps without altering resting 3-ring placement.
3. **File inspection isolates from overview (product design question, unchanged):** Double-clicking `graph-search.ts` reduced `292 → 2` shown files, and `Back` restored the wider overview without the expanded `client` sub-tree.
4. **Cumulative blind 3D drag intent (for owner's eye — Option A untouched):**

| Study | Task / view | Intended `pan` | Intended `orbit` | First-drag mode errors | Recovery drags |
| --- | --- | ---: | ---: | ---: | ---: |
| `Exp-A` | Mixed World/2D/3D (Estate) | `2` | `0` | `1` *(wanted pan, got orbit on Option C)* | `1` |
| `Exp-C` | 3D Flow mental model (Repo) | `0` | `4` | `1` *(wanted orbit, got pan on Option A)* | `1` |
| `Exp-D` | 3D Flow exploration (Repo) | `0` | `2` | `1` *(wanted orbit, got pan on Option A)* | `0` |
| `Exp-E` | 3D Flow exploration (Repo) | `1` | `2` | `1` *(wanted orbit, got pan on Option A)* | `1` |
| **3D-only sum (`C+D+E`)** | **3D Flow (Repo)** | **`1`** | **`8`** | **`3 / 3` (`100%`)** | **`2`** |

## 3. Evidence strip (`002, 004, 009, 010 / 012, 013, 014, 018`)

![Exp-E 8-frame evidence strip](exp-e-strip.jpg)
