# Display Filters: 3D Unsupported & Show Code (2026-12-05)

Visual inspection screenshots captured on this repository's Explorer bundle (1,840 files: 1,206 implementation, 583 test, 33 unsupported, 18 asset; 264 bundled linked documents) at 1440×900.

## Screenshots

1. **`01a-3d-unsupported-checked.jpg`** — 3D Structure on Scan root with `Show Unsupported Files` visible and checked in 3D (`11 of 1,822 files shown`; `tests · 1,029`, `packages · 591`, `scripts · 182`; `Unsupported` hollow outline present in the 3D Legend; nested unsupported cells visible inside `packages`).
2. **`01b-3d-unsupported-unchecked.jpg`** — Same 3D Structure view immediately after unchecking `Show Unsupported Files` (`8 of 1,789 files shown` — all 33 unsupported files removed; `tests · 1,021`, `packages · 576`, hollow unsupported bubble inside `packages` gone, and `Unsupported` removed from the 3D Legend).
3. **`02-3d-docs-only-code-unchecked.jpg`** — 3D Structure with `Show Code`, `Show Tests`, `Show Assets`, and `Show Unsupported Files` all unchecked and `Show Related Docs` + `Show Citing Docs` checked. Pure purple documentation spheres and nested documentation directory shells (`AI-Agent-Workspace · 222`, `tests/integration · 19`, `.mdmd`, plus 5 root docs around `Scan root`), status line honestly reporting `5 of 264 documents shown` (no `0 of 0 files shown` or `0 groups, 0 alone`), and Legend showing `Document` and `Directory` only.
4. **`03-2d-code-unchecked-tests-only.jpg`** — 2D Local Map opened on `packages/explorer/src/client` with `Show Code` unchecked, `Show Tests` checked, and `Show Unsupported Files` unchecked. Only test cards appear, every closed subdirectory contains exclusively green test cells with honest test-only counts (`bootstrap`, `copy`, `history`, `search`, `views`), and the 2D Legend's kinds row shows only `Test`.
