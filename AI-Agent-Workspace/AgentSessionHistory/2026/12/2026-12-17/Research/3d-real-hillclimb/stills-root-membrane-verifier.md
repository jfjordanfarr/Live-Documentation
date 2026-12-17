# Blind stills and root-membrane verification (`0847d093`)

Independent fresh blind review (`research` subagent `0847d093-e1ce-42a2-8a99-e3f43d7787a1`, zero Memory or prior-critique context) of `root-membrane-before-after.jpg`, `kc-scrollbar-before-after.png`, `wire-hover-before-after.png`, and lossless full-resolution `15-bugnet-3d-struct.png`, `10-repo-3d-root-struct.png`, `d05-repo-3d-paper.png`, `16-bugnet-3d-flow.png`, `14-eshop-3d-flow.png`, `11-repo-3d-root-flow.png`, `d04-repo-kc.png`, and `m04-kc.png` (`~2.4 MB` total).

## Scorecard

1. **Root direct-file membrane suppression — `PASS`** *(non-membrane label regression noted on `d05`)*:
   - Translucent grey star-capsule arms/tubes linking the root hub to loose direct root files are completely gone in all three AFTER views (`BugNET` `15`, `Repo` `10`, `Paper` `d05`), with zero orphan membrane residue.
   - Loose root spheres, thin radial containment spokes, soft floor contact shadows, and all closed directory bubbles (`Logos · 6`, `src · 2,690`, `tests · 1,147`, `scripts · 190`, `docs · 28`, `.github · 7`, `.devcontainer · 4`, `packages · 699`, `.agents/skills/live-documentation · 2`) are intact.
   - AFTER is clearly cleaner and easier to parse than BEFORE across all three pairs.
   - *Notes:* Repo BEFORE header read `14,114 references` vs AFTER `14,124 references` (the 10 added references from the newly landed code/tests in this repository; BugNET matched at `5,551`). On `d05-repo-3d-paper.png`, `packages · 699` shifted lower-left, `docs · 28` was dropped (`7` labels vs `8`), and `scripts · 190` sits `~2 px` directly beneath the unlabeled pink `docs` bubble (logged for the next hover/label polish pass).
2. **Knowledge Center scrollbar and header — `PARTIAL`** *(AFTER UI passes; initial crop artifact invalid)*:
   - Initial `kc-scrollbar-before-after.png` mistakenly cropped the left `x ≈ 0–500` of the viewport (re-cropped to `x = 800..1280` afterward and cleared in the spot-check).
   - Desktop AFTER (`d04-repo-kc.png`): dark-slate scrollbar thumb starts cleanly **below** the `1 px` header divider (`~3 px` gap, not beside `"Knowledge Center"` or `"×"`), zero clipping or overlap, gentle bottom fade starting around `History` (slight `~5–6 px` pale strip of the next control still reaches the bottom rounded border).
   - Mobile AFTER (`m04-kc.png`): clean full-screen dark drawer, zero bleed-through, pinned header, scrollbar thumb cleanly below the divider (`~3 px` gap), gentle bottom fade softening `Contracts.csproj`.
3. **Focused wire-hover isolation — `PASS`**:
   - `03b` cleanly hit the downward reference wire connecting `PaymentsController.cs ↔ GatewaySettings.cs`.
   - The hovered wire and both of its endpoint glyphs (bottom green `○` on `PaymentsController.cs` and top cyan `□` on `GatewaySettings.cs`) remain crisp and bright.
   - All three competing focused wires (`GatewayClient.cs`, `HubProxy.cs`, lower-left `Contracts`) and their non-shared endpoint glyphs visibly fade to dim, low-contrast tones. Membranes, spheres, room lines, and label pills remain stable.
4. **Settled Flow views (`16`, `14`, `11`) — `PARTIAL`**:
   - `16-bugnet-3d-flow.png` (settled, `ariaBusy=false`): an unlabeled pink-and-blue cluster at top-right (`y = 97`, `x ≈ 74.5%–79.5%`) remains clipped flat by the toolbar edge. All 8 labels are legible with zero label-to-label overlap (3 dashed+icon mixed vs 5 solid pure). Two pill-over-cluster overlaps noted: `BugNET.Entities + BugNET_WAP + … · 112` cuts across an unrelated left pink-and-blue cluster (`x ≈ 13%–20%`), and `LumiSoft.Net / MIME_Entity · 77` covers the top `~30%` of its own small blue cluster. *(Per Designer Astra's ruling, `minFiles = 25, limit = 4` stays intact rather than overfitting to `23`; cluster-aware label placement is queued for the next pass.)*
   - `14-eshop-3d-flow.png` — **`PASS`**: all 8 labels intact, crisp, unclipped, zero label-to-label overlap (including `CatalogItem · 44 / 31 / 30 / 12`), all clusters inside viewport.
   - `11-repo-3d-root-flow.png` — **`PASS`**: all 11 labels crisp, unclipped, zero label-to-label overlap (7 dashed+icon mixed vs 4 solid pure), all clusters cleanly inside frame.
