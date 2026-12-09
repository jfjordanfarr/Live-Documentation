# Getting Started with Live Documentation

_Current as of 2026-12-09._

## Metadata

- Layer: 1
- Guide Type: getting-started

Live Documentation turns a folder of source files into a map you can look at. There are two ways to start: open the self-contained **single-file browser scanner** with zero install, or run the **CLI** from this checkout to generate `<root>/scan.fpk` (a compact derived binary scan) and build the static Explorer site.

---

## Quickest Start: Single-File Browser Scanner (Zero Server)

If you have `live-documentation-scanner.html` (downloaded from a hosted Explorer bundle or built locally with `npm run live-docs:scanner`):

1. **Open `live-documentation-scanner.html` directly from disk (`file://`)** in Chrome or Edge. No server or install is needed, and nothing leaves your machine.
2. **Pick or drop a folder.** Before reading file contents, the one-list leave-out screen shows what will be scanned and what is skipped (importing `.gitignore` / `.tfignore` rules or evidence-based build/package proposals).
3. **Scan and explore.** The page maps the folder locally into the compact binary stored form (`.fpk`) and opens the Explorer directly.
4. **Save a copy.** Use **Save Copy** to save either a portable self-contained HTML file carrying your scan or a fresh blank copy of the scanner.

---

## CLI Installation (From Source)

Live Documentation is not yet published to npm. To run the CLI and build static sites:

- **Prerequisites:** **Node.js 26** (see `.nvmrc`) and **Git**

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
npm run live-docs:generate -- --dry-run

# Write <root>/scan.fpk
npm run live-docs:generate
```

The scan lands where `.live-docs.config.json` says (`.mdmd/scan.fpk` in this repository, or `.live-documentation/scan.fpk` in a folder with no configuration). Pass `--stored-form <file.fpk>` to write elsewhere, or run `npm run live-docs:export-markdown -- --file <path>` (or `--output <dir>`) whenever you want canonical Live Doc Markdown exported on demand (see [CLI Reference](cli-reference.mdmd.md)).

### Step 2: Build and open the Explorer

```bash
npm run live-docs:visualize
npx http-server dist/explorer -a 127.0.0.1 -p 8766 -c-1
```

Open `http://127.0.0.1:8766/`. A multi-file bundle must be served over HTTP because browsers block local `fetch()` over `file://`; `http-server` is included in `npm install`. `live-docs:visualize` also places a fresh blank `live-documentation-scanner.html` beside `index.html`.

A fresh bundle opens on the **World Map** when it carries a board (configured via `board` or `--board <board.md>`), otherwise on the **Local Map** at its entry point or workspace root. Switch explicitly between **2D** and **3D** in the Local Map, toggle **Structure** or **Flow**, tap/click names to read descriptions or evidence, use **Pin** to retain connections, and **Centre** to move focus deliberately. **Knowledge Center** reports the inventory, entry points, reachability, unsupported files, and exports. See [Visualizing Your Codebase](visualizing-codebase.mdmd.md).

### Step 3: Trace a dependency path

```bash
npm run live-docs:inspect -- --from scripts/live-docs/generate.ts --to packages/engine/src/live-docs/core.ts
```

In the Explorer, select a file or symbol through the search bar (making it the newest pin), then use **Path to** to choose a destination. Both 2D and 3D show the clickable hop strip above the map told in the direction you asked. See [Tracing Impact](tracing-impact.mdmd.md).

### Step 4: Validate the scan

```bash
npm run live-docs:lint
```

Verifies `<root>/scan.fpk` integrity, checks that all stored links are relative, and warns about disconnected code files.

---

## Mapping another folder

Pass `--workspace <folder>` from this checkout (or run `npm --prefix <checkout> run live-docs:generate` from inside the target folder; on Windows PowerShell 5.1, use `npm.cmd`):

```bash
npm run live-docs:generate -- --workspace <folder>
npm run live-docs:visualize -- --workspace <folder>
npx http-server dist/explorer -a 127.0.0.1 -p 8766 -c-1
```

Without Git — or whenever you want explicit control over ignored build/package folders — preview and save a leave-out list first with `npm run live-docs:leave-out -- --workspace <folder> --propose --write .live-docs-leave-out` and pass `--leave-out .live-docs-leave-out` to `live-docs:generate`.

A nested folder that holds its own Live Docs is documented with a warning: scans do not nest inside one another.

---

## Configuration

Place `.live-docs.config.json` at the root of the folder you document (or pass `--config <file>`):

```json
{
  "root": ".live-documentation",
  "baseLayer": "source",
  "extension": ".md",
  "slugDialect": "github",
  "requireRelativeLinks": true,
  "exclude": ["vendor/**"],
  "bundleExclude": ["docs/archive/**"]
}
```

| Setting | Default | Purpose |
| --- | --- | --- |
| `root` | `.live-documentation` | Where derived scan outputs (`scan.fpk`, `cache/`, `history/`) live |
| `baseLayer` | `source` | Subfolder layout recorded in `.fpk` and used by `live-docs:export-markdown` |
| `extension` | `.md` | File extension recorded in `.fpk` and used by `live-docs:export-markdown` |
| `slugDialect` | `github` | Header anchor style (`github`, `azure-devops`, `gitlab`) |
| `requireRelativeLinks` | `true` | Enforce relative links in `live-docs:lint` and Markdown exports |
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
| Build blank single-file scanner | `npm run live-docs:scanner` |
| Preview leave-out rules | `npm run live-docs:leave-out -- --propose` |
| Regenerate after edits | `npm run live-docs:generate` (or `--changed`) |
| Export one file's Markdown | `npm run -s live-docs:export-markdown -- --file <path>` |
| Trace dependencies | `npm run live-docs:inspect -- --from <path>` |
| Validate scan integrity | `npm run live-docs:lint` |
| Rebuild static Explorer | `npm run live-docs:visualize` |

---

## Troubleshooting

### Multi-file Explorer refuses to load when opened as `file://`

Browsers restrict `fetch()` from `file://` origins. Serve `dist/explorer` with `npx http-server dist/explorer -a 127.0.0.1 -p 8766 -c-1`, or use the single-file scanner (`live-documentation-scanner.html`) / `visualize --from-stored-form scan.fpk --single-file map.html` for direct `file://` viewing.

### Missing or stale scan

Run `npm run live-docs:generate` to rebuild `<root>/scan.fpk` from current source files, then `npm run live-docs:lint` to verify scan integrity and relative links.

---

## Related Guides

- [Tracing Impact](tracing-impact.mdmd.md)
- [Visualizing Your Codebase](visualizing-codebase.mdmd.md)
- [CLI Reference](cli-reference.mdmd.md)
