# Wave 8 Stills & Mobile Pixel-Craft Verification (`8c986106`)

Independent blind pixel-craft and UX verification across all 22 lossless PNGs (`3.37 MiB` total; zero repo memory, history, or source read; read-only in-memory Python stdlib RGB/WCAG luminance measurements).

## Scorecard Summary
| # | Check | Score | Headline |
|---|---|---|---|
| 1 | KC scrollbar & fade (`d04`, `m04`) | **FAIL** | **No scrollbar** on either `d04` or `m04`; `d04` fade washes `History` to `1.47:1`; `m04` gap is exact `12 px`. |
| 2 | Gateway pinned panel (`02-02`) | **FAIL** | URL wraps cleanly at `.`, but **no scrollbar** is visible and the bottom line (`1 package · 3 references`) is sliced in half against a gray bottom shade. |
| 3 | `+ Add another folder` vs Portal card (`09-09`) | **PASS** | Zero overlap (`670 px` H / `409 px` V apart). |
| 4 | Pin Tray (`12-12`) | **PASS** | Both `Post` paths render cleanly on single unbroken lines (`Portal/...` and `Gateway/...`), zero mid-word wrap. |
| 5 | 3D `□`/`○` markers & dark wire contrast (`03`, `04-04`, `m03`) | **FAIL** | `04-04` is settled (`1 px` diff vs `03`) and `03` wires (`3.69–7.86:1`) & all 7 markers pass (two left `○` kiss by `~1 px`), but **`m03` clips 3 markers** (`[`, `]`, `)` sliver) against adjacent brown sphere and `IPaymentHub` wire drops to `1.66–2.62:1` over the bright shell rim. |
| 6 | Paper 3D (`d05`) | **PARTIAL** | Bottom bar & `0 pins` borders crush `3.0:1` (`5.01–7.27:1` all 4 sides, zero subpixel split) and outer skins are crisp; rear/faded (`1.31–1.86:1`) & some diagonal containment wires (`2.47–2.82:1`) fall below `3.0:1`. `?` button lacks matching crisp border. |
| 7 | Resting wall apertures & hover shafts (`10`, `11`, `d05`, `03`, `07`) | **PARTIAL** | Resting apertures are calm (`1.32–1.71:1`) and hover light shafts are gone (`1.01:1`); in `07` the pointer cue clears the word `client` but covers trailing `5)` of `(82/125)`. |
| 8 | Mixed-community dashed borders (`11`) | **PASS** | Clearly distinct from solid pure-folder borders at 100% (`3.62:1` dash-to-gap); no bad overlap on `e2e (140/183)`. |
| 9 | `eShop` Flow (`14`) & `BugNET` Flow (`16`) | **FAIL** | `14` **PASS** (all 8 labeled groups cleanly framed, `0` top clipped); `16` **FAIL** (top-right unlabeled cluster `x~950..1020` sliced flat by header border at `y=97`). |
| 10 | Structure return pose (`05` vs `08`) | **FAIL** | Does not match — rotated, ~10.2% closer, every landmark shifts (`packages` `+232 px`, `tests` `-102 px`). |
| 11 | Mobile `m01`, 2D `.type-badge` (`02`), `d03` tooltip | **PASS** | `m01` book button centered to `0 px` (`11 px` gap to board border); `02` `Post` badges uniform `12 px` tall, crisp `3.18–6.09:1`; `d03` tooltip reads `Light board (D)` (`14.43:1`). |

## Key exact measurements
- `03` dark entry wires vs `1.98–2.25:1` floor edge: `GatewaySettings` `7.86:1`, `GatewayClient` `6.57:1`, `HubProxy` `5.12:1` (`4.33:1` over shell), `Contracts` `4.00:1` (`3.69:1` at `x=510`, `1.81:1` brighter than floor edge).
- `d05` borders: bottom bar `rgb(78,74,67)` top min `5.34:1`, right floor `6.31:1`, bottom min `5.01:1`, left/right `7.27:1`; `0 pins` `7.14–7.27:1`.
- `10`/`11`/`d05` resting apertures: `1.71:1` / `1.67:1` / `1.32:1`.
- `07` hover shafts: `1.01:1` (wall directly beneath right aperture flat).
