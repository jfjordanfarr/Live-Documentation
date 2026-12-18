# Principal Design Director blueprint (2026-12-18)

- **Date:** 2026-12-18
- **Model:** `gpt-6.3-astra` (`xhigh`, `codex exec -m gpt-6.3-astra -s read-only`, `6m26s`, `167,955` tokens verified via `tail -n 3 /tmp/ld-visual/astra-director-stderr.log`, exit `0`)
- **Role contract:** [designer.md](../../../../../../Roles/designer.md)
- **Base commit:** `da54ad4ab` (`day/2026-12-18`) / merged `main` `5e3990ab2`
- **Inputs:** `14` distinct native `1440×900` PNGs (`/tmp/ld-visual/baseline/01..14`, including `Paper` palette `#f4f1ea` on `08`), prompt `/tmp/ld-visual/astra-director-prompt.txt` (carrying `[OWNER]` [Turn 4](../../2026-12-18.1.record.md#turn-4-2026-12-18t001841z), [Turn 5](../../2026-12-18.1.record.md#turn-5-2026-12-18t002038z), and [Turn 8](../../2026-12-18.1.record.md#turn-8-2026-12-18t040756z) quotes plus the Project Historian's four-tier precedent packet).
- **Status:** **Candidate design targets only (`critic-verified` ≠ `owner-accepted`).** All proposed dimensions, materials, and motion are unbuilt design targets awaiting implementation, verification, and the owner's eye.
- **Related:** [2026-12-18.1.record.md](../../2026-12-18.1.record.md) · [world-map-critique/astra-040-100.md](../world-map-critique/astra-040-100.md) · [2d-pill-verification/README.md](../2d-pill-verification/README.md)
- **Archived from:** `/tmp/ld-visual/astra-director-report.md` (`21,989 B`, `274` newlines / `275` lines, no trailing newline; max inner backtick run `3`, `5` repository-root-relative Markdown links). Wrapped inside a four-backtick `markdown` fence below `---` so the report body stays byte-for-byte verbatim while keeping repository-root-relative links (`tests/...`, `packages/...`, `AI-Agent-Workspace/...`) from breaking relative link checks from this subfolder. (One newline is added before the closing fence.)

---

````markdown
# Visual direction — `MODIFY`

**The Explorer has a recognizable visual vocabulary. It still lacks a commanding composition.** Its most distinctive ingredients are the isometric geography, the wired file cards and the biological structure of the 3D map. In all three, the interface spends too much of its visual authority on the apparatus surrounding the subject.

The transformative opportunity is to make the Explorer exceptionally good at **directing attention through space**. A colleague should understand what they are looking at, what it connects to, and what changed when they moved.

I would substantially redesign the presentation of all five surfaces. I would retain all three map renderers.

## 1. Cold diagnosis

Scores against the standard of an instrument I would confidently put on a conference-room display.

| Surface | First 3s | Figure–ground | Type & material | Cross-scale cohesion |
|---|---:|---:|---:|---:|
| World Map | 6 | 6 | 5 | 6 |
| 2D Local Map | 7 | 7 | 6 | 7 |
| 3D Local Map | 7 | 5 | 5 | 6 |
| Shell / Header / Docks | 4 | 5 | 4 | 5 |
| Knowledge Center & Scanner | 5 | 6 | 5 | 4 |

**08 is the most convincing complete composition.** Paper separates cards, folders and ground with very little effort. **12 is the most distinctive image.** Its nested structures make the repository immediately interesting. **03 is the most consequential failure.** Its presentation actively makes an important distinction harder to understand.

### Five habits holding the product back

1. **Framing the container.** In 01 and 06 the eye encounters an enormous diamond before it encounters the systems. In 10 it encounters a room corner before it understands the groups.
2. **Giving every control its own little box.** Count the outlined rectangles across 01, 08 and 13. Button boundaries, card boundaries, badges, panels and input boundaries all compete at similar visual strength.
3. **Treating magnification as sufficient typography.** 09 contains large areas of faithfully rendered, functionally unreadable text. Its smallest words become visual texture alongside real connections.
4. **Using shadow and glow indiscriminately.** The World buildings float over dark puddles. The 2D subject has a luminous perimeter. The 3D floor collects dark smudges. None consistently tells me how far apart things are.
5. **Resolving collisions without resolving meaning.** In 03–04, the unmatched staging address appears over Payments. In 05 the matched production address sits below Contracts. These placements are technically spacious and semantically misleading.

That last finding is especially serious. [Hub's configuration](tests/integration/programs/csharp/estate/Hub/App.config#L12-L17) names both endpoints. [PaymentService's configuration](tests/integration/programs/csharp/estate/PaymentService/App.config#L10-L12) offers the production address. A presenter needs that difference to be immediately apparent.

---

## 2. Transformative blueprint

These are my eight ranked moves. Dimensions and material values below are **candidate design targets**, ready for implementation and visual judgment.

### Round 1 — Shell and World Map

#### 1. Make the selected relationship the composition

Change the World Map default to **Show connections Off**. Preserve explicit settings and shared arrangements. Keep the visible hidden-connection indicator and exact count.

- **Rest:** systems, regions, doors, names. No resting roads or tunnel captions.
- **Rested hover / keyboard focus:** reveal direct relationships without camera movement.
- **Pin:** frame the subject and its direct relationships. Earlier hops retain their geography and subdued routes. Suppress unrelated secondary labels.
- **Show connections On:** restore the complete network immediately without moving anything.

04 proves that hiding wires alone is insufficient. Its camera and floating-address problem are identical to 03.

#### 2. Replace board fitting with occupied-geometry fitting

The existing [framing implementation](packages/explorer/src/client/views/worldMap/layout.ts#L765-L815) explicitly returns without moving when subjects already fit and caps enlargement at `1`. That explains the unchanged image perfectly.

At `1440×900`, target the following projected **piece bounds**, preserving authored positions and aspect ratios.

| View | Current | Target | Viewport area |
|---|---:|---:|---:|
| Estate rest | 680×397 | **1,020×596** | 47% |
| Repository rest | 699×443 | **930×589** | 42% |
| Hub and direct neighbours | ~395×255 | **880×568** | 39% |

Fit projected silhouettes, region extents, required names, ports and active paths. Allow the decorative board to extend beyond the viewport. Reduce `benchAround()` padding from `140` to `48` board pixels and remove the populated-board `900×600` minimum. Retain a useful empty-board fallback.

**Hub pinned at 1440:** reserve the evidence rectangle `x16–416, y464–884`, inflated by 16 px. Aim for Gateway, Contracts, Hub and Payments within `x480–1360, y140–708`. Give their names and ports independent clearance.

Use a `320–380 ms` ease with a shared visible subject anchoring successive steps. Preserve deliberate close-up inspection. Cancel on manual input. Restore the exact previous bearing, scale and position on return.

A sequence of neighbouring pins should make the map feel stable. Avoid a fresh theatrical zoom on every click.

#### 3. Establish strict label ownership and redesign the evidence panel

**On the map**

- Piece names `15px/19px`, weight `600`. Secondary kind/count `12px/16px`. Region names `12px`, weight `600`, tracking `0.10em`.
- Keep the nearest edge of the name block within **8 px** of its silhouette. Otherwise draw a short, unambiguous leader. Suppress secondary material first.
- Keep `IPsec tunnel · declared` attached to its actual sleeve, with a leader when necessary.
- Remove `to payments` and `to sqlserver` from piece-pin compositions wherever the visible destination already supplies that information.
- Remove raw URI labels from the board. Preserve the complete selectable address in the panel and the existing copy interaction at its door.

**In `.world-evidence`**

Replace the blue-framed, internally crowded card with a `400×420 px` opaque reading surface, `20 px` inset, `10 px` radius, one quiet boundary and restrained shadow. At 1280, use `368 px` width.

Give Hub a real hierarchy.

```text
hub                                  ×
Service · ON-PREM

Used by
  gateway                 PaymentHub

Uses
  contracts             13 references
  payments             PaymentService

Unmatched                         1
  payments-staging.onprem.example
  :8732/PaymentService

Offers                            2
Files                             4
```

This illustrates hierarchy. Preserve complete addresses, scheme included, in their corresponding expandable rows. Break at URI boundaries. Use `20px` title, `14px` navigation, `12–13px` evidence, aligned counts and restrained dividers. Keep internal destinations distinguishable from external links.

**Unmatched evidence belongs above routine inventories.** In 03 it disappears into the bottom fade. Remove that fade over readable content. Keep the heading and close target stationary while scrolling.

During an authored walkthrough, use the same panel for the author's question or claim, evidence and a compact `‹ 09 / 21 ›` control. Give each arrow a destination-specific accessible name. Preserve a direct exit into free exploration and a return to the exact step.

#### 4. Give the maps back their vertical space

Ship the desktop shell as **one 48 px row**.

| Width | Left | Centre | Right |
|---|---|---|---|
| 1440 | `x16–504` | `x520–920` | `x936–1424` |
| 1280 | `x16–448` | `x464–816` | `x832–1264` |

- **Left:** Back, Forward, World crumb, path, active subject. Collapse middle ancestors first. Place the board book beside its title.
- **Centre:** centred `34 px` search field, `400/352 px` wide. Path search temporarily occupies this same space. Remove duplicated subject text.
- **Right:** compact clickable scan total, Scan where available, Share, Print where supported, More. Put full statistics in Knowledge Center. Put Blank copy, Save copy and secondary file actions in More, respecting each copy's capabilities.
- **Below 980 px:** two purposeful rows. Preserve `44 px` touch targets.

**Remove `.world-hud` as a separate top strip.** Put the World tools in the same bottom-centre location as the Local dock.

```text
[ Fit | Turn left · Turn right · Top down | Connections · Built on | Appearance · More ]
```

Move Snap, Reset layout and Save board into the board menu. Keep active filters visible beside the board crumb.

Use one `48 px` floating dock, `16 px` above the bottom, `36 px` control targets, `18 px` icons. A single outer boundary, sparse dividers and a filled pressed state. Eliminate resting outlines around every individual icon. Keep the Local perspective switch stationary.

#### 5. Give the World Map a deliberately sculpted material

The current dark board has a measurable defect. Sampling 02 gives **1.034∶1 Cloud-to-board contrast and 1.085∶1 On-prem-to-board contrast**. Both regions are effectively being distinguished by hue and hairlines.

My preferred starting values for Graphite Vivid follow. The numbers use HSL notation for design review.

| Material | Light World | Dark World |
|---|---|---|
| Page | `215 12% 88%` | `215 18% 6%` |
| Board | `215 18% 97%` | `220 18% 14%` |
| Cloud | `212 60% 87%` | `214 29% 24%` |
| On-prem | `30 72% 85%` | `30 25% 22%` |
| `faceLight` | `215 20% 100%` | `216 23% 64%` |
| `faceDark` | `215 18% 55%` | `218 24% 24%` |
| `faceEdge` | `215 18% 34%` | `217 18% 70%` |

The proposed region fills calculate to approximately **1.29/1.26∶1** in light and **1.40/1.42∶1** in dark. Remove the dark board's compensating CSS mix and `brightness(1.38)` so these are the actual rendered colours.

Use a consistent upper-left light, distinct roof and wall planes, a restrained `1 px` silhouette, and a finer internal seam. Replace the current blurred footprints with directional shadows offset `4–6 px`, blur `3–4 px`, peak opacity about `16%` light and `32%` dark at rest.

**Remove the decorative `w-moon` and stars.** Let the illumination establish night.

**For the six hollow pieces in 06**, use continuous `1.5 px` external silhouettes, open centres, a `3 px` inset architectural rim, and only the visible near edges. Remove the intersecting dashed rear edges and almost all cast shadow. Preserve each shape, including sheets and tiles.

Reserve the broken route stroke for declarations. Keep unmatched door stubs distinct. Correct the [unconditional dashed database outlines](packages/explorer/src/client/views/worldMap/controller.ts#L1583-L1584) on scanned cylinders.

| State | Visual treatment |
|---|---|
| Reachable scan | Solid volume |
| Detached scan | Same solid volume, small provenance mark |
| Unscanned or imagined | Open architectural frame |
| Gone from a newer scan | Empty base outline with removal mark, no apparent working doors |

Only claim those states when the data establishes them. A hollow external dependency cannot automatically be called a proposal.

All colour definitions belong in `palette.ts`, with generated RGB siblings and palette-specific equivalents. Update the tint expectations and add rendered separation checks while retaining the existing identity, CVD and text-contrast protections.

### Round 2 — 2D Local Map

#### 6. Redesign the file card as a reading surface

Keep Network Simplex, proportional heights, the existing wire geometry principles and the distinctive card silhouette. **Keep Paper interactive.** It is the most useful control against which to judge Dark.

| Element | Direction |
|---|---|
| Card | `248–264 px` at reading scale, `14 px` inset, `6 px` radius, opaque |
| Filename | `15/20 px`, weight `650`, full first claim on width |
| Path | `12/16 px`, subdued, collapse redundant ancestors |
| Symbol | `13/18 px`, weight `500`, minimum `24 px` interactive pitch |
| Description | `12/17 px`, two lines before disclosure |
| Directory | `15/20 px` minimum at reading scale, stronger leaf than ancestry |
| Socket | `12 px` square/circle, exact wire centreline, `24 px` hit area |

**Dark needs a new luminance hierarchy.** I measured card-to-directory contrast of **1.04∶1** in Contracts and **1.02∶1** inside Data in 07. Paper achieves **1.25∶1** and **1.29∶1** respectively. Target `1.18–1.30∶1` for Dark cards against their immediate surroundings. Limit accumulated directory fill so deeper directories cannot overtake their cards.

- Keep directory contours fine and continuous. Give the name a deliberate header strip and align disclosure controls to it.
- Eliminate repeated miniature button backgrounds at rest. Show controls clearly on focus, selection and pointer presence without changing card dimensions.
- Consolidate the competing footer disclosures into a consistent, aligned action area. Preserve distinct connection and unconnected-symbol counts.
- Keep active wires crisp at `2 px` and secondary runs around `1.5 px`, retaining existing meaningful width encoding. Separate parallel arrivals before the socket. Keep genuine shared endpoints explicit.
- Replace broad pin glows with a precise `2 px` selection rule. Preserve documentation and test-backing marks in their own positions. Fade unrelated content.

**09 needs a different overview.** The current schematic transition begins at `k < 0.38`, when a 13 px title is already about 5 px tall. Trial paint-only schematic entry at `0.62`, exit at `0.67`, suppressing unreadable detail progressively before that. Preserve card outlines, sockets, backing marks, pinned names and directory handles. No geometric reflow or inverse text scaling.

The earlier `export.ts` **73×24 px** obstruction concerns a file-pin pill. It is absent from these captures. Reproduce it in Structure Fit and extend the existing collision solution to that case independently of the approved directory-pill work.

### Round 3 — 3D and the front door

#### 7. Make the 3D chamber feel inhabited

10 has a conspicuous vertical seam passing through Portal and converging with two floor seams. It resembles an additional dependency. In 11 the central subjects compete with their grey skins and dark floor shadows. In 12 the directory silhouettes finally become the primary picture.

- **Chamber:** aim for backdrop-to-wall contrast around `1.15–1.25∶1`, backdrop-to-floor `1.35–1.45∶1`. Reduce seam prominence below the weakest meaningful resting wire. Make the wall planes themselves convey depth.
- **Lighting:** retain Clear glass, aperture-dependent daylight/moonlight and restrained neighbour bounce. Give spheres a broad directional highlight and a readable shadow hemisphere. Reduce overlapping skin highlights by approximately a third.
- **Ground:** halve the maximum cumulative contact-shadow darkening for the first trial. Retain height dependence. No new footprints.
- **Flow:** preserve the concave biological groups, straight neutral wires and peripheral islands. Frame occupied bodies more tightly, particularly the sparse estate.
- **Structure:** keep the hybrid arrangement. Strengthen the distinction between outer directory skins and nested chambers through rim weight and depth attenuation.
- **Labels:** `13/18 px` names, `12 px` tabular counts, `6×8 px` padding, `5 px` radius. Retain mixed-community markings and nested-repository distinctions. Use one continuous leader to the owning silhouette, quieter boundaries and fewer simultaneous claims over the central network.

The strongest cross-scale interaction would be a selected World doorway carrying the eye through its aperture into the corresponding 3D chamber and ultimately to the precise 2D row. Preserve the role shape, subject name and direction of travel through that crossing. Let the other visual ingredients change with scale.

#### 8. Make the Scanner and Knowledge Center feel like parts of the instrument

**14 — Scanner.** The open building is the correct starting image. Its current execution resembles a separate setup utility.

Enlarge the building from roughly `200×140` to `280×196 px`. Render it with the actual World materials and projection. Make its interior the folder-drop target. Retain one `44 px` primary Choose folder action beneath it. Remove the redundant enclosing circle around the folder icon. Set the existing local-trust assurance directly into the composition, with the browser-upload clarification subordinate. Keep saved-scan and alternate-picker actions quieter.

The accepted folder should visibly become the first real piece on the board.

**13 — Knowledge Center.** Keep the right-hand overlay. Remove the stack of nested rounded cards. Use a `456 px` drawer, `24 px` inset, `20 px` title, `16 px` section headings and thin dividers.

Give Reading stops one large total and five aligned, interactive rows with right-aligned counts. Make Walkthroughs the second section. Move the large Blank copy advertisement into a compact action row. Reduce desktop scrim opacity to approximately `20%` so the underlying estate remains recognizable.

---

## 3. Genuine style fork

**Ship Round 1's structural corrections directly once verified.** Then compare two truly different finishes on that improved composition.

| | **A — Architectural model** | **B — Technical illustration** |
|---|---|---|
| Board | Finite, visibly edged slab with directional light | Continuous matte field with region polygons and almost invisible outer perimeter |
| Solids | Strong three-plane value difference, narrow edge geometry | Flat planes, precise dark contour, minimal tonal modelling |
| Face lightness, light | `100 / 55%` endpoints | `98 / 78%` endpoints |
| Face lightness, dark | `64 / 24%` endpoints | `49 / 31%` endpoints |
| Region treatment | HSL targets in move 5 | Light `89/87%`, dark `23/21%`, lower saturation and crisp boundaries |
| Hollow objects | Open constructed rims with visible thickness | Single continuous orthographic outline with a roof cutout |
| Shadow | Directional and height-aware | Minimal contact shadow, approximately `5%` |
| Shell | Floating dock, restrained elevation | Flat dock with hairline grouping and no elevation |
| Sacrifice | More material complexity at 200 pieces | Less physical invitation to enter a building |

**My recommendation is A.** The architecture already has inside and outside, openings, rooms and connected surfaces. This treatment makes those existing properties perceptually useful. B is a serious competitor for dense boards and printed explanations.

Render both in the real Explorer against 01, 02, 03, 06 and the 200-piece board, with identical camera transforms, names, panel state and selection. Include rotation and entry into a building. Give the owner the actual matched pictures before settling the finish.

---

## 4. What earns `SHIP`

| Round | Required visual evidence | Failure that blocks my approval |
|---|---|---|
| **1** | 01–06 at 1440×900, 1280×720, 980 and 390 widths. Rest, hover, pin, neighbour hop, toggle, rotate, top-down, return. Repository hollow pieces and 50/200-piece boards. | Wrong label ownership, ambiguous scanned state, accidental panel/door overlap, clipped primary names, camera fighting manual inspection, lost return bearing. |
| **2** | 07–09 in Dark and Paper. Reading arrival, wheel through schematic thresholds, directory expansion, Mirror, symbol pin, file pin, Structure Fit, `export.ts`, print. | A newly hidden connection, unreadable required text, detached socket, jump in type size, obstructing overlay or loss of backing evidence. |
| **3** | 10–14 in both grounds. Flow → Structure → Flow, orbit ±60°, enter and close groups, inspect peripheral islands, follow a doorway, return, scanner arrival, Knowledge Center opening and dismissal. | A room seam mistaken for a dependency, drifting target, misleading light, obscured return path, displaced underlying map or broken blank-copy access. |

For every round, inspect mouse-only discovery first with search disabled, record intended pixels and first misses, then exercise keyboard, touch and shared-view entry. Watch evenly paced VP8 motion and stepped frames beyond the longest transition. Measure actual occlusion against the underlying controls and geometry. Require **zero accidental obstruction** of active evidence, sockets, doors and navigation targets.

### The presentation test

I would use the [existing 23-visit Payments argument](AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/journeys/README.md#four-ways-in) as the acceptance journey.

I want to be able to open one offline HTML, advance through the argument, stop on the Gateway–Hub crossing, distinguish a declared tunnel from a matched address, inspect the unmatched staging endpoint, enter PaymentService, reach SQL Server and Oracle, and retrace the explanation without rebuilding my bearings.

Then I want to change one authored claim, remove a proposed connection, regenerate the copy and present the corrected argument. Any invalidated step must be identified explicitly. The author must be able to reorder the sequence without rebuilding the renderer or falsifying the scan.

**That is the transformative threshold.** The product earns its place in the meeting when it makes a flawed architectural proposal easy to reject for the right reason, and equally easy to explain after correction.

---

**Evidence boundary.** I inspected all 14 supplied PNGs, sampled their rendered pixels, read the prior World verdict and checked the relevant framing, rendering, palette, far-zoom and configuration sources. No files were changed. The proposed dimensions, materials and motion remain design targets. No candidate build or motion capture was supplied for a `SHIP` ruling.
````
