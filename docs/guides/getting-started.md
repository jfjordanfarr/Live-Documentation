# Getting Started with Live Documentation

Start with a folder you know. Find a file, see who uses it, then follow one connection back to the source. You can do this in one HTML file or from a terminal.

## Open a scanner in the browser

1. Open the [scanner](https://jfjordanfarr.github.io/Live-Documentation/live-documentation-scanner.html) in Chrome or Edge. To work offline, open the [demo map](https://jfjordanfarr.github.io/Live-Documentation/), choose **Blank copy** from **More**, and open the saved HTML directly from disk.
2. Pick or drop your folder. Review the list of what the scanner will read and leave out. Check the rules covering private files and generated code. The page can remember a previous list. Check **Names match without case** too, especially when loading a list from another machine.
3. Scan. The page reads the files locally. In **Knowledge Center**, check for unsupported and partly read files before drawing conclusions from missing connections.
4. Find a file on the map. In 2D, point at its card to see its neighbours. Zoom in to read the names and pin a file. Choose **Path to** to trace a connection.
5. Choose **More → Save Copy** to keep the result after you close the page. Both **Lightweight Share** and **Portable Workbench** carry the entire scan, including files outside the current view. Only the workbench can scan a new folder.

Read [Sharing and exporting](visualizing-codebase.md#sharing-and-exporting) before sending anyone a copy.

## CLI installation

The command line needs Node.js 26 or newer. Git is optional for an ordinary scan. Use Git for cloning, `--changed` and history. This project has yet to publish a package to the npm registry.

- **With a copy of the CLI**, keep `live-documentation.cjs` and its sibling `assets/` folder together. Replace `live-documentation` in the examples with `node /path/to/cli/live-documentation.cjs`.
- **With a trusted package archive**, run `npm install --offline --ignore-scripts --no-audit --prefix ./tools ./live-documentation-0.0.0.tgz` in a separate, empty working directory containing the archive. Use the actual archive name. The command is in `tools/node_modules/.bin/`. Add that directory to your PATH or use its full path. On Windows use the `.cmd` launcher.
- **From source**, build the CLI once. In Windows PowerShell 5.1 use `npm.cmd` for npm commands.

```bash
git clone https://github.com/jfjordanfarr/Live-Documentation.git
cd Live-Documentation
npm ci --ignore-scripts
npm run build
node dist/cli/live-documentation.cjs --help
```

The build creates the portable `dist/cli/` folder. The [CLI reference](cli-reference.md#command-summary) also lists the checkout’s npm shortcuts.

## Your first CLI session

Run these commands **inside the folder you want to map**. The examples write a scan in the folder and a map one level above it. Pick an unused filename for your map.

```bash
live-documentation scan --workspace . --dry-run
live-documentation scan --workspace .
live-documentation scan lint --workspace .
live-documentation inspect --workspace . --reachable
live-documentation pack --from-stored-form .live-documentation/scan.fpk --single-file ../map.html --read-only
```

The first command previews the scan without saving it. The second writes `.live-documentation/scan.fpk` by default. If you configured a different `root`, use that path for the last command. Keep generated files out of version control. Lint checks the scan’s integrity. An isolated file can be legitimate.

Open `map.html` directly in your browser. This copy uses just the scan. It includes the facts the scanner recorded, such as names and descriptions. To gather the full text of its documents from disk as well, a licence and the authors among them, include `--workspace .` when packing. To build a fresh scanner, run `live-documentation pack --blank --output ../scanner.html`.

Try a question about two files in your scan. Substitute their paths relative to the scanned folder.

```bash
live-documentation inspect --from src/app.ts --to src/price.ts
live-documentation link --pin src/app.ts --to src/price.ts --view-code
```

Paste the `ld:` code into **Share view → Open shared view** in the saved map. A code tells the map where to look. Your colleague will need a copy of the same map or a site that serves it.

## Mapping another folder

Use `--workspace` to select a folder by path. Without it the CLI looks for the nearest `.live-documentation.config.json` starting in the current folder and moving up, then falls back to the current folder. A path you type is relative to where you ran the command. You can also use `npm --prefix /path/to/Live-Documentation run live-documentation:generate` from your project with a prepared checkout.

### Choose what to leave out

For an ordinary scan, the CLI asks Git about ignored files when possible. Outside Git it reads plain-text `.gitignore` files throughout the folder tree. Configuration exclusions also apply.

**An explicit leave-out list replaces automatic ignore handling.** Start with the rules found in the folder. Add proposals for generated files if you want them. Pick an unused filename for your list. The result can differ from Git, especially for tracked files, global rules and `.git/info/exclude`. Review it before scanning.

```bash
live-documentation scan leave-out --workspace . --use-found --propose
live-documentation scan leave-out --workspace . --use-found --propose --write ../leave-out.txt
```

Open the saved text, edit it as needed and check a sensitive path from your project. A saved list has no case setting. Use `--ignore-case` to match a checked **Names match without case** box or `--case-sensitive` for an unchecked box. Repeat the same choice each time.

```bash
live-documentation scan leave-out --workspace . --leave-out ../leave-out.txt --ignore-case --explain src/private.ts
live-documentation scan --workspace . --leave-out ../leave-out.txt --ignore-case
live-documentation pack --workspace . --leave-out ../leave-out.txt --ignore-case --output ../site --history none
```

The scan does not store the list. Pass it again when packing from the workspace so the same rules apply to linked documents. After changing the rules, regenerate the scan and review what the copy contains. [Security and privacy](../../SECURITY.md#local-scans-and-sharing) covers history, documents and the other data that travels with a map.

### Open a multi-file site

Serve only the output directory over HTTP. Opening its `index.html` directly from disk prevents the page from reading its neighbouring data. With Python 3 installed, run this from the project folder after the previous example.

```bash
python3 -m http.server 8766 --bind 127.0.0.1 --directory ../site
```

Open [the local site](http://127.0.0.1:8766/). Stop the server with Ctrl+C. A built checkout also has `http-server` available via `npx --no-install http-server ../site -a 127.0.0.1 -p 8766 -c-1`.

## Configuration

Place `.live-documentation.config.json` at the root of the folder you document (or pass `--config <file>`).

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
| `glob` | `["**/*"]` | Which files are scanned (everything except lock files, which the scan counts, and ignored paths) |
| `archetypeOverrides` | `{}` | Map of workspace-relative paths or globs to explicit archetypes (`implementation`, `test`, `asset`, `unsupported`, `stub`, `component`, `interaction`, `data-model`, `workflow`, `integration`, `testing`) |
| `exclude` | `[]` | Paths or globs the scan skips (vendored trees, sample data). `*` stands for anything inside one name, `**/` for any number of folders, none among them |
| `bundleExclude` | `[]` | Limit extra linked documents gathered when packing. Files already scanned still contribute facts. |
| `citedBy` | `true` | Record documents whose links cite each file under `Cited By` |
| `sampleRoots` | `[]` | Folders of sample programs inside the workspace (keeps their real archetypes instead of `test` and excludes them from landing entry points) |
| `entryPoints` | `[]` | Paths or globs of external entry points no rule infers (`Entry: declared`) |
| `board` | none | Board file path relative to the workspace root for the World Map (`--board` overrides) |

## Daily commands

| Task | Command |
| --- | --- |
| Regenerate after edits | `live-documentation scan` |
| Check for drift | `live-documentation scan --check` |
| Export one file as Markdown | `live-documentation export --file src/app.ts` |
| Find direct neighbours | `live-documentation inspect --from src/app.ts` |
| Validate scan integrity | `live-documentation scan lint` |
| Rebuild the static site | `live-documentation pack` |

Repeat any `--workspace` and `--leave-out` choices where appropriate. Rebuild your HTML after refreshing the scan.

## Related guides

- [Tracing impact](tracing-impact.md)
- [Visualizing your codebase](visualizing-codebase.md)
- [CLI reference](cli-reference.md)
