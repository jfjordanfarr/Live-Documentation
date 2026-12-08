# `.mdmd/layer-3/membrane-map.mdmd.md`

## Metadata
- Layer: 4
- Archetype: document
- Code Path: `.mdmd/layer-3/membrane-map.mdmd.md`
- File Bytes: 34515
- Generated At: 2026-12-08T22:05:34.882Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
_Historical design, retired 2026-10-12 by the owner ([session Turn 4](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-12/2026-10-12.1.record.md#turn-4)). The Local Map now provides directory browsing and 2D/3D representations. This document preserves the earlier design and its unresolved proposals; it does not describe the current application. See [the current Explorer](../../../layer-3/live-documentation-explorer.mdmd.md)._
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Membrane Map` {#symbol-membrane-map}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L1)

##### `Membrane Map` — Summary
_Historical design, retired 2026-10-12 by the owner (session Turn 4). The Local Map now provides directory browsing and 2D/3D representations. This document preserves the earlier design and its unresolved proposals; it does not describe the current application. See the current Explorer._

#### `Metadata (heading)` {#symbol-metadata}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L5)

#### `Authored (heading)` {#symbol-authored}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L10)

#### `Purpose (heading)` {#symbol-purpose}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L12)

##### `Purpose (heading)` — Summary
Document the Membrane Map: the inside of a thing on the World Map since 2026-09-29, the default Explorer view from 2026-03-31 to 2026-09-28, and, as designed in March 2026, the intended successor of the Circuit Board and Local Map views; since 2026-10-02 it is instead the teacher of the Local Map's many-file layout, and the Local Map is the view improved in place (see "Where it goes (2026-10-02)" below). The Membrane Map unifies directory-level browsing and symbol-level exploration into a single zoomable treemap where directories render as nested containing rectangles ("membranes"), files render as cards inside their directory membrane, and dependency connections pierce membrane boundaries to show cross-directory coupling.

#### `Design Origin` {#symbol-design-origin}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L16)

##### `Design Origin` — Summary
The Membrane Map concept emerged from Dev Day 79 (2026-03-22.1.md) when a misunderstanding about the Circuit Board's sibling-directory rendering led to a fundamental redesign insight: instead of navigating between separate macro (Circuit Board) and micro (Local Map) views, a single spatial substrate can support multiple levels of detail depending on the user's focus.

#### `Current Status` {#symbol-current-status}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L20)

#### `Core Concepts` {#symbol-core-concepts}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L27)

#### `Membranes as Directories` {#symbol-membranes-as-directories}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L29)

##### `Membranes as Directories` — Summary
Each directory in the workspace is a nested rectangle — a **membrane**. Membranes contain child membranes (subdirectories) and file cards. The spatial nesting is the primary organizational axis: files that live together appear together. Ancestor membranes compress into thin labeled borders as the user drills deeper, providing persistent spatial context without breadcrumb-only navigation.

#### `Barrel Files as Membrane Boundaries` {#symbol-barrel-files-as-membrane-boundaries}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L33)

##### `Barrel Files as Membrane Boundaries` — Summary
In languages with barrel/index files (TypeScript `index.ts`, Python `__init__.py`, Rust `mod.rs`), the barrel file IS the membrane's public API surface. Connections from outside the membrane terminate at the membrane boundary rather than routing to the barrel file as an interior node. When the membrane is expanded, barrel files render as thin "edge nodes" positioned along the membrane border, visually reinforcing their role as the public surface.

#### `Pin-Level Fidelity` {#symbol-pin-level-fidelity}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L43)

##### `Pin-Level Fidelity` — Summary
**Focal node**: The user-selected file renders at full detail — every public symbol appears as a named pin with inbound (left) and outbound (right) anchors. This preserves the current Local Map's symbol-level connection routing.

#### `French Corset (Self-Referential and Back-Connections) (heading)` {#symbol-french-corset-self-referential-and-back-connections}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L51)

##### `French Corset (Self-Referential and Back-Connections) (heading)` — Summary
When a symbol on a file depends on another symbol in the same file (e.g., `buildStaticExplorer` calling `buildLocalMapJson`), the connection wraps around the card from one outbound pin to another symbol’s inbound pin. This existing Local Map pattern is preserved unchanged in the Membrane Map.

#### `Continuous Pin Model (No Discrete Modes) (heading)` {#symbol-continuous-pin-model-no-discrete-modes}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L63)

##### `Continuous Pin Model (No Discrete Modes) (heading)` — Summary
The Membrane Map does NOT have discrete rendering modes. Instead, user interaction drives a **continuous spectrum** of detail:

#### `Pin Population Strategies` {#symbol-pin-population-strategies}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L80)

##### `Pin Population Strategies` — Summary
Pins can be populated by multiple strategies — all produce the same data structure (`PinSet` entries with optional hop-index metadata) and feed the same multi-pin renderer:

#### `Persistence Model` {#symbol-persistence-model}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L92)

##### `Persistence Model` — Summary
Membrane-specific share state and broader cross-session fallback are intentionally split:

#### `Namespace Mode (C# Enhancement) (heading)` {#symbol-namespace-mode-c-enhancement}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L102)

##### `Namespace Mode (C# Enhancement) (heading)` — Summary
For languages where namespaces do not align with directories (primarily C#), the Membrane Map supports an alternative hierarchy function that groups files by namespace rather than directory:

#### `Focus-Aware Layout (Font-Size Invariance) (heading)` {#symbol-focus-aware-layout-font-size-invariance}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L121)

##### `Focus-Aware Layout (Font-Size Invariance) (heading)` — Summary
Drilling into directories does NOT use CSS transform zoom. Transform-based zoom scales the entire DOM — including text — making deep directories illegibly large or small. Instead, the Membrane Map uses **focus-aware squarify weight boosting**: when a child directory is on the focus path, its squarify weight is boosted to ~19× its siblings' combined weight, giving it ~95% of the parent's area. Siblings compress to thin slivers. The treemap algorithm naturally reallocates space at every drill-down level.

#### `Two-Phase Sizing Model` {#symbol-two-phase-sizing-model}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L127)

##### `Two-Phase Sizing Model` — Summary
The layout operates in two distinct phases:

#### `Arcs between folders: built twice, rejected` {#symbol-arcs-between-folders-built-twice-rejected}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L137)

##### `Arcs between folders: built twice, rejected` — Summary
Drawing the wires that cross a folder's boundary as thick bundled arcs over the browse layout was built in March and switched off for visual noise. On 2026-03-30, after the owner asked "aren't we getting odd wide spanning of directories?... Should it only occur on hover? (won't that cause a re-render with elements moving into place?)", Copilot analysed it and rejected it, together with hover-only reveal and flow elements inside the treemap: the arcs fly to tiles off screen, and a hover state cannot be interacted with. What browse mode offers instead is the crumb bar and a folder tile's `Explore` button, which pins the files that cross its boundary; the owner: "It's slick!" On 2026-04-01 Copilot rebuilt hover arcs from a stale plan anyway, and the owner looked: "By eye, this doesn't appear to look right... I just see a bundle of connectors laying in an arc over each directory I hover over." The work was reverted, and the arc renderer (`edge-bundling.ts`, `svg-connections.ts`), kept switched off since, was deleted on 2026-09-29. Do not re-propose arcs over the browse layout. Copilot's own proposal after the failure, "boundary ports or edge badges on the hovered membrane instead of long free arcs", is close to what the probes of 2026-09-28 reached: one pin on a folder's wall per neighbouring folder, with a count. One idea from the deleted renderer carries over to such pins: an edge belongs to a folder by walking up from each of its ends to the shallowest collapsed folder above it, and an edge whose two ends land in the same folder is internal to it (`edge-bundling.ts`, in git history before 2026-09-29).

#### `Phase-Out Plan (historical, March 2026) (heading)` {#symbol-phase-out-plan-historical-march-2026}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L141)

##### `Phase-Out Plan (historical, March 2026) (heading)` — Summary
_Superseded on 2026-10-02; see "Where it goes (2026-10-02)" below. Kept as the plan this view was built under._

#### `Adapter Requirements` {#symbol-adapter-requirements}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L154)

##### `Adapter Requirements` — Summary
The Membrane Map surfaces a gap in the C# adapter: **nested public types** are currently extracted as flat sibling symbols. To render hierarchical pins accurately, the adapter needs:

#### `Resolved Design Decisions` {#symbol-resolved-design-decisions}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L164)

#### `Where it goes (2026-09-29) (heading)` {#symbol-where-it-goes-2026-09-29}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L174)

##### `Where it goes (2026-09-29) (heading)` — Summary
The owner, on seeing a thing open into a folder map of its own: "If we just open to the Membrane Map, the mess of wires should be gone, as Membrane Map wraps directories." And: "Will want Membrane Map as interior view of a system. It combines the benefits of 'Circuit Board' (folders) and 'Local Map' (symbol connectivity). We just want the membrane map to be as beautiful and functional as the Local Map before it's our default." Then, choosing between improving this view in place and growing the folder map into its concept: the first now, the second as a stretch goal once this view is the default two-dimensional local view, and "don't get rid of the Local Map yet. It still has a fair bit of hard-earned design intuition and style to teach us... the overall visual style and sizing and spacing and coloring shown in the preexisting 'Local Map' should inform a lot of improvements, visually and otherwise, to the 'Membrane Map' (to be renamed 'Local Map' once Local Map truly is at-least-matched-in-quality)." The force graph is the local scale's only three-dimensional view.

#### `Where it goes (2026-10-02) (heading)` {#symbol-where-it-goes-2026-10-02}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L180)

##### `Where it goes (2026-10-02) (heading)` — Summary
The direction reversed on 2026-10-02, in the owner's live review: "Why not improve the existing Local Map so that it can handle multi-hops the way the Membrane Map with symbol pinning can, and then settle on that as the default 2D view of node connectivity (when symbol-level detail is necessary)? Why not settle on the existing force graph as the default 3D view of node connectivity and improve it to handle following/focusing-on a node?" So the Local Map is the view improved in place, and this view is what its pictures of many files are measured against. The owner's comparison the next day (Turn 12) says what is to be carried over: "the Membrane Map is honestly outperforming in terms of readability, and it is extremely obvious which things are within similar directory parentage", "unbeaten for multi-hop understanding"; and "You can see that the Membrane Map did a huge amount of work to arrange things as best as possible to avoid connector/node overlaps, keep things moving in a general left-to-right direction (as much as possible), etc. If the Membrane Map had the complete aesthetic polish that the Local Map has (or if the Local Map had the complete functionality that the Membrane Map has), I think that would be fabulous."

#### `Standing defects (2026-10-01) (heading)` {#symbol-standing-defects-2026-10-01}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L186)

##### `Standing defects (2026-10-01) (heading)` — Summary
Found by the still-picture deck and confirmed by the owner as real (Turn 9: "Absolutely true! Real standing defect detected!"):

#### `Where this design stopped (March 2026) (heading)` {#symbol-where-this-design-stopped-march-2026}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L193)

##### `Where this design stopped (March 2026) (heading)` — Summary
These are the questions the Membrane Map left open as built. They belong to this design, not to whatever comes next: the next visualization is not obliged to answer them and may make them moot. They are recorded so that nothing here is rediscovered the hard way.

#### `Testing Philosophy` {#symbol-testing-philosophy}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L207)

##### `Testing Philosophy` — Summary
DOM testing via jsdom was explicitly rejected (Dev Day 80, Turn 7): jsdom tests verify trivial property assignments (`el.className = "membrane"`) while being structurally unable to test what actually breaks (CSS cascade, `getBoundingClientRect()` returning `{0,0,0,0}`, SVG paths depending on measured positions). They pass even when the UI is completely wrong.

#### `System References` {#symbol-system-references}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L217)

#### `Components` {#symbol-components}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L219)

#### `Pure-Math Modules (no DOM dependency) (heading)` {#symbol-pure-math-modules-no-dom-dependency}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L221)

#### `DOM Modules` {#symbol-dom-modules}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L229)

#### `Shared (promoted from view-specific locations) (heading)` {#symbol-shared-promoted-from-view-specific-locations}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L236)

#### `Persistence` {#symbol-persistence}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L241)

#### `Related Architecture` {#symbol-related-architecture}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L247)

#### `Evidence` {#symbol-evidence}
- Type: heading
- Source: [source](../../../layer-3/membrane-map.mdmd.md#L252)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`architectural-decisions.mdmd.Bundles by Offering Pin, Lanes Hosted by the Directory That Holds an End (Recorded 2026-10-05)`](./architectural-decisions.mdmd.md.mdmd.md#symbol-bundles-by-offering-pin-lanes-hosted-by-the-directory-that-holds-an-end-recorded-2026-10-05)
- [`architectural-decisions.mdmd.The Local Map's Many-File Layout: Ordered, Threaded, Honest About Cycles (Recorded 2026-10-05)`](./architectural-decisions.mdmd.md.mdmd.md#symbol-the-local-maps-many-file-layout-ordered-threaded-honest-about-cycles-recorded-2026-10-05)
- [`live-documentation-explorer.mdmd`](./live-documentation-explorer.mdmd.md.mdmd.md)
- [`polyglot-adapters.mdmd`](./polyglot-adapters.mdmd.md.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->
