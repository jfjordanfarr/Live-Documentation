# `scripts/real-repositories/corpora.json`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/real-repositories/corpora.json`
- File Bytes: 8612
- Generated At: 2026-12-07T05:04:56.289Z

## Authored
### Purpose
The pinned list the standing run over real repositories scans (`npm run proof:real-repositories`): each public repository by its clone address, the full commit an earlier probe used, its licence and the file that states it, and which of the owner's kinds of code it stands for; with the limits of the machine the run imitates. It is the data of the first task of [the work item](../../../../AI-Agent-Workspace/Work/proven-on-real-repositories.md), built on 2026-11-27 ([the first table](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/real-repositories/README.md)).

### Notes
- Every commit is one a probe recorded, so a figure can be compared with what was measured then: dbatools, AL-Go, AzureStack-Tools and tSQLt at the commits the PowerShell wires were judged on ([the extract's record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Probes/powershell-extract/README.md)); DNN Platform, mojoPortal and utPLSQL at the commits [the readers' grading of 2026-11-21](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/readers-gathering/README.md) names. Each licence was read from the checkout.
- The limits: 8,192 MiB of resident memory is the owner's work machine, "8GB of RAM" (2026-11-19). 2,048 MiB of heap is what V8 gives itself on a machine of that size: a quarter of the memory, doubled on a 64-bit build, and at most 2 GiB below 16 GiB of memory, 4 GiB above (here, with 62 GiB, Node's own limit is 4,192 MiB, the second branch of the same rule). The 1,800 s ceiling stops a scan that hangs; the slowest corpus took under a minute here.
- A corpus is added by the owner's choice, with its licence read from its checkout. Nothing of any corpus's source is committed, by the owner's rule of 2026-11-22; the list holds addresses and commits only.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `about` {#symbol-about}
- Type: key

#### `limits` {#symbol-limits}
- Type: key

#### `limits:residentMegabytes` {#symbol-limitsresidentmegabytes}
- Type: key

#### `limits:heapMegabytes` {#symbol-limitsheapmegabytes}
- Type: key

#### `limits:ceilingSeconds` {#symbol-limitsceilingseconds}
- Type: key

#### `corpora` {#symbol-corpora}
- Type: key
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
