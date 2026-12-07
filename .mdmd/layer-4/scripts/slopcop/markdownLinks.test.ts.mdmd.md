# `scripts/slopcop/markdownLinks.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `scripts/slopcop/markdownLinks.test.ts`
- File Bytes: 6873
- Generated At: 2026-12-07T05:04:56.457Z

## Authored
### Purpose
Exercises the markdown link audit against real filesystem fixtures so the SlopCop CLI keeps catching broken local links while respecting the ignore/target rules introduced during the October 25 SlopCop hardening pass.[AI-Agent-Workspace/AgentSessionHistory/2025/10/Summarized/2025-10-25.SUMMARIZED.md §Turn 11]

### Notes
- Verifies the ignore-target patterns added alongside `slopcop.config.json`, ensuring the session archive's and the fixtures' exemptions never regress.[AI-Agent-Workspace/AgentSessionHistory/2025/10/Summarized/2025-10-25.SUMMARIZED.md §Turn 11]
- Confirms `findBrokenMarkdownLinks` handles workspace-absolute paths, missing definitions, and non-link generics before the CLI surfaced the suite in safe-to-commit runs on November 2.[AI-Agent-Workspace/AgentSessionHistory/2025/11/2025-11-02/2025-11-02.md §SlopCop: Markdown]

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs` - `mkdirSync`, `mkdtempSync`, `rmSync`, `writeFileSync`
- `node:os` - `tmpdir`
- `node:path` - `path`
- [`markdownLinks.findBrokenMarkdownLinks`](./markdownLinks.ts.mdmd.md#symbol-findbrokenmarkdownlinks)
- `vitest` - `afterEach`, `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
