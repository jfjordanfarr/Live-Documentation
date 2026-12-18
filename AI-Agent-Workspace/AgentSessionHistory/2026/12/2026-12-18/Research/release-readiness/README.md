# Release-readiness audits (2026-12-18)

- **Date:** 2026-12-18
- **Record:** [2026-12-18.1.record.md](../../2026-12-18.1.record.md)
- **Reports archived verbatim (with archival headers):**
  1. [cold-start-onboarding-audit.md](cold-start-onboarding-audit.md) — Claude Opus 5.5 (`xhigh`, zero-Memory, isolated `/tmp/ld-stranger-20261218/` 15-file bundle, base `dfc3e5ba8`).
  2. [security-audit.md](security-audit.md) — Claude Fable 5.2 (`xhigh`, zero-Memory, read-only repo + synthetic `/tmp/ld-fable-poc/` runs, `23,860` `.fpk` mutations fuzzed with `0` crashes/hangs, base `dfc3e5ba8` → `986bbf595`).

Commit `986bbf595` landed after both audits began (fixing `README.md` links/wording, `SECURITY.md` stale lines, `explorer-shell.md`, and Windows test helpers); items it already resolved or narrowed are noted below. Both runs exited `0` with empty stderr, edited no repository files, and deleted their temporary scratch folders.

## Cold-start onboarding and packaging ledger (`B1–B2`, `H1–H7`, `M1–M6`, `L1–L6`)

| ID | Severity | Summary | Status | Notes |
| --- | --- | --- | --- | --- |
| `B1` | Blocker | Compiled CLI (`dist/cli/live-documentation.cjs`) fails outside a checkout with `MODULE_NOT_FOUND` on workspace packages and `lz-string` | `queued` | Proposal-only task active with Systems Builder (truly standalone CLI and dropping runtime `esbuild`; must keep blank-copy invariant and single implementation) |
| `B2` | Blocker | No installable package: missing `"files"` and `"dependencies"`, root `npm pack` fails (`ERR_OUT_OF_RANGE`), `0.0.0` / `private: true` | `in progress` | Root `"files"` and workspace tarball cleanup with Systems Builder; `0.0.0` and `private: true` stay `open/deferred` until release |
| `H1` | High | Docs disagree on what is ignored outside Git and whether Git runs inside nested repositories | `in progress` | `README.md#L51` updated in `986bbf595`; `docs/guides/` (`cli-reference.md#L74-L75`) with Systems Builder |
| `H2` | High | `pack` / `pack --blank` default outputs resolve from `__dirname` instead of `process.cwd()` | `in progress` | With Systems Builder |
| `H3` | High | Renamed CLI exits `0` with no output (or runs a subcommand if named `inspect.cjs`) | `in progress` | With Systems Builder |
| `H4` | High | Two CLIs documented; `README.md` and guides cover only `npm run` clone scripts | `open/deferred` | Partially addressed in `986bbf595` (`README.md#L47` introduces `dist/cli/live-documentation.cjs`); guides still lead with `npm run` aliases |
| `H5` | High | World Map `board.md` format undocumented in shipped guides (missing `../architecture/boards.md`) | `in progress` | Adding minimal 2-system `board.md` example to `docs/guides/` (Systems Builder) |
| `H6` | High | No CI/CD or Teams quick-start for sharing a single-file HTML map | `in progress` | Adding CI snippet (Systems Builder); **archival correction:** Teams *does* preview raw HTML natively ([2026-12-16 Turn 19](../../../2026-12-16/2026-12-16.1.record.md#turn-19-2026-12-16t150915z)) |
| `H7` | High | Workspace tarballs ship `*.test.*`, `tsbuildinfo`, grammar build sources, no `README`/`LICENSE`, and explorer omits client template/CSS/worker | `in progress` | Workspace tarball cleanup with Systems Builder (client bundle delivery tied to `B1`) |
| `M1` | Medium | CLI `--help` usage lines still cite `npm run`, `tsx scripts/...`, `build-scanner`, and internal repo paths/SHAs | `in progress` | With Systems Builder |
| `M2` | Medium | Stale Markdown-generation wording (`--glob`, `scan history --help`, `"gets docs"`, `SECURITY.md:7`) | `in progress` | `SECURITY.md#L7` fixed in `986bbf595`; CLI help and `"gets docs"` with Systems Builder |
| `M3` | Medium | Developer-only paths (`AI-Agent-Workspace/...`, `tests/...`, `packages/*/src/...`, internal docs) linked from public docs | `open/deferred` | Revisit when packaging/publishing standalone docs |
| `M4` | Medium | Internal identifiers and undefined jargon (`leftOutRecord`, `parseLiveDoc`, `DRAWN_FILES`, `Format 4`, `estate`) in user guides | `open/deferred` | Plain-English guide pass pending |
| `M5` | Medium | Cross-doc mismatches: install scripts (`PowerShell` vs. `PowerShell and C#`, `fsevents`), Node version (`22` vs. `26`, missing `.nvmrc`) | `open/deferred` | Mostly fixed in `986bbf595` (`README.md#L161`, `SECURITY.md#L76`); `fsevents` note and `getting-started.md` `.nvmrc` reference remain |
| `M6` | Medium | Cannot identify build version (`0.0.0` everywhere; scanner HTML carries no version or build stamp) | `open/deferred` | Deferred alongside `0.0.0` / `private: true` pre-release decision |
| `L1` | Low | `dist/cli/live-documentation.cjs` carries a dangling `sourceMappingURL` comment without a `.map` file | `in progress` | With Systems Builder |
| `L2` | Low | `--help` and `cli-reference.md` disagree on repeatable `--from-stored-form`, `--pin internals:path`, `--use-found`, and `--stack` | `in progress` | With Systems Builder |
| `L3` | Low | `README.md` lists C among tree-sitter languages while the scanner embeds 8 grammars (C uses the C++ grammar) | `in progress` | Updating `README.md#L118` grammar note (Systems Builder) |
| `L4` | Low | `pack --help` and guides suggest `npx http-server`, which fetches from the network without devDependencies | `open/deferred` | Recommend offline-friendly serving options when updating guides |
| `L5` | Low | `getting-started.md` lists Git as a prerequisite even though scanning works outside Git | `open/deferred` | Mark Git as optional (needed only for history and `--changed`) |
| `L6` | Low | `README.md` contained 26 Format-3 `?s=` links rejected by Format-4 `inspect --view` | `resolved` | Refreshed to Format 4 and guarded in `986bbf595` |

*Static scanner HTML verdict:* `dist/scanner/live-documentation-scanner.html` (`6,865,559 B`) passed static self-containment checks (single SHA-256-hashed script matching its CSP `<meta>`, `connect-src 'none'`, no external loads, no build-machine path leaks; not opened in a browser).

## Adversarial security ledger (`SEC-1`–`SEC-9`, `INFO-1`–`INFO-2`)

| ID | Severity | Verification | Summary | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| `SEC-1` | Critical (if confirmed) | Hypothesis (Windows only) | Bare `"git"` spawn in `gitRunner.ts` could run a planted `git.exe` inside the scanned folder on Windows | `queued` | Confirm on Windows CI lane; resolve `git` once to an absolute path from `PATH` outside the scanned folder |
| `SEC-2` | High | Verified | In-repo symlink (e.g. `docs/settings.md -> ../.env`) leaks left-out file content into scan, cache, and `explorer-data.json` | `queued` | Apply leave-out checks to the resolved target's workspace path as well as the link's own path in discovery and `gatherDocuments` |
| `SEC-3` | Medium | Verified | Absolute `root` in `.live-documentation.config.json` writes `scan.fpk` outside the scanned folder | `queued` | Violates [SECURITY.md](../../../../../../../SECURITY.md#L32-L34); refuse absolute/climbing `root` in normalization and delete the absolute branch of `storedFormPath` |
| `SEC-4` | Medium | Verified | Unescaped ANSI/control bytes in filenames reach stdout during `scan` | `queued` | Escape C0/C1 and bidirectional control characters in scan-derived CLI output via one helper |
| `SEC-5` | Medium | Resolution verified | Planted `.git` file (`gitdir: /other/repo/.git`) points `history` at another repository on disk | `queued` | Accept an external Git store only when `<store>/gitdir` points back to this folder's `.git` |
| `SEC-6` | Low | By reading | Pre-publication history check (`publishedCopy.ts#L331-L344`) inspects only the last step, not earlier steps | `queued` | Check the pack's full path table (`reader.paths`) |
| `SEC-7` | Low | Verified | Network verification `grep` in `SECURITY.md:60-64` returns 13 hits (9 in dev scripts) and omits several network APIs | `queued` | Product code itself is clean; scope command to `packages/*/src` and `scripts/live-documentation` and widen pattern |
| `SEC-8` | Low | Verified | Unused production dependencies: `ignore` has zero imports; `glob` is only a type import in `gitIgnored.ts#L46` | `queued` | Drop `ignore`, remove `glob` from `engine`/`generator` runtime deps (root `package.json#L106` already holds `glob` in `devDependencies`), replace type import, update `SECURITY.md` |
| `SEC-9` | Low | By reading | `"No other part starts Git"` test matches only literal `"git"` directly; `gitUtils.ts#L361-L392` retains a generic command branch | `queued` | Delete unused generic branch and guard which modules import `node:child_process` |
| `INFO-1` | Info | By reading | `SECURITY.md#L7` CSP wording says it refuses every request; a `<meta>` CSP cannot stop navigation (no injection found in sampled sinks) | `open/deferred` | Clarify wording alongside `SEC-7` / `SEC-8` |
| `INFO-2` | Info | By reading | Non-string `root` or `glob` in config reaches `.trim()` (`liveDocumentationConfig.ts#L345`) and throws | `open/deferred` | Validate type cleanly when tightening `SEC-3` |
