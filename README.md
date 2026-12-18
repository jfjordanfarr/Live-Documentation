# Live Documentation

**Live Documentation turns a folder of source files into a map you can look at.**

It reads every file as text and records what that file offers to the rest of the code and what it uses. Those facts are the product. The Explorer — a static site you can host or hand to a colleague — and the command line both read them and nothing else. It runs offline, calls no model, and makes no network request.

![One file of a sample program drawn as a card in the Local Map: its public symbols listed with their descriptions and its tests named beneath them, wires arriving at green pins on its left from the files it uses and leaving from blue pins on its right to the files that use it](AI-Agent-Workspace/Gallery/readme/card-at-reading-size.png)

A file of the TypeScript sample as the Local Map draws it: what it uses arrives on the left and what it offers leaves on the right, each in its own colour (green and blue in the default palette).

- **[Open the live demo](https://jfjordanfarr.github.io/Live-Documentation/)** — this repository mapped by itself.
- **[Scan your own folder in the browser](https://jfjordanfarr.github.io/Live-Documentation/live-documentation-scanner.html)** — pick a local folder in Chromium or Edge with nothing to install; everything runs locally in WebAssembly and nothing leaves your machine.

## Why it exists

Two things its author wanted, in their words:

> We want to be able to look at directories and understand their contents well, especially if those contents have interconnectivity of some kind.

> I just want to be able to show non-software people what I do and they can _see it_ the way I understand it. I don't want to keep drawing bespoke diagrams.

So the map is made from the code, not drawn by hand. It is regenerated when the code changes, and any view of it is a link you can send.

## Map your own repository

### In the browser (no install)

Open the **[in-browser scanner](https://jfjordanfarr.github.io/Live-Documentation/live-documentation-scanner.html)** — or download a standalone single-file copy from **[Knowledge Center](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKwC+8kBcECcd0QAHASwGMcBXfAUyhAroDsc78QMMg)** to run locally offline. Pick or drop a folder, review what is left out, scan, and save the finished map as a single HTML file you can open or hand to a colleague.

### From the command line

Live Documentation is not yet published to npm. Run it from a clone, with Node.js 26 or newer, and point it at your folder:

```bash
git clone https://github.com/jfjordanfarr/Live-Documentation.git
cd Live-Documentation
npm install
npm run build

npm run live-documentation:generate -- --workspace <folder>
npm run live-documentation:visualize -- --workspace <folder>
npx http-server dist/explorer -a 127.0.0.1 -p 8766 -c-1
```

Then open `http://127.0.0.1:8766/`.

- `npm run build` also compiles the standalone five-verb CLI into `dist/cli/` (`live-documentation.cjs` beside its pre-built `assets/` folder; `live-documentation scan | inspect | link | pack | export`). Copy the entire `dist/cli/` folder (both `live-documentation.cjs` and `assets/` together) anywhere with Node 26 to run it with no `tsx` and no `node_modules/`, for example `node dist/cli/live-documentation.cjs scan --workspace <folder>` and `pack --workspace <folder>`. See the [CLI reference](docs/guides/cli-reference.md) for both the compiled CLI and the `npm run` aliases.
- `generate` writes one compact binary stored-form scan into `<folder>/.live-documentation/scan.fpk` (derived and gitignored; pass `--stored-form <file.fpk>` to write elsewhere). Add `--dry-run` to preview what it would scan without writing, or run `live-documentation:export-markdown` whenever you want canonical Markdown files on demand.
- `visualize` reads that scan and builds the Explorer into `dist/explorer/` in the current directory (including `live-documentation-scanner.html` beside `index.html`). Copy that folder to any static host to share it, or pass `--from-stored-form <file.fpk> --single-file <map.html>` to write one self-contained HTML file.
- A multi-file Explorer build has to be served, as the last line does. A browser will not let a page opened as a local file read sibling JSON files, and the page says so if you try.
- In a git repository, files that git ignores are left out; files inside nested repositories or reached through symbolic links are never passed to `git`, and are judged by the outer ignore rules and plain-text `.gitignore` files across the folder hierarchy. Outside a git repository, plain-text `.gitignore` files across the folder hierarchy and `exclude` in the [configuration](#configuration) apply. If git cannot be asked, because it is not on the path or does not trust the folder's owner, `generate` says so and reads plain-text `.gitignore` files across the folder hierarchy instead (so a tracked file matching `.gitignore` may be left out, and `.git/info/exclude` or global excludes are not read).
- Every command prints its options with `--help`, for example `npm run live-documentation:generate -- --help`.
- In Windows PowerShell 5.1, write `npm.cmd` instead of `npm` (for example `npm.cmd run live-documentation:generate -- --workspace <folder>`): `npm.cmd` passes `--` and your options straight to npm and avoids PowerShell's `npm.ps1` wrapper.
- A path you give, `<folder>` among them, is taken from the folder you run the command in. With no `--workspace`, a command works on the nearest folder, from there up, that holds a `.live-documentation.config.json`, else on the folder itself: run from `scripts/` here, `npm run live-documentation:generate` still maps this whole checkout. Standing in your own folder, `npm --prefix <path to this checkout> run live-documentation:generate` maps it.

To try it without a repository of your own, leave out `--workspace`: the same three commands map this one.

## What you can ask it

Every link below opens this repository live on the hosted Explorer — fresher than static screenshots, and interactive so you can pan, zoom, switch between 2D and 3D, or pin neighbouring files:

- **What does this file offer, and who uses it?** The 2D Local Map draws a file as a card: what it uses arrives on its left edge in one colour, what it offers leaves on its right in another, with wires to its neighbours. Pin the files you care about and the picture keeps them.
  → [Open `palette.ts` in 2D Flow](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKokFcBGArApgMYAuUIADgoSggOb5ID0+AHuQDYD2ATvt40m6FGhdgEt8AO2KNK7fMWL4AdMSQh4AC3zsAJlADaFKjXpNWHHnwFCR4qTLkKlq9QF0AvvCTEE3UpCg5GIkmLxkhH666vB+3AiS9PqQIABmXADuIB4eQA)
- **What is in this directory, and how do files cluster?** Open a folder in 2D Structure to see its files side by side, switch to 3D Structure to orbit nested directory bubbles you can pop open, or switch to 3D Flow to see emergent communities grouped by connectivity.
  → [Open `packages/explorer/src/shared` in 2D Structure](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKoAWBTANgEygG0QAHBAYxQQHMskB6LADxJwHsAnLD+pD83hgRc89EAF0AvvCQAXYbPSkAluVkBXLlBDlheJCHjCOCAHa0CkEHI7q1mrCEmSgA) · [Open `packages/explorer/src/client` in 3D Structure](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKoAWBTANgEygG0QAHBAYxQQHMskB6LADxJwHsAnLD+pD8+uRwBLLADsALvRABdAL7wkEhBwnpSw8hICuXKCA5s2AWxDwVHBGNoFIIJR21bdWEHLlA) · [Open the scan root in 3D Flow](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKwC+8kBcECcd0QAHASwGMcBXfAUyhHwHtmBbEeA-BAOwHM6AE0YAzADbMA7iAwYgA)
- **How does this reach that?** Search for a file, then choose **Path to** another, and the map traces the shortest chain between them.
  → [Trace `generate.ts` to `graph.ts`](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKokFcBGArApgMYAuUIShATgJYAOxSA9ADbVj4C0AJgPaGYBbfADtiCYtR7DGAcxH5K4-ADoGIeAAt8zLlADa5KnQYs2nXvyGjxk6XOEKlqpCAC68YjzK0EhFAjkmERlqB0YkSkJTdm4+JhlFWg1nEABfeCQxSlJIUFpqEkxKfDJCBEouF3hyxWE5XUgQADNmHgB3NNSgA)
- **Which files matter most, and what went unread?** **Knowledge Center** lists the most used files, the files that use the most, where the program starts, what nothing reaches, what files went unsupported or partly read, and lets you export data or download a blank scanner.
  → [Open Knowledge Center](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKwC+8kBcECcd0QAHASwGMcBXfAUyhAroDsc78QMMg)
- **How do our systems talk to each other?** The **World Map** shows several systems as pieces on a board, with a door wherever one offers or uses an address, and wires between the doors. You describe the board in one markdown file; the doors and wires come from the code.
  → [Open the World Map](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKwC+8kBcECcd0QAHASwGMcBXfAUyhAHcB7fAGwBMQMMg)
- **How did it get this way?** Run `npm run live-documentation:history` before building, and the Local Map, in 2D or in 3D, can step through the repository's commits as changes to the picture.

Whatever you are looking at is in the address bar. Send the link, and a colleague with the same build sees the same thing.

At the command line, the same questions, here asked of this repository:

```bash
# What depends on this file?
npm run live-documentation:inspect -- --from packages/generator/src/generator.ts --direction inbound

# How does one file reach another?
npm run live-documentation:inspect -- --from scripts/live-documentation/generate.ts --to packages/engine/src/live-docs/core.ts

# Where does the program start, and what does nothing reach?
npm run live-documentation:inspect -- --reachable

# Print a shareable Explorer URL for a specific file or path
npm run live-documentation:link -- --pin packages/explorer/src/client/palette.ts --base https://jfjordanfarr.github.io/Live-Documentation
```

Add `--workspace <folder>` to ask them of your own, and `--json` for output a script can read.

## How the facts are kept

Every scan — from the CLI or the in-browser scanner — writes one **compact binary stored form** (`<root>/scan.fpk`, derived and gitignored; [specification](docs/architecture/stored-form.md)) with an integrity-checked frame layout and a lossless line-oriented text projection. File descriptions are read directly from each source file's top-level comment or docstring, Markdown documents (`.md`, `.markdown`) are scanned as first-class files, and every consumer derives the graph afresh from that single `.fpk` file with zero committed mirror churn.

Whenever you want readable, grep-able, or archivable text, `npm run live-documentation:export-markdown` (or Knowledge Center's download button) renders canonical **Live Documentation Markdown** on demand from `.fpk` — one file per source file, where headings are public symbols and links are dependencies. Shortened, one exported doc looks like this:

```markdown
# `packages/explorer/src/client/errors.ts`

## Description
What the Explorer says when it cannot start, or stops.

## Generated
### Public Symbols
#### `reportFatalExplorerError`
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/errors.ts#L59)

### Dependencies
- [`template.detail-panel`](../shared/template.html.md#symbol-detail-panel)
```

## Languages

Every language and framework below is mapped inside this repository's sample suite, so each row opens live in the hosted Explorer — pinned on the subject file in 2D Flow with what it uses on its left and what uses it on its right. Nine of the rows implement the same small program (`processor.*`) so the shapes can be compared directly. C#, Python, Java, Go, Rust, C, C++, Ruby, and PowerShell are parsed with eight tree-sitter WebAssembly grammars (C and C++ share the C++ grammar) and resolved by each language's own rules for namespaces, packages, modules, and includes.

| Language or framework | Notes | Live example in the Explorer |
| --- | --- | --- |
| **TypeScript** | Resolved by the TypeScript compiler. | [Open `processor.ts`](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKokFcBGArApgMYAuUIx+SxSA9AJYB2FA5gE4LF0D2DNADqy5sEAW1rEAnn0qFWdPsRqCk+YsQQ0krQv0GFKSLqwB01EPAAW+ADYATKAG1ylavSb5hnHrqHsxNSWkkWXlFZVV1TW0ffSRDEzMAXQBfeCoEVlJIUD46EkxWfDJCDNskc0RWdgZmfHtIEAAzay4AdxBk5KA) |
| **JavaScript** | Resolved by the TypeScript compiler (including classic scripts wired to ASP.NET markup and controller routes). | [Open `portal.js`](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKokFcBGArApgMYAuUIx+SxSA9AJYB2FA5gE4LF0D2DNADqy5sEAW1qEkACwSs+NSsQ74aABS6tFAGxoBlQqzp9q-dVoB0uJCHiT8mgCZQA2uQW1GLdpx79BwsTQS0rLyVEqqpgjaegZGtHyRmhZWALoAvvBhGuggfHQkmKz4ZIQy9lbwMuwMzPiOkCAAZppcAO4gaWlAA) |
| **C#** | Measured against Roslyn / the C# compiler; includes .NET Framework & Core projects, WCF/WebAPI routes, and code-behind. | [Open `Processor.cs`](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKokFcBGArApgMYAuUIx+SxSA9AJYB2FA5gE4LF0D2DNADqy5sEAW1qEkACwSs+NQUnzFiCGklaEaABUGFKSLq2279hgHQSQ8SfgA2AEygBtcpWr0m+YZx79BwsRoJaVl5LkVlVXVNHS49JAMjWPjEiyQQAF0AX3gqGVJIUD46EkxWfDJCGXt0+Bl2BmZ8R0gQADNbLgB3ECysoA) |
| **Python** | Measured against its compiler / import graph. | [Open `processor.py`](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKokFcBGArApgMYAuUIx+SxSA9AJYB2FA5gE4LF0D2DNADqy5sEAW1p8AnsQAWPGoKT5ixBDSStC-QYUpIurAHSSQ8afgA2AEygBtcpWr0m+YZzkCh7MfymzeCpRU1DS0uHSQ9Q2MAXQBfeCoEVlJIUD46EkxWfDJCJMskE0RWdgZmfGtIEAAzcy4AdxBY2KA) |
| **Java** | Measured against its compiler. | [Open `Processor.java`](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKokFcBGArApgMYAuUIx+SxSA9AJYB2FA5gE4LF0D2DNADqy5sEAW1q4EYBDUFJ8xYtKStCNQlxEyuchdIFdClJF1Y0ACoMNJjrAHQSpIeAAt8AGwAmUANrlK1eiZ8YU4efkFhMRoHaVl5RRplVXVNON1wgyMTc0ssuxiQAF0AX3gqBFZSSFA+OhJMVnwyQgqPJCdEVnYGZnwvSBAAMzcuAHcQYuKgA) |
| **Go** | Measured against its compiler. | [Open `processor.go`](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKokFcBGArApgMYAuUIx+SxSA9AJYB2FA5gE4LF0D2DNADqy5sEAW1rMuNQUnzFiCGklaF+gwpSRdWqruqSbWAOgkh4AC3wAbACZQA2uUrV6TfMM48dwsTQlSuMnIKSioCuhpaOnoGxlwgALoAvvBUCKykkKB8dCSYrPhkhGnWSKaIrOwMzPi2kCAAZpZcAO4giYlAA) |
| **Rust** | Measured against its compiler. | [Open `processor.rs`](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKokFcBGArApgMYAuUIx+SxSA9AJYB2FA5gE4LF0D2DNADqy5sEAW1qtMVGoKT5ixBDSStC-QYUpIurAHSskIeAAt8AGwAmUANrlK1ek3zDOPNUPZjpk4tK6z5isqqAlwaSFq6+iAAugC+8FQIrKSQoHx0JJis+GSESeYG8EnsDMz4lpAgAGamXADuILGxQA) |
| **C** | Measured against its compiler (`#include` and `compile_commands.json`). | [Open `processor.h`](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKokFcBGArApgMYAuUIx+SxSA9AJYB2FA5gE4LF0D2DNADqy5sEAW1qEagpPmLEENJKwkCuhSki6sAdAAsQ8HfgA2AEygBtcpWr0m+YZx79BwsTQlSZchUuer1mrogALoAvvBUCKykkKB8dCSYrPhkhFEmSPqIrOwMzPhmkCAAZkZcAO4goaFAA) |
| **C++** | Measured against its compiler. | [Open `processor.hpp`](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKokFcBGArApgMYAuUIx+SxSA9AJYB2FA5gE4LF0D2DNADqy5sEAW1qE+fGoKT5ixBDSStC-QYUpIurAHQALSSHh78AGwAmUANrlK1ek3zDOPNUPZiaEqTLkKlKm4aSFq6BnwgALoAvvBUCKykkKB8dCSYrPhkhAnmSEaIrOwMzPiWkCAAZqZcAO4g0dFAA) |
| **Ruby** | Symbols and `require` / `require_relative`. | [Open `processor.rb`](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKokFcBGArApgMYAuUIx+SxSA9AJYB2FA5gE4LF0D2DNADqy5sEAW1qscATxqCk+YsQQ0ANnWz9BhSki6sAdK2wh4AC3zKAJlADa5StXpN8wzjw1D2YmVJlc5CpVV1AS4tJB19QxAAXQBfeCoEVlJIUD46EkxWfDJCJIskY0RWdgZmfCtIEAAzZS4AdxBY2KA) |
| **PowerShell** | Modules, dot-sourcing, and `.psd1` manifests; no PowerShell installation needed. | [Open `Invoke-Rollout.ps1`](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKokFcBGArApgMYAuUIx+SxSA9AJYB2FA5gE4LF0D2DNADqy5sEAW1p8uAd3yskAC3wAbRTUHKumYjQCSDMFxT4AtACUu6zQDo+SAIwh4CxQBMoAbXKVq9JvmGcefkFhMX4pGXklFTVFDS1dfUNTc1irG3sAXQBfeCoEVlJIUD46EkxWfDJCfOckB0RWdgZmfFdIEAAzWMkQLKygA) |
| **ASP.NET markup** | `.aspx`, `.ascx`, `.cshtml`, `.razor` wired to code-behind and scripts. | [Open `Default.aspx`](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKokFcBGArApgMYAuUIx+SxSA9AJYB2FA5gE4LF0D2DNADqy5sEAW1qEkACwSs+NSsQ74aABS6tFAG1UJmlGgBF8AMwSZNxAHTI+ADxDxJ+TQBMoAbXILajFu048-ILCYjQS0rLyVEqq6lo6erRGpuZWNvYAugC+8NEa6CB8dCSYrPhkhDIuSA6IrOwMem6QIMaaXADuIFlZQA) |
| **.NET configuration** | Endpoints, addresses, and connection strings in `web.config` and `app.config`. | [Open `App.config`](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKokFcBGArApgMYAuUIx+SxSA9AJYB2FA5gE4LF0D2DNADqy5sEAW1qEkACwSs+NSsQ74aACRw0Agnz4A6QjwBmdZiHiT8AGwAmUANrkFtRi3ace-QcLE0J02fKolVXUtXX0GIxMAXQBfeEDWUkhQPjoSTFZ8MkIZKyRTRFZ2BmZ8G0gQAwsuAHcQGJigA) |
| **SQL** | Procedures, tables, and views in `.sql` files. | [Open `dbo.usp_PostPayment.sql`](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKokFcBGArApgMYAuUIx+SxSA9AJYB2FA5gE4LF0D2DNADqy5sEAW1qEkACwSs+NSsQ74aAEQ4JsyZQGUAjgBtt+VmGM0AJti4A6TEj4B9AApcqThAE8R+JtaQGQeEl8fXMoAG1yBVpGFnZOHn5BYTEaCWlZeSolVXVNJB0DIxMzSxs7Rxc3T29ff30QAF0AX3hs1lJIUD46EkxWfDJCGXMkQMRWdgZmfDDIEAAzfS4AdxBm5qA) |
| **Solutions & manifests** | `.sln`/`.slnx`, `.csproj`/`.vbproj`/`.fsproj`, `packages.config`, `package.json`, `Cargo.toml`, `pyproject.toml`, `go.mod`, `pom.xml`, `.psd1`. | [Open `Estate.sln`](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKokFcBGArApgMYAuUIx+SxSA9AJYB2FA5gE4LF0D2DNADqy5sEAW1qEkACwSs+NSsQ74aAUSpKAdEgA2DEPEn5tAEygBtcgtqMW7Tj36DhYmhOmz56iqq-4tukABdAF94dVZSSFA+OhJMVnwyQhljJH1EVnYGZnxTSBAAM20uAHcQYOCgA) |
| **HTML** | Referenced scripts, stylesheets, assets, and DOM ids. | [Open `index.html`](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKokFcBGArApgMYAuUIx+SxSA9AJYB2FA5gE4LF0D2DNADqy5sEAW1rEAnn0qFWdPsRqcAJvj5cuAG3oNVADwB0AC2IjNIeEfyblUANrlK1HS3ace-QcLFKpMuQpKdKrqWjr6xqbmALoAvvBUCKykkKB8dCSYrPhkhEnKSBaIrOwMzPi2kCAAZppcAO4gsbFAA) |
| **CSS** | Referenced stylesheets and assets. | [Open `main.css`](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKokFcBGArApgMYAuUIx+SxSA9AJYB2FA5gE4LF0D2DNADqy5sEAW1rEAnn0qFWdPsRqcAJvj5cuAGxpUJmyjREJGAOkJIkIeAAt8m5VADa5StXpN8wzj36DhYpSkZOQUlOlV1LR1JfVojU3NLAF0AX3gqBFZSSFA+OhJMVnwyQkzlS3hM9gZmfAdIEAAzTS4AdxAUlKA) |
| **JSON** | Referenced files (such as `compile_commands.json` and manifests). | [Open `compile_commands.json`](https://jfjordanfarr.github.io/Live-Documentation/?s=N4IgbiBcAsA0IEMDOBrKokFcBGArApgMYAuUIx+SxSA9AJYB2FA5gE4LF0D2DNADqy5sEAW1qEagpPmLEENQlxF86AG3wB9RSJEIGAEyQA6XEh4h4AC3yr9UANrlK1ek3zDOPfoOFiFkrmlZeW0VdS0lXQNjU3MAXQBfeCoEVlJIUBUSTFZ8MkJUwwtEVnYGZnw7SBAAM1UuAHcQBISgA) |

Support is deeper in some languages than in others; every one of them lands in the same facts and the same Explorer. Markdown documents (`.md`, `.markdown`) are also parsed as first-class files: headings become public symbols, opening prose becomes the file description, and CommonMark links connect documents to code, assets, and other docs.

## Configuration

None is required. To change where the derived scan (`scan.fpk`) goes, what is left out, or which board the World Map draws, put a `.live-documentation.config.json` at the root of the folder being mapped:

```json
{
  "root": ".live-documentation",
  "exclude": ["**/obj/**", "**/bin/**"],
  "board": "board.md"
}
```

[Getting started](docs/guides/getting-started.md) lists every setting.

## Privacy

- The generator, the commands, and the Explorer build make no network request and send no telemetry.
- The Explorer page and in-browser scanner read only the site that serves them (or local files you explicitly pick), and their content security policy refuses anything else.
- Live Documentation's own packages and production dependencies run nothing at install time (zero production install scripts). When you install from a clone as above, three development-only dependencies run install scripts on every platform: `esbuild` checks in its `postinstall` that its binary for your platform is present (fetching it from the npm registry if not) and is used only at build time to produce the pre-built Explorer and CLI bundles; `tree-sitter-cli` downloads its binary from the tree-sitter project's releases on GitHub and is used only to rebuild the PowerShell and C# grammars this repository commits; and `unrs-resolver`, part of the linter, checks that its native binding is present. On macOS, the lockfile also marks the optional `fsevents` package as having an install script. `npm ci --ignore-scripts` skips all of them.

[SECURITY.md](SECURITY.md) says how to check each of these yourself.

## Why this one

A map of code is an old idea, and many tools draw one. Google CodeWiki, Windsurf Codemaps, and GitLab Knowledge Graph answer related questions from a hosted service or inside an editor. This one runs on your machine, under an MIT licence, and is held to five things.

- **Its reading is measured against the compiler's, and its misses are listed.** Twenty-seven sample programs in nine languages carry the answer of a tool built on each language's own compiler, analyser, or parser, and [a test](tests/integration/live-docs/oracle.test.ts) fails on any difference that is not [registered with its cause](tests/integration/programs/compiler-differences.json), and on a registered one that has stopped happening. On real code the agreement is not complete, and the numbers are kept: on DNN Platform's C#, the reader draws 20,971 uses between files where the compiler binds 24,837, with 20,392 in common ([the record](docs/architecture/polyglot-adapters.md#oracle-verification-and-census-measurements)).
- **Where it cannot know, it says so and draws nothing.** A file no reader handles is marked unsupported and drawn hollow, never as unused code. A type name that several projects declare is left unlinked and counted, 874 of them on mojoPortal, where a guess would have drawn a line. A connection between systems says whether it was read from a contract, read from configuration, or declared by a person. No model writes any of it.
- **It is made for someone who does not read code.** The picture is the interface: one colour is what a file offers, another is what uses it, and almost no words of ours stand on the screen. It is tested the way a stranger would meet it: in over two hundred runs a model shown only the screen, with a keyboard and a mouse and nothing of the code, was given a visitor's task, and [what it stumbled on](AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/blind-playtests/README.md) is written down.
- **It reads the code most tools pass over, and the connections between systems.** ASP.NET markup and its code-behind, WCF endpoints and connection strings in `web.config`, SQL scripts, PowerShell, .NET Framework projects and solutions; and from those, which system calls which, on one board. [A sample estate](tests/integration/programs/csharp/estate/README.md), one payment chain from a web portal to two databases, is mapped in every test run.
- **It is yours.** Your code is read as text and never built or run. Nothing is sent anywhere, the page refuses every site but its own, and [SECURITY.md](SECURITY.md) says how to check each of these yourself.

## Guides

- [Getting started](docs/guides/getting-started.md): installation, configuration, and a first session.
- [Tracing impact](docs/guides/tracing-impact.md): what a change will touch, and how one file reaches another.
- [Visualizing your codebase](docs/guides/visualizing-codebase.md): the Explorer's views, sharing, and hosting.
- [CLI reference](docs/guides/cli-reference.md): every command and option.

## Where it stands

The map of a single repository works today and is actively evolving. The World Map, which draws several systems on one board, is younger. What is still rough or in progress:

- **The readers differ in depth.** Ruby is not yet measured against an independent oracle. C and C++ do not yet connect a call to the file that implements it. SQL scripts inside `.sqlproj` database projects are scoped to their project, contradictory SQL dialects and C# ADO.NET providers are kept apart within a scan, explicit three-part names stay cross-scan contracts, and names declared by more than one script are left unlinked; loose `.sql` scripts outside a `.sqlproj` still share one scan namespace, and Oracle PL/SQL coverage is partial (`.pks`/`.pkb`/`.tps`/`.tpb` files remain unsupported).
- **Real-repository checks run on a standing list.** `npm run proof:real-repositories` maps twenty pinned public repositories (including DNN Platform, WebsitePanel, mojoPortal, Bitwarden, and dbatools) and records what went unread or unlinked ([the record](docs/internal-tooling.md#proven-on-real-repositories)). Windows CI verification runs in GitHub Actions with a few remaining Edge/Windows test issues tracked for cleanup.
- **The 3D view is actively being refined.** Large folders pack into nested directory skins and inner chambers—with dense leaf clusters drawn as veiled-leaf pods and emergent connectivity communities at the scan root—while node sizing, labels, lighting, and Flow topology continue to be tuned for clarity on large codebases.
- **The in-browser scanner works end-to-end on real repositories**, scanning in a background Web Worker and saving self-contained `.html` maps, though large-folder speed and Windows Edge edge cases are still being hardened.

[The vision](docs/vision.md) says where it is going.

This repository is built by one person working with AI coding agents, and the whole record of that work is kept in [AI-Agent-Workspace](AI-Agent-Workspace/README.md). It is not open to contributions yet.

## License

MIT.
