# `tests/integration/programs/c/modular/src/pipeline.c`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/c/modular/src/pipeline.c`
- File Bytes: 776
- Generated At: 2026-12-07T05:04:58.656Z

## Authored
### Purpose
Coordinates metrics and logging for the C modular benchmark, showcasing static helpers and multi-header includes.

### Notes
Preserve the clamp helper and logging branches—they ensure the analyzer sees both internal and external symbol usage.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `run_pipeline` {#symbol-run_pipeline}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/c/modular/src/pipeline.c#L22)

##### `run_pipeline` — Summary
Computes a bounded average and notifies the logger.

##### `run_pipeline` — Parameters
- `samples`: Values to inspect.
- `count`: Number of entries in `samples`.

##### `run_pipeline` — Returns
double Bounded average used by the caller.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`logger.log_message`](./logger.h.mdmd.md#symbol-log_message)
- [`metrics.clamp`](./metrics.h.mdmd.md#symbol-clamp)
- [`metrics.compute_average`](./metrics.h.mdmd.md#symbol-compute_average)
- [`pipeline.run_pipeline`](./pipeline.h.mdmd.md#symbol-run_pipeline)
<!-- LIVE-DOC:END Dependencies -->
