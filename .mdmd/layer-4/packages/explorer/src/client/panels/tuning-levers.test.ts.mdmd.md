# `packages/explorer/src/client/panels/tuning-levers.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/explorer/src/client/panels/tuning-levers.test.ts`
- Generated At: 2026-11-27T19:07:17.002Z

## Authored
### Purpose
Keeps the template's tuning controls in step with the two things they answer to: the help table, so that every control has exactly one short sentence and the template carries none of its own, and the defaults, so that every control starts at the value the state starts at.

### Notes
- Reads `template.html` as text and finds the controls by their `tuning-` ids, since the template is the page's markup and no DOM is needed to list its controls (the Explorer's rule against jsdom tests). The count of 43 is the number of controls on 2026-10-30; a control added or removed changes it on purpose.
- It also checks every control's initial value in the template, a slider's value and readout and a select's chosen option, against `getDefaultTuning` in `local-storage.ts`, finding each control's setting from its id. The panel overwrites the controls from the state as it starts, so a stale value showed only before that sync and in the markup; on 2026-10-30 Row Levelness read 0.25 and Axis began at By step against defaults of 2 and By date, and this check is what keeps them from drifting again. A control whose id names no setting fails it too.

Since 2026-11-05 the template holds one control more, Group Wrappers, so the count is one higher ([the experiment](../../../../../../../.mdmd/layer-3/live-documentation-explorer.mdmd.md#competing-layout-preferences)).

Name Growth brought the inventory to 54 on [Turn 11](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-11), after Group Wrappers made it 53.

Shell Depth, merged on November 6 with the directory shells (experiment 2 of [Turn 11](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-11)), makes it 55.

Descriptions Zoomed Out, on 2026-11-15 ([Turn 1 of the November 15 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-1)), adds one to the inventory: 63, with the closed directory's Skin's Shape and Cells' Colour of the same day.

Beyond the Hops made the template's controls 68 on 2026-11-18 ([Turn 10 of the November 18 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-10)).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs` - `readFileSync`
- `node:path` - `path`
- [`tuning-levers.FEWEST_HOPS_IN_STRUCTURE`](./tuning-levers.ts.mdmd.md#symbol-fewest_hops_in_structure)
- [`tuning-levers.FEWEST_HOPS_WITHOUT_WRAPPERS`](./tuning-levers.ts.mdmd.md#symbol-fewest_hops_without_wrappers)
- [`tuning-levers.TUNING_HELP`](./tuning-levers.ts.mdmd.md#symbol-tuning_help)
- [`tuning-levers.tuningHelpId`](./tuning-levers.ts.mdmd.md#symbol-tuninghelpid)
- [`tuning-levers.whyFewestHops`](./tuning-levers.ts.mdmd.md#symbol-whyfewesthops)
- [`local-storage.getDefaultTuning`](../persistence/local-storage.ts.mdmd.md#symbol-getdefaulttuning)
- [`types.GROUP_WRAPPERS`](../types.ts.mdmd.md#symbol-group_wrappers)
- [`types.TuningConfig`](../types.ts.mdmd.md#symbol-tuningconfig) (type-only)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
