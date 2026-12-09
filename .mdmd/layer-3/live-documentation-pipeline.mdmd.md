# Live Documentation Pipeline

_Current as of 2026-12-09._

## Purpose

Describes what one run of the generator does, what it reads, what it writes (the compact binary stored form `<root>/scan.fpk`, derived and gitignored, with canonical Markdown exported on demand via `live-docs:export-markdown`), and what invariants it preserves. The pure host-neutral core is `runLiveDocs` in [generatorCore.ts](../../packages/generator/src/generatorCore.ts); the Node facade is `generateLiveDocs` in [generator.ts](../../packages/generator/src/generator.ts); the CLI wrapper is [generate.ts](../../scripts/live-docs/generate.ts).

## One Run

1. **Discover targets and apply leave-out (`discoveryCore.ts`, `leaveOut.ts`, `workspaceWalk.ts`).** The host lists folders through `FileHost.entries()`. Product defaults exclude `.git` (and other VCS directories), `node_modules`, the configured docs root, and lock files. Markdown documents (`.md`, `.markdown`) are discovered and scanned as first-class source files alongside code, markup, SQL, configuration, and assets. When `--leave-out <file>` (or the browser scanner's one-list leave-out model) is given, `leaveOut.ts` prunes excluded directories *before* descending; otherwise, under Node in a Git repo, Git's ignore verdict (`nodeGitHost.ts`) governs (with tracked files never ignored), plus configured `exclude`. `--changed` (Node/Git only) and `--include` narrow which files are analyzed while keeping full workspace indexes.
2. **Build workspace indexes (`discoveryCore.ts`, `workspaceFiles.ts`).** Every kept file is read **at most once** through `FileHost` (`WorkspaceFiles` caches the decoded text and head bytes for the run). One pass builds the file index, public symbol index, entry index (from manifest scripts/binaries/main modules mapped through `tsconfig.json`), and cross-file adapter tables (C# types/projects/solutions, SQL database projects, PowerShell definitions). Pure per-file syntax facts and reading metadata are cached locally in `<root>/cache/extraction-v1.json` (gitignored, invalidated by tool fingerprint, size/mtime, and SHA-256 content hash) while cross-file resolution always runs fresh.
3. **Analyze each selected file (`core.ts`, `fileDescription.ts`, `adapters/`).** TypeScript/JavaScript runs through the TypeScript compiler API; Markdown runs through the CommonMark-based Markdown adapter (`adapters/markdown.ts`); other extensions dispatch to their language adapter.
   - Top-level comments or docstrings become each file's `description` field directly in `.fpk` (no checked-in per-file authored Markdown files).
   - Files no reader handles — or files whose extension reader rejects their content (e.g., non-DataSet `.xsd`, non-.NET `.config`) — receive `archetype: unsupported` (binary media like images/fonts receive `archetype: asset`).
   - Syntax errors or unread regions are recorded honestly as `Unread Lines` (partial spans or `1-N (the whole file)`).
   - References a reader recognized but could not bind unambiguously are recorded under `Left Unlinked` by reason (`leftUnlinked.ts`).
   - Unresolved references whose paths match any leave-out or ignore rule are scrubbed fail-safe by `leftOutPaths.ts` into anonymous `a file left out (left out)` lines so excluded filenames never leak.
4. **Compose structured file facts (`compose.ts`).** Emits `Entry` lines (`program`, `command`, `module`, `opening`, `tooling`, `declared`), `Description`, `Public Symbols` (with Third Way `- Opening:` / `- Contract:` bindings attached directly to symbols and `##### Name — Links` documentation references), `Dependencies` (with direct canonical target paths), `Left Unlinked`, `Re-Exported Symbol Anchors`, and `Cited By`.
5. **Stream and atomically write `<root>/scan.fpk` (`storedFormSink.ts`, `generator.ts`).** `storedFormSink.ts` streams canonical Layout v2 `.fpk` frames in UTF-8 path order, verifies the finished bytes through `readScan`, and atomically writes `<root>/scan.fpk` (or `--stored-form <file>`). `--dry-run` scans in memory and reports summary stats with exit `0`; `--check` compares the fresh scan against the existing `.fpk` on disk without writing and exits `1` if missing or different.
6. **Export Markdown on demand (`storedFormExport.ts`, `live-docs:export-markdown`).** Whenever a person, agent, or pipeline requests Markdown (`--file <path>` or `--output <dir>`), `storedFormExport.ts` renders canonical Live Doc Markdown from `.fpk`, verifies every rendered document through `parseLiveDoc`, and enforces all Section 9 cross-platform path-safety rules before writing anything to disk.

## Guarantees and Non-Guarantees

- **Deterministic and clean:** one workspace state produces identical `.fpk` facts (`generatedAt` is `null` in single-substrate scans) and leaves zero committed generated Markdown churn in the repository.
- **Never done silently:** machine errors (`EMFILE`, `ENOSPC`) are never swallowed as facts about a file; unreadable or unsupported files are reported honestly rather than hidden.
- **`--changed` scope:** re-analyzes Git-dirty paths against full workspace indexes; it does not automatically re-analyze unchanged consumers when an exported signature changes.
- **Verification order:** `npm run livedocs` derives `<root>/scan.fpk` and runs `live-docs:lint`; `npm run safe:commit -- --check-live-docs` passes `--check` to verify an existing scan without rewriting it.

## Configuration and History

- **Configuration:** `.live-docs.config.json` (`liveDocumentationConfig.ts`) controls `root`, `baseLayer` and `extension` (export layout metadata stored in `.fpk`), `glob`, `exclude`, `bundleExclude`, `archetypeOverrides`, `sampleRoots`, `entryPoints`, `citedBy`, and `board`. Product code never hardcodes `.mdmd`, `layer-4`, or `.mdmd.md`. See [Getting Started — Configuration](../layer-1/guides/getting-started.mdmd.md#configuration).
- **History pipeline:** `npm run live-docs:history` computes sampled mainline commits under one lens (`computeHistory.ts`) into `<root>/history/history.json`, preserving legacy pre-cutover authored prose reading strictly inside `history/summarizeChange.ts`; see [Change over Time](change-over-time.mdmd.md) and [CLI Reference](../layer-1/guides/cli-reference.mdmd.md#history).
