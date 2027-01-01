# Second-round editorial review and final READMEs

## 1. Fact-check: what Astra caught, what Astra got wrong, and what the repository shows

### What Astra caught that I (`by-neon.md`) missed or got wrong

- **The password path is a mirage.** I praised `scanner-entry.ts` → `json.parts.ts` in Section 3 and kept it in Section 5 without checking its hops. `node dist/cli/live-documentation.cjs inspect --from packages/explorer/src/client/scanner-entry.ts --to packages/engine/src/live-docs/adapters/json.parts.ts` returns 5 hops (6 files): `scanner-entry.ts` → `scanner-ui.ts` → `generatorCore.ts` → `adapters/index.ts` → `json.ts` → `json.parts.ts`. Hops 2 and 3 are `import type` declarations (`packages/explorer/src/client/scanner-ui.ts:43`, `ScanProgressEvent`; `packages/generator/src/generatorCore.ts:24`, `WorkspaceFileIndex`), not runtime calls passing JSON data—the scanner runs `runLiveDocs` in a Web Worker (`packages/explorer/src/client/scan-worker-entry.ts:15`). Meanwhile `jsonAdapter` inspects JSON string values to resolve file references (`packages/engine/src/live-docs/adapters/json.ts:673-685`), keeping only strings matching workspace files. That story taught the wrong lesson about static paths.
- **I left `path.webp` broken in Section 5.** Decoding `?s=` links in `README.md` vs. `git show 6bbee7cd0:README.md` with `lz-string` confirms today's `path.webp` link opens the 6-card `scanner-entry.ts` → `json.parts.ts` query while `6bbee7cd0` opens the 5-card `scripts/live-documentation/generate.ts` → `packages/engine/src/live-docs/graph.ts` query (`4 hop(s)`, ending on `codeRelativeLink`, matching `scripts/readme-films/readme-films.ts:107-116`). I caught the mismatch in Section 3 yet still placed `path.webp` above the 6-card password paragraph in Section 5; Astra fixed it.
- **Visual frame checks I skipped.** Frame inspection of `docs/films/*.webp` confirms Astra's catches: `plant.webp` zooms into `Gateway` (frames 72–104) where `PaymentsController.cs` is labeled beside the portal; `enter.webp` pauses at `dependencies.ts` (frame 158, `compareText.ts` on the left); `touches.webp` centers `sameName.ts` and holds on `compareText.ts` (frame 23), isolating the `compareText` wire.
- **Day 1 (`2025-10-16`) timezone error.** I wrongly faulted `README.now.md` for putting commit 2 on day 2. `git log --first-parent --format="%h %ai %s" --reverse` shows commit 1 (`f7a75fa71`) at `2025-10-16 18:04:37 -0400` (`22:04:37Z`, 31 git entries via `git ls-tree -r --name-only f7a75fa71 | wc -l`, 30 mapped after `.live-documentation.config.json` excludes `AI-Agent-Workspace/**`), while commit 2 (`6bccf94be`, 65 files) landed at `22:46:44 -0400` = `2025-10-17 02:46:44Z`. On UTC day `2025-10-16`, `grow.webp` genuinely starts with `+30` planning/tooling files and no program.
- **Outgrown music header.** My `Ask it why` table paraphrased `packages/explorer/src/client/scene/sound/tune.ts:3-9` ("nobody writes a scale or a tune"). Astra caught that `packages/explorer/src/client/scene/sound/piece.ts:24-33` sets a Dorian scale (`steps: [0, 2, 3, 5, 7, 9, 10]`), `by: "file"` (larger files lower), `loudBy: "change"` (larger changes louder), and `ENSEMBLES.Wood` (`ties: "Strings"`).
- **December 8–9 `.mdmd` deletion and export gap.** `git diff-tree --no-commit-id --name-status -r 986bff6c93a7ae23ae27417d35a4ed2e4406f971` confirms 1,978 `.mdmd/` files deleted. Reading `.live-documentation/history/history.fpk` (`openHistoryPack`) confirms the scanned map halves in one day: 3,952 files (2,003 under `.mdmd/`) on `2026-12-08` to 1,971 (30 under `.mdmd/`) on `2026-12-09`. `node dist/cli/live-documentation.cjs export --file packages/engine/src/live-docs/dependencies.ts` outputs `_Pending authored purpose_` / `_Pending notes_`, whereas `git show 2b258e2ac:.mdmd/layer-4/packages/engine/src/live-docs/dependencies.ts.mdmd.md` had 173 lines / 9,517 bytes of authored notes.
- **Other misses in my drafts:** I omitted **Share view** and view codes from `README.md`, omitted **Stories** (`ripgrep/board.md`, `nvda/board.md`, `requests/board.md`, `t3code/board.md`) from the examples README, failed to explain `board.md:15`'s hand-authored dark buildings, missed the February 18–19 deletion split (`146` paths: `73` `.mdmd`, `72` `packages`, `1` `scripts` via `git log --since="2026-02-17" --until="2026-02-20" --diff-filter=D`), missed `work/` forced checkouts (`live-documentation-examples/build.mjs:65`) and partial deploys (`live-documentation-examples/.github/workflows/pages.yml:124-155`), and truncated `2026-09-26.1.md:187` after `"bespoke diagrams."` without an ellipsis.

### What Astra missed or got wrong

- **`enter.webp` does not "end at `dependencies.ts`."** Frame inspection and `scripts/readme-films/readme-films.ts:90-96` (`hand.press(OUT, 600, 5200)`) show a round trip: it stops at `dependencies.ts` (frame 158), clicks the breadcrumb, and returns to the World Map (frame 229, labeled `live-documentation · 2,229 files`).
- **`ripgrep/inside.webp` is a weak hero with a false caption.** Astra captioned it *"the files of the search program and the connections between them."* The 25 KB still is ~75% dark grey wall with banding, showing one folder (`flags 22`), four filenames (`search.rs`, `haystack.rs`, `messages.rs`, `README.md`), and **zero** wires. `ripgrep/picture.webp` (48 KB) crisply shows all 13 crates with visible wires between them.
- **Wrong UI locations and labels.** Astra wrote *"choose **Share view** beside search"* and *"choose **More → Save Copy → Lightweight Share**."* In `packages/explorer/src/shared/template.html:72-87` and `packages/explorer/src/client/index.ts:2871,2939`, **Knowledge Center** sits between `#search-bar` and `#frame-actions-utils`; **Share view** is an icon-only button on the top right, and `#frame-more-btn` is an icon-only `...` button (`title="More actions"`). In the examples draft, Astra wrote *"Open **Stories**"* even though `index.ts:2192-2197` renders only a number (e.g., **`2`**) whenever a map has multiple stories.
- **Overstated browser restriction.** Astra limited scanning to Chrome or Edge; `packages/explorer/src/client/scanner-ui.ts:9-10,1877-1915` also supports drag-and-drop and `<input webkitdirectory>` fallback.
- **Verified repo numbers Astra omitted:**
  - `.live-documentation/scan.fpk` (`readScan`): **2,312** files (`tests/` 1,163 = 50.3%, `packages/` 897 [523 non-test; 472 non-test JS/TS], `scripts/` 182, `docs/` 36, root/dotfiles 34; sparse checkout scans ~1,095).
  - Top-level comments: `472/472` non-test JS/TS in `packages/` and `103/103` in `scripts/` have them; `269/374` tests in `packages/` (including Astra's `tune.test.ts:1-5`) and `39/53` in `scripts/` do not.
  - `live-documentation-examples/`: **17** built maps across **15** language tags (`examples.json`) plus Live Documentation's `page` link; `site/*.html` sizes run **4–33 MB** (`live-documentation-scanner.html` = **7 MB**, `site/index.html`); `du -sh work` totals **7.6 GB** (`work/t3code` **3.6 GB** with **2.8 GB** in `.git`, `work/nvda` **1.6 GB**, `work/prometheus` **930 MB**); button label is **`Take the empty one`** (`index.html:25`); `build.mjs:67` only auto-excludes `board.md` when `settings.json` is absent.
  - `git ls-tree -r -l HEAD AI-Agent-Workspace` tracks **1.94 GB** (**1.72 GB** media).
  - Both Astra drafts exceeded today's byte ceilings (`8,843` vs. `8,647` bytes and `114` vs. `89` lines on `README.md`; `4,315` vs. `4,297` bytes on the examples README), and its main draft dropped multi-system scanning and concrete accuracy numbers.

*(Checked `?scene=` routing: `packages/explorer/src/client/scene/address.ts:25-28`, `in-explorer.ts:144`, and `scene.ts:1035,1282-1290,1674,1776` confirm that `?scene=packages/engine/src/live-docs/dependencies.ts`, `?scene=packages/engine/src/tooling/compareText.ts`, and `?scene=live-documentation&day=2026-12-08` / `2026-12-09` are handled by the client router, provided Pages deployed with history under `.github/workflows/pages.yml:61-65,95-103`.)*

---

## 2. Editorial verdict: what serves the stranger best

### Project README

- **Opening — take Astra whole, adding one privacy line.** *"Live Documentation turns a folder of code into a map you can explore in a browser"* beats my bloated subtitle, textbook antithesis (*"A folder window shows names and icons..."*), and misquoted owner blockquote. Putting all three doors above `enter.webp` and explaining the white vs. hand-authored dark buildings underneath gives immediate bearings; adding my one-line local-safety guarantee reassures anyone clicking **Scan your own folder** at line 5.
- **Demonstration — take Astra whole.** Astra's `compareText` bridge links `enter.webp` and `touches.webp` to an intelligible problem (machine-dependent sorting) instead of my generic card copy; just fix *"ends at"* to *"stops at."* On paths, mine was broken (mismatched film, misleading password trace); Astra pairs `path.webp` with `generate.ts` → `graph.ts` and uses `scanner-entry.ts` → `json.parts.ts` to teach the boundary between static references and runtime data flow, making my `Ask it why` table redundant. Cut that table. On history, Astra's December 8–9 deletion explains the project's name and points to a visible halving of the map, while its sound paragraph reports `piece.ts`'s defaults and invites a listening test instead of overclaiming motifs.
- **Sharing — take Astra whole, fixing UI labels and restoring multi-system scanning.** Placing sharing *before* the CLI matches the owner's goal that link sharing be the main interaction (`2026-11-12.1.record.md:381`). Fix the UI signposts (top-right **Share view** icon; `...` **More actions**), soften Chrome/Edge to *recommended*, and restore one sentence on placing a second folder beside the first or writing `board.md` (without `plant.webp`, which shows `PaymentsController.cs`).
- **CLI and limits — Astra's CLI commands, my verification and limits.** Astra's CLI matches the film (`generate.ts` → `graph.ts`) and December 9 (`export --file`); add my note on what the sparse clone skips (~1.9 GB media) and scans (~1,100 files). On limits, Astra cut too deep: restore my language list, DNN Platform's 20,392/24,837 figure, Ruby/PL/SQL gap, and browser/WebGL caveats—in plain prose without bold bullets—with Astra's cleaner footer (dropping my awkward *"drafted by an AI agent"* meta-line).

### Examples README

- **Opening — take Astra's `ripgrep` / `haystack.rs` hook and Stories table whole, fixing image and scope.** My opening reused Live Documentation's film and crammed all 17 names into one congested sentence. Astra's `haystack.rs` puzzle and 3-row Stories table (NVDA, Requests, T3 Code) give a stranger an immediate reason to enter. Fix three slips: swap wire-free `ripgrep/inside.webp` for `ripgrep/picture.webp`, note that the Stories button shows a number (**2**) when multiple stories exist, and state up front that the gallery covers 17 programs across 15 languages/SQL dialects.
- **Exploring, building, and limits — Astra's structure, my operational numbers.** Link `examples.json` instead of duplicating JSON, while keeping the facts that prevent surprises: `4–33 MB` downloads, `Take the empty one` (~7 MB), `~7.6 GB` in `work/` (`3.6 GB` for `t3code`, `2.8 GB` in `.git`), forced checkouts, the `settings.json` + `board.md` exclusion rule, `parts`, `pictures.mjs`, and partial Pages deploys.

---

## 3. Final READMEs

### `Live-Documentation/README.md`

````markdown
# Live Documentation

Live Documentation turns a folder of code into a map you can explore in a browser.

**[Explore Live Documentation itself](https://jfjordanfarr.github.io/Live-Documentation/?scene)** · **[Scan your own folder](https://jfjordanfarr.github.io/Live-Documentation/live-documentation-scanner.html)** · **[Explore other programs](https://jfjordanfarr.github.io/live-documentation-examples/)**

<a href="https://jfjordanfarr.github.io/Live-Documentation/?scene"><img src="docs/films/enter.webp" width="100%" alt="The view flies into the white Live Documentation building, through its folders to a 2D card for dependencies.ts, then backs out to the overview."></a>

The white building holds this repository's scanned files (~2,300, half tests and samples). Turn the mouse wheel over it to enter a folder and reach one file; turn back to exit.

The dark buildings show how the scanner reaches your computer—[described by hand](board.md), while lines inside the white building come from reading code. Scanning runs locally with nothing installed, uploads nothing, and never builds or runs your code.

## Where a line on the map comes from

Halfway through the opening film, the view stops at [dependencies.ts](https://jfjordanfarr.github.io/Live-Documentation/?scene=packages/engine/src/live-docs/dependencies.ts). One of its lines reads:

```ts
import { compareText } from "../tooling/compareText";
```

The scanner finds the file supplying `compareText` and draws a line between them. [Open `sameName.ts`](https://jfjordanfarr.github.io/Live-Documentation/?s=VIEW) to see another file using it: on a card, what a file uses sits on the left and what uses it sits on the right (path views can temporarily flip that order).

<a href="https://jfjordanfarr.github.io/Live-Documentation/?s=VIEW"><img src="docs/films/touches.webp" width="100%" alt="2D card for sameName.ts between files it uses on the left and files using it on the right; hovering compareText.ts isolates the compareText wire."></a>

Why share a sorting function? The comment at the top of [compareText.ts](packages/engine/src/tooling/compareText.ts) explains: different computers sorted the same names differently, making documentation look changed. [Open `compareText.ts`](https://jfjordanfarr.github.io/Live-Documentation/?scene=packages/engine/src/tooling/compareText.ts) and look right to see what a change to it touches.

## Following a path—and what it does not prove

Search for a file, then choose **Path to** another. [Open the path in this film](https://jfjordanfarr.github.io/Live-Documentation/?s=VIEW), four hops from `generate.ts` (which runs a scan) to `graph.ts` (which writes links between files).

<a href="https://jfjordanfarr.github.io/Live-Documentation/?s=VIEW"><img src="docs/films/path.webp" width="100%" alt="Path to lines up five cards from generate.ts to graph.ts, ending on codeRelativeLink."></a>

Point at a line to see the names joining one file to the next. A static path shows code references, not runtime data flow: in [this five-hop scanner path](https://jfjordanfarr.github.io/Live-Documentation/?s=VIEW), two steps are TypeScript type imports rather than calls passing data. Missing lines can also mean unread files; [Knowledge Center](https://jfjordanfarr.github.io/Live-Documentation/?s=VIEW) lists every unsupported or partly read file.

## Why a documentation project deleted nearly 2,000 pages

<a href="https://jfjordanfarr.github.io/Live-Documentation/?scene=live-documentation&day=2025-10-16"><img src="docs/films/grow.webp" width="100%" alt="Inside the Live Documentation building, file spheres appear and cluster from October 2025 to December 2026."></a>

[Start on October 16, 2025](https://jfjordanfarr.github.io/Live-Documentation/?scene=live-documentation&day=2025-10-16) and press play, or take the [ten-step story](https://jfjordanfarr.github.io/Live-Documentation/?s=VIEW). When the site carries its history, compare [December 8](https://jfjordanfarr.github.io/Live-Documentation/?scene=live-documentation&day=2026-12-08) with [December 9, 2026](https://jfjordanfarr.github.io/Live-Documentation/?scene=live-documentation&day=2026-12-09).

Live Documentation once wrote one Markdown page per file—like [this old page for `dependencies.ts`](https://github.com/jfjordanfarr/Live-Documentation/blob/2b258e2acabb09466892324f798b3ece24c94204/.mdmd/layer-4/packages/engine/src/live-docs/dependencies.ts.mdmd.md). On December 9, 2026, this repository [removed 1,978 generated pages](https://github.com/jfjordanfarr/Live-Documentation/commit/986bff6c93a7ae23ae27417d35a4ed2e4406f971) in one commit, roughly halving the map. Today a scan writes one binary file (`scan.fpk`), and Markdown pages export on demand.

Press **Sound** (or **M**) during playback to listen. With starting settings ([piece.ts](packages/explorer/src/client/scene/sound/piece.ts); pitch solver in [tune.ts](https://jfjordanfarr.github.io/Live-Documentation/?s=VIEW)), larger files sound lower, larger changes louder, and new connections play on strings. Replay a stretch and judge whether returning changes sound familiar.

## Scan your own code and share a view

Open the [scanner](https://jfjordanfarr.github.io/Live-Documentation/live-documentation-scanner.html) (Chrome or Edge recommended), pick or drop a folder, review what is left out, and scan. Place a second folder beside the first for cross-program links, or declare systems in `board.md`. No language model is used.

- **Published map:** click the **Share view** icon (top right) to copy a link.
- **Same map on two computers:** copy the view code from **Share view**; the other person pastes it into **Open shared view**.
- **Offline copy:** in the scanner, open **More actions** (`...`) → **Save Copy → Lightweight Share** for one HTML file that opens offline in any modern browser.

A saved HTML file carries the **entire scan**—including hidden files, paths, comments, docs, service addresses, and any history. Review [SECURITY.md](SECURITY.md#local-scans-and-sharing) before sending; to omit files, update leave-out rules and scan again. Scan again when code changes, or [prepare Git history](docs/guides/cli-reference.md) with the CLI.

## At the command line

Scripts and agents query the same scan. With Git and Node.js 26, build from a sparse clone (skipping ~1.9 GB of archived media; this clone scans `packages/` and `scripts/`, ~1,100 files):

```bash
git clone --filter=blob:none --sparse https://github.com/jfjordanfarr/Live-Documentation.git
cd Live-Documentation && git sparse-checkout add packages scripts
npm ci --ignore-scripts && npm run build
```

Scan this checkout, run the film's path query, export a Markdown page, or pack an offline map of another folder:

```bash
node dist/cli/live-documentation.cjs scan
node dist/cli/live-documentation.cjs inspect --from scripts/live-documentation/generate.ts --to packages/engine/src/live-docs/graph.ts
node dist/cli/live-documentation.cjs export --file packages/engine/src/live-docs/dependencies.ts
node dist/cli/live-documentation.cjs scan --workspace ../my-project --stored-form ../project.fpk
node dist/cli/live-documentation.cjs pack --from-stored-form ../project.fpk --single-file ../map.html --read-only
```

## Coverage and current limits

Reads TypeScript, JavaScript, C#, Python, Java, Go, Rust, C, C++, Ruby, PowerShell, SQL (including PL/SQL), ASP.NET, `.NET` config, XAML, gRPC, HTML, CSS, JSON, Markdown, and manifests ([live examples](docs/guides/languages.md)). Across 27 sample programs in nine languages, results are checked against each language's compiler or parser with differences tracked ([What you can rely on](docs/guides/what-you-can-rely-on.md)). Real-code agreement is incomplete—on DNN Platform's C#, the scanner matched 20,392 of the compiler's 24,837 file relationships—and ambiguous names stay unlinked.

Still rough: Ruby and Oracle PL/SQL lack compiler checks; large folders are slow in the browser; 3D needs WebGL (with 2D fallback); controls outpace films; multi-system boards are newest ([details](docs/guides/what-you-can-rely-on.md#what-is-still-rough)).

[Getting started](docs/guides/getting-started.md) · [Using the map](docs/guides/visualizing-codebase.md) · [Tracing impact](docs/guides/tracing-impact.md) · [CLI reference](docs/guides/cli-reference.md) · [Vision](docs/vision.md)

One person develops Live Documentation with AI coding agents; the [conversation archive](AI-Agent-Workspace/AgentSessionHistory/README.md) is public. Not open to contributions yet. MIT licensed.
````

### `live-documentation-examples/README.md`

````markdown
# Maps made with Live Documentation

Maps of 17 open-source programs across 15 languages and SQL dialects—genomics, databases, apps, and libraries—plus Live Documentation itself. **[Browse all 18 maps](https://jfjordanfarr.github.io/live-documentation-examples/)**

Why does a word-search program have a file called `haystack.rs`? [Open ripgrep](https://jfjordanfarr.github.io/live-documentation-examples/ripgrep.html), search for `haystack.rs`, then open the top-left **Stories** button (shown as **2** when a map has two stories) and pick **How a word is found** to trace how ignored files are skipped and matches reach the screen.

[![ripgrep's crates—rg, ignore, globset, searcher, matcher, regex, printer—linked by lines.](ripgrep/picture.webp)](https://jfjordanfarr.github.io/live-documentation-examples/ripgrep.html)

## Three more places to start

| Map | Story | Look for |
| --- | --- | --- |
| [NVDA](https://jfjordanfarr.github.io/live-documentation-examples/nvda.html), Windows screen reader | How a button is read aloud | Who sets the order in "Send, button, unavailable"? |
| [Requests](https://jfjordanfarr.github.io/live-documentation-examples/requests.html), Python HTTP library | How it came to be | In May 2017 a copied library goes. Why does Requests still need it? |
| [T3 Code](https://jfjordanfarr.github.io/live-documentation-examples/t3code.html), coding-agent workbench | What stands where | What do phone, desktop, and web share, and what are the dark cubes? |

## Exploring, downloading, and scanning

Scroll the mouse wheel over a white building to enter folders down to a file card (what it uses on the left, what uses it on the right); scroll back to exit. Dark buildings mark external or excluded parts; roots show package dependencies. Click the top-right **Share view** icon for a link. Press play on the calendar to watch history, and **Sound** (**M**) to hear it.

Each built map is one HTML file (4–33 MB). On the [gallery](https://jfjordanfarr.github.io/live-documentation-examples/), **Keep the file** downloads an offline copy for any modern browser (T3 Code, 33 MB, and Prometheus, 29 MB, load slowly and need WebGL for 3D; Live Documentation links to its own site). To scan locally, use **Take the empty one** (~7 MB) or the [scanner](https://jfjordanfarr.github.io/live-documentation-examples/live-documentation-scanner.html) (Chrome or Edge recommended).

## Where the maps come from

[Live Documentation](https://github.com/jfjordanfarr/Live-Documentation) reads public source as text without building or running it. Maps carry names, comments, and static links from the pinned commit; layouts and stories live here ([ripgrep/board.md](ripgrep/board.md)).

Other projects' maps are unofficial and unaffiliated. Each built card links to its exact commit and licence.

## Rebuild or add a map

With Git and Node.js 26, build Live Documentation once from a sparse clone, then build one map (e.g. Requests):

```bash
git clone --filter=blob:none --sparse https://github.com/jfjordanfarr/Live-Documentation.git
git clone https://github.com/jfjordanfarr/live-documentation-examples.git
cd Live-Documentation && git sparse-checkout add packages scripts
npm ci --ignore-scripts && npm run build
cd ../live-documentation-examples
LIVE_DOCUMENTATION=../Live-Documentation node build.mjs requests
```

Open `site/requests.html`. Running `node build.mjs` builds all 17 maps and clones histories into `work/` (~7.6 GB; `work/t3code` is 3.6 GB, 2.8 GB in `.git`). Keep no edits in `work/`: the script forces checkouts.

To add one, copy Requests in [examples.json](examples.json) (key `"licence"`), set `source`, `commit`, and optional `history` (`day`, `week`, or `month`; use `parts` for multi-repo maps like `samtools`). Optional `<name>/board.md` and `<name>/settings.json` set layout, stories, and exclusions ([t3code/board.md](t3code/board.md), [t3code/settings.json](t3code/settings.json)—with both, set `"board": "board.md"` and exclude `"board.md"`). Run `node pictures.mjs` for thumbnails; [pages.yml](.github/workflows/pages.yml) publishes whichever maps build.

Scripts, boards, and config here are MIT licensed; mapped projects keep their own licences, and none of their source is committed here.
````

### Saved views (`?s=VIEW`) in order

All eight `?s=VIEW` links appear in `Live-Documentation/README.md` (`live-documentation-examples/README.md` uses direct URLs only):

1. `Open sameName.ts` — `packages/engine/src/live-docs/sameName.ts` held in 2D cards (`README.md`).
2. `touches.webp` link — same view as #1 (`sameName.ts`).
3. `Open the path in this film` — path `scripts/live-documentation/generate.ts` → `packages/engine/src/live-docs/graph.ts` (4 hops / 5 cards, `6bbee7cd0:README.md`).
4. `path.webp` link — same view as #3 (`generate.ts` → `graph.ts`).
5. `this five-hop scanner path` — path `packages/explorer/src/client/scanner-entry.ts` → `packages/engine/src/live-docs/adapters/json.parts.ts` (5 hops / 6 cards, `README.md`).
6. `Knowledge Center` — Knowledge Center view (`start.picture: "center"`, `README.md`).
7. `ten-step story` — story `"How it came to be"`, step `0`, on World Map (`README.md`).
8. `tune.ts` — `packages/explorer/src/client/scene/sound/tune.ts` held in 2D cards (`README.md`).

---

## 4. Three things in my own final text that a third reader should distrust

1. **Unverified live-site `?scene=` links.** I verified `?scene=packages/engine/src/live-docs/dependencies.ts`, `?scene=packages/engine/src/tooling/compareText.ts`, and `?scene=live-documentation&day=2026-12-08` / `2026-12-09` in `address.ts`, `scene.ts`, and local `history.fpk`, not in a live browser on GitHub Pages. Because `.github/workflows/pages.yml` deploys without history if that job hits its 140-minute budget, a capped deploy would silently turn December 8 and December 9 into two identical links to today's scan.
2. **Lesson-heavy front half vs. non-programmer bounce.** Keeping Astra's `import { compareText }` snippet, the `import type` distinction on `scanner-entry.ts` → `json.parts.ts`, and the December 8–9 `.mdmd` story makes the page accurate, but asks a non-coder to read TypeScript syntax before seeing an everyday program. Neither Astra nor I tested this flow on an actual non-programmer.
3. **Dense prose under a length cap and brittle UI signposts.** Fitting sharing, multi-system maps, all languages, DNN Platform's numbers, and rough edges below today's byte ceilings resurfaces my Gemini habit of dense, comma-stacked paragraphs. Specific UI signposts—top-right **Share view** icon, `...` **More actions**, numbered **Stories** button (`2`)—will drift as controls move, while swapping `enter.webp` for static `ripgrep/picture.webp` on the examples page trades away motion on a page meant to show the tool moving.
