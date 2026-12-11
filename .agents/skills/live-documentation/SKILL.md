---
name: live-documentation
description: Answer questions about how this repository's code is put together from the Live Documentation scan (<root>/scan.fpk) and the inspect, export-markdown, and link CLIs, then hand the person a link into the Explorer with the subject pinned. Use when asked "show me how X works in our project", "what does X touch", "what depends on X", "what uses X", "where does this start", "what is reachable from X", "is X dead code", or to explain the shape of a directory. Say what the scan cannot see rather than guess.
---

# Live Documentation

Live Documentation scans source files into one compact binary stored form (`<root>/scan.fpk`, derived and gitignored) recording what each file exposes and what it is wired to, with canonical Live Doc Markdown exported on demand. The Explorer and the CLI show those same facts and nothing more. Answer a question about structure from the scan and the CLI, cite what they report, and end with a link into the Explorer so that the person looks at the same picture you did. Where the scan cannot see, say so.

## 1. Read the subject's facts

- Read `.live-documentation.config.json` at the repository root for `root` (default `.live-documentation`). The scan lives at `<root>/scan.fpk`. Never assume the root; run `npm run live-documentation:generate` if `<root>/scan.fpk` is missing or stale after edits.
- Export one file's full Live Doc Markdown on demand: `npm run -s live-documentation:export-markdown -- --file <path>` (or pass `--from-stored-form <file.fpk>` to read an explicit scan file).
- Read the whole exported doc. `Metadata` gives the archetype and the `Entry` lines, one per reason something outside the code starts the file (`program`, `command`, `module`, `opening`, `tooling`, `declared`; a test is an entry by its archetype). `Description` holds the file's top-level comment or docstring extracted from source. `Public Symbols` is what the file offers, each with its kind, source line and summary. `Dependencies` is what it uses: a line that links a doc and a symbol was resolved to that file; a bare name is an external package or something the generator could not follow; a qualifier such as `(contract)`, `(configuration)` or `(declared)` says how an edge across a process boundary was observed.
- For a vague name, symbol, or directory: use `live-documentation:inspect` (which accepts files, directories, and `path#Symbol`), search source files directly, or use the Explorer's search field.

## 2. Ask the CLI

Run from the repository root. Every command reads `<root>/scan.fpk` by default (pass `--from-stored-form <file.fpk>` to query a standalone scan). Add `--json` for data; the JSON is the same walk the Explorer draws.

| Question | Command |
| --- | --- |
| Full Live Doc Markdown of one file (description, symbols, dependencies) | `npm run -s live-documentation:export-markdown -- --file <path>` |
| What X reaches, nearest first | `npm run live-documentation:inspect -- --from <path> --reachable` |
| What reaches X, who uses it | `npm run live-documentation:inspect -- --from <path> --reachable --direction inbound` |
| The path from A to B, by file or by symbol | `npm run live-documentation:inspect -- --from <path>#<Symbol> --to <path>#<Symbol>` |
| The entry points, what they reach, what nothing reaches, what only a test reaches | `npm run live-documentation:inspect -- --reachable` |
| The disconnected groups: the main structure, the islands and the lone files, each by its most connected file | `npm run live-documentation:inspect -- --groups` |
| What a change to X would touch | `--from <path> --reachable --direction inbound`, then read the reached files' descriptions with `export-markdown --file <path>` |

The guide to the command is [cli-reference](../../../docs/guides/cli-reference.md), and to the question of impact, [tracing-impact](../../../docs/guides/tracing-impact.md).

## 3. Answer, then hand over the picture

- Answer in plain words and cite the scan: the file, the section, the symbol, the dependency line. Keep what the scan observed apart from what you inferred by reading the code, and say which is which.
- Build the Explorer when `dist/explorer/index.html` is missing or older than `<root>/scan.fpk`: `npm run live-documentation:visualize`. Serve it: `npx http-server dist/explorer -a 127.0.0.1 -p 8766 -c-1`. Then give the address with the subject pinned, printed by the link command, which checks every name against the scan and refuses one it does not hold:
  - a file: `npm run -s live-documentation:link -- --pin <path> --base http://localhost:8766`
  - a symbol: `--pin <path>#<Symbol>`; a directory: `--open <path>`; repeat either for more, the last given being the newest pin, where a path starts
  - the 3D map: add `--3d`, and `--layout flow` or `--layout structure` (Structure, by folder, is the default); `--layout` also works in 2D; a path: `--to <path>`; `--help` lists the Display switches
  - the inventory, the entry points and what nothing reaches: `http://localhost:8766/?view=sources`
- Do not hand over `?view=local&node=<path>` as a pinned file: it opens the file as the map's subject with no pin, and the pin tray reads "0 pins". `?view=local&dir=<path>` opens the directory, which the tray counts as one pin.
- The person can take the picture further: the Explorer's share link carries their pins, and the Knowledge Center panel downloads the docs as markdown or a zip and this panel's facts as JSON.

## 4. Say what the scan cannot see

- A use inside the file itself. The scan carries no local uses, so "nothing references this symbol" means nothing in another file does.
- A reference that is not an import or a type reference: reflection, a path held in a string, a computed `import()`. A dynamic import with a literal path is recorded.
- The languages read by hand-written scanners (Ruby, SQL, ASP.NET markup, .NET configuration, HTML, CSS, JSON) have no compiler behind them. TypeScript, JavaScript, C#, Python, Java, Go, Rust, C and C++ are measured against their compilers, and PowerShell against its own parser. A PowerShell module named rather than pathed (`Import-Module Az.Accounts`) stays external, since a machine's module path finds it; a path built from a variable other than `$PSScriptRoot` stays text.
- A file with `archetype: unsupported` or empty generated sections means no adapter read it (or its parser failed on it). Say so; do not conclude the file is isolated.
- Exported Markdown is generated on demand and never committed or edited by hand. Fix a wrong fact in the generator; explain why a source file exists in its top-level comment or docstring.

[reference.md](reference.md) has the exported Markdown grammar in full, every flag of the CLI, and the Explorer's addresses.
