# 2D Integrated Visual Proof — Hip Pins (Option 1) & World-Sky Doorway Polish

**Status:** Historical session evidence (2026-12-06, Wave 3 Builder W3-B)

Matched 2x screenshots verifying:
1. **Doorway geometry fix** — `.symbol-row.symbol-doorway::after` confines the threshold beam, wash, and border strictly to column 2 so left `Uses` and right `Offers` port dots stand clear, and suppresses `.symbol-label-wrapper::before` on pinned doorway rows so there is zero double-border clipping or crossing between the symbol name and route chip.
2. **World Map sky coupling** — `document.documentElement.dataset.worldSky` syncs with `localStorage("live-docs.world.theme")` on boot and on World Map theme toggle, driving `doorway.sun` (World Map Light) vs. `doorway.moon` (World Map Dark) across all 7 palettes (all WCAG AA verified).
3. **Closed-folder hip pins (Option 1)** — production integration on visible closed folders only, with Flow column ranking, strict `Offers → Uses` routing, exact `usesFirst` mirror symmetry, and clean coexistence with `Show ● N` / `Fold ● N` pills.

| File | Subject & State | Palette | World Map Sky | Reading Order | What It Confirms |
| --- | --- | --- | --- | --- | --- |
| `01-doorway-graphite-world-sun.png` | Estate `PaymentsController.cs` pinned closeup (`Post`, `Get`, `Internals`) | Graphite Vivid | Light (`sun`) | Normal (`offersFirst`) | Warm golden sunlight strictly in column 2; port dots completely clear; zero pinned double-border clipping; crisp separation between `Post`, `Get`, and `Internals`. |
| `02-doorway-graphite-world-moon.png` | Estate `PaymentsController.cs` pinned closeup (exact match to `01`) | Graphite Vivid | Dark (`moon`) | Normal (`offersFirst`) | Cool silvery-blue moonlight strictly in column 2 driven solely by World Map Dark theme (`live-docs.world.theme="dark"`). |
| `03-doorway-paper-world-sun.png` | Estate `PaymentsController.cs` pinned closeup (exact match to `01`) | Paper | Light (`sun`) | Normal (`offersFirst`) | Warm golden-amber sunlight on light ground, clearing WCAG AA with clean column-2 framing and clear port dots. |
| `04-doorway-paper-world-moon.png` | Estate `PaymentsController.cs` pinned closeup (exact match to `01`) | Paper | Dark (`moon`) | Normal (`offersFirst`) | Cool slate-blue moonlight on light ground when World Map is in Dark mode, clearing WCAG AA with zero clipping. |
| `05-doorway-unpinned-graphite-world-sun.png` | Estate `PaymentsController.cs` **unpinned** closeup (`Portal/Services/GatewayClient.cs` pinned) | Graphite Vivid | Light (`sun`) | Normal (`offersFirst`) | Matched counterpart to `01` on unpinned doorway rows (`Post`, `Get`): sunlit column-2 container without pinned outline, live outbound `Offers` wires completely outside the doorway box. |
| `06-estate-root-hip-pins-graphite.png` | Estate root overview (no pins) | Graphite Vivid | Light (`sun`) | Normal (`offersFirst`) | Production Option 1 Flow columns (`Contracts`/`Database` → `PaymentService` → `Hub` → `Gateway` → `Portal` → `Estate.sln`) with hip pins and arched bypass conduits. |
| `07-repo-types-hip-pins-graphite.png` | Repository `types.ts` pinned overview | Graphite Vivid | Light (`sun`) | Normal (`offersFirst`) | Closed-folder hip pins coexisting cleanly with `Show ● N` pills on folded folders (`engine`, `shared`, `panels`, `persistence`, `history`, `views`, `scripts`, `tests`) with zero overlap. |
| `08-repo-types-hip-pins-paper.png` | Repository `types.ts` pinned overview (exact match to `07`) | Paper | Light (`sun`) | Normal (`offersFirst`) | Clean hip-pin legibility, conduits, and `Show ● N` pills on the light Paper palette. |
| `09-repo-types-hip-pins-mirrored.png` | Repository `types.ts` pinned overview (mirrored counterpart to `07`) | Graphite Vivid | Light (`sun`) | Mirrored (`usesFirst`) | Exact left/right mirror symmetry of Flow columns, hip pin sides, arched conduits, and `Show ● N` pills (`Uses` left, `Offers` right). |
