# `scripts/windows-proof/playwright.config.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/windows-proof/playwright.config.ts`
- Entry: tooling
- File Bytes: 2165
- Generated At: 2026-12-09T00:46:57.253Z

## Authored
### Purpose
The browser leg of the proof on Windows: the scanning page opened from disk with no server, in each browser `WINDOWS_PROOF_BROWSERS` names, Chromium as Playwright ships it and `msedge` for the machine's installed Edge. Written on 2026-12-04 for the Windows job ([Turn 1 of the record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1)).

### Notes
- Its own configuration, not the suite's (`tests/e2e/playwright.config.ts`), because the suite serves the built Explorer over a server and checks every sample bundle, which the page opened from disk needs none of.
- Three files of cases: this folder's spec, the suite's walk of the page (`scanner-page.spec.ts`) and, in the first browser only, the engine in a page against Node (`page-scan.spec.ts`), which compares one engine with itself and gains nothing from a second browser of the same engine.
- No traces and no video; a failing case keeps its screenshot and error text. One worker.
- Each browser is two projects, one searching this folder and one the suite's, and the repository's root is never searched. As first written the root was the one `testDir`, and a folder named so is searched whole whatever `.gitignore` says: listing 64 cases took 58 s on 2026-12-04, with `node_modules`, `dist` and thirty-five builders' worktrees walked, and the owner's editor, whose Playwright extension lists again at each change it sees, held a core for forty-two minutes while builders wrote. Listing now takes 4 s. The project named for the browser is the one whose cases write digests under that name.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Playwright config for the Windows proof browser leg (`.github/workflows/windows.yml`),
opening the scanning page directly from disk without a dev server in each
browser listed in `WINDOWS_PROOF_BROWSERS` (`chromium`, `msedge`).

Each browser registers two scoped projects (`__dirname` and `tests/e2e`) and
never sets `testDir` to the repository root: Playwright scans `testDir`
ignoring `.gitignore`, so rooting at the repo walked `node_modules`, `dist`,
and worktrees on every test listing. Runs with a single worker because specs
write per-browser digests; `page-scan.spec.ts` runs only in the first browser
because it compares one engine with itself.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `default` {#symbol-default}
- Type: default (default)
- Source: [source](../../../../scripts/windows-proof/playwright.config.ts#L24)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `defineConfig`, `devices`
- `node:path` - `path`
<!-- LIVE-DOC:END Dependencies -->
