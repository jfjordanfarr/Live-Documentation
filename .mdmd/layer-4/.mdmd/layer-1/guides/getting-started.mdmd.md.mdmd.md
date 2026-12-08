# `.mdmd/layer-1/guides/getting-started.mdmd.md`

## Metadata
- Layer: 4
- Archetype: document
- Code Path: `.mdmd/layer-1/guides/getting-started.mdmd.md`
- File Bytes: 7874
- Generated At: 2026-12-08T22:05:34.764Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
_Current as of 2026-12-07._
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Getting Started with Live Documentation` {#symbol-getting-started-with-live-documentation}
- Type: heading
- Source: [source](../../../../layer-1/guides/getting-started.mdmd.md#L1)

##### `Getting Started with Live Documentation` — Summary
_Current as of 2026-12-07._

#### `Metadata (heading)` {#symbol-metadata}
- Type: heading
- Source: [source](../../../../layer-1/guides/getting-started.mdmd.md#L5)

#### `Quickest Start: Single-File Browser Scanner (Zero Server) (heading)` {#symbol-quickest-start-single-file-browser-scanner-zero-server}
- Type: heading
- Source: [source](../../../../layer-1/guides/getting-started.mdmd.md#L14)

##### `Quickest Start: Single-File Browser Scanner (Zero Server) (heading)` — Summary
If you have `live-documentation-scanner.html` (downloaded from a hosted Explorer bundle or built locally with `npm run live-docs:scanner`):

#### `CLI Installation (From Source) (heading)` {#symbol-cli-installation-from-source}
- Type: heading
- Source: [source](../../../../layer-1/guides/getting-started.mdmd.md#L25)

##### `CLI Installation (From Source) (heading)` — Summary
Live Documentation is not yet published to npm. To run the CLI and build static sites:

#### `Your First CLI Session` {#symbol-your-first-cli-session}
- Type: heading
- Source: [source](../../../../layer-1/guides/getting-started.mdmd.md#L40)

#### `Step 1: Generate the documentation mirror` {#symbol-step-1-generate-the-documentation-mirror}
- Type: heading
- Source: [source](../../../../layer-1/guides/getting-started.mdmd.md#L42)

##### `Step 1: Generate the documentation mirror` — Summary
Live Documentation writes one Markdown Live Doc per source file, each with:

#### `Step 2: Build and open the Explorer` {#symbol-step-2-build-and-open-the-explorer}
- Type: heading
- Source: [source](../../../../layer-1/guides/getting-started.mdmd.md#L59)

#### `Step 3: Trace a dependency path` {#symbol-step-3-trace-a-dependency-path}
- Type: heading
- Source: [source](../../../../layer-1/guides/getting-started.mdmd.md#L70)

#### `Step 4: Validate the mirror` {#symbol-step-4-validate-the-mirror}
- Type: heading
- Source: [source](../../../../layer-1/guides/getting-started.mdmd.md#L78)

#### `Mapping another folder` {#symbol-mapping-another-folder}
- Type: heading
- Source: [source](../../../../layer-1/guides/getting-started.mdmd.md#L88)

##### `Mapping another folder` — Summary
Pass `--workspace <folder>` from this checkout (or run `npm --prefix <checkout> run live-docs:generate` from inside the target folder; on Windows PowerShell 5.1, use `npm.cmd`):

#### `Configuration` {#symbol-configuration}
- Type: heading
- Source: [source](../../../../layer-1/guides/getting-started.mdmd.md#L104)

##### `Configuration` — Summary
Place `.live-docs.config.json` at the root of the folder you document (or pass `--config <file>`):

#### `Daily Commands` {#symbol-daily-commands}
- Type: heading
- Source: [source](../../../../layer-1/guides/getting-started.mdmd.md#L138)

#### `Troubleshooting` {#symbol-troubleshooting}
- Type: heading
- Source: [source](../../../../layer-1/guides/getting-started.mdmd.md#L151)

#### `Multi-file Explorer refuses to load when opened as file://` {#symbol-multi-file-explorer-refuses-to-load-when-opened-as-file}
- Type: heading
- Source: [source](../../../../layer-1/guides/getting-started.mdmd.md#L153)

##### `Multi-file Explorer refuses to load when opened as file://` — Summary
Browsers restrict `fetch()` from `file://` origins. Serve `dist/explorer` with `npx http-server dist/explorer -a 127.0.0.1 -p 8766 -c-1`, or use the single-file scanner (`live-documentation-scanner.html`) / `visualize --from-stored-form scan.fpk --single-file map.html` for direct `file://` viewing.

#### `Broken links in Live Docs` {#symbol-broken-links-in-live-docs}
- Type: heading
- Source: [source](../../../../layer-1/guides/getting-started.mdmd.md#L157)

##### `Broken links in Live Docs` — Summary
Run `npm run live-docs:lint` to list malformed docs or broken relative paths, and `npm run live-docs:orphans` to find Live Docs whose source files were deleted.

#### `Related Guides` {#symbol-related-guides}
- Type: heading
- Source: [source](../../../../layer-1/guides/getting-started.mdmd.md#L163)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`cli-reference.mdmd`](./cli-reference.mdmd.md.mdmd.md)
- [`tracing-impact.mdmd`](./tracing-impact.mdmd.md.mdmd.md)
- [`visualizing-codebase.mdmd`](./visualizing-codebase.mdmd.md.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->
