# Live Documentation Pipeline

_Current as of 2026-12-07._

## Purpose

Describes what one run of the generator does, what it reads, what it writes (Markdown mirror, `<root>/index.json`, and/or compact `.fpk` stored form), and what invariants it preserves. The pure host-neutral core is `runLiveDocs` in [generatorCore.ts](../layer-4/packages/generator/src/generatorCore.ts.mdmd.md); the Node facade is `generateLiveDocs` in [generator.ts](../layer-4/packages/generator/src/generator.ts.mdmd.md); the CLI wrapper is [generate.ts](../layer-4/scripts/live-docs/generate.ts.mdmd.md).

## One Run

1. **Discover targets and apply leave-out (`discoveryCore.ts`, `leaveOut.ts`, `workspaceWalk.ts`).** The host lists folders through `FileHost.entries()`. Product defaults exclude `.git` (and other VCS directories), `node_modules`, the docs root, lock files, and Markdown documents (which enter the map as linked documentation). When `--leave-out <file>` (or the browser scanner's one-list leave-out model) is given, `leaveOut.ts` prunes excluded directories *before* descending; otherwise, under Node in a Git repo, Git's ignore verdict (`nodeGitHost.ts`) governs (with tracked files never ignored), plus configured `exclude`. `--changed` (Node/Git only) and `--include` narrow which files are rendered while keeping full workspace indexes.
2. **Build workspace indexes (`discoveryCore.ts`, `workspaceFiles.ts`).** Every kept file is read **at most once** through `FileHost` (`WorkspaceFiles` caches the decoded text and head bytes for the run). One pass builds the file index, public symbol index, entry index (from manifest scripts/binaries/main modules mapped through `tsconfig.json`), and cross-file adapter tables (C# types/projects/solutions, SQL database projects, PowerShell definitions).
3. **Analyze each selected file (`core.ts`, `adapters/`).** TypeScript/JavaScript runs through the TypeScript compiler API; other extensions dispatch to their language adapter.
   - Files no reader handles — or files whose extension reader rejects their content (e.g., non-DataSet `.xsd`, non-.NET `.config`) — receive `archetype: unsupported` (no spurious authored Notes stub is written; binary media like images/fonts receive `archetype: asset`).
   - Syntax errors or unread regions are recorded honestly as `Unread Lines` (partial spans or `1-N (the whole file)`).
   - References a reader recognized but could not bind unambiguously are recorded under `Left Unlinked` by reason (`leftUnlinked.ts`).
   - Unresolved references whose paths match any leave-out or ignore rule are scrubbed fail-safe by `leftOutPaths.ts` into anonymous `a file left out (left out)` lines so excluded filenames never leak.
4. **Compose generated parts (`compose.ts`).** Emits `Entry` lines (`program`, `command`, `module`, `opening`, `tooling`, `declared`), `Public Symbols` (with Third Way `- Opening:` / `- Contract:` bindings attached directly to symbols and `##### Name — Links` documentation references), `Dependencies`, `Left Unlinked`, `Re-Exported Symbol Anchors`, and `Cited By`. Links are relative and percent-encoded; names and docstring lines round-trip strictly through `document.ts`.
5. **Emit to the chosen sink (`OutputSink` / `storedFormSink.ts`).**
   - **Markdown mirror (default):** existing docs are parsed via `parseLiveDoc` so authored `Purpose`, `Notes`, and unchanged `Generated At` timestamps carry forward verbatim; changed docs are written through `host.output`. `--dry-run` reports diffs with exit `0`; `--check` fails with exit `1` on drift.
   - **Stored form (`--stored-form <file>` / `--stored-form-only` / browser scanner):** `storedFormSink.ts` streams canonical `.fpk` frames directly in UTF-8 path order. With `--stored-form-only`, Markdown docs and `index.json` are skipped (note the read-back verification hazard tracked in [Internal Tooling](../layer-2/internal-tooling.mdmd.md#proven-on-real-repositories)).
6. **Prune stale Markdown docs.** Docs whose source file disappeared are removed unless they contain authored prose (preserved with a notice; list them with `npm run live-docs:orphans`). `--include` skips pruning.
7. **Derive and write `<root>/index.json` (`graphFilesCore.ts`).** When writing Markdown docs, every doc is read back through `parseLiveDoc`, verified, and assembled into `LiveDocGraph` at `<root>/index.json` (gitignored).

## Guarantees and Non-Guarantees

- **Preserved verbatim:** authored `Purpose` and `Notes`, `Generated At` when generated content did not change, deterministic ordering and byte-identical regeneration.
- **Never done silently:** stale docs with authored prose are never deleted automatically; previous generated regions are never recycled; machine errors (`EMFILE`, `ENOSPC`) are never swallowed as facts about a file.
- **`--changed` scope:** re-renders Git-dirty paths against full workspace indexes; it does not automatically re-render unchanged consumers when an exported signature changes. Full producer-side incremental caching remains an accepted future direction (2026-10-19) not yet implemented.
- **Verification order:** `npm run livedocs` runs generation before lint; `npm run ci-check` passes `--check` so CI detects mirror drift without mutating files.

## Configuration and History

- **Configuration:** `.live-docs.config.json` (`liveDocumentationConfig.ts`) controls `root`, `baseLayer`, `extension`, `glob`, `exclude`, `bundleExclude`, `archetypeOverrides`, `sampleRoots`, `entryPoints`, `citedBy`, and `board`. Product code never hardcodes `.mdmd`, `layer-4`, or `.mdmd.md`. See [Getting Started — Configuration](../layer-1/guides/getting-started.mdmd.md#configuration).
- **History pipeline:** `npm run live-docs:history` computes sampled mainline commits under one lens (`computeHistory.ts`) into `<root>/history/history.json`; see [Change over Time](change-over-time.mdmd.md) and [CLI Reference](../layer-1/guides/cli-reference.mdmd.md#history).
