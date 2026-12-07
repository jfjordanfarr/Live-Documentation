# `scripts/real-repositories/child.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/real-repositories/child.ts`
- File Bytes: 6391
- Generated At: 2026-12-07T05:04:56.286Z

## Authored
### Purpose
Runs one of the tool's commands for the standing run in a child process, held to a wall-clock ceiling and to a cap on resident memory the size of the owner's machine, and measures its wall time and the peak resident memory of its largest process. Built on 2026-11-27 ([the first table](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/real-repositories/README.md)).

### Notes
- The peak is the kernel's own high-water mark of each process (`VmHWM`), read every 100 ms, so no peak between two readings is missed; only growth in the last interval before a process exits is. Checked on 2026-11-27 against each process's own `getrusage` peak, written at its exit, on all seven corpora of the list: the two agreed within 1 MiB on every one.
- The cap is held against the sum of the processes' present resident memory, since they share the machine; the command's processes are one group, so a run stopped at a limit is stopped whole.
- Linux alone has these readings. Elsewhere the outcome says memory was not measured and the cap not held, and the table says so, rather than a figure being guessed. On Windows a run is stopped by `taskkill /T`, which has not been run; the Windows job is the work item's next task.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `SAMPLE_MILLISECONDS` {#symbol-sample_milliseconds}
- Type: const
- Source: [source](../../../../scripts/real-repositories/child.ts#L20)

##### `SAMPLE_MILLISECONDS` — Summary
How often the processes' memory is read, in milliseconds.

#### `ChildLimits` {#symbol-childlimits}
- Type: interface
- Source: [source](../../../../scripts/real-repositories/child.ts#L23)

##### `ChildLimits` — Summary
The limits a run is held to.

#### `ChildOutcome` {#symbol-childoutcome}
- Type: interface
- Source: [source](../../../../scripts/real-repositories/child.ts#L31)

##### `ChildOutcome` — Summary
How a run ended and what it cost.

#### `runChild` {#symbol-runchild}
- Type: function
- Source: [source](../../../../scripts/real-repositories/child.ts#L50)

##### `runChild` — Summary
Runs `command args` in `cwd` with `env`, held to `limits`, and gathers its output. Never throws for the command's sake.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:child_process` - `spawn`, `spawnSync`
- `node:fs`
- `node:process` - `process`
<!-- LIVE-DOC:END Dependencies -->
