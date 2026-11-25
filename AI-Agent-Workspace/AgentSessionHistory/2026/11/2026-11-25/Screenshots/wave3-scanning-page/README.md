# Wave 3 — Self-Contained Scanning HTML Page (`file://`) Verification (2026-11-25)

Visual and functional verification of `dist/scanner/live-documentation-scanner.html` (`7.57 MB`, 9 inlined tree-sitter WASM grammars, strict SHA-256 CSP with `connect-src 'none'` and `'wasm-unsafe-eval'`), opened directly from disk via `file://` in headless Chromium (`1280×800`, NVIDIA RTX 3090 D3D12 WebGL).

## 1. Blank Welcome Screen on `file://`

![Welcome Screen on file://](01-welcome-file-origin.png)

- Opens cleanly on `file://` with zero console/CSP errors in default `Graphite Vivid` palette tokens.
- Carries the owner's Trust Moments 1 & 2 reassurance (*"Everything happening now is happening on your machine. Your code is read as text, never built or run."*) with zero network-watching counter and zero emoji.
- Offers all three folder entry ways (`Pick Folder`, `Drop Folder Here`, `Choose Folder`) plus `Open Saved Scan (.fpk)`.

## 2. One-List Leave-Out Screen

![One-List Leave-Out Screen](02-leave-out-screen.png)

- Picking `tests/integration/programs/csharp/estate` renders the three-column leave-out workspace (`Your List`, `Left Out`, `Will Be Read`) in **16 ms** via `packages/engine/src/tooling/leaveOutModel.ts`.
- Offers starting-list previews (`What these folders hold`, `GitHub's Visual Studio list`), line-numbered editor, `BY FOLDER` and `BY KIND` breakdowns with per-row leave-out actions, and case-sensitivity toggle.

## 3. Hydrated Explorer on `file://` (Scanned Locally)

![Hydrated 2D Explorer on file://](03-explorer-hydrated-file-origin.png)

- Clicking `Scan` runs `runLiveDocs({ storedForm: { skipMarkdownOutput: true } })` in-browser with zero Node stand-ins, emitting `17,550` bytes of verified `@live-documentation/stored-form` binary and hydrating directly into the full Explorer (`91 files, 186 references, 15 dependencies outside the scan`).
- Compact scan bar docks cleanly at the top of `#sidebar` (`estate · 91 files`, `"Scanned locally"`, `Save Copy`, `New Scan`) without colliding with `#search-bar`, navigation, Legend, or map views.

## 4. Save Copy Dialog (Trust Moment 4)

![Save Copy Dialog](04-save-copy-dialog.png)

- States plainly what a saved copy contains (*"A saved copy holds file paths, symbol names, documentation comments, and links — never full source code. Everything happens on your machine."*) and offers `Save Filled HTML`, `Save Blank Scanner HTML`, `Save Stored Scan (.fpk)`, and `Save Leave-Out List (.gitignore)`.

## 5. Reopened Self-Saved Filled HTML on `file://` (2D & 3D)

![Reopened Filled HTML 2D](05-reopened-filled-html.png)

![Reopened Filled HTML 3D](06-reopened-3d-file-origin.png)

- Saving Filled HTML embeds the base64 stored-form bytes inside non-executable `<script id="live-docs-stored-scan" type="application/octet-stream">` while preserving the **exact byte-for-byte SHA-256 CSP hash** of the executable `<script>`.
- Opening the saved HTML on a fresh `file://` tab verifies the binary via `readScan`, hydrates the identical 2D and 3D WebGL Explorer (`Opened from a saved file — facts verified`), and saving a Blank Scanner HTML from it re-opens to the Welcome screen with zero CSP/console errors and the exact same CSP hash.
