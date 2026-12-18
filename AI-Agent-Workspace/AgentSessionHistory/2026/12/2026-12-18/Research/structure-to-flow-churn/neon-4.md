# Multi-model design churn — Gemini 4 Neon (2026-12-18)

- **Date:** 2026-12-18
- **Model:** `Gemini 4 Neon` (`research` subagent `cbb22d41-0e52-49fd-a41f-ecdf7c458dd3`, `Model: inherit`, strictly read-only; runtime and token count not recorded on handback)
- **Base commit:** `7add76ffb` (`day/2026-12-18`)
- **Prompt:** [prompt.md](prompt.md)
- **Status:** **`[AGENT-ONLY]` unbuilt design proposal** — independent candidate architecture; not verified in a browser and not owner-accepted.
- **Related:** [README.md](README.md) · [2026-12-18.1.record.md](../../2026-12-18.1.record.md#turn-10-2026-12-18t154843z)
- **Archived from:** `/tmp/ld-turn10/neon-4.md` (`28,506 B`, `144` newlines, trailing newline present; `0` Markdown links, max inner backtick run `1`; preserved unfenced and byte-for-byte verbatim below `---`).

---

# Gradual `Structure`-to-`Flow` & Seamless 3D↔2D Membrane Continuity

**Primary proposal (Gemini 4 Neon):** Retire `Structure` / `Flow` as a co-equal mode pair. Replace it with **one spatially stable home — Territory (folder containment) — across both 3D and 2D**, driven by **one shared 4-state pin/dimming machine** (`hover > activePin > cumulative pins > rest`) with zero resting wires. Relocate the two surviving coupling layouts to the jobs where they earn their keep: **2D `Offers → Uses` columns** become the automatic layout of the **Isolate Board** (a scoped reading workbench for pinned sets, paths, and entered World Map doors), and **3D Leiden clustering** becomes a single reversible **`Group by coupling` lens** on the 3D dock. Connect 3D and 2D through **two honest transitions** — **Flatten** (3D Territory ↔ 2D Territory) and **Lift** (3D Territory ↔ 2D Isolate Board) — built on the existing SDF contour engine.

---

## 1. Direct Diagnosis

**Verdict:** Dissolving the top-level `Structure` vs. `Flow` toggle is **right**, because it bundles three separate concerns into one premature binary. Deleting coupling-organized layouts is **wrong**, because the `34/61` folder-vs-coupling split reflects a real structural dimension that fixed folder coordinates cannot convey on their own.

Today the repository conflates three orthogonal axes under one switch:

1. **Coordinate frame:** Where nodes stand (folder containment vs. topological/coupling layout).
2. **Wire visibility:** Whether resting wires draw. The Explorer already defaults `Show connections` to `Off` on four of five surfaces (`world`, `3d-flow`, `3d-structure`, `2d-structure`); only `2d-flow` defaults `On` (`docs/architecture/explorer-shell.md:74`).
3. **Scope expansion:** Pinning a file in 2D currently injects every 1-hop neighbour into `retained` even in `Structure` (`packages/explorer/src/client/views/localView/branches.ts:890-908`), mutating the visible card set instead of merely lighting wires.

### Why deleting coupling layouts fails (two concrete scenarios)

- **Hidden separability in a split folder:** Take a layered codebase (`Controllers/`, `Services/`, `Shared/`) where a 40-file `Shared/` folder secretly splits into two disjoint Billing and Auth subgraphs joined by two bridge files (or a `34/61`-split repo like this one). Over fixed folder coordinates, pinning files draws crisscrossing wires across `Shared/` that read like one tangled knot; neither a colleague nor a developer can tell the two modules are separable. 3D Leiden (`emergentCommunities`, `packages/explorer/src/client/views/forceGraphScope.ts:409-469`, paired with CLI `--communities`) exposes that cut directly in space.
- **Multi-hop causal reading:** Tracing a 6-file, 4-package payment chain across fixed folder shelves forces the eye back and forth along reverse-alley wires (`packages/explorer/src/client/views/localView/directory-conduits.ts:308-336, 412-455`) with providers sitting below or to the right of consumers. Strict left-to-right `Offers → Uses` columns turn that spatial hunt into sequential reading.

### Why the current `Structure` mode feels wire-blind

The codebase already contains most of the World Map's gradual-flow machinery, but stops short in four specific places:

1. **Precedence & missing State D:** World Map evaluates `const h = this.pinned ?? this.hover` (`packages/explorer/src/client/views/worldMap/controller.ts:3829`), giving the active pin priority over hover, and panel close clears all pins (`docs/architecture/world-map.md:14`).
2. **2D `Structure` drops pinned wires on unhover:** `planExploration` moves retained inter-file edges into `undrawn` (`branches.ts:992-1007`), and `prepareStructureHoverWires` draws only edges touching the single `structureHoverId` (`packages/explorer/src/client/views/localView/connections.ts:1278-1285`). Moving the cursor off a pinned card erases its wires; `activeCardFocus` has no cumulative-pin state (`packages/explorer/src/client/views/localView/controller.ts:1279-1281`).
3. **3D `Structure` bypasses hop-trail dimming and closed-folder conduits:** `computeWirePolicy` returns `"normal"` immediately when `state.spatialLayout !== "flow"` (`packages/explorer/src/client/views/forceGraphView.ts:6593`). `updateAttention` isolates only `hovered`, `hoveredNestedDir`, or `path` — never `activePin` or cumulative pins (`forceGraphView.ts:6685-6724`). `engagedFiles` falls back to `lastPinnedFile` whenever `activeHopId` is null (`forceGraphView.ts:6547-6556`), preventing State D. In `cellsMode`, 3D emits only `containment` `shellWires` (`forceGraphView.ts:5525-5537, 5725`), and hovering a directory returns `false` for all reference links (`forceGraphView.ts:6574`).
4. **Expanded folders are conflated with pinned folders:** `drawnFrom` turns every `{ kind: "folder" }` in `HeldList` strictly into `openDirectories` (`packages/explorer/src/client/views/held-list.ts:406-408`), leaving no way to *pin* a folder's boundary wires independently of opening it.

---

## 2. Unified Architecture

### Primary design: One Territory, One Focus Machine, Two Targeted Lenses

The Explorer exposes **three** Local Map states on top of one shared data model (`HeldList` + `PinSet` + `Format 4` links):

- **3D Territory (default when WebGL is available):** Nested translucent folder membranes (`Structure Hand` + `Veiled Leaf` closed cells). Calm at rest.
- **2D Territory (default when WebGL is unavailable, or via 2D view):** Deterministic height-aware folder shelves (`packStructureColumns`, `branches.ts:627, 1179`) inside nested membranes. Mandatory for automatic 2D fallback (`docs/design-philosophy.md:49`) and calm folder browsing.
- **2D Isolate Board (scoped workbench):** The same 2D card/wire renderer, filtered to `pins` + their 1-hop context (or an active path), automatically arranged in left-to-right `Offers → Uses` columns (with `Mirror` available). Exiting returns to untouched Territory with all pins preserved.

In 3D, an orthogonal **`Group by coupling`** toggle switches the Territory coordinate frame to Leiden communities + `Flow Polarity` (preserving camera pose via `LayoutPoseMemory`, `forceGraphView.ts:879-895`) without changing the 4-state pin/dimming machine. On the bottom dock, `[Structure | Flow | Show connections]` collapses to **`[Isolate | Show connections]`** in 2D and **`[Group by coupling | Isolate | Show connections]`** in 3D (where `2D`/`3D` switches perspective between 3D Territory and 2D Territory, and `Isolate` enters the reading board from either).

### One pure 4-state focus/pin/dimming machine

Move focus resolution into one DOM-free module shared by World Map, 3D, and 2D. Separate **`pins`** (ordered `HeldList` entries) from **`activePin`** (nullable focus inside `pins`), and separate **folder expansion** (`openFolders` / `look.popped`) from **pinning** (`ask.held`).

| State | Condition | Drawn wires (`Show all` Off) | `bright` | `trail` | `dim` |
| --- | --- | --- | --- | --- | --- |
| **A. Rest** | `hover = null`, `activePin = null`, `pins = []` | None (except active `From → To` path) | Everything (undimmed) | — | — |
| **B. Hover** | `hover !== null` (beats `activePin` & `pins`) | Wires incident to `hover` (plus prior pinned wires dimmed) | `hover` + 1-hop partners | — | Everything else, incl. unrelated pins |
| **C. Active pin** | `activePin !== null`, `hover = null` | Wires incident to any pin (`causedBy`) | `activePin` + 1-hop partners | Earlier pins & non-direct pinned wires | Everything else |
| **D. Cumulative** | `activePin = null`, `pins.length > 0`, `hover = null` | Wires incident to any pin (`causedBy`) | Union of all `pins` + 1-hop partners | — | Everything else |

Reuse `getVisibleConnections`'s `causedBy: PinEntry[]` metadata (`packages/explorer/src/client/views/pin-state.ts:36-40, 125-211`) so unpinning drops strictly the wires whose `causedBy` becomes empty. Unrelated pinned items in State B keep their solid pin glyph while dimming so membership never looks lost; the open Evidence Reader stays untouched.

**Click & dismissal grammar (uniform everywhere):**
- Click unpinned `X` → append `X` to `pins`, set `activePin = X` (State C). On 2D, do *not* auto-open the full right-hand Evidence Reader unless it is already open (it steals `~400 px`); indicate State C with the crisp selection rule and let filename/reader-icon click open the reader.
- Click pinned `X` when `activePin !== X` → promote `activePin = X` (State C).
- Click pinned `X` when `activePin === X` → remove `X` from `pins`, set `activePin = null` (State D if pins remain, else A). Dedicated pin icons and pin-tray `×` remain secondary triggers.
- Click empty ground or close panel `×` → `activePin = null` while keeping `pins` (State D if non-empty).
- `Esc` → progressive: clear path (if active) → clear `activePin` (C → D) → clear `pins` (D → A). `Clear N pins` in the tray clears in one step.

#### Behaviour across all five granularities

1. **Single file card / sphere (World Map piece analog):** Follows the table directly. On 2D Territory, wires attach to file-level pair hubs (`pairLines`, `packages/explorer/src/client/views/localView/directory-flow.ts:46-59`) and remain rendered in States C and D. On 3D Territory, direct wires render crisply with palette-coloured `□` (offers) and `○` (uses) focused port glyphs (`docs/architecture/explorer-3d-local-map.md:21`).
2. **Symbol inside a file:**
   - *2D:* Hovering a symbol row overrides card hover as `hover = file#sym`, lighting only wires touching `sym` and matching far-end rows while softening sibling rows via `Hover Dim (Symbols)` (`packages/explorer/src/client/views/localView/symbol-highlight.ts:69-108`). Clicking a row while `file#*` is pinned narrows the pin to `file#sym` (matching `pressRow`, `held-list.ts:103-116`); clicking a second row adds it beside the first. **One deliberate break from `pressRow`:** clicking the sole active `file#sym` a second time removes the pin entirely rather than reverting to `file#*`, because reverting would abruptly explode 2 wires into 40. Also fix `pin-state.ts:170-178, 191-202` so unattributed (`null`-symbol) links match only `*` or `__internals__`, never an unrelated pinned public symbol.
   - *3D:* Spheres have no inline rows, so `file#sym` (chosen from the Evidence Reader, search, or a World Map door) filters the sphere's 3D wires to links carrying `sym` and renders the label as `file.ts · sym`.
3. **Folder / membrane (World Map rectangle floor-group analog):**
   - *Closed folder (2D closed tile / 3D wrapped cell or `Veiled Leaf`):* Hover previews aggregated external **macro conduits** (`dir ↔ dir`, `dir ↔ visible file`), omitting intra-folder links (`directory-conduits.ts:128`). Single-click pins `folder:<path>` as **one** entry (never flooding the tray with 200 file pins); double-click or chevron opens it.
   - *Open folder (2D band / 3D SDF membrane):* Hovering or pinning the handle/rim (not empty interior air) keeps all visible descendants `bright` and lights **cross-boundary** wires (exactly one end inside the folder). Internal sibling-to-sibling wires remain quiet unless hovered, pinned, or `Show all` is `On`, preventing a 50-file folder pin from detonating into hundreds of helper wires (unlike a 3–12 piece World Map `region`, where `worldMap/controller.ts:3951` safely includes internal roads).
4. **Path (`A → ... → B`) and `Isolate`:** A path stays independent of `pins` (`pin-state.ts:7`) and always draws even when `Show all` is `Off`. Stepping `‹ 1 / N ›` sets `activePin` to the current hop (State C: current hop `bright`, remaining hops `trail`); clicking empty canvas yields State D (entire path `bright`). Inside `Isolate`, **the exact same 4-state machine runs**: pinned-incident wires remain lit in States C/D, while peer-to-peer wires *among* unpinned 1-hop neighbours stay hidden until hovered or `Show all` is toggled `On` (replacing the current `Quiet Isolate` behaviour that hides even pinned wires at rest, `docs/architecture/explorer-2d-local-map.md:10`).
5. **World Map door / wire / system arrival:**
   - *System tile:* Lands in **Territory** (State A, calm), scoped to the piece's root folder, keeping runtime doorway beams lit. Retire the `Way Down` Tuning lever (`docs/architecture/world-map.md:35`); move the `WAY_DOWN_CARDS = 24` boundary snapshot (`packages/explorer/src/client/views/worldMap/way-down.ts:28, 96-110`) onto an explicit panel action (*"Isolate boundary files"*), arriving in 2D Isolate State D with the honest `leftWords` banner (`packages/explorer/src/client/index.ts:1633-1634`).
   - *Specific door (`openDoorInLocalMap`, `index.ts:2115-2163`):* Lands directly on the **2D Isolate Board** in **State C** (`activePin = file#symbol`), framed on the exact doorway wire. Stop overwriting `state.spatialLayout = "flow"` (`index.ts:2143`) so switching from that door to 3D shows the file inside its real folder chamber beside its wall aperture, and exiting returns to the exact `POST`/`GET` door via `resolveWindowExit` (`way-down.ts:254-278`).
   - *Specific wire (`openWireInLocalMap`, `index.ts:2166-2170`):* Lands on the **2D Isolate Board** in **State D** with both ends pinned.

### Layout strategy

- **Zero motion in Territory:** Hovering or pinning in 3D or 2D Territory **never** moves cards, closed boxes, or spheres. Wires travel; files keep their addresses. When a user explicitly expands a card's symbol rows in 2D Territory, shift only cards strictly below it in its own column without re-columnizing the folder.
- **Closed folders and the `34/61` split (no auto-pop, no ghosts):** Reuse the repo's existing *"innermost thing drawn"* invariant from History emphasis (`bodyChanges` / `bubbleHolding`, `packages/explorer/src/client/views/forceGraphEmphasis.ts:9-16, 104-150`) and `entityOf` (`directory-conduits.ts:85-106`). Every 1-hop wire anchors on the **deepest currently rendered container** holding its target. If `packages/engine/src/a/foo.ts` calls `packages/explorer/src/client/b/bar.ts` while `packages/explorer` is closed, hovering or pinning `foo.ts` draws a dashed macro conduit to `packages/explorer`'s `Uses` hip pin (2D) or `hullExit` waist (3D, `forceGraphView.ts:2935`) wearing an exact count pill (`1` file). In 3D, `bodyChanges`'s `holding` set keeps the innermost visible dot or sub-bubble holding `bar.ts` undimmed through the translucent glass. Clicking the count pill opens one level (stepping the conduit inward); the conduit's `Wire Answers` popover (`docs/architecture/explorer-2d-local-map.md:32`) also offers **Reveal spine** (opening only `explorer → src → client → b`, leaving sibling folders closed) and **Isolate**. In 2D Territory, stop adding unpinned 1-hop neighbours to `retained` (`branches.ts:901-908`); `HUB_LIMIT = 48` folding (`branches.ts:172, 386`) and neighbour expansion apply on the Isolate Board, not in Territory.
- **`Show all` vs. `See everything` (async compute):**
  - **`Show all` (dock toggle, in-place):** Reveals all resting aggregated wires over current coordinates with **zero reflow and zero physics rerun**, clearing `.has-unshown-connections`. Unconnected symbols remain hidden (`unconnected-symbols.ts`, `docs/architecture/explorer-2d-local-map.md:38`). When most folders are closed, `cachedDirectoryConduits` handles this in milliseconds. Above `250` visible wires (e.g., all `2,100` files expanded), switch 2D from individual SVG `<path>` elements to a single `<canvas>` bundled-wire pass at isolated layer opacity (matching World Map's `0.22`/`0.36` zone bundles, `worldMap/controller.ts:5681`), reserving interactive SVG paths for hovered/pinned wires.
  - **`Isolate` / `Show all N` past `HUB_LIMIT` (re-layout):** Offload to the **existing unified inline Blob Worker** (`docs/architecture/explorer-2d-local-map.md:28`). Past `120` cards or `400` edges, move `start 0` and `shapeOfDirectories()` into the worker as well instead of blocking the main thread on first paint. Show a delayed (`100 ms`) spinner on the triggering button (reusing `.is-busy` / `data-refining="true"`, `docs/architecture/explorer-2d-local-map.md:29`) plus a `Cancel` action after `400 ms` that preserves the prior view. In 3D, move `partitionCommunities` and cold `500 ms` ahead-of-draw physics (`docs/architecture/explorer-3d-local-map.md:59`) off the main thread for `Group by coupling` behind the existing `300 ms` top sweep line (`docs/architecture/explorer-3d-local-map.md:47`).

### Two alternatives considered and rejected

1. **Pure Territory-only (retire Sugiyama and Leiden; rely on hierarchical edge bundling):** Simplest surface, zero layout lenses, but fails both concrete scenarios in Section 1 and caps user understanding on `34/61`-split folders and deep multi-hop chains.
2. **Continuous gravity blend or floating split-pane reading rail:** Gradually pulling pinned nodes from folder positions toward coupling positions fails directly against the Dec 16 `folder-gravity` probe (`19–26%` of picture width still apart — neither stable landmarks nor crisp columns). A persistent split-pane reading rail duplicates cards (`248 px` width floor, `docs/architecture/explorer-2d-local-map.md:37`) and wires on a `1280×720` screen and breaks single-identity spatial navigation. (A 3D-only Territory + 2D-only Isolate split was likewise rejected because no-WebGL machines require 2D Territory.)

---

## 3. Seamless 3D↔2D Membrane Continuity

### Honestly two crossing intents, one engine

The two crossing intents must be **two distinct choreographies** built on the same `perspectiveTransition.ts` + `perspectiveContours.ts` engine, because collapsing them lies about what changed:

1. **Flatten (3D Territory ↔ 2D Territory, or entering a single folder membrane):** Membership and containment are unchanged. The 3D glass dish tilts flat onto the reading plane (`tiltedMap`, `52° → 0°`, shared `LOCAL_FIELD_OF_VIEW = 50°`, `packages/explorer/src/client/views/perspectiveGeometry.ts:36, 44-64`). Every visible item flattens in place.
2. **Lift (3D Territory ↔ 2D Isolate Board):** Both scope and coordinate frame change. The pinned working set + 1-hop context lifts *forward* out of the Terrarium onto a reading sheet while the Terrarium recedes behind it; pinned tokens carry fragments of their folder membranes and glide into `Offers → Uses` columns. Returning runs the clock strictly backward so each sphere drops back into its waiting folder socket.

### Five visual and geometric invariants

1. **Open `Structure` membranes actually travel:** Today `forceGraphMembranes.ts:379-382` populates `tunnels` only when `currentMode === "flow"`, leaving 3D `Structure` with zero contour morph. Capture open `Structure` directory membranes too (`captureMembranes()`), and morph each concave 3D silhouette into its captured 2D `membraneOutline` (`packages/explorer/src/client/views/localView/membrane-outline.ts:37-71`) via `movingContours` (`packages/explorer/src/client/views/perspectiveContours.ts:103-150`, reusing its `225_000` shared sample budget) and `mix(scene.skin, line.membrane, flatten)` (`packages/explorer/src/client/views/perspectiveTransition.ts:467`). Preserve `uGroupDoubleRule` nested-repo double rims across the morph.
2. **Closed `Veiled Leaf` bodies flatten instead of cross-fading:** Today `captureScene` strips `shells` (`forceGraphView.ts:7784`), `planContours` excludes closed boxes (`perspectiveContours.ts:28-39`, `perspectiveTransition.ts:310-313`), and `perspectiveBodies.ts:71-86` flattens meshes with a convex hull `outline()` that discards concave waists. Include closed directory cells in `movingContours` by seeding their field from their projected interior lobes and morphing directly into the 2D `.local-directory-closed` rounded rectangle as interior archetype dots settle into its cell grid.
3. **Preserve 2D determinism without mid-air crossovers:** Do *not* reorder 2D `packStructureColumns` to match the user's arbitrary 3D orbit angle — that breaks deterministic share links (`branches.ts:521`, `directory-flow.ts:236`) and folder muscle memory. Instead, keep 3D `Structure Hand` sibling ordering aligned with `packStructureColumns` reading order, and during the first `~180 ms` of **Flatten**, smoothly square the 3D camera yaw/pitch toward that canonical front face around the folder pivot (mirroring World Map's *"Look straight down"* snap, `docs/architecture/world-map.md:21`).
4. **Smooth nesting order and fill attenuation:** Keep `directoryOpacity` peeling ancestors before children (`perspectiveGeometry.ts:115-118`) and blend `outerSkinFillScale` (`packages/explorer/src/client/views/forceGraphMembranes.ts:123-128`) continuously into 2D's `<= 0.03` accumulated dark-ground sheen (`docs/architecture/explorer-2d-local-map.md:37`) so large membranes never flash opaque mid-zoom. When more than `MAX_MEMBRANE_GROUPS = 24` membranes are open (`packages/explorer/src/client/views/forceGraphMembraneSdf.ts:18, 184`), prioritize those enclosing `pins` and `activePin` ahead of raw descending node count; fade overflow membranes via `directoryOpacity`.
5. **Honest fate of unrelated dimmed items:** In **Flatten**, dimmed items stay visible and flatten alongside bright items; States A, C, and D survive intact. In **Lift**, dimmed unrelated spheres remain inside the captured `room` backdrop (`perspectiveTransition.ts:44-53, 435`), receding smoothly (`scale 1 → 0.94`, `opacity → 0`) while only the pinned working set lifts forward, using `contourPhases` (`pinch → split → flatten`, `perspectiveContours.ts:76-85`) to pinch free of shared parents (or covalent coupling necks when lifting from `Group by coupling`). Cards unfold around `activePin` (and its pinned symbol row when set), carrying `hasDocs` rims, `hasTests` rings, and doorway sky-light incidence (`perspectiveTransition.ts:575-580, 624-625`); on return, `gatherWire` (`perspectiveGeometry.ts:121-130`) bundles symbol curves back into file chords. Under `prefers-reduced-motion: reduce`, both intents cut immediately (`perspectiveTransition.ts:246`).

---

## 4. Failure Modes & Smallest Honest Experiment

### Three nastiest failure modes

1. **Multi-pin gutter pile-up, hub explosion, and hover reflow in 2D Territory:** Power-law hubs (e.g., `Globals.cs` at `~650` callers, `docs/architecture/explorer-2d-local-map.md:50`, or `palette.ts` / `types.ts`) and `8+` cross-folder pins in State D break strict `Offers → Uses` reverse-alley routing (`conduitRoute`, `directory-conduits.ts:347-466`) inside `24 px` card gaps (`explorer-shell.md:133`). Worse, `refreshStructureHoverWires` calls `withTransformReset` on hover (`connections.ts:1518`), triggering synchronous layout reflow on every pointer move.
   - *Mitigation (value paid: immediate individual-line completeness):* Cache measured rects in Territory (nothing moves on hover/pin) and remove `withTransformReset` from hover. Above `12` simultaneous Territory wires, replace strict reverse-alley loops with bundled curved chords wearing role-coloured start→end gradients and endpoint `□`/`○` marks. When one open file exceeds `24` open-file neighbours in Territory, group same-folder neighbours onto a folder-handle conduit with a quiet `Isolate (N)` cue.
2. **The "empty map" trap and folder-as-runtime-boundary misreading:** A cold 2026-11-12 newcomer opened three wire-free directories and concluded the map drew no connections (`directory-flow.ts:3-5`); touch and keyboard users have no pointer hover. Conversely, making folders the sole default coordinate frame invites non-software colleagues to confuse a directory membrane (`Controllers/` vs. `Services/`) with a deployed service boundary.
   - *Mitigation (value paid: minimal visual noise at rest):* Show quiet resting degree ticks / hip-pin dots on wired cards and closed folders alongside the `.has-unshown-connections` exact count; bind `:focus-visible` identically to State B hover, and make first touch tap trigger State C directly. Keep folder membranes strictly hairline (distinct from World Map solid mats), and append a plain factual line to open-folder handle tooltips when a folder splits across Leiden groups (e.g., `12 files · spans 3 coupling groups`, with a 1-click jump to `Group by coupling`) — mirroring 3D's dashed border on mixed communities (`docs/architecture/explorer-3d-local-map.md:66`).
3. **Transition stutter on weak GPUs and lost distance cues on deep `Lift`:** On software WebGL, `captureLocalScene` + two `captureRoom` frames (`docs/architecture/explorer-3d-local-map.md:72`) plus per-frame marching-squares `trace()` (`perspectiveContours.ts:188-208`) can drop below `15 fps`, and `step = Math.max(3, Math.sqrt(cost / 225_000))` (`perspectiveContours.ts:148`) coarsens into jagged contours when dozens of large cards cross the viewport. Meanwhile, placing `packages/engine/src/a/foo.ts` beside `packages/explorer/src/client/b/bar.ts` on the Isolate Board can make distant packages look adjacent.
   - *Mitigation (value paid: mid-flight organic contour morphing on slow hardware):* Budget the first two animation frames; if frame time exceeds `33 ms`, degrade gracefully from `movingContours` SDF tracing to GPU transform + membrane cross-fade while keeping card/sphere token flight intact (also resolve the duplicate `46 ms` subject placement noted at `docs/architecture/explorer-2d-local-map.md:84`). On the Isolate Board, print full distinguishing ancestor paths on encasing headers and draw a subtle seam break between disjoint top-level directories.

### Smallest honest in-Explorer experiment

Build **one** minimal, reversible branch tested on real scans of **this repository** (`~2,101` files / `~9,394` references) and **`samples/estate`** (no standalone toy, no canvas wire-bundler or concave `Veiled Leaf` rewrite yet):

1. Extract the pure 4-state resolver (`hover > activePin > cumulative pins > rest`, splitting `activePin` from `pins`) and wire it into World Map (fixing `controller.ts:3829`), 2D Territory (rendering all `causedBy` wires in States C/D; caching rects), and 3D Territory (fixing `engagedFiles`, `computeWirePolicy`, `updateAttention`, directory hover, and adding closed-cell aggregated reference conduits).
2. In 2D Territory, stop adding unpinned 1-hop neighbours to `retained` (`branches.ts:901-908`), routing cross-folder hits to closed-folder conduits. Repurpose 2D's `Flow` button as `Isolate` (scoping to `pins` + 1-hop with existing `HUB_LIMIT = 48` and `Offers → Uses` columns) and 3D's `Flow` button as `Group by coupling`.
3. Enable `captureMembranes()` for 3D `Structure` open membranes (`forceGraphMembranes.ts:379-382`) and add the `Flatten` vs. `Lift` (receding `room` backdrop) branch in `perspectiveTransition.ts`.

**Run 4 tasks at `1280×720` (mouse-only with search disabled, keyboard-only, and `4×` CPU throttle / software WebGL, inspected with stepped frames and per-frame gap telemetry):**
- *T1 (Cross-package `34/61` trace):* Start at this repo's scan root in 3D Territory; hop-pin 4–5 files from `localView/` into `packages/engine/src/live-docs/`; click empty canvas to read State D; click `Isolate` for exact symbol wires; return to 3D Territory.
- *T2 (Hub stress):* Hover and pin `palette.ts` and `types.ts` (and a high-fan-in file in `samples/estate`); toggle `Show all`.
- *T3 (Estate door round trip):* Enter a `POST` door on `samples/estate` → verify 2D Isolate State C → switch to 3D Territory → exit through the wall window back to the exact `POST` door.
- *T4 (Split-folder discovery):* Locate a split folder in Territory vs. with `Group by coupling`.

**Falsification criteria (reject or revise the hypothesis if any holds):**
- A cold mouse-only or keyboard-only verifier fails to discover that Territory draws connections within `30 s` without pressing `Show all`.
- State D with `6` cross-folder pins in 2D Territory causes `> 15%` wire-over-card-text overlap or forces hovering just to trace a pinned pair.
- Hover p95 inside a `100`-file open 2D folder exceeds `16 ms` unthrottled (`50 ms` at `4×` CPU throttle).
- `Flatten` or `Lift` produces a frame gap `> 100 ms` or `< 15 fps` median on software WebGL, or a verifier loses sight of `activePin` across the crossing.
- In T1, verifiers immediately abandon Territory for `Isolate` on pin 1 (signalling closed-folder stepping is too slow), or in T4, `Group by coupling` reveals no split missed in Territory (justifying retiring it further).
