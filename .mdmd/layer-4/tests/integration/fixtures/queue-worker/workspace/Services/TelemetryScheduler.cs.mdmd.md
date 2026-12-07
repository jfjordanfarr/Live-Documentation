# `tests/integration/fixtures/queue-worker/workspace/Services/TelemetryScheduler.cs`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/fixtures/queue-worker/workspace/Services/TelemetryScheduler.cs`
- File Bytes: 444
- Generated At: 2026-12-07T05:04:58.183Z

## Authored
### Purpose
Document the recurring Hangfire registration so LD-402 captures scheduled telemetry jobs that point back to the worker implementation.

### Notes
Calls the Hangfire recurring manager directly to keep the pathfinder's inbound edges honest when configuration feeds the worker and controller through scheduled hops.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `TelemetryScheduler (class)` {#symbol-telemetryscheduler-class}
- Type: class
- Source: [source](../../../../../../../../tests/integration/fixtures/queue-worker/workspace/Services/TelemetryScheduler.cs#L6)

#### `TelemetryScheduler (constructor)` {#symbol-telemetryscheduler-constructor}
- Type: constructor
- Source: [source](../../../../../../../../tests/integration/fixtures/queue-worker/workspace/Services/TelemetryScheduler.cs#L10)
- Parameters: `recurringJobs`: `IRecurringJobManager`

#### `Configure` {#symbol-configure}
- Type: method
- Source: [source](../../../../../../../../tests/integration/fixtures/queue-worker/workspace/Services/TelemetryScheduler.cs#L15)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `Hangfire`
- [`TelemetryWorker`](../Workers/TelemetryWorker.cs.mdmd.md#symbol-telemetryworker-class)
<!-- LIVE-DOC:END Dependencies -->
