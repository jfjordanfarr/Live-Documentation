# 3D Vertical Hierarchy, Door Bubbling, and 2D↔3D Doorway Parity Probe

- **Status:** Historical (captured 2026-12-08 during Builder 2 verification on `day/2026-12-08`)
- **Base commit:** `2d6ba2d6c`

## What changed

1. **Shared Build-Time vs. Run-Time doorway delineation (`packages/explorer/src/shared/graph.ts`, `forceGraphLighting.ts`, `forceGraphPolarity.ts`, `localView/card-factory.ts`, `local.css`):**
   - Run-time exterior doors (non-SQL served `openings`, SQL objects inside a `"drum"` room, and runtime `entries` of kind `command`, `program`, `declared`) glow identically in both 2D and 3D.
   - Build-time `module` exports (`lib.ts`, `storedForm.ts`, `generator.ts`) and unhosted `contracts` no longer wear exterior runtime doors in either 2D or 3D.
   - In 2D, symbol-matched runtime entries (`entry.symbol`, e.g., `PlSqlEmitter.java` → `main`) light that symbol row directly (`.symbol-doorway`), while file-level runtime entries (`scripts/live-docs/generate.ts` `CLI · live-docs:generate`) wear `.node-card.card-doorway` (inset top `--doorway-beam` + top `--doorway-wash`, compatible with `.doc-backed` and `.test-backed`) and a compact `.card-doorway-badge` inside the card width.
2. **Emergent 3D Flow vertical hierarchy & `Door Pull = 4` (`forceGraphPhysics.ts`, `forceGraphPolarity.ts`, `forceGraphLayout.ts`, `template.html`):**
   - Added strictly conservative $C^1$ per-edge directed vertical ordering hinges (`FieldDirectedEdge`) and conservative multi-node inter-component vertical buoyancy (`componentBuoyancyStiffness`), replacing the over-stiff `1 + 2 * springLoad` vertical wall multiplier.
   - Anchored build-time manifests/solutions/projects/configs (`.sln`, `.csproj`, `package.json`, `Web.config`, guarded by `door === 0` so hosted-address configs such as `App.config` remain runtime doors) basally (`isBuildFoundationNode`), so `Estate.sln` and `*.csproj` sit cleanly at the bottom below SQL tables, services, and sunlit runtime controllers.
   - Raised default `Door Pull` from `1.5` to `4` (4 outperformed 5 on overlap freedom and `explorer-client` directed-up accuracy while preserving crisp outward door separation).
3. **Door-bearing inner bag bubbling (`forceGraphShells.ts`, `forceGraphView.ts`):**
   - Propagated bottom-up `doorFiles` and `priority` through `enclose` / `bubbleOf` / `bodySteps` / `communityBodySteps` and updated `packBall` with priority-ordered placement and Rodrigues rigid-body dipole alignment toward `+Y` (zero packing-radius inflation, exact clearance preservation).
4. **3D Orbit + Wheel-Zoom disorientation fix (`forceGraphView.ts`, `forceGraphRenderer.ts`):**
   - Wheel zoom now scales along the camera-to-`controls.target` ray (`pivot = previous?.toTarget ?? controls.target`) instead of scaling `controls.target` exponentially around an off-center `focusedId`.
   - `cameraPosition()` flushes residual `OrbitControls` damping inertia via the public `enableDamping` toggle + `update()` before applying programmatic camera moves.

## Headless physics benchmark (Before vs. After)

Measured across 5 real graphs using `easeSpatialLayout(..., "flow")` at default `hyphae` polarity:

| Scene | Config | Stretch mean | Stretch p90 | Directed up (`y_dep > y_prov`) | `R_door / R_all` | Overlaps (`collisionGap = 10`) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `estate` unwrapped (36n / 65e) | Before (`dp=1.5`) | 2.86 | 5.92 | 93.8% | 1.15 | 0 |
| `estate` unwrapped (36n / 65e) | Before (`dp=5.0`) | 3.84 | 7.62 | 93.8% | 1.18 | 0 |
| `estate` unwrapped (36n / 65e) | **After (`dp=4.0`)** | **2.05 (-28%)** | **3.11 (-47%)** | **96.4% (53/55)** | **1.16** | **0** |
| `estate` wrapped (5n / 6e) | Before (`dp=1.5`) | 1.08 | 1.45 | 83.3% (5/6) | — | 0 |
| `estate` wrapped (5n / 6e) | **After (`dp=4.0`)** | **1.18** | **1.75** | **100.0% (6/6)** | — | **0** |
| `Live-Documentation` Scan-root Leiden (8n / 18e) | Before (`dp=1.5`) | 1.05 | 1.29 | 72.2% (13/18) | 1.03 | 0 |
| `Live-Documentation` Scan-root Leiden (8n / 18e) | **After (`dp=4.0`)** | **1.10** | **1.37** | **88.9% (16/18)** | **1.05** | **0** |
| `packages/explorer/src/client` (186n / 571e) | Before (`dp=1.5`) | 5.75 | 11.25 | 92.6% | 2.10 | 0 |
| `packages/explorer/src/client` (186n / 571e) | Before (`dp=5.0`) | 8.78 | 17.64 | 92.6% | 1.78 | 0 |
| `packages/explorer/src/client` (186n / 571e) | **After (`dp=4.0`)** | **3.60 (-37%)** | **6.45 (-43%)** | **94.7% (541/571)** | **2.14** | **0** |
| `Live-Documentation` full unwrapped (1294n / 2737e) | Before (`dp=1.5`) | 5.89 | 13.27 | 91.7% (2502/2727) | 1.12 | 0 |
| `Live-Documentation` full unwrapped (1294n / 2737e) | **After (`dp=4.0`)** | **3.73 (-37%)** | **7.90 (-40%)** | **93.9% (2523/2687)** | **1.11** | **0 sphere overlaps** (1 pair 0.500 inside 10u gap) |

### Estate vertical ladder (`estate` unwrapped, bottom → top)

Before: `Estate.sln` floated at `y = +489.7` (`v = +0.539`) and `Gateway.csproj` at `+449.1`, well above the runtime controllers (`+115..+224`).

After (`hyphae`, `dp = 4.0`):
- Build manifests (bottom): `Gateway.csproj` (`-295.0`), `Estate.sln` (`-268.2`), `Contracts.csproj` (`-251.1`)
- Database / config layer: `dbo.Payment.sql` (`-122.2`), `Gateway/Web.config` (`-22.1`), `dbo.usp_PostPayment.sql` (`-14.2`)
- Contracts & services: `PaymentRequest.cs` (`+24.4`), `PaymentService.cs` (`+74.2`), `PaymentHub.cs` (`+79.4`)
- Sunlit exterior runtime doors (top): `Gateway/PaymentsController.cs` (`+119.0`), `Hub/App.config` (`+153.3`), `Portal/Controllers/PaymentsController.cs` (`+189.8`)

## Contact Sheets & Visual Judgment

### Sheet 1 — 3D Hierarchy & Inner-Bag Bubbling

![3D Hierarchy and Door-Bearing Bag Bubbling](./sheet-1-3d-hierarchy-and-bubbling.jpg)

- **Tile 1 (`Estate` unwrapped, 28 nodes):** `Estate.sln` sits low above the floor; contracts and services rise through the middle; `Gateway/Controllers/PaymentsController.cs`, `Portal/Controllers/PaymentsController.cs`, and `PaymentHub.cs` stand at the upper canopy bathed in wall-door sunlight. Wires are short and direct with no tangled webbing.
- **Tile 2 (`Estate` wrapped, default Terrarium):** Build-manifest bubble rests cleanly near the floor; `GatewayClient.cs · 7` rises high near the upper-right wall doors with its golden sunlit door sphere bubbled up inside the shell skin.
- **Tile 3 (`Live-Documentation` Scan-root Leiden):** `coreTypes.ts · 500` anchors the bottom while higher-level CLI/explorer communities (`still-picture.ts · 236`, `registry.ts · 66`) rise toward the 12 upper sunlit wall doors.
- **Tile 4 (Popped `coreTypes.ts` shell, 502 nodes):** Inner sub-bags sort monotonically (`manifest.ts · 17`, `core.ts · 38`, `coreTypes.ts · 26` below → `index.ts · 49`, `forceGraphLayout.ts · 149`, `index.ts · 96` rising upward toward sunlit wall doors).

### Sheet 2 — 2D ↔ 3D Doorway Parity

![2D and 3D Build-Time vs Run-Time Doorway Parity](./sheet-2-2d-3d-doorway-parity.jpg)

- **Column 1 (`lib.ts`, build-time `module` export):** Unlit in both 3D (cool blue sphere, excluded from wall-door `fileIds`) and 2D (test-backed green ring only, no doorway beam or badge).
- **Column 2 (`scripts/live-docs/generate.ts`, runtime CLI `command`):** Sunlit golden-white sphere cap and active wall door in 3D; matching top `--doorway-beam` + `--doorway-wash` and compact `CLI · live-docs:generate` badge inside `.node-card.card-doorway` in 2D, coexisting cleanly with its `.doc-backed` outline and zero card-width inflation.
- **Column 3 (`Gateway/Controllers/PaymentsController.cs`, runtime HTTP `route`):** Sunlit sphere + wall door + god ray in 3D; matching `.symbol-doorway` rows (`POST api/payments`, `GET api/payments/{paymentId}`) in 2D.
