# `AGENTS.md`

## Metadata
- Layer: 4
- Archetype: document
- Code Path: `AGENTS.md`
- File Bytes: 22272
- Generated At: 2026-12-08T22:05:34.913Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
This is the shared guide for agents in this repository. Vendor-specific instructions point here; keep skills under `.agents/skills/`, with vendor locations holding pointers rather than competing copies. The guide holds what is always true here and is matched to the models in use: it does not restate what a capable agent does unprompted. When a sentence tells you something you would have done anyway, cut it.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Live Documentation: working with agents` {#symbol-live-documentation-working-with-agents}
- Type: heading
- Source: [source](../../AGENTS.md#L1)

##### `Live Documentation: working with agents` — Summary
This is the shared guide for agents in this repository. Vendor-specific instructions point here; keep skills under `.agents/skills/`, with vendor locations holding pointers rather than competing copies. The guide holds what is always true here and is matched to the models in use: it does not restate what a capable agent does unprompted. When a sentence tells you something you would have done anyway, cut it.

#### `Purpose and context` {#symbol-purpose-and-context}
- Type: heading
- Source: [source](../../AGENTS.md#L5)

##### `Purpose and context` — Summary
Live Documentation turns source files into a map of what they expose and how they connect, so a person can understand software without holding the whole system in their head. Today Markdown is the checked-in substrate while the scanning page and stored-form commands run directly on the compact binary stored form; the committed direction (2026-12-06) is graduating the stored form to base substrate with Markdown exported on demand. The Explorer and CLI are peers rendering the same canonical facts. Read the vision before proposing features.

#### `Design philosophy` {#symbol-design-philosophy}
- Type: heading
- Source: [source](../../AGENTS.md#L11)

##### `Design philosophy` — Summary
Live Documentation exists so that a person's understanding of their own software does not run away from them. Six values serve that; the philosophy gives each its sources in the owner's words, what it has decided and what it costs.

#### `Working with the owner` {#symbol-working-with-the-owner}
- Type: heading
- Source: [source](../../AGENTS.md#L24)

#### `LLM biases to counter` {#symbol-llm-biases-to-counter}
- Type: heading
- Source: [source](../../AGENTS.md#L32)

##### `LLM biases to counter` — Summary
Recurring failure modes documented across this workspace's history (citations); actively push back against each when writing code, prose, tests or UI:

#### `Continuity` {#symbol-continuity}
- Type: heading
- Source: [source](../../AGENTS.md#L44)

##### `Continuity` — Summary
This work belongs to the root agent. Subagents read their brief and the guidance that applies to it, and never start an archive cycle.

#### `Stewardship` {#symbol-stewardship}
- Type: heading
- Source: [source](../../AGENTS.md#L53)

#### `Documentation and correctness` {#symbol-documentation-and-correctness}
- Type: heading
- Source: [source](../../AGENTS.md#L68)

#### `Explorer design and verification` {#symbol-explorer-design-and-verification}
- Type: heading
- Source: [source](../../AGENTS.md#L76)

#### `Working environment and checks` {#symbol-working-environment-and-checks}
- Type: heading
- Source: [source](../../AGENTS.md#L84)

##### `Working environment and checks` — Summary
The devcontainer uses Linux/Bash and the Node version in .nvmrc, with npm workspaces defined in package.json. The working copy is on the container's own Linux volume, which tells filename case apart; Windows, where the tool will be shown, does not, so a test of case must imitate it and no two names may differ by case alone. CLI entry points live under `scripts/live-docs/`; source/package responsibilities and current status are documented in the vision and Live Docs.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`design-philosophy.mdmd`](.mdmd/layer-1/design-philosophy.mdmd.md.mdmd.md)
- [`cli-reference.mdmd`](.mdmd/layer-1/guides/cli-reference.mdmd.md.mdmd.md)
- [`vision.mdmd`](.mdmd/layer-1/vision.mdmd.md.mdmd.md)
- [`design-system.mdmd`](.mdmd/layer-2/design-system/design-system.mdmd.md.mdmd.md)
- [`internal-tooling.mdmd`](.mdmd/layer-2/internal-tooling.mdmd.md.mdmd.md)
- [`architectural-decisions.mdmd`](.mdmd/layer-3/architectural-decisions.mdmd.md.mdmd.md)
- [`explorer-2d-local-map.mdmd`](.mdmd/layer-3/explorer-2d-local-map.mdmd.md.mdmd.md)
- [`explorer-3d-local-map.mdmd`](.mdmd/layer-3/explorer-3d-local-map.mdmd.md.mdmd.md)
- [`explorer-shell.mdmd`](.mdmd/layer-3/explorer-shell.mdmd.md.mdmd.md)
- [`.nvmrc`](.nvmrc.mdmd.md)
- [`package`](./package.json.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->
