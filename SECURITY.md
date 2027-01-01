# Security Policy

Live Documentation is built for environments that need offline, auditable tooling, including PCI-DSS scopes and air-gapped networks. This document states the posture and how to check it yourself.

## No network access

The generator, the CLI and the static-site builder open no sockets. They read source files, write the compact binary scan (`scan.fpk`, exporting Markdown on demand), and write a folder of static files. The Explorer page, once served, reads only the site it was loaded from: its own script and styles, its bundled data and its history. Its `<meta>` Content-Security-Policy refuses every other fetch, script, style, font, image or frame request, whatever a doc, an address or the page's own code asks for (a `<meta>` policy cannot block top-level navigation such as clicking a link or calling `location.assign`). A doc's raw HTML is shown as text, never run. An image written in a doc is shown as a link to the image and is never fetched. The `?data=` parameter must name a path on the page's own site. Every library the page uses, the force graph's included, is bundled into it at build time. A link to a web page written in a doc opens only when someone clicks it. Only `http`, `https` and `mailto` addresses become links. Anything else a doc writes as an address, one beginning `//` included, is shown as text.

There is no LLM integration, no telemetry, and no update check.

## The scanned folder is read, never run

A scan reads files as text. It never builds, imports or executes what it maps, and it treats the folder's own contents as untrusted. Four places need saying, because each is where a folder could otherwise reach past its text.

**Git.** The command line asks the `git` program which names a repository ignores and what its commits hold, and Git can be made to start a program by the repository it is asked about. Every question the tool puts to Git therefore goes through one runner ([`gitRunner.ts`](https://github.com/jfjordanfarr/Live-Documentation/blob/main/packages/engine/src/tooling/gitRunner.ts)), which holds two things.

*Only questions about what Git has stored are asked.* The runner keeps a short list of them, each in the one form the tool uses: Git's stored objects, its index, its configuration, the attributes of a path, and the names in its folders. Anything else is refused before Git is started. In particular Git is never asked to compare a file of the folder with what is committed (`git status`, `git hash-object`, a `git diff` against the folder). That comparison is where a folder's own files start a program: a filter named in `.git/config` and switched on by `.gitattributes`, the filter of a nested repository, one line of `.gitmodules` that undoes the setting which would have skipped the nested repository. Each of those was found on an invented folder after the one before it was thought to be the last, so the tool stopped guarding the question and stopped asking it. Where it needs to know whether a file stands as committed (`scan --changed`, and the history command's check before it holds a scan to the last commit), it reads the file itself and hashes it as Git would ([`gitUtils.ts`](https://github.com/jfjordanfarr/Live-Documentation/blob/main/packages/engine/src/live-docs/gitUtils.ts)). A file Git stores in another form than its bytes, as Git LFS does, is reported as not compared, because only the folder's own filter could say.

*Every question is asked the same way*, with what remains set aside:

| What a repository can set | What it would do | What the runner does |
| --- | --- | --- |
| `core.fsmonitor` in `.git/config` | Runs a named program whenever Git reads its index | Set to `false` for every call |
| `.git/hooks/post-index-change` | Runs when Git writes an index, as the history command writes one of its own | Every call sets `core.hooksPath` to the platform null device (`os.devNull`), which holds no hooks |
| A partial clone, or a remote that names a transport | Fetches, which can start the named transport | No call fetches, no transport is allowed, and nothing asks for credentials |
| An option `-c` on the command | Would override the three rows above | No question may carry one. A commit is named by its whole id, so no value can be read as an option |
| A planted `git` binary in the scanned folder | On Windows, bare-name lookup searches the working directory before `PATH` | The runner resolves `git` to an absolute path from `PATH` entries only, skipping empty, relative, and in-workspace entries (including during history runs and inside forked scratch-tree workers), and never passes `shell: true` |
| A planted `.git` file, symlink, or store redirect (`gitdir:`, `objects`/`refs` links, `alternates`) | Directs Git at another repository on the machine | Symlinked `.git` entries, internal symlinks inside `.git` (`HEAD`, `config`, `index`, `packed-refs`, `commondir`, `hooks`, `info`, `objects`, `refs`, and entries beneath `refs/`), `.git/commondir` redirects, external `objects/info/alternates`, and non-empty `objects/info/http-alternates` are refused; a `.git` file is accepted only for a real linked worktree under `<commonDir>/worktrees/` whose `gitdir` file points back to that exact `.git` file |

Each way found is kept as a test that first shows the planted program running under plain Git ([`gitRunner.test.ts`](https://github.com/jfjordanfarr/Live-Documentation/blob/main/packages/engine/src/tooling/gitRunner.test.ts)), and the scan and history commands are each run whole over a repository with every one of them planted ([`scan-stays-in-its-folder.test.ts`](https://github.com/jfjordanfarr/Live-Documentation/blob/main/tests/integration/live-docs/scan-stays-in-its-folder.test.ts)). A further test fails if any other product module imports `node:child_process` outside the reviewed allowlist or starts Git directly. The scanning page in the browser uses no Git at all.

**Links.** A symbolic link is followed only to a place inside the folder being scanned. A link that leads anywhere else is not listed and not read, and the command says how many it met. A link inside the folder is judged by both its own path and the real path it leads to, so a link to an ignored, excluded, or left-out file or folder is left out too. The history command has held to the same rule for the trees it writes. Reading a scan back holds to it too: a folder's scan is read only from inside that folder, so a workspace whose output folder is a link to another project's is refused by every command that reads it. A scan you name outright with `--from-stored-form` is read wherever it lies.

**Output.** Default scan and history outputs live under the configured root inside the scanned folder. Explicit file arguments such as `--stored-form` and `--cache` can name destinations outside it. A configured output folder that is absolute or climbs out is refused. So is any output folder or segment beneath it (such as `cache/`, `history/`, or `scan.fpk`) reached through a symbolic link; cleanup sweeps under `history/` never follow symbolic links.

A site build can replace files in its destination and remove obsolete history even if the build fails. Other files from a previous build can remain. Use a dedicated, empty directory for a copy you intend to publish. Publish it only after the command succeeds and you have inspected the result.

**Configuration.** The CLI reads `.live-documentation.config.json` in the workspace. That file can select and exclude paths but cannot move the scan root outside the folder. An explicit `--config` selects a file you trust.

**Leave-out lists.** An explicit list replaces automatic ignore handling. [Start with the rules found in the folder](docs/guides/getting-started.md#choose-what-to-leave-out), check any sensitive paths, and use the same list and case setting when scanning and gathering documents for a copy. The list alone does not specify how to match case.

Not covered: a file large or strange enough to make one parser slow. A scan has no time limit per file.

## Local scans and sharing

When you choose a folder, a saved scan or a history file in the browser, Explorer keeps subsequent navigation out of the page address. This matters even for a page that reads all files locally. Reloading a web address can send its query string to the site. A published map with its own data supports ordinary bookmarks. The [navigation checks](https://github.com/jfjordanfarr/Live-Documentation/blob/main/tests/e2e/scanner-navigation.spec.ts) exercise the local case with synthetic files.

Review a scan before sharing it. A read-only HTML copy contains the full scan, including facts outside the current view. These can include relative paths, symbol names, service addresses, documentation and links. An embedded board or history can carry additional text. A history carries each commit's message and, unless it was built with `--no-authors`, its author's name. That option does not change the messages, and a message can itself contain names and e-mail addresses. Service addresses are kept without user name, password and query string. A history saved as a song carries the map's title, its dates and the names of its systems in the file's tags. View codes can name selected files and commits. Compression provides no confidentiality. See [Sharing and Exporting](docs/guides/visualizing-codebase.md#sharing-and-exporting) for ways to limit what you share.

**Copy for agent** puts plain text on your clipboard and sends it nowhere: names, counts and quoted comments from the scan, which can include addresses of services. It holds no program and says nothing of what an assistant may do. Read it before you paste it into a service outside your machine.

A published copy takes four things from a workspace: its scan or scans, its board, the whole text of its documents, and its history. A site and a single-file copy are both made from one gathering of them ([`publishedCopy.ts`](https://github.com/jfjordanfarr/Live-Documentation/blob/main/packages/explorer/src/shared/publishedCopy.ts)), by one set of rules, and a test fails if any other part of the site builder opens a file of the workspace:

- **Nothing through a link that leads out of the workspace.** That holds for the board file, each folder a board names with `From` and its scan, each document, and the history. A folder or a history reached that way is left out and the build says so. A board file or the workspace's own scan reached that way refuses the build, and nothing of the file is quoted.
- **Explicit `.fpk` files do not infer a workspace.** Running `pack --from-stored-form <file.fpk>` without `--workspace` reads only the `.fpk` file itself (plus an explicit `--board` or `--config` if you pass one); it never trusts `scan.head.root` inside the `.fpk` to walk up to a parent folder or read sibling documents or history from disk. Pass `--workspace <dir>` explicitly when you want documents or history gathered from disk.
- **Documents by today's ignore rules.** A document's whole text is read from the disk when the copy is made, so it is read only where the ignore rules of that moment keep both the document's path and (for a symbolic link) the path it resolves to inside the workspace, whatever an older scan says. The build says how many it passed over. The scan itself still names such a document, with its headings and first paragraph, until you scan again.
- **Linked documents no further than the scan.** A document a kept file links to is carried whole only when it is a file of the scan, or when the configuration's `exclude` is what kept it out of the scan and no ignore rule covers it. `bundleExclude` trims the rest. Repeat `--leave-out <file>` and `--ignore-case` or `--case-sensitive` when packing. Without a case option both interpretations must allow the path. The scan stores only counts. Where those counts record list omissions and the list is missing, `pack` skips extra documents outside the scan. A list that excluded nothing leaves no such record. Rebuild the scan and review the new copy after changing exclusions. Hiding files in the Explorer leaves the underlying data intact.
- **History.** A history built before something was left out of the scan still names it. A copy refuses a history whose path table names any file standing on disk that the scan does not hold, even when that file appeared only in an earlier step—allowing only non-ignored (and not `--leave-out`-excluded) linked documents already carried by the scan, or non-ignored historical document-link targets kept out solely by the configuration's `exclude` (not `bundleExclude`) that never appeared as scanned file nodes in any step. A supplied list also checks names no longer on disk. The refusal reports the count and never the names. `scan history` does not accept a list and commit messages can name omitted files. Use `pack --history none` to leave history behind.
- **A prepared scene.** `pack --scene` writes `explorer-scene.json` from the copy's own scan, board and history, and names no file that they do not name. With a history it also holds each change's message, day and number of lines touched, read from Git's stored trees ([`touched.ts`](https://github.com/jfjordanfarr/Live-Documentation/blob/main/packages/engine/src/live-docs/history/touched.ts)). A change that touched none of the named files is left out. Under each system it names the packages that system stands on and their versions, down to those that came along with another. Those stand in the lock files beside the manifests the copy names, and are read as Git stored them at each change ([`locks.ts`](https://github.com/jfjordanfarr/Live-Documentation/blob/main/packages/engine/src/live-docs/history/locks.ts)), or without a history as they lie in the folder. A package that is private to a company is named there as well.
- **A board's folders are your word.** An estate's board may name a folder that an ignore file above it covers, as a folder of separately cloned projects does. Each named folder that holds a scan of its own is carried, and the build lists every scan it carries with its number of files. A folder's scan that lies inside the workspace's own scan is never read.

A view code or link is unpacked only after the length it would unpack to has been worked out, and one that would pass about a million characters is refused.

A link can carry an 8-character `scan` tag naming the scan or scans it was made on, so a page opened on a different scan can note it calmly. Nothing is decided by the tag: reading a link gives the same result whether the tag matches, differs or is absent. Because the tag is 32 bits of a hash of the whole scan (or, for an estate, of each scan's folder name and full content hash), someone who already holds everything else in a scan could test a guess about the rest at the cost of a scan per guess. Three limits keep that narrow: the tag is always 8 lower-case hexadecimal characters and never more; there is one tag for the whole copy and never one per file or per folder; and a scan's full 64-character content hash never leaves its `.fpk`.

**Local extraction cache.** Command-line scans keep a local per-file cache at `<root>/cache/extraction-v1.json` (the scanning page keeps none). It ignores itself for Git and no command copies it into a scan, a published site or a single-file share. It stores what each language reader extracted from a kept file before resolution; before saving, the generator drops any file whose reading changed under leave-out withholding or whose raw pre-resolution facts might name a left-out path—including path-shaped specifiers and qualified dotted or colon-separated module and namespace references (such as `Site.leftout.Type` or `crate::leftout::x`). Plain declared identifier names remain where kept code writes them (the promise covers paths, not declared symbols). Pass `--no-cache` to read and write no cache.

### How to verify

In a source checkout, search the product code and the page template for network APIs and scripts loaded from elsewhere. The hits should be only the Explorer client loading its own data (`fetch(url, ...)`) and comments in the route heuristic naming `fetch` and `XMLHttpRequest`:

```bash
grep -rnE "fetch\(|http\.request|https\.request|http\.get|https\.get|net\.connect|net\.createConnection|\btls\.|\bdgram\.|from [\"'](node:)?(http|https|http2|net|tls|dgram)[\"']|WebSocket|EventSource|XMLHttpRequest|sendBeacon|createServer|src=\"(https?:)?//" packages/*/src scripts/live-documentation --include='*.ts' --include='*.html' | grep -v "\.test\."
```

Run the browser spec that holds the Explorer page to its own site. It builds the bundles first. It then walks every sample bundle's views and reads docs that carry raw HTML, outside images and links. It fails on any request to another site and on any refusal by the page's policy:

```bash
npm run e2e:bundles
node scripts/browser-lane.mjs --label no-network --max-seconds 300 -- node_modules/.bin/playwright test -c tests/e2e/playwright.config.ts no-network
```

Run the test suites with no network stack at all. If this passes, nothing the tests exercise needs the internet:

```bash
docker build -t ld-network-test -f - . <<EOF
FROM node:26-slim
WORKDIR /app
COPY . .
RUN npm ci --ignore-scripts && npm run build
EOF

docker run --rm --network none ld-network-test npm run test:unit
docker run --rm --network none ld-network-test npm run test:integration
```

The build needs network access to fetch the base image and any uncached dependencies. The two test containers run with networking disabled.

## Dependencies

Production dependencies are kept to a minimum. Everything else is a development dependency.

| Package                                       | Used by                              | Purpose                                                                     |
| --------------------------------------------- | ------------------------------------ | --------------------------------------------------------------------------- |
| `typescript`                                  | engine                               | TypeScript and JavaScript analysis via the compiler API                     |
| `web-tree-sitter`, `@vscode/tree-sitter-wasm` | engine                               | The tree-sitter runtime and its grammars for other languages                |
| `minimatch`                                   | engine                               | Path and pattern matching                                                   |
| `smol-toml`                                   | engine                               | Reading the TOML manifests of Rust and Python projects                      |
| `lz-string`, `jszip`                          | explorer                             | Compressed URL state and downloadable exports in the Explorer               |
| `three`, `d3-force-3d`                        | explorer                             | The 3D Local Map, both bundled into the page                                |

No production dependency runs an install script (`0` production `preinstall`, `install`, or `postinstall` scripts; `esbuild` is a development-only build dependency whose output is pre-built into `packages/explorer/dist/assets/` and `dist/cli/`). Verify this yourself, and check for known vulnerabilities, with:

```bash
npm ls --parseable --all --omit=dev | node -e "for (const dir of require('fs').readFileSync(0, 'utf8').trim().split('\n').slice(1)) { const p = require(dir + '/package.json'); for (const k of ['preinstall', 'install', 'postinstall']) if (p.scripts?.[k]) console.log(p.name, k + ':', p.scripts[k]); }"
npm audit
```

The README uses `npm ci --ignore-scripts` for a clone. With install scripts enabled, three development dependencies run scripts on every platform. `esbuild` (`node install.js`), used only at build time, checks that the binary for your platform, which arrives as an optional dependency, is present and runs; if it is missing, it installs it with npm or downloads it from `registry.npmjs.org` and checks its SHA-256. `tree-sitter-cli` (`node install.js`) downloads the tree-sitter command-line binary for your platform from `github.com/tree-sitter/tree-sitter/releases`; it is used only by `packages/engine/grammars/build.sh`, to rebuild the PowerShell and C# grammars this repository commits. `unrs-resolver`, which the linter's import resolver depends on, runs `napi-postinstall unrs-resolver <version> check`, which checks that its native binding is present. The lockfile also marks `fsevents`, installed only on macOS, as having an install script; it was not examined here. Leave `--omit=dev` out of the command above to list them all, and `npm ci --ignore-scripts` skips them all.

Dependabot monitors the lockfile for known vulnerabilities.

## Reporting a vulnerability

1. Preferred: open a [private security advisory](https://github.com/jfjordanfarr/Live-Documentation/security/advisories/new) on GitHub.
2. Alternative: email jfjordanfarr@gmail.com with the subject `[SECURITY] Live Documentation`.
3. Do not open a public issue for a vulnerability.

Include a description, reproduction steps, and the impact you expect. Critical issues are acknowledged within 48 hours and fixed within 7 days where possible.

---

_Last updated 2026-12-19._
