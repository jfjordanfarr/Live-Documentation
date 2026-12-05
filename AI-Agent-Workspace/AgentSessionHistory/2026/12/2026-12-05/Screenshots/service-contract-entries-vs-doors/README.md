# Side-by-Side Screenshots: Hand-Written `[ServiceContract]` Files as Regular Files vs Entries & Doors

Historical: matched Explorer comparison stills captured on 2026-12-05 against commit `744f95da1` for [Probes/service-contract-entries-vs-doors/README.md](../../Probes/service-contract-entries-vs-doors/README.md).

In every pair below, the **left pane** shows hand-written WCF `[ServiceContract]` files treated as **regular files** (not `Entry: opening` and not World Map `offers` doors, while keeping ASMX `.asmx`-backed services as entries/doors), and the **right pane** shows the **current `744f95da1` behavior** (every hand-written `[ServiceContract]` is an entry point and a World Map door). Every image was built from genuine static Explorer bundles and inspected at full size.

## Estate fixture (`tests/integration/programs/csharp/estate`, 41 files)

1. **[`01-estate-knowledge-sources.jpg`](01-estate-knowledge-sources.jpg)** — Knowledge Sources with **Openings served** expanded.
   - Left: `14` entry points (`7` openings served), reaching `17` of the other `27` files, `10` unreachable.
   - Right: `16` entry points (`9` openings served — `Contracts/IPaymentHub.cs` and `Contracts/IPaymentService.cs` inserted at the top), reaching `15` of the other `25` files, `10` unreachable (zero reachability gain).
2. **[`02-estate-world-map.jpg`](02-estate-world-map.jpg)** — World Map (`board.md`) with the **`contracts` library tile** pinned.
   - Left: `contracts` (`library`) shows `Contracts`, `stands on 2 references`, `under gateway, hub, payments`, `6 files · 20 symbols` — no `offers` doors.
   - Right: `contracts` (`library`) grows taller to claim `offers` for both `{http://estate.example/payments/hub}IPaymentHub` and `{http://estate.example/payments/service}IPaymentService` (`6 files · 22 symbols`), with the long URIs clipping at the card's right edge.
3. **[`03-estate-local-2d.jpg`](03-estate-local-2d.jpg)** — 2D Local Map focused on **`Contracts/IPaymentHub.cs`**.
   - Left: compact card with 3 connected C# symbols (`GetPayment`, `PostPayment`, `IPaymentHub`) and zero unconnected symbols.
   - Right: adds a `+1 unconnected` row for `{http://estate.example/payments/hub}IPaymentHub` (shown expanded), stretching the file card across the viewport.

## Real cached repository: Microsoft WCF Samples (`wcf-samples`, 4,206 files)

4. **[`04-wcf-samples-summary.jpg`](04-wcf-samples-summary.jpg)** — Knowledge Sources summary showing **Entry points** and **Unreachable from any entry** together.
   - Left: `1,180` entry points (`71` openings served), reaching `536` of the other `3,026` files, `1,489` unreachable.
   - Right: `1,311` entry points (`268` openings served), reaching `426` of the other `2,895` files, `1,468` unreachable (21 files rescued, 14 of which sit beside `.svc` files).
5. **[`05-wcf-samples-openings-list.jpg`](05-wcf-samples-openings-list.jpg)** — Knowledge Sources with **Openings served** expanded.
   - Left: clean list of `App.config` listening addresses, HTTP/REST routes, and 1 ASMX service (`71` total).
   - Right: flooded with `service.cs` files and client-side copies (`268` total — note `client.cs` at the bottom row claiming `opening {http://Microsoft.ServiceModel.Samples}ICalculator`).

## Real cached repository: eShopModernizing (`eshop-modernizing`, 1,291 files)

6. **[`06-eshop-world-map.jpg`](06-eshop-world-map.jpg)** — Split-scan World Map joining separately scanned **`eShopWinForms`** (`winforms`, generated `Reference.cs` proxy) and **`eShopWCFService`** (`wcf-service`, IIS `CatalogService.svc` with `Web.config address=""`), with `wcf-service` pinned.
   - Left (without `service-contract` doors): the cross-scan wire breaks into a dashed ghost on `winforms`, leaving `wcf-service` isolated with no `offers` and no `called by`.
   - Right (current `744f95da1`): a live call wire joins `winforms → wcf-service` at door `{http://tempuri.org/}ICatalogService`, and `wcf-service` shows `offers {http://tempuri.org/}ICatalogService` and `called by winforms`.
7. **[`07-eshop-knowledge-sources.jpg`](07-eshop-knowledge-sources.jpg)** — Full `eshop-modernizing` Knowledge Sources with **Openings served** expanded.
   - Left: `64` entry points (`18` openings served), `61` reached, `900` unreachable; both WCF `ICatalogService.cs` rows are absent while ASMX `PicUploader.asmx.cs` remains.
   - Right: `66` entry points (`20` openings served — both `ICatalogService.cs` rows plus `PicUploader.asmx.cs`), `59` reached, `900` unreachable (zero reachability gain).
