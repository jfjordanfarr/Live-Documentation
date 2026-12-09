# `packages/engine/src/tooling/githubSluggerRegex.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/tooling/githubSluggerRegex.ts`
- File Bytes: 8783
- Generated At: 2026-12-09T00:46:56.563Z

## Authored
### Purpose
Provides the character-removal pattern for GitHub-compatible heading anchors, shared by documentation link checks and source-symbol slug generation.

### Notes
- Vendored from github-slugger 2.0.0; its upstream source is linked in the provenance account below. Keep the pattern identical to that source: `:-@` is an ASCII range, not three literal characters. Escaping its hyphen removes hyphens from dates and names while incorrectly retaining punctuation such as semicolons and question marks.
- The correction was discovered while restoring dated provenance links; [the September 30 account, turn 5](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/09/Summarized/2026-09-30.2.SUMMARIZED.md#turn-5) records the verification and its conversation-capture limitation.
- The vendoring originated in the [October 25 summary, turn 32](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2025/10/Summarized/2025-10-25.SUMMARIZED.md#turn-32-vendored-github-slugger-lines-50015160). Historical claims of compatibility are not substitutes for checking upstream behavior; the date, mixed-script and punctuation regressions in `githubSlugger.test.ts` preserve that distinction.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Vendored character-removal regex from `github-slugger` 2.0.0 so heading and
symbol anchor slugs match GitHub without a runtime dependency.

Keep the character class byte-for-byte faithful to upstream: `:-@` is an ASCII
range covering `: ; < = > ? @`, not three literal characters—escaping its
hyphen strips hyphens from dates and names while letting punctuation through.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `GITHUB_SLUG_REMOVE_PATTERN` {#symbol-github_slug_remove_pattern}
- Type: const
- Source: [source](../../../../../../packages/engine/src/tooling/githubSluggerRegex.ts#L12)

##### `GITHUB_SLUG_REMOVE_PATTERN` — Summary
Matches characters GitHub removes when slugifying Markdown headings.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
