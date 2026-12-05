# Large-Folder Warning Banner (Option B) & Worker Block Split — Measurements and Review

_Historical: measured and verified on 2026-12-05 on branch `day/2026-12-05`, completing the interrupted 2026-12-04 page/worker split (`4eda9ce75`) and implementing the Option B large-folder warning banner chosen by the owner on 2026-12-04 Turn 3._

## 1. Page / Worker Script Split & Block Verification

- **Single-file scanning page size (`dist/scanner/live-documentation-scanner.html`):** **5.54 MB** (down from ~8.0 MB when the engine lived inline in the executable `<script>`).
  - Executable page script (`scanner-entry.ts`): **1.82 MB** minified — contains **zero** `typescript`, **zero** `packages/generator/src/`, **zero** `packages/engine/src/live-docs/adapters/`, and **zero** `web-tree-sitter`.
  - Packed worker block (`#live-docs-scan-worker`, `scan-worker-entry.ts`): **4.20 MB** minified JavaScript, gzipped and base64-encoded inside `<script id="live-docs-scan-worker" type="application/octet-stream">`, checked against its SHA-256 hash baked into the page's CSP-hashed script before decompression and execution.
  - All 9 tree-sitter WebAssembly grammar blocks (`runtime` + 8 languages) are likewise verified against their SHA-256 hashes (stored in a separate `grammar:` namespace inside `SCAN_BLOCK_HASHES`) both upfront before launching the worker and lazily on inflation.
  - Strict CSP unchanged: `default-src 'none'; script-src 'sha256-...' 'wasm-unsafe-eval'; worker-src blob:; style-src 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'none'; base-uri 'none'; form-action 'none'`.
- **Independent review (`Scanner Split Security & Correctness Reviewer`):**
  1. **Tampered/missing grammar silent-drop bypass (High):** Initially, a grammar `checkedBlock` refusal was caught by `answerFrom` and returned to `generatorCore.ts`, which treated it as a per-file failure and opened a silently truncated/empty Explorer. Fixed by throwing a distinct `BlockRefusedError`, verifying all 10 vouched blocks upfront before spawning the worker (`verifyAllBlocks`), rethrowing `BlockRefusedError` out of `answerFrom` so `scanInWorker` aborts the worker immediately, and adding live `file://` E2E regressions (`tests/e2e/scanner-block-integrity.spec.ts`).
  2. **HTML5 script-escape hazard & invalid JSON for `<!--` (Medium):** `escapeJsonForScript` / `escapeJsonForScriptTag` previously wrote `<\!--`, which is invalid RFC 8259 JSON (corrupting saved metadata for folders whose names contain `<!--`) and placed a raw unclosed `<!--` inside the executable `<script>`. Fixed by replacing `<` with `\u003c` and adding an HTML5 script-tokenizer check (`hasHtmlScriptEscapeHazard`) enforced at build time in `scannerBuilder.ts`.
  3. **Rejected grammar promise cache poisoning (Medium):** `createPageGrammars` now evicts rejected promises from its cache.
  4. **Namespace collision, Blob URL cleanup, & `unconnectedSymbols` edge cases (Low):** Separated `"worker"` and `"grammar:<key>"` hash namespaces; revoked Blob URL if `new Worker(url)` throws synchronously; fixed duplicate-ID handling, raw-link cleanup, and unknown-ID cache growth in `unconnected-symbols.ts`; upgraded the randomized oracle test in `unconnected-symbols.test.ts` to compare against the full eager oracle (including self-loops, whitespace normalization, object endpoints, `.has()`, insertion order, and duplicate node IDs).
  5. **TypeScript reading-depth split (`typeScriptDepth.ts`):** Verified byte-for-byte identical move out of `processMark.ts` with no circular imports or behavioral change.

## 2. Option B Warning Banner — Memory Model & 24-Corpus False-Positive Measurement

### Memory Estimate Curve
Based on the 2026-12-04 live-heap and opened-graph measurements ([large-folders/README.md](../../../2026-12-04/Probes/large-folders/README.md), [the-page.md](../../../2026-12-04/Probes/large-folders/the-page.md)):
- Fixed runtime baseline (tree-sitter WASM + TypeScript compiler): **120 MiB**
- Combined worker + opened-graph live heap per readable source file: **46 KiB**
- Per non-readable kept file (unsupported or media): **4 KiB**

### Trigger & Copy-Detection Rules
- **Show banner when** any of:
  - `readableCount >= 12,000` or `keptCount >= 25,000`,
  - Chromium reports `jsHeapSizeLimit`, `readableCount >= 5,000`, and `estimatedBytes >= 0.35 * jsHeapSizeLimit`, or
  - `readableCount >= 5,000` and a qualifying repeated-copy cluster is detected after the walk ends.
- **Honest severity phrasing (zero self-contradiction):**
  - Chromium (`jsHeapSizeLimit` present) and `estimatedBytes < 0.75 * jsHeapSizeLimit`: *"Large folder for a browser tab: X files to read (roughly Y of this tab's Z limit)..."*
  - Chromium and `0.75 * jsHeapSizeLimit <= estimatedBytes <= jsHeapSizeLimit`: *"May run out of memory in this tab: X files to read (roughly Y against this tab's Z limit)..."*
  - Chromium and `estimatedBytes > jsHeapSizeLimit`: *"May run out of memory in this tab: X files to read (roughly Y — more than this tab's Z limit)..."*
  - Non-Chromium (`jsHeapSizeLimit` absent): never invents a browser RAM ceiling; states only known file counts and on-disk readable text size when available.
- **Repeated-copy cluster rule (`detectDuplicateTreeCopies`):**
  - Candidate folders at depth 1..3 with at least **200 kept files** and **150 readable files**.
  - Non-nested pairs match when their readable relative paths have **overlap >= 0.65**, **Jaccard >= 0.50**, and span **at least 2 distinct relative subdirectories** (excludes flat sibling layers/providers and `CS`/`VB` extension mirrors).
  - Kept roots are maximal (no descendants of an already-matched root).
  - Offered only when leaving out extra copies saves **at least 500 readable files** AND **at least 25% of all kept readable files**.
  - Copy chosen to keep: prefers mainline names (`Trunk`, `Main`, `Master`) outside branch/release/archive containers, then shallowest depth, then most readable files, then latest natural name (`numeric: true`).

### Measured Results Across All 24 Real Repositories

Every corpus evaluated with default fixed exclusions (version control + `.live-documentation`, empty user list), across a 3.8 GB Chromium tab, a weak 2.0 GB Chromium tab, and a non-Chromium browser with no `jsHeapSizeLimit`:

| Corpus | Kept | Readable | Disk Text | Est. Mem | 3.8 GB Tab | 2.0 GB Tab | No Limit | Detected Copies | Eval Time |
| --- | ---: | ---: | ---: | ---: | --- | --- | --- | --- | ---: |
| `Live-Documentation` | 15,366 | 4,220 | 63 MB | 353 MB | off | off | off | none | 6.9 ms |
| `sample:estate` | 43 | 41 | 1 MB | 122 MB | off | off | off | none | 0.1 ms |
| `sample:tidepool` | 48 | 30 | 1 MB | 121 MB | off | off | off | none | 0.1 ms |
| `websitepanel-trunk-only` | 3,965 | 2,819 | 24 MB | 251 MB | off | off | off | none | 1.4 ms |
| `al-go` | 508 | 249 | 3 MB | 132 MB | off | off | off | none | 0.4 ms |
| `appleseed` | 6,693 | 2,611 | 42 MB | 253 MB | off | off | off | none | 2.5 ms |
| `azurestack-tools` | 314 | 58 | 1 MB | 124 MB | off | off | off | none | 0.2 ms |
| `bitwarden-sql` | 8,909 | 8,367 | 94 MB | 498 MB | off | off | off | none | 83.3 ms |
| `bitwarden-whole` | 8,909 | 8,367 | 94 MB | 498 MB | off | off | off | none | 44.8 ms |
| `blogengine` | 2,256 | 1,658 | 17 MB | 197 MB | off | off | off | none | 1.0 ms |
| `bugnet` | 2,706 | 1,529 | 13 MB | 193 MB | off | off | off | none | 1.2 ms |
| `dbatools` | 2,002 | 1,855 | 35 MB | 204 MB | off | off | off | none | 0.8 ms |
| `dnn-platform` | 10,940 | 6,804 | 56 MB | 442 MB | off | off | off | none | 38.8 ms |
| `eshop-modernizing` | 1,299 | 624 | 19 MB | 151 MB | off | off | off | none | 0.6 ms |
| `lazywinadmin-powershell` | 178 | 145 | 1 MB | 127 MB | off | off | off | none | 0.2 ms |
| `mojoportal` | 7,964 | 6,400 | 59 MB | 414 MB | off | off | off | none | 34.2 ms |
| `news-articles` | 774 | 161 | 1 MB | 130 MB | off | off | off | none | 0.3 ms |
| `subtext` | 2,894 | 1,810 | 7 MB | 206 MB | off | off | off | none | 1.3 ms |
| `tsqlt` | 471 | 344 | 1 MB | 136 MB | off | off | off | none | 0.3 ms |
| `utplsql` | 613 | 82 | 1 MB | 126 MB | off | off | off | none | 0.3 ms |
| `wcf-samples` | 7,804 | 5,722 | 25 MB | 385 MB | off | off | off | none | 34.4 ms |
| `websitepanel-branches` | 45,252 | 32,123 | 273 MB | 1.6 GB | caution | high | caution | `WebsitePanel/Trunk` (−10 dirs, −39,740 files) | 280.2 ms |
| `websitepanel-svn` | 45,252 | 32,123 | 273 MB | 1.6 GB | caution | high | caution | `WebsitePanel/Trunk` (−10 dirs, −39,740 files) | 302.8 ms |
| `websitepanel-trunk` (whole export) | 45,252 | 32,123 | 273 MB | 1.6 GB | caution | high | caution | `WebsitePanel/Trunk` (−10 dirs, −39,740 files) | 348.3 ms |

- **False positives across 21 ordinary / single-copy repositories:** **0 / 21** (on 3.8 GB, 2.0 GB, and non-Chromium).
- **True positives on multi-branch exports:** **3 / 3**, proposing `Keep one copy: WebsitePanel/Trunk` (leaving out 10 duplicate folders / 39,740 files / 88% of readable files), after which remaining kept files drop to 3,897 readable and the warning banner disappears cleanly.
- **Visual screenshots:** [Screenshots/large-folder-banner/README.md](../../Screenshots/large-folder-banner/README.md).
