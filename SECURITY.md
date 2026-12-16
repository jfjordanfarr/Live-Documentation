# Security Policy

Live Documentation is built for environments that need offline, auditable tooling, including PCI-DSS scopes and air-gapped networks. This document states the posture and how to check it yourself.

## No network access

The generator, the CLI and the static-site builder open no sockets. They read source files, write markdown, and write a folder of static files. The Explorer page, once served, reads only the site it was loaded from: its own script and styles, its bundled data and its history. Its Content-Security-Policy refuses every other request, whatever a doc, an address or the page's own code asks for. A doc's raw HTML is shown as text, never run. An image written in a doc is shown as a link to the image and is never fetched. The `?data=` parameter must name a path on the page's own site. Every library the page uses, the force graph's included, is bundled into it at build time. A link to a web page written in a doc opens only when someone clicks it. Only `http`, `https` and `mailto` addresses become links. Anything else a doc writes as an address, one beginning `//` included, is shown as text.

There is no LLM integration, no telemetry, and no update check.

## The scanned folder is read, never run

A scan reads files as text. It never builds, imports or executes what it maps, and it treats the folder's own contents as untrusted. Four places need saying, because each is where a folder could otherwise reach past its text.

**Git.** The command line asks the `git` program which names a repository ignores and what its commits hold, and Git can be made to start a program by the repository it is asked about. Every question the tool puts to Git therefore goes through one runner ([`gitRunner.ts`](packages/engine/src/tooling/gitRunner.ts)) that sets those settings aside:

| What a repository can set | What it would do | What the runner does |
| --- | --- | --- |
| `core.fsmonitor` in `.git/config` | Runs a named program whenever Git reads its index | Set to `false` for every call |
| `.git/hooks/post-index-change` | Runs when `git status` rewrites the index, and when the history command writes an index of its own | No call takes an optional lock, and every call is pointed at an empty hooks folder |
| `filter.<name>.clean` or `.process`, switched on by `.gitattributes` | Runs when Git compares a working file with what is committed | For a call that compares working files, every filter the repository's own configuration defines is blanked |
| A nested repository recorded as a submodule | Is asked by a second Git that reads its own configuration | A call that compares working files leaves submodules unexamined, and says so on the command itself: one line of the folder's `.gitmodules` undoes the setting that says the same |
| A partial clone, or a remote that names a transport | Fetches, which can start the named transport | No call fetches, no transport is allowed, and nothing asks for credentials |

Each row was reproduced on an invented folder and is kept as a test ([`gitRunner.test.ts`](packages/engine/src/tooling/gitRunner.test.ts)). A second test fails if any other part of the product starts Git.

The first two rows and the last hold whatever a repository says. The filter and submodule rows are a guard by list. They cover the ways found, and each of them was found after the one before it was thought to be the last. So a scan asks Git nothing that needs them. `live-documentation:generate` asks Git which names it ignores. With `--changed` it also asks what the last commit holds, and compares the folder's files with that itself ([`gitUtils.ts`](packages/engine/src/live-docs/gitUtils.ts)). Git reads no file's contents for either, and a test fails if a scan's Git question ever becomes one that does. One command still has Git compare the folder's files: `live-documentation:history`, when it checks that the folder stands as committed. Keep it for folders you trust as your own. For that check a filter you installed for yourself, as Git LFS does in your global configuration, is left alone, because the folder did not name it. The scanning page in the browser uses no Git at all.

**Links.** A symbolic link is followed only to a place inside the folder being scanned. A link that leads anywhere else is not listed and not read, and the command says how many it met. The history command has held to the same rule for the trees it writes.

**Output.** A scan writes only under its output folder inside the scanned folder. A configured output folder that is absolute or climbs out is refused. So is one that is itself reached through a link.

**The folder's own configuration.** A scanned folder's `.live-documentation.config.json` is read. It can choose what is scanned and what is excluded. It cannot move output outside the folder.

Not covered: a file large or strange enough to make one parser slow. A scan has no time limit per file.

## Local scans and sharing

When you choose a folder, a saved scan or a history file in the browser, Explorer keeps subsequent navigation out of the page address. This matters even for a page that reads all files locally. Reloading a web address can send its query string to the site. A published map with its own data supports ordinary bookmarks. The [navigation checks](tests/e2e/scanner-navigation.spec.ts) exercise the local case with synthetic files.

Review a scan before sharing it. A read-only HTML copy contains the full scan, including facts outside the current view. These can include relative paths, symbol names, service addresses, documentation and links. An embedded board or history can carry additional text. A history carries each commit's message and, unless it was built with `--no-authors`, its author's name. View codes can name selected files and commits. Compression provides no confidentiality. See [Sharing and Exporting](docs/guides/visualizing-codebase.md#sharing-and-exporting) for ways to limit what you share.

A site carries no more than its scan. The static-site builder reads two things beside the scan, and holds each to it:

- **Linked documents.** A document a kept file links to is bundled whole only when it is a file of the scan, or when the configuration's `exclude` is what kept it out of the scan and no ignore rule covers it. A document that an ignore file or Git's rules leave out is never read. Neither is one reached through a link out of the workspace. `bundleExclude` trims the rest. A leave-out list passed to one scan is not recorded anywhere the builder can see: for a folder that is in both `exclude` and your list, name it in `bundleExclude` too.
- **History.** A history built before something was left out of the scan still names it. Both site builds and single-file builds (`--single-file --history`) refuse to export a history whose last step names files that are on disk and that the scan does not hold. The refusal reports the count and never the names.

A view code or link is unpacked only after the length it would unpack to has been worked out, and one that would pass about a million characters is refused.

### How to verify

Search the product code and the page template for network APIs and scripts loaded from elsewhere. The hits should be the Explorer client loading its own data and a comment in the route heuristic that names `fetch`:

```bash
grep -rnE "fetch\(|http\.request|https\.request|net\.connect|WebSocket|createServer|src=\"(https?:)?//" packages/*/src scripts --include=*.ts --include=*.html | grep -v "\.test\."
```

Run the browser spec that holds the Explorer page to its own site. It builds the bundles first. It then walks every sample bundle's views and reads docs that carry raw HTML, outside images and links. It fails on any request to another site and on any refusal by the page's policy:

```bash
npm run test:e2e -- no-network
```

Run the test suites with no network stack at all. If this passes, nothing the tests exercise needs the internet:

```bash
docker build -t ld-network-test -f - . <<EOF
FROM node:22-slim
WORKDIR /app
COPY . .
RUN npm ci --ignore-scripts
EOF

docker run --rm --network none ld-network-test npm run test:unit
docker run --rm --network none ld-network-test npm run test:integration
```

CI cannot run that recipe, because GitHub Actions needs the network to check out the repository before any step runs. The recipe is offered for release acceptance in high-security environments instead.

## Dependencies

Production dependencies are kept to a minimum. Everything else is a development dependency.

| Package                                       | Used by                              | Purpose                                                                     |
| --------------------------------------------- | ------------------------------------ | --------------------------------------------------------------------------- |
| `typescript`                                  | engine                               | TypeScript and JavaScript analysis via the compiler API                     |
| `web-tree-sitter`, `@vscode/tree-sitter-wasm` | engine                               | The tree-sitter runtime and its grammars for other languages                |
| `glob`, `minimatch`, `ignore`                 | engine                               | File discovery and path matching                                            |
| `smol-toml`                                   | engine                               | Reading the TOML manifests of Rust and Python projects                      |
| `esbuild`                                     | explorer                             | Bundles the Explorer client into the static site                            |
| `lz-string`, `jszip`                          | explorer                             | Compressed URL state and downloadable exports in the Explorer               |
| `3d-force-graph`, `three`, `d3-force-3d`      | explorer                             | The 3D Local Map, all bundled into the page                                 |

One production dependency runs an install script: `esbuild`'s `postinstall` (`node install.js`) checks that the binary for your platform, which arrives as an optional dependency, is present and runs; if it is missing, it installs it with npm or downloads it from `registry.npmjs.org` and checks its SHA-256. `npm ci --ignore-scripts` skips it. List every install script among the production dependencies, and check for known vulnerabilities, with:

```bash
npm ls --parseable --all --omit=dev | node -e "for (const dir of require('fs').readFileSync(0, 'utf8').trim().split('\n').slice(1)) { const p = require(dir + '/package.json'); for (const k of ['preinstall', 'install', 'postinstall']) if (p.scripts?.[k]) console.log(p.name, k + ':', p.scripts[k]); }"
npm audit
```

Installing from a clone, as the README does, also installs the development dependencies, and two of those run install scripts on every platform. `tree-sitter-cli` (`node install.js`) downloads the tree-sitter command-line binary for your platform from `github.com/tree-sitter/tree-sitter/releases`; it is used only by `packages/engine/grammars/build.sh`, to rebuild the PowerShell and C# grammars this repository commits. `unrs-resolver`, which the linter's import resolver depends on, runs `napi-postinstall unrs-resolver <version> check`, which checks that its native binding is present. The lockfile also marks `fsevents`, installed only on macOS, as having an install script; it was not examined here. Leave `--omit=dev` out of the command above to list them all, and `npm ci --ignore-scripts` skips them all.

Dependabot monitors the lockfile for known vulnerabilities.

## Reporting a vulnerability

1. Preferred: open a [private security advisory](https://github.com/jfjordanfarr/Live-Documentation/security/advisories/new) on GitHub.
2. Alternative: email jfjordanfarr@gmail.com with the subject `[SECURITY] Live Documentation`.
3. Do not open a public issue for a vulnerability.

Include a description, reproduction steps, and the impact you expect. Critical issues are acknowledged within 48 hours and fixed within 7 days where possible.

---

_Last updated 2026-12-16._
