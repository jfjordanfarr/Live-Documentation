# `scripts/windows-proof/playwright.config.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/windows-proof/playwright.config.ts`
- Entry: tooling
- Generated At: 2026-12-04T04:34:15.391Z

## Authored
### Purpose
The browser leg of the proof on Windows: the scanning page opened from disk with no server, in each browser `WINDOWS_PROOF_BROWSERS` names, Chromium as Playwright ships it and `msedge` for the machine's installed Edge. Written on 2026-12-04 for the Windows job ([Turn 1 of the record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1)).

### Notes
- Its own configuration, not the suite's (`tests/e2e/playwright.config.ts`), because the suite serves the built Explorer over a server and checks every sample bundle, which the page opened from disk needs none of.
- Three files of cases: this folder's spec, the suite's walk of the page (`scanner-page.spec.ts`) and, in the first browser only, the engine in a page against Node (`page-scan.spec.ts`), which compares one engine with itself and gains nothing from a second browser of the same engine.
- No traces and no video; a failing case keeps its screenshot and error text. One worker.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `default` {#symbol-default}
- Type: default (default)
- Source: [source](../../../../scripts/windows-proof/playwright.config.ts#L25)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `defineConfig`, `devices`
- `node:path` - `path`
<!-- LIVE-DOC:END Dependencies -->
