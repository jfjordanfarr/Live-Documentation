# `packages/engine/src/live-docs/adapters/dotnetSolutions.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/engine/src/live-docs/adapters/dotnetSolutions.test.ts`
- File Bytes: 6245
- Generated At: 2026-12-07T05:04:50.920Z

## Authored
### Purpose
Holds the one reading of a solution file to the shapes it was written for: solutions side by side in one folder, each listing some of its projects (WebsitePanel's trunk); a `.sqlproj`, a Web Site listed by its folder, the XML `.slnx`, and a path written in another case; scripts in no project beside the solution that holds their caller (the SQL reader's case); a project no solution lists; and a listed project the scan does not hold.

### Notes
Written with the module on 2026-12-04 ([the service-proxies probe](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/service-proxies/README.md)). The readers that take the module have their own cases; these hold only what a file's solutions are and what a solution holds.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs/promises`
- `node:os`
- `node:path`
- [`dotnetSolutions.solutionIndex`](./dotnetSolutions.ts.mdmd.md#symbol-solutionindex-function)
- `vitest` - `afterEach`, `beforeEach`, `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
