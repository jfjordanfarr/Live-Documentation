# `scripts/doc-tools/enforce-documentation-links.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/doc-tools/enforce-documentation-links.ts`
- Entry: command `docs:links:enforce` of [`package.json`](../../package.json.mdmd.md)
- File Bytes: 12387
- Generated At: 2026-12-09T00:46:57.049Z

## Authored
### Purpose
Provide the CLI entry point for documentation-link enforcement so `npm run docs:links:enforce` (and `safe:commit`) can audit or auto-fix missing Live Doc breadcrumbs using the shared `documentationLinks` engine ([first commit](../../../../AI-Agent-Workspace/AgentSessionHistory/2025/11/Summarized/2025-11-02.SUMMARIZED.md#L52-L87)).

### Notes
- Demonstrated 2025-11-02 by intentionally breaking `main.ts`, running the CLI to catch the `mismatched-breadcrumb`, and landing commit `69d1cf5` that added this tool to the repo ([enforcement demo](../../../../AI-Agent-Workspace/AgentSessionHistory/2025/11/Summarized/2025-11-02.SUMMARIZED.md#L52-L117)).
- Exported `runCli` on 2025-11-05 so graph audits and other callers could consume it programmatically while keeping exit codes stable across the toolchain ([API hardening](../../../../AI-Agent-Workspace/AgentSessionHistory/2025/11/Summarized/2025-11-05.SUMMARIZED.md#L70-L86)).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Command-line runner (`npm run docs:links:enforce`) that audits or `--fix`es
source-file breadcrumb comments declared by `live-docs:code` doc markers.

Exits `0` when all links match, `3` when violations are found, and `4` on
invalid flags or workspace errors so callers can tell violations from crashes.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `EXIT_CODES` {#symbol-exit_codes}
- Type: const
- Source: [source](../../../../scripts/doc-tools/enforce-documentation-links.ts#L41)

##### `EXIT_CODES` — Summary
Numeric exit codes used by the documentation-link enforcement CLI.

#### `runCli` {#symbol-runcli}
- Type: function
- Source: [source](../../../../scripts/doc-tools/enforce-documentation-links.ts#L56)

##### `runCli` — Summary
CLI entry point for the documentation-link enforcement tool.

Parses arguments, discovers workspace rules, runs
{@link runDocumentationLinkEnforcement}, and renders results to stdout.

##### `runCli` — Returns
Numeric exit code: `0` on success, `3` when violations are found,
`4` on unexpected failure.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs` - `fs`
- `node:path` - `path`
- `node:process` - `process`
- [`pathUtils.normalizeWorkspacePath`](../../packages/engine/src/tooling/pathUtils.ts.mdmd.md#symbol-normalizeworkspacepath)
- [`documentationLinks.DEFAULT_RULES`](./documentationLinks.ts.mdmd.md#symbol-default_rules)
- [`documentationLinks.DocumentationLinkEnforcementResult`](./documentationLinks.ts.mdmd.md#symbol-documentationlinkenforcementresult) (type-only)
- [`documentationLinks.DocumentationLinkViolation`](./documentationLinks.ts.mdmd.md#symbol-documentationlinkviolation) (type-only)
- [`documentationLinks.DocumentationRule`](./documentationLinks.ts.mdmd.md#symbol-documentationrule) (type-only)
- [`documentationLinks.runDocumentationLinkEnforcement`](./documentationLinks.ts.mdmd.md#symbol-rundocumentationlinkenforcement)
<!-- LIVE-DOC:END Dependencies -->
