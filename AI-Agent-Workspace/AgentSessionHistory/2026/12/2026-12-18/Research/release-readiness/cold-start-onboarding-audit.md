# Cold-start onboarding and packaging audit (2026-12-18)

- **Date:** 2026-12-18
- **Model:** Claude Opus 5.5 (`xhigh`, read-only external CLI, zero-Memory)
- **Role contract:** [blind-verifier.md](../../../../../../Roles/blind-verifier.md) (cold-start packaging and onboarding)
- **Base commit:** `dfc3e5ba8` (`986bbf595` landed after this run started; see the status ledger in [README.md](README.md))
- **Isolation scope:** `/tmp/ld-stranger-20261218/` (read-only 15-file staged bundle, no repository access; scratch `/tmp/ld-stranger-work` and `/tmp/packlist.tsv` deleted by auditor)
- **Record:** [2026-12-18.1.record.md](../../2026-12-18.1.record.md)
- **Archived from:** `/tmp/ld-audit-out/opus-report.md` (`16,940 B`, `176 L`; verbatim body preserved below `---`)

> **Archival note on H6 (Teams HTML preview):** The report assumes Microsoft Teams and SharePoint previews will not execute HTML and that recipients must download and open the file in Chrome or Edge. That assumption is contradicted by verified `[OWNER]` real-world usage on [2026-12-16 Turn 19](../../../2026-12-16/2026-12-16.1.record.md#turn-19-2026-12-16t150915z) (*"they can preview the world map in Teams natively -- the raw HTML file works _perfect_ and gives us a strong precedent for the possibility of succeeding as a team with this even in the absence of a common static site"*). Preserve that verified Teams native-preview fact while addressing the rest of H6 (an end-to-end CI/CD single-file snippet and documenting that `--single-file` requires `--from-stored-form`).

---

# Live Documentation cold-start audit: NOT READY (blocker list below)

**First 5 minutes as a stranger.** The README explains the idea well: a folder of code becomes a map you can share, and nothing leaves your machine. Then it tells me the tool isn't on npm and to clone the repo and run `npm run live-documentation:*` scripts. The README never mentions the `dist/cli/live-documentation.cjs` I was given; only `cli-reference.md` calls it a "standalone 5-verb CLI… requiring Node only". I ran `--help` and got a 20-line Node stack trace with exit 1. Every subcommand fails the same way, so I couldn't test scanning, the `secret.ts` exclusion, inspect, export, link, pack or board. The docs give three different answers on whether `.gitignore` protects `secret.ts` outside a git repo. The World Map board format isn't described in any shipped doc. There is no CI or Teams sharing recipe. The only thing in the bundle that works as advertised is the scanner HTML file.

## BLOCKER

**B1. The "standalone" CLI can't run, not even `--help`.**
- **Command:** `node dist/cli/live-documentation.cjs --help` (also `--version`, `-v`, no arguments, `scan|scan history|scan leave-out|scan board|scan lint|inspect|link|pack|pack scanner|export --help`, and `scan` in both `app/` and `app-git/`). All 14 exit **1** with:
  ```
  Error: Cannot find module '@live-documentation/engine/config/liveDocumentationConfig'
  Require stack:
  - /tmp/ld-stranger-20261218/dist/cli/live-documentation.cjs
      at Module._resolveFilename (node:internal/modules/cjs/loader:1603:15) ... code: 'MODULE_NOT_FOUND'
  ```
- **Cause:** the 318 KB bundle loads about 45 modules from outside itself, from `@live-documentation/engine`, `generator`, `explorer`, `stored-form` and `lz-string`, at the top of the file (line 42 onward).
- **Doc conflict:** `cli-reference.md:5` says "requiring Node only and zero `tsx` at runtime". The crash also breaks the rule in `cli-reference.md:9` that errors are one line on stderr.
- **Why it hurts:** the only artifact a stranger is given is dead on arrival.
- **Fix:** bundle the workspace packages into the `.cjs` (drop them from esbuild's `external` list) and embed the assets it needs. Add a CI smoke test that copies the single file into an empty temp folder and runs `--help`, `scan`, `pack --single-file` and `export`.

**B2. There is no installable package.**
- `package.json:3-4`: `"version": "0.0.0"` and `"private": true`.
- There is no `"files"` field and no `"dependencies"` at all, yet the `bin` (line 31) needs five packages that are never declared. `lz-string` is only in `devDependencies` (line 100).
- The root `npm pack` fails (`npm-pack-dry-run.txt:2-4`):
  ```
  npm warn gitignore-fallback No .npmignore file found, using .gitignore for file exclusion...
  npm error code ERR_OUT_OF_RANGE
  npm error data is too long
  ```
- **Why it hurts:** no npm, no tarball, no `npm i -g ./x.tgz`. The only route left is cloning the dev monorepo, `npm install` (which runs the dev-tool install scripts, one downloading from GitHub) and `npm run build`. That doesn't work offline or on locked-down CI agents.
- **Fix:** add `"files": ["dist/cli", "dist/scanner", "LICENSE", "README.md"]` and a real version. Either bundle the dependencies (B1) or declare them in `dependencies`. Make `npm pack` part of CI.

## HIGH

**H1. The docs contradict each other on what's ignored outside git, and I couldn't check which is true.**
- `README.md:50`: "In a git repository, files that git ignores are left out. Elsewhere, name build output to leave out in the configuration… only the folder's own `.gitignore` is then read."
- `cli-reference.md:75`: "Outside a Git repository: only the folder's root `.gitignore` and `exclude` apply, while nested folders containing `.git` are still asked directly."
- The CLI's own message (bundle line 158): "Not in a git repository, so plain-text .gitignore files across the folder hierarchy… Nested repositories are judged by those same plain-text .gitignore files **without invoking git inside them**."
- `getting-started.md:93` says to write a leave-out list "Without Git".
- **Why it hurts:** this decides whether `secret.ts` / `SECRET_TOKEN` ends up in `scan.fpk` and in a shared HTML file. The docs also disagree on whether git is run inside nested repos, which is exactly the attack surface `SECURITY.md:15-28` worries about.
- **What I could check:** in `app-git`, `git check-ignore -v src/secret.ts` → `.gitignore:1:secret.ts src/secret.ts`, so the sample fixture is valid. No scan ran in either copy, so nothing leaked, but nothing was proven safe either.
- **Fix:** write one sentence that is true, put it in all three places, and add a test using this exact non-git fixture.

**H2. Default output paths are worked out from where the CLI file sits, not from the current folder.**
- `pack` defaults to `path.resolve(__dirname, "..", "..", "dist", "explorer")` (bundle line 6641).
- `pack --blank` and `pack scanner` default to `…/dist/scanner/live-documentation-scanner.html` (line 429).
- Results:
  - In this bundle, `pack --blank` with no `-o` overwrites the shipped scanner HTML.
  - A copy at `/tmp/ld-stranger-work/bin/ld.cjs` would write to `/tmp/dist/…`, outside the work folder.
  - A global npm install would write into `node_modules`, often failing with `EACCES`.
- The help text admits it: "`-o, --output <dir>  Where to write the site (default: dist/explorer in this checkout).`" The `--version` fallback also reads `__dirname/../../packages/<name>/package.json`.
- **Fix:** default to paths under `process.cwd()`, or require `-o`.

**H3. A renamed CLI does nothing and exits 0.**
- The entry check (line 7033) is `isDirectEntry("bin.ts") || isDirectEntry("live-documentation.cjs")`.
- With stubbed dependencies:
  - `ld.cjs --help` → exit **0**, **0 bytes** of output.
  - `live-documentation-1.0.cjs --help` → exit 0, 0 bytes.
  - `inspect.cjs --help` → runs the *inspect* subcommand instead.
- **Why it hurts:** a CI wrapper that renames or versions the file "passes" without doing anything.
- **Fix:** make the bundle's entry run unconditionally.

**H4. Two different CLIs are documented, and the README covers only the one I don't have.**
- `README.md`, `getting-started.md`, `tracing-impact.md` and `visualizing-codebase.md` only use clone scripts: `generate`, `visualize`, `export-markdown`, `lint`, `history`.
- Only `cli-reference.md:17-28` maps them to the shipped verbs `scan`, `pack`, `export`, `scan lint`, `scan history`.
- Nothing tells a stranger to run `node dist/cli/live-documentation.cjs`, and `README.md:51` "Every command prints its options with `--help`" is false for the shipped file.
- **Fix:** add a README section titled "Standalone CLI", lead every guide with the verb form, and keep the `npm run` aliases as a footnote.

**H5. The World Map board format isn't documented anywhere I was given.**
- `visualizing-codebase.md:27` and `cli-reference.md:298` link to `../architecture/boards.md`, which is missing.
- The only hint about syntax is `SECURITY.md:46`: "each folder a board names with `From`".
- **Why it hurts:** README:69 sells the World Map as a headline feature, but a minimal 2-system `board.md` can't be written from the shipped docs. That test wasn't possible.
- **Fix:** put a 15-line, 2-system board example into `visualizing-codebase.md`.

**H6. There is no CI/CD or Teams quick-start for sharing a single HTML file.**
- The pieces are scattered: `cli-reference.md:328-329` (`--from-stored-form … --single-file … --read-only`), and the `link --help` mention of "SharePoint".
- Missing:
  - an end-to-end pipeline (Node 26 → `scan` → `pack --single-file --read-only` → upload the artifact);
  - any warning that Teams/SharePoint previews won't run the HTML, so recipients must download it and open it in Chrome or Edge;
  - any mention that `--single-file` *requires* `--from-stored-form`.
- **Fix:** a guide called "Share a map from CI" with a GitHub Actions/Azure DevOps snippet.

**H7. The workspace package tarballs couldn't support `pack` and are bloated.** The details are in the table below.
- The explorer tarball contains only `dist/shared/*` and `dist/client/{palette,root-name}.*`: no client source, template, CSS or worker. `SECURITY.md:98` says esbuild "Bundles the Explorer client into the static site", so `pack` couldn't work from these packages. This is an inference; I couldn't run it.
- The engine tarball ships 484 compiled `*.test.*` files.
- None of the four tarballs has a README or LICENSE.

## MEDIUM

**M1. CLI help texts still describe the dev checkout.**
- Usage lines:
  - `scan history` → `Usage: npm run live-documentation:history -- [options]`
  - `scan leave-out` → `Usage: tsx scripts/live-documentation/leave-out.ts [options]`, with three `tsx scripts/…` examples (no `tsx`, no `scripts/` in the bundle)
  - `scan board`, `scan lint`, `pack` and `export` → `npm run live-documentation:*`
  - `pack scanner` and `pack --blank` → `Usage: build-scanner [options]`
- Examples use the author's repository paths (`packages/engine/src/live-docs/graph.ts`) and commit IDs (`--at 690f5d27`, `--between cad63bdd d23a6f90`).
- **Fix:** generate Usage from the active invocation and use generic paths like `src/app.ts`.

**M2. Stale wording from when the tool generated and committed Markdown docs.**
- `scan --help`: "`--glob <pattern>  Which files receive docs`".
- `scan history --help`: "`--check-head  Hold the last commit's rows and links to the Live Docs committed there`" and "`<docs root>/history/history.fpk`". `cli-reference.md:269` says it checks against `<root>/scan.fpk` instead.
- The git warning (line 168) has a garbled clause: "…what .git/info/exclude or global excludes hide gets docs".
- `SECURITY.md:7`: "They read source files, **write markdown**".

**M3. Developer-only paths leak into public docs.**
- `README.md:7`: the hero image is at `AI-Agent-Workspace/Gallery/readme/card-at-reading-size.png`, so it's broken anywhere but a clone.
- `README.md:170` and `:192` link into `AI-Agent-Workspace/AgentSessionHistory/…`.
- 25 relative links point at files that aren't shipped: README 10, SECURITY 6, cli-reference 4, tracing-impact 2, visualizing 3. They go to `tests/…`, `packages/*/src/…`, `docs/architecture/*`, `docs/internal-tooling.md`, `docs/vision.md` and `docs/parity.md`.
- All 30 links between the shipped guides resolve, including their anchors.

**M4. Internal identifiers and jargon are left unexplained in user guides.**
- `cli-reference.md:73` `leftOutRecord`; `:92` `parseLiveDoc` and "Section 9 cross-platform path-safety guarantees"; `:155` `readScan`; `:242` `Asking = "link"`; `:358` `packLink`; `:393` `readLinkText`; `:11` "SlopCop audits".
- `visualizing-codebase.md:25` `data-world-sky`; `:39` `HUB_LIMIT = 48`; `:46` `DRAWN_FILES = 4096`, "Veiled Leaf", "Inner Chamber".
- "Format 4", "lens" and "estate" are never defined.

**M5. The docs disagree with each other.**
- Install scripts: `README.md:160` says `tree-sitter-cli` is "used only to rebuild the PowerShell grammar". `SECURITY.md:109` says "the PowerShell and C# grammars", and the engine tarball does ship `grammars/c-sharp`, so the README is stale. README also says "Three" packages run install scripts, while SECURITY adds `fsevents` as a fourth.
- Node version:
  - `package.json:28` requires `>=26`.
  - `getting-started.md:24` says "see `.nvmrc`", which isn't shipped.
  - `SECURITY.md:76` uses `FROM node:22-slim`, which is already known.

**M6. You can't tell which build you have.** Every package is `0.0.0`, and `--version` prints the engine's version, which is `0.0.0`. The scanner HTML has no product version or build stamp; the only version string in it is jszip's `3.10.1`. That makes bug reports and pinning in CI impossible.

## LOW

- **L1.** `dist/cli/live-documentation.cjs` ends with `//# sourceMappingURL=live-documentation.cjs.map`, but no `.map` file is shipped.
- **L2.** Help and reference disagree on options:
  - `pack --help` documents a repeatable `--from-stored-form` for "estate HTML"; `cli-reference.md:336` doesn't.
  - `link --help` accepts `--pin internals:path`; the reference doesn't mention it.
  - The reference lists `--use-found`; the help doesn't.
  - `--stack` (`cli-reference.md:9`) appears in no `--help`.
- **L3.** `README.md:117` lists nine tree-sitter languages including C. The scanner embeds 8 grammars (powershell, c-sharp, cpp, go, java, python, ruby, rust), with no separate `c` grammar.
- **L4.** `pack --help` and every guide suggest `npx http-server`, which fetches from the network without the clone's devDependencies. That clashes with README:5, "runs offline".
- **L5.** `getting-started.md:24` lists Git as a prerequisite, although scanning outside git is supported.
- **L6.** This was already known, so I only checked it: `README.md` has 26 `?s=` links on 24 lines. `cli-reference.md:242` says `inspect --view` refuses Format 3 links outright with exit 1, so the README's own links are the kind the CLI rejects.

## `npm pack --dry-run` findings

| Package | Result | Packed / unpacked | Files | Leaked or missing |
|---|---|---|---|---|
| root `live-documentation` | ❌ `ERR_OUT_OF_RANGE data is too long` | — | — | No `files`, falls back to `.gitignore`, `private:true`, `0.0.0`, no `dependencies`. Contents unknown (could include `AI-Agent-Workspace`, `tests/`, `scripts/`). |
| `@live-documentation/engine` | ok | 2.4 MB / **17.4 MB** | 1017 | 484 `*.test.*` files (largest `csharp.test.js` 203 kB), `tsbuildinfo` 119.5 kB, `grammars/*/test/corpus/*`, `build.sh`, `*.patch`, `upstream.env`. No README or LICENSE. |
| `@live-documentation/explorer` | ok | 110.5 kB / 458.4 kB | 70 | 24 test files, `tsbuildinfo`. **No client bundle, template, CSS or worker.** No README or LICENSE. |
| `@live-documentation/generator` | ok | 125.2 kB / 493.9 kB | 42 | `tsbuildinfo`. No README or LICENSE. |
| `@live-documentation/stored-form` | ok | 194.0 kB / 1.2 MB | 28 | 2× `tsbuildinfo`. No README or LICENSE. |

No `AI-Agent-Workspace` files appear in the four workspace tarballs. All are version `0.0.0`.

## Standalone CLI portability

| Scenario | Exit | Result |
|---|---|---|
| In place: `--help`, `-v`, and every subcommand's `--help` | 1 | `MODULE_NOT_FOUND @live-documentation/engine/...` |
| `scan` in `app/` (no git) and `app-git/` (git) | 1 | Same crash; no `.live-documentation/` created |
| Copied to `bin/ld.cjs`, run with `node` or via the shebang | 1 | Same crash |
| Copied as `ld.cjs`, dependencies stubbed | **0** | **No output at all** (H3) |
| Copied as `inspect.cjs`, dependencies stubbed | 0 | Runs `inspect` instead of the top-level CLI |
| Default output of `pack` / `pack --blank` | — | `<cli dir>/../../dist/{explorer,scanner}`, not the current folder (H2) |
| WASM/HTML/template files read relative to the `.cjs` | — | None in the `.cjs` itself; all delegated to the external explorer and engine packages, which aren't present |
| `secret.ts` / `SECRET_TOKEN` in stdout, stderr, `.fpk` or Markdown | — | Not present, because nothing was produced. Exclusion outside git is unverified (H1). |

To read the help texts I loaded the bundle with throwaway Proxy stubs for the five missing packages. That only reveals the static help strings; nothing functional was tested that way.

## Scanner HTML (`dist/scanner/live-documentation-scanner.html`)

I checked this with static text and node scripts only; it wasn't opened in a browser.

- **Size:** 6,865,559 bytes (6.55 MiB). There is exactly one CSP `<meta>`: `default-src 'none'; script-src 'sha256-U9qj…' 'wasm-unsafe-eval'; worker-src blob:; connect-src 'none'; base-uri 'none'; form-action 'none'`.
- **Scripts:** 13 `<script>` blocks. Only one runs (2.76 MB), and its SHA-256 matches the CSP hash. The other 12 are data blocks: two empty scan slots, the runtime plus 8 grammars, and a gzipped worker (1.27 MB unpacked).
- **No external loads:** no `<link>`, `<img>`, `<iframe>`, `<base>` or `<form>` tags.
- **External URLs:** 8 across 7 hosts, and none loads anything. They are w3.org SVG/XHTML namespaces, the GitHub repo link in the exported-ZIP README footer, jszip/pako license strings, a jcgt.org shader comment, and `live-docs.invalid` used as a URL-parsing base.
- **Network calls:** the main script's `fetch(` throws on `file:` before it's reached. The worker's `fetch`/XHR/`eval` come from Emscripten loader code. All of these are blocked by `connect-src 'none'` and the lack of `'unsafe-eval'`, so they fail safe.
- **No build-machine leaks:** neither artifact contains `/workspaces/`, `/home/…` or `AI-Agent-Workspace` paths.
- **Verdict:** self-contained, as claimed, based on static checks.

**Cleanup:** `/tmp/ld-stranger-work` is deleted. Early on I also wrote `/tmp/packlist.tsv` outside the allowed folders; I've removed it. `/tmp/ld-stranger-20261218` is unchanged: 15 files, none modified.
