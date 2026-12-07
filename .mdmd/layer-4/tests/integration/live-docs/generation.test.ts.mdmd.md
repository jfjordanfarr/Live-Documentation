# `tests/integration/live-docs/generation.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/integration/live-docs/generation.test.ts`
- File Bytes: 4192
- Generated At: 2026-12-07T05:04:58.356Z

## Authored
### Purpose
Spins up a scratch workspace, seeds a sample TypeScript module, and runs the generator twice to prove authored sections survive regeneration while the output remains byte-identical after the Stage-0 migration work ([integration log](../../../../../AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-09/2025-11-09.md#L930-L1004)).

### Notes
- Pulls `LIVE_DOCUMENTATION_FILE_EXTENSION` from the shared config so the test tracks the repo-wide shift to `.md` Live Docs without hard-coded extensions ([Stage-0 extension migration](../../../../../AI-Agent-Workspace/AgentSessionHistory/2025/11/Summarized/2025-11-15.SUMMARIZED.md#turn-15-shift-live-docs-to-md-outputs-lines-14011820)).
- Seeds a legacy `### Description` block to ensure the generator keeps unexpected human-authored headings even after the template dropped that section ([deterministic template refresh](../../../../../AI-Agent-Workspace/AgentSessionHistory/2025/11/Summarized/2025-11-09.SUMMARIZED.md#turn-13-removing-description-header-lines-1841-1990)).

## Generated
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
- [`liveDocumentationConfig.LIVE_DOCUMENTATION_FILE_EXTENSION`](../../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-live_documentation_file_extension)
- [`liveDocumentationConfig.normalizeLiveDocumentationConfig`](../../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-normalizelivedocumentationconfig)
- [`graph.LiveDocGraph`](../../../packages/engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph) (type-only)
- [`graphFiles.readLiveDocGraph`](../../../packages/engine/src/live-docs/graphFiles.ts.mdmd.md#symbol-readlivedocgraph)
- [`generator.generateLiveDocs`](../../../packages/generator/src/generator.ts.mdmd.md#symbol-generatelivedocs)
- `vitest` - `describe`, `it`
<!-- LIVE-DOC:END Dependencies -->
