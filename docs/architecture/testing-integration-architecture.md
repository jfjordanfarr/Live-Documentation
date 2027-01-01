# Integration Testing

_Current as of 2026-12-12._

Integration suites run the real generator, stored-form sink, page-scan bundle, and CLI over copied fixture workspaces without touching VS Code APIs (the Electron harness was retired on 2026-09-27). They live under `tests/integration/live-docs/` and `tests/page-scan/` and run as the `integration` Vitest project (`npm run test:integration`).

## Suites

### Core generation, graph, and contracts

| Suite | What it proves |
| --- | --- |
| `generation.test.ts` | Deterministic regeneration, authored-section preservation, and derived graph output |
| `pipeline.test.ts` | End-to-end pipeline stages (`FileHost`, leave-out, pruning, warnings) |
| `round-trip.test.ts` | Every committed Live Doc and generated sample doc parses and renders back byte-for-byte |
| `graph.test.ts` | Every committed Live Doc link lands in the graph and mirrors inbound |
| `markdown-links-commonmark.test.ts` | Markdown link parsing against CommonMark rules |
| `adapter-fact-caches.test.ts` | Per-run `fileIndex`-keyed adapter fact caching |
| `entries.test.ts`, `repository-entries.test.ts` | Entry-point detection (`program`, `opening`, `tooling`, `test`, dynamic imports) and reachability of this repository's own implementation files |
| `left-out-names.test.ts` | Pre-scan leave-out rules, `.gitignore`/`.tfignore` handling, and `Left Out` reporting |
| `sample-metadata.test.ts`, `tidepool.test.ts` | `sampleRoots` archetype preservation and HTML/CSS Tidepool sample graph |

### Language, compiler, and real-repository oracles

| Suite | What it proves |
| --- | --- |
| `oracle.test.ts` | Runs `oracle:compare` over every sample program with expectations; **fails strictly** on any unlisted miss AND any silent fix (since 2026-11-21) |
| `csharp-oracle.test.ts` | C# adapter against Roslyn compiler bindings (`csharp-compiler.json`, no `dotnet` needed) |
| `powershell-oracle.test.ts`, `powershell-judged.test.ts` | PowerShell adapter against `pwsh` AST (`powershell-ast.json`, empty miss register) and hand-judged script-to-script wires |
| `sql-generation.test.ts`, `sql-oracle.test.ts`, `sqlite-oracle.test.ts` | T-SQL, PL/SQL, PostgreSQL, and SQLite parsing/linking against independent SQL parser oracles |
| `classic-scripts-oracle.test.ts`, `package-modules.oracle.test.ts` | Classic browser `<script>` chains and `package.json` module resolution against real oracles |
| `documents.oracle.test.ts` | reStructuredText and AsciiDoc readers against docutils, Sphinx and Asciidoctor (`restructuredtext.json`, `asciidoc.json`; neither program needed) |
| `typescript-paths.oracle.test.ts` | TypeScript checker bindings for the browser and Node history readers, and fresh links after changing only inherited paths or the package's module type |
| `include-dirs.test.ts` | C/C++ quoted `#include` resolution against `scip-clang` under `-I` flags |
| `polyglot-fixtures.test.ts`, `rosettaParity.test.ts` | Multi-language symbol/doc/edge smoke tests and 9-language Rosetta topology parity (regression alarm, not correctness oracle) |
| `designers.test.ts`, `manifests.test.ts`, `type-only-names.test.ts`, `prototype-names.test.ts`, `kept-name-kinds.test.ts`, `reading-depth.test.ts`, `jsdoc-depth-workers.test.ts` | `.xsd`/`.dbml`/`.edmx` designers, manifest readers, TypeScript type-only imports, JS prototypes, `Unread Lines` / `Left Unlinked`, and depth limits |
| `real-repositories.test.ts` | Regression verification against cached real open-source repositories |

### Stored procedures, openings, and boards

| Suite | What it proves |
| --- | --- |
| `procedures.test.ts`, `procedures-review.test.ts`, `procedures-review-2.test.ts`, `powershell-sql.test.ts` | C# and PowerShell stored-procedure call rules and adversarial review regressions |
| `board.test.ts`, `estate.test.ts` | Estate board remote wires, multi-scan `estateGraph.ts` parity against one-scan builds, and validation of `board.md` |

### History (`live-docs-history/3`)

| Suite | What it proves |
| --- | --- |
| `history.test.ts`, `history-reading.test.ts` | Scripted 7-commit repository held to per-commit indexes, `git diff -M50%`, `inspect --at`/`--between`, and windowed bundles |
| `history-renames.test.ts` | Directory-rename rule against this repository's September 2026 package renames and merges |
| `history-tree-equivalence.test.ts`, `history-tree-forward.test.ts` | Isolated commit-tree materialization (including empty excluded media) vs. full checkouts |
| `history-lens-lock.test.ts`, `history-workers.test.ts`, `history-worker-warning.test.ts`, `generator-identity.test.ts` | Lens key invalidation, single-writer lock, worker pool sizing, and clean failure diagnostics |

### Stored form, browser page-scan parity, and CLI parity

| Suite | What it proves |
| --- | --- |
| `stored-form-same-bytes.test.ts` | `.fpk` stored-form byte/graph equivalence with Markdown Live Docs |
| `tests/page-scan/` (`node-needs.test.ts`, `fixtures.test.ts`, `compare.test.ts`) | Host-neutral engine bundling (`esbuild` browser build with zero Node builtins) and browser-scan vs. Node-scan parity across fixtures |
| `generate-cli.test.ts`, `inspect-cli.test.ts`, `link-cli.test.ts`, `cli-answers.test.ts`, `cli-twin.test.ts` | CLI entry points (`generate`, `inspect`, `link`), stored-form CLI reading, and Explorer↔CLI answer parity |
| `parity.test.ts` | Enforces that `tests/integration/live-docs/parity-ledger.json` matches the generated table in [Parity](../parity.md) |

## Fixtures

- `tests/integration/fixtures/`: hand-authored scenario workspaces (WebForms, Razor, Blazor, queue worker, reflection, PowerShell compendium and wires, C# XML-doc stress, entry points, include directories, Tidepool HTML/CSS, and SlopCop dogfood workspaces).
- `tests/integration/programs/`: per-language sample programs including the nine Rosetta variants (26 of 29 carry compiler or parser `expected/` records). See [Sample Programs](sample-programs.md).

Every suite copies its fixture into a temporary directory before running so committed fixtures are never mutated.

## How they run

- **`vitest.config.ts` defines three projects:**
  1. `unit` — package unit tests (`engine`, `generator`, `explorer`, `stored-form`), `scripts/`, SlopCop unit suites, and helper tests under `tests/e2e/**/*.test.ts`.
  2. `unit-serial` (`maxWorkers: 1`, `groupOrder: 1`) — seven compute-heavy unit/fuzz suites (`forceGraphPhysics.test.ts`, `sequence.test.ts`, `approximation.test.ts`, `generatorIdentity.test.ts`, `document.fuzz.test.ts`, `storedForm.test.ts`, `storedForm.fuzz.test.ts`) that run alone after parallel tests so CPU contention never trips their unchanged 5-second deadlines.
  3. `integration` (`120 s` test / `180 s` hook timeout) — `tests/integration/live-docs/**/*.test.ts` and `tests/page-scan/**/*.test.ts`.
- All three projects import TypeScript source directly via path aliases; no prior build step is needed for Vitest.
- `tests/tsconfig.json` is a `noEmit` project checked by the gate to type-check every unit, integration, and Playwright test (excluding fixture source files).
- `npm run verify` runs lint, package builds, test type-check, all three Vitest projects, and documentation link checks. Browser tests run separately via `npm run e2e:bundles` followed by `scripts/e2e-passes.mjs` through the browser lane (see [Internal Tooling](../internal-tooling.md)).
