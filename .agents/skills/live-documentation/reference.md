# Live Documentation: the grammar, the CLI, the Explorer's addresses

Read with [SKILL.md](SKILL.md). Everything here is derived from the engine's grammar ([document.ts](../../../packages/engine/src/live-docs/document.ts)), the stored-form format ([storedForm.ts](../../../packages/stored-form/src/storedForm.ts)), and the CLI's own help; when they disagree with this page, they win.

## An exported Live Doc, section by section

`npm run -s live-documentation:export-markdown -- --file <path>` renders canonical Live Doc Markdown on demand from `<root>/scan.fpk` (or an explicit `.fpk` scan file):

````markdown
# `path/to/file.ts`

## Metadata
- Layer: 4
- Archetype: implementation          (or test, sample, asset, unsupported, ...)
- Code Path: `path/to/file.ts`
- Entry: command `build` of [`package.json`](../package.json.md)   (zero or more Entry lines)

## Description
Top-level comment or docstring extracted from the source file.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Name` {#symbol-name}
- Type: function                      (type, class, interface, route, table, procedure, address, heading, ...)
- Source: [source](../../path/to/file.ts#L19)
##### `Name` — Summary
The symbol's docstring, when it has one.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`graph.GraphFile`](./graph.ts.md#symbol-graphfile) (type-only)     resolved to a file and a symbol
- [`CENTRAL.ACCOUNT`](../Oracle/CENTRAL.ACCOUNT.sql.md#symbol-centralaccount) (contract)
- `net.tcp://payments-staging.example:8732/PaymentService` (configuration)   nothing in the workspace serves it
- `lodash`                                                                   an external package
<!-- LIVE-DOC:END Dependencies -->
````

- **Entry lines**, one per reason something outside the code starts the file: `program` (the language's entry point, naming the symbol when there is one), `command` (a manifest script or binary runs it, naming the script and linking the manifest), `module` (a manifest's main module), `opening` (a route, address, procedure, table or view the file serves, linking the symbol), `tooling` (a manifest or a compiler or runner configuration), `declared` (named in the configuration's `entryPoints`). A test is an entry by `Archetype: test` and carries no line.
- **Dependency qualifiers**: none for an import or a type usage within a folder; `(type-only)` when only types are used; `(contract)` when both sides carry the same route, procedure or table name; `(configuration)` when both sides carry the same address; `(declared)` when a person drew the edge on the board.
- **Re-Exported Symbol Anchors**: a third generated section, present only when the file re-exports symbols that live elsewhere, so that a link to the re-export lands on the origin.
- Exported docs are verified against `parseLiveDoc` and never committed or edited by hand.

## The stored form behind the tools

`<root>/scan.fpk` (gitignored, written on every run of `live-documentation:generate`) is the sole canonical scan substrate. Every consumer — `live-documentation:inspect`, `live-documentation:export-markdown`, `live-documentation:lint`, `live-documentation:link`, `live-documentation:board`, and `live-documentation:visualize` — derives the graph afresh from `<root>/scan.fpk` (or an explicit `.fpk` file passed via `--from-stored-form`). Markdown files are exported on demand rather than checked into the repository.

## The CLI

`npm run live-documentation:export-markdown -- [<file.fpk>] (--file <path> | --output <dir>) [options]`, from the repository root:

| Option | Meaning |
| --- | --- |
| `--from-stored-form <file>` | Explicit `.fpk` scan file to read (may also be given positionally; defaults to `<root>/scan.fpk`) |
| `--file <path>` | Export one scanned file's Live Doc Markdown (prints to stdout unless `--output <file>` is given) |
| `-o, --output <path>` | Export all scanned files flat into directory `<path>` as `<path>/<codePath><ext>` (or one file when combined with `--file`) |
| `--extension <suffix>` | File suffix appended to each exported Markdown file (default: `.md`) |
| `--workspace <path>`, `--config <file>` | Locate `<root>/scan.fpk` when no `.fpk` file is passed |
| `--json` | Structured JSON output |

`npm run live-documentation:inspect -- [options]`, from the repository root:

| Option | Meaning |
| --- | --- |
| `--from <path>` | The start: a file, or a directory standing for every file under it (with `--to` or `--reachable`); `path#Symbol` for a symbol-level search |
| `--to <path>` | The target; the route is found either way and told from `--from` to `--to`, each step said as `uses` or `is used by`; omit for the direct neighbours of `--from`, counted, then what its documentation names and whose documentation names it (an author's word, never a use, which reach and paths do not follow) |
| `--reachable` | Every file a path reaches from `--from`, nearest first, with its hops; without `--from`, the entry points, what they reach, what nothing reaches, what only a test reaches |
| `--groups` | Disconnected groups of files, largest first, and lone files |
| `--communities` | Emergent Leiden communities of the main connected component (matching 3D Flow at Scan root) |
| `--at <commit>`, `--words`, `--between <a> <b>` | Query historical snapshots and diffs computed by `live-documentation:history` |
| `--direction outbound\|inbound\|both` | Outbound (default) follows what a file depends on; inbound what depends on it; both, each way |
| `--max-depth <n>` | Default 25 |
| `--json` | Data instead of text |
| `--verbose` | Full symbol lists |
| `--from-stored-form <file>` | Read an explicit `.fpk` scan file instead of `<root>/scan.fpk` (cannot be combined with `--at`, `--between`, or `--root`) |
| `--config <file>`, `--workspace <path>`, `--root <path>` | Locate `<root>/scan.fpk`, when not using the current workspace's configuration |

The JSON of `--reachable` without `--from`: `{ kind: "reachable", maxDepth, from: "entries", starts: [{ codePath, entries, test }], reached: [{ codePath, hops }], unreachable: [codePath], unread: [codePath], testsOnly: [codePath] }`, where `unread` holds the files nothing reaches whose kind no reader handles yet (a workflow, a shell script), which are not dead code. Other commands: run with `--json` once and read the shape.

`npm run live-documentation:link -- [options]` prints the Explorer's address for a Local Map view, on one line:

| Option | Meaning |
| --- | --- |
| `--pin <path>[#Symbol]` | Pin a file whole, or one symbol it exposes; repeat for more, the last given the newest |
| `--open <directory>` | Open a directory (`.` for the scan root), counted among the pins as the page counts it |
| `--subject <path>` | The map's subject; default the newest pinned file |
| `--to <path>[#Symbol]` | The end of a path from the newest pin: a file, a symbol or a directory |
| `--3d`, `--layout structure\|flow`, `--pop <directory>` | The 3D map (`--3d`), arrangement (`structure` by folder or `flow` by connections, in both 2D and 3D), and popped 3D bubbles (`--pop` in Flow); in 2D `--layout structure` cannot be combined with `--to` |
| `--code`, `--tests`, `--assets`, `--docs`, `--unsupported` `shown\|hidden` | The Display switches (all default: `shown`), each written into the link and active in both 2D and 3D |
| `--base <address>` | What the query follows, as `http://localhost:8766`; without it, `/?s=…` |
| `--from-stored-form <file>`, `--workspace <path>`, `--config <file>`, `--root <path>` | Locate the `.fpk` scan (`--from-stored-form` cannot be combined with `--root`) |
| `--json` | `{ kind: "link", address, state }`, the state as the page reads it back: `perspective`, `layout`, `subject`, `pins` (oldest first), `destination`, `display` |

The link names every Display switch and every layout setting as a fresh page has them, as an address the page writes does, so the person sees what you saw whatever they saved; opening it changes nothing they saved. A name the scan does not hold, a symbol its file does not expose, and options that contradict each other are refused in one line on standard error, with exit 1.

Other commands: `npm run live-documentation:generate` (scan the workspace into `<root>/scan.fpk`; `--check` verifies freshness, `--dry-run` previews, `--changed` limits scope), `npm run live-documentation:lint` (verify `<root>/scan.fpk` integrity and warn on disconnected files), `npm run live-documentation:visualize` (build the static Explorer into `dist/explorer/`), `npm run live-documentation:board -- <board.md>` (read a board of systems and join it to the scans).

## The Explorer's addresses

Served from `dist/explorer/` (for example `npx http-server dist/explorer -a 127.0.0.1 -p 8766 -c-1`):

| Address | Opens |
| --- | --- |
| `/?view=sources` | Knowledge Center: the bundle's shape, most used and most using, the entry points with "Reachable from", what nothing reaches, what only tests reach, the unreferenced symbols, and the downloads |
| `/?view=local&node=<path>` | The Local Map with that file as its subject, its neighbourhood laid out, and no pin: the pin tray reads "0 pins" |
| `/?view=local&dir=<path>` | The Local Map with that directory opened, which the pin tray counts as one pin |
| `/?view=local&mode=3d&node=<path>` | The same in the three-dimensional perspective |
| `/?view=world` | The World Map, when the bundle carries a board |
| `/?s=…` | A share link, as the Explorer writes it and `live-documentation:link` prints it: every pin and opened directory, the subject, the perspective, the Structure/Flow layout, the destination and the Display switches |

To hand a person a view with its subject pinned, print the address with `npm run -s live-documentation:link -- --pin <path> --base http://localhost:8766`, not the `node=` form.

The search field at the top of every view finds directories, files and symbols and pins what it finds; once anything is pinned, the destination field beside it offers only what a path from the newest pin reaches.
