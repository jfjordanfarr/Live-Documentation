# Release-readiness audits (2026-12-18)

- **Date:** 2026-12-18
- **Record:** [2026-12-18.1.record.md](../../2026-12-18.1.record.md)
- **Reports archived verbatim (with archival headers):**
  1. [cold-start-onboarding-audit.md](cold-start-onboarding-audit.md) — Claude Opus 5.5 (`xhigh`, zero-Memory, isolated `/tmp/ld-stranger-20261218/` 15-file bundle, base `dfc3e5ba8`).
  2. [security-audit.md](security-audit.md) — Claude Fable 5.2 (`xhigh`, zero-Memory, read-only repo + synthetic `/tmp/ld-fable-poc/` runs, `23,860` `.fpk` mutations fuzzed with `0` crashes/hangs, base `dfc3e5ba8` → `986bbf595`).
  3. [security-and-cli-reverification.md](security-and-cli-reverification.md) — Claude Opus 5.5 (`xhigh`, zero-Memory, `22m42s`, isolated `/tmp/ld-opus-sec-20261218/`, base `25a5a3439`; Part 1 standalone CLI **9/9 PASS**, Parts 2–3 **FAIL — NEW FINDINGS**).

All three runs exited `0` with empty stderr, edited no repository files, and deleted their temporary scratch folders. Eight commits on `day/2026-12-18` have landed against these audits (the parallel 2D far-zoom directory-pill series `49392a810`, `d0eb4611e`, `56850c0dd`, and `6971ae0a0` is indexed separately in [2d-pill-verification/README.md](../2d-pill-verification/README.md)):

- `986bbf595` — *Fix Windows test helpers, refresh README Format 4 links, and guard explorer state links* (landed after the first two audits began).
- `2e739c36c` — *Harden CLI entry, default output paths, package manifests, and user guides* (also refreshed `docs/design-system/interaction-and-accessibility.md` and `docs/parity.md`).
- `b8f223aee` — *Harden git resolution, symlink leave-out, config roots, terminal output, and dependencies* (`SEC-1`–`SEC-9`, `INFO-1`–`INFO-2`, plus `discoveryCore.ts` `"gets docs"`/`"get a doc"`).
- `8dd0ca01f` — *Allow non-ignored historical doc-link targets under exclude when checking history packs* (`SEC-6` historical `docLink`-only follow-up).
- `8fcfaee79` — *Build standalone CLI folder with pre-built Explorer assets and zero runtime esbuild* (`B1` standalone `dist/cli/` + `0` production install scripts, `H7` explorer client bundle `5.50 MB` / `78` entries, `L1` no `.map` emitted, `B2` root `npm pack` `6.90 MB` / `42` entries — verified `9/9 PASS` by Opus 5.5).
- `25a5a3439` — *Propagate machine failures in git and bundle helpers and update CLI test* (`safe:commit` passed `447/447` files, `6,533` tests).
- `8506d0ec7` — *Close second-pass security audit gaps in history git paths, output and store symlinks, and pack workspace inference* (all 9 items `OPUS-1`–`OPUS-9`).
- `13455a754` — *Pass zero space for compact terminal-safe JSON in board and history CLI* (`OPUS-6` compact-JSON `undefined` → `0` follow-up).

**Verification status:** Full `npm run safe:commit` **PASSED** on `13455a754` (`433.2 s`, `2,101` files linted, `447/447` test files, `6,542 passed | 40 expected fail | 1 skipped (6,583)`, SlopCop `0/0/0`). On pushed `main` (`3dc60bee0`), `npm run ci:status` reports `CI`, `CodeQL`, and `GitHub Pages (Static Explorer)` green; `Windows proof` failed exclusively on the `\\.\nul` `GIT_CONFIG_GLOBAL` errors (`gitUtils.test.ts`, `gitRunner.test.ts`, `gitIgnored.leftOut.test.ts`) and `studio-helper.test.ts` stub addressed in `986bbf595` (Windows CI proof remains pending until push).

## Cold-start onboarding and packaging ledger (`B1–B2`, `H1–H7`, `M1–M6`, `L1–L6`)

Summary: `15` resolved, `2` partial, `0` queued, `4` open/deferred.

| ID | Severity | Summary | Status | Notes |
| --- | --- | --- | --- | --- |
| `B1` | Blocker | Compiled CLI (`dist/cli/live-documentation.cjs`) fails outside a checkout with `MODULE_NOT_FOUND` on workspace packages and `lz-string` | `resolved` | Fixed in `8fcfaee79` (standalone `dist/cli/` + pre-built `assets/`, zero runtime `esbuild`, `0` production install scripts); verified **9/9 PASS** by Opus 5.5 in [security-and-cli-reverification.md](security-and-cli-reverification.md) |
| `B2` | Blocker | No installable package: missing `"files"` and `"dependencies"`, root `npm pack` fails (`ERR_OUT_OF_RANGE`), `0.0.0` / `private: true` | `partial` | `2e739c36c` added root `"files"` (11 files / 4.0 MB); `8fcfaee79` updated root `npm pack` to `6.90 MB` / `42` entries (verified by Opus 5.5); `0.0.0` and `private: true` stay deferred to the owner |
| `H1` | High | Docs disagree on what is ignored outside Git and whether Git runs inside nested repositories | `resolved` | `README.md#L51` updated in `986bbf595`; `docs/guides/` aligned in `2e739c36c` |
| `H2` | High | `pack` / `pack --blank` default outputs resolve from `__dirname` instead of `process.cwd()` | `resolved` | Fixed in `2e739c36c` (re-verified in Part 1 of Opus 5.5 recheck) |
| `H3` | High | Renamed CLI exits `0` with no output (or runs a subcommand if named `inspect.cjs`) | `resolved` | Fixed in `2e739c36c` (re-verified in Part 1 of Opus 5.5 recheck) |
| `H4` | High | Two CLIs documented; `README.md` and guides cover only `npm run` clone scripts | `open/deferred` | Partially addressed in `986bbf595` (`README.md#L47` introduces `dist/cli/live-documentation.cjs`); guides still lead with `npm run` aliases |
| `H5` | High | World Map `board.md` format undocumented in shipped guides (missing `../architecture/boards.md`) | `resolved` | Added 2-system `board.md` example in `2e739c36c` |
| `H6` | High | No CI/CD or Teams quick-start for sharing a single-file HTML map | `resolved` | Added CI snippet with Teams native-preview note in `2e739c36c` (**archival correction:** Teams *does* preview raw HTML natively per [2026-12-16 Turn 19](../../../2026-12-16/2026-12-16.1.record.md#turn-19-2026-12-16t150915z)) |
| `H7` | High | Workspace tarballs ship `*.test.*`, `tsbuildinfo`, grammar build sources, no `README`/`LICENSE`, and explorer omits client template/CSS/worker | `partial` | `2e739c36c` trimmed `*.test.*`, `tsbuildinfo`, and grammar build sources; `8fcfaee79` delivered the explorer client bundle (`5.50 MB` / `78` entries); per-subpackage `README`/`LICENSE` files remain deferred while the distribution channel is open |
| `M1` | Medium | CLI `--help` usage lines still cite `npm run`, `tsx scripts/...`, `build-scanner`, and internal repo paths/SHAs | `resolved` | Fixed in `2e739c36c` |
| `M2` | Medium | Stale Markdown-generation wording (`--glob`, `scan history --help`, `"gets docs"`, `SECURITY.md:7`) | `resolved` | `SECURITY.md#L7` fixed in `986bbf595`; CLI help in `2e739c36c`; `discoveryCore.ts` `"gets docs"` / `"get a doc"` in `b8f223aee` |
| `M3` | Medium | Developer-only paths (`AI-Agent-Workspace/...`, `tests/...`, `packages/*/src/...`, internal docs) linked from public docs | `open/deferred` | Revisit when packaging/publishing standalone docs |
| `M4` | Medium | Internal identifiers and undefined jargon (`leftOutRecord`, `parseLiveDoc`, `DRAWN_FILES`, `Format 4`, `estate`) in user guides | `open/deferred` | Plain-English guide pass pending |
| `M5` | Medium | Cross-doc mismatches: install scripts (`PowerShell` vs. `PowerShell and C#`, `fsevents`), Node version (`22` vs. `26`, missing `.nvmrc`) | `resolved` | `README.md#L161` and `SECURITY.md#L76` fixed in `986bbf595`; `fsevents`, `.nvmrc`, and `target: "node26"` resolved in `2e739c36c` |
| `M6` | Medium | Cannot identify build version (`0.0.0` everywhere; scanner HTML carries no version or build stamp) | `open/deferred` | Deferred alongside `0.0.0` / `private: true` pre-release decision |
| `L1` | Low | `dist/cli/live-documentation.cjs` carries a dangling `sourceMappingURL` comment without a `.map` file | `resolved` | `2e739c36c` included `.map`; `8fcfaee79` no longer emits `.map` (no dangling `sourceMappingURL`) |
| `L2` | Low | `--help` and `cli-reference.md` disagree on repeatable `--from-stored-form`, `--pin internals:path`, `--use-found`, and `--stack` | `resolved` | Fixed in `2e739c36c` |
| `L3` | Low | `README.md` lists C among tree-sitter languages while the scanner embeds 8 grammars (C uses the C++ grammar) | `resolved` | Fixed in `2e739c36c` |
| `L4` | Low | `pack --help` and guides suggest `npx http-server`, which fetches from the network without devDependencies | `resolved` | Fixed in `2e739c36c` |
| `L5` | Low | `getting-started.md` lists Git as a prerequisite even though scanning works outside Git | `resolved` | Fixed in `2e739c36c` |
| `L6` | Low | `README.md` contained 26 Format-3 `?s=` links rejected by Format-4 `inspect --view` | `resolved` | Refreshed to Format 4 and guarded in `986bbf595` |

*Static scanner HTML verdict:* `dist/scanner/live-documentation-scanner.html` (`6,865,559 B`) passed static self-containment checks (single SHA-256-hashed script matching its CSP `<meta>`, `connect-src 'none'`, no external loads, no build-machine path leaks; not opened in a browser). Re-verified on `pack --single-file --read-only` and `pack --blank` in Part 1 of Opus 5.5's recheck.

## Adversarial security ledger (`SEC-1`–`SEC-9`, `INFO-1`–`INFO-2`)

Summary: `9` resolved, `2` resolved (Windows CI pending). Initial fixes landed in `b8f223aee` (`8dd0ca01f` added the `SEC-6` follow-up); subsequent bypasses and gaps found by Opus 5.5 (`OPUS-1`–`OPUS-6`) are now closed in `8506d0ec7` (plus `13455a754`), with full `safe:commit` passing on `13455a754`.

| ID | Severity | Verification | Summary | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| `SEC-1` | Critical (if confirmed) | Hypothesis (Windows only) | Bare `"git"` spawn in `gitRunner.ts` could run a planted `git.exe` inside the scanned folder on Windows | `resolved (Windows CI pending)` | Fixed in `b8f223aee` (`scan` held across all 5 `PATH` variants); `scan history` bypass (`OPUS-1`) closed in `8506d0ec7` (`safe:commit` green on `13455a754`; Windows CI pending) |
| `SEC-2` | High | Verified | In-repo symlink (e.g. `docs/settings.md -> ../.env`) leaks left-out file content into scan, cache, and `explorer-data.json` | `resolved` | Fixed in `b8f223aee` (plain and git fixtures held); `--leave-out` `pack` gap (`OPUS-5`) closed in `8506d0ec7` (`safe:commit` green on `13455a754`) |
| `SEC-3` | Medium | Verified | Absolute `root` in `.live-documentation.config.json` writes `scan.fpk` outside the scanned folder | `resolved` | Fixed in `b8f223aee` to match [SECURITY.md](../../../../../../../SECURITY.md#L34-L36); output subfolder symlink bypass (`OPUS-2`) closed in `8506d0ec7` (`safe:commit` green on `13455a754`) |
| `SEC-4` | Medium | Verified | Unescaped ANSI/control bytes in filenames reach stdout during `scan` | `resolved` | Fixed in `b8f223aee`; remaining CLI/JSON terminal-escape gaps (`OPUS-6`) closed in `8506d0ec7` plus compact-JSON follow-up `13455a754` (`safe:commit` green on `13455a754`) |
| `SEC-5` | Medium | Resolution verified | Planted `.git` file (`gitdir: /other/repo/.git`) points `history` at another repository on disk | `resolved (Windows CI pending)` | Fixed in `b8f223aee` (also refuses outer `--separate-git-dir` workspaces); symlinks/`alternates` inside `.git/` (`OPUS-3`) closed in `8506d0ec7` (`safe:commit` green on `13455a754`; Windows CI pending) |
| `SEC-6` | Low | By reading | Pre-publication history check (`publishedCopy.ts#L331-L344`) inspects only the last step, not earlier steps | `resolved` | Fixed in `b8f223aee` plus `8dd0ca01f` (historical `docLink`-only follow-up; `safe:commit` green on `13455a754`). Distinct from Opus 5.5's Part 2 `"SEC-6"` label (`OPUS-2`). |
| `SEC-7` | Low | Verified | Network verification `grep` in `SECURITY.md:60-64` returns 13 hits (9 in dev scripts) and omits several network APIs | `resolved` | Fixed in `b8f223aee` (`safe:commit` green on `13455a754`) |
| `SEC-8` | Low | Verified | Unused production dependencies: `ignore` has zero imports; `glob` is only a type import in `gitIgnored.ts#L46` | `resolved` | Fixed in `b8f223aee`; `package-lock.json` updated offline (`+9/-4`), with `ignore@7.0.5` remaining dev-only via `@typescript-eslint/eslint-plugin` (`safe:commit` green on `13455a754`) |
| `SEC-9` | Low | By reading | `"No other part starts Git"` test matches only literal `"git"` directly; `gitUtils.ts#L361-L392` retains a generic command branch | `resolved` | Fixed in `b8f223aee` (`safe:commit` green on `13455a754`) |
| `INFO-1` | Info | By reading | `SECURITY.md#L7` CSP wording says it refuses every request; a `<meta>` CSP cannot stop navigation (no injection found in sampled sinks) | `resolved` | Clarified in `b8f223aee` (`safe:commit` green on `13455a754`) |
| `INFO-2` | Info | By reading | Non-string `root` or `glob` in config reaches `.trim()` (`liveDocumentationConfig.ts#L345`) and throws | `resolved` | Fixed in `b8f223aee` (re-verified in Part 2 of Opus 5.5 recheck; `safe:commit` green on `13455a754`) |

## Re-verification findings (`OPUS-1`–`OPUS-9`)

Summary: `7` resolved, `2` resolved (Windows CI pending). Source: [security-and-cli-reverification.md](security-and-cli-reverification.md) (base `25a5a3439`). All 9 items resolved in `8506d0ec7` (with compact-JSON follow-up in `13455a754`); full `safe:commit` passed on `13455a754` (`2,101` files linted, `447/447` test files, `6,542 passed | 40 expected fail | 1 skipped`).

| ID | Severity | Related | Verification | Summary | Status | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `OPUS-1` | Medium | `SEC-1` | Reproduced | `scan history` runs a planted `git` inside the scanned folder when `PATH` holds a workspace directory (e.g. `<repo>/node_modules/.bin` under `npm run`/`npx`) | `resolved (Windows CI pending)` | Fixed in `8506d0ec7` (`safe:commit` green on `13455a754`; Windows CI pending alongside `SEC-1`) |
| `OPUS-2` | Medium | `SEC-3` | Reproduced | Symlinks inside `.live-documentation/` (`cache -> outside`, `history -> outside`) let `scan` overwrite files and `scan history` recursively delete `history.json`, `history-words-old/`, and `*.partial` outside the folder | `resolved` | Fixed in `8506d0ec7` (labeled `SEC-6` in Opus's Part 2 table; `SECURITY.md#L34` updated; `safe:commit` green on `13455a754`) |
| `OPUS-3` | Medium-Low | `SEC-5` | Reproduced | Real `.git/` folder with symlinks (`objects`, `refs`) into another repository or `.git/objects/info/alternates` lets `scan history` import that repository's commits, authors, and symbols | `resolved (Windows CI pending)` | Fixed in `8506d0ec7` (`safe:commit` green on `13455a754`; Windows CI pending alongside `SEC-5`) |
| `OPUS-4` | Medium | Part 3 (new) | Reproduced | `pack --from-stored-form` (without `--workspace`) trusts `scan.head.root` inside a `.fpk` and walks up from the `.fpk` path (e.g. `~/Downloads/scan.fpk` bundles `~/.ssh/id_rsa`) | `resolved` | Fixed in `8506d0ec7` (`safe:commit` green on `13455a754`) |
| `OPUS-5` | Low | `SEC-2` | Reproduced | `pack` carries documents excluded via `--leave-out` (rather than `.gitignore`) into the share HTML, including through symlinks | `resolved` | Fixed in `8506d0ec7` (`safe:commit` green on `13455a754`) |
| `OPUS-6` | Low | `SEC-4` | Reproduced | Terminal-escape bypasses: raw `ESC` in `inspect --at`/`--between` text; raw `\n`/`U+2028` in `inspect --groups`/`--reachable` and `export` refusal; raw `U+009B`/`DEL`/`U+202E`/`U+2028` in JSON and `scan board` errors | `resolved` | Fixed in `8506d0ec7`, plus compact-JSON `undefined` → `0` follow-up in `13455a754` (`safe:commit` green on `13455a754`) |
| `OPUS-7` | Info | Part 1 | Reproduced | Lone copy of `live-documentation.cjs` running `scan --no-cache` over `.py` prints a clear missing-`assets` error and exits `1`, but writes a `261 B` `scan.fpk` with `a.py` unmapped first | `resolved` | Fixed in `8506d0ec7` (`safe:commit` green on `13455a754`) |
| `OPUS-8` | Info | Part 3 | Reproduced | `pack --board` accepted a board that `scan board` rejects as unparseable | `resolved` | Fixed in `8506d0ec7` (`safe:commit` green on `13455a754`) |
| `OPUS-9` | Info | Part 3 | Isolated regex only | Cubic regex `csharp.ts:930` (`/^("{3,})([\s\S]*?)\1$/u`, `70 s` at 16k chars in isolation; ~20 quadratic across `aspnet.ts:31`, `markdown.ts:55`, `dotnetXml.ts:67`, `fileDescription.ts:267`) | `resolved` | `8506d0ec7` replaced `csharp.ts:930`'s cubic regex with an exact `O(n)` quote-count check; the ~20 quadratic patterns remain noted as not reproduced end-to-end (`SECURITY.md` notes scans have no per-file time limit) |

*Additional deferred observations (`open/deferred`):*
- **`INFO` — `rewriteSvgIds` duplication (`open/deferred`):** Two separate implementations exist (`packages/explorer/src/client/print-map.ts:275-300` vs. `packages/explorer/src/client/views/worldMap/controller.ts:436-459`), and `controller.ts`'s `\bid=` / `\bhref=` patterns also match `data-id=` / `data-pin-id=` and `<text>` content. No security impact, but duplicates one job.
- **`LOW (availability)` — `framing.ts:493-509` (`open/deferred`):** One bidi control character anywhere in a path, or a root-level name like `a:b.ts` / `file:x.ts`, aborts the entire scan instead of leaving out that single file.

*Other Part 3 checks:* `historyPack.ts` (`120` seeded mutations × `2` commands: `231` clean refusals, `9` exit `0`, `0` crashes/timeouts); `inspect`, `link`, and `board` (`__proto__`/`constructor`/`toString`, `From: ../../../etc`, `javascript:`/control-char links, and a `5 MB` `ld:` bomb all clean; `From: /etc` normalizes to in-workspace `etc`).
