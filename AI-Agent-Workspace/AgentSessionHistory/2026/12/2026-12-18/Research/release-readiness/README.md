# Release-readiness audits (2026-12-18)

- **Date:** 2026-12-18
- **Record:** [2026-12-18.1.record.md](../../2026-12-18.1.record.md)
- **Reports archived verbatim (with archival headers):**
  1. [cold-start-onboarding-audit.md](cold-start-onboarding-audit.md) — Claude Opus 5.5 (`xhigh`, zero-Memory, isolated `/tmp/ld-stranger-20261218/` 15-file bundle, base `dfc3e5ba8`).
  2. [security-audit.md](security-audit.md) — Claude Fable 5.2 (`xhigh`, zero-Memory, read-only repo + synthetic `/tmp/ld-fable-poc/` runs, `23,860` `.fpk` mutations fuzzed with `0` crashes/hangs, base `dfc3e5ba8` → `986bbf595`).

Both runs exited `0` with empty stderr, edited no repository files, and deleted their temporary scratch folders. Three commits on `day/2026-12-18` have since landed against these findings:

- `986bbf595` — *Fix Windows test helpers, refresh README Format 4 links, and guard explorer state links* (landed after both audits began).
- `2e739c36c` — *Harden CLI entry, default output paths, package manifests, and user guides* (also refreshed `docs/design-system/interaction-and-accessibility.md` and `docs/parity.md`).
- `b8f223aee` — *Harden git resolution, symlink leave-out, config roots, terminal output, and dependencies* (verified on Linux with targeted tests and `npm run build` exiting `0`; full `safe:commit` pending; `SEC-1` and `SEC-5` also await Windows CI).

## Cold-start onboarding and packaging ledger (`B1–B2`, `H1–H7`, `M1–M6`, `L1–L6`)

Summary: `14` resolved, `2` partial, `1` queued, `4` open/deferred.

| ID | Severity | Summary | Status | Notes |
| --- | --- | --- | --- | --- |
| `B1` | Blocker | Compiled CLI (`dist/cli/live-documentation.cjs`) fails outside a checkout with `MODULE_NOT_FOUND` on workspace packages and `lz-string` | `queued` | Option B (`dist/cli/live-documentation.cjs` + `dist/cli/assets/{grammars/*.wasm.gz,explorer/*,scanner/*}`, zero runtime `esbuild`) accepted in principle; must keep blank-copy invariant and single pre-built template |
| `B2` | Blocker | No installable package: missing `"files"` and `"dependencies"`, root `npm pack` fails (`ERR_OUT_OF_RANGE`), `0.0.0` / `private: true` | `partial` | `2e739c36c` added root `"files"` (`npm pack --dry-run` now 11 files / 4.0 MB); `0.0.0` and `private: true` stay deferred to the owner |
| `H1` | High | Docs disagree on what is ignored outside Git and whether Git runs inside nested repositories | `resolved` | `README.md#L51` updated in `986bbf595`; `docs/guides/` aligned in `2e739c36c` |
| `H2` | High | `pack` / `pack --blank` default outputs resolve from `__dirname` instead of `process.cwd()` | `resolved` | Fixed in `2e739c36c` |
| `H3` | High | Renamed CLI exits `0` with no output (or runs a subcommand if named `inspect.cjs`) | `resolved` | Fixed in `2e739c36c` |
| `H4` | High | Two CLIs documented; `README.md` and guides cover only `npm run` clone scripts | `open/deferred` | Partially addressed in `986bbf595` (`README.md#L47` introduces `dist/cli/live-documentation.cjs`); guides still lead with `npm run` aliases |
| `H5` | High | World Map `board.md` format undocumented in shipped guides (missing `../architecture/boards.md`) | `resolved` | Added 2-system `board.md` example in `2e739c36c` |
| `H6` | High | No CI/CD or Teams quick-start for sharing a single-file HTML map | `resolved` | Added CI snippet with Teams native-preview note in `2e739c36c` (**archival correction:** Teams *does* preview raw HTML natively per [2026-12-16 Turn 19](../../../2026-12-16/2026-12-16.1.record.md#turn-19-2026-12-16t150915z)) |
| `H7` | High | Workspace tarballs ship `*.test.*`, `tsbuildinfo`, grammar build sources, no `README`/`LICENSE`, and explorer omits client template/CSS/worker | `partial` | `2e739c36c` trimmed `*.test.*`, `tsbuildinfo`, and grammar build sources from workspace tarballs; explorer client delivery remains tied to `B1` |
| `M1` | Medium | CLI `--help` usage lines still cite `npm run`, `tsx scripts/...`, `build-scanner`, and internal repo paths/SHAs | `resolved` | Fixed in `2e739c36c` |
| `M2` | Medium | Stale Markdown-generation wording (`--glob`, `scan history --help`, `"gets docs"`, `SECURITY.md:7`) | `resolved` | `SECURITY.md#L7` fixed in `986bbf595`; CLI help in `2e739c36c`; `discoveryCore.ts` `"gets docs"` / `"get a doc"` in `b8f223aee` |
| `M3` | Medium | Developer-only paths (`AI-Agent-Workspace/...`, `tests/...`, `packages/*/src/...`, internal docs) linked from public docs | `open/deferred` | Revisit when packaging/publishing standalone docs |
| `M4` | Medium | Internal identifiers and undefined jargon (`leftOutRecord`, `parseLiveDoc`, `DRAWN_FILES`, `Format 4`, `estate`) in user guides | `open/deferred` | Plain-English guide pass pending |
| `M5` | Medium | Cross-doc mismatches: install scripts (`PowerShell` vs. `PowerShell and C#`, `fsevents`), Node version (`22` vs. `26`, missing `.nvmrc`) | `resolved` | `README.md#L161` and `SECURITY.md#L76` fixed in `986bbf595`; `fsevents`, `.nvmrc`, and `target: "node26"` resolved in `2e739c36c` |
| `M6` | Medium | Cannot identify build version (`0.0.0` everywhere; scanner HTML carries no version or build stamp) | `open/deferred` | Deferred alongside `0.0.0` / `private: true` pre-release decision |
| `L1` | Low | `dist/cli/live-documentation.cjs` carries a dangling `sourceMappingURL` comment without a `.map` file | `resolved` | `dist/cli` includes `.map` in `2e739c36c` |
| `L2` | Low | `--help` and `cli-reference.md` disagree on repeatable `--from-stored-form`, `--pin internals:path`, `--use-found`, and `--stack` | `resolved` | Fixed in `2e739c36c` |
| `L3` | Low | `README.md` lists C among tree-sitter languages while the scanner embeds 8 grammars (C uses the C++ grammar) | `resolved` | Fixed in `2e739c36c` |
| `L4` | Low | `pack --help` and guides suggest `npx http-server`, which fetches from the network without devDependencies | `resolved` | Fixed in `2e739c36c` |
| `L5` | Low | `getting-started.md` lists Git as a prerequisite even though scanning works outside Git | `resolved` | Fixed in `2e739c36c` |
| `L6` | Low | `README.md` contained 26 Format-3 `?s=` links rejected by Format-4 `inspect --view` | `resolved` | Refreshed to Format 4 and guarded in `986bbf595` |

*Static scanner HTML verdict:* `dist/scanner/live-documentation-scanner.html` (`6,865,559 B`) passed static self-containment checks (single SHA-256-hashed script matching its CSP `<meta>`, `connect-src 'none'`, no external loads, no build-machine path leaks; not opened in a browser).

## Adversarial security ledger (`SEC-1`–`SEC-9`, `INFO-1`–`INFO-2`)

Summary: `9` resolved, `2` resolved (Windows CI pending). All entries below landed in `b8f223aee` (Linux targeted tests + `npm run build` exited `0`; full `safe:commit` pending).

| ID | Severity | Verification | Summary | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| `SEC-1` | Critical (if confirmed) | Hypothesis (Windows only) | Bare `"git"` spawn in `gitRunner.ts` could run a planted `git.exe` inside the scanned folder on Windows | `resolved (Windows CI pending)` | Fixed in `b8f223aee` (Linux targeted tests + build; full `safe:commit` and Windows CI verification pending) |
| `SEC-2` | High | Verified | In-repo symlink (e.g. `docs/settings.md -> ../.env`) leaks left-out file content into scan, cache, and `explorer-data.json` | `resolved` | Fixed in `b8f223aee` (Linux targeted tests + build; full `safe:commit` pending) |
| `SEC-3` | Medium | Verified | Absolute `root` in `.live-documentation.config.json` writes `scan.fpk` outside the scanned folder | `resolved` | Fixed in `b8f223aee` to match [SECURITY.md](../../../../../../../SECURITY.md#L34-L36) (Linux targeted tests + build; full `safe:commit` pending) |
| `SEC-4` | Medium | Verified | Unescaped ANSI/control bytes in filenames reach stdout during `scan` | `resolved` | Fixed in `b8f223aee` (Linux targeted tests + build; full `safe:commit` pending) |
| `SEC-5` | Medium | Resolution verified | Planted `.git` file (`gitdir: /other/repo/.git`) points `history` at another repository on disk | `resolved (Windows CI pending)` | Fixed in `b8f223aee`; note this also refuses outer `--separate-git-dir` workspaces (Linux targeted tests + build; full `safe:commit` and Windows CI verification pending) |
| `SEC-6` | Low | By reading | Pre-publication history check (`publishedCopy.ts#L331-L344`) inspects only the last step, not earlier steps | `resolved` | Fixed in `b8f223aee` (Linux targeted tests + build; full `safe:commit` pending) |
| `SEC-7` | Low | Verified | Network verification `grep` in `SECURITY.md:60-64` returns 13 hits (9 in dev scripts) and omits several network APIs | `resolved` | Fixed in `b8f223aee` (Linux targeted tests + build; full `safe:commit` pending) |
| `SEC-8` | Low | Verified | Unused production dependencies: `ignore` has zero imports; `glob` is only a type import in `gitIgnored.ts#L46` | `resolved` | Fixed in `b8f223aee`; `package-lock.json` updated offline (`+9/-4`), with `ignore@7.0.5` remaining dev-only via `@typescript-eslint/eslint-plugin` (Linux targeted tests + build; full `safe:commit` pending) |
| `SEC-9` | Low | By reading | `"No other part starts Git"` test matches only literal `"git"` directly; `gitUtils.ts#L361-L392` retains a generic command branch | `resolved` | Fixed in `b8f223aee` (Linux targeted tests + build; full `safe:commit` pending) |
| `INFO-1` | Info | By reading | `SECURITY.md#L7` CSP wording says it refuses every request; a `<meta>` CSP cannot stop navigation (no injection found in sampled sinks) | `resolved` | Clarified in `b8f223aee` (Linux targeted tests + build; full `safe:commit` pending) |
| `INFO-2` | Info | By reading | Non-string `root` or `glob` in config reaches `.trim()` (`liveDocumentationConfig.ts#L345`) and throws | `resolved` | Fixed in `b8f223aee` (Linux targeted tests + build; full `safe:commit` pending) |
