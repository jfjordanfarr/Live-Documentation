# 2D Local Map — Closed-Folder Hip Pins & Flow Discipline (Visual Comparison)

**Status:** Historical prototype evidence (2026-12-06, Wave 2 Builder B visual-comparison branch)  
**Viewport:** `1280×800` (sidebar collapsed, fitted frame), headless Chromium via `scripts/browser-lane.mjs`  
**Switch:** `?hipPins=before|option1|option2` (latched at startup before `writeUrlState` strips transient query params; zero permanent Tuning controls; default `"before"` leaves baseline untouched).

---

## Why This Prototype Exists

In the owner's 2026-12-05 Turn 7 & Turn 11 review of the 2D Flow view:

> *"Oh! And in the 2D flow representation which has folders connecting to other folders, I notice that we don't seem to obey or care about the left-right conventions quite as much for connectivity, and where connectors come in and go out. If we're going to draw connections to folders, by golly, we should just put green and blue pins on their hips so that things can go in."*

Auditing `directory-conduits.ts`, `branches.ts`, `directory-flow.ts`, `branch-scene.ts`, `branch-renderer.ts`, `connections.ts`, and `local.css` uncovered three root causes in **Before**:

1. **Closed folders were excluded from Flow ranking:** `exploreBranches` only passed open file cards to `rankBranches`; closed directory boxes were placed afterward alphabetically across columns (`flowColumns` / `placeMembers`), placing consumers in the same column as or left of their providers (`scripts` & `history` dumped in Col 0 left of `types.ts`; `estate`'s `Contracts` & `Hub` in Col 0, `Database` & `PaymentService` in Col 1, `Gateway` & `Portal` in Col 2).
2. **Same-side routing violations:** For same-column pairs, `conduitRoute` routed **right-to-right** (entering a consumer on its `Offers` side) or **left-to-left** (leaving a provider on its `Uses` side).
3. **No hip pins on closed folders:** `createClosedDirectory` explicitly omitted pins, so conduits floated 4 px off arbitrary box midpoints (and card-to-folder conduits ignored card hub pins).

---

## The Two Options Compared

- **Option 1 (`?hipPins=option1`) — Hip pins on visible closed folders only:**  
  Closed folders participate in `rankBranches` network-simplex Flow ranking, `orderBranches` barycenter crossing minimization, `layoutScene` vertical alignment, and pass-through lane reservation. Every visible closed folder with active Flow conduits gets real palette-colored `Uses` (left hip) and `Offers` (right hip) anchor pins (derived strictly from `--role-uses` / `--role-offers` in `palette.ts` — zero hardcoded hues), exchanging sides cleanly under mirror (`data-reads="usesFirst"`) while preserving role colors. Open directories remain transparent membranes whose inner cards and closed subfolders carry their own pins directly.
- **Option 2 (`?hipPins=option2`) — Option 1 + aggregate border pins on open directory membranes:**  
  Adds aggregate `Uses` / `Offers` border pins on leaf open directory membranes holding open cards, consolidating exterior cross-boundary conduits into deduplicated exterior trunks and fanning interior tributaries inside the membrane. Because multi-column open membranes interleave horizontally with external sibling columns, border pins sit on left/right vertical walls when exterior entities stand strictly outside the membrane's column span, and on top/bottom horizontal walls in the forward column gutter when exterior columns overlap (preventing backward loops).

---

## Matched Metrics (`1280×800`, Real Codebases)

All metrics were measured directly from the rendered DOM and SVG paths of each screenshot. `Same-Side Violations` counts conduits departing a provider's `Uses` side or entering a consumer's `Offers` side; `Crossings` counts geometric polyline intersections excluding shared-pin fan-out.

### 1. This Repository — Pinned `packages/explorer/src/client/types.ts` (Flow, 9 open cards in `client` + 7 closed folders)

| Variant | Palette | Reads | Conduit Paths (Tributaries) | Same-Side Violations | Same-Col / Reverse | Crossings | Closed Hip Pins (`U` / `O`) | Membrane Border Pins | Screenshot |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Before** | Graphite Vivid | Offers first | `28` (`0`) | **`6`** | `6` / `10` | `126` | `0` (`0` / `0`) | `0` | [repo-types-before-graphite.png](repo-types-before-graphite.png) |
| **Option 1** | Graphite Vivid | Offers first | `28` (`0`) | **`0`** | `0` / `5`* | **`54`** (-57%) | `12` (`6` / `6`) | `0` | [repo-types-option1-graphite.png](repo-types-option1-graphite.png) |
| **Option 2** | Graphite Vivid | Offers first | `31` (`11`) | **`0`** | `0` / `5`* | `59` (-53%) | `12` (`6` / `6`) | `3` (left/top/right) | [repo-types-option2-graphite.png](repo-types-option2-graphite.png) |
| **Before** | Paper | Offers first | `28` (`0`) | **`6`** | `6` / `10` | `126` | `0` (`0` / `0`) | `0` | [repo-types-before-paper.png](repo-types-before-paper.png) |
| **Option 1** | Paper | Offers first | `28` (`0`) | **`0`** | `0` / `5`* | **`48`** (-62%) | `12` (`6` / `6`) | `0` | [repo-types-option1-paper.png](repo-types-option1-paper.png) |
| **Option 2** | Paper | Offers first | `31` (`11`) | **`0`** | `0` / `5`* | `67` (-47%) | `12` (`6` / `6`) | `3` (left/top/top) | [repo-types-option2-paper.png](repo-types-option2-paper.png) |
| **Option 1 (Mirrored)** | Graphite Vivid | Uses first | `28` (`0`) | **`0`** | `0` / `5`* | **`54`** | `12` (`6` / `6`) | `0` | [repo-types-option1-mirrored-graphite.png](repo-types-option1-mirrored-graphite.png) |

*\*The `5` reverse conduits are genuine cyclic feedback edges among `panels`, `history`, `views`, and `persistence`; each is routed as a subdued dashed arch that still strictly departs the provider's `Offers` hip and enters the consumer's `Uses` hip (`0` same-side violations).*  
*Mirror check (`repo-types-option1-mirrored-graphite.png`): `12/12` closed-folder hip pins flipped horizontally (`Offers` on screen left, `Uses` on screen right) while keeping exact palette role colors (`--role-offers: #5ed6f7`, `--role-uses: #50f2a8`).*

### 2. `estate` Sample — Scan Root (Flow, 6 closed sibling project folders + `Estate.sln`)

| Variant | Palette | Conduit Paths | Same-Side Violations | Same-Col / Reverse | Crossings | Closed Hip Pins (`U` / `O`) | Column Order (Left → Right) | Screenshot |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Before** | Graphite Vivid | `7` | **`3`** | `3` / `1` | `6` | `0` (`0` / `0`) | `Col0: Contracts, Hub, Estate.sln` · `Col1: Database, PaymentService` · `Col2: Gateway, Portal` | [estate-root-before-graphite.png](estate-root-before-graphite.png) |
| **Option 1** | Graphite Vivid | `12` | **`0`** | `0` / `0` | **`0`** | `10` (`4` / `6`) | `Contracts, Database` → `PaymentService` → `Hub` → `Gateway` → `Portal` → `Estate.sln` | [estate-root-option1-graphite.png](estate-root-option1-graphite.png) |
| **Option 2** | Graphite Vivid | `12` | **`0`** | `0` / `0` | **`0`** | `10` (`4` / `6`) | *(Identical to Option 1 — no open directory membrane at scan root)* | [estate-root-option2-graphite.png](estate-root-option2-graphite.png) |

### 3. `estate` Sample — `Hub` Open Beside 5 Closed Sibling Project Folders (Flow, Graphite Vivid)

| Variant | Conduit Paths (Tributaries) | Same-Side Violations | Same-Col / Reverse | Crossings | Closed Hip Pins (`U` / `O`) | Membrane Border Pins | Screenshot |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Before** | `4` (`0`) | **`1`** | `1` / `2` | `3` | `0` (`0` / `0`) | `0` | [estate-hub-open-before-graphite.png](estate-hub-open-before-graphite.png) |
| **Option 1** | `13` (`0`) | **`0`** | `0` / `0` | `7` | `8` (`3` / `5`) | `0` | [estate-hub-open-option1-graphite.png](estate-hub-open-option1-graphite.png) |
| **Option 2** | `16` (`5`) | **`0`** | `0` / `0` | `6` | `8` (`3` / `5`) | `3` (all on `Hub` top wall) | [estate-hub-open-option2-graphite.png](estate-hub-open-option2-graphite.png) |

---

## Candid Visual Critique & Recommendation

1. **Flow ranking + hip pins (`Before → Option 1`) is an unmistakable transformation:**
   - On `estate` root, the tangled 3-column alphabetical grid with 3 same-side loops becomes a zero-crossing, textbook 5-stage layered pipeline (`Contracts + Database → PaymentService → Hub → Gateway → Portal → Estate.sln`). Pure providers (`Contracts`, `Database`) show only their `Offers` hip pin; consumers show `Uses` on the left and `Offers` on the right.
   - On this repo (`client/types.ts`), the vertical tower of 10+ towering loops above `scripts` collapses into a clean left-to-right flow (`engine → shared → types.ts → panels → history → views → persistence → scripts`), cutting crossings by **57–62%** and eliminating all 6 same-side violations on both **Graphite Vivid** and **Paper**.
   - Under **Mirrored (`usesFirst`)**, every folder column, hip pin, card hub, and conduit reflects cleanly (`scripts` on far left with `Uses` on its right hip; `engine` on far right with `Offers` on its left hip) with zero text reversal and identical role colors.
2. **Option 2's honest trade-off (why membrane border pins struggle on real multi-column open folders):**
   - On a simple open folder (`estate` with `Hub` open), aggregating `Contracts`'s 3 connections into one exterior trunk onto `Hub`'s top wall trims 1 crossing (`7 → 6`).
   - However, because an open directory membrane spans multiple Flow columns that interleave horizontally with external sibling folders (`Hub` spans Cols 0–4 under `Contracts`, `PaymentService`, `Gateway`; `client` spans Cols 1–6 under `shared`), **a single left `Uses` pin + single right `Offers` pin is geometrically impossible without backward loops** (an initial vertical-wall-only version produced 3 backward loops on `Hub` and a giant loop over `packages` on `client`).
   - Placing border pins per crossing gutter on the top/bottom horizontal walls eliminates backtracking, but **multiplies pins along the membrane perimeter** (`3` border pins on `Hub`, `3` on `client`), **adds extra interior tributary segments** (`+11` on `client/types.ts`), and **increases crossings on complex views** (`54 → 59` in Graphite Vivid, `48 → 67` in Paper) while forcing the reader's eye to double-hop through a wall junction pin to trace any external dependency.
   - Nested open membranes also force an arbitrary depth cutoff (here, leaf open membranes only) to avoid stacking concentric pins 13 px apart.

### Recommendation

**Adopt Option 1 (hip pins on visible closed folders only, with Flow column ranking and strict `Offers → Uses` routing).** It directly satisfies the owner's mental model — *closed folders are collapsed units with semantic hip pins; open directories are transparent membranes whose contents wear their own pins directly* — achieves `0` same-side violations, `0` crossings on `estate` root, `-57%` to `-62%` fewer crossings on this repository, exact mirror symmetry, and zero double-pin clutter at any nesting depth.
