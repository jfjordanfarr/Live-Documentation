# Windows Browser Long-Path Cascade and 90-Minute Timeout

_Historical: diagnosed, fixed, and verified on Linux on 2026-12-05 on branch `day/2026-12-05` from `744f95da1`, following the first real Windows GitHub Actions run (`47468348490`) of `.github/workflows/windows.yml` on `0a0c2eb14`._

## What happened on run `47468348490`

On the first real Windows run (`47468348490`), the Node command-line proof passed all 59 sample folders across all three variants (as checked out, with CRLF line endings, and under paths past 260 characters with spaces). Inside the browser job (`Scanning page in chromium,msedge on windows-latest`), `chosen` as checked out and `chosen` with CRLF also succeeded and matched Linux byte for byte.

However, the Windows browser job timed out and was cancelled at **90 minutes**, leaving the exact same three-line fault array on every sample folder that ran in Chromium (5 of 5) and Microsoft Edge (3 of 5 before cancellation):

```text
chosen, under a long path: the page did not reach its first map: expect(locator).toHaveAttribute(expected) failed
dropped, as checked out: the page did not reach its first map: page.goto: Target page, context or browser has been closed
dropped, under a long path: the page did not reach its first map: page.goto: Target page, context or browser has been closed
```

### Root cause of the cascade

Every piece of that failure traces to four compounding causes:

1. **Unbounded `page.setInputFiles` on Windows `MAX_PATH`.** `scripts/windows-proof/copies.ts` builds long-path copies >= 300 characters (`LONG_PATH_LENGTH = 300`), which Node handles on Windows via extended-length paths (`facts.ts` passed all 59 folders). When Playwright calls `page.setInputFiles("#scanner-folder-input", folder)` on a `<input type="file" webkitdirectory>` element, Playwright registers a page listener waiting for the DOM `input` event (`waitForInputEvent`) and sends CDP `DOM.setFileInputFiles`. On Windows, Chromium and Edge failed to enumerate the >260-character directory and never fired `input`. Because `playwright.config.ts` left `actionTimeout` unset (`0`, unlimited) and `scanning-page.spec.ts` set `test.setTimeout(600_000)`, `setInputFiles` hung for the full **10 minutes** on every single folder.
2. **Why the error pointed to `toHaveAttribute` while the page was already closed.** In Playwright's own `_setInputFiles`, `waitForInputEvent` ends with `.catch(() => {})`. When the 600-second test timeout expired and Playwright began tearing down and closing `page`, that teardown destroyed the pending page evaluation, `.catch(() => {})` resolved `waitForInputEvent` cleanly, and `page.setInputFiles` returned into the next line (`expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended")`). That assertion immediately failed against the already-closed page, and `.split("\n")[0]` kept only the first line, hiding the closed-target cause below it.
3. **One shared `page` inside one `test(...)` starved `dropped`.** All five road × copy scans (`chosen` LF/CRLF/long, then `dropped` LF/long) shared one `page` fixture inside one test. Once `chosen, under a long path` exhausted the 10-minute test timeout and closed `page`, both `dropped` scans immediately threw `page.goto: Target page, context or browser has been closed` and wrote zero `dropped` digests. Across 5 Chromium folders (5 × 10 min = 50 min), `scanner-page` + 59 `page-scan` cases (~10 min), and 3 Edge folders (3 × 10 min = 30 min), the job hit the 90-minute GitHub Actions ceiling before Edge could finish folders 4 and 5 or run `scanner-page.spec.ts`.
4. **Silent partial-leg green in `compare.ts`.** `Same bytes on Windows as on Linux` passed even though `page in chromium on win32` had only 5 of 10 digests (no `dropped` digests at all) and `page in msedge on win32` had only 3 of 10. `compare.ts` checked that every `--expect`ed leg file existed, not that each expected leg actually covered every committed sample folder scanned by another leg of its kind.

## What changed

- **`scripts/windows-proof/scanning-page.spec.ts`:**
  - **Fresh context and page per scan (`runIsolatedScan`):** Every scan opens its own `browser.newContext(...)` (inheriting the project's device viewport, scale factor, and user agent) and closes it in `finally`, with explicit bounded timeouts on every step (`goto`, `#scanner-shell`, `setInputFiles`, walk end / `#scanner-error`, scan completion / `#scanner-error`, and first map). One failed or refused road can never close or poison another road.
  - **Core proof separated from long-path probing:** Each of the 5 sample folders runs a strict core test covering `chosen` (LF and CRLF) and `dropped` (LF), writing both `[name]` and `[name (dropped)]` digests and holding both roads to byte-for-byte / ledger parity.
  - **Dedicated, bounded long-path probe:** One bounded test per browser (`under a long path (>260 characters, with spaces): chosen and dropped`) probes both `chosen` (`<input webkitdirectory>`) and `dropped` (`Input.dispatchDragEvent`, which gives the page a `FileSystemDirectoryHandle`) with a 15-second input timeout and 20-second walk timeout, plus capture-phase event diagnostics (`input`, `change`, `cancel`, and `files.length`) and instant `#scanner-error` detection.
    - Whenever a long-path scan reaches its first map on **any** OS, it strictly asserts byte-for-byte identical stored form against the LF copy by the same road and zero page/console errors.
    - On **Linux**, any refusal or failure on either road fails the test strictly.
    - On **Windows**, if Chromium or Edge refuses a >260-character path before the walk ends, the probe records exact path lengths, refusal stage (`setInputFiles`, `empty-file-list`, `drop-rejected`, or `walk-timeout`), and elapsed time, writes `dist/windows-proof/long-paths-<browser>-win32.json`, and emits one concise `::warning` annotation per browser rather than hanging for 90 minutes. If a scan succeeds, it still checks byte-for-byte parity; if a scan fails after the walk ends or produces mismatched bytes, it fails hard.
- **`scripts/windows-proof/playwright.config.ts`:** Set `actionTimeout: 60_000` under `use` so no Playwright action across any Windows proof spec can hang silently until a multi-minute test timeout.
- **`scripts/windows-proof/compare.ts` and `scripts/windows-proof/windows-proof.test.ts`:** Added `incompleteExpectedLegs` so `npm run proof:windows:compare` with `--expect` fails loudly whenever an expected leg omits any non-`real/` sample digest produced by another leg of the same kind (such as missing `(dropped)` digests or a browser job cut short partway through Edge), while still allowing an external `real/` repository to appear on one OS alone. Added unit tests covering the exact `47468348490` partial-digest shape.
- **`.github/workflows/windows.yml`:** Added `git config --system core.longpaths true` on Windows in the `page` job to match `command-line` and `engine-tests`, and extended `The machine of the page` notice annotation to report the runner's `LongPathsEnabled` registry value alongside Windows version, Edge version, and core count. Kept all five `--expect` legs in `Same bytes on Windows as on Linux`.

## What the next Windows run will report

- **Core proof (`chosen` LF/CRLF + `dropped` LF):** All 5 folders in both Chromium and Edge on Windows will run cleanly on isolated contexts and write all 10 digests per browser (5 `chosen` + 5 `dropped`), letting `Same bytes on Windows as on Linux` strictly verify all 69 committed sample digests (59 Node + 10 page) across all 5 legs.
- **Long-path browser behavior on real Windows:**
  - `The machine of the page` notice will state whether `HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem\LongPathsEnabled` is `1`, `0`, or `unset` on `windows-latest`.
  - One annotation per browser (`Long paths in chromium on win32` and `Long paths in msedge on win32`) plus `dist/windows-proof/long-paths-{chromium,msedge}-win32.json` will report exact path lengths and whether `chosen` (`<input webkitdirectory>`) and `dropped` (`FileSystemDirectoryHandle`) each succeeded (with byte-for-byte LF parity) or were refused by the browser at a specific stage, in roughly 2–3 minutes worst case instead of 80+ minutes.
- **Edge suite coverage:** Because Edge will no longer stall behind 80 minutes of Chromium/Edge timeouts, `msedge, the suite's cases` (`tests/e2e/scanner-page.spec.ts`) will actually run on Windows Edge for the first time.

## Local verification on Linux

- `npm run build`, `npm run lint`, `npx tsc -p tests/tsconfig.json`, `npm run live-docs:scanner` (5.55 MB, 9 grammars), `npm run live-docs:generate`, `npm run live-docs:lint`, `npm run slopcop:markdown` (2,910 files, 0 broken links), and `npm run docs:links:enforce`: all passed.
- `scripts/windows-proof/windows-proof.test.ts` (11/11) and `tests/integration/live-docs/repository-entries.test.ts` (2/2): passed.
- `scripts/windows-proof/scanning-page.spec.ts` (`--project=chromium`, via `scripts/browser-lane.mjs`): **6/6 passed in 65.7 s** (5 core folder tests writing all 10 `chosen` + `dropped` digests, plus the dedicated long-path test where 5/5 `chosen` and 5/5 `dropped` scans under 303–307-character paths with spaces matched LF byte for byte).
- `npm run proof:windows:facts -- --only estate` passed (LF, CRLF, and 303-character path all identical) and `npm run proof:windows:compare` verified both full agreement (exit 0) and partial-leg rejection (exit 1 with `::error` annotation).

