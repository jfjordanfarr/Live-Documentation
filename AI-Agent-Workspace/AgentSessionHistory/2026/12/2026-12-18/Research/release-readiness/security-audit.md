# Adversarial security audit (2026-12-18)

- **Date:** 2026-12-18
- **Model:** Claude Fable 5.2 (`xhigh`, read-only external CLI, zero-Memory)
- **Role contract:** [security-auditor.md](../../../../../../Roles/security-auditor.md)
- **Base commit:** `dfc3e5ba8` → `986bbf595` (landed mid-audit; cited `SECURITY.md` lines are at `986bbf595`, and the built CLI inspected was `dist/cli/live-documentation.cjs` from 2026-12-17)
- **Scope & fuzzing:** Read-only, zero-Memory on Linux; `23,860` `.fpk` mutations fuzzed (`22,360` `scan.fpk` + `1,500` `history.fpk`, `0` crashes or hangs); synthetic proof-of-concept folders in `/tmp/ld-fable-poc/` deleted by auditor. Windows and git-backed variants were not executed.
- **Record:** [2026-12-18.1.record.md](../../2026-12-18.1.record.md)
- **Status ledger:** [README.md](README.md)
- **Archived from:** `/tmp/ld-audit-out/fable-report.md` (`10,905 B`, `111 L`; verbatim body preserved below `---`)

> **Archival note on minor line offsets (verified at `986bbf595`):** In finding 8, `packages/engine/package.json` lists `"glob"` at `#L37` (cited `#L31`) and `"ignore"` at `#L38` (cited `#L32`), and `packages/generator/package.json` lists `"glob"` at `#L51` (cited `#L49`); root `package.json#L106` already lists `"glob"` under `devDependencies`. The original body below is kept verbatim.

---

# Security audit — Live Documentation

**Three flaws were reproduced on synthetic folders, and one Windows-only code-execution path is unverified.** Everything was read-only; proof-of-concept folders lived in `/tmp/ld-fable-poc/` and are deleted. `git status` is clean. Commit `986bbf595` landed mid-audit; `SECURITY.md` lines below are at that commit, and no cited product file changed.

Reproductions used the built CLI (`dist/cli/live-documentation.cjs`, built Dec 17) on folders outside any repository, since I ran no `git init`.

## CRITICAL if confirmed — hypothesis, not run (Windows only)

**1. A `git.exe` inside the scanned folder would be run.**
- **Where:** `packages/engine/src/tooling/gitRunner.ts#L202`, `#L209`, `#L222` start `"git"` by bare name.
  - Scanned folder as working directory: `packages/engine/src/live-docs/gitUtils.ts#L121`, `#L256`; `packages/engine/src/live-docs/history/git.ts#L101`, `#L359`, `#L364`.
  - Written tree of a commit as working directory: `packages/generator/src/history/summarizeChange.ts#L185`.
  - `packages/engine/src/tooling/gitIgnored.ts#L188`, `#L286`, `#L360`, `#L366` pass no working directory, so they hit whenever the person runs the command from inside the folder.
- **Vector:** On Windows, Node's process starter looks for a bare command name in the working directory before `PATH`. This rests on my recollection of libuv's search order; I could not test it on Linux. A cloned repository can track a file named `git.exe`.
- **Reproducer for the Windows CI lane:** copy `node.exe` to `<folder>\git.exe`, add any `.git`, run `live-documentation scan` from inside. If the "git could not be asked" reason carries Node's "Cannot find module … rev-parse", the planted binary ran.
- **Violated claim:** `SECURITY.md:11-13`, "read, never run".
- **Fix:** resolve git once to an absolute path from `PATH` entries that lie outside the scanned folder, and start that path in all three runner functions.

## HIGH — verified

**2. A left-out file's content is read through a symbolic link inside the folder.**
- **Where:** `packages/engine/src/tooling/nodeHost.ts#L124-L136` lists a link whenever its real target is inside the folder. `packages/engine/src/live-docs/discoveryCore.ts#L628` and `#L856-L866` judge leave-out by the link's own name. `packages/explorer/src/shared/publishedCopy.ts#L305-L309` does the same when bundling whole documents.
- **Vector:** A repository commits `docs/settings.md -> ../.env`; the victim's ignored local file is read under the link's name.
- **Reproduced:**
  - `.gitignore` held `secret.md`, `.env`, `private/`; links were `docs/notes.md`, `docs/settings.md`, `docs/alias.ts`.
  - After `scan`, `export --file docs/settings.md` printed `API_KEY=sk-zz91-leak DB_URL=postgres://u:p@db.zz91.internal/x` as the Description.
  - `docs/alias.ts` listed the hidden function, and the cache held the same text.
  - `pack` reported "Bundled 2 documents" and `explorer-data.json` carried the ignored files' text. The later HTML-viewer step of that `pack` run failed on a missing client path in the built CLI, so only the data file was inspected.
  - Same result with `--leave-out <list>` and no `.gitignore`.
- **Not run:** the git-backed variant; it follows the same code path.
- **Violated:** the owner's "the list the user sees … is the source of truth" and `SECURITY.md:47`.
- **Fix:** judge a link by where it leads. In discovery and in `gatherDocuments`, apply the leave-out decision to the real target's workspace path as well as the link's.

## MEDIUM

**3. An absolute `root` in the scanned folder's own configuration writes the scan outside the folder — verified.**
- **Where:**
  - `scripts/live-documentation/generate.ts#L283` returns early for absolute paths.
  - `packages/engine/src/config/liveDocumentationConfig.ts#L154-L156` honours an absolute root.
  - `packages/generator/src/generatorCore.ts#L593-L599` strips the leading slash, so the stored form's refusal never fires.
- **Reproduced:** config `{"root": "/tmp/ld-fable-poc/abs/escaped"}` plus one `.ts` file. `scan` printed "Wrote stored form to /tmp/ld-fable-poc/abs/escaped/scan.fpk" and created that directory. The scan's head records the root as `tmp/ld-fable-poc/abs/escaped`.
- **Checked safe:** `"../escaped2"` is refused with nothing written, and `scan history` refuses an outside root (`computeHistory.ts#L749-L751`).
- **Blast radius:** directory creation and overwrite of any `scan.fpk` the user can write, such as another project's, which its next `pack` would publish. A Windows `\\server\share` root likely passes the same way (not run).
- **Violated:** `SECURITY.md:32` and `:34`.
- **Fix:** refuse an absolute or climbing `root` where configuration is normalized, and delete the absolute branch of `storedFormPath`.

**4. File names reach the terminal with control characters intact — verified.**
- **Where:** `scripts/live-documentation/generate.ts#L468` (links not followed) and `#L477` (unsupported kinds, which prints the file's extension). `#L483-L498` and `#L511` print paths the same way.
- **Reproduced:** files named `note.<ESC>[2J<ESC>[1;31mFAKE-zz` and `out<ESC>[5mBLINK`; `scan | od -c` showed the raw `033 [ 2 J` and `033 [ 5 m` bytes.
- **Blast radius:** a repository can clear the screen, hide the "git could not be asked" warning, or forge `[live-documentation]` lines that an agent reading the output would trust.
- **Violated:** the owner's "can safely tolerate hostile inputs".
- **Fix:** one printing helper that escapes C0/C1 and bidirectional controls in every scan-derived string.

**5. A planted `.git` file points git at another repository on the machine — resolution verified, end-to-end not run.**
- **Where:** `packages/engine/src/live-docs/history/git.ts#L96-L115` accepts whatever `--git-common-dir` returns.
- **Verified:** with `.git` containing `gitdir: /workspaces/Live-Documentation/.git`, `git rev-parse` gave the planted folder as top level and the other repository as store. `openGitRepository` only checks the top level.
- **Hypothesis:** `scan history` then writes that repository's commit subjects, authors, paths and symbols into the hostile folder's `history.fpk`, which a later `pack` carries.
- **Fix:** accept a store outside the folder only when it is a real worktree of it, meaning `<store>/gitdir` names this folder's `.git`.

## LOW

**6. The history check before publication looks only at the last step — by reading.**
- **Where:** `packages/explorer/src/shared/publishedCopy.ts#L331-L344`.
- **Vector:** a file untracked and ignored in a later commit but still on disk is absent from the last step, so earlier steps go out naming it.
- **Violated:** `SECURITY.md:49` words this accurately, but it conflicts with "if it was deliberately excluded, we shouldn't even include its name".
- **Fix:** run the same test over the pack's whole path table (`reader.paths`).

**7. The network verification recipe does not give the result it promises — verified.**
- **Where:** `SECURITY.md:60-64`.
- **Reproduced:** the command returns 13 hits, not the two kinds described. Nine are development scripts: `scripts/motion-sheet/browser.ts`, `draw.ts`, `studio-helper.ts`, `scripts/oracle/plsql-compare.ts:83`, `scripts/real-repositories/fetch.ts:113`.
- **Gap:** the pattern also misses `http.get`, `net.createConnection`, `tls`, `dgram`, `XMLHttpRequest`, `sendBeacon` and `EventSource`. A wider sweep of `packages/*/src` and `scripts/live-documentation` found none, so the claim holds for product code.
- **Fix:** scope the command to those two paths and widen the pattern.

**8. Two production dependencies are not used by product code — verified.**
- **Where:**
  - `ignore` (`packages/engine/package.json#L32`) has no import anywhere in the repository.
  - `glob` (`packages/engine/package.json#L31`, `packages/generator/package.json#L49`) appears in product code only as a type import at `gitIgnored.ts#L46`; its runtime users are tests and `scripts/slopcop`.
- **Violated:** `SECURITY.md:96-97` gives both a product purpose; the owner's "minimizing our dependency surface".
- **Fix:** delete `ignore`, move `glob` to development dependencies, and correct the table.

**9. The "no other part starts Git" guard cannot see an indirect start — by reading.**
- **Where:** `packages/engine/src/tooling/gitRunner.test.ts#L85` matches only a literal `"git"` directly inside `spawn(` or `execFile(`. `packages/engine/src/live-docs/gitUtils.ts#L361-L392` keeps a branch that starts any command, and its one product caller passes `"git"`.
- **Violated:** `SECURITY.md:28`.
- **Fix:** delete that branch and have the guard assert which modules import `node:child_process`.

## INFO

- **CSP wording.** `SECURITY.md:7` says the policy refuses every request "whatever … the page's own code asks for". A `<meta>` policy cannot stop navigation. I found no injection in the sinks I sampled.
- **Configuration types (by reading).** A non-string `root` or `glob` reaches `.trim()` at `liveDocumentationConfig.ts#L345` and would crash rather than be refused.

## Coverage ledger

| Area | What I did | Result |
| --- | --- | --- |
| `scan.fpk` reader | Read `framing.ts` and `storedForm.ts` whole; fuzzed 22,360 mutated files, including re-framed sections with valid hashes | No crash, no hang |
| `history.fpk` reader | Read framing, index, head and shape decoding; 1,500 raw mutations | Refusals only |
| Git runner and callers | Read `gitRunner.ts`, `gitIgnored.ts`, `gitUtils.ts`, discovery, walk, Node host; partly read `history/git.ts` | Git failure falls back to plain `.gitignore` with a warning, not to "keep everything"; tree writer refuses `..` and `.git` names |
| Publication | Read `publishedCopy.ts` from L150, the single-file builder and client copy path | Inline JSON escapes every `<`; a board `From` outside the workspace is refused; `pack --scope` is refused outright |
| Extraction cache | Live run | Dotted names of a left-out folder are dropped, matching `SECURITY.md:56` as rewritten mid-audit; scan head holds counts only |
| Browser client | Read the Markdown renderer, reader link handler, link format, size bound, `?data=` guard; sampled HTML sinks | Only `http`, `https`, `mailto` become links; no flaw found |
| Supply chain | Lockfile, install scripts, Dependabot | 360 entries, all from the npm registry with integrity; install scripts match `SECURITY.md` |

**Untested:**
- Anything on Windows (finding 1, junctions, UNC roots).
- Git-backed variants of findings 2 and 5.
- Rows, words, append and window code in `historyPack.ts`.
- The World Map controller and most of `index.ts`, `scanner-ui.ts` and `detailPanel.ts` beyond sampling.
- SVG `<defs>` rewriting in print.
- The Teams opaque-origin sandbox and the local-scan address-bar behaviour (no browser run).
- Regex backtracking in the language readers.
- The `inspect`, `link` and `board` commands.
