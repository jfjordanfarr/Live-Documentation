# Getting Started with Live Documentation

_Current as of 2026-12-18._

Live Documentation turns a folder of source files into a map you can look at. There are two ways to start: open the self-contained **single-file browser scanner** with zero install, or run the **CLI** from this checkout to generate `<root>/scan.fpk` (a compact derived binary scan) and build the static Explorer site.

---

## Quickest Start: Single-File Browser Scanner (Zero Server)

If you have `live-documentation-scanner.html` (downloaded from a hosted Explorer bundle or built locally with `npm run live-documentation:scanner`):

1. **Open `live-documentation-scanner.html` directly from disk (`file://`)** in Chrome or Edge. No server or install is needed, and nothing leaves your machine.
2. **Pick or drop a folder.** Before reading file contents, the one-list leave-out screen shows what will be scanned and what is skipped (importing `.gitignore` / `.tfignore` rules or evidence-based build/package proposals).
3. **Scan and explore.** The page maps the folder locally into the compact binary stored form (`.fpk`) and opens the Explorer directly.
4. **Save a copy.** Use **Save Copy** to save either a portable self-contained HTML file carrying your scan or a fresh blank copy of the scanner.

---

## CLI Installation (From Source)

Live Documentation is not yet published to npm. To run the CLI and build static sites:

- **Prerequisites:** **Node.js 26** (see `.nvmrc`, which pins `26`) and **Git** (needed to clone the repository and for `--changed` or `history`; scanning an existing folder also works without Git)

```bash
git clone https://github.com/jfjordanfarr/Live-Documentation.git
cd Live-Documentation
npm install
npm run build
```

---

## Your First CLI Session

### Step 1: Scan the workspace into `.fpk`

Live Documentation scans every kept source file (including Markdown documents) into one compact binary stored form (`<root>/scan.fpk`, derived and gitignored) carrying:

- **File descriptions**, extracted from each source file's top-level comment or docstring
- **Structured facts** (`Public Symbols`, `Dependencies`, `Openings`, `Entries`), maintained deterministically on every run

```bash
# Scan in memory and print summary stats without writing
npm run live-documentation:generate -- --dry-run

# Write <root>/scan.fpk
npm run live-documentation:generate
```

The scan lands where `.live-documentation.config.json` says (`.live-documentation/scan.fpk` by default, including in this repository). Pass `--stored-form <file.fpk>` to write elsewhere, or run `npm run live-documentation:export-markdown -- --file <path>` (or `--output <dir>`) whenever you want canonical Live Doc Markdown exported on demand (see [CLI Reference](cli-reference.md)).

### Step 2: Build and open the Explorer

```bash
npm run live-documentation:visualize
npx --no-install http-server dist/explorer -a 127.0.0.1 -p 8766 -c-1
```

Open `http://127.0.0.1:8766/`. A multi-file bundle must be served over HTTP because browsers block local `fetch()` over `file://`; `http-server` is installed by `npm install` (passing `--no-install` keeps `npx` offline, or use any static file server such as `python3 -m http.server`). `live-documentation:visualize` also places a fresh blank `live-documentation-scanner.html` beside `index.html`.

A fresh bundle opens on the **World Map** when it carries a board (configured via `board` or `--board <board.md>`), otherwise on the **Local Map** at its entry point or workspace root. Switch explicitly between **2D** and **3D** in the Local Map, toggle **Structure** or **Flow**, tap/click names to read descriptions or evidence, use **Pin** to retain connections, and **Centre** to move focus deliberately. **Knowledge Center** reports the inventory, entry points, reachability, unsupported files, and exports. See [Visualizing Your Codebase](visualizing-codebase.md).

### Step 3: Trace a dependency path

```bash
npm run live-documentation:inspect -- --from scripts/live-documentation/generate.ts --to packages/engine/src/live-docs/core.ts
```

In the Explorer, select a file or symbol through the search bar (making it the newest pin), then use **Path to** to choose a destination. Both 2D and 3D show the clickable hop strip above the map told in the direction you asked. See [Tracing Impact](tracing-impact.md).

### Step 4: Validate the scan

```bash
npm run live-documentation:lint
```

Verifies `<root>/scan.fpk` integrity and warns about disconnected code files.

---

## Mapping another folder

Pass `--workspace <folder>` from this checkout (or run `npm --prefix <checkout> run live-documentation:generate` from inside the target folder; on Windows PowerShell 5.1, use `npm.cmd`):

```bash
npm run live-documentation:generate -- --workspace <folder>
npm run live-documentation:visualize -- --workspace <folder>
npx --no-install http-server dist/explorer -a 127.0.0.1 -p 8766 -c-1
```

Without Git, `live-documentation:generate` still reads plain-text `.gitignore` files across the folder hierarchy plus `exclude` in `.live-documentation.config.json`. Whenever you want explicit one-list control over ignored build/package folders, preview and save a leave-out list first with `npm run live-documentation:leave-out -- --workspace <folder> --propose --write .live-documentation-leave-out` and pass `--leave-out .live-documentation-leave-out` to `live-documentation:generate`.

A nested folder that holds its own Live Docs is documented with a warning: scans do not nest inside one another.

---

## Configuration

Place `.live-documentation.config.json` at the root of the folder you document (or pass `--config <file>`):

```json
{
  "root": ".live-documentation",
  "exclude": ["vendor/**"],
  "bundleExclude": ["docs/archive/**"]
}
```

| Setting | Default | Purpose |
| --- | --- | --- |
| `root` | `.live-documentation` | Where derived scan outputs (`scan.fpk`, `cache/`, `history/`) live |
| `glob` | `["**/*"]` | Which files are scanned (everything except lock files and ignored paths) |
| `archetypeOverrides` | `{}` | Map of workspace-relative paths or globs to explicit archetypes (`implementation`, `test`, `asset`, `unsupported`, `stub`, `component`, `interaction`, `data-model`, `workflow`, `integration`, `testing`) |
| `exclude` | `[]` | Paths or globs discovery skips (vendored trees, self-documented subfolders) |
| `bundleExclude` | `[]` | Linked Markdown omitted from Explorer bundles (large archives, private notes) |
| `citedBy` | `true` | Record documents whose links cite each file under `Cited By` |
| `sampleRoots` | `[]` | Folders of sample programs inside the workspace (keeps their real archetypes instead of `test` and excludes them from landing entry points) |
| `entryPoints` | `[]` | Paths or globs of external entry points no rule infers (`Entry: declared`) |
| `board` | none | Board file path relative to the workspace root for the World Map (`--board` overrides) |

---

## Daily Commands

| Task | Command |
| --- | --- |
| Build blank single-file scanner | `npm run live-documentation:scanner` |
| Preview leave-out rules | `npm run live-documentation:leave-out -- --propose` |
| Regenerate after edits | `npm run live-documentation:generate` (or `--changed`) |
| Export one file's Markdown | `npm run -s live-documentation:export-markdown -- --file <path>` |
| Trace dependencies | `npm run live-documentation:inspect -- --from <path>` |
| Validate scan integrity | `npm run live-documentation:lint` |
| Rebuild static Explorer | `npm run live-documentation:visualize` |

---

## Troubleshooting

### Multi-file Explorer refuses to load when opened as `file://`

Browsers restrict `fetch()` from `file://` origins. Serve `dist/explorer` with `npx --no-install http-server dist/explorer -a 127.0.0.1 -p 8766 -c-1`, or use the single-file scanner (`live-documentation-scanner.html`) / `visualize --from-stored-form scan.fpk --single-file map.html` for direct `file://` viewing.

### Missing or stale scan

Run `npm run live-documentation:generate` to rebuild `<root>/scan.fpk` from current source files, then `npm run live-documentation:lint` to verify scan integrity.

---

## Related Guides

- [Tracing Impact](tracing-impact.md)
- [Visualizing Your Codebase](visualizing-codebase.md)
- [CLI Reference](cli-reference.md)
