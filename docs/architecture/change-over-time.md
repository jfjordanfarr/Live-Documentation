# Change over Time

_Current as of 2026-12-16. Audience: contributors. Describes the shipped history pipeline (`history.fpk` binary companion, layout v4, summary format v7), the version-control seam, the lens-keyed cache, and the 2D/3D history scrubber. For CLI flags (`live-documentation:history`, `inspect --at`, `inspect --between`, `visualize --history`), see [CLI Reference](../guides/cli-reference.md). Open visual-acceptance items live in [direction.md](../../AI-Agent-Workspace/Memory/direction.md)._

## Purpose

Reconstruct a repository's structural history from its own `.git` under one consistent generator lens and play it across the Local Map (both 3D and 2D), so a person watches the system grow, shrink, and reorganize commit by commit without mixing old tool limitations into past commits. Initial probe and design provenance live under `AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-16/Probes/change-over-time/` and `Research/change-over-time.md`.

## Current delivery and remaining work

All core mechanisms have landed:

- **Binary companion (`history.fpk` / `explorer-history.fpk`, layout v4):** One append-only, chunked binary file (`packages/stored-form/src/historyPack.ts`, zero Node builtins, `stored-form.md`-grade SHA-256 + raw-deflate framing and security bounds) holding commit headers, front-coded paths, 256-step `SHAPE_CHUNK` keyframes/deltas (including LF-normalized `fileBytes` via dedicated `bytesChanged` and lossless VCS in-place `modified` paths so directly edited files stay distinct from unchanged affected wire-neighbours via `stepFileRoles`), 256-step `ROWS_CHUNK` symbol/link deltas with chunk-local `names[]`, and per-directory `WORDS_PART` prose frames. Read through one unified `ByteRangeSource` seam (`File.slice`/`FileSystemDirectoryHandle` on `file://`, lazy O(1) base64 slicing inside single-file HTML shares, HTTP `Range` with `200` fallback on hosted pages, Node `pread` on CLI), replacing retired `history.json`, `explorer-history.json`, and `explorer-history-words/`.
- **Generation pipeline (`live-documentation:history`):** five-operation version-control seam (`versionControl.ts` + `git.ts`), lens-keyed self-mending summary cache (`live-docs-history-summary/7`), memory-capped worker pool (`pool.json`), single-writer claim lock, incremental resume (`--stop-after`), pure append-only tail continuation with automatic compaction (`history-resume.json` v4 keyed on the 56-byte footer `indexSha256` + `packBytes`), and head-commit equivalence verification (`--check-head`).
- **2D and 3D Explorer playback:** bottom scrubber (date axis default, automatic tick budget up to 120 ticks, major/minor ticks for pinned subjects where byte-only edits remain minor ticks while resizing 3D spheres truthfully), collapsible step panel (`Created`, `Deleted`, `Renamed`, `Resized`, `Kind changed`, `Entry changed`, `Edited`, wires, document links, and `Affected neighbours` separated truthfully from edited files via `stepFileRoles`, actionable deletions, commit/date/message search, interval selection), URL commit links, continuous state across 2D ↔ 3D perspective switches (landed 2026-11-19), historical `Test-backed` / `Documented` backing marks computed from each moment's own `shape.edges` and `shape.docLinks` across both 3D and 2D (without leaking today's prose), solar-gold changed-file highlights (palette-defined), and Knowledge Center's `Open history (.fpk)` picker for zero-server local playback on `file://`.
- **Headless CLI parity:** `inspect --at <commit>` (shape, rows, links, `--words`, `--reachable`), `inspect --between <a> <b>`, and `live-documentation:history --json` all read the same `history.fpk` file.
- **Hosted Pages pipeline:** rebuilds incrementally on `main` pushes with a 140-minute step budget and immutable lens-grouped caches; ships history when complete and reports why when skipped.

**Remaining open work:**

- **Connections-layout history acceptance (C12):** Structure-layout replay is visually verified; judge and tune Flow/Connections motion across real historical changes where every edge edit shifts neighbourhood forces.
- **Small history-motion instrument (C10):** Lightweight `layout:lab history` report for settle ticks, unchanged-sphere displacement, and heap per step (rejecting non-finite coordinates before reporting).
- **8 GB / GPU hardware verification:** Probe and CI captures ran on software renderers; confirm frame rate and heap headroom on an 8 GB Windows GPU machine.
- **Uncollapsed hub-chain identity test (C6):** Verify by test that a collapsed directory chain uncollapsing keeps its hub object rather than popping.
- **Single-file history windowing (C11):** Decide how self-contained single-file exports inline or window large histories (waits on World Map traded-file design).
- **Small UX signs (migrated from the retired Work trial):** The scrubber's first button uses a media-player "to start" glyph but performs "Previous marked commit" (confused blind testers); pressing History with nothing pinned pins `"Scan root"` and displays `"Nothing connects to Scan root"` in the search bar.

## The standing rules

- **Derived, never committed.** Scans write `<root>/scan.fpk` as the sole derived substrate (with Markdown exported on demand), and history lives as one derived companion binary (`<root>/history/history.fpk` / `explorer-history.fpk`), never committed to git, because two clones' local git histories differ (owner rule, 2025-11-10/11).
- **One lens.** Every sampled commit is regenerated by the current generator under one configuration so tool improvements never masquerade as code changes.
- **Local-first, zero network.** Git is read locally through the `git` binary with no remotes or credentials.
- **Headless and UI parity.** Everything the scrubber and step panel show is queryable from `inspect --at` and `inspect --between` over the exact same sequence file.
- **Orientation and honesty.** Unchanged files and hubs keep recognizable places through continuous conservative physics (`gravity 0.015`, `settleHold 0.02`, `linkStrength 0.5`, `updateEnergy 1` — see [Explorer 3D Local Map](explorer-3d-local-map.md)); renamed files and directories keep their rendered objects (`rekey.ts`); deaths are shown as deaths rather than fabricated into slides; shallow clones and export windows mark their truncated start explicitly; git itself is the oracle for births, deaths, and renames.

## Decisions so far

- **Location:** Lives in the Local Map (3D and 2D), never on the World Map (2026-10-08; 2D rungs 2–3 added 2026-11-18/19).
- **One lens over tracked commits (updated 2026-12-10):** Each sampled commit is scanned in memory into `.fpk` (`storedFormPath: false`) under today's generator and configuration. Mirror-era `authoredReading` was retired on 2026-12-10; related-document links come from source top-level descriptions and first-class Markdown documents, and previously committed mirror directories (`.live-documentation/source/**`, `.mdmd/layer-4/**`) replay honestly as tracked `document` files rather than being hidden by `generatedOutputsOf()`.
- **Renames:** Trust git's `-M` rename inference (`"Trust what git says"`); below-threshold changes show as delete + create. Whole-directory renames follow git's majority-destination rule, never merging into a directory that already existed (2026-10-16, 2026-10-18).
- **Major and minor ticks:** Changes to pinned graph shape (birth, death, rename, resize, edge change, or descendant change) draw as major ticks stepped by Page Up / Page Down; content-only git edits draw as minor ticks (2026-10-17). With nothing pinned a tick is as tall as its step is large, and the coarse buttons go from landmark to landmark (2026-12-31, [below](#how-much-a-step-moved)).
- **What a system stood on is history as well (2026-12-31):** the dependency lines of the rows say on every day what a manifest asked for and which files named it. What that brought along stands only in the lock file, which no scan holds, so `pack --scene` reads it as git stored it at each change ([`locks.ts`](../../packages/engine/src/live-docs/history/locks.ts), [`lockReaders.ts`](../../packages/engine/src/live-docs/lockReaders.ts)): only beside manifests that are on the map, never fetched, and a file that cannot be read is named while it packs.
- **A folder that is moved whole is the same folder (2026-12-31):** in the one scene a building shows what its folder held under every name it had, and the files keep the names they had then ([`lineage.ts`](../../packages/engine/src/live-docs/history/lineage.ts)). The Local Map goes on showing each path where it stood.
- **Scrubbing before play:** Dragging coalesces crossed steps into one placement per frame without simulation ticks, then eases smoothly once the thumb rests; play is secondary (2026-10-17). Date axis is the default so quiet stretches read honestly as gaps (2026-10-22).
- **Continuous physics, not held hubs:** Holding hubs was rejected as a workaround; the 3D view feeds one conservative physics field with gentle settling until still (`forceGraphPhysics.ts`, 2026-10-21).
- **Granularity seam:** Sampling levers exist at both generation time (`--every`, `--since`, `--step`) and view time (`tick-model.ts`, auto budget 120 ticks) (2026-10-17/18).
- **Authors:** Carried in the sequence, strippable at generation (`--no-authors`), toggleable in the step panel, and encoded in share links; nothing is coloured or animated by author (2026-10-17/18).
- **Export windows:** Exporters choose `--history none|all|since <date>|last <n>`, with the sequence header recording the exact window (2026-10-17).
- **VCS decoupling:** Five-operation `versionControl.ts` seam (`git.ts` first); TFVC/server histories remain out of scope unless explicitly invoked against a user's own server (2026-10-17).

## How much a step moved

One number for each step of a history, [`stir.ts`](../../packages/engine/src/live-docs/history/stir.ts), says how tall its mark stands and which steps are landmarks. The owner asked for it on December 31: "the very **size** of the demarcation line(s) used for sliding through such commits could be based on such a measurement. And furthermore that the major historical landmarks of any given changeset-scanned _thing_ could be determined programmatically!"

- It counts what one would see move on the map: how much each file's ball grew or shrank, by the measure that draws it, whole for one that came or went; each line that came or went; a little for a file that was moved or only written in. Files that others wrote and that were only carried along (`vendor/`, `Godeps/`, `node_modules/`, `third_party/`) count for nothing.
- It is divided by the square root of how many files there were, so that a small codebase has large steps and an old one still has some.
- A landmark is the first step, or one of the largest after it, with no two side by side.
- Of 128 turning points that people had picked by hand in seventeen projects it finds 58 to the step and 82 to the step beside it. The sum of the logarithms of bytes added and removed finds 38 and 65 ([how it was measured](../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-31/Research/landmarks/README.md)).

## Architecture

### Binary companion format (`history.fpk`, layout v4)

- **Structure (`packages/stored-form/src/historyPack.ts`):** 12-byte leading header (`\x89HPK\r\n\x1a\n` + u32 version `4`), append-only 45-byte SHA-256 + raw-deflate/raw frames (`HEAD`, `PATHS`, `SHAPE_CHUNK`, `ROWS_CHUNK`, `WORDS_PART`, `INDEX`), and a fixed 56-byte trailing footer (`\x89HEN\r\n\x1a\n` + version + u64 `indexOffset` + u32 `indexFrameBytes` + 32-byte `indexSha256`).
- **Open cost & random access:** Opening reads only the header, footer, `INDEX`, `HEAD`, and front-coded `PATHS` segments, then fetches only the single active 256-step `SHAPE_CHUNK` on first view (`0` `ROWS_CHUNK` and `0` `WORDS_PART` reads). Each `ROWS_CHUNK` holds its own chunk-local `names[]` table; each `WORDS_PART` stores one directory's prose entries sorted by ascending text ID.
- A dependency can name its source symbol even when no file in the scan offers the address. In a `ROWS_CHUNK` dependency mark, bit 6 adds the source slug (`from`) as a name ID after the optional basis and before the target. In Payments, `inspect --at` can therefore identify both Production and Staging in the Hub dependencies. Only Production matches a service in the scan and makes a link with a `fromSymbol`. The scrubber still reads file-level counts from the shape.
- **Layout v3 (`modified` delta & `stepFileRoles`, 2026-12-14):** Replaces layout v2's lossy content-only `touched` delta array with lossless `modified` (every surviving mapped file version control reported modified in place, excluding newly created and renamed files). One shared engine classifier (`stepFileRoles` in `shape.ts`) separates directly changed files (`directLive` + `deleted`) from unchanged affected wire/doc-link neighbours (`affectedNeighbours`) across the 3D/2D map emphasis, compact step panel (`· N neighbour(s) affected`), modal dialog (`Kind changed`, `Entry changed`, `Edited`, `Affected neighbours`), and CLI `inspect --between`. Run `live-documentation:history` again to rebuild an earlier pack.
- **Layout v4 (a row's address at a past commit, 2026-12-16):** A `ROWS_CHUNK` symbol keeps, behind two more mark bits (bit 3 and bit 4) and as name IDs after its flags, the type that holds it (`owner`) and its reduced parameter types (`reducedParameters`), which the commit's doc lists only for symbols that share a name. Summaries (format 7) carry the same two facts. With them `rowAtMoment` (`history/queries.ts`) reads `file#Row` by the one rule the scan uses (`resolveAddress`): `inspect --at <commit> --from 'Orders.cs#Get(string)'` names one of two overloads as they stood that day, a name several rows share is refused with each candidate's address, and every symbol and link end `--at` prints is an address (`src/app/view.ts#renderAll`), never the doc's heading anchor. Neither fact is read from today's scan. The reader requires version 4 in both header and footer, and a marked fact that is empty is refused; run `live-documentation:history` again to rebuild an earlier pack (the summaries are derived again, since format 6 lacks both facts).
- **Truthful `fileBytes` & backing marks:** `SHAPE_CHUNK` keyframes and `bytesChanged` deltas carry LF-normalized `fileBytes` (`varint53`) separately from structural edits so 3D sphere envelope sizing stays truthful across commits while byte-only edits stay minor ticks. Historical `Test-backed` and `Documented` coverage maps are derived from each moment's own `shape.edges` and `shape.docLinks` for both 3D spheres and 2D cards.
- **Append-only growth & compaction:** When new commits extend the mainline, `appendHistoryPack` writes only new/updated tail frames, a new `INDEX`, and a new 56-byte footer atomically while preserving prior bytes verbatim; when superseded bytes exceed threshold, `computeHistory.ts` auto-compacts via `windowHistoryPack`.
- **Security bounds:** Enforces `stored-form.md`-grade refusals before inflating (pre-inflate `INDEX` bound and SHA-256 check, streaming `rawLength` cancellation, global `64 × fileBytes + 1 MiB` inflation bound, `MAX_HISTORY_CHUNK_STEPS = 1024`, non-overlapping active frames, strict path/anchor/root validation, canonical lens JSON without prototype keys, and reserved-bit rejection on all mark fields).
- **Replay & head verification:** Every written step is replayed immediately against its source summary; `--check-head` (automatic when running against a clean working tree at `HEAD` with `<root>/scan.fpk` present and no `--config` override) compares the final step's files (including `fileBytes`), symbols, words, and links field-for-field against a fresh read of `<root>/scan.fpk` via `readLiveDocGraph`.

### Version-control seam (`versionControl.ts`)

Five operations decouple history extraction from Git:
1. Ordered first-parent mainline changes (id, date, author, subject, parents).
2. Materializing a working tree at a change.
3. File renames between two changes (with basis: inferred vs. recorded).
4. Content-changed files between two changes.
5. Local history start / shallow graft boundary.

### Tree extraction, lens key, and cache

- **Isolated commit trees (`git.ts`):** Blobs stream directly as stored (no `core.autocrlf`, filters, or worktree registrations) so parallel workers cannot race on `.git/worktrees` metadata. Excluded media/font/recording files outside the docs root write as 0-byte placeholders so path probes match a full checkout without writing gigabytes (`history-tree-equivalence.test.ts`). Internal file symlinks materialize as copies; external/directory/cyclic symlinks are skipped and logged. Disk-unwritable paths are recorded in `unwritten.txt`.
- **Lens key (`lens.ts`, `generatorIdentity.ts`):** Hashes only the generator/engine runtime closure that produces summaries (excluding tests and read-only history query modules), the summarized configuration (`bundleExclude` and `board` excluded so exclusion tweaks rebuild `history.fpk` from cache without rescanning), and the Node Unicode version.
- **Self-mending cache & pool:** Per-commit gzipped summaries (format 7) plus content-addressed text store live under `<docs-root>/history/<lens>/`. A commit counts as cached only when its summary parses and every referenced text hash validates. Worker concurrency caps at half available memory (`process.constrainedMemory`) divided by the measured peak per-worker heap stored in `pool.json` (tracked separately for default vs. `--keep-workers`, starting at 768 MiB before measurement), bounded by `cpus - 1`. Single-writer lock prevents concurrent corruption; `--remove-superseded` prunes old lenses once the current lens is complete while preserving the sibling worker-mode lens.

### Explorer playback (2D and 3D)

- **State & cursor (`sources.ts`, `cursor.ts`, `moment.ts`, `snapshot.ts`, `rekey.ts`):** Opens on demand via the History toolbar toggle (or Knowledge Center's `Open history (.fpk)` picker via `File.slice`), reading `explorer-history.fpk` lazily over HTTP `Range` (with `200` fallback), local `File.slice`, or embedded base64 slicing in single-file HTML shares. State persists seamlessly when switching between 2D and 3D Local Maps.
- **Search, pins, and paths at a moment:** Search indexes the displayed commit snapshot; past-only pins retain a validated lifetime identity (`not yet created` / `gone since <commit>`); pathfinding and references query the active moment's graph and label the commit by date and short hash.
- **Changed-file cue:** Files modified in the displayed commit highlight immediately in the active palette's solar-gold changed colour (see [Visual Foundations](../design-system/visual-foundations.md)).

## Measured baselines (this repository, 2026-11-19)

- **1,201-commit cold rebuild (12 workers under parallel load):** ~540 MiB peak per worker; 233 MB on-disk lens cache.
- **Historical pre-`history.fpk` artifacts (2026-11-19 baseline):** retired `history.json` was 3.17 MB raw (736 KB gzipped) plus 7,903 words texts across 495 parts (1.44 MB gzipped total), superseded in December 2026 by the single chunked binary `history.fpk` companion above.
- **Warm sequence rebuild from cache:** 94 s (18 s cache verify, 57 s build + full replay, 14 s `--check-head` across 1,091 files / 4,153 symbols / 6,853 links, 2 s words store).
- **Interactive scrubber drag:** 6.6 ms median headless step at 1,099 spheres / 2,994 links (9.0 ms frame script).

## Open questions

- **C6 (Uncollapsed hub-chain identity test):** Add test coverage ensuring an uncollapsing directory hub chain preserves its object.
- **C10 (Lightweight `layout:lab history` instrument):** Small non-gating report for settle ticks, displacement, and heap per step (rejecting non-finite positions).
- **C11 (Single-file history window):** Strategy for large histories inside self-contained single-file exports (blocked by World Map T6).
- **C12 (Connections/Flow history motion acceptance):** Judge and tune 3D Flow playback over real histories.
- **Non-default branch/tag mainline:** Currently follows HEAD's first-parent mainline; selecting arbitrary refs remains unspecified.
- **Multi-repository estate history:** Out of scope for single-repo history; deferred until a World Map scenario asks for it.
- **Sparser row keyframes:** Optional optimization (~95 KB gzipped savings at higher seek cost).

## Out of scope

- TFS/TFVC server traversal, remote git network fetches, or stored credentials.
- Contributor avatars, per-author colouring, or animated flyovers.
- Writing churn or git metrics into committed Live Docs.

## Failed ideas

- **Committed git churn counts** (2025-11-08/10): Non-reproducible across clones.
- **Reading committed historical mirrors as-is** (2026-10-16): Mixes generator evolution with code evolution and fails pre-2026-09-27 formats.
- **Ignoring renames** (2026-10-16): Directory renames explode into mass delete/create bursts.
- **Full JSON snapshots / `localStorage` storage / linear replay without keyframes** (2026-10-16): ~250 MB raw size breaks 8 GB machines and `localStorage`'s 5 MiB limit.
- **Full simulation reheat per step or holding hubs fixed** (2026-10-16/17): Reheat moves unchanged spheres ~75 units/step; held hubs prevent natural rebalancing and were rejected as a workaround.
- _(Note on pure-JS `.git` reading: An earlier 2026-10-16 note treated hand-parsing `.git` as a failed idea for the Node CLI because `git` handles worktrees and packfiles directly. For browser-only scanning without a CLI, the 2026-11-21 `git-in-a-page` probe subsequently proved pure-JS `.git` packfile reading feasible; see [Engine and Hosts](engine-and-hosts.md).)_

## System References

### Components

- Stored form (`packages/stored-form/src/`): [framing.ts](../../packages/stored-form/src/framing.ts), [historyPack.ts](../../packages/stored-form/src/historyPack.ts)
- Engine (`packages/engine/src/live-docs/history/`): [format.ts](../../packages/engine/src/live-docs/history/format.ts), [shape.ts](../../packages/engine/src/live-docs/history/shape.ts), [summary.ts](../../packages/engine/src/live-docs/history/summary.ts), [derive.ts](../../packages/engine/src/live-docs/history/derive.ts), [directories.ts](../../packages/engine/src/live-docs/history/directories.ts), [sequence.ts](../../packages/engine/src/live-docs/history/sequence.ts), [nodeSource.ts](../../packages/engine/src/live-docs/history/nodeSource.ts), [rows.ts](../../packages/engine/src/live-docs/history/rows.ts), [words.ts](../../packages/engine/src/live-docs/history/words.ts), [textStore.ts](../../packages/engine/src/live-docs/history/textStore.ts), [ticks.ts](../../packages/engine/src/live-docs/history/ticks.ts), [window.ts](../../packages/engine/src/live-docs/history/window.ts), [queries.ts](../../packages/engine/src/live-docs/history/queries.ts), [sampling.ts](../../packages/engine/src/live-docs/history/sampling.ts), [lens.ts](../../packages/engine/src/live-docs/history/lens.ts), [versionControl.ts](../../packages/engine/src/live-docs/history/versionControl.ts), [git.ts](../../packages/engine/src/live-docs/history/git.ts)
- Generator (`packages/generator/src/history/`): [computeHistory.ts](../../packages/generator/src/history/computeHistory.ts), [regenerate.ts](../../packages/generator/src/history/regenerate.ts), [summarizeChange.ts](../../packages/generator/src/history/summarizeChange.ts), [headCheck.ts](../../packages/generator/src/history/headCheck.ts), [generatorIdentity.ts](../../packages/generator/src/history/generatorIdentity.ts)
- CLI: [scripts/live-documentation/history.ts](../../scripts/live-documentation/history.ts), [scripts/live-documentation/inspect/history.ts](../../scripts/live-documentation/inspect/history.ts)
- Explorer (`packages/explorer/src/client/history/`): [sources.ts](../../packages/explorer/src/client/history/sources.ts), [tick-model.ts](../../packages/explorer/src/client/history/tick-model.ts), [cursor.ts](../../packages/explorer/src/client/history/cursor.ts), [snapshot.ts](../../packages/explorer/src/client/history/snapshot.ts), [rekey.ts](../../packages/explorer/src/client/history/rekey.ts), [step-summary.ts](../../packages/explorer/src/client/history/step-summary.ts), [moment.ts](../../packages/explorer/src/client/history/moment.ts), [scrubber.ts](../../packages/explorer/src/client/history/scrubber.ts), [step-panel.ts](../../packages/explorer/src/client/history/step-panel.ts), [history-control.ts](../../packages/explorer/src/client/history/history-control.ts)

### Related

- [Explorer 3D Local Map](explorer-3d-local-map.md)
- [Explorer 2D Local Map](explorer-2d-local-map.md)
- [CLI Reference](../guides/cli-reference.md)
- [Engine and Hosts](engine-and-hosts.md)
- [Architectural Decisions](architectural-decisions.md)

## Evidence

- [tests/integration/live-docs/history.test.ts](../../tests/integration/live-docs/history.test.ts)
- [tests/integration/live-docs/history-renames.test.ts](../../tests/integration/live-docs/history-renames.test.ts)
- [tests/integration/live-docs/history-tree-equivalence.test.ts](../../tests/integration/live-docs/history-tree-equivalence.test.ts)
- [tests/e2e/history-scrubber.spec.ts](../../tests/e2e/history-scrubber.spec.ts)
