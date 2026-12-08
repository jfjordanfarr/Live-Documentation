# `tests/integration/live-docs/rosettaParity.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/integration/live-docs/rosettaParity.test.ts`
- File Bytes: 26789
- Generated At: 2026-12-08T20:42:27.605Z

## Authored
### Purpose
Cross-language integration test that runs the full Live Documentation pipeline (`generateLiveDocs`) against the nine Rosetta fixtures (TypeScript, Java, C#, Python, Rust, Go, C, C++, Ruby) and compares the generated markdown across languages, so a regression in any one adapter shows up as an outlier.

### Notes

- Runs in the Vitest `integration` project; the eight fixtures are generated once in `beforeAll`, then seven assertions read the results: error-free generation, file processing, canonical node role coverage, the leaf invariant (helpers has no outgoing production deps), the foundation invariant (types has no outgoing production deps), edge topology consensus (6 of 8 languages agree), and symbol name consensus (6 of 8 agree).
- Parses generated markdown to extract Dependencies and Public Symbols sections and classifies dependency targets into canonical roles. Namespace segments use exact matching (`classifyNamespaceSegment`) because substring matching once classified `ctype.h` as "types".
- Each fixture runs in an isolated temp directory. The test writes a diagnostic matrix (`AI-Agent-Workspace/tmp/rosetta-parity-matrix.md`) with per-language, per-assertion results.
- Parity is a smoke alarm, not a correctness measure; the compiler-backed oracle described in the architectural decisions is the measure. Created 2026-03-11; moved off the VS Code Electron harness 2026-09-27.
- C++ joined as the ninth language on 2026-10-16 ([Turn 10 of the October 15 session](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-15/2026-10-15.1.record.md#turn-10)): the type-safe tier, `src/**/*.cpp` and `src/**/*.hpp`, and four files carrying `main` (the program and three tests); the thresholds now count the fixtures rather than a hardcoded eight.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Rosetta Parity Test

Runs the full Live Documentation pipeline over the same small program written
in nine languages (the Rosetta fixtures) and compares the generated markdown
across languages, asserting:

1. All source files receive a Live Doc (file coverage)
2. Public Symbols sections contain the canonical symbol names
3. Dependencies sections resolve the canonical topology
4. Leaf/foundation node invariants hold (helpers has no deps, types has no deps)
5. Cross-language consensus: if 6+ of 9 languages agree, outliers are flagged

Parity is a smoke alarm for a regression in any one adapter, not a proof that
the edges are right; that is the job of the compiler-backed oracle.

Created 2026-03-11.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:assert`
- `node:fs/promises`
- `node:os`
- `node:path`
- [`liveDocumentationConfig.DEFAULT_LIVE_DOCUMENTATION_CONFIG`](../../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-default_live_documentation_config)
- [`liveDocumentationConfig.normalizeLiveDocumentationConfig`](../../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-normalizelivedocumentationconfig)
- [`document.parseLiveDoc`](../../../packages/engine/src/live-docs/document.ts.mdmd.md#symbol-parselivedoc)
- [`generator.generateLiveDocs`](../../../packages/generator/src/generator.ts.mdmd.md#symbol-generatelivedocs)
- `vitest` - `beforeAll`, `describe`, `it`
<!-- LIVE-DOC:END Dependencies -->
