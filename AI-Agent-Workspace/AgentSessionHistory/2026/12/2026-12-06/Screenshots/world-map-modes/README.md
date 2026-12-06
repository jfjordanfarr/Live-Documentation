# World Map Structure / Flow Toggle, Dark-Mode Sky Moon & Shared-Library Anchor Distinction (2026-12-06)

Matched full-window `1280×800` captures on the **Payments estate** sample (`samples/estate`) and **Live Documentation**'s own board (`/?view=world`), verifying:

1. **World Map `Structure` / `Flow` toggle** in the World Map's own toolbar using the shared `STRUCTURE_ICON` (2×2 rounded-square grid) and `FLOW_ICON` (Candidate 3 open-ring S-curve Bézier) from `panels/icon-button.ts`, plus the quiet neutral dot cue on `Flow` whenever `Structure` leaves connections hidden.
2. **Zero rearrangement between `Flow` and `Structure`**: pieces stay at their exact board coordinates; `Structure` stops drawing wires, stand lines, crossings, and crossing tags at rest, while hovering/focusing/pinning a piece reveals only its own connections and `Built on` still lays out shared packages and stand lines.
3. **Quiet dark-mode sky moon**: a crescent moon with a wide seamless glow and three distant pinpoints of starlight behind the board in dark mode, lit strictly from `var(--w-text)` (zero assumed hues), absent in light mode.
4. **Shared library vs. network door distinction**: `stands on` and `Built on` feet (`circle.w-station`) are filled muted anchors on the board floor rather than hollow rings, so hollow coloured wall rings belong exclusively to network `offers`/`uses` doors.

## Captures

| File | Board | Theme | Mode / State |
| --- | --- | --- | --- |
| `01-estate-dark-flow.png` | Payments estate | Dark | **Flow**: arched flowing network wires, IPsec tunnel sleeve, muted floor-level `contracts` stand lines with filled feet, quiet sky moon. |
| `02-estate-dark-structure.png` | Payments estate | Dark | **Structure**: all wires, stand lines, and crossing sleeves/tags hidden; zero piece movement; neutral hidden-connection dot on **Flow**; quiet sky moon. |
| `03-estate-light-flow.png` | Payments estate | Light | **Flow**: matched light board, no sky moon, filled muted feet under `gateway`/`hub`/`payments` clearly distinct from hollow wall doors. |
| `04-estate-light-structure.png` | Payments estate | Light | **Structure**: calm board with zero connectors, neutral hidden-connection dot on **Flow**, no sky moon. |
| `05-estate-dark-structure-pinned-hub.png` | Payments estate | Dark | **Structure** with `hub` pinned: unrelated pieces dim and only `hub`'s immediate connections (`gateway → hub` via IPsec tunnel, `hub → payments`, `hub → contracts`) appear. |
| `06-estate-dark-structure-under.png` | Payments estate | Dark | **Structure** + **Built on**: network call wires stay hidden while shared package/reference tokens and `contracts` stand lines lay out cleanly with zero label overlap. |
| `07-repo-dark-flow.png` | Live Documentation | Dark | **Flow**: full 15-thing repository board with all declared wires, stand lines, and quiet sky moon. |
| `08-repo-dark-structure.png` | Live Documentation | Dark | **Structure**: same 15-thing board completely calm with zero connectors and neutral dot on **Flow**. |
