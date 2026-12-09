# SlopCop Workspace Linting

_Historical (retired 2026-12-07). Live SlopCop audit commands (`slopcop:markdown`, `slopcop:assets`, `slopcop:symbols`), configuration (`slopcop.config.json`), exit codes, and pre-commit gate integration are now documented in [Internal Tooling — SlopCop audits](../layer-2/internal-tooling.mdmd.md#slopcop-audits)._

## Metadata

- Layer: 3
- Status: Historical pointer

## Where to look now

- **Current audit commands and behavior:** [Internal Tooling — SlopCop audits](../layer-2/internal-tooling.mdmd.md#slopcop-audits)
- **CLI implementations:**
  - [scripts/slopcop/check-markdown-links.ts](../../scripts/slopcop/check-markdown-links.ts)
  - [scripts/slopcop/check-asset-paths.ts](../../scripts/slopcop/check-asset-paths.ts)
  - [scripts/slopcop/check-symbols.ts](../../scripts/slopcop/check-symbols.ts)
- **Pre-commit gate:** [scripts/safe-to-commit.mjs](../../scripts/safe-to-commit.mjs)
