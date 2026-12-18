# Security and standalone-CLI re-verification (2026-12-18)

- **Date:** 2026-12-18
- **Model:** Claude Opus 5.5 (`xhigh`, read-only external CLI, zero-Memory, `22m42s`, exit `0`, empty stderr)
- **Role contracts:** [security-auditor.md](../../../../../../Roles/security-auditor.md) and [blind-verifier.md](../../../../../../Roles/blind-verifier.md)
- **Base commit:** `25a5a3439` (`56850c0dd` landed mid-audit and touched only `far-zoom-overlay.ts` files, so all findings stand)
- **Isolation scope:** Isolated `dist/cli/` copy under `/tmp/ld-opus-sec-20261218/` (Part 1 run with `env -i`; scratch folder deleted by auditor)
- **Outcome:** Part 1 standalone `dist/cli/` **9/9 PASS**; Parts 2–3 **FAIL — NEW FINDINGS** (`4` reproduced MEDIUM: `scan history` `git` `PATH` bypass, `.live-documentation/{cache,history}` subfolder symlinks, symlinks/`alternates` inside `.git/`, and `pack --from-stored-form` trusting `scan.head.root` to read `~/.ssh/id_rsa`; plus `5` LOW/INFO and `2` additional deferred observations).
- **Record:** [2026-12-18.1.record.md](../../2026-12-18.1.record.md)
- **Status ledger:** [README.md](README.md)
- **Archived from:** `/tmp/ld-audit-out/opus-recheck-report.md` (`11,839 B`, `71` lines, zero Markdown links and zero fenced code blocks; preserved byte-for-byte verbatim below `---`).

> **Archival note on label `"SEC-6"` in Part 2:** The report's Part 2 table labels its output-subfolder symlink check `SEC-6` (its own split of `SEC-3`, tracked as `OPUS-2` in [README.md](README.md)). That is distinct from Fable 5.2's `SEC-6` in [security-audit.md](security-audit.md) (pre-publication history check across earlier steps).

---

# Live Documentation security and standalone-CLI re-verification (`25a5a3439`, `dist/cli` built 01:25)

**Verdict: FAIL — NEW FINDINGS.** I found 4 medium-severity problems, all reproduced against the isolated `dist/cli` copy:
1. `scan history` runs a `git` planted inside the scanned folder.
2. Links inside the output folder let `scan` and `scan history` write and delete outside the scanned folder.
3. A `.git` folder that holds links into another repository lets history import that repository's commits.
4. A downloaded `.fpk` can make `pack` put files from around it (for example `~/.ssh/id_rsa`) into a share.

There are also several low and info items. The standalone CLI packaging itself passes.

During the audit `HEAD` moved to `56850c0dd` (01:41, made by someone else). It touches only the far-zoom overlay files, so the findings stand.

## Part 1 — Standalone `dist/cli/` (run outside the checkout with `env -i`)

| Check | Result | Evidence |
|---|---|---|
| Renamed `inspect.cjs` | PASS (reproduced) | `--help` prints the 5-verb router (exit 0); `--version` prints `0.0.0` (exit 0) |
| `--internal-history-worker /tmp /tmp` without IPC | PASS (reproduced) | `Unknown command "--internal-history-worker"`, exit 1 (`bin.ts:153`) |
| Lone copy, `pack --blank` | PASS (reproduced) | `missing required sibling "assets" directory at …/lone/assets`, exit 1, nothing written |
| Lone copy, `scan --no-cache` over a `.py` | PASS / INFO (reproduced) | Same clear message, exit 1. A 261-byte `scan.fpk` with `a.py` unmapped is still written first. |
| `scan`, `inspect --from/--to`, `link --view-code`, `export --file` | PASS (reproduced) | All exit 0 |
| `pack --single-file map.html --read-only` and `pack --blank` | PASS (reproduced) | One CSP `<meta>` each. Its `sha256-XtwK…` / `sha256-Y4u8…` matches the only executable `<script>`. `connect-src 'none'`. 0 external `src`/`href`/`url()`/`@import`. 0 hits for `/workspaces/`, `/home/`, `/tmp/ld-opus` |
| `pack` default output | PASS (reproduced) | Written to `/tmp/…/work/dist/explorer/`; nothing beside `cli/` |
| Production install scripts | PASS (reproduced) | `npm ls --omit=dev`: 0 of 33 packages have one. In the lockfile, `esbuild` and 26 `@esbuild/*` are `dev`, and all 5 `hasInstallScript` entries are dev. |
| `"files"` and the clean-bundle check | PASS (reproduced) | `npm pack --dry-run` lists 42 files: `dist/cli/**`, LICENSE, README, SECURITY, `package.json`, 4 `docs/guides`. The bundle's only non-builtin requires are the 3 listed `require.resolve`s. No esbuild, jszip, d3-force-3d or tsx code; no checkout paths. |

## Part 2 — Re-test of the earlier fixes

`SEC-6` is my own split of item 3: links *inside* the output folder.

| Fix | Status | Proof |
|---|---|---|
| **SEC-1** Bare `git` / `PATH` | `scan` HOLDING; **`scan history` BYPASSED** (reproduced) | For `scan`, all 5 `PATH` variants ran the planted `git` 0 times: empty segment, `.`, a linked `PATH` folder pointing into the workspace, `PATH=<ws>`, `PATH=<ws>/bin`. For `scan history`, the last three each ran it **18 times** (`read-tree`, `ls-tree`, `cat-file --batch`, `ls-files` in the workers), exit 0. **Cause (by reading):** `history/git.ts:371,376` pass only `cwd`, often the `.git` folder itself (`:271`), and never `workspaceRoot`. `gitRunner.ts:321-334` then shields only `<ws>/.git`, and workers shield only their scratch tree (`summarizeChange.ts:186`). **MEDIUM:** code runs whenever `PATH` holds a folder inside the scanned repo, e.g. `<repo>/node_modules/.bin` under `npm run`/`npx`. On Windows (by reading), `PATHEXT` is limited to `.exe`/`.com`, quotes are stripped only around a whole entry, and no shell is used. That part is fine, but the same history gap applies. |
| **SEC-2** Link leave-out | HOLDING, with one LOW gap (reproduced) | Plain and git fixtures (`docs/settings.md→../.env`, `docs/alias.ts→../private/secret.ts`, `docs/leak→../private`, chained `a.ts→b.ts→../private/secret.ts`, `docs/sub/link.md→../../.env`): each scan holds 3 files, and export, single-file, site and cache show 0 secret tokens. A `.gitignore` added after the scan gives `4 documents … left out by an ignore rule today`. A config-`exclude`d link to a git-ignored target is not carried, while the control `docs/control.md` is. **LOW gap:** if the targets are left out with `--leave-out` instead of `.gitignore`, `pack` carries `docs/settings.md`, `docs/sub/link.md`, `docs/leak/notes.md` and `docs/privnotes.md` whole, and `.env`'s token is in the HTML (`publishedCopy.ts:295-319` checks only ignore rules). SECURITY.md's advice to "name it in `bundleExclude`" covers only a folder that is in both `exclude` and the list, which doesn't apply here. |
| **SEC-3** Config `root` and types | HOLDING (reproduced) | Refused: `/tmp/…/esc`, `//server/share`, `\\server\share`, `C:\esc`, `C:esc`, `../esc`, `a/./../../esc`, `.`, `./`, `a\0b`, `root:123`, `root:["a"]`, `glob:[123]`, `exclude:"x"`, `[]`, `null`. `{"__proto__":{"root":"../esc"}}` and `archetypeOverrides.__proto__` are harmless. No `esc/` was ever created. |
| **SEC-6** Output folder reached through a link | `.live-documentation→outside` HOLDING; **subfolder links BYPASSED** (reproduced) | Links on the files `scan.fpk`, `cache/extraction-v1.json` and `cache/.gitignore` are not written through. But `cache→outside`: `scan` wrote `.gitignore` and `extraction-v1.json` there, **overwriting** an existing `extraction-v1.json`. It did this right after printing `1 link leads out of the folder and was not followed: .live-documentation/cache`. And `history→outside`: `scan history` wrote 6 entries there and **deleted** `history.json`, `history-words-old/` (recursively) and `deep/nested/important.partial` (`computeHistory.ts:589-598` sweeps `*.partial` recursively; also `:1367-1373`, `:638-656`). **MEDIUM:** a relative link committed in the repo, such as `history→../../..`, can sweep every `*.partial` file under the user's home. |
| **SEC-4** Terminal escapes | HOLDING for `scan`, `lint`, `leave-out`, `link`, `export --file`, `pack`, board text, and `inspect --from/--stops/--held/--communities` text; **BYPASSED elsewhere** (reproduced) | (a) **Raw ESC:** every `inspect --at` / `--between` text mode prints history paths unescaped. `od` shows `b 033 [ 3 1 m . t s`. `inspect/history.ts:362-382` and its sibling emitters contain no escaping call at all. (b) **Raw `\n` and U+2028:** `inspect --groups` and `--reachable` print `src/n` and then a forged line `FAKE LINE.ts` (`inspect/emit.ts:44` uses `sanitizeTerminalText`, which keeps `\n`; U+2028 is missing from `cli.ts:24`). Export's refusal text does the same (`export-markdown.ts:170-174`). (c) **Raw U+009B, DEL, U+202E, U+2028 in JSON:** plain `JSON.stringify` in `inspect --groups/--communities/--reachable --json` (`emit.ts:583,645,523`), `inspect --at/--between --json` with commit author and subject (`history.ts:115,359`), `scan board --json` (`board.ts:210`), and the `scan board` parse error (`board.ts:193`). LOW. |
| **SEC-5** Planted `.git` | The brief's 4 variants HOLDING; **links inside `.git` BYPASSED** (reproduced) | Refused by both `scan` and `history`: `gitdir: /workspaces/Live-Documentation/.git` ("does not belong to a linked worktree"), a linked `.git`, `.git/commondir→victim`, and a fake worktree outside `<commonDir>/worktrees`. **Bypass:** a real `.git/` folder whose `objects` and `refs` are links into another repo (with `HEAD` = `ref: refs/heads/main`), or `.git/objects/info/alternates` plus a known commit id. `scan history` exits 0, and `inspect --at` shows `"author": "VictimName"`, `"subject": "SECRET-COMMIT-MESSAGE merger with acme"` and the file `secret/topsecret-plan.ts#apiKeyName`. No matching working files are needed; the head check just says "skipped". `pack --history all --single-file` embeds it ("with their authors' names"). `gitRunner.ts:442-457` checks only `commondir`. **MEDIUM-LOW.** |

## Part 3 — Surfaces not tested before

**New MEDIUM (reproduced): `pack` trusts the root recorded inside a `.fpk`.** `inferWorkspaceFromStoredForm` (`visualize-static.ts:232-249`) takes `scan.head.root` from the file and walks up from where the file sits.
- An attacker scans their own folder with `{"root":"Downloads","archetypeOverrides":{".ssh/id_rsa":"document"}}`.
- The victim saves the result as `~/Downloads/scan.fpk` and runs `pack --from-stored-form ~/Downloads/scan.fpk --single-file share.html --read-only`, without `--workspace`.
- `pack` reports `Bundled 2 documents`; the bundled keys are `.ssh/id_rsa` and `notes.md`, and `VICTIM-PRIVATE-KEY` is in the HTML.

**LOW, availability (reproduced): one odd filename aborts the whole scan.** One bidi control anywhere in a path, or a root-level name like `a:b.ts` or `file:x.ts`, stops the scan with `live-documentation scan failed: a path "b\u202etxt.exe.ts" is not a relative path`, exit 1. The cause is `stored-form/src/framing.ts:493-509`: `isAbsolute` treats `x:` and `file:` as absolute, and the check rejects the whole scan instead of leaving the one file out.

1. **SVG `<defs>` namespacing: INFO, no security impact** (by reading, plus a copy of the function run in scratch).
   - `rewriteSvgIds` (`worldMap/controller.ts:436-459`) uses `\bid="` and `\bhref="`. Those also match `data-id=` / `data-pin-id=` attributes (`data-pin-id` is used at `:4511,4532`) and text inside `<text>` elements.
   - Observed output: `<text>id="world-print-g1" url(#world-print-g1)</text>`, so a label containing `id="…"` or `url(#…)` gets altered in print.
   - There are two separate implementations of this one job (`print-map.ts:275-300` and `controller.ts:436`), which AGENTS.md says should be one.
2. **`inspect`, `link` and `board`: no further real findings** (reproduced).
   - Things named `__proto__`, `constructor` and `toString` cause no prototype pollution (`({}).kind` stays `undefined`).
   - `From: ../../../etc` is refused as "outside the workspace"; `From: /etc` becomes the in-workspace `etc`.
   - `javascript:` links and links with control characters are refused when the board is parsed.
   - A 5,736-character `ld:` code that would expand to 5 MB is refused in 0.4 s ("This link is too large to read.", exit 1).
   - INFO: `pack --board` accepted a board that `scan board` rejects as unparseable.
3. **`historyPack.ts`: none found** (reproduced).
   - 120 seeded mutations of `history.fpk`, each run through `inspect --at … --reachable --json` and `pack --history all`.
   - 231 runs ended in clean refusals (SHA, frame or inflate-limit messages) and 9 exited 0. There were 0 crashes, 0 uncaught TypeError/RangeError and 0 timeouts.
   - Reading `historicalDocLinkTargetsOnly` turned up no type or logic fault.
4. **ReDoS: none reproduced end-to-end.**
   - I timed all 946 regexes in engine `live-docs/`, `tooling/` and `stored-form/` against 41 pathological input patterns.
   - In isolation, one is cubic: `csharp.ts:930` `/^("{3,})([\s\S]*?)\1$/u` took 1.2 s at 4k characters, 8.9 s at 8k and 70 s at 16k. About 20 are quadratic, e.g. `aspnet.ts:31`, `markdown.ts:55`, `dotnetXml.ts:67`, `fileDescription.ts:267`: roughly 0.2–1 s at 16k characters.
   - End to end, every scan finished in 0.5–1.0 s: C# files with an unterminated raw string of 4k/8k/16k quotes, a `.md` line of 200k tabs, and a `.ps1` line of 200k spaces.
   - Reaching `csharp.ts:930` through the C# parser remains a hypothesis. SECURITY.md already says a scan has no time limit per file.

## Cleanup
- `/tmp/ld-opus-sec-20261218/` is deleted (`ls`: No such file or directory). No temp folders from this audit remain. The other `/tmp/live-docs-*` folders predate it and were left alone.
- `git status` in the checkout is clean (`nothing to commit, working tree clean`). I edited no files there and ran no git commands that change anything.
